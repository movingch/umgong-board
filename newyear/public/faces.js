// 참여자 캐릭터. 화면과 서버에는 "baby-joy"처럼 캐릭터와 표정만 오간다.
const K = '#2a2f55';
const ln = (d, w = 3, c = K, f = 'none') => `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const c = (x, y, r, f, s = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${s ? ` stroke="${K}" stroke-width="${s}"` : ''}/>`;
const e = (x, y, rx, ry, f, s = 0, t = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"${s ? ` stroke="${K}" stroke-width="${s}"` : ''}${t && ` transform="rotate(${t} ${x} ${y})"`}/>`;
const two = (f) => f(-1) + f(1);
const p = (d, f, w = 3) => `<path d="${d}" fill="${f}"${w ? ` stroke="${K}" stroke-width="${w}" stroke-linejoin="round"` : ''}/>`;
const heart = (x, y, s, f) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 4C-5-6-16-2-11 7-8 12-3 15 0 18 3 15 8 12 11 7 16-2 5-6 0 4Z" fill="${f}"/>`;

// 볼이 볼록한 얼굴, 귀, 두 겹 턱, 둥근 어깨는 모두 같고 머리와 옷만 다르다
const HEAD = 'M50 23C67 23 76 33 77 46 87 50 90 66 81 76 73 85 61 88 50 88S27 85 19 76C10 66 13 50 23 46 24 33 33 23 50 23Z';
const FAIR = '#ffdcc2', WARM = '#f8c9a0', TAN = '#e9b083';
const INK = '#33291f', BROWN = '#7a4a2a', GRAY = '#e9ebf2';
const round = 'M22 47Q19 17 50 17T78 47';               // 이마 위를 덮는 머리의 바깥 선
const curls = (dots, f) => dots.map(([x, y, r]) => c(x, y, r, f, 3)).join('');
const specs = two((k) => c(50 + k * 13, 52, 10.500, '#fff', 0).replace('/>', ' opacity=".35"/>') + c(50 + k * 13, 52, 10.500, 'none', 2.6)) + ln('M47.500 51h5', 2.6);
/* 캐릭터: [이름, 살색, 옷색, 머리 뒤쪽, 머리 앞쪽, 얼굴 위에 덧그릴 것, 안경(선글라스를 쓰면 뺀다)] */
const KIND = {
  baby: ['아기', FAIR, '#9ed8f0', '', ln('M50 24q-9-9 0-14 9-1 6 6-3 4-6 0', 3.4) + ln('M43 24q-3-4-7-4M57 24q3-4 7-4', 3), p('M36 86q14 9 28 0l-3 12H39Z', '#fff', 2.6) + heart(50, 88, .4, '#ff7a8a')],
  bowl: ['바가지머리', FAIR, '#ffcf4a', '', p(round + 'L79 50Q74 42 50 42T21 50Z', INK) + ln('M36 25q-6 3-7 9', 2.6, '#7d6a58')],
  pigtail: ['양갈래', FAIR, '#ff9fb5', two((k) => e(50 + k * 39, 40, 10, 15, BROWN, 3, k * -24) + c(50 + k * 30, 32, 4.500, '#ff5b6e', 2.4)), p(round + 'Q74 34 50 24 26 34 22 47Z', BROWN)],
  bun: ['똥머리', WARM, '#b79cf0', c(50, 12, 11, INK, 3) + ln('M45 10q5-5 10 0', 2.4, '#7d6a58'), p(round + 'Q77 32 58 30 30 30 22 47Z', INK) + ln('M41 21h18', 4, '#ff6b3d')],
  bob: ['단발머리', FAIR, '#7fd1b9', p('M50 15C20 15 13 38 13 58q0 14 7 18h60q7-4 7-18C87 38 80 15 50 15Z', '#4a3226'), p(round + 'L77 48Q60 44 56 32 44 44 23 48Z', '#4a3226')],
  perm: ['뽀글머리', WARM, '#ff8a5c', curls([[17, 46, 10], [83, 46, 10], [19, 32, 11], [81, 32, 11]], BROWN), curls([[28, 23, 11], [72, 23, 11], [42, 17, 11], [58, 17, 11], [33, 33, 7], [50, 29, 8], [67, 33, 7]], BROWN)],
  student: ['뿔테안경', FAIR, '#6f8fd6', '', p('M22 46Q18 18 46 18q8-6 12 0 22 3 20 28-6-3-7-11-9 6-20 1-6 6-15 3-8 1-8 7-1 3-8 0Z', INK), '', specs],
  cap: ['야구모자', WARM, '#5fb8e8', '', p('M23 43Q21 15 50 15t27 28Z', '#e5484d') + p('M20 42q30-10 60 0 9 4 11 7-40-7-71-2-3-2 0-5Z', '#c22f38') + c(50, 15, 3, '#fff', 2.4) + `<text x="50" y="36" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">M</text>`],
  beanie: ['털모자', FAIR, '#f2a03d', '', c(50, 10, 8, '#fff', 3) + p('M22 40Q22 14 50 14t28 26Z', '#3aa676') + `<rect x="18" y="35" width="64" height="11" rx="5.500" fill="#fff" stroke="${K}" stroke-width="3"/>` + ln('M30 36v9M40 36v9M50 36v9M60 36v9M70 36v9', 2, '#aab1cc')],
  bald: ['반짝머리', WARM, '#8f7ae0', '', two((k) => p(`M${50 + k * 28} 47q${k * 2}-9 ${k * -3}-13 ${k * 9} 2 ${k * 8} 14Z`, INK, 2.4)) + ln('M36 32q4-5 10-5', 4, '#fff') + ln('M62 13l0 7M58.500 16.500h7', 2.6, '#ffc93d') + ln('M49 23q2-6 6-7', 2.4)],
  beard: ['털보', TAN, '#d9573f', '', p('M22 46Q17 17 50 18T78 46Q74 35 62 32 50 37 38 32 26 35 22 46Z', INK) + p('M17 60Q24 70 34 63 42 58 50 62 58 58 66 63 76 70 83 60 87 76 74 84 64 95 50 95T26 84Q13 76 17 60Z', INK)],
  farmer: ['밀짚모자', TAN, '#6aa84f', '', p('M28 34Q28 10 50 10t22 24Z', '#f5d07a') + p('M29 27h42l1 8H28Z', '#e5484d', 2.4) + e(50, 38, 44, 7.500, '#f5d07a', 3) + ln('M16 39h10M34 42h9M57 42h9M74 39h10', 2, '#c99a3a')],
  chef: ['요리사', WARM, '#fff', '', curls([[31, 17, 12], [69, 17, 12], [50, 12, 13]], '#fff') + `<rect x="25" y="19" width="50" height="19" fill="#fff"/>` + p('M24 25v14q26-7 52 0V25', '#fff') + ln('M40 24v8M50 23v8M60 24v8', 2, '#aab1cc'), ln('M39 90q11 7 22 0', 5, '#e5484d')],
  scholar: ['갓 쓴 선비', WARM, '#dfe9f5', '', p('M33 31 36 6h28l3 25Z', '#2b2b38') + e(50, 33, 46, 8, '#2b2b38', 3) + ln('M35 26q15 5 30 0', 2.6, '#8a8fb0'), two((k) => ln(`M${50 + k * 29} 39Q${50 + k * 36} 70 ${50 + k * 11} 90`, 2.2, '#2b2b38')) + ln('M50 80v9M46.500 80l-1 6M53.500 80l1 6', 2.6, INK)],
  hanbok: ['댕기머리', FAIR, '#ff6f91', ln('M80 50q13 16 3 34', 11, K) + ln('M80 50q13 16 3 34', 6.500, INK) + p('M83 82l-8 14h15Z', '#e5383b', 2.4), p('M22 47Q19 17 50 17T78 47Q74 30 50 23 26 30 22 47Z', INK) + c(50, 21, 3.600, '#ffd94a', 2), p('M32 87l18 11 18-11-4-3-14 7-14-7Z', '#fff', 2.4)],
  choir: ['성가대', FAIR, '#7a2e4d', '', p('M22 47Q17 20 44 18q34-5 34 29-3-10-12-15-18 4-28-4-12 6-16 19Z', '#5b3a24'), p('M30 86l20 13 20-13-6-3-14 6-14-6Z', '#fff', 2.4)],
  grandma: ['할머니', FAIR, '#c9a4e8', c(50, 11, 9, GRAY, 3) + ln('M36 9l28 5', 3.4, '#3aa676'), curls([[24, 38, 8], [76, 38, 8]], GRAY) + p(round + 'Q72 30 50 25 28 30 22 47Z', GRAY) + ln('M50 18v7', 2, '#aab1cc'), '', specs],
  grandpa: ['할아버지', WARM, '#8aa0b8', '', two((k) => curls([[50 + k * 29, 37, 7], [50 + k * 32, 47, 6]], GRAY)) + ln('M40 24q2-7 8-7M54 23q5-5 9-3', 2.6, '#aab1cc'), p('M50 63q-5-4-11 0-6 4-11 1 3 8 12 7 7 0 10-4 3 4 10 4 9 1 12-7-5 3-11-1-6-4-11 0Z', GRAY, 2.4)],
};
const shut = (k) => ln(k < 0 ? 'M31 47l10 5-10 5' : 'M69 47l-10 5 10 5', 3.6);
const ball = (x, y, r, dx, dy, q) => c(x, y, r, '#fff', 2.6) + c(x + dx, y + dy, q, K);
const MOUTH = {
  grin: p('M37 67q13 5 26 0-1 14-13 14T37 67Z', '#a92d3a', 2.4) + `<path d="M40 69.500q10 2.500 20 0v3q-10 2-20 0Z" fill="#fff"/>` + e(50, 78, 6, 2.6, '#ff8f96'),
  huge: p('M34 65q16 5 32 0 1 20-16 20T34 65Z', '#a92d3a', 2.4) + `<path d="M37.500 67.500q12.500 3 25 0v4q-12.500 2.500-25 0Z" fill="#fff"/>` + e(50, 80, 8, 3.6, '#ff8f96'),
  tongue: p('M38 67q12 6 25-1-2 10-12 10t-13-9Z', '#a92d3a', 2.4) + p('M48 73h12v7q0 6-6 6t-6-6Z', '#ff7d8a', 2.4) + ln('M54 74v6', 1.8, '#d9515f'),
  wave: ln('M37 71q4-6 8.500 0t8.500 0 8.500 0', 3.4) + p('M50 72h7v5h-7Z', '#fff', 2),
  oh: e(50, 75, 7, 8.500, '#a92d3a', 2.4) + e(50, 80, 4, 2.4, '#ff8f96'),
  kiss: ln('M48 66q9 0 4 4.500 8 1 0 6.500', 3.4, '#d9364f'),
  smirk: ln('M40 72q12 6 22-4', 3.6) + ln('M61 65q4 1 3 5', 2.6),
  drool: e(50, 74, 6, 4.500, '#a92d3a', 2.4) + p('M55 76q6 8 1 10-6-1-1-10Z', '#8fd3ff', 1.8),
};
const EYE = {
  joy: ['방긋', () => ln('M31 53q6-9 12 0M57 53q6-9 12 0', 3.6), 'grin'],
  laugh: ['빵 터짐', () => two(shut) + two((k) => p(`M${50 + k * 24} 55q${k * 8} 8 0 10-${k > 0 ? 7 : -7}-3 0-10Z`, '#8fd3ff', 1.8)), 'huge'],
  wink: ['메롱', () => ball(37, 51, 7, 1, 1, 3.6) + shut(1), 'tongue'],
  silly: ['사팔눈', () => ball(39, 51, 8, 4, 1.500, 3) + ball(61, 51, 8, -4, 1.500, 3), 'wave'],
  wow: ['깜짝', () => ball(36, 50, 9, 0, 0, 2.6) + ball(64, 51, 7, 0, 0, 2.2), 'oh'],
  love: ['하트', () => heart(37, 44, .74, '#f0305a') + heart(63, 44, .74, '#f0305a'), 'kiss'],
  cool: ['선글라스', () => `<path d="M24 45h52l-2 9q-2 8-11 8t-10-8l-1-3h-4l-1 3q-1 8-10 8t-11-8Z" fill="${K}"/>` + ln('M32 49l4 6M59 49l4 6', 2.6, '#8fa3ff'), 'smirk'],
  sleep: ['꾸벅', () => ln('M31 51q6 6 12 0M57 51q6 6 12 0', 3.6) + `<text x="80" y="30" font-size="19" font-weight="800" fill="${K}">z</text>`, 'drool'],
};
export const KINDS = Object.keys(KIND), EYES = Object.keys(EYE);
export const kindName = (k) => KIND[k][0], eyeName = (k) => EYE[k][0];
const spread = (key) => { let n = 0; for (const x of String(key)) n = (n * 31 + x.charCodeAt(0)) >>> 0; return n; };
// 모르는 캐릭터(예전 동물 캐릭터 등)는 늘 같은 사람 캐릭터로 바꿔 보여 준다
export const parts = (code) => { const [k, y] = String(code || '').split('-'); return [KIND[k] ? k : KINDS[spread(k) % KINDS.length], EYE[y] ? y : 'joy']; };
export function face(code) {
  const [k, y] = parts(code), [, skin, wear, back, front, over = '', glasses = ''] = KIND[k];
  const el = document.createElement('i');
  el.className = 'fc'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="0 0 100 100">${back}<path d="M17 101q1-17 33-17t33 17Z" fill="${wear}" stroke="${K}" stroke-width="3"/>`
    + two((x) => e(50 + x * 32, 53, 6, 7, skin, 3)) + p(HEAD, skin)
    + two((x) => c(50 + x * 26, 66, 8, '#ff8a7a').replace('/>', ' opacity=".5"/>')) + front
    + `<g class="eye">${EYE[y][1]()}</g>${y === 'cool' ? '' : glasses}${e(50, 61, 4.500, 3.200, '#f0957a')}`
    + `${over}<g class="mouth">${MOUTH[EYE[y][2]]}</g>`
    + `<path class="hat" d="M36 27 50-1l14 28q-14 6-28 0Z" fill="#ff6b3d" stroke="${K}" stroke-width="3" stroke-linejoin="round"/></svg>`;
  return el;
}
const TINT = ['#ffd9c9', '#ffe9b0', '#d5efc4', '#c6ecec', '#cfdcff', '#e2d4fb', '#ffd3e2', '#dfe4f2'];
export const tint = (code) => { const [k, y] = parts(code); return TINT[(KINDS.indexOf(k) * 3 + EYES.indexOf(y)) % TINT.length]; };
// 아직 캐릭터를 고르지 않은 사람에게도 늘 같은 얼굴을 준다
export const guess = (key) => { const n = spread(key); return `${KINDS[n % KINDS.length]}-${EYES[(n >>> 8) % 5]}`; };
