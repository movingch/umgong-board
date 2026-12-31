// 10대 뉴스 모션 자막. 재생기와 시간표는 app.js 가 맡고, 여기서는 받은 시각의 장면만 그린다.
const h = (cls, text) => { const e = document.createElement('div'); e.className = cls; if (text != null) e.textContent = text; return e; };
// 낱말마다 조금씩 늦게 떠오르게 한다. hl 에 든 말은 강조한다.
function words(cls, text, hl = [], step = 70) {
  const box = h(cls); box.setAttribute('aria-label', text);
  text.split(' ').forEach((w, i) => {
    const m = h('rw'), s = h('rwi' + (hl.some((k) => k.split(' ').some((p) => p.length > 1 && w.includes(p))) ? ' hl' : ''), w);
    s.style.animationDelay = i * step + 'ms'; m.setAttribute('aria-hidden', 'true');
    m.append(s); box.append(m, ' ');
  });
  return box;
}
const sentences = (s) => s.match(/.+?[다요][.!?](?=\s|$)|.+$/g)?.map((x) => x.trim()).filter(Boolean) || [];

// 숫자 세기는 흐른 시간으로만 정해, 중간에 들어와도 같은 값이 보인다.
const digits = (v, to, unit) => v.toLocaleString('ko-KR', { useGrouping: to >= 1000 && unit !== '년' });
function counter(el, to, from, unit) {
  el.count = (t) => {
    const k = calm() ? 1 : Math.max(0, Math.min(1, (t - .9) / 1.6)), v = digits(Math.round(from + (to - from) * (1 - (1 - k) ** 4)), to, unit);
    if (el.textContent !== v) el.textContent = v;
  };
  el.dataset.count = ''; el.count(0);
}
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function figure(fx) {
  const box = h('rfig ' + (fx.type || 'count'));
  if (fx.type === 'line') {
    const lo = Math.min(...fx.points) * .8, hi = Math.max(...fx.points), n = fx.points.length - 1;
    const xy = fx.points.map((v, i) => [20 + i * 260 / n, 88 - (v - lo) / (hi - lo) * 62]);
    box.innerHTML = `<svg viewBox="0 0 300 112" role="img"><polyline pathLength="1" points="${xy.map((p) => p.join()).join(' ')}"/>${xy.map(([x, y], i) => `<g style="animation-delay:${.3 + i * .6}s"><circle cx="${x}" cy="${y}" r="4"/><text x="${x}" y="${i && i < n ? y - 9 : y + 20}" text-anchor="${i ? i === n ? 'end' : 'middle' : 'start'}">${fx.points[i].toLocaleString('ko-KR')}</text></g>`).join('')}</svg>`;
  } else if (fx.type === 'word') {
    box.append(words('rn', fx.text, [], 160));
  } else if (fx.type === 'span') {
    const a = h('rn', fx.from), l = h('rbar'), b = h('rn', fx.from); box.append(a, l, b); counter(b, fx.to, fx.from, '년');
  } else {
    const n = h('rn'), u = h('ru', fx.unit); box.append(n, u); counter(n, fx.to, fx.from || 0, fx.unit);
    if (fx.type === 'glitch') box.dataset.t = fx.to + fx.unit;
  }
  box.append(h('rl', fx.label));
  return box;
}

/**
 * mountReel(root) → { update({ item, index, total, phase, t, dur, playing }), clear() }
 * phase: 'cover' | 'card' | 'clip'. t 는 그 단계가 시작된 뒤 흐른 초. 시간과 재생은 부르는 쪽이 정한다.
 */
export function mountReel(root) {
  let key = '', born = 0, last = 0, seen = 0, run = false, box = null, raf = 0;
  const local = () => last - born + (run ? (performance.now() - seen) / 1000 : 0);
  const count = () => {
    const t = local();
    box?.querySelectorAll('[data-count]').forEach((e) => e.count(t));
    raf = run && t < 4 ? requestAnimationFrame(count) : 0;
  };
  // 움직임을 흐른 시간에 맞춘다: 늦게 들어온 화면과 멈춘 화면도 같은 장면이 된다
  function align() {
    for (const a of box.getAnimations({ subtree: true })) { a.currentTime = local() * 1000; run ? a.play() : a.pause(); }
    cancelAnimationFrame(raf); count();
  }
  // 앵커가 읽는 문장을 말하는 때에 맞춰 띄운다
  function tell({ say, sayT, item }) {
    const el = box?.querySelector('.rbrief');
    if (!el) return;
    const all = say.text.reduce((n, x) => n + x.length, 0);
    let i = -1, at = 0;
    say.text.forEach((x, j) => { if (sayT >= at) i = j; at += say.dur * x.length / all; });
    if (el.now === i) return;
    el.now = i; el.replaceChildren(...(i < 0 ? [] : [words('rtold', say.text[i], item.hl, 60)]));
  }
  function scene({ item: it, index, phase, say }, n, lines) {
    if (phase === 'clip') {
      const c = h('rlower'), head = h('rhead' + (n ? ' still' : ''));
      head.append(h('rno', it.no), words('rtitle', it.title, it.hl, 90));
      c.append(head, words('rline', lines[n] || '', it.hl, 80));
      return c;
    }
    const cover = phase === 'cover' || !it?.no, c = h('rcard' + (cover ? ' cover' : ''));
    c.append(h('rwipe'), h('rwipe two'));
    if (cover) { c.append(h('rdate', '2026년을 돌아보며'), words('rtitle', it?.title || '2026 대한민국 10대 뉴스', ['10대'], 160)); return c; }
    const big = h('rbig'), x = h('rtext'); big.append(h('rbigi', it.no));
    x.append(h('rdate', it.date || ''), words('rtitle', it.title, it.hl, 110)); if (it.fx) x.append(figure(it.fx));
    c.append(big, x);
    if (say) { c.classList.add('told'); c.append(h('rbrief')); }
    return c;
  }
  function clear() { cancelAnimationFrame(raf); box?.remove(); box = null; key = ''; }
  return {
    clear,
    update(f) {
      const lines = f.phase === 'clip' ? sentences(f.item.body || '') : [], part = (f.dur || 1) / Math.max(1, lines.length);
      const n = Math.max(0, Math.min(lines.length - 1, Math.floor(f.t / part)));
      const k = [f.phase, f.index, n, f.item?.title, f.item?.body].join('|'), on = f.playing !== false;
      const expected = last + (run ? (performance.now() - seen) / 1000 : 0), off = Math.abs(f.t - expected) > .4 || on !== run;
      last = f.t; seen = performance.now(); run = on;
      if (k !== key) {
        key = k; born = n * part; box?.remove();
        box = h('reel ' + f.phase);
        const dots = h('rdots');
        for (let i = 0; i < (f.total || 0); i++) dots.append(h(f.phase !== 'cover' && i <= f.index ? 'on' : ''));
        box.append(h('rbg'), scene(f, n, lines), dots); root.append(box); align();
      } else if (off) align();
      if (f.say) tell(f);
    },
  };
}
