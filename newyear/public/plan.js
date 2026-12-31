// 운영자 타임라인: 순서를 넣고 빼고 옮기며, 몇 시에 시작해 얼마나 걸리는지 보여 준다. 다음 순서로 넘기는 것은 운영자가 한다.
import { elapsed, total } from './show.js';

const NEW_YEAR = Date.parse('2027-01-01T00:00:00+09:00');
const CHEER = 4;   // 0시 뒤 다음 순서까지 축하하는 초
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (textContent, onclick, className = '') => h('button', { type: 'button', textContent, onclick, className });
const hms = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const clockOf = (ms) => hms.format(ms);
export const mmss = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const said = (s) => { s = Math.round(Math.abs(s)); const H = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; if (H) s -= s % 60; return [H && `${H}시간`, m && `${m}분`, (s % 60 || !(H || m)) && `${s % 60}초`].filter(Boolean).join(' '); };

const basic = (s) => ({ start: NEW_YEAR - 600e3, items: [
  ...(s.deck ? [{ id: 'news', kind: 'news' }] : []),
  ...s.list.slice(0, 1).map((v) => ({ id: v.src, kind: 'file', src: v.src })),
  { id: 'count', kind: 'count' },
  ...s.list.slice(1, 2).map((v) => ({ id: v.src, kind: 'file', src: v.src })),
] });
export const planOf = (s) => s.plan || basic(s);
const fileOf = (s, it) => s.list.find((v) => v.src === it.src);
const nameOf = (s, it) => it.kind === 'news' ? '10대 뉴스' : it.kind === 'count' ? '카운트다운' : it.kind === 'file' ? fileOf(s, it)?.title || '없어진 영상' : it.name;
const lenOf = (s, it) => it.kind === 'news' ? s.deck ? total(s.deck) : 0 : it.kind === 'count' ? s.count?.seconds || 10 : it.kind === 'file' ? fileOf(s, it)?.dur || 0 : it.sec;

/** 순서마다 시작 시각(at), 길이(dur), 상태(done·on·wait)와 카운트다운까지 남는 시간(spare, 초)을 셈한다. */
export function schedule(s, t, videoAt) {
  const { items, start, now, at, began = {} } = planOf(s), early = start - 3600e3, c = s.count, sec = c?.seconds || 10;
  const zero = c && t < c.start + (sec + 3600) * 1000 ? c.start : NEW_YEAR - sec * 1000, k = items.findIndex((x) => x.kind === 'count');
  const run = items.findIndex((x) => x.kind === 'count' ? t >= zero && t < zero + sec * 1000 : t >= zero && t < zero + sec * 1000 ? false
    : x.kind === 'news' ? s.showing && !s.ended : x.kind === 'file' ? s.scene === 'video' && !s.showing && s.video?.src === x.src : x.id === now && s.scene === 'notice');
  // 시작 한 시간보다 더 전에 눌러 본 것은 연습으로 보고 지난 순서로 치지 않는다
  let mark = Math.max(run, at >= early ? items.findIndex((x) => x.id === now) : -1); if (k >= 0 && t >= zero + sec * 1000) mark = Math.max(mark, k);
  let clock = start, spare = null;
  const out = items.map((x, i) => {
    const dur = lenOf(s, x);
    if (x.kind === 'count') { spare = (zero - Math.max(clock, mark < i ? t : 0)) / 1000; clock = zero + (sec + CHEER) * 1000; return { x, dur, at: zero, state: i === run ? 'on' : t >= zero + sec * 1000 ? 'done' : 'wait', gone: Math.max(0, (t - zero) / 1000) }; }
    if (i === run) {
      const gone = x.kind === 'news' ? elapsed(s.show, t) : x.kind === 'file' ? videoAt : (t - at) / 1000, a = t - gone * 1000;
      clock = Math.max(t, a + dur * 1000);
      return { x, dur, at: a, state: 'on', gone };
    }
    if (i <= mark) { const a = clock; clock += dur * 1000; return { x, dur, at: began[x.id] >= early ? began[x.id] : a, state: 'done', gone: dur }; }
    clock = Math.max(clock, t);   // 늦어지면 남은 순서가 함께 밀린다
    const a = clock; clock += dur * 1000;
    return { x, dur, at: a, state: 'wait', gone: 0 };
  });
  return { out, spare: k < 0 || t >= zero ? null : spare, end: clock };
}

export function timeline({ act, now, toast, videoTime, newsButtons, playFile, startCount, afterButton }) {
  let s = null, key = '', last = 0, rows = [], drag = null;
  // 뒤 순서에 '이어서 자동'이 켜져 있으면 그 영상을 달아 보낸다
  const chain = (v, plan = planOf(s)) => {
    const i = plan.items.findIndex((x) => x.src === v.src), x = i >= 0 && plan.items[i + 1], f = x?.auto && x.kind === 'file' && fileOf(s, x);
    const { next, ...own } = v;
    return f ? { ...own, next: chain(f, plan) } : own;
  };
  const save = async (plan, done) => {
    const r = await act('plan', { plan }, done), a = s.after && chain(s.after, plan);
    if (r && a && JSON.stringify(a) !== JSON.stringify(s.after)) await act('after', { after: a });
    return r;
  };
  const edit = (f, done) => { const p = structuredClone(planOf(s)); f(p.items, p); return save(p, done); };
  const mark = (id) => { const p = planOf(s); if (p.items.some((x) => x.id === id)) { const at = Math.round(now()); return save({ ...p, now: id, at, began: { ...p.began, [id]: at } }); } };
  const move = (from, to) => edit((l) => { const [x] = l.splice(from, 1); l.splice(to, 0, x); });

  const begin = h('input', { type: 'time', onchange: () => {
    if (!begin.value) return;
    const day = +begin.value.slice(0, 2) >= 12 ? '2026-12-31' : '2027-01-01';
    edit((_, p) => { p.start = Date.parse(`${day}T${begin.value}:00+09:00`); delete p.now; delete p.at; delete p.began; }, '시작 시각을 바꿨어요.');
  } });
  const spare = h('p', { className: 'spare' }), bar = h('div', { className: 'tbar' }), list = h('ol', { className: 'tlist' }), adds = h('div', { className: 'row' });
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

  async function run(x) {
    if (x.kind === 'count') return startCount();
    if (x.kind === 'news') { await act('show', { off: 0, playing: true }); return mark(x.id); }
    if (x.kind === 'file') { const v = fileOf(s, x); return v ? playFile(v) : toast('영상 목록에 없는 영상이에요.'); }
    await act('scene', { scene: 'notice', notice: x.name }); return mark(x.id);
  }
  function build(plan, sch) {
    rows = plan.items.map((x, i) => {
      const at = h('time'), len = h('span', { className: 'len num' }), name = h('span', { className: 'name', textContent: nameOf(s, x) });
      const on = sch.out[i].state === 'on', acts = h('div', { className: 'row' });
      if (x.kind === 'news' && (on || s.show?.playing === false)) acts.append(...newsButtons());
      else if (!on) { if (!(x.kind === 'count' && s.count && sch.out[i].state === 'wait')) acts.append(btn('시작', () => run(x), 'go')); }
      if (x.kind === 'file' && plan.items[i - 1]?.kind === 'count' && fileOf(s, x)) acts.append(afterButton(fileOf(s, x)));
      if (x.kind === 'file' && plan.items[i - 1]?.kind === 'file') {
        const b = btn('앞 영상에 이어서 자동', () => edit((l) => { l[i].auto = !x.auto; }, x.auto ? '자동으로 잇지 않아요.' : '앞 영상이 끝나면 저절로 이어져요.'));
        b.setAttribute('aria-pressed', !!x.auto); acts.append(b);
      }
      if (x.kind === 'free') {
        const m = h('input', { type: 'number', min: 1, max: 180, value: Math.round(x.sec / 60), inputMode: 'numeric', onchange: () => edit((l) => { l[i].sec = Math.max(1, Math.min(180, Math.round(+m.value) || 1)) * 60; }) });
        m.setAttribute('aria-label', `${x.name} 길이(분)`); acts.append(m, '분');
      }
      const up = btn('↑', () => move(i, i - 1)), down = btn('↓', () => move(i, i + 1)), out = btn('빼기', () => edit((l) => l.splice(i, 1), '순서에서 뺐어요.'));
      up.ariaLabel = `${nameOf(s, x)} 앞으로`; down.ariaLabel = `${nameOf(s, x)} 뒤로`; out.ariaLabel = `${nameOf(s, x)} 빼기`;
      up.disabled = !i; down.disabled = i === plan.items.length - 1;
      acts.append(up, down, out);
      const fill = h('i'), small = h('small', { className: 'num' });
      const block = h('div', { className: `block ${x.kind}`, draggable: true, title: nameOf(s, x) }, fill, h('b', { textContent: nameOf(s, x) }), small);
      block.ondragstart = (e) => { drag = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); };
      block.ondragover = (e) => { if (drag !== null) { e.preventDefault(); block.classList.add('over'); } };
      block.ondragleave = () => block.classList.remove('over');
      block.ondrop = (e) => { e.preventDefault(); block.classList.remove('over'); if (drag !== null && drag !== i) move(drag, i); drag = null; };
      block.ondragend = () => { drag = null; };
      return { li: h('li', {}, at, name, len, acts), at, len, block, fill, small };
    });
    list.replaceChildren(...rows.map((r) => r.li));
    const gap = h('div', { className: 'block gap' }, h('b', { textContent: '여유' }), h('small', { className: 'num' }));
    const k = plan.items.findIndex((x) => x.kind === 'count');
    bar.replaceChildren(...rows.flatMap((r, i) => i === k ? [gap, r.block] : [r.block])); bar.gap = gap;
    const has = (id) => plan.items.some((x) => x.id === id), left = [
      ...(s.deck && !has('news') ? [{ id: 'news', kind: 'news' }] : []),
      ...s.list.filter((v) => v.dur && !has(v.src)).map((v) => ({ id: v.src, kind: 'file', src: v.src })),
      ...(has('count') ? [] : [{ id: 'count', kind: 'count' }])];
    adds.replaceChildren(...left.map((x) => btn(`+ ${nameOf(s, x)} (${mmss(lenOf(s, x))})`, () => x.kind === 'count' ? edit((l) => l.push(x)) : put(x))));
    if (document.activeElement !== begin) begin.value = clockOf(plan.start).slice(0, 5);
  }
  function draw(t, force) {
    if (!s || (!force && t - last < 250)) return;
    last = t;
    const plan = planOf(s), sch = schedule(s, t, videoTime().t);
    const k = JSON.stringify([plan, sch.out.map((r) => r.state), s.list, s.after, s.show?.playing, !!s.showing, !!s.ended, !!s.count, s.count?.seconds, s.deck && total(s.deck)]);
    if (k !== key) { key = k; build(plan, sch); }
    sch.out.forEach((r, i) => {
      const w = rows[i], on = r.state === 'on';
      w.li.className = w.state = r.state; w.block.dataset.state = r.state;
      w.at.textContent = clockOf(r.at);
      w.len.textContent = on ? `${mmss(Math.min(r.gone, 5999))} / ${mmss(r.dur)}` : mmss(r.dur);
      w.block.style.flexGrow = Math.max(r.dur, 1); w.fill.style.width = `${Math.min(100, r.dur ? 100 * r.gone / r.dur : 0)}%`;
      w.small.textContent = `${clockOf(r.at).slice(0, 5)} · ${mmss(r.dur)}`;
    });
    const x = sch.spare; bar.gap.hidden = !(x >= 1);
    if (x >= 1) { bar.gap.style.flexGrow = x; bar.gap.lastChild.textContent = mmss(x); }
    spare.classList.toggle('late', x !== null && x < 0);
    spare.textContent = x === null ? `마지막 순서가 ${clockOf(sch.end)}에 끝나요.` : x < 0 ? `순서가 카운트다운보다 ${said(x)} 길어요. 시작을 당기거나 순서를 빼 주세요.` : `카운트다운까지 ${said(x)} 여유가 있어요.`;
  }
  const el = h('section', { id: 'plan' }, h('div', { className: 'row' }, h('h2', { textContent: '오늘 순서' }), h('label', { className: 'row hint' }, '시작 시각', begin)), spare, bar, list,
    adds, free, h('p', { className: 'hint', textContent: '시각은 예정이에요. 늦어지면 뒤 순서의 시각도 함께 밀려요. 다음 순서는 "시작"을 눌러야 나와요.' }));
  return { el, mark, draw, chain, state(next) { s = next; draw(now(), true); } };
}
