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
