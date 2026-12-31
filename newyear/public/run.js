// 순서표 셈하기: 순서의 이름과 길이, 그리고 '전체 플레이'가 지금 어느 순서의 몇 초인지. 모든 화면이 같은 식으로 셈한다.
import { total, showView } from './show.js';

export const NEW_YEAR = Date.parse('2027-01-01T00:00:00+09:00');
export const CHEER = 4000, GAP = 500;   // 0시 뒤 축하하는 시간, 순서와 순서 사이 (ms)

const basic = (s) => ({ start: NEW_YEAR - 600e3, items: [
  ...(s.deck ? [{ id: 'news', kind: 'news' }] : []),
  ...s.list.slice(0, 1).map((v) => ({ id: v.src, kind: 'file', src: v.src })),
  { id: 'count', kind: 'count' },
  ...s.list.slice(1, 2).map((v) => ({ id: v.src, kind: 'file', src: v.src })),
] });
export const planOf = (s) => s.plan || basic(s);
export const fileOf = (s, it) => s.list.find((v) => v.src === it.src);
export const nameOf = (s, it) => it.kind === 'news' ? '10대 뉴스' : it.kind === 'count' ? '카운트다운' : it.kind === 'file' ? fileOf(s, it)?.title || '없어진 영상' : it.name;
export const lenOf = (s, it) => it.kind === 'news' ? s.deck ? total(s.deck) : 0 : it.kind === 'count' ? s.count?.seconds || 10 : it.kind === 'file' ? fileOf(s, it)?.dur || 0 : it.sec;
/** 순서들을 차례로 이어 트는 데 걸리는 시간 (ms) */
export const lead = (s, l) => l.reduce((n, x) => { const d = lenOf(s, x) * 1000; return n + (d && d + GAP); }, 0);
/** 전체 시작 시각. 카운트다운 앞 간격(plan.gap, 초)을 정해 두었으면 0시에서 거꾸로 셈한다 */
export function startOf(s) {
  const { items, start, gap } = planOf(s), k = items.findIndex((x) => x.kind === 'count');
  return gap === undefined || k < 0 ? start : NEW_YEAR - (lenOf(s, items[k]) + gap) * 1000 - lead(s, items.slice(0, k));
}
/** 자동 시작(plan.auto)이 켜져 있으면 시작 시각(plan.start)에 모든 화면이 스스로 전체 플레이로 바꾼다.
 *  서버(ny.fire)도 같은 값을 적으므로 운영자 화면이 닫혀 있어도, 몇 대가 열려 있어도 한 번만 시작한다. */
export const armed = (s) => !!(s?.plan?.auto && s.plan.start && s.plan.items.length);
export function fired(s, t) {
  if (!armed(s) || t < s.plan.start || t >= NEW_YEAR - 10e3) return s;
  const { auto, ...plan } = s.plan, r = s.run, sec = s.count?.seconds || 10;
  if (r?.playing && r.till > plan.start) return { ...s, plan };   // 운영자가 먼저 눌러 한창 나오는 중이면 그대로 둔다
  return { ...s, plan, scene: 'wait', video: null, count: { start: NEW_YEAR - sec * 1000, seconds: sec }, run: { id: plan.items[0].id, off: 0, playing: true, at: plan.start } };
}
const endOf = (c) => c.start + c.seconds * 1000;

/** 전체 플레이의 지금 위치. { x, i, e(초), a(그 순서가 시작된 시각), playing } 또는 { hold: 카운트다운을 기다림 } 또는 { end: 다 끝남 } */
export function runAt(s, t) {
  const { items } = planOf(s), { run, count: c } = s, k = items.findIndex((x) => x.kind === 'count');
  let i = items.findIndex((x) => x.id === run.id), a = run.at - run.off * 1000, playing = run.playing;
  // 0시가 지나면 멈춰 있었더라도 카운트다운 다음 순서로 넘어간다
  if (c && k >= 0 && t >= endOf(c) && run.at < endOf(c)) {
    i = k + 1; a = endOf(c) + CHEER; playing = true;
    if (t < a) return { cheer: true, i: k, a };
  } else if (i < 0) return { end: true, i: items.length, a: t };
  if (!playing) return { x: items[i], i, e: run.off, a: t - run.off * 1000, playing };
  for (; i < items.length; i++) {
    const x = items[i], d = lenOf(s, x) * 1000;
    if (x.kind === 'count') return { hold: true, i, a };
    if (t < a + d) return { x, i, e: Math.max(0, (t - a) / 1000), a, playing };
    if (d) a += d + GAP;
  }
  return { end: true, i, a };
}

/** 카운트다운 바로 다음에 나올 영상 */
export function firstAfter(s) {
  const { items } = planOf(s), k = items.findIndex((x) => x.kind === 'count'), y = k >= 0 && items.slice(k + 1).find((x) => x.kind !== 'free');
  return y?.kind === 'file' && fileOf(s, y) ? y.src : null;
}

/** 카운트다운을 기다리는 동안 나올 영상(plan.hold). 끝이 카운트다운 시작에 꼭 맞도록 거꾸로 셈해, 늦게 시작하면 앞부분이 잘린다 */
export const holdOf = (s) => { const { hold } = planOf(s); return hold ? s.list.find((v) => v.src === hold) : null; };
export function held(s, t, base) {
  const c = s.count, v = holdOf(s), at = v && c && c.start - v.dur * 1000;
  if (!at || endOf(c) !== NEW_YEAR || base.scene !== 'wait' || t < at || t >= c.start) return base;
  return { ...base, auto: true, held: true, scene: 'video', up: firstAfter(s), video: { ...v, n: 'hold' + v.src, playing: true, pos: 0, at } };
}

export function runView(s, t, failed) {
  const w = runAt(s, t), { x } = w, still = { ...s, auto: true, video: null };
  if (!x) return w.cheer || t >= NEW_YEAR || (s.count && t >= endOf(s.count)) ? { ...still, auto: false, scene: 'happy', up: w.cheer ? firstAfter(s) : null } : { ...still, scene: 'wait', up: w.hold ? firstAfter(s) : null };
  const { items } = planOf(s), up = items.slice(w.i + 1).find((y) => y.kind !== 'free' && y.kind !== 'count'), next = up?.kind === 'file' ? up.src : null;
  // 재생 중에는 시작 시각만, 멈춘 동안에는 멈춘 위치만 넘겨 그리는 값이 매번 바뀌지 않게 한다
  const at = w.playing ? { off: 0, at: Math.round(w.a), playing: true } : { off: s.run.off, at: s.run.at, playing: false };
  if (x.kind === 'news') return showView({ ...still, show: at, up: next }, t, failed);
  if (x.kind === 'file') return { ...still, scene: 'video', up: next, video: { ...fileOf(s, x), n: 'run' + x.src, playing: at.playing, pos: at.off, at: at.at } };
  return { ...still, scene: 'notice', notice: x.name, up: next };
}
