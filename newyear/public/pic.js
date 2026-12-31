// 채팅에서 사진과 낙서를 골라 보내는 창, 크게 보는 창
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (textContent, onclick, className = '') => h('button', { type: 'button', textContent, onclick, className });
const LIMIT = 330_000;   // 그림 한 장의 최대 크기(바이트)

const sheet = (cls, ...kids) => {
  const d = h('dialog', { className: 'sheet ' + cls }, ...kids);
  d.onclose = () => d.remove();
  d.onclick = (e) => { if (e.target === d) d.close(); };
  document.body.append(d); d.showModal();
  return d;
};
const paint = (w, hgt, draw) => { const c = h('canvas', { width: Math.round(w), height: Math.round(hgt) }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); draw(g, c); return c; };
// 다시 그려서 보내므로 사진에 든 위치 정보는 남지 않는다
function pack(img, w, hgt) {
  const ratio = Math.max(.25, Math.min(4, w / hgt));
  for (const [side, q] of [[1280, .82], [1080, .74], [900, .66], [720, .55]]) {
    const k = Math.min(1, side / Math.max(w, hgt)), c = paint(Math.max(1, w * k), Math.max(1, hgt * k), (g, c) => g.drawImage(img, 0, 0, c.width, c.height));
    const url = c.toDataURL('image/jpeg', q);
    if (url.length * .75 < LIMIT) return { url, ratio };
  }
  throw new Error('size');
}

export function pickPhoto(send, fail) {
  const f = h('input', { type: 'file', accept: 'image/*', hidden: true });
  document.body.append(f);
  f.oncancel = () => f.remove();
  f.onchange = async () => {
    const file = f.files[0]; f.remove();
    if (!file) return;
    const url = URL.createObjectURL(file), img = h('img', { src: url, alt: '보낼 사진' });
    try { await img.decode(); } catch { URL.revokeObjectURL(url); return fail('이 사진은 열 수 없어요. 다른 사진을 골라 주세요.'); }
    let out;
    try { out = pack(img, img.naturalWidth, img.naturalHeight); } catch { URL.revokeObjectURL(url); return fail('사진이 너무 커서 보낼 수 없어요.'); }
    URL.revokeObjectURL(url); img.src = out.url;
    const d = sheet('photo', img, h('div', { className: 'foot' }, btn('취소', () => d.close()), btn('사진 보내기', () => { d.close(); send({ ...out, doodle: false }); }, 'go')));
  };
  f.click();
}

const INKS = [['검정', '#1a2044'], ['빨강', '#e5383b'], ['주황', '#ff8a1f'], ['초록', '#1f9d55'], ['파랑', '#2563eb'], ['분홍', '#ec4899']];
const W = 800, H = 600;
let kept = [];   // 보내지 않고 닫으면 다음에 이어 그린다
export function doodle(send) {
  let ink = INKS[0][1], size = 8, cur = null;
  const c = h('canvas', { width: W, height: H, ariaLabel: '손가락이나 마우스로 그리는 곳', role: 'img' }), g = c.getContext('2d');
  const line = (g, s) => {
    g.strokeStyle = g.fillStyle = s.ink; g.lineWidth = s.size; g.lineCap = g.lineJoin = 'round';
    const p = s.pts; g.beginPath();
    if (p.length < 2) { g.arc(p[0][0], p[0][1], s.size / 2, 0, 7); return g.fill(); }
    g.moveTo(...p[0]);
    for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    g.lineTo(...p.at(-1)); g.stroke();
  };
  const all = () => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); kept.forEach((s) => line(g, s));
    undo.disabled = wipe.disabled = go.disabled = !kept.length; tip.hidden = !!kept.length;
  };
  const at = (e) => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height]; };
  c.onpointerdown = (e) => {
    if (cur || e.button) return;
    e.preventDefault(); c.setPointerCapture(e.pointerId);
    cur = { id: e.pointerId, ink, size, pts: [at(e)] }; kept.push(cur); all();
  };
  c.onpointermove = (e) => { if (cur?.id !== e.pointerId) return; for (const x of e.getCoalescedEvents?.() || [e]) cur.pts.push(at(x)); all(); };
  c.onpointerup = c.onpointercancel = (e) => { if (cur?.id === e.pointerId) cur = null; };
  const press = (box, b) => [...box.children].forEach((x) => x.setAttribute('aria-pressed', x === b));
  const inks = h('div', { className: 'inks' }), sizes = h('div', { className: 'inks' });
  for (const [name, v] of INKS) { const b = btn('', () => { ink = v; press(inks, b); }); b.ariaLabel = name; b.style.setProperty('--ink-c', v); inks.append(b); }
  for (const [name, v] of [['가늘게', 5], ['보통', 10], ['굵게', 24]]) { const b = btn('', () => { size = v; press(sizes, b); }); b.ariaLabel = name; b.style.setProperty('--dot', Math.max(5, v * .8) + 'px'); b.className = 'dot'; sizes.append(b); }
  const undo = btn('되돌리기', () => { kept.pop(); all(); }), wipe = btn('모두 지우기', () => { kept = []; all(); });
  const go = btn('낙서 보내기', () => { const out = pack(c, W, H); kept = []; d.close(); send({ ...out, doodle: true }); }, 'go');
  const tip = h('p', { className: 'tip', textContent: '여기에 그려 보세요' });
  const d = sheet('doodle', h('div', { className: 'paper' }, c, tip), h('div', { className: 'tools' }, inks, sizes), h('div', { className: 'foot' }, undo, wipe, btn('닫기', () => d.close()), go));
  inks.children[0].click(); sizes.children[1].click(); all();
}

export function picture(src, ratio, label) {
  const img = h('img', { src, alt: label, decoding: 'async' }), b = h('button', { type: 'button', className: 'shot', ariaLabel: `${label} 크게 보기` }, img);
  b.style.aspectRatio = ratio; b.style.width = `min(100%, 230px, ${Math.round(250 * ratio)}px)`;
  let tries = 0;
  img.onerror = () => { if (tries++ < 3 && !src.startsWith('data:')) setTimeout(() => { img.src = `${src}&again=${tries}`; }, 1500 * tries); };
  b.onclick = () => { const d = sheet('look', h('img', { src: img.src, alt: label }), btn('닫기', () => d.close())); };
  return b;
}
