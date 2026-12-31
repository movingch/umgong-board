let ac;
export function unlock() { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
  // 아이폰이 무음 모드여도 음악과 앵커 음성이 영상처럼 나오게
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
} catch {} }
export const audio = () => ac;
function tone(f, at, len, vol, type = 'sine') {
  if (!ac || ac.state !== 'running') return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
export const tick = (n) => tone(n <= 3 ? 880 : 587, 0, .35, .25, 'triangle');
// 제야의 종 느낌의 낮은 울림과 밝은 화음
export function chord() {
  [[98, .5], [196, .3], [294, .16], [471, .08]].forEach(([f, v]) => tone(f, 0, 6, v));
  [523, 659, 784, 1047].forEach((f, i) => tone(f, .15 + i * .12, 2.4, .12, 'triangle'));
}

export const fireworks = (() => {
  const COLORS = ['#fff3d6', '#ffd27a', '#ff6b3d', '#ff9ec4', '#a9c4ff'];
  let raf = 0, bits = [], cv, g, next = 0, last = 0, began = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function burst(w, h) {
    const x = w * (.12 + Math.random() * .76), y = h * (.1 + Math.random() * .4), c = COLORS[Math.random() * COLORS.length | 0], p = Math.min(w, h) * (.35 + Math.random() * .35);
    for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, s = p * (.35 + Math.random() * .65); bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, c }); }
  }
  function frame(t) {
    const w = cv.clientWidth, h = cv.clientHeight, r = Math.min(devicePixelRatio || 1, 2), dt = Math.min(.05, (t - last) / 1000 || .016);
    last = t; began ||= t;
    if (cv.width !== (w * r | 0) || cv.height !== (h * r | 0)) { cv.width = w * r | 0; cv.height = h * r | 0; }
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
    if (t > next) { burst(w, h); next = t + (t - began < 20000 ? 380 : 1600) * (.6 + Math.random()); }
    for (const b of bits) {
      b.vx *= 1 - 1.6 * dt; b.vy = b.vy * (1 - 1.6 * dt) + 60 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt / 1.9;
      if (b.life > 0) { g.globalAlpha = b.life; g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, 2.4, 0, 6.283); g.fill(); }
    }
    bits = bits.filter((b) => b.life > 0);
    raf = requestAnimationFrame(frame);
  }
  return {
    start(canvas) { if (still || raf) return; cv = canvas; g = cv.getContext('2d'); began = next = 0; raf = requestAnimationFrame(frame); },
    stop() { cancelAnimationFrame(raf); raf = 0; bits = []; g?.clearRect(0, 0, 1e5, 1e5); },
  };
})();
