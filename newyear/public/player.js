// 운영자가 튼 영상을 모두 같은 위치로 맞춰 재생한다.
let api;
function loadApi() {
  return api ||= new Promise((ok, no) => {
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { api = null; no(new Error('youtube')); };
    document.head.append(s);
  });
}

// 입장할 때 한 번 눌린 재생기를 계속 써야 휴대폰에서 소리가 나온다. 하나는 다음 영상을 미리 받아 둔다.
const files = [0, 1].map(() => Object.assign(document.createElement('video'), { playsInline: true, preload: 'auto' }));
const load = (el, src) => { if (el.dataset.src !== src) { el.dataset.src = src; el.src = src; } };
function silence() {
  const n = 800, d = new DataView(new ArrayBuffer(44 + n)), w = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true);
  for (let i = 0; i < n; i++) d.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([d], { type: 'audio/wav' }));
}

export function player(box, soundBtn, now) {
  let v = null, key = null, yt = null, ready = false, media = null, stuck = 0, forced = false, gen = 0;
  const target = () => Math.max(0, v.pos + (v.playing ? (now() - v.at) / 1000 : 0));
  const el = () => media || (ready ? yt : null);
  const get = {
    time: () => media ? media.currentTime : ready ? yt.getCurrentTime?.() || 0 : 0,
    dur: () => media ? media.duration || 0 : ready ? yt.getDuration?.() || 0 : 0,
    playing: () => media ? !media.paused : ready && [1, 3].includes(yt.getPlayerState?.()),
    muted: () => media ? media.muted : ready && !!yt.isMuted?.(),
  };
  const seek = (t) => media ? (media.currentTime = t) : yt.seekTo(t, true);
  const play = () => media ? media.play().catch(() => {}) : yt.playVideo();
  const pause = () => media ? media.pause() : yt.pauseVideo();
  const mute = (on) => media ? (media.muted = on) : on ? yt.mute() : yt.unMute();

  function drop() {
    gen++; ready = false; forced = false; stuck = 0;
    try { yt?.destroy(); } catch {}
    media?.pause();
    yt = media = null; box.replaceChildren(); soundBtn.hidden = true;
  }
  async function build() {
    drop();
    const my = gen, cur = v;
    if (cur.kind === 'file') {
      media = files[1].dataset.src === cur.src ? files[1] : files[0];
      load(media, cur.src);
      media.muted = false; media.currentTime = target();
      box.append(media);
      return void sync();
    }
    const YT = await loadApi().catch(() => null);
    if (my !== gen) return;
    if (!YT) { key = null; return; }           // 다음 확인 때 다시 시도
    const spot = document.createElement('div'); box.append(spot);
    yt = new YT.Player(spot, {
      videoId: cur.src, width: '100%', height: '100%',
      playerVars: { autoplay: cur.playing ? 1 : 0, playsinline: 1, rel: 0, controls: 1, disablekb: 1, fs: 0, start: cur.live ? 0 : Math.floor(target()) },
      events: {
        onReady: () => { if (my === gen) { ready = true; sync(); } },
        onError: (e) => { if (my === gen) window.dispatchEvent(new CustomEvent('video-error', { detail: e.data })); },
      },
    });
  }
  function sync() {
    if (!v) return;
    if (!key) { key = v.n; build(); return; }
    if (!el()) return;
    const t = target(), d = get.dur(), over = !v.live && d > 0 && t >= d - .5;
    if (!v.playing || over) {
      if (get.playing() && !over) pause();
      if (!v.playing && !v.live && Math.abs(get.time() - t) > 1) seek(t);
      soundBtn.hidden = true;
      return;
    }
    if (!v.live && now() < v.at) return;
    if (get.playing()) {
      stuck = 0;
      if (!v.live && Math.abs(get.time() - t) > 2.5) seek(t);
    } else {
      play();
      // 휴대폰이 소리 나는 자동 재생을 막으면, 소리를 끄고 틀어 준다
      if (++stuck >= 3 && !forced) { forced = true; mute(true); play(); }
    }
    soundBtn.hidden = !(forced && (get.muted() || !get.playing()));
  }
  soundBtn.onclick = () => { mute(false); play(); soundBtn.hidden = true; };
  setInterval(sync, 1000);

  return {
    warm: () => { loadApi().catch(() => {}); const quiet = silence(); for (const f of files) if (!f.dataset.src) { f.src = quiet; f.play().catch(() => {}); } },
    next: (src) => { if (src && media !== files[1]) load(files[1], src); },
    time: () => ({ t: get.time(), d: get.dur() }),
    set(next) {
      v = next;
      if (!v) { if (key) { key = null; drop(); } return; }
      if (key !== v.n) { key = v.n; build(); } else sync();
    },
  };
}
