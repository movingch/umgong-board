import { rpc, handler } from './_db.js';
export default handler((b) => rpc('ny_leave', { p_device: String(b.device || ''), p_gone: b.gone === true }));
