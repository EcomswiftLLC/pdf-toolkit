// String literals in seven languages. Shared by the regex tester and the SQL formatter.
export const LANGS = [{ v: 'js', t: 'JavaScript' }, { v: 'python', t: 'Python' }, { v: 'php', t: 'PHP' }, { v: 'java', t: 'Java' }, { v: 'csharp', t: 'C#' }, { v: 'go', t: 'Go' }, { v: 'ruby', t: 'Ruby' }];
const hex = (c, n) => c.toString(16).padStart(n, '0');
// quoted string with backslash escapes that JavaScript, Python, Java and Go all read the same way (control characters are written per language)
function quoted(s, lang) {
  let o = '"';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i], c = s.charCodeAt(i);
    if (ch === '"' || ch === '\\') o += '\\' + ch; else if (ch === '\n') o += '\\n'; else if (ch === '\r') o += '\\r'; else if (ch === '\t') o += '\\t';
    else if (c < 32 || c === 127) o += lang === 'java' ? '\\u' + hex(c, 4) : '\\x' + hex(c, 2);
    else if (c === 0x2028 || c === 0x2029 || c === 0xfeff) o += '\\u' + hex(c, 4);
    else o += ch;
  }
  return o + '"';
}
const joined = (s, lang, plus) => { const parts = s.split(/(?<=\n)/); return parts.length < 2 ? quoted(s, lang) : parts.map(p => quoted(p, lang)).join(plus); };
export function literal(lang, s) {
  const multi = s.includes('\n'), odd = /[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029\ufeff]/.test(s);
  if (lang === 'js') return multi && !odd ? '`' + s.replace(/[\\`]|\$(?=\{)/g, '\\$&') + '`' : quoted(s, 'js');
  if (lang === 'python') return multi && !odd ? '"""' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"""' : quoted(s, 'python');
  if (lang === 'php' || lang === 'ruby') return "'" + s.replace(/[\\']/g, '\\$&') + "'";
  if (lang === 'java') return joined(s, 'java', ' +\n    ');
  if (lang === 'csharp') return '@"' + s.replace(/"/g, '""') + '"';
  if (lang === 'go') return s.includes('`') || odd ? joined(s, 'go', ' +\n\t') : '`' + s + '`';
  return s;
}
// ---- small shared pieces of the letter c tools ----
export function paintInto(el, list, max = 120000) { // [class, text] pairs as spans, never as HTML
  const f = document.createDocumentFragment(); let n = 0; for (const [c, t] of list) { if (n > max) break; const s = t.length > max - n ? t.slice(0, max - n) : t; n += t.length; if (c) { const x = document.createElement('span'); x.className = c; x.textContent = s; f.append(x); } else f.append(s); } el.replaceChildren(f);
}
const h1 = (tag, cls, ...k) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...k.filter(x => x != null)); return e; };
// a list of findings; choosing one goes to its place in the input
export function findings(go) {
  const list = h1('ul', 'xc-find-l'), more = h1('p', 'dv-help'), el = h1('section', 'dv-card xc-findings', h1('h2', '', ''), list, more); el.hidden = true;
  return { el, set(title, l, total = l.length) { el.hidden = !l.length; el.setAttribute('aria-label', title); el.firstChild.textContent = title; list.replaceChildren(...l.slice(0, 60).map(p => { const b = h1('button', 'xc-find-b', h1('span', 'ln', `Line ${p.line}`), h1('span', '', p.msg)); b.type = 'button'; b.addEventListener('click', () => go(p)); return h1('li', p.kind === 'warn' || p.kept ? 'soft' : '', b); })); more.textContent = total > 60 ? `The first 60 of ${total.toLocaleString('en-US')} are listed.` : ''; more.hidden = total <= 60; } };
}
