// 10대 뉴스 시간표. 표지 → 뉴스마다 [브리핑 카드 → 카드 뒤에서 영상 준비 → 영상이 밝아짐 → 영상이 어두워짐] → 다음 뉴스
export const LEAD = 1.6;   // 카드가 덮고 있는 동안 영상을 미리 돌리는 시간
export const SOFT = .9;    // 밝아지고 어두워지는 시간
const SAY = .9;            // 카드가 나온 뒤 앵커가 말을 시작하기까지
const briefOf = (say, plain) => say ? SAY + say.dur + .5 : plain;
const cover = (deck) => briefOf(deck.say, 4);
const brief = (it) => briefOf(it.say, 7);
const len = (it) => brief(it) + (it.clip ? LEAD + it.clip.end - it.clip.start : 0);
export const startOf = (deck, i) => deck.items.slice(0, i).reduce((n, it) => n + len(it), cover(deck));
export const total = (deck) => startOf(deck, deck.items.length);
export const elapsed = (show, t) => show.off + (show.playing ? Math.max(0, t - show.at) / 1000 : 0);

export function showView(state, t, failed) {
  const { deck, show } = state, last = deck.items.length - 1;
  let e = elapsed(show, t) - cover(deck), i = 0;
  const voice = (say, at) => say && at >= SAY && at < SAY + say.dur ? { src: say.src, t: at - SAY } : null;
  if (e < 0) {
    const at = e + cover(deck);
    return { ...state, card: -1, showing: true, scene: 'reel', video: null, reel: { phase: 'cover', t: at, dur: cover(deck) }, voice: voice(deck.say, at) };
  }
  while (i < last && e >= len(deck.items[i])) e -= len(deck.items[i++]);
  const it = deck.items[i], b = brief(it), all = len(it);
  const base = { ...state, card: i, showing: true, ended: i === last && e >= all, voice: voice(it.say, e) };
  const card = { phase: 'card', t: e, dur: b, say: it.say, sayT: e - SAY };
  if (e < b) return { ...base, scene: 'reel', video: null, reel: card };
  if (!it.clip || base.ended || failed.has(it.clip.id)) return { ...base, scene: 'deck', video: null };
  const { id, start, backup = [] } = it.clip, from = startOf(deck, i) + b + LEAD, seen = e - b - LEAD, left = all - e;
  return { ...base, scene: 'video', clip: it,
    reel: seen < 0 ? card : { phase: 'clip', t: seen, dur: all - b - LEAD },
    veil: left < SOFT, volume: Math.max(0, Math.min(1, seen / SOFT, left / SOFT)),
    video: {
      kind: 'yt', src: id, n: `show${i}`, start, alts: backup.map((x) => typeof x === 'string' ? { id: x, start } : x), playing: show.playing,
      ...(show.playing ? { pos: start, at: show.at + Math.round((from - show.off) * 1000) } : { pos: start + Math.max(0, show.off - from), at: show.at }),
    } };
}
