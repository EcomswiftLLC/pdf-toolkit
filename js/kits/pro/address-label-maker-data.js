// List input for labels: CSV, pasted spreadsheet rows and .xlsx files -> table -> label records.
import { parseCSV, userError, loadScript, VENDOR } from './lib.js';

export const FIELDS = {
  address: [['name', 'Name'], ['company', 'Company'], ['line1', 'Address line 1'], ['line2', 'Address line 2'], ['city', 'City'], ['state', 'State or region'], ['zip', 'ZIP or postal code'], ['country', 'Country']],
  product: [['title', 'Product name'], ['details', 'Details'], ['extra', 'Extra line'], ['price', 'Price'], ['code', 'SKU or barcode number']],
  price: [['title', 'Product name'], ['price', 'Price'], ['was', 'Old price'], ['details', 'Size or unit price'], ['code', 'SKU or barcode number']],
  custom: [],
};
FIELDS.return = FIELDS.address;
const HINT = {
  name: /^(full ?name|name|recipient|contact( name)?|customer( name)?|ship(ping)?[ _]?(to[ _]?)?name|attention)$/, company: /^(company|business|organi[sz]ation|shipping[ _]company)( name)?$/,
  line1: /^(address|street|address ?(line)? ?_?1|street( address)?( 1)?|add(ress)?1|ship(ping)?[ _]?(address|street)[ _]?1?)$/, line2: /^(address ?(line)? ?_?2|apt|apartment|suite|unit|street 2|add(ress)?2|shipping[ _]address[ _]?2)$/,
  city: /^(city|town|suburb|city\/town|shipping[ _]city)$/, state: /^(state|province|region|county|state\/province|shipping[ _]province|st)$/, zip: /^(zip|zip ?code|postal ?code|post ?code|postcode|zip\/postal code|shipping[ _]zip)$/, country: /^(country|nation|shipping[ _]country)$/,
  title: /^(product( name| title)?|title|item( name)?|name|description)$/, details: /^(details?|variant|size|colou?r|option|subtitle|unit ?price|weight)$/, extra: /^(extra|note|notes|ingredients|batch|lot|made in)$/, price: /^(price|retail( price)?|sale ?price|amount|variant price)$/, was: /^(was|old ?price|compare( at)?( price)?|rrp|msrp|list ?price|variant compare at price)$/, code: /^(sku|barcode|upc|ean|gtin|code|item (number|no\.?)|variant sku|variant barcode)$/,
  qty: /^(qty|quantity|copies|labels|count|number of labels)$/, first: /^(first|first ?name|given ?name|forename)$/, last: /^(last|last ?name|surname|family ?name)$/,
};
const clean = v => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim();
const norm = v => clean(v).toLowerCase().replace(/_/g, ' ').replace(/\s+/g, ' ');

// text -> { head: [...], rows: [[...]] }; hasHead: 'auto' | 'yes' | 'no'
export function tableOf(text, hasHead = 'auto') {
  const all = parseCSV(text).map(r => r.map(clean)), n = Math.min(60, Math.max(0, ...all.map(r => r.length)));
  if (!all.length) return { head: [], rows: [], headed: false };
  const auto = all[0].filter(v => Object.values(HINT).some(re => re.test(norm(v)))).length >= Math.min(2, n) || (n > 1 && all.length > 1 && all[0].every(v => v && v.length < 40 && !/\d/.test(v)) && all[0].some((_, i) => all.slice(1).filter(r => /\d/.test(r[i] || '')).length > (all.length - 1) / 2)), headed = hasHead === 'yes' || (hasHead === 'auto' && auto);
  const seen = new Map(), head = Array.from({ length: n }, (_, i) => { let t = (headed && all[0][i]) || `Column ${i + 1}`; const c = (seen.get(t) || 0) + 1; seen.set(t, c); return c > 1 ? `${t} (${c})` : t; });
  return { head, rows: (headed ? all.slice(1) : all).map(r => Array.from({ length: n }, (_, i) => r[i] ?? '')), headed };
}
// best column for each field; '*fl' = first + last name
export function autoMap(style, head) {
  const m = {}, used = new Set(), find = k => { const i = head.findIndex((x, j) => !used.has(j) && HINT[k].test(norm(x))); if (i >= 0) used.add(i); return i < 0 ? '' : String(i); };
  if (FIELDS[style].some(f => f[0] === 'name') && head.some(x => HINT.first.test(norm(x))) && head.some(x => HINT.last.test(norm(x)))) m.name = '*fl';
  for (const [k] of FIELDS[style]) if (!m[k]) m[k] = find(k);
  m.qty = find('qty'); return m;
}
const US_STATES = new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR VI GU'.split(' '));
export function fixZip(zip, state, country) { // spreadsheets drop the leading zero of ZIP codes such as 02139
  if (!US_STATES.has(state.toUpperCase()) || (country && !/^(us|usa|u\.s\.a?\.?|united states( of america)?)$/i.test(country))) return zip;
  if (/^\d{3,4}$/.test(zip)) return zip.padStart(5, '0');
  const m = /^(\d{3,4})-(\d{4})$/.exec(zip); return m ? m[1].padStart(5, '0') + '-' + m[2] : zip;
}
// -> [{ rec, qty, row }]. rec holds the style's fields plus `cells` for custom text
export function recordsOf(s, table) {
  const map = s.maps[s.style] || autoMap(s.style, table.head), first = table.head.findIndex(x => HINT.first.test(norm(x))), last = table.head.findIndex(x => HINT.last.test(norm(x))), out = [], seen = new Set(); let blank = 0, dup = 0;
  const defQty = Math.min(500, Math.max(1, parseInt(s.qty, 10) || 1)), get = (r, k) => (map[k] === '*fl' ? [r[first], r[last]].filter(Boolean).join(' ') : map[k] === '' || map[k] === undefined ? '' : r[Number(map[k])] || '');
  table.rows.forEach((r, i) => {
    const rec = { cells: Object.fromEntries(table.head.map((x, j) => [x, r[j]])) }; for (const [k] of FIELDS[s.style]) rec[k] = get(r, k);
    if (rec.zip && s.zeros) { rec.zip = fixZip(rec.zip, rec.state, rec.country); rec.cells[table.head[Number(map.zip)]] = rec.zip; }
    const key = s.style === 'custom' ? r.join('\u0001') : FIELDS[s.style].map(([k]) => rec[k]).join('\u0001'); if (!key.replace(/\u0001/g, '')) { blank++; return; }
    if (s.dedupe) { const k = key.toLowerCase().replace(/[^\p{L}\p{N}\u0001]/gu, ''); if (seen.has(k)) { dup++; return; } seen.add(k); }
    const q = map.qty ? parseInt(get(r, 'qty'), 10) : NaN; out.push({ rec, qty: Number.isFinite(q) ? Math.min(500, Math.max(0, q)) : defQty, row: i + 1 });
  });
  return { list: out, blank, dup };
}

// ---------------------------------------------------------------- files
export async function readListFile(file) {
  if (file.size > 10 * 1024 * 1024) throw userError('That file is larger than 10 MB. Split the list and try again.');
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf[0] === 0x50 && buf[1] === 0x4b) return xlsxText(buf);
  if (buf[0] === 0xd0 && buf[1] === 0xcf) throw userError('Old .xls files cannot be read. Save the sheet as .xlsx or CSV and add it again.');
  if (/\.(pdf|docx?|png|jpe?g|numbers|pages)$/i.test(file.name)) throw userError('Choose a .csv or .xlsx file, or paste the rows from your spreadsheet.');
  let t; try { t = new TextDecoder(buf[0] === 0xff && buf[1] === 0xfe ? 'utf-16le' : 'utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder('windows-1252').decode(buf); } // older Excel CSV
  if (t.includes('\u0000')) throw userError('That file is not a list we can read. Save it as CSV or .xlsx and add it again.');
  return t.replace(/^\ufeff/, '');
}
// first worksheet of an .xlsx -> tab separated text
async function xlsxText(buf) {
  if (!window.fflate) await loadScript(VENDOR() + 'fflate.js');
  const bad = () => userError('That spreadsheet could not be read. Save it as CSV and add it again.');
  let z; try { let total = 0; z = window.fflate.unzipSync(buf, { filter: f => { if (!/^xl\/(sharedStrings|workbook|styles)\.xml$|^xl\/worksheets\/[^/]+\.xml$|^xl\/_rels\//.test(f.name)) return false; total += f.originalSize; if (total > 8e7) throw new Error('big'); return true; } }); } catch (e) { throw bad(); }
  const xml = n => { const f = z[n]; return f ? new DOMParser().parseFromString(new TextDecoder().decode(f), 'application/xml') : null; }, tags = (n, t) => [...n.getElementsByTagNameNS('*', t)];
  const wb = xml('xl/workbook.xml'), rels = xml('xl/_rels/workbook.xml.rels'), first = wb && tags(wb, 'sheet').find(x => x.getAttribute('state') !== 'hidden');
  let path = 'xl/worksheets/sheet1.xml';
  if (first && rels) { const id = [...first.attributes].find(a => a.localName === 'id' && a.name !== 'sheetId'), r = id && tags(rels, 'Relationship').find(x => x.getAttribute('Id') === id.value); if (r) path = r.getAttribute('Target').startsWith('/') ? r.getAttribute('Target').slice(1) : 'xl/' + r.getAttribute('Target'); }
  const sh = xml(path); if (!sh) throw bad();
  const txt = n => tags(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join(''), ss = z['xl/sharedStrings.xml'] ? tags(xml('xl/sharedStrings.xml'), 'si').map(txt) : [];
  // number formats made only of zeros (00000) keep their leading zeros
  const st = xml('xl/styles.xml'), fmts = {}; if (st) tags(st, 'numFmt').forEach(f => { fmts[f.getAttribute('numFmtId')] = f.getAttribute('formatCode'); });
  const xfs = st && tags(st, 'cellXfs')[0] ? tags(tags(st, 'cellXfs')[0], 'xf').map(x => fmts[x.getAttribute('numFmtId')] || '') : [];
  const rows = tags(sh, 'row').slice(0, 20000).map(r => {
    const out = []; let next = 0;
    for (const c of tags(r, 'c')) {
      const ref = /^[A-Z]+/.exec(c.getAttribute('r') || ''); let col = next; if (ref) { col = 0; for (const ch of ref[0]) col = col * 26 + ch.charCodeAt(0) - 64; col--; } next = col + 1; if (col > 60) continue;
      const ty = c.getAttribute('t'), v = tags(c, 'v')[0]; let t = ty === 'inlineStr' ? txt(c) : v ? (ty === 's' ? ss[Number(v.textContent)] || '' : v.textContent) : '';
      if (!ty || ty === 'n') { const f = xfs[Number(c.getAttribute('s') || 0)] || ''; if (t && Number.isFinite(Number(t))) { t = String(+Number(t).toPrecision(15)); if (/^0+$/.test(f)) t = t.padStart(f.length, '0'); } }
      out[col] = t;
    }
    return Array.from(out, x => x ?? '').map(x => (/[\t\n\r"]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x)).join('\t');
  });
  if (!rows.length) throw userError('The first sheet of that file is empty.');
  return rows.join('\n');
}
