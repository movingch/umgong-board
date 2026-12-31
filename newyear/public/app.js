import { player, stash, opened } from './player.js';
import { fireworks, tick, chord, unlock, audio } from './fx.js';
import { sound, loadSound, rush } from './music.js';
import { showView, elapsed, total } from './show.js';
import { runView, held, holdOf, armed, fired, firstAfter, CHEER, GAP, NEW_YEAR } from './run.js';
import { mountReel } from './news-reel.js';
import { pickPhoto, doodle, picture } from './pic.js';
import { crowd } from './crowd.js';
import { picker } from './picker.js';
import { STICKERS, EMOJI, sticker } from './stickers.js';

const $ = (id) => document.getElementById(id);
export const isHost = location.pathname.replace(/\/$/, '') === '/host';
const EVENING = NEW_YEAR - 6 * 3600e3;

const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const tab = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} } };
let device = store.get('ny-device');
if (!device) store.set('ny-device', device = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));

let nick = '', state = null, offset = 0, fresh = 0;
// 운영자의 가상 시뮬레이션: 이 화면의 시계만 warp 만큼 옮기고, 서버에서 온 실제 상태는 ghost 에 따로 받아 둔다
let warp = 0, ghost = null;
const now = () => Date.now() + offset + warp;
export const rehearsal = {
  on: () => !!ghost,
  saved: () => ghost.real,
  real: () => now() - warp,
  start(at) { ghost = { real: state }; this.turn(at); },
  turn(at) { warp = at - Date.now() - offset; },
  stop() { const { real } = ghost; ghost = null; warp = 0; apply(real); stagePlayer.resync(); },
};

export async function post(path, body) {
  const r = await fetch('/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('server');
  return r.json();
}

/* 서버 시계 맞추기: 왕복이 가장 짧았던 표본을 쓴다 */
let clockRtt = Infinity, drift = Date.now() - performance.now(), clockAt = 0;
async function syncClock() {
  let best = Infinity, to = 0;
  clockAt = Date.now();
  for (let i = 0; i < 5; i++) {
    try {
      const a = performance.now(), skew = Date.now() - a;
      const { now: t } = await (await fetch('/api/time', { cache: 'no-store', signal: AbortSignal.timeout(4000) })).json();
      const rtt = performance.now() - a;
      if (rtt < best) { best = rtt; to = t + rtt / 2 - Date.now(); drift = skew; }
      if (clockRtt === Infinity) offset = to;                    // 처음에는 하나라도 받는 대로 쓴다
    } catch {}
  }
  if (best === Infinity) return;
  // 이번 측정의 오차 안이면 더 정확했던 값을 그대로 둔다. 느린 인터넷에서 숫자가 흔들리지 않게
  if (best < clockRtt || Math.abs(to - offset) > best / 2 + 20) { offset = to; clockRtt = best; }
}
// 보는 중에 휴대폰 시계가 바뀌면 바로 다시 맞춘다
function watchClock() {
  if (Math.abs(Date.now() - performance.now() - drift) > 250 && Math.abs(Date.now() - clockAt) > 3000) { clockRtt = Infinity; syncClock().then(() => stagePlayer.resync()); }
}

/* 채팅 */
const list = $('msgs'), rows = new Map(), mine = new Set();
let cleared = 0;
const atEnd = () => list.scrollHeight - list.scrollTop - list.clientHeight < 80;
const toEnd = () => { pinned = true; list.scrollTop = list.scrollHeight; $('jump').hidden = true; };
let pinned = true;
new ResizeObserver(() => { if (pinned) toEnd(); }).observe(list);
list.addEventListener('scroll', () => { pinned = atEnd(); if (pinned) $('jump').hidden = true; }, { passive: true });
$('jump').onclick = toEnd;

function row(m, cls = '') {
  const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span');
  li.className = `m ${m.h ? 'host' : ''} ${cls}`;
  b.textContent = m.h ? `${m.n} · 진행` : m.n;
  const art = /^:([^:\s]+):$/.exec(m.b), pic = art && sticker(art[1]);
  if (m.p || m.url) { li.classList.add('pic'); s.append(picture(m.url || `/api/pic?id=${m.p}`, m.r, m.b)); }
  else if (pic) { li.classList.add('pic'); s.append(pic); } else s.textContent = m.b;
  li.append(b, s);
  if (isHost && (!m.h || m.p) && m.id) host?.actions(li, m);
  return li;
}
function renderChat(d) {
  const stick = pinned;
  if (d.cleared > cleared) { cleared = d.cleared; for (const [id, el] of rows) if (id <= cleared) { el.remove(); rows.delete(id); } }
  for (const id of d.gone) { rows.get(id)?.remove(); rows.delete(id); }
  let added = false;
  for (const m of d.msgs) {
    if (rows.has(m.id)) continue;
    const el = row(m, mine.has(m.id) ? 'me' : '');
    // 늦게 도착한 앞 번호도 제자리에 끼운다
    let before = null;
    for (const [id, e] of [...rows].slice(-90)) if (id > m.id && (!before || id < before.id)) before = { id, e };
    before ? before.e.before(el) : list.insertBefore(el, list.querySelector('.wait'));
    rows.set(m.id, el); added = true;
  }
  while (rows.size > 400) { const [id, el] = rows.entries().next().value; el.remove(); rows.delete(id); }
  let empty = list.querySelector('.empty');
  if (!list.querySelector('.m')) {
    if (!empty) { empty = document.createElement('li'); empty.className = 'empty'; empty.textContent = '첫 인사를 남겨 보세요.'; list.append(empty); }
  } else empty?.remove();
  if (added) stick ? toEnd() : ($('jump').hidden = false);
}

let statusTimer;
function status(text, keep) {
  clearTimeout(statusTimer);
  $('status').textContent = text; $('status').hidden = !text;
  if (text && !keep) statusTimer = setTimeout(() => status(''), 4000);
}
const ERR = { closed: '지금은 채팅이 잠시 닫혀 있어요.', blocked: '채팅을 보낼 수 없는 상태예요.', fast: '조금 천천히 보내 주세요.', length: '200자까지 보낼 수 있어요.', name: '이름을 다시 확인해 주세요.', pic: '이 그림은 보낼 수 없어요. 다른 그림으로 해 보세요.', full: '오늘 보낼 수 있는 사진이 모두 찼어요.' };

async function send(text) {
  text = text.trim().replace(/\n{3,}/g, '\n\n');
  if (!text) return true;
  if (isHost) return host.say(text);
  return deliver({ n: nick, b: text }, () => post('say', { device, nick, body: text }));
}
// 보낸 글이나 그림을 먼저 화면에 띄우고, 실패하면 거둔다
async function deliver(m, go) {
  const el = row(m, 'me wait');
  list.querySelector('.empty')?.remove();
  list.append(el); toEnd();
  try {
    const r = await go();
    if (r.error) { status(ERR[r.error] || '보내지 못했어요.'); el.remove(); return false; }
    mine.add(r.id);
    if (isHost) host.actions(el, { id: r.id, h: true });
    if (rows.has(r.id)) { rows.get(r.id).classList.add('me'); el.remove(); }
    else { el.classList.remove('wait'); rows.set(r.id, el); }
    return true;
  } catch { status('인터넷 연결을 확인하고 다시 보내 주세요.'); el.remove(); return false; }
}
$('say').onsubmit = async (e) => {
  e.preventDefault();
  const text = $('body').value;
  write('');
  if (!(await send(text)) && !$('body').value) write(text);
};
/* 입력칸: Enter 는 보내기, Shift+Enter 는 줄바꿈. 칸은 다섯 줄까지 저절로 커진다.
   한글을 조합하는 중의 Enter 는 글자가 다 맞춰진 뒤 줄바꿈이 들어오려는 순간(beforeinput)에 보내야 두 번 가거나 끝 글자가 남지 않는다. */
const write = (text) => { $('body').value = text; grow(); };
const grow = () => { const b = $('body'); b.style.height = ''; if (b.value) b.style.height = b.scrollHeight + 2 + 'px'; };
let shift = false;
const breaks = (e) => !shift && /^insert(LineBreak|Paragraph)$/.test(e.inputType);
const submit = () => setTimeout(() => $('send').click());
$('body').addEventListener('keydown', (e) => {
  shift = e.shiftKey;
  if (e.key === 'Enter' && !shift && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); if (!e.repeat) submit(); }
});
$('body').addEventListener('blur', () => { shift = false; });
$('body').addEventListener('beforeinput', (e) => { if (breaks(e) && e.cancelable) { e.preventDefault(); submit(); } });
$('body').addEventListener('input', (e) => {
  // 막을 수 없었던 줄바꿈은 도로 빼고 보낸다
  if (breaks(e)) { const b = $('body'), i = b.selectionStart; if (b.value[i - 1] === '\n') b.value = b.value.slice(0, i - 1) + b.value.slice(i); submit(); }
  grow();
});
const sendPic = (x) => deliver({ n: nick, b: x.doodle ? '낙서' : '사진', url: x.url, r: x.ratio },
  () => post('pic', { device, nick, ...(isHost && { pass: host.pass }), data: x.url.split(',')[1], ratio: x.ratio, doodle: x.doodle }));
for (const [t, f] of [['📷 사진', () => pickPhoto(sendPic, status)], ['✏️ 낙서', () => doodle(sendPic)]]) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.className = 'tool'; b.onclick = f; $('quick').append(b);
}
for (const t of ['새해 복 많이 받으세요!', '아멘 🙏', '감사합니다 💛', '👏👏👏', '사랑합니다 ❤️']) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = t;
  b.onclick = () => { b.disabled = true; setTimeout(() => { b.disabled = false; }, 1200); send(t); };
  $('quick').append(b);
}

/* 이모티콘 */
const tray = $('tray'), face = $('face');
function openTray(on) {
  if (on && !tray.childElementCount) buildTray();
  tray.hidden = !on; face.setAttribute('aria-expanded', on);
  if (on) { $('body').blur(); toEnd(); }
}
function buildTray() {
  const tabs = document.createElement('div'), pics = document.createElement('div'), emo = document.createElement('div');
  tabs.className = 'tabs'; pics.className = 'pics'; emo.className = 'emo';
  const show = (i) => { pics.hidden = i !== 0; emo.hidden = i !== 1; [...tabs.children].forEach((b, j) => b.setAttribute('aria-pressed', i === j)); };
  ['이모티콘', '이모지'].forEach((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => show(i); tabs.append(b); });
  for (const code of Object.keys(STICKERS)) {
    const b = document.createElement('button'); b.type = 'button'; b.append(sticker(code));
    b.onclick = () => { openTray(false); send(`:${code}:`); };
    pics.append(b);
  }
  for (const [name, set] of EMOJI) {
    const h = document.createElement('h2'), g = document.createElement('div'); h.textContent = name;
    for (const e of set.split(' ')) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = e;
      b.onclick = () => { const i = $('body'); if (i.value.length + e.length <= 200) write(i.value + e); };
      g.append(b);
    }
    emo.append(h, g);
  }
  tray.append(tabs, pics, emo); show(0);
}
face.onclick = () => openTray(tray.hidden);
$('body').addEventListener('focus', () => openTray(false));
// 보내기를 눌러도 자판이 내려가지 않게
$('send').addEventListener('pointerdown', (e) => { if (document.activeElement === $('body')) e.preventDefault(); });

/* 무대 */
const stagePlayer = player($('video'), $('sound'), now, (id) => { failed.add(id); draw(); });
let lastN = null, partyFor = null;
const pad = (n) => String(n).padStart(2, '0');

/* 카운트다운이 끝나고 잠시 축하한 뒤, 정해 둔 영상을 모든 화면이 스스로 이어 튼다 */
// 영상에 next 가 있으면 끝난 뒤 저절로 이어진다. at 부터 차례로 틀 때 지금 나올 영상을 찾는다
function follow(v, at, t, tag) {
  for (; v; v = v.next) {
    if (t < at + v.dur * 1000) return { ...v, n: tag + v.src, playing: true, pos: 0, at };
    at += v.dur * 1000 + GAP;
  }
}
const failed = new Set();
function view(t) {
  const c = state.count;
  // 카운트다운을 기다리던 중이면 노래와 사진이 카운트다운 바로 앞까지 이어진다
  const h = held(state, t, plain(c && t >= c.start - 5000 && t < c.start ? c.start - 5001 : t));
  return h.held ? h : plain(t);
}
function plain(t) {
  // 순서가 길어져 0시와 겹치면 나오던 영상을 멈춰, 카운트다운 음악과 소리가 섞이지 않게 한다
  const z = state.count;
  if (z && t >= z.start - 5000 && t < z.start + z.seconds * 1000) return { ...state, auto: true, scene: 'wait', video: null, up: firstAfter(state) };
  if (state.run) return runView(state, t, failed);
  const c = state.count, a = state.after;
  if (!c || t < c.start + c.seconds * 1000) {
    // 10대 뉴스만 따로 틀었을 때도 다 나오면 대기 화면으로 돌아간다
    if (state.scene === 'show' && state.deck) return state.show?.playing && elapsed(state.show, t) > total(state.deck) + 3 ? { ...state, scene: 'wait', video: null } : showView(state, t, failed);
    const v = state.scene === 'video' && state.video, end = v?.playing && v.dur && v.at + Math.round((v.dur - v.pos) * 1000);
    if (!end || t < end) return state;
    const on = v.next && follow(v.next, end + GAP, t, v.n + '+');
    // 마지막 영상까지 끝나면 새해 뒤에는 축하 화면, 그 전에는 대기 화면
    return on ? { ...state, auto: true, video: on } : { ...state, scene: t >= NEW_YEAR ? 'happy' : 'wait', video: null };
  }
  const end = c.start + c.seconds * 1000, at = end + CHEER;
  // 0시에는 앞서 틀던 영상의 소리도 멈춘다
  const on = a && t >= at && follow(a, at, t, 'after' + c.start);
  return on ? { ...state, scene: 'video', auto: true, video: on } : { ...state, scene: 'happy', video: null };
}
const reel = mountReel($('reel')), strip = mountReel($('strip'));
let shownVideo;
// 대기 화면이 떠 있는 동안 되풀이되는 노래. 모든 화면이 같은 자리를 듣는다
const REST = { src: '/media/wait-loop.mp3', kind: 'file', loop: true, n: 'rest', dur: 192.552, playing: true, pos: 0, at: NEW_YEAR - 864e5 };
// 노래를 얼마나 크게 틀지(0은 틀지 않음). 자동 시작, 카운트다운, 곧 이어질 영상 앞에서 4초 동안 잦아든다
function resting(s, t) {
  const c = state.count, v = holdOf(state);
  if (s.scene !== 'wait' || s.song) return 0;
  const next = armed(state) ? state.plan.start - 500 : Infinity, soft = (end) => Math.max(0, Math.min(1, (end - t) / 4000));
  if (!c || t >= c.start + c.seconds * 1000) return soft(next);
  const end = v && c.start + c.seconds * 1000 === NEW_YEAR ? c.start - v.dur * 1000 - 1500 : c.start - 5000;
  return soft(Math.min(end, next));
}
function draw() {
  if (!state) return;
  if (armed(state) && fired(state, now()) !== state) return apply(state);
  const t = now(), c = state.count; let s = view(t);
  // 기다리는 영상의 자막(list[].note). 영상을 못 여는 화면에도 똑같이 나온다
  const note = s.held && s.video.note;
  if (note) $('note').textContent = note;
  $('app').classList.toggle('noted', !!note);
  // 잠긴 영상을 아직 열지 못한 화면에서는 대기 화면을 둔 채 노래만 틀고, 열리면 그 자리부터 영상으로 바뀐다
  if (s.held && !opened(s.video.src)) s = { ...s, scene: 'wait', video: null, song: s.video.song && { ...s.video, src: s.video.song, n: 'song' } };
  const calm = resting(s, t);
  if (calm) s = { ...s, song: REST };
  // 0시에 바로 나올 영상은 기다리는 동안 미리 받아 둔다
  const up = s.up || s.video?.next?.src || state.after?.src || (t > NEW_YEAR - 600e3 && firstAfter(state)) || null;
  if (!$('enter').open) for (const v of state.list) if (v.key) stash(v);
  const vkey = JSON.stringify([up, s.scene, s.scene === 'video' ? s.video : s.song, s.showing && [s.card, s.ended, s.scene]]);
  if (vkey !== shownVideo) {
    shownVideo = vkey;
    drawDeck(s);
    $('app').classList.toggle('film', !!s.showing); people.fit();
    stagePlayer.set(s.scene === 'video' ? s.video : s.song || null);
    stagePlayer.next(up);
    $('app').classList.toggle('upright', s.scene === 'video' && !!s.video?.tall);
    host?.state(s, state);
  }
  let phase = null, n = null;
  if (c) {
    const end = c.start + c.seconds * 1000;
    if (t >= end) phase = 'done';
    else if (t >= c.start) { phase = 'count'; n = Math.ceil((end - t) / 1000); }
    else if (c.start - t <= 5000 && !s.held) phase = 'ready';
  }
  const happy = (phase === 'done' && !s.auto) || (s.scene === 'happy' && !phase);
  const key = c?.start;

  $('app').classList.toggle('tall', phase === 'ready' || phase === 'count' || happy || (s.scene === 'deck' && !s.showing));
  $('count').hidden = phase !== 'ready' && phase !== 'count';
  $('count-ready').hidden = phase !== 'ready';
  $('happy').hidden = !happy;
  $('wait').hidden = happy || !!phase || s.scene !== 'wait';
  $('notice').hidden = happy || phase === 'ready' || phase === 'count' || s.scene !== 'notice';
  $('notice-text').textContent = s.notice;
  $('deck').hidden = happy || phase === 'ready' || phase === 'count' || s.scene !== 'deck';
  $('video').hidden = happy || s.scene !== 'video';
  const film = !happy && phase !== 'ready' && phase !== 'count' && s.showing, scene = film && s.reel;
  // 사라지는 쪽은 투명해질 때까지 그대로 두어 겹치며 바뀐다
  const put = (el, r, on) => {
    el.classList.toggle('on', on);
    if (on) r.update({ ...s.reel, item: s.deck.items[s.card] || { title: s.deck.title }, index: s.card, total: s.deck.items.length, playing: s.show.playing });
    else if (getComputedStyle(el).opacity === '0') r.clear();
  };
  put($('reel'), reel, !!scene && scene.phase !== 'clip');
  put($('strip'), strip, !!scene && scene.phase === 'clip' && !s.veil);
  $('veil').classList.toggle('on', !!film && !!s.veil);
  stagePlayer.volume(film ? s.volume ?? 1 : calm || 1);
  sound(film && !s.ended ? { t: elapsed(s.show, t), phase: s.reel?.phase || 'stay', card: s.card, into: s.reel?.t ?? 9, rise: s.veil, voice: s.voice, playing: s.show.playing, level: s.deck.music ?? 1 } : null);

  const drums = rush(c && t >= c.start - 5000 && t < c.start + c.seconds * 1000 ? (c.start - t) / 1000 + c.seconds : null);
  if (n !== lastN) {
    lastN = n;
    const el = $('count-num');
    el.textContent = n ?? '';
    el.classList.toggle('long', n > 9);
    el.classList.remove('beat'); void el.offsetWidth; el.classList.add('beat');
    if (n && n <= 10) { if (!drums) tick(n); people.beat(); }
  }
  if (happy) {
    const id = key ?? 'scene';
    if (partyFor !== id) {
      // 방금 0이 된 순간에만 크게 울린다. 늦게 들어온 사람에게는 불꽃만.
      if (phase === 'done' && t - (c.start + c.seconds * 1000) < 3000) chord();
      partyFor = id; fireworks.start($('fx'));
    }
  } else if (partyFor !== null) { partyFor = null; fireworks.stop(); }

  people.party(happy);

  let dawn = Math.max(0, Math.min(.35, .35 * (t - EVENING) / (NEW_YEAR - EVENING)));
  if (phase === 'count') dawn = .35 + .35 * (1 - n / c.seconds);
  if (happy || t >= NEW_YEAR) dawn = 1;
  $('stage').style.setProperty('--dawn', dawn.toFixed(3));

  const left = Math.max(0, NEW_YEAR - t), sec = Math.ceil(left / 1000);
  $('left-time').textContent = left ? `${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}` : '2027';
  $('left-label').textContent = left ? '2027년까지 남은 시간' : '새해 복 많이 받으세요';
  host?.draw(t);
}
let shown = '';
function drawDeck(s) {
  if (s.scene !== 'deck' || !s.deck) { shown = ''; return; }
  const items = s.deck.items, it = items[s.card], key = s.card + JSON.stringify(it || s.deck.title);
  if (key === shown) return;
  shown = key;
  const d = $('deck');
  d.classList.toggle('cover', !it);
  $('deck-no').textContent = it ? it.no : '';
  $('deck-date').textContent = it?.date || '';
  $('deck-title').textContent = it ? it.title : s.deck.title;
  $('deck-body').textContent = it?.body || '';
  $('deck-src').textContent = it?.src ? `출처 ${it.src}` : '';
  $('deck-page').textContent = it ? `${s.card + 1} / ${items.length}` : '';
  d.classList.remove('turn'); void d.offsetWidth; d.classList.add('turn');
}
/* 운영자가 누른 '모두 맞추기'와 '모두 새로고침' */
let synced = 0;
function obey(s) {
  const n = s.sync?.n || 0, before = Math.max(synced, +tab.get('ny-sync') || 0), first = !state;
  if (n <= before) return;
  synced = n; tab.set('ny-sync', n);
  if (first) return;
  if (s.sync.full) {
    tab.set('ny-again', 1); tab.set('ny-draft', isHost ? '' : $('body').value);
    return void setTimeout(() => location.reload(), Math.random() * 400);
  }
  failed.clear(); syncClock().then(() => { stagePlayer.resync(); draw(); });
}
export function apply(s) {
  obey(s);
  state = s = fired(s, now());
  if (s.deck?.items.some((it) => it.clip)) loadSound(s.deck);
  const closed = !s.chatOpen && !isHost;
  $('body').disabled = face.disabled = $('send').disabled = closed;
  if (closed) openTray(false);
  $('body').placeholder = closed ? '지금은 채팅이 잠시 닫혀 있어요' : '메시지를 입력하세요';
  $('quick').hidden = closed;
  if (closed) document.querySelector('dialog.doodle, dialog.photo')?.close();
  drawDeck(view(now()));
  host?.state(view(now()), state);
  draw();
}
export const videoTime = () => stagePlayer.time();

/* 받아오기 */
let localUntil = 0;
export const holdFeed = () => { localUntil = Date.now() + 2500; };
let cut = null, hurry = false;
async function poll() {
  const c = cut = new AbortController(), late = setTimeout(() => c.abort(), 8000);
  try {
    const started = Date.now();
    const r = await fetch('/api/feed', { signal: c.signal });
    if (!r.ok) throw 0;
    const d = await r.json();
    renderChat(d);
    people.show(d);
    $('online').textContent = `${Math.max(d.online, 1)}명 함께하는 중`;
    // 운영자가 방금 누른 결과를, 그보다 오래된 응답이 덮지 않게 한다
    if (ghost) { if (started > localUntil) ghost.real = d.state; }
    else if (started > localUntil && JSON.stringify(fired(d.state, now())) !== JSON.stringify(state)) apply(d.state);
    if (fresh > 2) status('');
    fresh = 0;
  } catch { if (++fresh === 3) status('연결이 끊겨 다시 잇는 중이에요.', true); }
  clearTimeout(late);
  setTimeout(poll, hurry ? 50 : (fresh ? 2500 : 850) + Math.random() * 200);
  hurry = false;
}
const ping = () => post('ping', { device, nick: nick || '진행자', face: look.value }).catch(() => {});

/* 함께하는 사람들의 캐릭터 */
const look = picker($('pick'), store.get('ny-face'));
const people = crowd({ el: $('crowd'), stage: $('stage'), room: $('left'), app: $('app'), off: isHost, me: () => nick, look, change(v) { store.set('ny-face', v); ping(); } });

/* 입장 */
let host = null;
const dlg = $('enter');
dlg.addEventListener('cancel', (e) => e.preventDefault());
if (isHost) {
  document.documentElement.classList.add('host-mode');
  dlg.querySelector('h2').textContent = '운영자 화면';
  $('enter-label').textContent = '운영자 비밀번호';
  Object.assign($('nick'), { type: 'password', maxLength: 40, autocomplete: 'current-password', value: store.get('ny-pass') || '' });
  dlg.querySelector('.hint').textContent = '교인에게는 이 주소를 알려 주지 마세요.';
} else $('nick').value = store.get('ny-nick') || '';
dlg.showModal();
const clock = syncClock();

$('enter-form').onsubmit = async (e) => {
  e.preventDefault();
  unlock(); stagePlayer.warm();
  const v = $('nick').value.trim(), btn = dlg.querySelector('[type=submit]');
  if (!v) return void ($('enter-error').textContent = '이름을 적어 주세요.');
  btn.disabled = true;
  try {
    if (isHost) {
      const r = await post('host', { pass: v, action: 'auth' });
      if (r.error) return void ($('enter-error').textContent = '비밀번호가 맞지 않아요.');
      store.set('ny-pass', v);
      host = (await import('./host.js')).init(v, now);
    } else { nick = v; store.set('ny-nick', v); }
    store.set('ny-face', look.value);
  } catch { return void ($('enter-error').textContent = '연결이 불안정해요. 다시 눌러 주세요.'); }
  finally { btn.disabled = false; }
  await Promise.race([clock, new Promise((r) => setTimeout(r, 1500))]);
  dlg.close(); $('app').inert = false;
  ping(); setInterval(ping, 10000);
  setInterval(syncClock, 5 * 60000);
  setInterval(() => { watchClock(); draw(); }, 100); awake();
  poll();
};
// 보고 있는 동안 휴대폰 화면이 꺼지지 않게
const awake = () => navigator.wakeLock?.request('screen').catch(() => {});
// 창을 닫으면 서버에 알려 곧 빠지게 하고, 접어 두기만 한 사람은 서버가 계속 남겨 둔다. 돌아오거나 인터넷이 바뀌면 바로 다시 이어 받는다.
const leave = (gone) => { if (!dlg.open) navigator.sendBeacon?.('/api/leave', new Blob([JSON.stringify({ device, gone })], { type: 'application/json' })); };
const back = () => { if (dlg.open) return; ping(); hurry = true; cut?.abort(); };
document.addEventListener('visibilitychange', () => {
  if (dlg.open) return;
  if (document.hidden) return leave(false);
  awake(); back(); syncClock().then(() => stagePlayer.resync());
});
addEventListener('pagehide', () => leave(true));
addEventListener('pageshow', (e) => { if (e.persisted) back(); });
addEventListener('online', back);

// 강제로 새로고침된 화면은 이름을 다시 묻지 않고 들어간다. 소리는 브라우저 규칙 때문에 한 번 눌러야 나온다.
addEventListener('pointerup', () => {
  if (dlg.open) return;
  $('touch').hidden = true;
  if (audio()?.state === 'running') return;
  unlock(); stagePlayer.warm(); stagePlayer.sound();
});
if (tab.get('ny-again')) {
  tab.set('ny-again', '');
  write(tab.get('ny-draft') || '');
  if ($('nick').value.trim()) {
    $('enter-form').requestSubmit();
    dlg.addEventListener('close', () => setTimeout(() => { $('touch').hidden = audio()?.state === 'running'; }, 400), { once: true });
  }
}

// 휴대폰 자판이 올라와도 입력창이 가려지지 않게
const vv = window.visualViewport;
let full = { w: 0, h: 0 };
const sizeUp = () => {
  if (vv.width !== full.w) full = { w: vv.width, h: 0 };
  full.h = Math.max(full.h, vv.height);
  $('app').classList.toggle('typing', full.h - vv.height > 130);
};
if (vv && !isHost) sizeUp();
if (vv && !isHost) vv.addEventListener('resize', () => { sizeUp(); $('app').style.setProperty('--vh', vv.height + 'px'); window.scrollTo(0, 0); });

/* 전체화면: 무대를 옮기지 않고 넓히기만 해서 나오던 영상과 소리가 끊기지 않는다.
   아이폰처럼 전체화면을 막는 곳에서는 브라우저 창 안을 가득 채운다. 세로로 든 휴대폰에서는 가로 화면을 눕혀 크게 보여 준다. */
const root = document.documentElement;
function widen(on, ask = true) {
  const a = $('app');
  if (a.classList.contains('full') === on) return;
  a.classList.toggle('full', on); tab.set('ny-full', on ? 1 : '');
  $('wide').textContent = on ? '✕ 작게 보기' : '전체화면';
  if (on) { document.activeElement?.blur?.(); openTray(false); if (ask) root.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {}); }
  else { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); people.fit(true); }
}
if (!isHost) {
  $('wide').hidden = false;
  $('wide').onclick = () => widen(!$('app').classList.contains('full'));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') widen(false); });
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) widen(false);
    // 주소창이 사라졌다 돌아온 것을 자판이 올라온 것으로 잘못 보지 않게
    for (const ms of [0, 600]) setTimeout(() => { if (vv) { full.h = 0; sizeUp(); $('app').style.setProperty('--vh', vv.height + 'px'); } people.fit(true); }, ms);
  });
  if (tab.get('ny-full')) widen(true, false);
}
