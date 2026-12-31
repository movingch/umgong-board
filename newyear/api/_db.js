// 공개용(publishable) 키만 쓴다. 표에는 접근할 수 없고 ny_* 함수만 부를 수 있다.
const URL_ = process.env.SB_URL || 'https://isncsliviedsffxnnlbe.supabase.co';
const KEY = process.env.SB_KEY || 'sb_publishable_1KAFsIZQ34Ok3YnK2esTog_N93J1KP2';

export async function rpc(name, args = {}) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: KEY, 'content-type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) throw new Error(`${name} ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

export function handler(fn) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
    try {
      res.status(200).json((await fn(req.body || {})) ?? { ok: true });
    } catch (e) {
      console.error(e);
      res.status(503).json({ error: 'server' });
    }
  };
}
