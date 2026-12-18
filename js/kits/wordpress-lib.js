// Pure logic for the WordPress salt generator (tested in Node). Randomness comes from the caller (crypto.getRandomValues in the browser).
export const SALT_NAMES = ['AUTH_KEY', 'SECURE_AUTH_KEY', 'LOGGED_IN_KEY', 'NONCE_KEY', 'AUTH_SALT', 'SECURE_AUTH_SALT', 'LOGGED_IN_SALT', 'NONCE_SALT'];
// Letters, digits and punctuation. No quote marks, backslash or backtick, so a value is safe inside a single-quoted PHP string and a .env file.
export const SALT_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()-_[]{}<>~+=,.;:/?|';

// fill(Uint8Array) must fill the array with random bytes. Rejection sampling keeps every character equally likely.
export function makeValue(fill, length = 64, chars = SALT_CHARS) {
  const out = [], limit = 256 - (256 % chars.length), buf = new Uint8Array(length * 2);
  while (out.length < length) {
    fill(buf);
    for (let i = 0; i < buf.length && out.length < length; i++) if (buf[i] < limit) out.push(chars[buf[i] % chars.length]);
  }
  return out.join('');
}
export function makeSalts(fill, length = 64) {
  const n = Math.min(128, Math.max(32, Math.round(Number(length) || 64)));
  return SALT_NAMES.map(name => [name, makeValue(fill, n)]);
}
// format: 'php' (wp-config.php) or 'env'
export function formatSalts(list, format = 'php') {
  if (format === 'env') return list.map(([k, v]) => `${k}='${v}'`).join('\n');
  return list.map(([k, v]) => `define( '${k}', '${v}' );`.replace(`'${k}',`, `'${k}',`.padEnd(`'SECURE_AUTH_SALT',`.length + 1))).join('\n');
}

// ====================================================================== wp-config.php builder
const phpStr = v => "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
export const validPrefix = p => /^[A-Za-z][A-Za-z0-9_]{0,30}_$/.test(p);
export const validHost = h => /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(String(h || '').trim());
// o: dbName dbUser dbPass dbHost charset prefix salts[[k,v]] debug debugLog debugDisplay scriptDebug memory maxMemory disallowEdit disallowMods autoUpdate revisions trashDays forceSsl siteUrl disableCron
export function buildWpConfig(o) {
  const L = [], def = (k, v, raw) => L.push(`define( '${k}', ${raw ? v : phpStr(v)} );`), bool = b => (b ? 'true' : 'false');
  L.push('<?php', '/**', ' * WordPress configuration file, made with the free wp-config generator from Ecom Swift LLC.', ' * Upload it to the root folder of your site as wp-config.php.', ' */', '');
  L.push('// ** Database settings **');
  def('DB_NAME', o.dbName || 'database_name_here'); def('DB_USER', o.dbUser || 'username_here'); def('DB_PASSWORD', o.dbPass || 'password_here'); def('DB_HOST', o.dbHost || 'localhost');
  def('DB_CHARSET', o.charset || 'utf8mb4'); def('DB_COLLATE', '');
  L.push('', '// ** Authentication keys and salts **');
  for (const [k, v] of o.salts || []) def(k, v);
  L.push('', '// ** Table prefix **', `$table_prefix = ${phpStr(o.prefix || 'wp_')};`);
  const extra = [];
  if (o.siteUrl) { extra.push(`define( 'WP_HOME', ${phpStr(o.siteUrl)} );`, `define( 'WP_SITEURL', ${phpStr(o.siteUrl)} );`); }
  if (o.forceSsl) extra.push("define( 'FORCE_SSL_ADMIN', true );");
  if (o.memory) extra.push(`define( 'WP_MEMORY_LIMIT', ${phpStr(o.memory)} );`);
  if (o.maxMemory) extra.push(`define( 'WP_MAX_MEMORY_LIMIT', ${phpStr(o.maxMemory)} );`);
  if (o.revisions === 'off') extra.push("define( 'WP_POST_REVISIONS', false );"); else if (/^\d+$/.test(String(o.revisions || ''))) extra.push(`define( 'WP_POST_REVISIONS', ${Number(o.revisions)} );`);
  if (/^\d+$/.test(String(o.trashDays || ''))) extra.push(`define( 'EMPTY_TRASH_DAYS', ${Number(o.trashDays)} );`);
  if (o.disallowEdit) extra.push("define( 'DISALLOW_FILE_EDIT', true );");
  if (o.disallowMods) extra.push("define( 'DISALLOW_FILE_MODS', true );");
  if (o.autoUpdate === 'all') extra.push("define( 'WP_AUTO_UPDATE_CORE', true );"); else if (o.autoUpdate === 'minor') extra.push("define( 'WP_AUTO_UPDATE_CORE', 'minor' );"); else if (o.autoUpdate === 'off') extra.push("define( 'WP_AUTO_UPDATE_CORE', false );");
  if (o.disableCron) extra.push("define( 'DISABLE_WP_CRON', true );");
  if (extra.length) L.push('', '// ** Site settings **', ...extra);
  L.push('', '// ** Debugging **', `define( 'WP_DEBUG', ${bool(o.debug)} );`);
  if (o.debug) { L.push(`define( 'WP_DEBUG_LOG', ${bool(o.debugLog)} );`, `define( 'WP_DEBUG_DISPLAY', ${bool(o.debugDisplay)} );`); if (o.scriptDebug) L.push("define( 'SCRIPT_DEBUG', true );"); }
  L.push('', "/* That's all, stop editing! Happy publishing. */", '', "if ( ! defined( 'ABSPATH' ) ) {", "\tdefine( 'ABSPATH', __DIR__ . '/' );", '}', '', "require_once ABSPATH . 'wp-settings.php';", '');
  return L.join('\n');
}

// ====================================================================== .htaccess builder
// o: https www('none'|'www'|'bare') domain gzip cache headers blockXmlrpc protectFiles noIndexes noPhpUploads blockAuthor hotlink
export function buildHtaccess(o) {
  const out = [];
  const sec = (title, lines) => { out.push(`# ${title}`, ...lines, ''); };
  const d = String(o.domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
  const dre = d.replace(/\./g, '\\.');
  const redirects = [];
  if (o.https) redirects.push('RewriteCond %{HTTPS} off', 'RewriteCond %{HTTP:X-Forwarded-Proto} !https', 'RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]');
  if ((o.www === 'www' || o.www === 'bare') && d) {
    if (redirects.length) redirects.push('');
    if (o.www === 'www') redirects.push(`RewriteCond %{HTTP_HOST} ^${dre}$ [NC]`, `RewriteRule ^(.*)$ http${o.https ? 's' : ''}://www.${d}/$1 [L,R=301]`);
    else redirects.push(`RewriteCond %{HTTP_HOST} ^www\\.${dre}$ [NC]`, `RewriteRule ^(.*)$ http${o.https ? 's' : ''}://${d}/$1 [L,R=301]`);
  }
  if (redirects.length) sec('Redirect to one version of the site', ['<IfModule mod_rewrite.c>', 'RewriteEngine On', ...redirects, '</IfModule>']);
  if (o.protectFiles) sec('Protect sensitive files', ['<FilesMatch "^(wp-config\\.php|\\.htaccess|\\.htpasswd|readme\\.html|license\\.txt)$">', '  <IfModule mod_authz_core.c>', '    Require all denied', '  </IfModule>', '  <IfModule !mod_authz_core.c>', '    Order allow,deny', '    Deny from all', '  </IfModule>', '</FilesMatch>']);
  if (o.noIndexes) sec('Turn off folder listings', ['Options -Indexes']);
  if (o.blockXmlrpc) sec('Block XML-RPC', ['<Files xmlrpc.php>', '  <IfModule mod_authz_core.c>', '    Require all denied', '  </IfModule>', '  <IfModule !mod_authz_core.c>', '    Order allow,deny', '    Deny from all', '  </IfModule>', '</Files>']);
  if (o.blockAuthor) sec('Block author name scans', ['<IfModule mod_rewrite.c>', 'RewriteEngine On', 'RewriteCond %{QUERY_STRING} (^|&)author=\\d+ [NC]', 'RewriteRule ^ - [F]', '</IfModule>']);
  if (o.noPhpUploads) sec('Do not run PHP files in uploads', ['<IfModule mod_rewrite.c>', 'RewriteEngine On', 'RewriteRule ^wp-content/uploads/.*\\.(php|phtml|php[0-9]|phar)$ - [F,L,NC]', '</IfModule>']);
  if (o.hotlink && d) sec('Stop other sites hotlinking your images', ['<IfModule mod_rewrite.c>', 'RewriteEngine On', 'RewriteCond %{HTTP_REFERER} !^$', `RewriteCond %{HTTP_REFERER} !^https?://(www\\.)?${dre}/ [NC]`, 'RewriteRule \\.(jpe?g|png|gif|webp|avif)$ - [F,NC,L]', '</IfModule>']);
  if (o.headers) sec('Security headers', ['<IfModule mod_headers.c>', '  Header always set X-Content-Type-Options "nosniff"', '  Header always set X-Frame-Options "SAMEORIGIN"', '  Header always set Referrer-Policy "strict-origin-when-cross-origin"', ...(o.https ? ['  Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"'] : []), '</IfModule>']);
  if (o.gzip) sec('Compress text files', ['<IfModule mod_deflate.c>', '  AddOutputFilterByType DEFLATE text/html text/plain text/css text/xml application/xml application/xhtml+xml application/javascript text/javascript application/json image/svg+xml', '</IfModule>']);
  if (o.cache) sec('Let browsers keep static files', ['<IfModule mod_expires.c>', '  ExpiresActive On', '  ExpiresByType image/jpeg "access plus 1 year"', '  ExpiresByType image/png "access plus 1 year"', '  ExpiresByType image/webp "access plus 1 year"', '  ExpiresByType image/avif "access plus 1 year"', '  ExpiresByType image/svg+xml "access plus 1 year"', '  ExpiresByType font/woff2 "access plus 1 year"', '  ExpiresByType text/css "access plus 1 month"', '  ExpiresByType application/javascript "access plus 1 month"', '  ExpiresByType text/javascript "access plus 1 month"', '</IfModule>']);
  out.push('# BEGIN WordPress', '<IfModule mod_rewrite.c>', 'RewriteEngine On', 'RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]', 'RewriteBase /', 'RewriteRule ^index\\.php$ - [L]', 'RewriteCond %{REQUEST_FILENAME} !-f', 'RewriteCond %{REQUEST_FILENAME} !-d', 'RewriteRule . /index.php [L]', '</IfModule>', '# END WordPress', '');
  return out.join('\n');
}

// ====================================================================== robots.txt builder
export const AI_BOTS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'anthropic-ai', 'Google-Extended', 'CCBot', 'PerplexityBot', 'Bytespider', 'Applebot-Extended'];
// o: mode('standard'|'woocommerce'|'block-all') ajax search feeds ai sitemap
export function buildRobots(o) {
  const L = [];
  if (o.mode === 'block-all') { L.push('# Keep search engines out while the site is being built.', 'User-agent: *', 'Disallow: /', ''); return L.join('\n'); }
  L.push('User-agent: *');
  L.push('Disallow: /wp-admin/');
  if (o.ajax !== false) L.push('Allow: /wp-admin/admin-ajax.php');
  if (o.mode === 'woocommerce') L.push('Disallow: /cart/', 'Disallow: /checkout/', 'Disallow: /my-account/', 'Disallow: /*?add-to-cart=', 'Disallow: /*?orderby=', 'Disallow: /*?min_price=', 'Disallow: /*?max_price=');
  if (o.search) L.push('Disallow: /?s=', 'Disallow: /search/', 'Disallow: /*?s=');
  if (o.feeds) L.push('Disallow: /feed/', 'Disallow: /*/feed/', 'Disallow: /comments/feed/');
  L.push('');
  if (o.ai) for (const b of AI_BOTS) L.push(`User-agent: ${b}`, 'Disallow: /', '');
  const sm = String(o.sitemap || '').trim();
  if (sm) L.push(`Sitemap: ${sm}`, '');
  return L.join('\n');
}
export const validSitemapUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && /\.(xml|xml\.gz|txt)$/i.test(x.pathname); } catch (e) { return false; } };

// ====================================================================== serialized-safe search and replace
const utf8len = s => { let n = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c < 0x80) n += 1; else if (c < 0x800) n += 2; else if (c >= 0xD800 && c <= 0xDBFF) { n += 4; i++; } else n += 3; } return n; };
// Take `bytes` UTF-8 bytes from the start of s; returns the matching character count or -1 when it does not land on a character edge.
const charsForBytes = (s, bytes) => { let n = 0, i = 0; while (i < s.length && n < bytes) { const c = s.charCodeAt(i); if (c < 0x80) n += 1; else if (c < 0x800) n += 2; else if (c >= 0xD800 && c <= 0xDBFF) { n += 4; i++; } else n += 3; i++; } return n === bytes ? i : -1; };
// pairs: [[search, replace], ...]. Returns { text, count, fixed } where fixed = serialized strings whose length was recalculated.
export function replaceSerialized(text, pairs, opts = {}) {
  const list = pairs.filter(p => p[0] !== '');
  const flags = opts.caseInsensitive ? 'gi' : 'g';
  const res = list.map(([a, b]) => [new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags), b]);
  let count = 0, fixed = 0;
  const plain = t => { for (const [re, b] of res) t = t.replace(re, () => { count++; return b; }); return t; };
  const walk = str => {
    const re = /s:(\d+):"/g; let pos = 0, out = '', m;
    while ((m = re.exec(str))) {
      const start = m.index + m[0].length, n = charsForBytes(str.slice(start), Number(m[1]));
      if (n < 0 || str.slice(start + n, start + n + 2) !== '";') continue; // looks like text, not a serialized string
      out += plain(str.slice(pos, m.index));
      const inner = walk(str.slice(start, start + n));
      if (utf8len(inner) !== Number(m[1])) fixed++;
      out += `s:${utf8len(inner)}:"${inner}";`;
      pos = start + n + 2; re.lastIndex = pos;
    }
    return out + plain(str.slice(pos));
  };
  return { text: walk(text), count, fixed };
}
export const parsePairs = raw => String(raw || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => { const i = l.indexOf('=>'); return i < 0 ? null : [l.slice(0, i).trim(), l.slice(i + 2).trim()]; });
// Elementor, Gutenberg and many builders store addresses with escaped slashes inside JSON: http:\/\/site.com
export const withJsonEscaped = pairs => pairs.flatMap(([a, b]) => { const ea = a.replace(/\//g, '\\/'), eb = b.replace(/\//g, '\\/'); return ea !== a ? [[a, b], [ea, eb]] : [[a, b]]; });
