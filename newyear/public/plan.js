// 운영자 타임라인: 순서를 넣고 빼고 옮기며, 몇 시에 시작해 얼마나 걸리는지 보여 준다. 다음 순서로 넘기는 것은 운영자가 한다.
import { elapsed, total } from './show.js';
import { NEW_YEAR, CHEER, GAP, planOf, startOf, lead, fileOf, nameOf, lenOf, runAt, holdOf, armed } from './run.js';

const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (textContent, onclick, className = '') => h('button', { type: 'button', textContent, onclick, className });
const hms = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const clockOf = (ms) => hms.format(ms);
export const mmss = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const said = (s) => { s = Math.round(Math.abs(s)); const H = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; if (H) s -= s % 60; return [H && `${H}시간`, m && `${m}분`, (s % 60 || !(H || m)) && `${s % 60}초`].filter(Boolean).join(' '); };

/** 순서마다 시작 시각(at), 길이(dur), 상태(done·on·wait)와 카운트다운까지 남는 시간(spare, 초)을 셈한다. */
export function schedule(s, t, videoAt) {
  const { items, now, at, began = {} } = planOf(s), start = startOf(s), early = start - 3600e3, c = s.count, sec = c?.seconds || 10;
  const zero = c && t < c.start + (sec + 3600) * 1000 ? c.start : NEW_YEAR - sec * 1000, k = items.findIndex((x) => x.kind === 'count');
  const w = s.run && runAt(s, t);
  const run = w ? (k >= 0 && t >= zero && t < zero + sec * 1000 ? k : w.x ? w.i : -1) : items.findIndex((x) => x.kind === 'count' ? t >= zero && t < zero + sec * 1000 : t >= zero && t < zero + sec * 1000 ? false
    : x.kind === 'news' ? s.showing && !s.ended : x.kind === 'file' ? s.scene === 'video' && !s.showing && s.video?.src === x.src : x.id === now && s.scene === 'notice');
  // 시작 한 시간보다 더 전에 눌러 본 것은 연습으로 보고 지난 순서로 치지 않는다
  let mark = w ? (w.x ? w.i : w.i - 1) : Math.max(run, at >= early ? items.findIndex((x) => x.id === now) : -1); if (k >= 0 && t >= zero + sec * 1000 && !(w && w.x && w.i < k)) mark = Math.max(mark, k);
  let clock = start, spare = null;
  const out = items.map((x, i) => {
    const dur = lenOf(s, x), step = dur && dur * 1000 + GAP;
    if (x.kind === 'count') { spare = (zero - Math.max(clock, mark < i ? t : 0)) / 1000; clock = zero + sec * 1000 + CHEER; return { x, dur, at: zero, state: i === run ? 'on' : t >= zero + sec * 1000 ? 'done' : 'wait', gone: Math.max(0, (t - zero) / 1000) }; }
    if (i === run) {
      const gone = w ? w.e : x.kind === 'news' ? elapsed(s.show, t) : x.kind === 'file' ? videoAt : (t - at) / 1000, a = t - gone * 1000;
      clock = Math.max(t, a + step);
      return { x, dur, at: a, state: 'on', gone };
    }
    if (w && !w.cheer && !(w.hold && s.run.id === items[w.i].id) && i < w.i && !(i < k && w.i > k)) {   // 전체 플레이가 지나온 순서는 지금 위치에서 거꾸로 셈한다
      let a = w.a; for (let j = w.i - 1; j >= i; j--) a -= items[j].kind === 'count' ? 0 : lenOf(s, items[j]) * 1000 + GAP;
      return { x, dur, at: a, state: 'done', gone: dur };
    }
    if (i <= mark) { const a = clock; clock += step; return { x, dur, at: began[x.id] >= early ? began[x.id] : a, state: 'done', gone: dur }; }
    clock = Math.max(clock, t);   // 늦어지면 남은 순서가 함께 밀린다
    const a = clock; clock += step;
    return { x, dur, at: a, state: 'wait', gone: 0 };
  });
  return { out, spare: k < 0 || t >= zero ? null : spare, end: clock };
}

export function timeline({ act, now, rehearsal, toast, videoTime, newsButtons, playFile, startCount, countLen, afterButton }) {
  // s 는 지금 보이는 화면, raw 는 저장된 상태. pick 은 고른 순서, cursor 는 쉬는 동안 옮겨 둔 시작 위치
  let s = null, raw = null, key = '', toolKey = '', last = 0, rows = [], sch = null, pick = null, cursor = null, lift = null, slide = null, fixed = 0, tap = {}, before = '';
  const chain = (v, plan = planOf(s)) => {
    // 뒤 순서에 '이어서 자동'이 켜져 있으면 그 영상을 달아 보낸다
    const i = plan.items.findIndex((x) => x.src === v.src), x = i >= 0 && plan.items[i + 1], f = x?.auto && x.kind === 'file' && fileOf(s, x);
    const { next, ...own } = v;
    return f ? { ...own, next: chain(f, plan) } : own;
  };
  const at = () => raw?.run ? runAt(raw, now()) : {};
  const seek = (id, off = 0, playing = true, when) => id && act('run', { id, off: Math.round(off * 100) / 100, playing, ...(when && { at: Math.round(when) }), ...till(id, off, playing) });
  // 지금 튼 것이 카운트다운 앞 순서까지 끝나는 시각. 자동 시작 시각에 아직 나오는 중인지 가릴 때 쓴다
  const till = (id, off, playing) => { const l = items(), i = l.findIndex((x) => x.id === id), k = countAt(); return playing && i >= 0 && i < k ? { till: Math.round(now() + lead(s, l.slice(i, k)) - off * 1000) } : {}; };
  const save = async (plan, done) => {
    // 전체 플레이 중에 순서를 바꿔도 지금 나오는 것은 그대로 이어지게, 먼저 지금 순서를 기준으로 삼는다
    const w = at(), on = w.x?.id || (w.hold && planOf(s).items[w.i].id);
    if (on && !plan.items.some((x) => x.id === on)) return void toast('지금 나오는 순서는 뺄 수 없어요.');
    if (on && on !== raw.run.id) await seek(on, w.e, w.hold || w.playing);
    if (plan.gap !== undefined) plan.start = Math.round(startOf({ ...s, plan }));
    if (now() >= plan.start) delete plan.auto;   // 지나간 시각으로는 다시 시작하지 않는다
    const r = await act('plan', { plan }, done), a = s.after && chain(s.after, plan);
    if (r && a && JSON.stringify(a) !== JSON.stringify(s.after)) await act('after', { after: a });
    return r;
  };
  const edit = (f, done) => { const p = structuredClone(planOf(s)); f(p.items, p); return save(p, done); };
  const mark = (id) => { const p = planOf(s); if (p.items.some((x) => x.id === id)) { const at = Math.round(now()); return save({ ...p, now: id, at, began: { ...p.began, [id]: at } }); } };
  const move = (from, to) => from !== to && edit((l) => { const [x] = l.splice(from, 1); l.splice(to, 0, x); });
  const items = () => planOf(s).items, countAt = () => items().findIndex((x) => x.kind === 'count');
  const passed = (t = now()) => s.count ? t >= s.count.start + s.count.seconds * 1000 : t >= NEW_YEAR;

  // 0시보다 한참 전에 끝난 카운트다운은 연습이다
  const drill = (t = now()) => !!s.count && t < NEW_YEAR - 60e3 && t >= s.count.start + s.count.seconds * 1000;

  /* 전체 플레이 */
  async function toggle() {
    const w = at();
    if (w.x) return seek(w.x.id, w.e, !w.playing);
    if (w.hold) return act('scene', { scene: 'wait' }, '전체 플레이를 끝냈어요.');
    const l = items(), k = countAt(), over = passed() && !drill(), first = over && k >= 0 ? l[k + 1] : l.find((x) => x.kind !== 'count') || l[0], from = cursor || (first && { id: first.id, off: 0 });
    if (!from) return toast('순서를 먼저 넣어 주세요.');
    if (!over && k >= 0 && !(s.count?.start > now()) && now() < NEW_YEAR - countLen() * 1000 - 5000) await act('count', { seconds: countLen(), until: NEW_YEAR });
    cursor = null;
    await seek(from.id, from.off);
    if (!rehearsal.on()) toast(over ? '전체 플레이를 시작했어요.' : '전체 플레이를 시작했어요. 카운트다운은 0시에 맞춰 저절로 시작해요.');
  }
  /* 시간표의 한 곳으로 옮기기. i 번째 순서의 off 초, wait 는 카운트다운을 기다리는 '여유' 칸 */
  async function go(i, off, wait) {
    const x = items()[i], k = countAt(), playing = raw.run ? at().playing !== false : true;
    if (rehearsal.on()) return simTo(i, off, wait);
    if (x.kind === 'count' && !passed()) {
      if (raw.run) await seek(x.id);
      return toast('카운트다운은 0시에 맞춰 저절로 시작해요.');
    }
    if (x.kind === 'count') return;
    if (k >= 0 && i > k && !passed()) return toast('카운트다운 뒤의 순서예요. 미리 보려면 시뮬레이션을 눌러 주세요.');
    if (raw.run || sch.out.some((r) => r.state === 'on')) return seek(x.id, off, playing);
    cursor = { id: x.id, off }; pick = x.id; draw(now(), true);
  }

  /* 가상 시뮬레이션: 이 화면의 시계만 돌려 본다. 참여자에게는 아무것도 보내지 않는다 */
  const zeroAt = () => s.count ? s.count.start : NEW_YEAR - countLen() * 1000;
  const firstAt = () => Math.min(startOf(s), zeroAt() - lead(s, items().slice(0, Math.max(0, countAt()))) - 10e3);
  async function simTo(i, off, wait) {
    const l = items(), k = countAt(), x = l[i], zero = zeroAt(), pre = firstAt() + lead(s, l.slice(0, k < 0 ? i : Math.min(i, k)));
    const t = x.kind === 'count' ? wait === undefined ? zero + off * 1000 : pre + (zero - pre) * wait
      : k >= 0 && i > k ? s.count.start + s.count.seconds * 1000 + CHEER + lead(s, l.slice(k + 1, i)) + off * 1000 : pre + off * 1000;
    rehearsal.turn(t); await seek(x.id, x.kind === 'count' ? 0 : off, true, t);
  }
  async function simulate() {
    if (rehearsal.on()) return simEnd();
    const real = now();
    if (real > startOf(s) - 60e3 && real < NEW_YEAR + 1800e3) return toast('본 순서가 곧 시작되거나 진행 중이라 시뮬레이션을 열 수 없어요.');
    if (!items().length) return toast('순서를 먼저 넣어 주세요.');
    before = JSON.stringify(items()); cursor = null;
    rehearsal.start(firstAt());
    const { now: _, at: __, began: ___, auto, ...plan } = planOf(s);
    await act('plan', { plan }); await act('scene', { scene: 'wait' }); await act('count', { seconds: countLen(), until: NEW_YEAR });
    await simTo(0, 0); draw(now(), true);
  }
  function simEnd() {
    const l = items(), changed = JSON.stringify(l) !== before;
    rehearsal.stop();
    if (changed && confirm('시뮬레이션에서 바꾼 순서를 실제 순서에도 저장할까요?')) edit((_, p) => { p.items = l; }, '바꾼 순서를 저장했어요.');
    else toast('시뮬레이션을 끝냈어요. 실제 화면은 그대로예요.');
  }
  // 바뀌는 순간만 빨리 보도록, 다음 순서 5초 전으로 건너뛴다
  const nearNext = () => { const w = at(), k = countAt(); if (w.x) return simTo(w.i, Math.max(0, lenOf(s, w.x) - 5)); if (w.hold && now() < zeroAt() - 6000) { rehearsal.turn(zeroAt() - 6000); seek(items()[k].id, 0, true, now()); } };

  /* 한 순서만 시작하기 */
  async function start(x) {
    const i = items().findIndex((y) => y.id === x.id), r = sch.out[i], w = at();
    if (r.state === 'on') return w.x ? !w.playing && toggle() : x.kind === 'news' ? newsButtons()[0].click() : s.video && !s.video.playing ? act('transport', { playing: true, pos: videoTime().t }) : toast('지금 나오고 있어요.');
    if (rehearsal.on() || (raw.run && !w.end)) return go(i, 0);
    if (x.kind === 'count') return s.count && r.state === 'wait' ? toast('0시에 맞춰 예약되어 있어요. 지금 세려면 아래에서 먼저 취소해 주세요.') : startCount();
    if (x.kind === 'news') { await (s.show?.playing === false && elapsed(s.show, 0) > 0 && elapsed(s.show, 0) < total(s.deck) ? act('show', { off: s.show.off, playing: true }) : act('show', { off: 0, playing: true })); return mark(x.id); }
    if (x.kind === 'file') { const v = fileOf(s, x); return v ? playFile(v) : toast('영상 목록에 없는 영상이에요.'); }
    await act('scene', { scene: 'notice', notice: x.name }); return mark(x.id);
  }

  const begin = h('input', { type: 'time', onchange: () => {
    if (!begin.value) return;
    const day = +begin.value.slice(0, 2) >= 12 ? '2026-12-31' : '2027-01-01';
    edit((_, p) => { p.start = Date.parse(`${day}T${begin.value}:00+09:00`); again(p); delete p.gap; }, '시작 시각을 바꿨어요.');
  } });
  const self = btn('끄기', () => {
    const on = !!planOf(s).auto, from = startOf(s);
    if (on && !confirm(`자동 시작을 끌까요? 끄면 ${clockOf(from)}이 되어도 시작하지 않아요.`)) return;
    if (!on && now() > from - 3000) return toast('시작 시각이 이미 지났어요. 전체 플레이를 눌러 주세요.');
    edit((_, p) => { if (on) delete p.auto; else p.auto = true; }, on ? '자동 시작을 껐어요. 전체 플레이를 직접 눌러 주세요.' : `${clockOf(from)}에 저절로 시작해요.`);
  });
  // 켜짐과 꺼짐을 한눈에 알아보는 띠. 끄는 단추는 따로 작게 두고 한 번 더 묻는다
  const autoText = h('b', { className: 'num' }), autoLeft = h('span', { className: 'num' }), autoBar = h('div', { className: 'autobar' }, h('i'), autoText, autoLeft, self);
  // 카운트다운 앞 간격을 정하면 시작 시각은 저절로 셈한다. 영상이 끝까지 나오도록 적어도 10초는 둔다
  const again = (p) => { delete p.now; delete p.at; delete p.began; };
  const part = (max, name) => { const e = h('input', { type: 'number', min: 0, max, inputMode: 'numeric', onfocus: () => e.select(), onkeydown: (k) => { if (k.key === 'Enter') e.blur(); } }); e.setAttribute('aria-label', `카운트다운 앞 간격 ${name}`); return e; };
  const gapMin = part(60, '분'), gapSec = part(59, '초');
  let typed = 0;
  // 분을 고치고 초로 넘어가는 동안에는 기다렸다가, 다 적었을 때 저장한다
  function setGap(left) {
    clearTimeout(typed); typed = 0;
    const num = (e, max) => Math.max(0, Math.min(max, Math.round(+e.value) || 0)), v = Math.max(10, num(gapMin, 60) * 60 + num(gapSec, 59));
    if (left) { gapMin.value = Math.floor(v / 60); gapSec.value = v % 60; }
    if (planOf(s).gap !== v) edit((_, p) => { p.gap = v; p.start = startOf({ ...s, plan: p }); again(p); }, '간격에 맞춰 시작 시각을 정했어요.');
  }
  // 기다리는 동안 나올 노래와 사진. 넣으면 간격도 그 길이에 맞춘다
  const holds = h('span', { className: 'row' });
  const holdKey = () => s.list.filter((v) => v.wait).map((v) => {
    const on = planOf(s).hold === v.src, b = btn(`카운트다운 앞에 ${v.title}`, () => edit((_, p) => { if (on) delete p.hold; else { p.hold = v.src; p.gap = Math.ceil(v.dur); p.start = startOf({ ...s, plan: p }); } again(p); }, on ? '기다리는 동안 대기 화면만 나와요.' : '기다리는 동안 나오게 하고, 간격을 그 길이에 맞췄어요.'));
    b.setAttribute('aria-pressed', on); return b;
  });
  const gapRow = h('div', { className: 'row hint gaprow' }, h('span', { textContent: '카운트다운 앞' }), gapMin, '분', gapSec, '초');
  gapRow.oninput = () => { clearTimeout(typed); typed = setTimeout(setGap, 1500); };
  gapRow.addEventListener('focusout', (e) => { if (typed && !gapRow.contains(e.relatedTarget)) setGap(true); });
  const all = btn('▶ 전체 플레이', toggle, 'hot all'), rest = btn('대기 화면', () => act('scene', { scene: 'wait' }, '대기 화면을 띄웠어요.')), sim = btn('가상 시뮬레이션', simulate, 'sim'), skip = btn('다음 순서 5초 전으로', nearNext), info = h('p', { className: 'where num' });
  const note = h('p', { className: 'simnote num', hidden: true });
  const spare = h('p', { className: 'spare' }), adds = h('div', { className: 'row' }), tools = h('div', { className: 'row ptools' });
  const ruler = h('div', { className: 'ruler', tabIndex: 0 }), head = h('div', { className: 'head' }, h('span', { className: 'num' })), slot = h('div', { className: 'slot', hidden: true });
  ruler.setAttribute('role', 'slider'); ruler.setAttribute('aria-label', '진행 위치');
  const cells = h('div', { className: 'cells' }), track = h('div', { className: 'track' }, h('div', { className: 'reel-in' }, ruler, cells, head, slot));
  const gap = h('div', { className: 'block gap' }, h('b', { textContent: '여유' }), h('small', { className: 'num' }));
  const what = h('input', { maxLength: 40, placeholder: '예: 함께 기도' }); what.setAttribute('aria-label', '새 순서 이름');
  const mins = h('input', { type: 'number', min: 1, max: 180, value: 5, inputMode: 'numeric' }); mins.setAttribute('aria-label', '새 순서 길이(분)');
  const free = h('form', { className: 'row', onsubmit: (e) => {
    e.preventDefault();
    const name = what.value.trim(), sec = Math.max(1, Math.min(180, Math.round(+mins.value) || 5)) * 60;
    if (!name) return toast('순서 이름을 적어 주세요.');
    put({ id: 'f' + Date.now().toString(36), kind: 'free', name, sec }); what.value = '';
  } }, what, mins, h('span', { textContent: '분' }), h('button', { textContent: '순서 넣기' }));
  // 새 순서는 카운트다운 앞에 들어간다. 이미 0시가 지났으면 맨 뒤에
  const put = (x) => edit((l) => { const k = l.findIndex((y) => y.kind === 'count'); k < 0 || now() > NEW_YEAR ? l.push(x) : l.splice(k, 0, x); }, '순서에 넣었어요.');

  /* 위치 막대: 칸의 너비는 길이와 꼭 비례하지 않으므로 칸 안에서의 비율로 옮긴다 */
  const box = (el) => ({ l: el.offsetLeft, w: el.offsetWidth });
  function spot(x) {
    const k = countAt(), list = rows.flatMap((r, i) => i === k && !gap.hidden ? [{ el: gap, i, wait: true }, { el: r.block, i }] : [{ el: r.block, i }]);
    const hit = list.findLast((c) => x >= box(c.el).l) || list[0], b = box(hit.el), f = Math.max(0, Math.min(.999, (x - b.l) / b.w));
    return { ...hit, f, off: f * lenOf(s, items()[hit.i]), x: b.l + f * b.w };
  }
  const aim = (e) => spot(e.clientX - cells.getBoundingClientRect().left);
  const say = (p) => p.wait ? '0시를 기다리는 시간' : `${nameOf(s, items()[p.i])} ${mmss(p.off)}`;
  const slideTo = (p) => { slide = p; head.style.left = p.x + 'px'; head.firstChild.textContent = say(p); };
  for (const grip of [ruler, head]) {
    grip.onpointerdown = (e) => { if (!rows.length) return; e.preventDefault(); ruler.focus({ preventScroll: true }); grip.setPointerCapture(e.pointerId); head.classList.add('held'); slideTo(aim(e)); };
    grip.onpointermove = (e) => { if (slide) slideTo(aim(e)); };
    grip.onpointerup = () => { const p = slide; slide = null; head.classList.remove('held'); if (p) go(p.i, p.off, p.wait ? p.f : undefined); };
    grip.onpointercancel = () => { slide = null; head.classList.remove('held'); };
  }
  ruler.onkeydown = (e) => {
    const d = { ArrowRight: 10, ArrowLeft: -10 }[e.key], p = d && where();
    if (!p || p.wait) return;
    e.preventDefault(); go(p.i, Math.max(0, Math.min(lenOf(s, items()[p.i]) - 1, p.off + d)));
  };
  /** 지금 진행 위치: 나오는 순서, 기다리는 중, 또는 쉬는 동안 옮겨 둔 시작 위치 */
  function where() {
    const i = sch.out.findIndex((r) => r.state === 'on'), t = now(), k = countAt();
    if (i >= 0) { const r = sch.out[i]; return { i, off: Math.min(r.gone, r.dur), f: r.dur ? Math.min(1, r.gone / r.dur) : 0 }; }
    const w = at();
    if (w.hold && !gap.hidden) { const z = zeroAt(); return { i: k, wait: true, f: Math.max(0, Math.min(1, (t - w.a) / Math.max(1, z - w.a))) }; }
    if (w.end || w.cheer || w.hold) { const j = Math.min(w.i, rows.length - 1); return { i: j, off: 0, f: w.hold ? 0 : 1 }; }
    const c = cursor && items().findIndex((x) => x.id === cursor.id);
    return c >= 0 && cursor ? { i: c, off: cursor.off, f: cursor.off / (lenOf(s, items()[c]) || 1) } : { i: 0, off: 0, f: 0, idle: true };
  }

  /* 칸 잡아 옮기기: 마우스는 바로, 손가락은 잠깐 누르고 있다가 */
  const drop = () => { if (!lift) return; clearTimeout(lift.timer); lift.el.classList.remove('lift'); lift.el.style.transform = ''; slot.hidden = true; const l = lift; lift = null; return l; };
  function grab(e, i, el) {
    if (e.button) return;
    drop();
    lift = { i, el, x: e.clientX, y: e.clientY, from: track.scrollLeft, armed: e.pointerType === 'mouse' };
    if (!lift.armed) lift.timer = setTimeout(() => { if (lift) { lift.armed = lift.held = true; el.classList.add('lift'); navigator.vibrate?.(15); } }, 320);
  }
  addEventListener('pointermove', (e) => {
    if (!lift) return;
    const dx = e.clientX - lift.x;
    if (!lift.armed) { if (Math.hypot(dx, e.clientY - lift.y) > 8) drop(); return; }
    if (!lift.moved && Math.abs(dx) < 6) return;
    lift.moved = true; lift.el.classList.add('lift');
    const r = track.getBoundingClientRect(); track.scrollLeft += e.clientX > r.right - 40 ? 12 : e.clientX < r.left + 40 ? -12 : 0;
    lift.el.style.transform = `translateX(${dx + track.scrollLeft - lift.from}px)`;
    const x = e.clientX - cells.getBoundingClientRect().left, rest = rows.map((q) => q.block).filter((b) => b !== lift.el);
    lift.to = rest.filter((b) => box(b).l + box(b).w / 2 < x).length;
    const a = rest[lift.to - 1], b = rest[lift.to];
    slot.hidden = false; slot.style.left = (b ? box(b).l - 3 : box(a).l + box(a).w + 1) + 'px';
  });
  addEventListener('pointerup', () => { const l = drop(); if (l?.moved) { tap = { off: Date.now() }; move(l.i, l.to); } else if (l?.held) tap = { off: Date.now() }; });
  addEventListener('pointercancel', drop);
  track.addEventListener('touchmove', (e) => { if (lift?.armed) e.preventDefault(); }, { passive: false });
  track.oncontextmenu = (e) => e.preventDefault();

  function build(plan) {
    rows = plan.items.map((x, i) => {
      const at = h('time', { className: 'num' }), len = h('small', { className: 'num' }), fill = h('i');
      const tags = [x.auto && plan.items[i - 1]?.kind === 'file' && '이어서 자동', x.kind === 'file' && s.after?.src === x.src && plan.items[i - 1]?.kind === 'count' && '0시 뒤 자동'].filter(Boolean);
      const block = h('button', { type: 'button', className: `block ${x.kind}` }, fill, at, h('b', { textContent: nameOf(s, x) }), len, ...tags.map((t) => h('em', { textContent: t })));
      block.onpointerdown = (e) => grab(e, i, block);
      block.onclick = () => {
        if (Date.now() - tap.off < 300) return;   // 끌어 옮긴 끝에 나오는 누름
        const twice = tap.id === x.id && Date.now() - tap.t < 450; tap = twice ? {} : { id: x.id, t: Date.now() };
        pick = x.id; draw(now(), true);
        if (twice) start(x);
      };
      return { x, at, len, block, fill };
    });
    const k = countAt();
    cells.replaceChildren(...rows.flatMap((r, i) => i === k ? [gap, r.block] : [r.block]));
    const has = (id) => plan.items.some((x) => x.id === id), left = [
      ...(s.deck && !has('news') ? [{ id: 'news', kind: 'news' }] : []),
      ...s.list.filter((v) => v.dur && !v.wait && !has(v.src)).map((v) => ({ id: v.src, kind: 'file', src: v.src })),
      ...(has('count') ? [] : [{ id: 'count', kind: 'count' }])];
    holds.replaceChildren(...holdKey()); gap.firstChild.textContent = holdOf(s)?.title || '여유';
    adds.replaceChildren(...left.map((x) => btn(`+ ${nameOf(s, x)} (${mmss(lenOf(s, x))})`, () => x.kind === 'count' ? edit((l) => l.push(x)) : put(x))));
  }
  /* 고른 순서에 할 수 있는 일 */
  function buildTools(plan, i) {
    const x = plan.items[i], prev = plan.items[i - 1]?.kind, name = nameOf(s, x), on = sch.out[i].state === 'on', acts = [];
    if (!on) acts.push(btn('▶ 시작', () => start(x), 'go'));
    else if (x.kind === 'news' && !raw.run) acts.push(...newsButtons());
    if (x.kind === 'file' && prev === 'count' && fileOf(s, x)) acts.push(afterButton(fileOf(s, x)));
    if (x.kind === 'file' && prev === 'file') {
      const b = btn('앞 영상에 이어서 자동', () => edit((l) => { l[i].auto = !x.auto; }, x.auto ? '자동으로 잇지 않아요.' : '앞 영상이 끝나면 저절로 이어져요.'));
      b.setAttribute('aria-pressed', !!x.auto); acts.push(b);
    }
    if (x.kind === 'free') {
      const m = h('input', { type: 'number', min: 1, max: 180, value: Math.round(x.sec / 60), inputMode: 'numeric', onchange: () => edit((l) => { l[i].sec = Math.max(1, Math.min(180, Math.round(+m.value) || 1)) * 60; }) });
      m.setAttribute('aria-label', `${x.name} 길이(분)`); acts.push(m, '분');
    }
    const up = btn('←', () => move(i, i - 1)), down = btn('→', () => move(i, i + 1)), out = btn('빼기', () => edit((l) => l.splice(i, 1), '순서에서 뺐어요.'));
    up.ariaLabel = `${name} 앞으로`; down.ariaLabel = `${name} 뒤로`; out.ariaLabel = `${name} 빼기`;
    up.disabled = !i; down.disabled = i === plan.items.length - 1;
    tools.replaceChildren(h('b', { textContent: name }), ...acts, up, down, out);
  }
  function draw(t, force) {
    if (!s || (!force && t - last < 200 && t >= last)) return;
    last = t;
    const plan = planOf(s); sch = schedule(s, t, videoTime().t);
    if (lift?.moved) return;
    const w = at(), simOn = rehearsal.on();
    const k = JSON.stringify([plan, s.list, s.after?.src, !!s.deck]);
    if (k !== key) { key = k; build(plan); }
    let i = plan.items.findIndex((x) => x.id === pick);
    if (i < 0) i = Math.max(0, sch.out.findIndex((r) => r.state === 'on') >= 0 ? sch.out.findIndex((r) => r.state === 'on') : sch.out.findIndex((r) => r.state === 'wait'));
    tools.hidden = !plan.items.length;
    const tk = JSON.stringify([k, i, sch.out[i]?.state, s.show?.playing, !!raw.run, !!s.showing, !!s.ended]);
    if (tk !== toolKey && plan.items.length) { toolKey = tk; buildTools(plan, i); }
    sch.out.forEach((r, j) => {
      const q = rows[j], on = r.state === 'on';
      q.block.dataset.state = r.state; q.block.setAttribute('aria-pressed', j === i);
      q.at.textContent = clockOf(r.at).slice(0, r.x.kind === 'count' ? 8 : 5);
      q.len.textContent = on ? `${mmss(Math.min(r.gone, 5999))} / ${mmss(r.dur)}` : mmss(r.dur);
      q.block.style.flexGrow = Math.max(r.dur, 1); q.fill.style.width = `${Math.min(100, r.dur ? 100 * r.gone / r.dur : 0)}%`;
    });
    const from = startOf(s), k0 = countAt(), auto = plan.gap !== undefined && k0 >= 0, idle = document.activeElement;
    if (idle !== begin) begin.value = clockOf(from).slice(0, 5);
    gapRow.hidden = k0 < 0;
    if (idle !== gapMin && idle !== gapSec && k0 >= 0) {
      const v = Math.max(0, Math.round(auto ? plan.gap : (NEW_YEAR - lenOf(s, plan.items[k0]) * 1000 - lead(s, plan.items.slice(0, k0)) - from) / 1000));
      gapMin.value = Math.floor(v / 60); gapSec.value = v % 60;
    }
    const x = sch.spare, room = w.hold ? (zeroAt() - w.a) / 1000 : x;
    gap.hidden = !(room >= 1) || countAt() < 0 || passed(t);
    if (!gap.hidden) { gap.style.flexGrow = Math.min(room, 240); gap.lastChild.textContent = said(Math.max(1, x)); }
    spare.classList.toggle('late', x !== null && x < 0);
    spare.textContent = x === null ? `마지막 순서가 ${clockOf(sch.end)}에 끝나요.` : x < 0 ? `순서가 카운트다운보다 ${said(x)} 길어요. 시작을 당기거나 순서를 빼 주세요.` : `카운트다운까지 ${said(x)} 여유가 있어요.`;
    const ready = armed(s) && t < plan.start;
    autoBar.hidden = simOn || !plan.items.length || t >= plan.start || t >= from; autoBar.classList.toggle('on', ready);
    if (!autoBar.hidden) {
      autoText.textContent = ready ? `자동 시작 켜짐 · ${clockOf(plan.start)}에 저절로 시작해요` : '자동 시작 꺼짐 · 직접 눌러야 시작해요';
      autoLeft.textContent = ready ? `${said((plan.start - t) / 1000)} 남음` : ''; self.textContent = ready ? '끄기' : '자동 시작 켜기';
    }
    // 영상 길이나 카운트다운 길이가 바뀌어 시작 시각이 달라졌으면 저장된 시각도 맞춘다
    if (ready && auto && !simOn && Math.abs(from - plan.start) > 1 && t < plan.start - 3000 && Date.now() - fixed > 5000) { fixed = Date.now(); edit(() => {}); }
    if (ready && x !== null && x >= 0 && !(raw.run && !w.end && !w.hold)) spare.textContent = `앞 순서가 끝나고 카운트다운까지 ${said(x)} 남아요.`;
    else if (auto && x !== null && !raw.run && t < from) spare.textContent = `${clockOf(from)}에 전체 플레이를 누르면 카운트다운 ${said(plan.gap)} 전에 앞 순서가 모두 끝나요.`;
    else if (auto && x >= 0 && !raw.run && t < NEW_YEAR && sch.out.every((r) => r.state === 'wait')) { spare.classList.add('late'); spare.textContent = `시작할 시각이 ${said((t - from) / 1000)} 지났어요. 지금 시작하면 간격이 ${said(x)}예요.`; }
    // 전체 플레이가 아니면 예약이 없을 때 0시에 아무 일도 일어나지 않는다
    if (!simOn && !ready && countAt() >= 0 && t > NEW_YEAR - 3600e3 && t < NEW_YEAR && !(s.count && s.count.start + s.count.seconds * 1000 > t)) {
      spare.classList.add('late'); spare.textContent = "0시 카운트다운이 예약되어 있지 않아요. 아래에서 '0시에 맞춰 예약'을 눌러 주세요.";
    }
    const live = raw.run && !w.end;
    all.textContent = !live ? '▶ 전체 플레이' : w.x ? w.playing ? '❚❚ 멈춤' : '▶ 이어서 플레이' : '전체 플레이 끝내기';
    all.hidden = !!w.cheer; rest.hidden = !!live || simOn; rest.setAttribute('aria-pressed', s.scene === 'wait' && !s.held); sim.textContent = simOn ? '시뮬레이션 끝내기' : '가상 시뮬레이션'; skip.hidden = !simOn || !!w.end || !!w.cheer;
    note.hidden = !simOn; if (simOn) note.textContent = `시뮬레이션 중이에요. 나에게만 보이고 참여자 화면은 그대로예요. 가상 시각 ${clockOf(t)}`;
    if (rows.length && !slide) {
      const p = where(), b = box(p.wait ? gap : rows[p.i].block);
      head.style.left = b.l + p.f * b.w + 'px'; head.firstChild.textContent = p.wait ? '대기' : mmss(p.off);
      info.textContent = w.cheer ? '새해 축하 화면이에요.' : p.wait || (w.hold && sch.out[p.i].state !== 'on') ? s.held ? `${holdOf(s).title} ${mmss(holdOf(s).dur - (s.count.start - t) / 1000)} / ${mmss(holdOf(s).dur)}` : '0시를 기다리는 중이에요.' : w.end ? '모든 순서가 끝났어요.' : p.idle ? '' : `${nameOf(s, plan.items[p.i])} ${mmss(p.off)} / ${mmss(sch.out[p.i].dur)}`;
      ruler.setAttribute('aria-valuenow', Math.round(100 * (p.i + p.f) / rows.length)); ruler.setAttribute('aria-valuetext', info.textContent || '처음');
    }
    // 본 순서 시각이 다가오면 시뮬레이션을 스스로 끝낸다
    if (simOn && rehearsal.real() > startOf(rehearsal.saved()) - 60e3 && rehearsal.real() < NEW_YEAR + 1800e3) { rehearsal.stop(); toast('본 순서 시작이 가까워 시뮬레이션을 끝냈어요.'); }
  }
  const el = h('section', { id: 'plan' }, h('div', { className: 'row deckbar' }, h('h2', { textContent: '오늘 순서' }), all, rest, sim, skip, h('div', { className: 'row times' }, h('label', { className: 'row hint' }, '시작 시각', begin), gapRow)), autoBar, note,
    track, h('div', { className: 'row under' }, tools, info, spare), h('div', { className: 'row under' }, free, adds, holds), h('p', { className: 'hint', textContent: '칸을 한 번 누르면 고르고, 두 번 누르면 바로 시작해요. 잡아서 옆으로 끌면 순서가 바뀌어요. 위의 막대를 끌면 진행 위치가 옮겨지고 참여자 화면도 함께 움직여요.' }));
  return { el, mark, draw, chain, at, seek, toggle, state(next, saved) { s = next; raw = saved; draw(now(), true); } };
}
