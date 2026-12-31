import { rpc, handler } from './_db.js';
export default handler((b) => rpc('ny_say', { p_device: String(b.device || ''), p_nick: String(b.nick || ''), p_body: String(b.body || '') }));
