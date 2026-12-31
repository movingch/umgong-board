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
const load = (el, src) => {
  if (el.dataset.src === src) return;
  el.dataset.src = src;
  const url = src.endsWith('.bin') ? kept.get(src) : src;
  if (url) el.src = url; else { el.removeAttribute('src'); el.load(); }
};
// 잠가 둔 영상(.bin)은 미리 통째로 받아 열어 둔다. 열쇠는 저장소가 아니라 입장한 화면이 받는 상태(list[].key)에만 있다
const kept = new Map();
export const opened = (src) => !src.endsWith('.bin') || !!kept.get(src);
export async function stash({ src, key }) {
  if (kept.has(src)) return;
  kept.set(src, '');
  try {
    const r = await fetch(src);
    if (!r.ok) throw 0;
    const d = await r.arrayBuffer(), k = await crypto.subtle.importKey('raw', Uint8Array.from(atob(key), (c) => c.charCodeAt(0)), 'AES-GCM', false, ['decrypt']);
    const url = URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, k, d.slice(12))], { type: 'video/mp4' }));
    kept.set(src, url);
    for (const f of files) if (f.dataset.src === src) { f.src = url; f.dispatchEvent(new Event('opened')); }
  } catch { setTimeout(() => kept.delete(src), 4000); }
}
function silence() {
  const n = 800, d = new DataView(new ArrayBuffer(44 + n)), w = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true);
  for (let i = 0; i < n; i++) d.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([d], { type: 'audio/wav' }));
}

export function player(box, soundBtn, now, onFail) {
  // yt는 한 번 만들면 계속 쓴다. 새로 만들면 휴대폰에서 켜 둔 소리가 다시 꺼지기 때문이다.
  let v = null, key = null, yt = null, frame = null, ready = false, media = null, stuck = 0, forced = false, alt = -1, sought = 0, making = false, lead = 0, tight = 0, moved = false, vol = 100, soon;
  const src = () => alt < 0 ? v.src : v.alts[alt].id;
  const shift = () => alt < 0 || !v.alts ? 0 : v.alts[alt].start - v.start;
  const target = () => { const t = Math.max(0, v.pos + shift() + (v.playing ? Math.max(0, now() - v.at) / 1000 : 0)); return v.loop ? t % v.dur : t; };
  const el = () => v && (v.kind === 'file' ? media : ready ? yt : null);
  const st = () => ready ? yt.getPlayerState?.() : -1;
  const get = {
    time: () => media ? media.currentTime : ready ? yt.getCurrentTime?.() || 0 : 0,
    dur: () => media ? media.duration || 0 : ready ? yt.getDuration?.() || 0 : 0,
    playing: () => media ? !media.paused : [1, 3].includes(st()),
    muted: () => media ? media.muted : ready && !!yt.isMuted?.(),
  };
  const seek = (t) => { sought = Date.now(); media ? (media.currentTime = t) : yt.seekTo(t, true); };
  const play = () => media ? media.play().catch(() => {}) : yt.playVideo();
  const pause = () => media ? media.pause() : yt.pauseVideo();
  const mute = (on) => media ? (media.muted = on) : on ? yt.mute() : yt.unMute();

  function rest() {
    media?.pause(); media?.remove(); media = null;
    if (ready) try { yt.pauseVideo(); } catch {}
    if (frame) frame.hidden = true;
    stuck = 0; forced = false; soundBtn.hidden = true;
  }
  function cue() {
    frame.hidden = false; stuck = 0; forced = false; sought = Date.now();
    const at = { videoId: src(), startSeconds: v.live ? 0 : target() };
    v.playing ? yt.loadVideoById(at) : yt.cueVideoById(at);
  }
  function failed(code) {
    if (!v || v.kind !== 'yt') return;
    if (v.alts && alt + 1 < v.alts.length) { alt++; if (ready) cue(); return; }
    if (v.alts) return onFail(v.src);
    window.dispatchEvent(new CustomEvent('video-error', { detail: code }));
  }
  async function build() {
    rest(); alt = -1;
    if (v.kind === 'file') {
      media = files.find((f) => f.dataset.src === v.src) || files[0];
      load(media, v.src);
      media.muted = false; media.volume = vol / 100; media.loop = !!v.loop; media.currentTime = target();
      box.append(media);
      return void sync();
    }
    if (ready) return cue();
    if (making) return;
    making = true;
    const YT = await loadApi().catch(() => null);
    if (!YT) { making = false; if (v?.alts) onFail(v.src); key = null; return; }   // 다음 확인 때 다시 시도
    const spot = document.createElement('div'); box.append(spot);
    yt = new YT.Player(spot, {
      width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, controls: 1, disablekb: 1, fs: 0 },
      events: {
        onReady: () => { ready = true; frame = yt.getIframe(); frame.hidden = true; if (v?.kind === 'yt') cue(); },
        onError: (e) => failed(e.data),
      },
    });
  }
  function sync() {
    if (!v) return;
    if (!key) { key = v.n; build(); return; }
    if (!el() || (media && !media.getAttribute('src'))) return;
    const t = target(), d = get.dur(), over = !v.live && !v.loop && d > 0 && t >= d - .5;
    if (!v.playing || over) {
      if (get.playing() && !over) pause();
      if (!v.playing && !v.live && Math.abs(get.time() - t) > 1) seek(t);
      soundBtn.hidden = true;
      return;
    }
    // 조금 뒤에 시작할 영상은 그 순간에 맞춰 튼다
    if (!v.live && now() < v.at) { clearTimeout(soon); soon = setTimeout(sync, Math.min(v.at - now() + 5, 5000)); return; }
    if (get.playing()) {
      stuck = 0;
      // 느린 인터넷에서 계속 되감기지 않도록 4초에 한 번만 맞춘다. 옮기는 데 걸린 시간(lead)만큼 다음에는 앞질러 간다
      let gap = t - get.time();
      if (v.loop && Math.abs(gap) > v.dur / 2) gap -= Math.sign(gap) * v.dur;   // 끝과 처음을 넘나들 때
      if (!v.live && (media || st() === 1) && Date.now() - sought > 4000) {
        if (Math.abs(gap) > (tight ? .35 : 1.2)) {
          if (moved && Math.abs(gap) < 3) lead = Math.max(0, Math.min(2, lead + gap));
          seek(t + lead); moved = true; if (tight) tight--;
        } else { moved = false; tight = 0; }
      }
    } else {
      play();
      // 휴대폰이 소리 나는 자동 재생을 막으면, 소리를 끄고 틀어 준다
      if (++stuck >= 3 && !forced) { forced = true; mute(true); play(); }
    }
    soundBtn.hidden = !(get.muted() || (forced && !get.playing()));
  }
  for (const f of files) f.addEventListener('opened', () => { if (f === media) { f.currentTime = target(); sought = Date.now(); stuck = 0; sync(); } });
  soundBtn.onclick = () => { mute(false); play(); soundBtn.hidden = true; };
  setInterval(sync, 1000);

  return {
    warm: () => { loadApi().catch(() => {}); const quiet = silence(); for (const f of files) if (!f.dataset.src) { f.src = quiet; f.play().catch(() => {}); } else if (f !== media && f.paused) f.load(); },   // 누른 순간에 다시 받아야 나중에 소리가 난다
    // 쉬고 있는 재생기에 다음 영상을 미리 받는다
    next: (s) => { if (s && !files.some((f) => f.dataset.src === s)) load(files.find((f) => f !== media && f !== files[0]) || files[0], s); },
    time: () => ({ t: get.time(), d: get.dur() }),
    volume(x) {
      x = Math.round(x * 20) * 5;
      if (x === vol || !el()) return;
      vol = x; media ? (media.volume = x / 100) : yt.setVolume?.(x);
    },
    resync() { sought = 0; tight = 3; moved = false; sync(); },
    sound() { if (v && !soundBtn.hidden) soundBtn.click(); },
    set(to) {
      v = to;
      if (!v) { if (key) { key = null; rest(); } return; }
      if (key !== v.n) { key = v.n; build(); } else { sought = 0; sync(); }
    },
  };
}
