// 10대 뉴스의 배경음악과 앵커 음성. 휴대폰은 화면의 음량 조절을 막으므로 WebAudio로 크기를 바꾼다.
import { audio } from './fx.js';
const HEAD = .5, LOOP = 76.8;                              // 파일 앞뒤에 여유를 두어 이음매에서 끊기지 않는다
const FULL = .55, TALK = .17, UNDER = .07, RISE = .35;     // 혼자 나올 때, 앵커가 말할 때, 방송 음성 밑, 클립이 끝날 때
const got = new Map();                                     // 주소 → 소리 (받는 중이면 null)
let band = null, talk = null, lastHit = null, woke = 0;

async function grab(url) {
  const ac = audio();
  if (!ac || got.has(url)) return;
  got.set(url, null);
  try {
    const r = await fetch(url);
    if (!r.ok) throw 0;
    got.set(url, await ac.decodeAudioData(await r.arrayBuffer()));
  } catch { setTimeout(() => got.delete(url), 5000); }
}
export async function loadSound(deck) {
  await Promise.all(['/media/news-hit.mp3', '/media/news-bgm.mp3'].map(grab));
  for (const x of [deck, ...deck.items]) if (x.say) await grab(x.say.src);
}
// 음성 파일의 크기를 재서 듣기 좋은 세기로 맞춘다
const levels = new WeakMap();
function level(buf) {
  if (levels.has(buf)) return levels.get(buf);
  const d = buf.getChannelData(0); let sum = 0, n = 0, peak = .01;
  for (let i = 0; i < d.length; i += 4) { const a = Math.abs(d[i]); if (a > .02) { sum += a * a; n++; } if (a > peak) peak = a; }
  const v = n ? Math.min(.16 / Math.sqrt(sum / n), .97 / peak, 3) : 1;
  levels.set(buf, v); return v;
}
function begin(ac, buffer, from, vol, loop) {
  const src = ac.createBufferSource(), gain = ac.createGain();
  src.buffer = buffer; gain.gain.value = vol;
  if (loop) { src.loop = true; src.loopStart = HEAD; src.loopEnd = HEAD + LOOP; }
  src.connect(gain).connect(ac.destination); src.start(0, from);
  return { src, gain, goal: vol };
}
function ramp(ac, x, v, sec) {
  if (x.goal === v) return;
  x.goal = v;
  const g = x.gain.gain, t = ac.currentTime;
  g.cancelScheduledValues(t); g.setTargetAtTime(v, t, sec / 3);
}
function end(ac, x, sec) { if (x) { ramp(ac, x, 0, sec); x.src.stop(ac.currentTime + sec + .2); } return null; }

/* f: { t: 상영 시작 뒤 흐른 초, phase, card, into, rise, voice: { src, t }, playing, level: 음악 크기 } 또는 null(끔) */
export function sound(f) {
  const ac = audio();
  if (!ac) return;
  if (!f || !f.playing) { band = end(ac, band, f ? .4 : 1.5); talk = end(ac, talk, .15); return; }
  if (ac.state !== 'running') { if (Date.now() - woke > 2000) { woke = Date.now(); ac.resume().catch(() => {}); } return; }

  const v = f.voice, line = v && got.get(v.src);
  if (talk && talk.src_ !== v?.src) talk = v ? end(ac, talk, .15) : null;       // 다 읽은 음성은 저절로 끝난다
  // 다른 화면과 어긋난 음성은 다시 맞춘다
  if (talk && Math.abs(ac.currentTime - talk.at - v.t) > .5) talk = end(ac, talk, .1);
  if (line && !talk && v.t < line.duration - .1) talk = Object.assign(begin(ac, line, v.t, level(line)), { src_: v.src, at: ac.currentTime - v.t });

  const bgm = got.get('/media/news-bgm.mp3'), hit = got.get('/media/news-hit.mp3');
  if (!f.level) band = end(ac, band, .4);
  else if (bgm) {
    band ||= begin(ac, bgm, HEAD + f.t % LOOP, 0, true);
    const vol = f.rise ? RISE : f.phase === 'clip' ? UNDER : v ? TALK : FULL;
    ramp(ac, band, vol * f.level, vol > band.goal ? .9 : .7);
  }
  const key = f.phase + f.card;
  if (hit && f.level && f.phase !== 'clip' && key !== lastHit && f.into < .8) begin(ac, hit, 0, .45 * f.level);
  lastHit = key;
}
export const soundState = () => ({ band: band?.goal.toFixed(3) ?? 'off', talk: !!talk, files: [...got.values()].filter(Boolean).length });
