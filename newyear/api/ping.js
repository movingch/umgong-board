import { rpc, handler } from './_db.js';
export default handler(async (b) => {
  const who = { p_device: String(b.device || ''), p_nick: String(b.nick || '') };
  // 캐릭터 칸이 아직 없는 데이터베이스에서도 접속은 알린다
  try { return await rpc('ny_ping', { ...who, p_face: b.face ? String(b.face) : null }); } catch { return rpc('ny_ping', who); }
});
