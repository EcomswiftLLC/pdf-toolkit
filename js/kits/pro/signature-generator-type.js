// Text to outlines: loads the vendored fonts, shapes a line and returns glyph positions and path commands (y down, baseline 0).
// Shared by the signature generator and the address label maker.
import { VENDOR } from './lib.js';

let otP = null;
const loadOt = () => otP || (otP = import(VENDOR() + 'studio/opentype.mjs').then(m => (m.default && m.default.parse ? m.default : m)).catch(e => { otP = null; throw e; }));
const faces = new Map();
// file: 'allura-400-normal.woff' (studio fonts) or a path inside vendor/ such as 'pdfjs/standard_fonts/LiberationSans-Regular.ttf'
export function loadFace(file) {
  if (!faces.has(file)) {
    const p = (async () => {
      const [ot, buf] = await Promise.all([loadOt(), fetch(VENDOR() + (file.includes('/') ? file : 'studio/fonts/' + file)).then(r => { if (!r.ok) throw new Error('font ' + r.status); return r.arrayBuffer(); })]);
      const f = ot.parse(buf);
      return { file, ot: f, em: f.unitsPerEm, kern: null, cmds: new Map(), chars: new Map() };
    })();
    faces.set(file, p); p.catch(() => faces.delete(file));
  }
  return faces.get(file);
}

const IGNORED = /[\u200b-\u200f\u2060\ufe0e\ufe0f]/;
export const hasGlyph = (face, ch) => { let v = face.chars.get(ch); if (v === undefined) { v = IGNORED.test(ch) || /\s/.test(ch) || face.ot.charToGlyphIndex(ch) > 0; face.chars.set(ch, v); } return v; };
export const covers = (face, text) => { for (const ch of text) if (!hasGlyph(face, ch)) return false; return true; };

// Every lookup of the kern feature counts (the first matching subtable inside a lookup wins).
function kernOf(face, a, b) {
  const { ot } = face, pos = ot.position;
  if (face.kern === null) { try { face.kern = (pos && pos.getKerningTables(pos.getDefaultScriptName())) || false; } catch (e) { face.kern = false; } }
  if (!face.kern) { try { return ot.getKerningValue(a, b) || 0; } catch (e) { return 0; } }
  let total = 0;
  try {
    for (const lk of face.kern) for (const st of lk.subtables) {
      const ci = pos.getCoverageIndex(st.coverage, a.index);
      if (ci < 0) continue;
      if (st.posFormat === 1) { const pr = st.pairSets[ci].find(p => p.secondGlyph === b.index); if (pr) { total += (pr.value1 && pr.value1.xAdvance) || 0; break; } }
      else if (st.posFormat === 2) { const rec = st.classRecords[pos.getGlyphClass(st.classDef1, a.index)], pr = rec && rec[pos.getGlyphClass(st.classDef2, b.index)]; total += (pr && pr.value1 && pr.value1.xAdvance) || 0; break; }
    }
  } catch (e) { return 0; }
  return total;
}
// -> { glyphs: [{ g, x }], w } in font units. liga: use the font's joining letter shapes (script fonts)
export function shape(face, text, { liga = false } = {}) {
  const clean = [...text].filter(c => !IGNORED.test(c)).map(c => (/\s/.test(c) ? ' ' : c));
  let gs; if (liga) { try { gs = face.ot.stringToGlyphs(clean.join('')); } catch (e) { gs = null; } }
  gs ||= clean.map(c => face.ot.charToGlyph(c));
  const out = []; let x = 0, prev = null;
  for (const g of gs) { if (prev) x += kernOf(face, prev, g); out.push({ g, x }); x += g.advanceWidth || 0; prev = g; }
  return { glyphs: out, w: x };
}
export function glyphCmds(face, g) {
  let c = face.cmds.get(g.index);
  if (!c) { c = g.getPath(0, 0, face.em).commands.map(k => (k.type === 'Z' ? ['Z'] : k.type === 'Q' ? ['Q', k.x1, k.y1, k.x, k.y] : k.type === 'C' ? ['C', k.x1, k.y1, k.x2, k.y2, k.x, k.y] : [k.type, k.x, k.y])); face.cmds.set(g.index, c); }
  return c;
}
