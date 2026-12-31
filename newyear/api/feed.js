import { rpc } from './_db.js';

// 모든 접속자가 같은 응답을 받는다. CDN 1초 캐시 덕분에 접속자가 늘어도 DB 부담은 그대로다.
let last = null, at = 0, pending = null;

export default async function feed(req, res) {
  try {
    if (Date.now() - at > 700) {
      pending ||= rpc('ny_feed').then((d) => { last = d; at = Date.now(); }).finally(() => { pending = null; });
      await pending;
    }
  } catch (e) {
    console.error(e);
    if (!last) return res.setHeader('Cache-Control', 'no-store').status(503).json({ error: 'server' });
  }
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=1');
  res.status(200).json(last);
}
