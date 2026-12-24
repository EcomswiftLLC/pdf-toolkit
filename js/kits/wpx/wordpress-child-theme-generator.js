// WordPress child theme generator: settings on the left, the theme as WordPress will show it on the right, files below.
import { h, icon, root, card, more, bind, grid, help, btn, explorer, checksBox, steps, resetBtn, settings, debounce, textarea, status, announce, opts } from './xw-ui.js';
import { PARENTS, CSS_MODES, TEMPLATES, BLOCK_TEMPLATES, PARTS, defaults, folderOf, tdOf, detect, check, build } from './wordpress-child-theme-generator-core.js';
import { VERS, PHPV, cmt } from './xw-php.js';

const KEEP = ['minWp', 'minPhp', 'accent', 'style', 'customCss', 'customJs', 'editor', 'langs'];
export function mount(container, { slug }) {
  const mem = settings(slug, Object.fromEntries(KEEP.map(k => [k, defaults()[k]]))), start = () => ({ ...defaults(), ...Object.fromEntries(KEEP.map(k => [k, mem[k]])) });
  let s = start(), logo = null, custom = false, bigBtn = null;
  const form = h('div', { class: 'xw-form' }), shot = h('canvas', { width: 1200, height: 900, class: 'xw-shot', role: 'img' }), tName = h('strong'), tMeta = h('span', { class: 'dv-help' }), ck = checksBox('Ready to install.');
  const ex = explorer({ title: 'Theme files', rootName: () => folderOf(s), zipName: () => folderOf(s) + '.zip', zipLabel: 'Download theme ZIP' });
  const png = c => new Promise(r => c.toBlob(r, 'image/png'));
  const why = h('p', { class: 'xw-why' });

  function run() {
    mem.save(Object.fromEntries(KEEP.map(k => [k, s[k]]))); drawShot(shot, s); shot.setAttribute('aria-label', `Screenshot picture for ${s.name || 'the theme'}`);
    tName.textContent = s.name || 'Unnamed theme'; tMeta.textContent = `Version ${s.version || '1.0.0'}, child of ${s.parentName || s.parent}`;
    const list = check(s); ck.set(list); ex.zip.disabled = list.some(x => x.k === 'err'); if (bigBtn) bigBtn.disabled = ex.zip.disabled;
    const files = build(s); files.splice(2, 0, { path: 'screenshot.png', blob: () => png(shot), note: 'The picture WordPress shows on the Themes screen' });
    if (s.login) files.push({ path: 'assets/images/login-logo.png', blob: async () => logo || png(initials(s)), note: 'Login logo' });
    ex.set(files); why.replaceChildren(h('strong', {}, 'What this means: '), CSS_MODES.find(m => m[0] === s.css)[2]);
  }
  const soon = debounce(run, 90);
  function usePick(v) { custom = v === ''; const p = PARENTS.find(x => x[0] === v), old = s.parentName; s.pick = v; if (p) { Object.assign(s, { parent: p[0], parentName: p[1], css: p[2], block: !!p[3] }); if (!s.name || s.name === old + ' Child') s.name = p[1] + ' Child'; if (!s.description || s.description === `A child theme of ${old}.`) s.description = `A child theme of ${p[1]}.`; } else Object.assign(s, { parent: '', parentName: '', css: 'own' }); draw(); if (custom) form.querySelector('input.mono').focus(); }
  function draw() {
    const b = bind(s, k => { if (k === 'pick') return usePick(s.pick); if (k === 'parent') s.parentName = s.parent; if (k === 'block') draw(); else soon(); });
    const det = textarea({ label: 'functions.php of the parent theme', rows: 5, mono: true, nowrap: true, spellcheck: false, placeholder: 'Appearance > Theme File Editor > functions.php' }), dst = status();
    const up = h('input', { type: 'file', class: 'sr', accept: 'image/png,image/jpeg,image/webp', tabindex: '-1', 'aria-hidden': 'true' }), lst = status();
    up.addEventListener('change', async () => { const f = up.files[0]; up.value = ''; if (!f) return; try { const bm = await createImageBitmap(f), k = Math.min(1, 640 / bm.width, 320 / bm.height), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(bm.width * k)), height: Math.max(1, Math.round(bm.height * k)) }); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); logo = await png(c); s.logoName = f.name; lst.set('ok', `${f.name} will be the login logo.`); run(); } catch (e) { lst.set('err', 'That picture could not be opened. Use PNG, JPG or WebP.'); } });
    form.replaceChildren(
      card('Parent theme', b.pick('pick', 'Theme you want to change', [...PARENTS.map(p => [p[0], p[1]]), ['', 'Another theme']]),
        custom ? h('div', { class: 'dv-stack' }, b.text('parent', 'Parent folder name', { code: 1, placeholder: 'theme-folder', help: 'Exactly as in wp-content/themes, with the same capital letters.' })) : help('Folder: ', h('code', { class: 'xw-c' }, s.parent), '. The Template line in style.css must match it exactly.'),
        b.seg('block', 'Kind of theme', [['true', 'Block theme'], ['false', 'Classic theme']], { onInput: v => { s.block = v === 'true'; draw(); }, help: s.block ? 'Edited under Appearance > Editor. Gets theme.json, templates and parts.' : 'Edited in the Customizer. Uses PHP templates.' }),
        b.pick('css', 'What CSS does the parent load?', CSS_MODES.map(m => [m[0], m[1]])), why,
        h('details', { class: 'xw-inl' }, h('summary', {}, 'Not sure? Read it from the parent\u2019s functions.php'), h('div', { class: 'dv-stack' }, det.el, h('div', { class: 'dv-acts' }, btn('Find out', () => { if (!det.get().trim()) { dst.set('err', 'Paste the file first.'); return; } const m = detect(det.get()); s.css = m; draw(); announce(`Set to: ${CSS_MODES.find(x => x[0] === m)[1]}.`); form.querySelectorAll('select')[1].focus(); }, 'search')), dst.el, help('Some themes load CSS from other files, so check the result on your site.')))),
      card('Details', b.text('name', 'Child theme name'), grid(b.text('author', 'Author', { placeholder: 'Your name or company' }), b.text('version', 'Version', { code: 1 })), b.area('description', 'Description', { rows: 2 }),
        h('details', { class: 'xw-inl' }, h('summary', {}, 'Folder, links and requirements'), h('div', { class: 'dv-stack' }, grid(b.text('folder', 'Folder name', { code: 1, placeholder: folderOf({ ...s, folder: '' }) }), b.text('td', 'Text domain', { code: 1, placeholder: tdOf({ ...s, td: '' }) })), grid(b.text('uri', 'Theme link', { placeholder: 'https://example.com' }), b.text('authorUri', 'Author link', { placeholder: 'https://example.com' })), grid(b.pick('minWp', 'Oldest WordPress', VERS), b.pick('minPhp', 'Oldest PHP', PHPV))))),
      card('Extras', h('div', { class: 'xw-ticks' }, b.tick('customCss', 'Separate CSS file', 'assets/css/custom.css'), b.tick('customJs', 'JavaScript file', 'assets/js/custom.js, loaded with defer'), b.tick('editor', 'Editor styles', 'CSS that applies inside the editor'), b.tick('langs', 'Translations folder', 'Loads files from languages/'), b.tick('woo', 'WooCommerce folder', 'For changed shop templates'), b.tick('login', 'Login page logo', 'Replaces the WordPress logo')),
        s.login ? h('div', { class: 'dv-acts' }, btn('Choose logo image', () => up.click(), 'upload'), up, lst.el) : null,
        s.block ? [b.set('blockTemplates', 'Templates to replace', BLOCK_TEMPLATES), b.set('parts', 'Template parts to replace', PARTS), help('Each one you tick replaces the parent\u2019s version with a plain starter, so tick only what you will design yourself.')] : [b.set('templates', 'PHP templates to override', TEMPLATES), help('Each file first shows the parent\u2019s template, so the site keeps working until you change it.')]),
      card('Screenshot', grid(b.pick('style', 'Pattern', [['arcs', 'Arcs'], ['bands', 'Bands'], ['grid', 'Tiles']]), h('div', { class: 'opt lt-field' }, h('label', { class: 't', for: 'ct-acc' }, 'Color'), (() => { const i = h('input', { type: 'color', id: 'ct-acc', class: 'field xw-color', value: s.accent }); i.addEventListener('input', () => { s.accent = i.value; soon(); }); return i; })()))),
      h('div', { class: 'dv-acts' }, resetBtn(() => { s = start(); custom = false; logo = null; draw(); announce('Form reset.'); })));
    // the switch depends on login being on or off
    form.querySelectorAll('.xw-ticks input').forEach((i, n) => { if (n === 5) i.addEventListener('change', () => { draw(); form.querySelectorAll('.xw-ticks input')[5].focus(); }); });
    run();
  }
  const big = btn('Download theme ZIP', () => ex.zip.click(), 'download', 'btn btn-primary'); bigBtn = big;
  const side = h('aside', { class: 'xw-side' }, h('figure', { class: 'xw-theme' }, shot, h('figcaption', {}, tName, tMeta)), ck.el, big);
  root(container, h('div', { class: 'xw-split' }, form, side), ex.el,
    steps('Install it', [['Keep the parent theme installed. A child theme cannot run without it.'], ['Go to Appearance > Themes > Add New Theme > Upload Theme and choose the ZIP.'], ['Use ', h('strong', {}, 'Live Preview'), ' first, then press Activate.'], ['Open your site and check that the styles look right. If not, change the answer to "What CSS does the parent load?" and upload again.']]),
    h('section', { class: 'dv-note warn', 'aria-label': 'Before you activate' }, icon('alert', 'sm'), h('div', {}, h('h3', {}, 'Customizer settings do not move with you'), h('p', {}, 'WordPress stores Customizer choices, Additional CSS and menu locations per theme. After you activate the child theme they can look empty. They are still saved for the parent theme. Export them from the parent first if it has an export option, or set them again. In block themes, templates and styles changed in the Site Editor also belong to the parent.'))));
  draw(); if (document.fonts) document.fonts.load('700 78px "Schibsted Grotesk"').then(() => drawShot(shot, s)).catch(() => { /* the system face is used */ });
}

const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (c, d, k) => { const a = rgb(c), b = rgb(d); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`; };
function drawShot(c, s) { // 1200 x 900, no logo: a quiet pattern in one colour and the theme name
  const g = c.getContext('2d'), W = 1200, H = 900, A = s.accent, paper = mix(A, '#ffffff', .93), soft = mix(A, '#ffffff', .72), mid = mix(A, '#ffffff', .4);
  g.fillStyle = paper; g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.rect(560, 0, 640, H); g.clip();
  if (s.style === 'bands') { for (let i = 0; i < 9; i++) { g.fillStyle = [A, soft, mid][i % 3]; g.save(); g.translate(560 + i * 92, H); g.transform(1, 0, -.32, 1, 0, 0); g.fillRect(0, -H * (0.35 + ((i * 37) % 60) / 100), 62, H); g.restore(); } }
  else if (s.style === 'grid') { for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) { g.fillStyle = [soft, A, mid, soft, paper][(x * 3 + y * 7 + x * y) % 5]; const X = 580 + x * 124, Y = 90 + y * 124; if ((x + y) % 3) g.fillRect(X, Y, 110, 110); else { g.beginPath(); g.arc(X + 55, Y + 55, 55, 0, 7); g.fill(); } } }
  else { for (let i = 7; i > 0; i--) { g.fillStyle = [A, paper, mid, paper, soft, paper, soft][7 - i]; g.beginPath(); g.arc(1200, 900, i * 92, 0, 7); g.fill(); } g.fillStyle = mid; g.beginPath(); g.arc(800, 210, 74, 0, 7); g.fill(); }
  g.restore();
  const F = (n, w) => `${w} ${n}px "Schibsted Grotesk","Segoe UI",sans-serif`, name = cmt(s.name) || 'Child theme'; let size = 78, lines;
  const wrap = () => { const o = []; let l = ''; for (const w of name.split(/\s+/)) { const t = l ? l + ' ' + w : w; if (g.measureText(t).width > 500 && l) { o.push(l); l = w; } else l = t; } o.push(l); return o; };
  do { g.font = F(size, 700); lines = wrap(); size -= 4; } while ((lines.length > 4 || lines.some(l => g.measureText(l).width > 510)) && size > 26);
  g.fillStyle = mix(A, '#0d1020', .55); g.textBaseline = 'alphabetic'; lines.slice(0, 5).forEach((l, i) => g.fillText(l, 80, 470 + (i - (lines.length - 1) / 2) * size * 1.12)); g.fillStyle = A; g.fillRect(80, 780, 72, 8);
}
function initials(s) { const c = Object.assign(document.createElement('canvas'), { width: 384, height: 192 }), g = c.getContext('2d'); g.fillStyle = s.accent; g.beginPath(); g.arc(192, 96, 90, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 78px "Schibsted Grotesk","Segoe UI",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText([...cmt(s.name)].length ? cmt(s.name).split(/\s+/).slice(0, 2).map(w => [...w][0].toUpperCase()).join('') : 'CT', 192, 102); return c; }
