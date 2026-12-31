// 10대 뉴스 배경음악. 휴대폰은 화면의 음량 조절을 막으므로 WebAudio로 크기를 바꾼다.
import { audio } from './fx.js';
const HEAD = .5, LOOP = 76.8;                 // 파일 앞뒤에 여유를 두어 이음매에서 끊기지 않는다
const FULL = .55, UNDER = .07;                // 카드가 나올 때와, 방송 음성 밑에 깔릴 때
let files, bgm = null, hit = null, src = null, gain = null, goal = -1, lastHit = null, woke = 0;

const grab = async (ac, url) => ac.decodeAudioData(await (await fetch(url)).arrayBuffer());
export function loadMusic() {
  const ac = audio();
  if (!ac || files) return;
  files = Promise.all([grab(ac, '/media/news-bgm.mp3'), grab(ac, '/media/news-hit.mp3')]).then(([a, b]) => { bgm = a; hit = b; }).catch(() => { files = null; });
}
function ramp(ac, v, sec) {
  if (v === goal) return;
  goal = v;
  const g = gain.gain, t = ac.currentTime;
  g.cancelScheduledValues(t); g.setTargetAtTime(v, t, sec / 3);
}
function stop(ac, sec) {
  if (!src) return;
  ramp(ac, 0, sec); src.stop(ac.currentTime + sec + .2);
  src = gain = null; goal = -1;
}
/* f: { t: 상영 시작 뒤 흐른 초, phase, card, into: 이 단계에 들어온 초, level } 또는 null(끔) */
export function music(f) {
  const ac = audio();
  if (!ac) return;
  if (!f || !f.level) return stop(ac, f ? .4 : 1.5);
  loadMusic();
  if (ac.state !== 'running') { if (Date.now() - woke > 2000) { woke = Date.now(); ac.resume().catch(() => {}); } return; }
  if (!bgm) return;
  if (!src) {
    gain = ac.createGain(); gain.gain.value = 0; gain.connect(ac.destination);
    src = ac.createBufferSource(); src.buffer = bgm; src.loop = true; src.loopStart = HEAD; src.loopEnd = HEAD + LOOP;
    src.connect(gain); src.start(0, HEAD + f.t % LOOP);
  }
  const clip = f.phase === 'clip';
  ramp(ac, (clip ? UNDER : FULL) * f.level, clip ? 1.4 : .7);
  const key = f.phase + f.card;
  if (!clip && key !== lastHit && f.into < .8) {
    const s = ac.createBufferSource(), g = ac.createGain();
    g.gain.value = .6 * f.level; s.buffer = hit; s.connect(g).connect(ac.destination); s.start();
  }
  lastHit = key;
}
export const musicState = () => ({ on: !!src, goal, ready: !!bgm });
