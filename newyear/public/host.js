import { startOf, elapsed } from './show.js';
import { post, apply, holdFeed, videoTime } from './app.js';

const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, onclick, className = '') => h('button', { type: 'button', textContent: text, onclick, className });
const row = (...k) => h('div', { className: 'row' }, ...k);
const NEW_YEAR = Date.parse('2027-01-01T00:00:00+09:00');

let toastTimer;
function toast(text) {
  document.getElementById('toast')?.remove(); clearTimeout(toastTimer);
  document.body.append(h('div', { id: 'toast', role: 'status', textContent: text }));
  toastTimer = setTimeout(() => document.getElementById('toast')?.remove(), 3500);
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function init(pass, now) {
  let s = null, dragging = false;
  async function act(action, data, done) {
    try {
      const r = await post('host', { pass, action, data });
      if (r.error) { toast('처리하지 못했어요. 새로고침한 뒤 다시 해 보세요.'); return null; }
      if (r.state) { holdFeed(); apply(r.state); }
      if (done) toast(done);
      return r;
    } catch { toast('연결이 끊겨 보내지 못했어요. 다시 눌러 주세요.'); return null; }
  }

  /* 카운트다운 */
  const secs = h('input', { type: 'number', min: 3, max: 600, value: 10, inputMode: 'numeric' });
  secs.setAttribute('aria-label', '카운트다운 길이(초)');
  secs.style.cssText = 'flex:0 0 84px';
  const len = () => Math.max(3, Math.min(600, Math.round(+secs.value) || 10));
  const start = btn('카운트다운 시작', () => act('count', { seconds: len() }), 'hot');
  const arm = btn('0시에 맞춰 예약', () => {
    if (now() > NEW_YEAR - len() * 1000) return toast('이미 0시가 지났거나 너무 가까워요.');
    act('count', { seconds: len(), until: NEW_YEAR }, `23시 59분 ${mmss(60 - Math.min(60, len())).slice(2)}초에 자동으로 시작해요.`);
  });
  const stop = btn('취소', () => act('uncount', {}, '카운트다운을 취소했어요.'));
  const cinfo = h('p', { className: 'hint' });

  /* 화면 */
  const waitB = btn('대기 화면', () => act('scene', { scene: 'wait' }));
  const happyB = btn('새해 축하 화면', () => act('scene', { scene: 'happy' }));
  const text = h('textarea', { rows: 3, maxLength: 300, placeholder: '말씀, 기도제목, 순서 안내' });
  text.setAttribute('aria-label', '화면에 띄울 글');
  const textB = btn('글 띄우기', () => text.value.trim() ? act('scene', { scene: 'notice', notice: text.value.trim() }) : toast('띄울 글을 적어 주세요.'));

  /* 영상 */
  const items = h('ul');
  const afterB = (v) => {
    const on = s.after?.src === v.src, b = btn('카운트다운 뒤 자동 상영', () => act('after', { after: on ? null : v }, on ? '자동 상영을 껐어요.' : '카운트다운이 끝나면 이 영상이 이어서 나와요.'));
    b.setAttribute('aria-pressed', on);
    return b;
  };
  const pp = btn('일시정지', () => send(!s.video.playing, videoTime().t));
  const send = (playing, pos) => s.auto ? act('after', { video: s.video, playing, pos }) : act('transport', { playing, pos });
  const jump = (d) => send(s.video.playing, Math.max(0, videoTime().t + d));
  const bar = h('input', { type: 'range', min: 0, step: 1 }); bar.setAttribute('aria-label', '재생 위치');
  const clock = h('span', { className: 'hint num' });
  bar.oninput = () => { dragging = true; clock.textContent = mmss(+bar.value); };
  bar.onchange = () => { dragging = false; send(s.video.playing, +bar.value); };
  const seekRow = row(bar, clock);
  const back = btn('10초 뒤로', () => jump(-10)), fwd = btn('10초 앞으로', () => jump(10));
  const controls = h('div', {}, row(pp, back, fwd, btn('영상 내리기', () => act('scene', { scene: 'wait' }))), seekRow);
  controls.style.marginTop = '12px';

  /* 10대 뉴스 */
  const show = (off, playing = true) => act('show', { off, playing });
  const go = (card) => s.showing ? show(startOf(s.deck, Math.max(0, card)), s.show.playing) : act('deck', { card });
  const run = btn('10대 뉴스 상영', () => show(0), 'hot');
  const hold = btn('멈춤', () => show(elapsed(s.show, now()), !s.show.playing));
  const prev = btn('이전', () => go(s.card - 1)), next = btn('다음', () => go(s.card + 1), 'go');
  const cover = btn('표지부터 시작', () => go(-1), 'go');
  const off = btn('뉴스 내리기', () => act('scene', { scene: 'wait' }));
  const dinfo = h('p', { className: 'hint' }), dlist = h('ul');
  const edits = h('div'), editor = h('details', {}, h('summary', { textContent: '문구 고치기' }), edits);
  const field = (tag, label, value, rows) => { const e = h(tag, { value: value ?? '' }); if (rows) e.rows = rows; e.setAttribute('aria-label', label); e.placeholder = label; return e; };
  editor.ontoggle = () => {
    if (!editor.open || !s?.deck) return;
    const f = s.deck.items.map((it) => ({ it, title: field('input', '제목', it.title), body: field('textarea', '설명', it.body, 3) }));
    edits.replaceChildren(...f.map((x) => h('div', { className: 'edit' }, h('b', { textContent: `${x.it.no}번` }), x.title, x.body)),
      row(btn('고친 문구 저장', () => act('deck', { deck: { ...s.deck, items: f.map((x) => ({ ...x.it, title: x.title.value.trim(), body: x.body.value.trim() })) } }, '저장했어요.'), 'go')));
    edits.lastChild.style.marginTop = '10px';
  };
  const loud = h('select', { onchange: () => act('deck', { deck: { ...s.deck, music: +loud.value } }) }, ...[[1.5, '크게'], [1, '보통'], [.5, '작게'], [0, '끄기']].map(([value, textContent]) => h('option', { value, textContent })));
  const tune = h('label', { className: 'row hint' }, '배경음악', loud);
  const news = h('section', { hidden: true }, h('h2', { textContent: '10대 뉴스' }), row(run, cover, prev, hold, next, off), tune, dinfo, dlist, editor);
  let deckKey = '';
  function drawNews() {
    news.hidden = !s.deck;
    if (!s.deck) return;
    const on = s.scene === 'deck' || !!s.showing, n = s.deck.items.length;
    const clips = s.deck.items.some((it) => it.clip);
    run.hidden = !clips || on || s.showing; hold.hidden = !s.showing; hold.textContent = s.show?.playing ? '멈춤' : '이어서 상영';
    tune.hidden = !clips; loud.value = s.deck.music ?? 1;
    cover.hidden = on; prev.hidden = off.hidden = next.hidden = !on;
    prev.disabled = s.card < (s.showing ? 1 : 0); next.disabled = s.card >= n - 1;
    const after = s.deck.items[on ? s.card + 1 : 0];
    dinfo.textContent = after ? `다음 화면: ${after.no}번 ${after.title}` : '마지막 뉴스예요.';
    const key = JSON.stringify([s.deck, on && s.card]);
    if (key === deckKey) return;
    deckKey = key;
    dlist.replaceChildren(...s.deck.items.map((it, i) => h('li', { className: on && s.card === i ? 'on' : '' }, h('span', { textContent: `${it.no}. ${it.title}` }), btn('띄우기', () => go(i)))));
  }

  /* 채팅 관리 */
  const lock = btn('', () => act('chat', { open: !s.chatOpen }));
  const people = h('ul');
  const who = btn('접속자 보기', async () => {
    const r = await act('people', {}); if (!r) return;
    people.replaceChildren(...r.people.map((p) => {
      const li = h('li', {}, h('span', { textContent: p.n + (p.x ? ' (채팅 차단됨)' : '') }));
      if (p.x) li.append(btn('차단 풀기', async () => { await act('unblock', { k: p.k }, '차단을 풀었어요.'); who.click(); }));
      return li;
    }));
  });
  const wipe = btn('채팅 모두 지우기', () => confirm('지금까지의 채팅을 모두 지울까요? 되돌릴 수 없어요.') && act('clear', {}, '채팅을 모두 지웠어요.'));

  const sec = (title, ...k) => h('section', {}, h('h2', { textContent: title }), ...k);
  const panel = document.getElementById('panel');
  panel.append(
    sec('카운트다운', row(secs, h('span', { textContent: '초' }), start, arm, stop), cinfo),
    sec('영상', items, controls),
    news,
    sec('화면', text, row(textB, waitB, happyB)),
    sec('모두의 화면', row(
      btn('모두 화면 맞추기', () => act('sync', { full: false }, '모든 화면을 지금 장면에 맞췄어요.'), 'go'),
      btn('모두 새로고침', () => confirm('참여자와 운영자 화면을 모두 새로고침할까요? 휴대폰은 새로고침 뒤 화면을 한 번 눌러야 소리가 나와요.') && act('sync', { full: true }))),
      h('p', { className: 'hint', textContent: '화면이 서로 어긋나면 "맞추기"를 먼저 눌러 보세요. 소리가 끊기지 않아요. "새로고침"은 화면을 처음부터 다시 열어요.' })),
    sec('채팅 관리', row(lock, who, wipe), people),
  );
  panel.hidden = false;
  window.addEventListener('video-error', (e) => toast('영상을 틀 수 없어요. 잠시 뒤 다시 눌러 주세요.'));

  return {
    pass,
    say: async (body) => !!(await act('say', { body })),
    actions(li, m) {
      li.append(h('div', { className: 'act' },
        btn('지우기', () => act('remove', { id: m.id }, '메시지를 지웠어요.')),
        ...(m.h ? [] : [btn('차단', () => confirm(`${m.n} 님의 채팅을 막고 보낸 글을 모두 지울까요?`) && act('block', { id: m.id }, '차단했어요.'))])));
    },
    state(next) {
      s = next;
      lock.textContent = s.chatOpen ? '채팅 잠그기' : '채팅 열기';
      waitB.setAttribute('aria-pressed', s.scene === 'wait'); happyB.setAttribute('aria-pressed', s.scene === 'happy'); textB.setAttribute('aria-pressed', s.scene === 'notice');
      controls.hidden = !s.video || !!s.showing;
      if (s.video) { pp.textContent = s.video.playing ? '일시정지' : '이어서 재생'; seekRow.hidden = back.hidden = fwd.hidden = !!s.video.live; }
      drawNews();
      items.replaceChildren(...s.list.map((v) => h('li', { className: s.video?.src === v.src ? 'on' : '' },
        h('span', { textContent: v.title + (v.live ? ' (실시간)' : '') }),
        btn('모두에게 틀기', () => act('play', { video: v }), 'go'),
        ...(v.dur ? [afterB(v)] : []))));
    },
    draw(t) {
      if (!s) return;
      const c = s.count, end = c && c.start + c.seconds * 1000, busy = c && t < end;
      stop.hidden = !busy; start.disabled = arm.disabled = !!busy;
      cinfo.textContent = !busy ? '시작을 누르면 5초 뒤 모든 화면에서 똑같이 세기 시작해요.'
        : t < c.start ? `${new Date(c.start).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false })}에 ${c.seconds}초 카운트다운이 시작돼요.` : '카운트다운 중이에요.';
      if (s.video && !dragging) {
        const { t: p, d } = videoTime();
        bar.max = Math.ceil(d) || 1; bar.value = p; clock.textContent = `${mmss(p)} / ${mmss(d)}`;
      }
    },
  };
}
