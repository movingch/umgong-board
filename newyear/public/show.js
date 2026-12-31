// 10대 뉴스 시간표: 표지(4초)로 열고, 뉴스마다 카드(7초) 다음에 클립(준비 1.5초 + 구간 길이)이 나온다.
export const COVER = 4, CARD = 7, LEAD = 1.5;
const len = (it) => CARD + (it.clip ? LEAD + it.clip.end - it.clip.start : 0);
export const startOf = (deck, i) => deck.items.slice(0, i).reduce((n, it) => n + len(it), COVER);
export const elapsed = (show, t) => show.off + (show.playing ? Math.max(0, t - show.at) / 1000 : 0);

export function showView(state, t, failed) {
  const { deck, show } = state, last = deck.items.length - 1;
  let e = elapsed(show, t) - COVER, i = 0;
  if (e < 0) return { ...state, card: -1, showing: true, scene: 'reel', video: null, reel: { phase: 'cover', t: e + COVER, dur: COVER } };
  while (i < last && e >= len(deck.items[i])) e -= len(deck.items[i++]);
  const it = deck.items[i], base = { ...state, card: i, showing: true, ended: i === last && e >= len(it) };
  if (e < CARD) return { ...base, scene: 'reel', video: null, reel: { phase: 'card', t: e, dur: CARD } };
  if (!it.clip || base.ended || failed.has(it.clip.id)) return { ...base, scene: 'deck', video: null };
  const { id, start, backup = [] } = it.clip, from = startOf(deck, i) + CARD + LEAD;
  return { ...base, scene: 'video', clip: it, reel: { phase: 'clip', t: e - CARD, dur: len(it) - CARD }, video: {
    kind: 'yt', src: id, n: `show${i}`, start, alts: backup.map((b) => typeof b === 'string' ? { id: b, start } : b), playing: show.playing,
    ...(show.playing ? { pos: start, at: show.at + Math.round((from - show.off) * 1000) } : { pos: start + Math.max(0, show.off - from), at: show.at }),
  } };
}
