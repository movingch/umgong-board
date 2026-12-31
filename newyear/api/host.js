import { rpc, handler } from './_db.js';

export default handler(async ({ pass, action, data }) => {
  const p_pass = String(pass || '');
  if (action === 'show') return rpc('ny_show', { p_pass, p: data || {} });
  if (action === 'after') return rpc('ny_after', { p_pass, p: data || {} });
  if (action === 'deck') return rpc('ny_deck', { p_pass, p: data || {} });
  if (action !== 'lookup') return rpc('ny_host', { p_pass, p_action: String(action || ''), p: data || {} });

  // 유튜브 제목과, 다른 사이트에서 틀 수 있는 영상인지 확인
  const auth = await rpc('ny_host', { p_pass, p_action: 'auth' });
  if (auth.error) return auth;
  const id = String(data?.id || '');
  if (!/^[\w-]{11}$/.test(id)) return { error: 'link' };
  const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { signal: AbortSignal.timeout(5000) }).catch(() => null);
  if (!r) return { status: 0 };
  return { status: r.status, title: r.ok ? (await r.json()).title : '' };
});
