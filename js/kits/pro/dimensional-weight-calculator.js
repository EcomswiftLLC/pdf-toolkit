// Dimensional weight calculator: actual against billable weight per parcel, what a smaller box would change, and carrier comparison.
// Free tool: no paywall. Everything is calculated in the browser.
import { h, icon, announce, panel, field, textarea, select, seg, debounce, store, fileDrop, csvObjects, csvBlob, readText, num, money, CURRENCIES, tiles } from './lib.js';
import { saveBlob } from '../../core.js';
import { copyText } from '../../ui.js';

// Typical published divisors (in³ per lb, cm³ per kg). Listed 23 Dec 2026; the user confirms them with the carrier.
const PRESETS = [
  { id: 'fedex', name: 'FedEx', in: 139, cm: 5000, minIn: 0 },
  { id: 'ups', name: 'UPS', in: 139, cm: 5000, minIn: 0 },
  { id: 'usps', name: 'USPS', in: 166, cm: 6000, minIn: 1728 },
  { id: 'dhl', name: 'DHL Express', in: 139, cm: 5000, minIn: 0 },
  { id: 'air', name: 'Air freight', in: 166, cm: 6000, minIn: 0 },
  { id: 'custom', name: 'Custom', in: 139, cm: 5000, minIn: 0 },
];
const blankRow = () => ({ name: '', l: '', w: '', h: '', wt: '', qty: '1' });
const SAMPLE = [
  { name: 'Candle set', l: '14', w: '12', h: '10', wt: '6', qty: '40' },
  { name: 'Ceramic mug', l: '8', w: '6', h: '6', wt: '1.4', qty: '120' },
  { name: 'Floor lamp', l: '52', w: '14', h: '12', wt: '17', qty: '8' },
  { name: 'Book bundle', l: '12', w: '9', h: '4', wt: '7.2', qty: '25' },
];
const BLANK = () => ({ len: 'in', mass: 'lb', carrier: 'fedex', edits: {}, dimRound: 'nearest', step: 'auto', rate: '', cur: 'USD', rows: [blankRow()], sel: 0 });
const IN_CM = 2.54, LB_KG = 0.45359237;
const nice = (v, d = 2) => Number.isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: d }) : '';
const up = (v, step) => (step ? Math.ceil(v / step - 1e-9) * step : v);

export const preset = (s, id = s.carrier) => { const p = PRESETS.find(x => x.id === id) || PRESETS[0]; return { ...p, ...(s.edits[p.id] || {}) }; };
export const stepOf = s => s.step === 'auto' ? (s.mass === 'lb' ? 1 : 0.5) : Number(s.step);

// One parcel under one carrier. Returns null until all four numbers are entered.
export function calc(row, s, carrierId = s.carrier) {
  const raw = [num(row.l), num(row.w), num(row.h)], wt = num(row.wt);
  if (raw.some(v => v <= 0) || wt <= 0) return null;
  const p = preset(s, carrierId), step = stepOf(s);
  const rd = v => s.dimRound === 'nearest' ? Math.max(1, Math.round(v)) : s.dimRound === 'up' ? Math.ceil(v - 1e-9) : v;
  const dims = raw.map(rd), vol = dims[0] * dims[1] * dims[2];
  const div = num(s.len === 'in' ? p.in : p.cm);
  const applies = vol > (s.len === 'in' ? p.minIn : p.minIn * IN_CM ** 3);
  // the divisor gives lb for inches and kg for cm; convert when the weight unit differs
  const toMass = v => s.len === 'in' ? (s.mass === 'lb' ? v : v * LB_KG) : (s.mass === 'kg' ? v : v / LB_KG);
  const dimRaw = div > 0 && applies ? toMass(vol / div) : 0;
  const actual = up(wt, step), dim = up(dimRaw, step), bill = Math.max(actual, dim);
  const qty = Math.max(1, Math.floor(num(row.qty)) || 1);
  return { raw, dims, vol, div, applies, dimRaw, dim, actual, bill, qty, step, extra: Math.max(0, bill - actual), wt };
}

// The smallest cut to one side that lowers billable weight by at least one rounding step, for each side.
export function savings(row, s) {
  const c = calc(row, s);
  if (!c || c.dim <= c.actual) return [];
  const unit = s.len === 'in' ? (c.dims.every(Number.isInteger) ? 1 : 0.25) : 0.5;
  const out = [];
  for (const [i, key, label] of [[0, 'l', 'length'], [1, 'w', 'width'], [2, 'h', 'height']]) {
    const start = c.dims[i];
    for (let k = 1; k <= 2000; k++) {
      const v = +(start - k * unit).toFixed(2); if (v < 1) break;
      const n = calc({ ...row, [key]: String(v) }, s);
      if (n && n.bill < c.bill - 1e-9) { out.push({ i, label, from: c.raw[i], to: v, cut: +(c.raw[i] - v).toFixed(2), bill: n.bill, saved: +(c.bill - n.bill).toFixed(2) }); break; }
    }
  }
  return out.sort((a, b) => a.cut - b.cut || b.saved - a.saved);
}

// Things worth checking against the carrier's current surcharge limits.
export function sizeChecks(c, s) {
  const k = s.len === 'in' ? 1 : IN_CM, [a, b, d] = [...c.raw].sort((x, y) => y - x);
  const girth = 2 * (b + d), total = a + girth, lb = s.mass === 'lb' ? c.wt : c.wt / LB_KG, flags = [];
  if (total > 130 * k) flags.push(`length plus girth is over ${nice(130 * k, 0)} ${s.len}`);
  if (a > 48 * k) flags.push(`longest side is over ${nice(48 * k, 0)} ${s.len}`);
  if (b > 30 * k) flags.push(`second side is over ${nice(30 * k, 0)} ${s.len}`);
  if (lb > 50) flags.push(`weight is over ${s.mass === 'lb' ? '50 lb' : '22.7 kg'}`);
  return { girth, total, flags };
}

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, a = {}, text) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; return e; };
// Isometric drawing of the parcel. When a saving exists, the smaller box is drawn dashed inside it.
function drawBox(c, cut, unit) {
  const [L, W, H] = c.raw, cos = 0.866, sin = 0.5;
  const pt = (x, y, z) => [(x - y) * cos, (x + y) * sin - z];
  const all = [];
  for (const x of [0, L]) for (const y of [0, W]) for (const z of [0, H]) all.push(pt(x, y, z));
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
  const VW = 360, VH = 230, k = Math.min((VW - 120) / bw, (VH - 60) / bh);
  const ox = VW / 2 - (Math.min(...xs) + bw / 2) * k, oy = VH / 2 - (Math.min(...ys) + bh / 2) * k;
  const P = (x, y, z) => { const [a, b] = pt(x, y, z); return [ox + a * k, oy + b * k]; };
  const poly = (pts, cls) => svg('polygon', { points: pts.map(p => p.join(',')).join(' '), class: cls });
  const root = svg('svg', { viewBox: `0 0 ${VW} ${VH}`, class: 'pre-box', role: 'img', 'aria-label': `Parcel ${nice(L)} by ${nice(W)} by ${nice(H)} ${unit}` + (cut ? `. Dashed outline: ${cut.label} reduced to ${nice(cut.to)} ${unit}.` : '') });
  root.append(poly([P(0, 0, H), P(L, 0, H), P(L, W, H), P(0, W, H)], 'pre-top'), poly([P(0, W, 0), P(L, W, 0), P(L, W, H), P(0, W, H)], 'pre-left'), poly([P(L, 0, 0), P(L, W, 0), P(L, W, H), P(L, 0, H)], 'pre-right'));
  if (cut) {
    const d = [L, W, H]; d[cut.i] = cut.to; const [a, b, z] = d;
    for (const f of [[P(0, 0, z), P(a, 0, z), P(a, b, z), P(0, b, z)], [P(0, b, 0), P(a, b, 0), P(a, b, z), P(0, b, z)], [P(a, 0, 0), P(a, b, 0), P(a, b, z), P(a, 0, z)]]) root.append(poly(f, 'pre-cut'));
  }
  const label = (p, dx, dy, t, anchor) => root.append(svg('text', { x: p[0] + dx, y: p[1] + dy, 'text-anchor': anchor, class: 'pre-dim' }, t));
  label(P(L / 2, W, 0), -8, 18, `L ${nice(L)}`, 'end');
  label(P(L, W / 2, 0), 8, 18, `W ${nice(W)}`, 'start');
  label(P(0, W, H / 2), -8, 4, `H ${nice(H)}`, 'end');
  return root;
}

export function mountDimWeight(container, { slug }) {
  const s = store.load(slug, BLANK());
  if (!Array.isArray(s.rows) || !s.rows.length) s.rows = [blankRow()];
  const list = h('div', { class: 'pre-rows' });
  const head = h('div', { class: 'pre-ticket', role: 'status' }), stage = h('div', { class: 'pre-stage' }), cuts = h('div', { class: 'pre-cuts' });
  const totals = h('div'), compare = h('div'), picker = h('div', { class: 'pre-picker', role: 'group', 'aria-label': 'Parcel shown' }), csvMsg = h('p', { class: 'err-t', role: 'alert' });
  const u = () => s.mass;

  const rows = () => s.rows.map((r, i) => ({ r, i, c: calc(r, s), name: r.name.trim() || `Parcel ${i + 1}` }));

  const draw = () => {
    store.save(slug, s);
    const all = rows(), done = all.filter(x => x.c);
    s.rows.forEach((r, i) => {
      const out = list.children[i]?.querySelector('.pre-rowres'); if (!out) return;
      const x = all[i];
      out.textContent = x.c ? `Billable ${nice(x.c.bill)} ${u()} (${x.c.dim > x.c.actual ? 'size sets it' : 'weight sets it'})` : 'Enter all three sides and the weight.';
    });
    if (!done.length) {
      head.replaceChildren(h('p', { class: 'pre-empty' }, 'Enter a parcel to see its billable weight.'));
      picker.replaceChildren(); stage.replaceChildren(); cuts.replaceChildren(); totals.replaceChildren(); compare.replaceChildren();
      return;
    }
    if (!done.some(x => x.i === s.sel)) s.sel = done[0].i;
    const x = done.find(d => d.i === s.sel), c = x.c, sv = savings(x.r, s), best = sv[0];
    picker.replaceChildren(...(done.length > 1 ? done.map(d => h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': String(d.i === s.sel), onclick: () => { s.sel = d.i; draw(); picker.querySelector('[aria-pressed="true"]')?.focus(); } }, d.name)) : []));
    const max = Math.max(c.actual, c.dim) || 1;
    const bar = (label, v, on) => h('div', { class: 'pre-bar' + (on ? ' on' : '') }, h('span', { class: 'pre-bl' }, label), h('span', { class: 'pre-track', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.max(2, v / max * 100)}%` })), h('span', { class: 'pre-bv' }, v ? `${nice(v)} ${u()}` : 'not used'));
    head.replaceChildren(
      h('p', { class: 'pre-l' }, `Billable weight, ${x.name}`),
      h('p', { class: 'pre-v' }, nice(c.bill), h('small', {}, ' ' + u())),
      bar('Actual', c.actual, c.actual >= c.dim), bar('Dimensional', c.dim, c.dim > c.actual),
      h('p', { class: 'pre-why' }, !c.applies ? `No dimensional weight for this carrier setting: the parcel is at or under ${nice(s.len === 'in' ? preset(s).minIn : preset(s).minIn * IN_CM ** 3, 0)} ${s.len}³.`
        : c.dim > c.actual ? `You are billed for ${nice(c.extra)} ${u()} more than the parcel weighs, because of its size.`
          : 'The parcel is heavy for its size, so a smaller box would not lower the billable weight.'));
    stage.replaceChildren(drawBox(c, best, s.len));
    const rate = num(s.rate), m = money(s.cur);
    const items = sv.map((v, k) => h('li', { class: k ? '' : 'best' }, h('strong', {}, `Cut ${v.label} by ${nice(v.cut)} ${s.len}`), h('span', {}, `to ${nice(v.to)} ${s.len}: billable ${nice(v.bill)} ${u()}, ${nice(v.saved)} ${u()} less` + (rate > 0 ? `, about ${m(v.saved * rate * c.qty)} on ${nice(c.qty, 0)} parcels` : ''))));
    const chk = sizeChecks(c, s);
    cuts.replaceChildren(...[
      sv.length ? h('h3', {}, 'Smaller box, lower billable weight') : null, sv.length ? h('ul', {}, items) : null,
      h('p', { class: 'pre-note' }, `Girth ${nice(chk.girth)} ${s.len}, length plus girth ${nice(chk.total)} ${s.len}.`),
      chk.flags.length ? h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, `Check oversize or extra handling charges: ${chk.flags.join(', ')}. Limits differ by carrier and service.`)) : null].filter(Boolean));
    const t = done.reduce((a, d) => ({ n: a.n + d.c.qty, act: a.act + d.c.actual * d.c.qty, bill: a.bill + d.c.bill * d.c.qty }), { n: 0, act: 0, bill: 0 });
    totals.replaceChildren(tiles([
      { label: 'Parcels', value: nice(t.n, 0) }, { label: 'Actual total', value: `${nice(t.act, 1)} ${u()}` }, { label: 'Billable total', value: `${nice(t.bill, 1)} ${u()}` },
      { label: 'Billed for size', value: `${nice(t.bill - t.act, 1)} ${u()}`, hint: rate > 0 ? `about ${m((t.bill - t.act) * rate)}` : 'add your rate to see money' },
    ]));
    const cmp = PRESETS.filter(p => p.id !== 'custom' || s.carrier === 'custom').map(p => {
      const res = done.map(d => calc(d.r, s, p.id));
      return { p: preset(s, p.id), one: calc(x.r, s, p.id).bill, all: res.reduce((a, r) => a + r.bill * r.qty, 0) };
    });
    const low = Math.min(...cmp.map(r => r.all));
    compare.replaceChildren(h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'Carrier comparison' }, h('table', { class: 'dt' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Divisor setting'), h('th', { scope: 'col' }, 'This parcel'), h('th', { scope: 'col' }, 'All parcels'))),
      h('tbody', {}, cmp.map(r => h('tr', { class: r.p.id === s.carrier ? 'pre-cur' : '' }, h('td', {}, `${r.p.name} (${s.len === 'in' ? r.p.in : r.p.cm})`), h('td', {}, `${nice(r.one)} ${u()}`), h('td', {}, `${nice(r.all, 1)} ${u()}` + (r.all === low ? ' (lowest)' : '')))))) ),
      h('p', { class: 'pre-note' }, 'Lower billable weight does not mean a lower bill: each carrier has its own rates.'));
  };
  const later = debounce(draw, 90);

  const rowEl = (r, i) => {
    const f = (key, label, cls, o = {}) => { const c = field({ label, value: r[key], class: cls, ...o }); c.input.addEventListener('input', () => { r[key] = c.get(); s.sel = i; later(); }); return c.el; };
    return h('div', { class: 'pre-row', role: 'group', 'aria-label': `Parcel ${i + 1}` },
      f('name', 'Name (optional)', 'pre-n', { maxlength: 40 }),
      h('button', { class: 'iconbtn pre-x', type: 'button', 'aria-label': `Remove parcel ${i + 1}`, disabled: s.rows.length === 1, onclick: () => { s.rows.splice(i, 1); s.sel = 0; renderRows(); draw(); announce('Parcel removed.'); add.focus(); } }, icon('trash', 'sm')),
      f('l', `Length (${s.len})`, 'pre-d', { inputmode: 'decimal' }), f('w', `Width (${s.len})`, 'pre-d', { inputmode: 'decimal' }), f('h', `Height (${s.len})`, 'pre-d', { inputmode: 'decimal' }),
      f('wt', `Weight (${s.mass})`, 'pre-d', { inputmode: 'decimal' }), f('qty', 'Quantity', 'pre-d', { inputmode: 'numeric' }),
      h('p', { class: 'pre-rowres' }));
  };
  const renderRows = () => list.replaceChildren(...s.rows.map(rowEl));
  const add = h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { if (s.rows.length >= 200) return announce('The list holds up to 200 parcels.'); s.rows.push(blankRow()); renderRows(); draw(); list.lastChild.querySelector('input').focus(); } }, '+ Add parcel');

  // convert what is already typed when the unit changes, so the parcel stays the same size
  const convert = (keys, k) => s.rows.forEach(r => keys.forEach(key => { const v = num(r[key]); if (v > 0) r[key] = String(+(v * k).toFixed(2)); }));
  const lenSeg = seg({ label: 'Size unit', value: s.len, choices: [{ v: 'in', t: 'Inches' }, { v: 'cm', t: 'Centimetres' }], onInput: v => { convert(['l', 'w', 'h'], v === 'cm' ? IN_CM : 1 / IN_CM); s.len = v; syncDiv(); renderRows(); draw(); } });
  const massSeg = seg({ label: 'Weight unit', value: s.mass, choices: [{ v: 'lb', t: 'Pounds' }, { v: 'kg', t: 'Kilograms' }], onInput: v => { convert(['wt'], v === 'kg' ? LB_KG : 1 / LB_KG); if (num(s.rate) > 0) s.rate = String(+(num(s.rate) / (v === 'kg' ? LB_KG : 1 / LB_KG)).toFixed(4)); s.mass = v; rateF.el.querySelector('label').textContent = rateLabel(); rateF.input.value = s.rate; stepSel.input.options[0].textContent = autoText(); renderRows(); draw(); } });
  const carrier = select({ label: 'Carrier divisor', value: s.carrier, choices: PRESETS.map(p => ({ v: p.id, t: p.name })) });
  const divF = field({ label: 'Divisor', value: '', inputmode: 'decimal' });
  const divNote = h('p', { class: 'pre-note' });
  const reset = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { delete s.edits[s.carrier]; syncDiv(); draw(); announce('Divisor reset.'); } }, 'Reset to typical value');
  function syncDiv() {
    const p = preset(s);
    divF.input.value = s.len === 'in' ? p.in : p.cm;
    divF.el.querySelector('label').textContent = s.len === 'in' ? 'Divisor (in³ per lb)' : 'Divisor (cm³ per kg)';
    reset.hidden = !s.edits[s.carrier];
    divNote.textContent = 'Typical published divisors as listed on 23 Dec 2026. Confirm yours with your carrier: account contracts and services can use a different one.' + (p.minIn ? ' The USPS setting applies dimensional weight only above 1 cubic foot.' : '');
  }
  carrier.input.addEventListener('change', () => { s.carrier = carrier.get(); syncDiv(); draw(); });
  divF.input.addEventListener('input', () => { const v = num(divF.get()); if (v > 0) { (s.edits[s.carrier] ||= {})[s.len] = v; reset.hidden = false; divF.error(''); later(); } else divF.error('Enter a number above zero.'); });
  const autoText = () => s.mass === 'lb' ? 'Next whole lb' : 'Next 0.5 kg';
  const dimSel = select({ label: 'Round each side', value: s.dimRound, choices: [{ v: 'nearest', t: 'Nearest whole' }, { v: 'up', t: 'Up to whole' }, { v: 'none', t: 'Do not round' }] });
  const stepSel = select({ label: 'Round weight up', value: s.step, choices: [{ v: 'auto', t: autoText() }, { v: '1', t: 'Next 1' }, { v: '0.5', t: 'Next 0.5' }, { v: '0.1', t: 'Next 0.1' }, { v: '0', t: 'Do not round' }] });
  dimSel.input.addEventListener('change', () => { s.dimRound = dimSel.get(); draw(); });
  stepSel.input.addEventListener('change', () => { s.step = stepSel.get(); draw(); });
  const rateLabel = () => `Your rate per billable ${s.mass} (optional)`;
  const rateF = field({ label: rateLabel(), value: s.rate, inputmode: 'decimal' });
  rateF.input.addEventListener('input', () => { s.rate = rateF.get(); later(); });
  const curSel = select({ label: 'Currency', value: s.cur, choices: CURRENCIES.map(c => ({ v: c, t: c })) });
  curSel.input.addEventListener('change', () => { s.cur = curSel.get(); draw(); });

  // CSV import
  const importCSV = async ([file]) => {
    csvMsg.textContent = '';
    try {
      if (/\.xlsx?$/i.test(file.name)) throw Object.assign(new Error('Excel files are not supported. Save the sheet as CSV and upload that.'), { user: true });
      const { headers, rows: data } = csvObjects(await readText(file, 2));
      const find = re => headers.find(x => re.test(x));
      const K = { name: find(/name|sku|item|parcel/i), l: find(/^l(ength)?\b/i), w: find(/^w(idth)?\b(?!.*eight)/i), h: find(/^h(eight)?\b/i), wt: find(/weight|^wt\b/i), qty: find(/qty|quantity|count/i) };
      if (!K.l || !K.w || !K.h || !K.wt) throw Object.assign(new Error('The CSV needs columns named Length, Width, Height and Weight. Name and Quantity are optional.'), { user: true });
      const got = data.map(d => ({ name: (d[K.name] || '').slice(0, 40), l: d[K.l], w: d[K.w], h: d[K.h], wt: d[K.wt], qty: d[K.qty] || '1' })).filter(r => [r.l, r.w, r.h, r.wt].every(v => num(v) > 0));
      if (!got.length) throw Object.assign(new Error('No rows with all three sides and a weight were found in that file.'), { user: true });
      s.rows = got.slice(0, 200); s.sel = 0; renderRows(); draw();
      announce(`${s.rows.length} parcels imported, in ${s.len} and ${s.mass}.`);
      if (got.length > 200) csvMsg.textContent = `The first 200 of ${got.length} rows were imported.`;
    } catch (e) { csvMsg.textContent = e.user ? e.message : 'That file could not be read. Save it as CSV and try again.'; }
  };
  const drop = fileDrop({ title: 'Import parcels from CSV', hint: 'Columns: Name, Length, Width, Height, Weight, Quantity. Values are read in the units chosen above.', accept: '.csv,.txt,text/csv', onFiles: importCSV, button: 'Choose CSV' });

  const resultRows = () => {
    const done = rows().filter(x => x.c), p = preset(s);
    return [['Parcel', `Length (${s.len})`, `Width (${s.len})`, `Height (${s.len})`, 'Quantity', `Actual (${u()})`, `Dimensional (${u()})`, `Billable each (${u()})`, `Billable total (${u()})`, 'Divisor setting', 'Divisor'],
      ...done.map(x => [x.name, x.r.l, x.r.w, x.r.h, x.c.qty, +x.c.actual.toFixed(2), +x.c.dim.toFixed(2), +x.c.bill.toFixed(2), +(x.c.bill * x.c.qty).toFixed(2), p.name, x.c.div])];
  };
  const copy = h('button', { class: 'btn btn-primary', type: 'button' }, icon('copy', 'sm'), h('span', {}, 'Copy results'));
  copy.addEventListener('click', async () => {
    const r = resultRows(); if (r.length < 2) return announce('Enter a parcel first.');
    const text = r[0].length && r.slice(1).map(v => `${v[0]}: ${v[1]} x ${v[2]} x ${v[3]} ${s.len}, qty ${v[4]}, actual ${v[5]} ${u()}, dimensional ${v[6]} ${u()}, billable ${v[7]} ${u()}`).join('\n') + `\nDivisor ${r[1][10]} (${r[1][9]} setting, confirm with your carrier)`;
    const ok = await copyText(text); copy.lastChild.textContent = ok ? 'Copied' : 'Copy failed'; announce(ok ? 'Results copied.' : 'Could not copy. Use Download CSV instead.');
    setTimeout(() => { copy.lastChild.textContent = 'Copy results'; }, 1800);
  });
  const csvBtn = h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { const r = resultRows(); if (r.length < 2) return announce('Enter a parcel first.'); saveBlob(csvBlob(r), 'dimensional-weight.csv'); } }, icon('download', 'sm'), 'Download CSV');

  const sample = h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { s.rows = SAMPLE.map(r => ({ ...r })); if (s.len === 'cm') convert(['l', 'w', 'h'], IN_CM); if (s.mass === 'kg') convert(['wt'], LB_KG); s.sel = 0; renderRows(); draw(); announce('Sample parcels loaded.'); } }, 'Load sample data');
  const clear = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { if (!confirm('Remove every parcel?')) return; s.rows = [blankRow()]; s.sel = 0; renderRows(); draw(); } }, 'Clear parcels');

  syncDiv(); renderRows();
  container.replaceChildren(h('div', { class: 'pre pre-dimw' },
    h('div', { class: 'pre-start' }, sample, clear),
    h('div', { class: 'bz-grid' },
      h('div', { class: 'bz-form' },
        panel('Carrier and units', h('div', { class: 'bz-2' }, lenSeg.el, massSeg.el), h('div', { class: 'bz-2' }, carrier.el, divF.el), divNote, reset,
          h('div', { class: 'bz-2' }, dimSel.el, stepSel.el)),
        panel('Parcels', list, add, h('div', { class: 'bz-2' }, rateF.el, curSel.el), drop, csvMsg)),
      h('div', { class: 'bz-side' },
        h('section', { class: 'card panel bz-preview', 'aria-label': 'Result' }, picker, head, stage, cuts))),
    h('section', { class: 'card panel pre-wide', 'aria-label': 'All parcels' }, h('h2', {}, 'All parcels'), totals, h('h2', {}, 'Same parcels under other divisors'), compare, h('div', { class: 'pre-actions' }, copy, csvBtn))));
  draw();
}
