import { face, tint, guess } from './faces.js';
import { sticker } from './stickers.js';

const WIDE = matchMedia('(min-width: 900px)');
const SIDE = matchMedia('(min-width: 900px), (min-width: 560px) and (orientation: landscape) and (max-height: 500px)');   // 채팅이 옆에 있는 화면
const make = (tag, cls, ...kids) => { const e = document.createElement(tag); e.className = cls; e.append(...kids); return e; };

/* 넓은 화면: 위에 영상, 그 아래에 사람들 격자. 둘의 크기를 사람 수에 맞춰 고른다 */
const GAP = 6, RATIO = .94;
export function plan(W, H, n, extra = 0, least = 60) {
  let best = null;
  for (let w = 150; w >= least; w -= 2) {
    const h = Math.round(w * RATIO), across = Math.floor((W - GAP) / (w + GAP)), rows = Math.ceil(n / across);
    const sh = Math.min(H - rows * (h + GAP) - 2 * GAP, (W - 2 * GAP) * 9 / 16 + extra);
    if (sh < 180) continue;
    const film = Math.min(W - 2 * GAP, (sh - extra) * 16 / 9), score = film / W + .6 * w / W * Math.sqrt(n);
    if (!best || score > best.score) best = { score, w, h, rows, sh, sw: Math.max(film, 320) };
  }
  if (!best) return least > 44 ? plan(W, H, n, extra, 44) : null;
  const { w, h, rows, sw, sh } = best, room = [];
  const top = Math.max(GAP, Math.round((H - sh - rows * (h + GAP)) / 2));
  for (let r = 0, left = n; r < rows; r++) {
    const k = Math.ceil(left / (rows - r)); left -= k;
    for (let i = 0; i < k; i++) room.push({ x: (W - k * (w + GAP) + GAP) / 2 + i * (w + GAP), y: top + sh + GAP + r * (h + GAP) });
  }
  return { w, h, stage: { left: Math.round((W - sw) / 2), top, width: sw, height: sh }, room };
}
/* 휴대폰: 영상 아래에서 쓸 수 있는 높이(high) 안에 모두 들어가는 가장 큰 칸. 넘치면 아래로 밀어 본다 */
const PAD = 8, SEAM = 4, SMALL = 41;
export function pocket(W, high, n) {
  const most = Math.max(1, Math.floor((W - 2 * PAD + SEAM) / (SMALL + SEAM)));
  const cell = (cols) => { const w = Math.min(84, Math.floor((W - 2 * PAD + SEAM) / cols) - SEAM); return { cols, w, h: Math.max(42, Math.round(w * .98)) }; };
  const tall = (h, rows) => rows * (h + SEAM) + SEAM + 2;
  for (let cols = 4; cols <= most; cols++) { const c = cell(cols), rows = Math.ceil(n / cols); if (tall(c.h, rows) <= high) return { ...c, height: tall(c.h, rows), all: true }; }
  const c = cell(most), rows = Math.floor((high - SEAM - 2) / (c.h + SEAM));
  return rows < 1 ? null : { ...c, height: tall(c.h, rows), all: false };
}

export function crowd({ el, stage, room, app, off, me, look, change }) {
  const tiles = new Map();
  let first = true, seen = 0, shown = '', people = [], sheet = null, partying = false;
  if (off) return { show() {}, beat() {}, party() {}, fit() {} };
  const more = make('button', 'tile more');
  more.type = 'button'; more.setAttribute('aria-label', '함께하는 사람 모두 보기'); more.onclick = () => openAll();
  el.hidden = false;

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
    if (app.classList.contains('full')) return;   // 전체화면 동안에는 자리를 그대로 두었다가 나오면 다시 맞춘다
    if (!people.length) return;
    const wide = WIDE.matches, W = room.clientWidth, H = wide ? room.clientHeight : app.clientHeight;
    const extra = app.classList.contains('film') ? parseFloat(getComputedStyle(app).getPropertyValue('--strip')) || 0 : 0;
    const key = [wide, W, H, extra, wide || stage.offsetHeight].join();
    if (!force && key === size) return;
    size = key;
    const order = people.map((p) => tiles.get(p.k).el);
    const put = (list) => { list.forEach((t, i) => { if (el.children[i] !== t) el.insertBefore(t, el.children[i] || null); }); };
    const g = wide ? plan(W, H, Math.min(order.length, 80), extra) : null;
    app.classList.toggle('ring', !!g);
    for (const k of ['left', 'top', 'width', 'height']) stage.style[k] = g ? g.stage[k] + 'px' : '';
    if (g) {
      more.remove(); put(order); el.classList.remove('pocket', 'none'); el.style.cssText = '';
      order.forEach((t, i) => { const r = g.room[i]; t.hidden = !r; if (r) Object.assign(t.style, { left: r.x + 'px', top: r.y + 'px', width: g.w + 'px', height: g.h + 'px' }); });
      return;
    }
    // 채팅이 늘 화면의 넉넉한 자리를 갖도록 남기고, 나머지를 격자가 쓴다. 가로로 눕힌 휴대폰은 영상만 보인다.
    const q = SIDE.matches ? null : pocket(W, H - stage.offsetHeight - Math.max(250, H * .41), order.length);
    order.forEach((t) => { t.hidden = false; t.style.left = t.style.top = t.style.width = t.style.height = ''; });
    el.classList.toggle('pocket', !!q); el.classList.toggle('none', !q);
    if (!q) return;
    el.style.cssText = `grid-template-columns:repeat(${q.cols},${q.w}px);grid-auto-rows:${q.h}px;height:${q.height}px`;
    if (q.all) { more.remove(); return put(order); }
    more.replaceChildren(make('span', '', String(order.length)), make('b', '', '모두'));
    put([more, ...order]);
  }
  const eye = new ResizeObserver(() => fit());
  for (const x of [room, app, stage]) eye.observe(x);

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
    // 격자가 넘칠 때 안 보이던 사람이 말하면 앞으로 데려온다
    if (more.isConnected) {
      const a = el.getBoundingClientRect(), b = t.el.getBoundingClientRect();
      if (b.top < a.top || b.bottom > a.bottom) { more.after(t.el); el.scrollTo({ top: 0, behavior: 'smooth' }); }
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

  return {
    show, fit: () => fit(),
    beat() { el.classList.remove('beat'); void el.offsetWidth; el.classList.add('beat'); },
    party(on) { if (on !== partying) { partying = on; el.classList.toggle('party', on); if (on) el.classList.remove('beat'); } },
  };
}
