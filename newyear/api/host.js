import { rpc, handler } from './_db.js';

export default handler(async ({ pass, action, data }) => {
  const p_pass = String(pass || '');
  if (action === 'show') return rpc('ny_show', { p_pass, p: data || {} });
  if (action === 'run') return rpc('ny_run', { p_pass, p: data || {} });
  if (action === 'plan') return rpc('ny_plan', { p_pass, p: data || {} });
  if (action === 'sync') return rpc('ny_sync', { p_pass, p: data || {} });
  if (action === 'after') return rpc('ny_after', { p_pass, p: data || {} });
  if (action === 'deck') return rpc('ny_deck', { p_pass, p: data || {} });
  return rpc('ny_host', { p_pass, p_action: String(action || ''), p: data || {} });
});
