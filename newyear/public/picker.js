import { KINDS, EYES, kindName, eyeName, parts, face, tint } from './faces.js';

const any = (a) => a[Math.floor(Math.random() * a.length)];
/* 캐릭터 고르기: 캐릭터 한 줄 묶음과 표정 한 줄 */
export function picker(box, saved) {
  let [kind, eye] = saved ? parts(saved) : [any(KINDS), any(EYES)];
  const make = (cls, ...kids) => { const d = document.createElement('div'); d.className = cls; d.append(...kids); return d; };
  const btn = (label, f) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = f; return b; };
  const now = make('pick-now'), kinds = make('pick-kinds'), eyes = make('pick-eyes'), name = document.createElement('b');
  const dice = btn('아무 캐릭터나 고르기', () => { kind = any(KINDS.filter((k) => k !== kind)); eye = any(EYES); draw(); });
  dice.textContent = '🎲 아무거나'; dice.className = 'dice';
  for (const k of KINDS) { const b = btn(kindName(k), () => { kind = k; draw(); }); b.dataset.k = k; b.append(face(k + '-dot')); kinds.append(b); }
  for (const y of EYES) { const b = btn(eyeName(y), () => { eye = y; draw(); }); b.dataset.k = y; eyes.append(b); }
  function draw() {
    const code = `${kind}-${eye}`;
    now.replaceChildren(face(code)); now.style.background = tint(code);
    name.textContent = `${eyeName(eye)} ${kindName(kind)}`;
    for (const b of kinds.children) b.setAttribute('aria-pressed', b.dataset.k === kind);
    for (const b of eyes.children) { b.setAttribute('aria-pressed', b.dataset.k === eye); b.replaceChildren(face(`${kind}-${b.dataset.k}`)); }
  }
  const hint = document.createElement('p'); hint.textContent = '내 얼굴이 될 캐릭터를 골라 주세요';
  box.classList.add('picker');
  box.append(make('pick-top', now, make('pick-say', hint, name), dice), kinds, eyes);
  draw();
  return { box, get value() { return `${kind}-${eye}`; }, set(v) { [kind, eye] = parts(v); draw(); } };
}
