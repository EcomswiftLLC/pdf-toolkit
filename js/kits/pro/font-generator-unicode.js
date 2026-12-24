// Unicode text styles: letter maps, converting, turning styled text back to normal, and character counts. No DOM, tested in Node.
const AZ = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], az = [...'abcdefghijklmnopqrstuvwxyz'], D9 = [...'0123456789'];
const cp = n => String.fromCodePoint(n);
// Runs of styled letters start at a code point. Some letters of the mathematical alphabets live elsewhere (ex) because they were encoded earlier.
function runs(U, L, D, ex = {}, G = 0) {
  const m = {};
  if (U) AZ.forEach((c, i) => { m[c] = cp(U + i); });
  if (L) az.forEach((c, i) => { m[c] = cp(L + i); });
  if (D) D9.forEach((c, i) => { m[c] = cp(D + i); });
  if (G) { for (let i = 0; i < 25; i++) if (i !== 17) m[cp(0x391 + i)] = cp(G + i); for (let i = 0; i < 25; i++) m[cp(0x3b1 + i)] = cp(G + 26 + i); }
  for (const k in ex) m[k] = cp(ex[k]);
  return m;
}
const pairs = (from, to) => { const a = [...from], b = Array.isArray(to) ? to : [...to], m = {}; a.forEach((c, i) => { if (b[i] && b[i] !== ' ') m[c] = b[i]; }); return m; };
const upperAsLower = m => { const o = { ...m }; AZ.forEach((c, i) => { if (!o[c] && o[az[i]]) o[c] = o[az[i]]; }); return o; };
const lowerAsUpper = m => { const o = { ...m }; az.forEach((c, i) => { if (!o[c] && o[AZ[i]]) o[c] = o[AZ[i]]; }); return o; };

export const MAPS = {
  bold: runs(0x1d400, 0x1d41a, 0x1d7ce, {}, 0x1d6a8),
  italic: runs(0x1d434, 0x1d44e, 0, { h: 0x210e }, 0x1d6e2),
  boldItalic: runs(0x1d468, 0x1d482, 0, {}, 0x1d71c),
  script: runs(0x1d49c, 0x1d4b6, 0, { B: 0x212c, E: 0x2130, F: 0x2131, H: 0x210b, I: 0x2110, L: 0x2112, M: 0x2133, R: 0x211b, e: 0x212f, g: 0x210a, o: 0x2134 }),
  boldScript: runs(0x1d4d0, 0x1d4ea),
  gothic: runs(0x1d504, 0x1d51e, 0, { C: 0x212d, H: 0x210c, I: 0x2111, R: 0x211c, Z: 0x2128 }),
  boldGothic: runs(0x1d56c, 0x1d586),
  doubleStruck: runs(0x1d538, 0x1d552, 0x1d7d8, { C: 0x2102, H: 0x210d, N: 0x2115, P: 0x2119, Q: 0x211a, R: 0x211d, Z: 0x2124 }),
  sans: runs(0x1d5a0, 0x1d5ba, 0x1d7e2),
  sansBold: runs(0x1d5d4, 0x1d5ee, 0x1d7ec, {}, 0x1d756),
  sansItalic: runs(0x1d608, 0x1d622),
  sansBoldItalic: runs(0x1d63c, 0x1d656, 0, {}, 0x1d790),
  mono: runs(0x1d670, 0x1d68a, 0x1d7f6),
  bubble: { ...runs(0x24b6, 0x24d0), 0: cp(0x24ea), ...pairs('123456789', '①②③④⑤⑥⑦⑧⑨') },
  bubbleDark: lowerAsUpper({ ...runs(0x1f150), 0: cp(0x24ff), ...pairs('123456789', '❶❷❸❹❺❻❼❽❾') }),
  square: lowerAsUpper(runs(0x1f130)),
  squareDark: lowerAsUpper(runs(0x1f170)),
  brackets: upperAsLower({ ...runs(0, 0x249c), ...pairs('123456789', '⑴⑵⑶⑷⑸⑹⑺⑻⑼') }),
  flags: lowerAsUpper(runs(0x1f1e6)),
  wide: (() => { const m = {}; for (let i = 0x21; i <= 0x7e; i++) m[cp(i)] = cp(i + 0xfee0); m[' '] = '\u3000'; return m; })(),
  smallCaps: pairs(az, 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'),
  raised: upperAsLower({ ...pairs(az, 'ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖ ʳˢᵗᵘᵛʷˣʸᶻ'), ...pairs('ABDEGHIJKLMNOPRTUVW', 'ᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂ'), ...pairs(D9, '⁰¹²³⁴⁵⁶⁷⁸⁹'), ...pairs('+-=()', '⁺⁻⁼⁽⁾') }),
  lowered: { ...pairs('aehijklmnoprstuvx', 'ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ'), ...pairs(D9, '₀₁₂₃₄₅₆₇₈₉'), ...pairs('+-=()', '₊₋₌₍₎') },
  flipped: { ...pairs(az, 'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz'), ...pairs(AZ, '∀ꓭƆꓷƎℲ⅁HIſꓘ⅂WNOԀΌᴚS⊥∩ΛMX⅄Z'), ...pairs(D9, '0ƖᄅƐㄣϛ9ㄥ86'), ...pairs('.,\'"?!()[]{}<>&_;', '˙\'‚„¿¡)(][}{><⅋‾؛') },
  greek: upperAsLower(pairs(az, 'αвcdєfgнιjкℓмησρqяѕтυνωχуz')),
  cyrillic: { ...pairs(az, 'абcдёfgнїjкlмпорqгsтцvшхчz'), ...pairs(AZ, 'ДБCDЄFGЊЇJКLМИФРQЯSТЦVШЖЧZ') },
  coins: lowerAsUpper(pairs(AZ, '₳฿₵ĐɆ₣₲ⱧłJ₭Ⱡ₥₦Ø₱QⱤ₴₮ɄV₩ӾɎⱫ')),
  hooks: { ...pairs(az, 'ąɓƈđɛʄɠɧıʝƙɭɱŋơρʠʀʂɬųʋῳҳყʑ'), ...pairs(AZ, 'ĄƁƇĐƐƑƓĦĮĴƘĻMŊƠƤQƦŞŦŲVЩҲƳȤ') },
  tails: { ...pairs(az, 'ꪖ᥇ᥴᦔꫀᠻᧁꫝﺃ᧒ᛕꪶꪑꪀꪮρᑫ᥅ᦓꪻꪊꪜ᭙᥊ꪗɀ') },
  blocky: lowerAsUpper(pairs(AZ, 'ᗩᗷᑕᗪEᖴGᕼIᒍKᒪᗰᑎOᑭᑫᖇᔕTᑌᐯᗯ᙭Yᘔ')),
  runic: lowerAsUpper(pairs(AZ, 'ꍏꌃꏳꀷꏂꎇꍌꁝꀤꀭꀘ꒒ꂵꋊꂦꉣꆰꋪꌚ꓄ꀎꃴꅏꊼꌩꁴ')),
  tall: lowerAsUpper(pairs(AZ, '卂乃匚刀乇下厶卄工丁长乚爪几口尸㔿尺丂丅凵リ山乂丫乙')),
};
// marks that only decorate (taken off again by toPlain); accents used in real words are never on this list
const MK = { strike: '\u0336', slash: '\u0338', wave: '\u0334', under: '\u0332', under2: '\u0333', over: '\u0305', dots: '\u0324', x: '\u033d', bridge: '\u033a', arrow: '\u034e', star: '\u0359', zig: '\u035b' };
const MARKS = new RegExp('[' + Object.values(MK).join('') + '\\u20dd\\u20de\\u20e0\\u20e3\\u0337\\u0335\\u033f\\ufe0e\\ufe0f]', 'gu');

const S = (id, name, group, map, o = {}) => ({ id, name, group, map: map ? MAPS[map] : null, ...o });
// look: letters borrowed from other alphabets. mark: added after each letter. sep: between letters. pre/post: around each line.
export const STYLES = [
  S('bold-script', 'Bold cursive', 'cursive', 'boldScript'), S('script', 'Fine cursive', 'cursive', 'script'),
  S('sans-bold', 'Bold', 'bold', 'sansBold'), S('bold', 'Bold serif', 'bold', 'bold'),
  S('sans-italic', 'Italic', 'italic', 'sansItalic'), S('italic', 'Italic serif', 'italic', 'italic'),
  S('sans-bold-italic', 'Bold italic', 'italic', 'sansBoldItalic', { also: ['bold'] }), S('bold-italic', 'Bold italic serif', 'italic', 'boldItalic', { also: ['bold'] }),
  S('gothic', 'Gothic', 'gothic', 'gothic'), S('bold-gothic', 'Bold gothic', 'gothic', 'boldGothic', { also: ['bold'] }),
  S('double', 'Double-struck', 'outline', 'doubleStruck'), S('double-spaced', 'Double-struck, airy', 'outline', 'doubleStruck', { sep: ' ', also: ['spaced'] }),
  S('small-caps', 'Small caps', 'small', 'smallCaps', { keepUpper: true }), S('small-caps-spaced', 'Small caps, airy', 'small', 'smallCaps', { keepUpper: true, sep: ' ', also: ['spaced'] }),
  S('raised', 'Tiny, raised', 'small', 'raised'), S('lowered', 'Tiny, lowered', 'small', 'lowered'),
  S('bubble', 'Bubble', 'bubble', 'bubble'), S('bubble-dark', 'Dark bubble', 'bubble', 'bubbleDark'),
  S('square', 'Square', 'square', 'square'), S('square-dark', 'Dark square', 'square', 'squareDark'), S('flags', 'Dotted tiles', 'square', 'flags', { sep: ' ' }),
  S('mono', 'Typewriter', 'mono', 'mono'), S('sans', 'Plain sans', 'mono', 'sans'), S('mono-spaced', 'Typewriter, airy', 'mono', 'mono', { sep: ' ', also: ['spaced'] }),
  S('flipped', 'Upside down', 'flipped', 'flipped', { reverse: true }), S('backwards', 'Backwards', 'flipped', null, { reverse: true }),
  S('strike', 'Strikethrough', 'strike', null, { mark: MK.strike, spaces: true }), S('strike-bold', 'Bold strikethrough', 'strike', 'sansBold', { mark: MK.strike, spaces: true, also: ['bold'] }), S('strike-script', 'Cursive strikethrough', 'strike', 'boldScript', { mark: MK.strike, spaces: true, also: ['cursive'] }),
  S('slash', 'Slashed', 'strike', null, { mark: MK.slash }), S('wave', 'Wavy strike', 'strike', null, { mark: MK.wave, spaces: true }), S('crossed', 'Crossed above', 'strike', null, { mark: MK.x }),
  S('under', 'Underline', 'underline', null, { mark: MK.under, spaces: true }), S('under2', 'Double underline', 'underline', null, { mark: MK.under2, spaces: true }), S('under-bold', 'Bold underline', 'underline', 'sansBold', { mark: MK.under, spaces: true, also: ['bold'] }), S('under-script', 'Cursive underline', 'underline', 'boldScript', { mark: MK.under, spaces: true, also: ['cursive'] }),
  S('under-mono', 'Typewriter underline', 'underline', 'mono', { mark: MK.under, spaces: true, also: ['mono'] }), S('over', 'Overline', 'underline', null, { mark: MK.over, spaces: true }), S('dots', 'Dots below', 'underline', null, { mark: MK.dots }), S('stars-below', 'Stars below', 'underline', null, { mark: MK.star }), S('arrows', 'Arrows below', 'underline', null, { mark: MK.arrow }), S('zig', 'Sparks above', 'underline', null, { mark: MK.zig }),
  S('wide', 'Wide', 'spaced', 'wide'), S('spaced', 'Spaced', 'spaced', null, { sep: ' ' }), S('spaced-bold', 'Bold spaced', 'spaced', 'sansBold', { sep: ' ', also: ['bold'] }), S('spaced-script', 'Cursive spaced', 'spaced', 'boldScript', { sep: ' ', also: ['cursive'] }), S('dotted', 'Dots between', 'spaced', null, { sep: '·' }), S('hyphens', 'Dashes between', 'spaced', null, { sep: '-' }), S('brackets', 'Bracketed letters', 'spaced', 'brackets'),
  S('hearts', 'Hearts between', 'decorated', null, { sep: '♥' }), S('shade', 'Shaded', 'decorated', null, { sep: '░', pre: '░', post: '░', tight: true }), S('corner', 'Corner quotes', 'decorated', 'sansBold', { pre: '『', post: '』' }), S('lens', 'Heavy brackets', 'decorated', null, { pre: '【', post: '】' }),
  S('wings', 'Winged', 'decorated', 'boldGothic', { pre: '꧁ ', post: ' ꧂', also: ['gothic'] }), S('stars', 'Star trail', 'decorated', 'boldScript', { pre: '★彡 ', post: ' 彡★', also: ['cursive'] }), S('hearted', 'Hearts around', 'decorated', 'boldScript', { pre: '♡ ', post: ' ♡', also: ['cursive'] }), S('sparkle', 'Sparkle', 'decorated', 'sansItalic', { pre: '✧･ﾟ ', post: ' ･ﾟ✧', also: ['italic'] }),
  S('night', 'Night sky', 'decorated', 'script', { pre: '⋆｡°✩ ', post: ' ✩°｡⋆', also: ['cursive'] }), S('ribbon', 'Ribbon', 'decorated', 'smallCaps', { keepUpper: true, pre: '─── ', post: ' ───', also: ['small'] }), S('flower', 'Flowers', 'decorated', 'italic', { pre: '✿ ', post: ' ✿', also: ['italic'] }), S('diamond', 'Diamonds', 'decorated', 'bold', { pre: '◆ ', post: ' ◆', also: ['bold'] }), S('swirl', 'Classic swirl', 'decorated', null, { pre: "(¯`·.¸ ", post: " ¸.·´¯)" }), S('arrowed', 'Arrows', 'decorated', 'mono', { pre: '»» ', post: ' ««', also: ['mono'] }),
  S('greek', 'Greek look', 'other', 'greek', { look: true }), S('cyrillic', 'Cyrillic look', 'other', 'cyrillic', { look: true }), S('coins', 'Currency signs', 'other', 'coins', { look: true }), S('hooks', 'Hooks and tails', 'other', 'hooks', { look: true }), S('tails', 'Curly tails', 'other', 'tails', { look: true }), S('blocky', 'Cut-out capitals', 'other', 'blocky', { look: true }), S('runic', 'Carved', 'other', 'runic', { look: true }), S('tall', 'Brush strokes', 'other', 'tall', { look: true }),
];
export const GROUPS = [['all', 'All'], ['fav', 'Favorites'], ['cursive', 'Cursive'], ['bold', 'Bold'], ['italic', 'Italic'], ['gothic', 'Gothic'], ['outline', 'Double-struck'], ['small', 'Small caps and tiny'], ['bubble', 'Bubble'], ['square', 'Square'], ['mono', 'Typewriter'], ['flipped', 'Upside down'], ['strike', 'Strikethrough'], ['underline', 'Underline'], ['spaced', 'Spaced'], ['decorated', 'Decorated'], ['other', 'Borrowed letters']];
export const inGroup = (st, g) => g === 'all' || st.group === g || (st.also || []).includes(g);

const KEEP = /(?:https?:\/\/|www\.)\S+|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+\.\S+|[@#][\p{L}\p{N}_.]*[\p{L}\p{N}_]/gu;
const units = s => (s.normalize('NFC').match(/(?:\p{Extended_Pictographic}|\p{RI}\p{RI}|\P{M})(?:[\p{M}\u{1f3fb}-\u{1f3ff}\ufe0f]|\u200d\p{Extended_Pictographic})*/gu) || []);
const isAlnum = c => /[\p{L}\p{N}]/u.test(c), isEmoji = c => /\p{Extended_Pictographic}/u.test(c) && !/^[\d#*]/.test(c);
function one(u, st, miss) {
  if (/^\s+$/.test(u)) return st.spaces && st.mark ? u + st.mark : (st.map && st.map[u]) || u;
  if (isEmoji(u)) return u;
  let r = u;
  if (st.map) {
    if (st.map[u]) r = st.map[u];
    else {
      const [b, ...m] = [...u.normalize('NFD')], got = st.map[b];
      if (got && m.length && m.every(x => /\p{M}/u.test(x))) r = got + m.join('');
      else if (st.keepUpper && /\p{Lu}/u.test(b)) r = u;
      else if (isAlnum(u) && !(st.keep || '').includes(u)) miss.add(u);
    }
  }
  return st.mark ? r + st.mark : r;
}
// -> { text, missing: [letters that stay plain] }
export function convert(text, st, { keepLinks = true } = {}) {
  const miss = new Set(), sep = st.sep || '';
  const lines = String(text).split(/\r?\n/).map(line => {
    if (!line.trim()) return line;
    let parts = [], last = 0; // kept pieces (names, tags, links) and styled units
    if (keepLinks) for (const m of line.matchAll(KEEP)) { parts.push(...units(line.slice(last, m.index)).map(u => one(u, st, miss)), { k: m[0] }); last = m.index + m[0].length; }
    parts.push(...units(line.slice(last)).map(u => one(u, st, miss)));
    if (st.reverse) parts.reverse();
    return (st.pre || '') + parts.map(p => (typeof p === 'string' ? p : p.k)).reduce((a, p, i, l) => a + (i && (sep === ' ' || st.tight || (/\S/.test(p) && /\S/.test(l[i - 1]))) ? sep : '') + p, '') + (st.post || '');
  });
  return { text: lines.join('\n'), missing: [...miss] };
}

// ---- back to normal text
const back = new Map(), flipBack = new Map();
for (const st of STYLES) if (st.map && !st.look && st.id !== 'flipped' && st.map !== MAPS.flags) for (const [k, v] of Object.entries(st.map)) if (v !== k && !back.has(v)) back.set(v, /[A-Z]/.test(k) && st.map[k.toLowerCase()] === v ? (['bubble-dark', 'square', 'square-dark'].includes(st.id) ? k : k.toLowerCase()) : k);
for (const [k, v] of Object.entries(MAPS.flags)) if (/[A-Z]/.test(k)) back.set(v, k);
for (const [k, v] of Object.entries(MAPS.flipped)) if (!flipBack.has(v)) flipBack.set(v, k);
const FLIPPED = /[ɐɔǝɟƃɥᴉɾʞɯɹʇʌʍʎꓭꓷℲ⅁⅂ᴚ⅄∀]/u;
const sameBut = st => { const m = new Map(); for (const [k, v] of Object.entries(st.map)) if (!m.has(v)) m.set(v, k); return m; };
const swap = (s, m) => [...s].map(c => m.get(c) ?? c).join('');
function plainLine(line) {
  let s = line;
  for (const st of STYLES) if (st.pre && s.startsWith(st.pre) && s.endsWith(st.post) && s.length > st.pre.length + st.post.length) { s = s.slice(st.pre.length, s.length - st.post.length); break; }
  s = s.normalize('NFC').replace(/[ṳṲ]/g, c => c.normalize('NFD')).replace(MARKS, '');
  // letters pulled apart by one repeated separator, words apart by three spaces
  for (const sep of [' ', '░']) { const a = [...s]; if (a.length >= 5 && a.length % 2 && a.every((c, i) => (i % 2 ? c === sep : sep === ' ' || c !== sep))) { s = a.filter((c, i) => !(i % 2)).join(''); break; } }
  for (const sep of ['·', '-', '♥']) { const ws = s.split(' ').map(x => [...x]); if (s.includes(sep) && s.replace(/[^\p{L}\p{N}]/gu, '').length > 3 && ws.every(a => a.length % 2 && a.every((c, i) => (c === sep) === !!(i % 2)))) { s = ws.map(a => a.filter((c, i) => !(i % 2)).join('')).join(' '); break; } }
  if (FLIPPED.test(s) && ![...s].some(c => back.has(c))) return [...s].reverse().map(c => flipBack.get(c) ?? c).join('');
  // borrowed alphabets: only when some letters are ordinary Latin or the signs belong to no language, and it converts back to the same text
  for (const st of STYLES) if (st.look && ((st.id === 'tall' && (s.match(/\p{L}/gu) || []).length > 3) || /[a-z]/i.test(s) || !/^[\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Katakana}\s\P{L}]*$/u.test(s))) { const p = swap(s, sameBut(st)); if (p !== s && [...p].every(c => !isAlnum(c) || /[a-z0-9]/i.test(c)) && convert(p, st, { keepLinks: false }).text === s) return p; }
  return swap(s, back).normalize('NFC');
}
export const toPlain = text => String(text).split('\n').map(plainLine).join('\n');

// ---- counts. Many apps count a styled letter as two, so the strict figure is the number of UTF-16 units. X has published weights.
export const strictCount = t => t.length;
export function xCount(t) {
  let n = 0; const s = t.normalize('NFC').replace(/https?:\/\/\S+/g, () => { n += 23; return ''; });
  for (const u of units(s)) { if (isEmoji(u)) { n += 2; continue; } for (const c of u) { const p = c.codePointAt(0); n += p <= 4351 || (p >= 8192 && p <= 8205) || (p >= 8208 && p <= 8223) || (p >= 8242 && p <= 8247) ? 1 : 2; } }
  return n;
}
export const LIMITS = [['Instagram bio', 150, strictCount], ['X post', 280, xCount], ['TikTok name', 30, strictCount]];
