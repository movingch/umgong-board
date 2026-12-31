import { face, tint, guess } from './faces.js';
import { sticker } from './stickers.js';

const WIDE = matchMedia('(min-width: 900px)');
const make = (tag, cls, ...kids) => { const e = document.createElement(tag); e.className = cls; e.append(...kids); return e; };

/* 넓은 화면: 가운데 영상과 둘레 칸의 크기를 사람 수에 맞춰 고른다 */
const GAP = 6, RATIO = .92;
export function plan(W, H, n, extra = 0, least = 66) {
  let best = null;
  for (let rows = 1; rows <= 2; rows++) for (let cols = 0; cols <= 2; cols++) for (let w = 132; w >= least; w -= 2) {
    const h = Math.round(w * RATIO), across = Math.floor((W - GAP) / (w + GAP));
    const sw = W - 2 * cols * (w + GAP) - 2 * GAP, sh = Math.min(H - 2 * rows * (h + GAP) - 2 * GAP, sw * 9 / 16 + extra);
    if (sw < 320 || sh < 180) continue;
    const down = Math.floor((sh + GAP) / (h + GAP));
    if (2 * rows * across + 2 * cols * down < n) continue;
    const film = Math.min(sw, (sh - extra) * 16 / 9), score = film / W + .75 * w / W * Math.sqrt(n);
    if (!best || score > best.score) best = { score, w, h, rows, cols, across, down, sw: Math.min(sw, Math.max(film, 320)), sh };
  }
  if (!best) return least > 46 ? plan(W, H, n, extra, 46) : null;
  const { w, h, rows, cols, across, down, sw, sh } = best;
  const top = Math.round((H - sh) / 2), left = Math.round((W - sw) / 2), room = [];
  // 줄마다 자리 수를 정하고 위아래, 양옆을 고르게 채운다
  const lines = [];
  for (let r = 0; r < rows; r++) lines.push({ max: across, y: top - (r + 1) * (h + GAP) }, { max: across, y: top + sh + GAP + r * (h + GAP) });
  for (let c = 0; c < cols; c++) lines.push({ max: down, x: left - (c + 1) * (w + GAP) }, { max: down, x: left + sw + GAP + c * (w + GAP) });
  const all = lines.reduce((a, l) => a + l.max, 0);
  let rest = n;
  for (const l of lines) { l.n = Math.min(l.max, Math.floor(n * l.max / all)); rest -= l.n; }
  while (rest) for (const l of lines) if (rest && l.n < l.max) { l.n++; rest--; }
  for (const l of lines) for (let i = 0; i < l.n; i++) {
    const across = (size, whole) => (whole - l.n * (size + GAP) + GAP) / 2 + i * (size + GAP);
    room.push(l.x === undefined ? { x: across(w, W), y: l.y } : { x: l.x, y: top + across(h, sh) });
  }
  return { w, h, stage: { left, top, width: sw, height: sh }, room };
}

export function crowd({ el, stage, room, app, off, me, look, change }) {
  const tiles = new Map();
  let first = true, seen = 0, shown = '', people = [], sheet = null, partying = false;
  if (off) return { show() {}, beat() {}, party() {}, fit() {} };
  const top = make('div', 'line'), low = make('div', 'line'), more = make('button', 'tile more');
  more.type = 'button'; more.onclick = () => openAll();
  room.prepend(top); el.append(low); el.hidden = false;

  function tile(p) {
    const b = make('button', 'tile'), name = make('b', '');
    b.type = 'button'; b.append(name);
    b.onclick = () => (p.k === mine ? openPick() : openAll());
    return { el: b, name };
  }
  let mine = null;
  function paint(t, p) {
    const f = p.f || guess(p.k);
    if (t.f !== f) { t.f = f; t.el.querySelector('.fc')?.remove(); t.el.prepend(face(f)); t.el.style.background = tint(f); }
    t.name.textContent = p.n;
    t.el.classList.toggle('mine', p.k === mine);
    t.el.classList.toggle('lead', p.n === '진행자');
    t.el.setAttribute('aria-label', p.k === mine ? `${p.n}, 내 캐릭터 바꾸기` : p.n);
  }

  function show(d) {
    const key = JSON.stringify(d.people);
    if (d.people && key !== shown) {
      shown = key;
      // 내 칸을 맨 앞에 둔다. 이름이 같은 사람이 여럿이면 캐릭터까지 같은 쪽이 나다.
      const own = d.people.filter((p) => p.n === me());
      mine = (own.find((p) => p.f === look.value) || own[0])?.k;
      people = [...d.people].sort((a, b) => (b.k === mine) - (a.k === mine));
      const live = new Set(people.map((p) => p.k));
      for (const [k, t] of tiles) if (!live.has(k)) { t.el.remove(); tiles.delete(k); }
      for (const p of people) { if (!tiles.has(p.k)) tiles.set(p.k, tile(p)); paint(tiles.get(p.k), p); }
      fit(true);
      sheet?.fill?.();
    }
    for (const m of d.msgs) { if (m.id > seen) { seen = m.id; if (!first) say(m); } }
    first = false;
  }

  /* 자리 배치 */
  let size = '';
  function fit(force) {
    app.classList.toggle('crowded', !!people.length);
    if (!people.length) return;
    const wide = WIDE.matches, W = room.clientWidth, H = room.clientHeight;
    const extra = app.classList.contains('film') ? parseFloat(getComputedStyle(app).getPropertyValue('--strip')) || 0 : 0;
    const key = [wide, W, H, extra].join();
    if (!force && key === size) return;
    size = key;
    const put = (list, box) => list.forEach((t, i) => { if (box.children[i] !== t) box.insertBefore(t, box.children[i] || null); });
    const order = people.map((p) => tiles.get(p.k).el);
    const g = wide && order.length ? plan(W, H, Math.min(order.length, 60), extra) : null;
    app.classList.toggle('ring', !!g);
    for (const k of ['left', 'top', 'width', 'height']) stage.style[k] = g ? g.stage[k] + 'px' : '';
    if (g) {
      more.remove(); put(order, el); low.remove();
      order.forEach((t, i) => { const r = g.room[i]; t.hidden = !r; if (r) Object.assign(t.style, { left: r.x + 'px', top: r.y + 'px', width: g.w + 'px', height: g.h + 'px' }); });
      return;
    }
    el.append(low);
    order.forEach((t) => { t.hidden = false; t.style.left = t.style.top = t.style.width = t.style.height = ''; });
    const half = Math.ceil(order.length / 2);
    put(order.slice(0, half), top); put(order.slice(half), low);
    more.replaceChildren(make('span', '', String(order.length)), make('b', '', '모두 보기'));
    top.prepend(more);
  }
  new ResizeObserver(() => fit()).observe(room);

  /* 채팅을 보내면 그 사람의 캐릭터가 말한다 */
  function say(m) {
    const k = m.k === 'host' ? people.find((p) => p.n === '진행자')?.k : m.k, t = tiles.get(k);
    if (!t) return;
    const art = /^:([^:\s]+):$/.exec(m.b), pic = art && sticker(art[1]);
    t.talk?.remove(); clearTimeout(t.timer);
    t.talk = make('span', 'talk' + (pic ? ' art' : ''), pic || (m.p ? (m.b === '낙서' ? '✏️ 낙서' : '📷 사진') : m.b));
    t.talk.setAttribute('aria-hidden', 'true');
    t.el.append(t.talk);
    t.el.classList.remove('talking'); void t.el.offsetWidth; t.el.classList.add('talking');
    t.timer = setTimeout(() => { t.talk.remove(); t.el.classList.remove('talking'); }, 5000);
    // 휴대폰에서는 줄 밖에 있던 사람이 말하면 앞으로 데려온다
    const line = t.el.parentElement;
    if (line === top || line === low) {
      const a = line.getBoundingClientRect(), b = t.el.getBoundingClientRect();
      if (b.left < a.left || b.right > a.right) { line.insertBefore(t.el, line === top ? more.nextSibling : line.firstChild); line.scrollTo({ left: 0, behavior: 'smooth' }); }
    }
  }

  /* 눈 깜빡임 */
  setInterval(() => {
    if (document.hidden || !people.length) return;
    for (let i = 0; i < 1 + people.length / 12; i++) {
      const t = tiles.get(people[Math.floor(Math.random() * people.length)].k);
      t?.el.classList.add('blink'); setTimeout(() => t?.el.classList.remove('blink'), 150);
    }
  }, 700);

  /* 한 사람이 한 자리씩 바꾸는 창 */
  function open(cls, title, ...kids) {
    sheet?.close();
    const d = make('dialog', 'sheet ' + cls), h = make('h2', ''), x = make('button', 'x', '닫기');
    h.textContent = title; x.type = 'button'; x.onclick = () => d.close();
    d.append(make('div', 'sheet-top', h, x), ...kids);
    d.onclick = (e) => { if (e.target === d) d.close(); };
    d.onclose = () => { d.remove(); if (sheet === d) sheet = null; };
    document.body.append(d); d.showModal(); sheet = d;
    return d;
  }
  function openPick() {
    const home = look.box.parentElement, mark = document.createComment(''), before = look.value;
    look.box.before(mark);
    const ok = make('button', 'go', '이 캐릭터로 할게요'); ok.type = 'button';
    const d = open('picking', '내 캐릭터 바꾸기', look.box, ok);
    let done = false;
    ok.onclick = () => { done = true; d.close(); };
    d.addEventListener('close', () => {
      if (home) mark.replaceWith(look.box);
      if (!done) return look.set(before);
      const t = tiles.get(mine), p = people.find((p) => p.k === mine);
      if (p) { p.f = look.value; paint(t, p); }
      change(look.value);
    });
  }
  function openAll() {
    const grid = make('div', 'everyone'), mineBtn = make('button', 'go', '내 캐릭터 바꾸기');
    mineBtn.type = 'button'; mineBtn.onclick = () => openPick();
    const d = open('all', '', grid, mineBtn);
    d.fill = () => {
      d.querySelector('h2').textContent = `함께하는 ${people.length}명`;
      grid.replaceChildren(...people.map((p) => { const f = p.f || guess(p.k), c = make('div', 'tile' + (p.k === mine ? ' mine' : ''), face(f), make('b', '', p.n)); c.style.background = tint(f); return c; }));
    };
    d.fill();
  }

  const jump = (cls) => { el.classList.toggle(cls, true); top.classList.toggle(cls, true); };
  return {
    show, fit: () => fit(),
    beat() { for (const x of [el, top]) { x.classList.remove('beat'); void x.offsetWidth; } jump('beat'); },
    party(on) { if (on !== partying) { partying = on; el.classList.toggle('party', on); top.classList.toggle('party', on); if (on) { el.classList.remove('beat'); top.classList.remove('beat'); } } },
  };
}
