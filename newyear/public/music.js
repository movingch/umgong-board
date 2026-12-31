// 10대 뉴스의 배경음악과 앵커 음성. 휴대폰은 화면의 음량 조절을 막으므로 WebAudio로 크기를 바꾼다.
import { audio } from './fx.js';
const BGM = '/media/news-rise.mp3';                        // 두 곡을 잇고 끝에 첫 곡의 앞부분을 한 번 더 붙인 파일
const HEAD = 6, LOOP = 296.804;                            // 끝까지 가면 똑같은 소리가 나는 앞쪽(HEAD)으로 돌아간다
const spot = (t) => t < HEAD + LOOP ? t : HEAD + (t - HEAD) % LOOP;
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
    const raw = await r.arrayBuffer();
    // 긴 음악은 휴대폰 메모리를 아끼려고 32kHz로 풀어 둔다
    const by = url === BGM && window.OfflineAudioContext ? new OfflineAudioContext(2, 1, 32000) : ac;
    got.set(url, await by.decodeAudioData(raw));
  } catch { setTimeout(() => got.delete(url), 5000); }
}
export async function loadSound(deck) {
  const say = async () => { for (const x of [deck, ...deck.items]) if (x.say) await grab(x.say.src); };
  await Promise.all([grab('/media/news-hit.mp3'), grab(BGM), say()]);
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

  const bgm = got.get(BGM), hit = got.get('/media/news-hit.mp3');
  if (!f.level) band = end(ac, band, .4);
  else if (bgm) {
    band ||= begin(ac, bgm, spot(f.t), 0, true);
    const vol = f.rise ? RISE : f.phase === 'clip' ? UNDER : v ? TALK : FULL;
    ramp(ac, band, vol * f.level, vol > band.goal ? .9 : .7);
  }
  const key = f.phase + f.card;
  if (hit && f.level && f.phase !== 'clip' && key !== lastHit && f.into < .8) begin(ac, hit, 0, .45 * f.level);
  lastHit = key;
}

/* 카운트다운 음악: 10초짜리라서 끝나는 순간이 0이 되도록 맞춘다. left 는 0까지 남은 초, 세지 않을 때는 null */
const TEN = '/media/count-ten.mp3', SPAN = 10;
let drum = null;
export function rush(left) {
  const ac = audio();
  if (!ac) return false;
  grab(TEN); hits(ac, left);
  const buf = got.get(TEN);
  if (left === null || left > SPAN + .4) { drum = end(ac, drum, .3); return false; }
  if (!buf || ac.state !== 'running') return false;
  const zero = ac.currentTime + left;                                         // 이 소리 시계로 0이 되는 때
  if (drum && Math.abs(drum.zero - zero) > .15) drum = end(ac, drum, .1);     // 시계가 다시 맞춰졌으면 음악도 맞춘다
  if (!drum) {
    const src = ac.createBufferSource(), gain = ac.createGain(), dip = ac.createGain(), from = Math.max(0, SPAN - left);
    if (from >= buf.duration) return true;
    src.buffer = buf; gain.gain.value = .9;
    // 쿵 하는 순간에는 음악을 잠깐 낮춰 묻히지 않게 한다
    for (let n = 5; n; n--) if (left > n + .05) { dip.gain.setValueAtTime(1, zero - n - .03); dip.gain.linearRampToValueAtTime(.4, zero - n); dip.gain.setTargetAtTime(1, zero - n + .16, .12); }
    src.connect(dip).connect(gain).connect(out(ac)); src.start(Math.max(ac.currentTime, zero - SPAN), from);
    drum = { src, gain, goal: .9, zero };
  }
  return true;
}
// 음악과 효과음이 겹쳐도 소리가 찢어지지 않게 한다
let limit = null;
function out(ac) {
  if (!limit) { limit = ac.createDynamicsCompressor(); limit.threshold.value = -5; limit.ratio.value = 16; limit.knee.value = 4; limit.attack.value = .002; limit.release.value = .12; limit.connect(ac.destination); }
  return limit;
}
/* 5, 4, 3, 2, 1에는 쿵, 0에는 와~ 하는 함성. 소리 시계에 미리 걸어 두어 숫자와 어긋나지 않는다 */
const HIT = '/media/count-hit.mp3', CROWD = '/media/count-cheer.mp3';
let kit = null;
function hits(ac, left) {
  grab(HIT); grab(CROWD);
  const t = ac.currentTime, zero = t + left;
  // 취소하거나 시계가 바뀌면 아직 울리지 않은 것을 거둔다. 0이 지난 뒤의 함성은 그대로 둔다
  if (kit && (left === null ? t < kit.zero - .2 : Math.abs(kit.zero - zero) > .15)) { for (const x of kit.on.values()) if (x.at > t) x.src.stop(); kit = null; }
  if (left === null || left > SPAN || ac.state !== 'running') return;
  kit ||= { zero, on: new Map() };
  for (let n = 5; n >= 0; n--) {
    const buf = got.get(n ? HIT : CROWD), at = kit.zero - n;
    if (!buf || kit.on.has(n) || at < t) continue;
    const src = ac.createBufferSource(), gain = ac.createGain();
    src.buffer = buf; gain.gain.value = n ? 1.05 - n * .04 : .85;
    src.connect(gain).connect(out(ac)); src.start(at);
    kit.on.set(n, { src, at });
  }
}
export const soundState = () => ({ drum: drum && +drum.zero.toFixed(3), band: band?.goal.toFixed(3) ?? 'off', talk: !!talk, files: [...got.values()].filter(Boolean).length });
