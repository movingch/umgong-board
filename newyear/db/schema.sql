-- 송년 카운트다운: 표는 비공개 스키마에 두고, 아래 함수로만 읽고 쓴다.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists ny;
revoke all on schema ny from public;

create table ny.config (id int primary key default 1 check (id = 1), pass_hash text not null);
create table ny.room (id int primary key default 1 check (id = 1), state jsonb not null, updated_at timestamptz not null default now());
-- 채팅에서 보낸 사진과 낙서. 휴대폰에서 줄여서 보낸다.
create table ny.pics (id uuid primary key default gen_random_uuid(), mime text not null, data bytea not null, created_at timestamptz not null default now());
alter table ny.pics enable row level security;

create table ny.messages (
  id bigint generated always as identity primary key,
  device text not null, nick text not null, body text not null,
  host boolean not null default false,
  pic uuid references ny.pics, ratio real,
  removed_at timestamptz, created_at timestamptz not null default now());
create index messages_live on ny.messages (id desc) where removed_at is null;
create index messages_removed on ny.messages (removed_at desc) where removed_at is not null;
create index messages_pic on ny.messages (pic) where pic is not null;
create index messages_device on ny.messages (device, id desc);
create table ny.people (device text primary key, nick text not null, seen timestamptz not null default now(), blocked boolean not null default false,
  face text, came timestamptz not null default now(), gone timestamptz);
create index people_seen on ny.people (seen);
alter table ny.config enable row level security;
alter table ny.room enable row level security;
alter table ny.messages enable row level security;
alter table ny.people enable row level security;

insert into ny.room (state) values ('{"scene":"wait","chatOpen":true,"list":[],"notice":"","video":null,"count":null}');

create or replace function ny.ms(t timestamptz) returns bigint language sql immutable set search_path = '' as
$$ select (extract(epoch from t) * 1000)::bigint $$;

-- 기기 번호는 본인 확인에 쓰므로, 화면에는 되돌릴 수 없는 짧은 표시만 보낸다.
create or replace function ny.key(d text) returns text language sql immutable set search_path = '' as $$ select left(md5(d), 10) $$;

-- 자동 시작: plan.auto 가 켜져 있고 plan.start 가 지났으면 전체 플레이로 바꾼다. 누가 화면을 읽든 한 번만 일어난다(public/run.js 의 fired 와 같은 값).
-- 1798729200000 = 2027-01-01 0시. 운영자가 먼저 눌러 아직 나오는 중(run.till)이면 그대로 둔다.
create or replace function ny.fire() returns void language sql volatile set search_path = '' as $$
  update ny.room set updated_at = now(), state = state || jsonb_build_object('plan', (state->'plan') - 'auto') ||
    case when coalesce((state->'run'->>'playing')::boolean, false) and coalesce((state->'run'->>'till')::numeric, 0) > (state->'plan'->>'start')::numeric then '{}'
    else jsonb_build_object('scene', 'wait', 'video', null,
      'count', jsonb_build_object('seconds', coalesce((state->'count'->>'seconds')::int, 10), 'start', 1798729200000 - coalesce((state->'count'->>'seconds')::int, 10) * 1000),
      'run', jsonb_build_object('id', state->'plan'->'items'->0->>'id', 'off', 0, 'playing', true, 'at', (state->'plan'->>'start')::bigint)) end
  where id = 1 and state->'plan'->'auto' = 'true' and jsonb_array_length(state->'plan'->'items') > 0
    and ny.ms(clock_timestamp()) >= (state->'plan'->>'start')::numeric and ny.ms(clock_timestamp()) < 1798729190000
$$;

-- 참여 현황에 보일 사람. 브라우저를 접거나 휴대폰을 꺼도 세 시간 동안 남는다. 창을 닫았거나, 같은 이름으로 다른 기기에서 다시 들어왔으면 뺀다.
create or replace function ny.here(p ny.people) returns boolean language sql stable set search_path = '' as $$
  select p.seen > now() - interval '3 hours' and (p.gone is null or p.gone > now())
    and (p.seen > now() - interval '75 seconds' or not exists (select 1 from ny.people q where q.nick = p.nick and q.device <> p.device and q.seen > p.seen))
$$;

create or replace function public.ny_feed() returns jsonb language sql volatile security definer set search_path = '' as $$
  select ny.fire();
  select jsonb_build_object(
    'state', (select state from ny.room where id = 1),
    'online', (select count(*) from ny.people where ny.here(people)),
    'people', coalesce((select jsonb_agg(jsonb_build_object('k', ny.key(p.device), 'n', p.nick, 'f', p.face) order by p.came, p.device)
             from (select * from ny.people where ny.here(people) and not blocked order by came, device limit 80) p), '[]'),
    'msgs', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'n', m.nick, 'b', m.body, 'h', m.host, 't', ny.ms(m.created_at),
                 'k', case when m.host then 'host' else ny.key(m.device) end)
               || case when m.pic is null then '{}' else jsonb_build_object('p', m.pic, 'r', m.ratio) end order by m.id)
             from (select * from ny.messages where removed_at is null order by id desc limit 80) m), '[]'),
    'gone', coalesce((select jsonb_agg(g.id) from (select id from ny.messages where removed_at is not null order by removed_at desc limit 80) g), '[]'),
    'cleared', coalesce((select (state->>'cleared')::bigint from ny.room where id = 1), 0))
$$;

create or replace function public.ny_ping(p_device text, p_nick text, p_face text) returns void language plpgsql security definer set search_path = '' as $$
declare v_face text := case when p_face ~ '^[a-z]{2,10}-[a-z]{2,6}$' then p_face end;
begin
  if length(p_device) not between 16 and 64 or length(btrim(p_nick)) not between 1 and 12 then return; end if;
  insert into ny.people (device, nick, face) values (p_device, btrim(p_nick), v_face)
  on conflict (device) do update set nick = excluded.nick, seen = now(), gone = null, face = coalesce(excluded.face, ny.people.face),
    came = case when ny.people.gone < now() or ny.people.seen < now() - interval '3 hours' then now() else ny.people.came end;
end $$;

-- 창을 닫은 사람은 5초 뒤에 빠진다. 그 사이 ping 이 오면(새로고침) 그대로 남는다. 접어 두기만 한 사람은 남는다.
create or replace function public.ny_leave(p_device text, p_gone boolean) returns void language sql security definer set search_path = '' as $$
  update ny.people set gone = now() + interval '5 seconds' where device = p_device and p_gone;
$$;

create or replace function public.ny_say(p_device text, p_nick text, p_body text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_nick text := btrim(p_nick); v_body text := btrim(p_body);
begin
  if length(p_device) not between 16 and 64 or length(v_nick) not between 1 and 12 then return '{"error":"name"}'; end if;
  if length(v_body) not between 1 and 200 then return '{"error":"length"}'; end if;
  if not (select (state->>'chatOpen')::boolean from ny.room where id = 1) then return '{"error":"closed"}'; end if;
  if exists (select 1 from ny.people where device = p_device and blocked) then return '{"error":"blocked"}'; end if;
  if (select count(*) from ny.messages where device = p_device and created_at > now() - interval '5 seconds') >= 5 then return '{"error":"fast"}'; end if;
  insert into ny.messages (device, nick, body) values (p_device, v_nick, v_body) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

create or replace function public.ny_host(p_pass text, p_action text, p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare s jsonb; t bigint := ny.ms(clock_timestamp()); v jsonb; c jsonb; v_dev text; r jsonb;
begin
  if not exists (select 1 from ny.config where pass_hash = extensions.crypt(p_pass, pass_hash)) then return '{"error":"pass"}'; end if;
  perform ny.fire();
  if p_action = 'auth' then return '{"ok":true}'; end if;

  if p_action = 'say' then
    if length(btrim(p->>'body')) not between 1 and 300 then return '{"error":"length"}'; end if;
    insert into ny.messages (device, nick, body, host) values ('host', left(coalesce(nullif(btrim(p->>'nick'), ''), '진행자'), 12), btrim(p->>'body'), true);
    return '{"ok":true}';
  elsif p_action = 'remove' then
    update ny.messages set removed_at = now() where id = (p->>'id')::bigint and removed_at is null;
    return '{"ok":true}';
  elsif p_action = 'block' then
    select device into v_dev from ny.messages where id = (p->>'id')::bigint and not host;
    if v_dev is null then return '{"error":"none"}'; end if;
    insert into ny.people (device, nick, blocked) select v_dev, nick, true from ny.messages where id = (p->>'id')::bigint
      on conflict (device) do update set blocked = true;
    update ny.messages set removed_at = now() where device = v_dev and removed_at is null;
    return '{"ok":true}';
  elsif p_action = 'people' then
    select coalesce(jsonb_agg(jsonb_build_object('k', md5(device), 'n', nick, 'on', ny.here(people), 'x', blocked) order by blocked desc, nick), '[]')
      into r from ny.people where blocked or ny.here(people);
    return jsonb_build_object('people', r);
  elsif p_action = 'unblock' then
    update ny.people set blocked = false where md5(device) = p->>'k';
    return '{"ok":true}';
  end if;

  select state into s from ny.room where id = 1 for update;
  c := s->'count';
  if p_action = 'clear' then
    update ny.messages set removed_at = now() where removed_at is null;
    s := s || jsonb_build_object('cleared', (select coalesce(max(id), 0) from ny.messages));
  elsif p_action = 'list' then s := s || jsonb_build_object('list', p->'list');
  elsif p_action = 'chat' then s := s || jsonb_build_object('chatOpen', (p->>'open')::boolean);
  elsif p_action = 'count' then
    -- until: 끝나는 시각(ms), 없으면 5초 뒤 모두 함께 시작
    s := s || jsonb_build_object('count', jsonb_build_object('seconds', (p->>'seconds')::int,
      'start', coalesce((p->>'until')::bigint - (p->>'seconds')::bigint * 1000, t + 5000)));
  elsif p_action = 'uncount' then s := s || '{"count":null}';
  elsif p_action = 'play' then
    s := s || jsonb_build_object('scene', 'video', 'video', (p->'video') || jsonb_build_object('n', t, 'playing', true, 'pos', 0, 'at', t + 1500));
  elsif p_action = 'transport' then
    v := s->'video';
    if v is null or v = 'null' then return '{"error":"none"}'; end if;
    s := s || jsonb_build_object('video', v || jsonb_build_object('playing', (p->>'playing')::boolean, 'pos', greatest(0, (p->>'pos')::numeric), 'at', t));
  elsif p_action = 'scene' then
    s := s || jsonb_build_object('scene', p->>'scene');
    if p ? 'notice' then s := s || jsonb_build_object('notice', left(p->>'notice', 300)); end if;
    if p->>'scene' <> 'video' then s := s || '{"video":null}'; end if;
  else return '{"error":"action"}';
  end if;
  -- 끝난 카운트다운은 다음 화면으로 넘어갈 때 치운다
  if p_action in ('play', 'scene') then s := s - 'run'; end if;   -- 다른 화면을 띄우면 전체 플레이는 끝난다
  if p_action in ('play', 'scene') and jsonb_typeof(c) = 'object' and (c->>'start')::bigint + (c->>'seconds')::bigint * 1000 <= t then
    s := s || '{"count":null}';
  end if;
  update ny.room set state = s, updated_at = now() where id = 1;
  return jsonb_build_object('ok', true, 'state', s);
end $$;

revoke all on function public.ny_feed(), public.ny_ping(text,text,text), public.ny_say(text,text,text), public.ny_host(text,text,jsonb) from public;
grant execute on function public.ny_feed(), public.ny_ping(text,text,text), public.ny_say(text,text,text), public.ny_host(text,text,jsonb) to anon;
revoke all on function public.ny_leave(text, boolean) from public;
grant execute on function public.ny_leave(text, boolean) to anon;

-- 10대 뉴스처럼 한 장씩 넘기는 화면. card는 0부터, -1이면 표지.
create or replace function public.ny_deck(p_pass text, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb; s jsonb;
begin
  r := public.ny_host(p_pass, case when p ? 'card' then 'scene' else 'auth' end, '{"scene":"deck"}');
  if r ? 'error' then return r; end if;
  if p ? 'deck' and length((p->'deck')::text) > 20000 then return '{"error":"length"}'; end if;
  update ny.room set updated_at = now(), state = state
    || case when p ? 'deck' then jsonb_build_object('deck', p->'deck') else '{}' end
    || case when p ? 'card' then jsonb_build_object('card', (p->>'card')::int) else '{}' end
  where id = 1 returning state into s;
  return jsonb_build_object('ok', true, 'state', s);
end $$;
revoke all on function public.ny_deck(text, jsonb) from public;
grant execute on function public.ny_deck(text, jsonb) to anon;

-- 카운트다운이 끝나면 이어서 틀 영상(after)을 정하거나, 이어 틀던 영상을 운영자 조작으로 넘겨받는다.
create or replace function public.ny_after(p_pass text, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb; s jsonb; t bigint := ny.ms(clock_timestamp());
begin
  r := public.ny_host(p_pass, 'auth');
  if r ? 'error' then return r; end if;
  if p ? 'after' then
    update ny.room set updated_at = now(), state = state || jsonb_build_object('after', p->'after') where id = 1 returning state into s;
  else
    update ny.room set updated_at = now(), state = state
      -- 앞으로 예약된 카운트다운은 그대로 둔다
      || case when jsonb_typeof(state->'count') = 'object' and (state->'count'->>'start')::bigint > t then '{}' else '{"count":null}'::jsonb end
      || jsonb_build_object('scene', 'video', 'video',
      (p->'video') || jsonb_build_object('playing', (p->>'playing')::boolean, 'pos', greatest(0, (p->>'pos')::numeric), 'at', t))
    where id = 1 returning state into s;
  end if;
  return jsonb_build_object('ok', true, 'state', s);
end $$;
revoke all on function public.ny_after(text, jsonb) from public;
grant execute on function public.ny_after(text, jsonb) to anon;

-- 10대 뉴스 상영: 카드와 클립이 이어지는 시간표에서 지금 몇 초 지점(off)인지만 저장한다.
create or replace function public.ny_show(p_pass text, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb; s jsonb;
begin
  r := public.ny_host(p_pass, 'scene', '{"scene":"show"}');
  if r ? 'error' then return r; end if;
  update ny.room set updated_at = now(), state = state || jsonb_build_object('show', jsonb_build_object(
    'off', greatest(0, (p->>'off')::numeric), 'playing', (p->>'playing')::boolean, 'at', ny.ms(clock_timestamp())))
  where id = 1 returning state into s;
  return jsonb_build_object('ok', true, 'state', s);
end $$;
revoke all on function public.ny_show(text, jsonb) from public;
grant execute on function public.ny_show(text, jsonb) to anon;

-- 모든 화면을 한꺼번에 다시 맞추거나(full=false) 새로고침한다(full=true).
create or replace function public.ny_sync(p_pass text, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb; s jsonb;
begin
  r := public.ny_host(p_pass, 'auth');
  if r ? 'error' then return r; end if;
  update ny.room set updated_at = now(), state = state || jsonb_build_object('sync', jsonb_build_object(
    'n', ny.ms(clock_timestamp()), 'full', coalesce((p->>'full')::boolean, false)))
  where id = 1 returning state into s;
  return jsonb_build_object('ok', true, 'state', s);
end $$;
revoke all on function public.ny_sync(text, jsonb) from public;
grant execute on function public.ny_sync(text, jsonb) to anon;

-- 사진과 낙서: 채팅 한 줄(body 는 '사진' 또는 '낙서')에 그림을 붙인다. p_pass 가 있으면 진행자로 올린다.
create or replace function public.ny_pic_add(p_device text, p_nick text, p_data text, p_ratio real, p_doodle boolean, p_pass text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_pic uuid; v_nick text := btrim(p_nick); d bytea; m text; v_host boolean := p_pass is not null;
begin
  if v_host then
    if public.ny_host(p_pass, 'auth') ? 'error' then return '{"error":"pass"}'; end if;
  else
    if length(p_device) not between 16 and 64 or length(v_nick) not between 1 and 12 then return '{"error":"name"}'; end if;
    if not (select (state->>'chatOpen')::boolean from ny.room where id = 1) then return '{"error":"closed"}'; end if;
    if exists (select 1 from ny.people where device = p_device and blocked) then return '{"error":"blocked"}'; end if;
    if (select count(*) from ny.messages where device = p_device and pic is not null and created_at > now() - interval '15 seconds') >= 3 then return '{"error":"fast"}'; end if;
  end if;
  if length(p_data) not between 100 and 560000 or p_ratio is null or not p_ratio between .2 and 5 then return '{"error":"pic"}'; end if;
  if (select count(*) from ny.pics) >= 1500 then return '{"error":"full"}'; end if;
  begin d := decode(p_data, 'base64'); exception when others then return '{"error":"pic"}'; end;
  m := case when substr(d, 1, 3) = '\xffd8ff'::bytea then 'image/jpeg' when substr(d, 1, 8) = '\x89504e470d0a1a0a'::bytea then 'image/png' end;
  if m is null then return '{"error":"pic"}'; end if;
  insert into ny.pics (mime, data) values (m, d) returning id into v_pic;
  insert into ny.messages (device, nick, body, host, pic, ratio)
    values (case when v_host then 'host' else p_device end, case when v_host then '진행자' else v_nick end, case when p_doodle then '낙서' else '사진' end, v_host, v_pic, p_ratio) returning id into v_id;
  return jsonb_build_object('id', v_id, 'p', v_pic);
end $$;
-- 지운 글의 그림은 주소를 알아도 볼 수 없다.
create or replace function public.ny_pic(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('m', p.mime, 'd', encode(p.data, 'base64')) from ny.pics p
  where p.id = p_id and exists (select 1 from ny.messages where pic = p_id and removed_at is null)
$$;
revoke all on function public.ny_pic_add(text, text, text, real, boolean, text), public.ny_pic(uuid) from public;
grant execute on function public.ny_pic_add(text, text, text, real, boolean, text), public.ny_pic(uuid) to anon;

-- 운영자 타임라인: { start: 시작 시각(ms), now: 진행 중인 순서, at: 그 순서를 시작한 시각, items: [{ id, kind, src, name, sec }] }
create or replace function public.ny_plan(p_pass text, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb; s jsonb;
begin
  r := public.ny_host(p_pass, 'auth');
  if r ? 'error' then return r; end if;
  if jsonb_typeof(p->'plan'->'items') is distinct from 'array' or length((p->'plan')::text) > 8000 then return '{"error":"length"}'; end if;
  update ny.room set updated_at = now(), state = state || jsonb_build_object('plan', p->'plan') where id = 1 returning state into s;
  return jsonb_build_object('ok', true, 'state', s);
end $$;
revoke all on function public.ny_plan(text, jsonb) from public;
grant execute on function public.ny_plan(text, jsonb) to anon;

-- 전체 플레이: 순서표를 처음부터 끝까지 잇는다. run = { id: 순서, off: 그 순서의 몇 초, at: 그 위치였던 시각, playing }
create or replace function public.ny_run(p_pass text, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb; s jsonb; v_play boolean := coalesce((p->>'playing')::boolean, true);
begin
  r := public.ny_host(p_pass, 'auth');
  if r ? 'error' then return r; end if;
  if length(p->>'id') not between 1 and 200 or length(p->>'id') is null then return '{"error":"length"}'; end if;
  update ny.room set updated_at = now(), state = state || jsonb_build_object('scene', 'wait', 'video', null, 'run', jsonb_build_object(
    'id', p->>'id', 'off', greatest(0, coalesce((p->>'off')::numeric, 0)), 'playing', v_play,
    'at', ny.ms(clock_timestamp()) + case when v_play then 800 else 0 end) || case when p ? 'till' then jsonb_build_object('till', (p->>'till')::bigint) else '{}' end) where id = 1 returning state into s;
  return jsonb_build_object('ok', true, 'state', s);
end $$;
revoke all on function public.ny_run(text, jsonb) from public;
grant execute on function public.ny_run(text, jsonb) to anon;
