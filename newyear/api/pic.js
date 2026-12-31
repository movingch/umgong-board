import { rpc, handler } from './_db.js';

const add = handler((b) => rpc('ny_pic_add', {
  p_device: String(b.device || ''), p_nick: String(b.nick || ''), p_data: String(b.data || ''),
  p_ratio: +b.ratio || 0, p_doodle: !!b.doodle, p_pass: b.pass ? String(b.pass) : null,
}));

// 한 장을 35명이 함께 받아도 DB는 한 번만 읽도록 CDN에 잠시 둔다.
export default async function pic(req, res) {
  if (req.method !== 'GET') return add(req, res);
  const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
  res.setHeader('Cache-Control', 'no-store');
  if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(404).json({ error: 'none' });
  try {
    const r = await rpc('ny_pic', { p_id: id });
    if (!r) return res.status(404).json({ error: 'none' });
    res.setHeader('Content-Type', r.m);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=300');
    res.statusCode = 200;
    res.end(Buffer.from(r.d, 'base64'));
  } catch (e) {
    console.error(e);
    res.status(503).json({ error: 'server' });
  }
}
