// 2027 정미년 양띠 해: 양과 새해 해님 이모티콘. 채팅에는 ":양-복:" 같은 코드로 저장된다.
const INK = '#2a2f55', SUN = '#ff6b3d';
const line = (d, w = 3, c = INK, f = 'none') => `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const heart = (x, y, s, c = '#f0476a') => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 4C-5-6-16-2-11 7-8 12-3 15 0 18 3 15 8 12 11 7 16-2 5-6 0 4Z" fill="${c}"/>`;
const star = (x, y, s, c = '#ffc63d') => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-10 3-3 10 0 3 3 0 10-3 3-10 0-3-3Z" fill="${c}"/>`;

const EYES = {
  dot: `<circle cx="51" cy="50" r="3.2" fill="${INK}"/><circle cx="69" cy="50" r="3.2" fill="${INK}"/>`,
  joy: line('M46.500 51q4.500-6 9 0M64.500 51q4.500-6 9 0'),
  shut: line('M46.500 49q4.500 5 9 0M64.500 49q4.500 5 9 0'),
  wink: `<circle cx="51" cy="50" r="3.200" fill="${INK}"/>` + line('M64.500 51q4.500-6 9 0'),
  love: heart(51, 44, .5) + heart(69, 44, .5),
  star: star(51, 50, .65) + star(69, 50, .65),
  sleep: line('M46 51h9M65 51h9'),
};
const MOUTH = {
  smile: line('M55 58q5 5 10 0', 2.6),
  open: `<path d="M54 57h12q-1 9-6 9t-6-9Z" fill="#a8322f"/>`,
  small: line('M58 59q2 2 4 0', 2.6),
};
const CHEEK = '<circle cx="43.500" cy="57" r="4" fill="#ff9d8c" opacity=".7"/><circle cx="76.500" cy="57" r="4" fill="#ff9d8c" opacity=".7"/>';
const arm = (d) => line(d, 11, INK) + line(d, 6.5, '#ffe3d1');
const ARMS = {
  none: '', up: arm('M37 72 22 54') + arm('M83 72 98 54'), one: arm('M83 72 97 52'), hold: arm('M38 78 50 84') + arm('M82 78 70 84'),
  pray: arm('M42 80 57 74') + arm('M78 80 63 74'), clap: arm('M40 80 54 72') + arm('M80 80 66 72'),
};
function sheep(eyes, mouth, arms, front = '', back = '', tilt = 0) {
  const wool = [[60, 26, 14], [44, 31, 13], [76, 31, 13], [35, 44, 12], [85, 44, 12], [36, 60, 12], [84, 60, 12], [41, 76, 13], [79, 76, 13], [60, 82, 15]];
  const c = (g, f) => wool.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + g}" fill="${f}"/>`).join('');
  return `${back}<g transform="rotate(${tilt} 60 60)">${c(2.6, INK)}${c(0, '#fff')}<circle cx="60" cy="56" r="30" fill="#fff"/>
  <path d="M39 46Q25 42 24 52q8 8 17 2ZM81 46q14-4 15 6-8 8-17 2Z" fill="#ffd2bd" stroke="${INK}" stroke-width="2.600"/>
  <ellipse cx="60" cy="53" rx="22" ry="18.500" fill="#ffe3d1" stroke="${INK}" stroke-width="2.600"/>
  <circle cx="54" cy="33" r="8" fill="#fff"/><circle cx="66" cy="33" r="8" fill="#fff"/>${CHEEK}${EYES[eyes]}${MOUTH[mouth]}${ARMS[arms]}</g>${front}`;
}
function sun(eyes, mouth, front = '') {
  const rays = Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30} 60 53)" d="M56 12 60 3 64 12Z" fill="#ffb03d" stroke="#ffb03d" stroke-width="3" stroke-linejoin="round"/>`).join('');
  return `${rays}<circle cx="60" cy="53" r="33" fill="${SUN}"/><g fill="#ffd0a8" opacity=".8"><circle cx="41" cy="58" r="4.500"/><circle cx="79" cy="58" r="4.500"/></g>${EYES[eyes]}${MOUTH[mouth]}${front}`;
}
const pouch = `<g stroke="${INK}" stroke-width="2.600"><path d="M46 78Q40 98 60 98T74 78Z" fill="#e23f4f"/><path d="M45 72h30l-4 7H49Z" fill="#ffc63d"/></g><text x="60" y="94" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">복</text>`;
const bowl = `<g stroke="${INK}" stroke-width="2.600"><path d="M36 78h48q-2 20-24 20T36 78Z" fill="#7fb4e8"/><ellipse cx="60" cy="78" rx="24" ry="6" fill="#fff8e8"/></g><g fill="#fff" stroke="#d9c9a8"><ellipse cx="53" cy="77" rx="5" ry="2.500"/><ellipse cx="66" cy="78" rx="5" ry="2.500"/></g><path d="M58 75h5v3h-5Z" fill="#3c8a52"/>` + line('M50 68q-4-4 0-8M70 68q4-4 0-8', 2, '#a9b2d6');
const horn = `<path d="M70 64 96 50v28Z" fill="#ffc63d" stroke="${INK}" stroke-width="2.600" stroke-linejoin="round"/>` + line('M102 56l7-4M103 64h8M102 72l7 4', 3, SUN);
const poms = [[20, 50], [100, 50]].map(([x, y]) => `<g fill="${SUN}"><circle cx="${x}" cy="${y}" r="9"/><circle cx="${x - 6}" cy="${y + 6}" r="7"/><circle cx="${x + 6}" cy="${y + 6}" r="7"/><circle cx="${x}" cy="${y - 7}" r="6" fill="#ffc63d"/></g>`).join('');
const spark = star(16, 24, .9) + star(104, 22, .8) + star(108, 84, .6) + star(12, 80, .6);
const hearts = heart(18, 22, .8) + heart(102, 16, .9) + heart(108, 74, .6);
const notes = line('M14 40V24l10-3v16M100 34V18l10-3v16', 2.6, SUN) + `<g fill="${SUN}"><circle cx="11" cy="40" r="4"/><circle cx="21" cy="37" r="4"/><circle cx="97" cy="34" r="4"/><circle cx="107" cy="31" r="4"/></g>`;
const thumb = `<path d="M90 60v-14q0-6 6-5v11h9q5 0 4 6l-2 9q-1 4-5 4H90Z" fill="#ffe3d1" stroke="${INK}" stroke-width="2.600" stroke-linejoin="round"/>`;

export const STICKERS = {
  '양-복': ['새해 복 많이!', sheep('joy', 'smile', 'hold', pouch)],
  '해-2027': ['해피 2027', sun('joy', 'open', spark)],
  '양-절': ['새해 인사 드려요', sheep('shut', 'small', 'pray', '', spark, 7)],
  '양-떡국': ['떡국 드세요', sheep('joy', 'open', 'hold', bowl)],
  '양-건강': ['건강하세요', sheep('wink', 'smile', 'up', '', hearts)],
  '해-축복': ['축복합니다', sun('shut', 'smile', hearts)],
  '양-화이팅': ['화이팅!', sheep('star', 'open', 'up', '', spark)],
  '양-응원': ['응원할게요', sheep('joy', 'open', 'up', poms)],
  '양-최고': ['최고예요', sheep('wink', 'smile', 'none', thumb)],
  '양-나팔': ['할 수 있어요!', sheep('dot', 'small', 'none', horn)],
  '양-수고': ['올해도 수고했어요', sheep('shut', 'smile', 'clap', '', hearts, -6)],
  '해-힘': ['힘내요!', sun('star', 'open')],
  '양-사랑': ['사랑해요', sheep('love', 'smile', 'hold', heart(60, 74, 1.35), hearts)],
  '양-감사': ['감사해요', sheep('joy', 'smile', 'pray', heart(60, 84, .7), '', 6)],
  '양-기도': ['기도할게요', sheep('shut', 'small', 'pray', '', star(60, 8, .7))],
  '양-아멘': ['아멘', sheep('shut', 'smile', 'up')],
  '양-찬양': ['할렐루야!', sheep('joy', 'open', 'up', '', notes)],
  '양-안녕': ['반가워요', sheep('dot', 'open', 'one', line('M104 44q5 3 5 9M108 38q8 5 8 14', 2.6, SUN))],
  '양-박수': ['짝짝짝', sheep('joy', 'open', 'clap', line('M52 62l-3-6M60 60v-1M68 62l3-6', 0) + line('M36 92l-6 5M84 92l6 5', 3, SUN), spark)],
  '양-졸려': ['졸려도 버텨요', sheep('sleep', 'small', 'none', `<g fill="#7f88c4" font-weight="700"><text x="92" y="28" font-size="16">z</text><text x="103" y="16" font-size="12">z</text></g>`, '', -8)],
};
export const EMOJI = [
  ['새해 인사', '🎉 🎊 🥳 🎆 🎇 ✨ 🌅 🌄 ☀️ 🐑 🐏 🔔 🎁 🧧 🍀 🌟 🥂 🍲 🙇 🙇‍♀️ 🙇‍♂️ 👋'],
  ['응원', '💪 👍 👏 🙌 🔥 📣 🏆 🥇 🚀 🌈 🌱 🌻 ✊ 🤝 💯 😎 🤩 ⭐'],
  ['마음', '❤️ 🧡 💛 💚 💙 💜 🤍 💕 💖 🥰 😍 😊 😄 😂 🤣 🥹 😭 🤗 🫶 😘 😉 😴'],
  ['믿음', '🙏 ✝️ ⛪ 📖 🕊️ 🕯️ 👼 🎶 🎵 🌿'],
];
export function sticker(code) {
  const s = Object.hasOwn(STICKERS, code) && STICKERS[code];
  if (!s) return null;
  const el = document.createElement('i');
  el.className = 'sticker'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', s[0] + ' 이모티콘');
  const size = s[0].length > 7 ? 13.5 : 17;
  el.innerHTML = `<svg viewBox="0 0 120 122" aria-hidden="true">${s[1]}<text class="cap" x="60" y="116" text-anchor="middle" font-size="${size}">${s[0]}</text></svg>`;
  return el;
}
