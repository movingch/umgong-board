// 참여자 캐릭터. 화면과 서버에는 "sheep-joy"처럼 캐릭터와 표정만 오간다.
const K = '#2a2f55';
const ln = (d, w = 3, c = K, f = 'none') => `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const c = (x, y, r, f, s = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${s ? ` stroke="${K}" stroke-width="${s}"` : ''}/>`;
const e = (x, y, rx, ry, f, s = 0, t = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"${s ? ` stroke="${K}" stroke-width="${s}"` : ''}${t && ` transform="rotate(${t} ${x} ${y})"`}/>`;
const two = (f) => f(-1) + f(1);
const heart = (x, y, s, f) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 4C-5-6-16-2-11 7-8 12-3 15 0 18 3 15 8 12 11 7 16-2 5-6 0 4Z" fill="${f}"/>`;
const head = (f, rx = 32, ry = 28) => e(50, 56, rx, ry, f, 3);
const nose = (f = K) => e(50, 60, 4, 3, f);
const ears = (y, r, out, inn, dx = 24) => two((k) => c(50 + k * dx, y, r, out, 3) + c(50 + k * dx, y, r * .5, inn));
const peaks = (out, inn) => two((k) => `<path d="M${50 + k * 30} 48 ${50 + k * 29} 17 ${50 + k * 8} 32Z" fill="${out}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M${50 + k * 25} 38 ${50 + k * 25} 25 ${50 + k * 15} 32Z" fill="${inn}"/>`);

const KIND = {
  sheep: ['양', () => [[50, 26, 13], [33, 31, 12], [67, 31, 12], [23, 46, 12], [77, 46, 12], [24, 64, 12], [76, 64, 12], [36, 78, 12], [64, 78, 12], [50, 82, 12]].map(([x, y, r]) => c(x, y, r, '#fff', 3)).join('') + c(50, 54, 27, '#fff') + e(50, 57, 23, 20, '#ffe3d1', 3) + c(43, 36, 7, '#fff') + c(57, 36, 7, '#fff') + c(50, 34, 8, '#fff')],
  tiger: ['호랑이', () => ears(31, 10, '#ff9a3d', '#ffe0bd') + head('#ff9a3d') + e(50, 68, 17, 12, '#fff') + ln('M50 30v10M42 31l2 7M58 31l-2 7M20 52h8M20 61h8M80 52h-8M80 61h-8', 3.4) + nose()],
  bear: ['곰', () => ears(33, 11, '#a8703f', '#e2b184') + head('#a8703f') + e(50, 66, 14, 11, '#f0d2b0') + nose()],
  panda: ['판다', () => ears(31, 11, K, K) + head('#fff') + e(37, 53, 9, 11, K, 0, 20) + e(63, 53, 9, 11, K, 0, -20) + c(38, 52, 6.4, '#fff') + c(62, 52, 6.4, '#fff') + nose()],
  cat: ['고양이', () => peaks('#ffc35c', '#ff9d8c') + head('#ffc35c') + ln('M50 31v8M43 32l1 6M57 32l-1 6', 3, '#c97a1b') + ln('M14 58l12 2M15 68l11-2M86 58l-12 2M85 68l-11-2', 2) + nose('#e4576e')],
  dog: ['강아지', () => head('#fbe8cf') + two((k) => e(50 + k * 30, 52, 9, 19, '#8a5a35', 3, k * -14)) + e(38, 50, 9, 10, '#d9a873') + nose()],
  rabbit: ['토끼', () => e(36, 22, 8, 21, '#fff', 3, -8) + e(64, 22, 8, 21, '#fff', 3, 8) + e(36, 23, 3.6, 14, '#ffb3c0', 0, -8) + e(64, 23, 3.6, 14, '#ffb3c0', 0, 8) + head('#fff') + nose('#e4576e')],
  fox: ['여우', () => peaks('#ff7a3c', K) + head('#ff7a3c') + '<path d="M20 60q14 0 30 6 16-6 30-6-3 24-30 24T20 60Z" fill="#fff"/>' + e(50, 56, 32, 28, 'none', 3) + nose()],
  chick: ['병아리', () => ln('M50 28q-6-10-2-15M50 28q3-9 9-10', 4, '#f0a500') + head('#ffd94a', 31, 29) + two((k) => e(50 + k * 32, 66, 5, 10, '#ffc107', 3, k * -20)) + '<path d="M43 59h14l-7 8Z" fill="#ff8a1f" stroke="#2a2f55" stroke-width="2.400" stroke-linejoin="round"/>', 'none'],
  penguin: ['펭귄', () => head('#33407a', 31, 31) + '<path d="M50 44q-8-10-17-4-9 8-5 24 6 18 22 18t22-18q4-16-5-24-9-6-17 4Z" fill="#fff"/><path d="M43 59h14l-7 7Z" fill="#ff9f1c" stroke="#2a2f55" stroke-width="2.400" stroke-linejoin="round"/>', 'none'],
  frog: ['개구리', () => two((k) => c(50 + k * 17, 32, 12, '#6cc24a', 3)) + head('#6cc24a', 34, 26) + ln('M47 58v1M53 58v1', 2.4)],
  hippo: ['하마', () => ears(33, 7, '#a99bd6', '#e8c9e8', 20) + e(50, 50, 27, 23, '#a99bd6', 3) + e(50, 69, 31, 17, '#c3b7e8', 3) + e(38, 62, 3, 2.4, K) + e(62, 62, 3, 2.4, K)],
  snowman: ['눈사람', () => head('#fff', 30, 29) + `<rect x="33" y="8" width="34" height="20" rx="3" fill="${K}"/><rect x="24" y="26" width="52" height="6" rx="3" fill="${K}"/><rect x="33" y="20" width="34" height="5" fill="#ff6b3d"/>` + '<path d="M48 57l22 5-22 4Z" fill="#ff8a1f" stroke="#2a2f55" stroke-width="2.200" stroke-linejoin="round"/>' + ln('M26 82q24 10 48 0', 8, '#e5383b')],
  robot: ['로봇', () => ln('M50 28V15', 3) + c(50, 13, 5, '#ff6b3d', 3) + two((k) => `<rect x="${50 + k * 34 - 5}" y="48" width="10" height="16" rx="3" fill="#8fa3c8" stroke="${K}" stroke-width="3"/>`) + `<rect x="19" y="28" width="62" height="55" rx="13" fill="#b9c8e6" stroke="${K}" stroke-width="3"/><rect x="27" y="38" width="46" height="37" rx="9" fill="#eaf6ff"/>`],
  alien: ['외계인', () => ln('M38 32 30 16M62 32 70 16', 3) + c(29, 14, 5, '#ffd94a', 3) + c(71, 14, 5, '#ffd94a', 3) + '<path d="M50 88C30 84 17 64 20 48q4-19 30-19t30 19C83 64 70 84 50 88Z" fill="#7fe0a7" stroke="#2a2f55" stroke-width="3"/>'],
  dumpling: ['만두', () => '<path d="M14 70Q18 34 50 32q32 2 36 38 0 13-36 13T14 70Z" fill="#fff4dc" stroke="#2a2f55" stroke-width="3" stroke-linejoin="round"/>' + ln('M22 50q8 1 9-9 7 5 11-6 5 7 8-3 3 10 8 3 4 11 11 6 1 10 9 9', 3) + ln('M42 24q-4-5 0-10M56 23q4-5 0-11', 2.6, '#aab1cc')],
  tangerine: ['귤', () => head('#ff9f2e', 34, 28) + '<path d="M50 30q4-13 19-12-3 13-19 12Z" fill="#3aa655" stroke="#2a2f55" stroke-width="2.600" stroke-linejoin="round"/>' + ln('M50 32v-7', 3) + c(28, 50, 1.4, '#e07b00') + c(72, 52, 1.4, '#e07b00') + c(33, 75, 1.4, '#e07b00') + c(68, 74, 1.4, '#e07b00')],
  soup: ['떡국', () => e(50, 40, 34, 11, '#fff8e6', 3) + e(36, 38, 9, 4.500, '#fff', 2) + e(54, 42, 9, 4.500, '#fff', 2) + e(63, 36, 8, 4, '#ffd94a', 2) + ln('M44 34l8 2', 3, '#3aa655') + '<path d="M16 42q2 42 34 42t34-42q-10 9-34 9T16 42Z" fill="#6f8fd6" stroke="#2a2f55" stroke-width="3" stroke-linejoin="round"/>' + ln('M38 22q-4-5 0-10M58 21q4-5 0-10', 2.6, '#aab1cc'), 'low'],
};
const EYE = {
  joy: ['웃음', () => ln('M32 53q5.500-8 11 0M57 53q5.500-8 11 0', 3.4)],
  dot: ['또렷', () => c(38, 51, 4, K) + c(62, 51, 4, K) + c(39.4, 49.6, 1.3, '#fff') + c(63.4, 49.6, 1.3, '#fff')],
  wink: ['윙크', () => c(38, 51, 4, K) + c(39.4, 49.6, 1.3, '#fff') + ln('M57 52q5.500-7 11 0', 3.4)],
  love: ['하트', () => heart(38, 44, .62, '#f0305a') + heart(62, 44, .62, '#f0305a')],
  cool: ['선글라스', () => `<path d="M27 45h46l-2 9q-2 6-9 6t-8-7l-1-3h-6l-1 3q-1 7-8 7t-9-6Z" fill="${K}"/>` + ln('M34 49l4 5M59 49l4 5', 2.4, '#8fa3ff')],
  sleep: ['졸림', () => ln('M32 51q5.500 5 11 0M57 51q5.500 5 11 0', 3.4) + '<text x="74" y="30" font-size="17" font-weight="800" fill="#2a2f55">z</text>'],
};
export const KINDS = Object.keys(KIND), EYES = Object.keys(EYE);
export const kindName = (k) => KIND[k][0], eyeName = (k) => EYE[k][0];
export const parts = (code) => { const [k, y] = String(code || '').split('-'); return [KIND[k] ? k : 'sheep', EYE[y] ? y : 'joy']; };
export function face(code) {
  const [k, y] = parts(code), [, draw, how] = KIND[k];
  const mouth = how === 'none' ? '' : `<path class="mouth" d="M43 67h14q-1 9-7 9t-7-9Z" fill="#b3363a" stroke="${K}" stroke-width="2.200" stroke-linejoin="round"/>`;
  const el = document.createElement('i');
  el.className = 'fc'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="0 0 100 100">${draw()}<g${how === 'low' ? ' transform="translate(0 10)"' : ''}><g class="eye">${EYE[y][1]()}</g>${mouth}<circle cx="29" cy="63" r="4.500" fill="#ff8a7a" opacity=".55"/><circle cx="71" cy="63" r="4.500" fill="#ff8a7a" opacity=".55"/></g><path class="hat" d="M36 31 50 2l14 29q-14 6-28 0Z" fill="#ff6b3d" stroke="${K}" stroke-width="3" stroke-linejoin="round"/></svg>`;
  return el;
}
const TINT = ['#ffd9c9', '#ffe9b0', '#d5efc4', '#c6ecec', '#cfdcff', '#e2d4fb', '#ffd3e2', '#dfe4f2'];
export const tint = (code) => { const [k, y] = parts(code); return TINT[(KINDS.indexOf(k) * 3 + EYES.indexOf(y)) % TINT.length]; };
// 아직 캐릭터를 고르지 않은 사람에게도 늘 같은 얼굴을 준다
export const guess = (key) => { let n = 0; for (const c of String(key)) n = (n * 31 + c.charCodeAt(0)) >>> 0; return `${KINDS[n % KINDS.length]}-${EYES[(n >>> 8) % 3]}`; };
