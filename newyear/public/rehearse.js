// 가상 시뮬레이션: 서버에 보내지 않고 이 화면 안에서만 운영자 조작을 흉내 낸다. db/schema.sql 의 함수들과 같은 결과를 낸다.
export function pretend(s, action, p, t) {
  t = Math.round(t);
  const c = s.count, over = c && c.start + c.seconds * 1000 <= t, off = (x) => { const { run, ...rest } = x; return over ? { ...rest, count: null } : rest; };
  const at = { playing: !!p.playing, pos: Math.max(0, p.pos || 0), at: t };
  switch (action) {
    case 'plan': return { ...s, plan: p.plan };
    case 'deck': return { ...s, ...(p.deck && { deck: p.deck }) };
    case 'run': return { ...s, scene: 'wait', video: null, run: { id: p.id, off: Math.max(0, p.off || 0), playing: p.playing !== false, at: p.at ?? t, ...(p.till && { till: p.till }) } };
    case 'show': return { ...off(s), scene: 'show', video: null, show: { off: Math.max(0, p.off || 0), playing: !!p.playing, at: t } };
    case 'scene': return { ...off(s), scene: p.scene, ...('notice' in p && { notice: p.notice }), ...(p.scene !== 'video' && { video: null }) };
    case 'play': return { ...off(s), scene: 'video', video: { ...p.video, n: t, playing: true, pos: 0, at: t + 1500 } };
    case 'transport': return s.video ? { ...s, video: { ...s.video, ...at } } : s;
    case 'after': return 'after' in p ? { ...s, after: p.after } : { ...s, count: c?.start > t ? c : null, scene: 'video', video: { ...p.video, ...at } };
    case 'count': return { ...s, count: { seconds: p.seconds, start: p.until ? p.until - p.seconds * 1000 : t + 5000 } };
    case 'uncount': return { ...s, count: null };
  }
}
