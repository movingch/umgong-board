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
function parse(url) {
  url = url.trim();
  const m = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:.*[?&]v=|shorts\/|live\/|embed\/))([\w-]{11})/);
  if (m) return { kind: 'yt', src: m[1] };
  if (/^https:\/\/\S+\.(mp4|webm|m4v|mov)(\?\S*)?$/i.test(url)) return { kind: 'file', src: url };
  return null;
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
  const url = h('input', { placeholder: '유튜브 주소 붙여넣기' }); url.setAttribute('aria-label', '영상 주소');
  const live = h('input', { type: 'checkbox', id: 'live' });
  const add = btn('목록에 추가', async () => {
    const v = parse(url.value);
    if (!v) return toast('유튜브 주소나 mp4 주소를 넣어 주세요.');
    add.disabled = true;
    let title = v.src.split('/').pop();
    if (v.kind === 'yt') {
      const r = await act('lookup', { id: v.src });
      if (r?.title) title = r.title;
      if (r && [401, 403].includes(r.status)) toast('이 영상은 유튜브가 외부 재생을 막아 둔 영상일 수 있어요. 미리 틀어 확인하세요.');
      if (r && [400, 404].includes(r.status)) toast('찾을 수 없는 영상이에요. 비공개라면 ‘일부 공개’로 바꿔 주세요.');
    }
    if (await act('list', { list: [...s.list, { ...v, title: title.slice(0, 100), live: live.checked }] })) { url.value = ''; live.checked = false; }
    add.disabled = false;
  }, 'go');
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
  const news = h('section', { hidden: true }, h('h2', { textContent: '10대 뉴스' }), row(run, cover, prev, hold, next, off), dinfo, dlist, editor);
  let deckKey = '';
  function drawNews() {
    news.hidden = !s.deck;
    if (!s.deck) return;
    const on = s.scene === 'deck' || !!s.showing, n = s.deck.items.length;
    const clips = s.deck.items.some((it) => it.clip);
    run.hidden = !clips || on || s.showing; hold.hidden = !s.showing; hold.textContent = s.show?.playing ? '멈춤' : '이어서 상영';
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
    sec('영상', row(url, add), h('label', { className: 'row hint' }, live, '유튜브 실시간 방송이에요'), controls, items),
    news,
    sec('화면', text, row(textB, waitB, happyB)),
    sec('채팅 관리', row(lock, who, wipe), people),
  );
  panel.hidden = false;
  window.addEventListener('video-error', (e) => toast([101, 150, 153].includes(e.detail) ? '유튜브가 외부 재생을 막은 영상이에요. 다른 영상을 골라 주세요.' : '영상을 틀 수 없어요. 주소를 확인해 주세요.'));

  return {
    say: async (body) => !!(await act('say', { body })),
    actions(li, m) {
      li.append(h('div', { className: 'act' },
        btn('지우기', () => act('remove', { id: m.id }, '메시지를 지웠어요.')),
        btn('차단', () => confirm(`${m.n} 님의 채팅을 막고 보낸 글을 모두 지울까요?`) && act('block', { id: m.id }, '차단했어요.'))));
    },
    state(next) {
      s = next;
      lock.textContent = s.chatOpen ? '채팅 잠그기' : '채팅 열기';
      waitB.setAttribute('aria-pressed', s.scene === 'wait'); happyB.setAttribute('aria-pressed', s.scene === 'happy'); textB.setAttribute('aria-pressed', s.scene === 'notice');
      controls.hidden = !s.video || !!s.showing;
      if (s.video) { pp.textContent = s.video.playing ? '일시정지' : '이어서 재생'; seekRow.hidden = back.hidden = fwd.hidden = !!s.video.live; }
      drawNews();
      items.replaceChildren(...s.list.map((v, i) => h('li', { className: s.video?.src === v.src ? 'on' : '' },
        h('span', { textContent: v.title + (v.live ? ' (실시간)' : '') }),
        btn('모두에게 틀기', () => act('play', { video: v }), 'go'),
        ...(v.dur ? [afterB(v)] : []),
        btn('빼기', () => act('list', { list: s.list.filter((_, j) => j !== i) })))));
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
