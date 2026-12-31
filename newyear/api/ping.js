import { rpc, handler } from './_db.js';
export default handler((b) => rpc('ny_ping', { p_device: String(b.device || ''), p_nick: String(b.nick || ''), p_face: b.face ? String(b.face) : null }));
