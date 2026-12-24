// Shared pure parts of the crawl and share tools. Self-contained on purpose: engine() turns it into Worker source.
export function webCore() {
  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '\u00a9', reg: '\u00ae', trade: '\u2122', ndash: '\u2013', mdash: '\u2014', hellip: '\u2026', lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', middot: '\u00b7', bull: '\u2022', eacute: '\u00e9', euro: '\u20ac', pound: '\u00a3', laquo: '\u00ab', raquo: '\u00bb' };
  const decode = s => String(s).replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z][a-z0-9]{1,30});/gi, (m, e) => { if (e[0] === '#') { const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : '\ufffd'; } return Object.prototype.hasOwnProperty.call(NAMED, e) ? NAMED[e] : m; });
  const esc = s => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const ATTR = /([^\s=>"'\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  function attrsOf(s) { const o = {}; ATTR.lastIndex = 0; let m; while ((m = ATTR.exec(s))) { const k = m[1].toLowerCase(); if (!(k in o)) o[k] = decode(m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] || ''); } return o; }
  // Start tags with one of the given names, in order. Comments, scripts and styles are skipped. text: what follows up to the closing tag.
  function tags(html, names, opt) {
    const want = new Set(names), out = [], raw = (opt && opt.raw) || ['script', 'style', 'template', 'textarea']; let i = 0; const low = html.toLowerCase(), N = html.length;
    while ((i = html.indexOf('<', i)) >= 0) {
      if (html.startsWith('<!--', i)) { const e = html.indexOf('-->', i + 4); if (e < 0) break; i = e + 3; continue; }
      let e = i + 1; const c0 = html.charCodeAt(e) | 32; if (!(c0 >= 97 && c0 <= 122)) { i++; continue; }
      while (e < N && !/[\s\/>]/.test(html[e])) e++;
      const name = low.slice(i + 1, e), a0 = e; let q = '';
      for (; e < N; e++) { const c = html[e]; if (q) { if (c === q) q = ''; } else if ((c === '"' || c === "'") && html[e - 1] === '=') q = c; else if ((c === '"' || c === "'") && /=\s*$/.test(html.slice(Math.max(0, e - 8), e))) q = c; else if (c === '>') break; }
      if (e >= N) { i++; if (q) continue; break; }
      let text = '', next = e + 1;
      if (raw.includes(name)) { const c = low.indexOf('</' + name, next); if (c >= 0) next = c; }
      if (want.has(name)) { if (opt && opt.text && opt.text.includes(name)) { const c = low.indexOf('</' + name, e); text = c < 0 ? '' : decode(html.slice(e + 1, Math.min(c, e + 20001)).replace(/<!--[\s\S]*?-->|<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim(); } out.push({ name, attrs: attrsOf(html.slice(a0, e)), pos: i, end: e + 1, text }); }
      i = next;
    }
    return out;
  }
  const url = (s, base) => { try { const u = base ? new URL(s, base) : new URL(s); return u; } catch (e) { return null; } };
  function csv(text) {
    const s = text.replace(/^\ufeff/, ''), nl = s.search(/[\r\n]/), first = nl < 0 ? s : s.slice(0, nl), d = ['\t', ';', ','].map(c => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0], delim = d[1] > 1 ? d[0] : ',';
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"' && cell === '') q = true; else if (c === delim) { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); } return rows.filter(r => r.some(v => v.trim() !== ''));
  }
  const LANG = 'aa ab ae af ak am an ar as av ay az ba be bg bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu'.split(' ');
  const REG = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
  const SCRIPT = 'Arab Armn Beng Cans Cher Cyrl Deva Ethi Geor Grek Gujr Guru Hang Hans Hant Hebr Jpan Khmr Knda Kore Laoo Latn Mlym Mong Mymr Nkoo Orya Sinh Syrc Taml Telu Tfng Thaa Thai Tibt'.split(' ');
  const REGFIX = { UK: 'GB', EN: 'GB' }, AREA = { EU: 'the European Union', UN: 'the United Nations', AP: 'Asia Pacific', EA: 'a reserved code', XX: 'a placeholder' };
  const LFIX = { jp: 'ja', cn: 'zh', kr: 'ko', dk: 'da', cz: 'cs', gr: 'el', ua: 'uk', at: 'de-AT', us: 'en-US', gb: 'en-GB', au: 'en-AU', nz: 'en-NZ', mx: 'es-MX', ch: 'de-CH', iw: 'he', in: 'hi', ji: 'yi', vn: 'vi', ir: 'fa', il: 'he', pk: 'ur', rs: 'sr', eng: 'en', ger: 'de', deu: 'de', fra: 'fr', fre: 'fr', spa: 'es', ita: 'it', por: 'pt', jpn: 'ja', zho: 'zh', chi: 'zh', rus: 'ru' };
  const LOOK = { eu: ['Basque', 'There is no code for Europe. List the languages one by one'], se: ['Northern Sami', 'Swedish is sv'], br: ['Breton', 'Brazilian Portuguese is pt-BR'], be: ['Belarusian', 'For Belgium use nl-BE, fr-BE or de-BE'], ca: ['Catalan', 'For Canada use en-CA or fr-CA'], ch: ['Chamorro', 'For Switzerland use de-CH, fr-CH or it-CH'], uk: ['Ukrainian', 'For the United Kingdom use en-GB'], my: ['Burmese', 'Malay is ms'], kr: ['Kanuri', 'Korean is ko'], ie: ['Interlingue', 'For Ireland use en-IE'], sg: ['Sango', 'For Singapore use en-SG'], sa: ['Sanskrit', 'For Saudi Arabia use ar-SA'], ar: null };
  // -> { ok, code, level: '' | 'warn' | 'err', msg, fix }
  function hreflang(raw) {
    const s = String(raw || '').trim(), bad = (msg, fix) => ({ ok: false, code: s, level: 'err', msg, fix: fix || '' }); if (!s) return bad('The code is empty.');
    if (/^x-default$/i.test(s)) return { ok: true, code: 'x-default', level: '', msg: '', fix: '' };
    if (s.includes('_')) { const r = hreflang(s.replace(/_/g, '-')); return bad(`${s} uses an underscore. The parts are joined with a hyphen.`, r.ok ? r.code : r.fix); }
    const p = s.split('-'), l = p[0].toLowerCase(); if (!/^[a-z0-9]+(-[a-z0-9]+)*$/i.test(s)) return bad(`${s} has characters that do not belong in a language code.`);
    if (!LANG.includes(l)) { const f = LFIX[l]; if (p.length === 2 && REG.includes(p[0].toUpperCase()) && LANG.includes(p[1].toLowerCase())) return bad(`${s} is the wrong way round. The language comes first.`, p[1].toLowerCase() + '-' + p[0].toUpperCase()); if (p.length === 1 && REG.includes(s.toUpperCase())) return bad(`${s} is a country, and a country cannot stand alone.`, f); if (l.length === 3) return bad(`${p[0]} has three letters. Google supports the two-letter ISO 639-1 codes.`, f ? [f, ...p.slice(1)].join('-') : ''); return bad(`${p[0]} is not an ISO 639-1 language code.`, f && !f.includes('-') ? [f, ...p.slice(1)].join('-') : ''); }
    let i = 1, sc = '', rg = ''; if (p[i] && /^[a-z]{4}$/i.test(p[i])) { sc = p[i][0].toUpperCase() + p[i].slice(1).toLowerCase(); i++; if (!SCRIPT.includes(sc)) return bad(`${sc} is not a script code this tool knows, such as Hans, Hant, Latn or Cyrl.`); }
    if (p[i] !== undefined) { rg = p[i].toUpperCase(); i++; const pre = [l, sc].filter(Boolean).join('-'); if (rg === '419') return bad('419 (Latin America) is not supported by Google. Use es, or one code for each country.', 'es'); if (AREA[rg]) return bad(`${rg} is ${AREA[rg]}, not a country. Google ignores it.`, pre); if (REGFIX[rg]) return bad(`${rg} is not the country code. ${rg === 'UK' ? 'The United Kingdom is GB.' : ''}`.trim(), pre + '-' + REGFIX[rg]); if (!REG.includes(rg)) return bad(`${p[i - 1]} is not an ISO 3166-1 country code.`, pre); }
    if (p[i] !== undefined) return bad(`${s} has too many parts. Use a language, then a script or country.`, [l, sc, rg].filter(Boolean).join('-'));
    const code = [l, sc, rg].filter(Boolean).join('-'); let msg = '';
    if (l === 'es' && rg === 'LA') msg = 'es-LA means Spanish in Laos. For Latin America use es, or one code for each country.'; else if (!rg && !sc && LOOK[l]) msg = `${l} is ${LOOK[l][0]}. ${LOOK[l][1]}.`; else if (l === 'en' && rg === 'LA') msg = 'LA is Laos, not Latin America or Los Angeles.';
    return { ok: true, code, level: msg ? 'warn' : '', msg, fix: '' };
  }
  const w3date = s => { const m = /^(\d{4})(?:-(\d\d)(?:-(\d\d)(?:T(\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?(Z|[+-]\d\d:\d\d)?)?)?)?$/.exec(s); if (!m) return ''; if (m[2] && (+m[2] < 1 || +m[2] > 12)) return ''; if (m[3]) { const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); if (d.getUTCDate() !== +m[3]) return ''; } if (m[4] && (+m[4] > 23 || +m[5] > 59 || +(m[6] || 0) > 59)) return ''; return m[4] && !m[7] ? 'zone' : 'ok'; };
  const bytes = s => { let n = s.length; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c >= 0xd800 && c < 0xdc00) { n += 2; i++; } else if (c > 127) n += c > 2047 ? 2 : 1; } return n; };
  // Reads <url>/<sitemap> entries of a sitemap without a DOM, so it also runs in a Worker.
  const tagText = s => { const c = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(s); return (c ? c[1] : decode(s)).trim(); };
  function entries(xml, kind) {
    const out = [], re = kind === 'index' ? /<((?:[\w-]+:)?)sitemap(?:\s[^>]*)?>([\s\S]*?)<\/\1sitemap\s*>/g : /<((?:[\w-]+:)?)url(?:\s[^>]*)?>([\s\S]*?)<\/\1url\s*>/g; let m, line = 1, at = 0;
    while ((m = re.exec(xml))) {
      for (let i = xml.indexOf('\n', at); i >= 0 && i < m.index; i = xml.indexOf('\n', i + 1)) line++; at = m.index;
      const b = m[2].includes('<!--') ? m[2].replace(/<!--[\s\S]*?-->/g, '') : m[2], own = b.includes(':') ? b.replace(/<(image|video|news):([\w-]+)[^>]*>[\s\S]*?<\/\1:\2\s*>/g, '') : b, g = n => { const x = new RegExp('<(?:[\\w-]+:)?' + n + '(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?' + n + '\\s*>').exec(own); return x ? tagText(x[1]) : null; };
      const r = { line, loc: g('loc'), lastmod: g('lastmod'), changefreq: g('changefreq'), priority: g('priority'), images: [], alts: [] };
      if (b.includes('image:loc')) for (const x of b.matchAll(/<image:loc[^>]*>([\s\S]*?)<\/image:loc\s*>/g)) r.images.push(tagText(x[1]));
      if (/hreflang/i.test(b)) for (const t of tags(b, ['xhtml:link', 'link'])) if (t.attrs.hreflang !== undefined) r.alts.push({ code: t.attrs.hreflang, href: t.attrs.href || '' });
      out.push(r);
    }
    return out;
  }
  const slugName = u => { const x = url(u); if (!x) return u; const seg = x.pathname.split('/').filter(Boolean).pop(); if (!seg) return 'Home'; let s = seg; try { s = decodeURIComponent(seg); } catch (e) { /* keep */ } s = s.replace(/\.(html?|php|aspx?|md)$/i, '').replace(/[-_+]+/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1) : x.hostname; };
  return { decode, esc, tags, url, csv, hreflang, w3date, bytes, entries, slugName, LANG, REG, SCRIPT };
}
