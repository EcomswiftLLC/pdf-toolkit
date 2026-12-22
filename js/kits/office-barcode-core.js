// Barcode encoders: Code 128, EAN-13, UPC-A and Code 39. Each returns { modules: "1010...", text }.
const C128 = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');
const widths = w => [...w].map((n, i) => (i % 2 ? '0' : '1').repeat(Number(n))).join('');
export class BarcodeError extends Error { constructor(m) { super(m); this.user = true; } }

export function code128(value) {
  const v = String(value);
  if (!v) throw new BarcodeError('Enter a value to encode.');
  if (v.length > 48) throw new BarcodeError('Code 128: use 48 characters or fewer.');
  if (/[^\x20-\x7e]/.test(v)) throw new BarcodeError(`"${v}" has characters Code 128 cannot hold. Use plain letters, numbers and symbols.`);
  const codes = [];
  let i = 0, set = /^\d{4,}/.test(v) || /^\d\d$/.test(v) ? 'C' : 'B';
  codes.push(set === 'C' ? 105 : 104);
  while (i < v.length) {
    if (set === 'C') {
      if (/^\d\d/.test(v.slice(i))) { codes.push(Number(v.slice(i, i + 2))); i += 2; } else { codes.push(100); set = 'B'; }
    } else {
      const run = /^\d*/.exec(v.slice(i))[0].length;
      if (run >= 4 && (run >= 6 || i + run === v.length) && run % 2 === 0) { codes.push(99); set = 'C'; } else { codes.push(v.charCodeAt(i) - 32); i++; }
    }
  }
  const check = codes.reduce((a, c, k) => a + c * (k || 1), 0) % 103;
  return { modules: [...codes, check, 106].map(c => widths(C128[c])).join(''), text: v };
}

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const R = L.map(p => [...p].map(b => (b === '1' ? '0' : '1')).join(''));
const G = R.map(p => [...p].reverse().join(''));
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
export function checkDigit(body) { let sum = 0; [...body].reverse().forEach((d, i) => { sum += Number(d) * (i % 2 ? 1 : 3); }); return String((10 - (sum % 10)) % 10); }
function digits(value, len, name) {
  const v = String(value).replace(/[\s-]/g, '');
  if (!/^\d+$/.test(v) || (v.length !== len && v.length !== len - 1)) throw new BarcodeError(`${name} needs ${len - 1} digits (we add the check digit) or all ${len}. "${value}" does not fit.`);
  const full = v.length === len ? v : v + checkDigit(v);
  if (checkDigit(full.slice(0, -1)) !== full.slice(-1)) throw new BarcodeError(`The check digit of ${v} is wrong. It should end in ${checkDigit(full.slice(0, -1))}.`);
  return full;
}
function ean(full) {
  const par = PARITY[Number(full[0])];
  let m = '101';
  for (let i = 1; i <= 6; i++) m += (par[i - 1] === 'L' ? L : G)[Number(full[i])];
  m += '01010';
  for (let i = 7; i <= 12; i++) m += R[Number(full[i])];
  return m + '101';
}
export function ean13(value) { const f = digits(value, 13, 'EAN-13'); return { modules: ean(f), text: f }; }
export function upca(value) { const f = digits(value, 12, 'UPC-A'); return { modules: ean('0' + f), text: f }; }

const C39 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%*';
const C39P = ('nnnwwnwnn wnnwnnnnw nnwwnnnnw wnwwnnnnn nnnwwnnnw wnnwwnnnn nnwwwnnnn nnnwnnwnw wnnwnnwnn nnwwnnwnn wnnnnwnnw nnwnnwnnw wnwnnwnnn nnnnwwnnw wnnnwwnnn nnwnwwnnn nnnnnwwnw wnnnnwwnn nnwnnwwnn nnnnwwwnn wnnnnnnww nnwnnnnww wnwnnnnwn nnnnwnnww wnnnwnnwn nnwnwnnwn nnnnnnwww wnnnnnwwn nnwnnnwwn nnnnwnwwn wwnnnnnnw nwwnnnnnw wwwnnnnnn nwnnwnnnw wwnnwnnnn nwwnwnnnn nwnnnnwnw wwnnnnwnn nwwnnnwnn nwnwnwnnn nwnwnnnwn nwnnnwnwn nnnwnwnwn nwnnwnwnn').split(' ');
export function code39(value) {
  const v = String(value).toUpperCase();
  if (!v) throw new BarcodeError('Enter a value to encode.');
  if (v.length > 32) throw new BarcodeError('Code 39: use 32 characters or fewer.');
  for (const ch of v) if (ch === '*' || !C39.includes(ch)) throw new BarcodeError(`Code 39 cannot hold "${ch}". Use A to Z, 0 to 9, space and - . $ / + %.`);
  const enc = ch => [...C39P[C39.indexOf(ch)]].map((w, i) => (i % 2 ? '0' : '1').repeat(w === 'w' ? 3 : 1)).join('');
  return { modules: ['*', ...v, '*'].map(enc).join('0'), text: v };
}
export const ENCODERS = { code128, ean13, upca, code39 };
