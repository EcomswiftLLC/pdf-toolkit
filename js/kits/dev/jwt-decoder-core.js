// JSON Web Tokens: read, explain, check a signature (WebCrypto) and sign with HS keys. Nothing leaves the page.
import { jsonCore } from './json-formatter-core.js';
import { base64Core } from './base64-encoder-decoder-core.js';
const J = jsonCore(), B = base64Core(), utf8 = new TextEncoder();
const stop = (msg, hint, part) => { throw Object.assign(new Error(msg), { user: true, hint: hint || '', part }); };
export const b64url = b => B.encode(b, { url: true, pad: false });

export function cleanToken(raw) {
  let t = String(raw || '').trim().replace(/^\s*(?:-H\s*)?["']?\s*(?:proxy-)?authorization\s*[:=]\s*/i, '').replace(/^["']|["';,]+$/g, '').trim(); const bearer = /^bearer\s+/i.test(t);
  return { token: t.replace(/^bearer\s+/i, '').replace(/^["']|["']$/g, '').replace(/\s+/g, ''), bearer };
}
const NAMES = ['header', 'payload', 'signature'];
function part(text, i) {
  if (/[+/=]/.test(text)) stop(`The ${NAMES[i]} uses characters that are not allowed in a token (+, / or =).`, 'Tokens use the URL-safe Base64 alphabet with no padding.', i);
  const r = B.decode(text); if (!r.ok) stop(`The ${NAMES[i]} is not valid Base64URL. ${r.msg}`, `Look at character ${r.pos + 1} of that part. The token may have been cut when it was copied.`, i); return r.bytes;
}
function json(bytes, i) {
  let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { stop(`The ${NAMES[i]} does not hold readable text.`, 'Check that the whole token was copied.', i); }
  const r = J.process(t, { indent: 2 }); if (!r.ok) return { text: t, bad: `${r.error.msg} (line ${r.error.line}, column ${r.error.col})` }; return { text: r.out, data: JSON.parse(t), dup: r.dup.map(d => d.key), big: r.big };
}
// -> { token, parts, header, payload, headerText, payloadText, signature, encrypted, notes }
export function decodeToken(raw) {
  const { token, bearer } = cleanToken(raw); if (!token) stop('There is no token here yet.', 'Paste a JSON Web Token.');
  const parts = token.split('.'); if (parts.length !== 3 && parts.length !== 5) stop(parts.length === 1 ? 'This is not a JSON Web Token. A token has three parts joined by dots.' : `A token has three parts joined by dots. This has ${parts.length}.`, 'Copy the whole value, from the first letters (usually ey) to the end.');
  if (!parts[0]) stop('The header is empty.', 'Copy the whole token again.', 0);
  const h = json(part(parts[0], 0), 0); if (h.bad || !h.data || typeof h.data !== 'object' || Array.isArray(h.data)) stop('The header is not a JSON object.', h.bad || 'Check that the start of the token is not missing.', 0);
  const out = { token, parts, bearer, header: h.data, headerText: h.text, dup: [...h.dup], encrypted: parts.length === 5 };
  if (out.encrypted) return out;
  const p = json(part(parts[1], 1), 1); out.payloadText = p.text; out.payload = p.data && typeof p.data === 'object' && !Array.isArray(p.data) ? p.data : null; out.payloadBad = p.bad || ''; if (p.dup) out.dup.push(...p.dup);
  out.signature = parts[2] ? part(parts[2], 2) : new Uint8Array(0); return out;
}
export const CLAIMS = { iss: ['Issuer', 'Who created the token.'], sub: ['Subject', 'Who or what the token is about, often a user ID.'], aud: ['Audience', 'Who should accept the token.'], exp: ['Expires', 'The token must be refused from this time on.'], nbf: ['Not before', 'The token must be refused before this time.'], iat: ['Issued at', 'When the token was created.'], jti: ['Token ID', 'A unique ID, useful to block reuse.'],
  auth_time: ['Signed in at', 'When the person last signed in.'], azp: ['Authorized party', 'The app the token was issued to.'], client_id: ['Client ID', 'The app that asked for the token.'], scope: ['Scope', 'What the token allows.'], scp: ['Scope', 'What the token allows.'], nonce: ['Nonce', 'Ties the token to one sign-in request.'], acr: ['Sign-in level', 'How strong the sign-in was.'], amr: ['Sign-in methods', 'How the person signed in, such as a password or a code.'], at_hash: ['Access token hash', 'Links this ID token to an access token.'], sid: ['Session ID', 'The session the token belongs to.'], name: ['Name', 'Full name of the person.'], email: ['Email', 'Email address of the person.'], email_verified: ['Email verified', 'Whether the issuer confirmed the email address.'], roles: ['Roles', 'Roles given to the subject.'], role: ['Role', 'Role given to the subject.'], groups: ['Groups', 'Groups the subject belongs to.'], permissions: ['Permissions', 'Actions the token allows.'], preferred_username: ['Username', 'The name the person signs in with.'], tid: ['Tenant ID', 'The organization the token belongs to.'], org_id: ['Organization ID', 'The organization the token belongs to.'], locale: ['Language', 'Preferred language and region.'], picture: ['Picture', 'Link to a profile picture.'],
  alg: ['Algorithm', 'How the token was signed.'], typ: ['Type', 'What kind of token this is.'], kid: ['Key ID', 'Which key to use for checking.'], cty: ['Content type', 'What the payload holds.'], jku: ['Key set link', 'A link to keys. Never trust it without a list of allowed addresses.'], x5u: ['Certificate link', 'A link to a certificate. Never trust it without a list of allowed addresses.'], jwk: ['Embedded key', 'A key inside the token. Never trust it on its own.'], x5c: ['Certificate chain', 'Certificates inside the token.'], x5t: ['Certificate thumbprint', 'Identifies the certificate used.'], crit: ['Critical fields', 'Fields a reader must understand.'], enc: ['Content encryption', 'How the contents are encrypted.'] };
export const TIME_CLAIMS = ['exp', 'nbf', 'iat', 'auth_time', 'updated_at'];
// seconds to milliseconds; a value that is clearly in milliseconds is reported
export function timeOf(v) { if (typeof v !== 'number' || !Number.isFinite(v)) return null; const wrong = Math.abs(v) > 1e11; const ms = wrong ? v : v * 1000; return Math.abs(ms) > 8.64e15 ? null : { ms, wrong }; }
export function lifeStatus(p, now) { // -> [state, text]
  const e = p && timeOf(p.exp), n = p && timeOf(p.nbf); if (n && now < n.ms) return ['wait', 'Not valid yet']; if (!e) return ['open', p && p.exp !== undefined ? 'The expiry time is not a number' : 'No expiry time']; return now >= e.ms ? ['over', 'Expired'] : ['live', 'Not expired'];
}

// ---- keys ----
const HASH = { 256: 'SHA-256', 384: 'SHA-384', 512: 'SHA-512' }, CURVE = { ES256: 'P-256', ES384: 'P-384', ES512: 'P-521' };
export function secretBytes(text, format) {
  if (!text) stop('Enter the secret first.'); if (format === 'hex') { const t = text.replace(/[\s:]/g, ''); if (!/^([0-9a-f]{2})+$/i.test(t)) stop('The secret is not valid hexadecimal.', 'Use pairs of 0 to 9 and a to f.'); return Uint8Array.from(t.match(/../g), x => parseInt(x, 16)); }
  if (format === 'base64') { const r = B.decode(text); if (!r.ok) stop(`The secret is not valid Base64. ${r.msg}`, r.hint); return r.bytes; } return utf8.encode(text);
}
const hmacKey = (bytes, alg, use) => crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash: HASH[alg.slice(2)] }, false, [use]);
const len = n => (n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255]), tlv = (t, b) => Uint8Array.from([t, ...len(b.length), ...b]);
const read = (b, p) => { let n = b[p + 1], h = 2; if (n & 0x80) { const k = n & 0x7f; if (k > 3) stop('The key is damaged.', 'Copy it again.'); n = 0; for (let i = 0; i < k; i++) n = n << 8 | b[p + 2 + i]; h = 2 + k; } if (p + h + n > b.length) stop('The key is cut off.', 'Copy it again, including the BEGIN and END lines.'); return { tag: b[p], start: p + h, end: p + h + n }; };
export function pemToSpki(text) {
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text)) stop('This is a private key. It is not needed here.', 'Paste the public key. Never paste a private key into a website.');
  const m = /-----BEGIN ([A-Z0-9 ]+)-----([^-]*)-----END \1-----/.exec(text.replace(/\\n/g, '\n')); if (!m) stop('This is not a public key in PEM form.', 'It should start with -----BEGIN PUBLIC KEY-----. A JWK or JWKS in JSON form also works.');
  const r = B.decode(m[2]); if (!r.ok) stop('The key text is not valid Base64.', r.msg); const b = r.bytes;
  if (m[1] === 'PUBLIC KEY') return b;
  if (m[1] === 'RSA PUBLIC KEY') return tlv(0x30, [0x30, 0x0d, 6, 9, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 1, 1, 1, 5, 0, ...tlv(3, [0, ...b])]);
  if (/CERTIFICATE$/.test(m[1])) { const cert = read(b, 0), tbs = read(b, cert.start); let p = tbs.start, x = read(b, p); if (x.tag === 0xa0) p = x.end; for (let i = 0; i < 5; i++) p = read(b, p).end; const k = read(b, p); return b.slice(p, k.end); }
  stop(`A ${m[1].toLowerCase()} cannot be used here.`, 'Paste a public key, an RSA public key or a certificate.');
}
const algFor = a => (/^RS/.test(a) ? { name: 'RSASSA-PKCS1-v1_5', hash: HASH[a.slice(2)] } : /^PS/.test(a) ? { name: 'RSA-PSS', hash: HASH[a.slice(2)], saltLength: a.slice(2) / 8 } : /^ES/.test(a) ? { name: 'ECDSA', namedCurve: CURVE[a], hash: HASH[a.slice(2)] } : { name: 'Ed25519' });
const kty = a => (/^[RP]S/.test(a) ? 'RSA' : /^ES/.test(a) ? 'EC' : 'OKP');
export const kindOf = a => (/^HS(256|384|512)$/.test(a) ? 'secret' : /^([RPE]S(256|384|512)|EdDSA|Ed25519)$/.test(a) ? 'public' : a === 'none' ? 'none' : 'unknown');
// -> { ok: true|false, detail } or throws a message for the person
export async function verify(d, key, format) {
  const alg = d.header.alg, kind = kindOf(alg); if (d.encrypted) stop('This token is encrypted. Its signature cannot be checked here.'); if (kind === 'none') stop('This token has no signature to check.', 'Anyone could have written it.'); if (kind === 'unknown') stop(`The algorithm ${JSON.stringify(alg)} is not supported here.`, 'Supported: HS, RS, PS and ES with 256, 384 or 512, and EdDSA with Ed25519.');
  if (!d.signature.length) stop('The signature part is empty.', 'Copy the whole token, including everything after the second dot.');
  const data = utf8.encode(d.parts[0] + '.' + d.parts[1]);
  if (kind === 'secret') { const t = String(key || ''); if (/-----BEGIN/.test(t)) stop('This token uses a shared secret, not a public key.', 'If you expected a public key here, treat the token as suspicious: swapping the algorithm is a known attack.'); const s = secretBytes(t, format); return { ok: await crypto.subtle.verify('HMAC', await hmacKey(s, alg, 'verify'), d.signature, data), detail: `Checked with ${alg} and your secret.`, short: s.length < alg.slice(2) / 8 ? `The secret is ${s.length} bytes. ${alg} should use at least ${alg.slice(2) / 8} random bytes.` : '' }; }
  const t = String(key || '').trim(); if (!t) stop('Paste the public key first.'); const a = algFor(alg);
  const check = async k => crypto.subtle.verify(a.name === 'ECDSA' ? { name: a.name, hash: a.hash } : a.name === 'RSA-PSS' ? { name: a.name, saltLength: a.saltLength } : a.name, k, d.signature, data);
  const unsupported = () => { if (kty(alg) === 'OKP') stop('This browser cannot check EdDSA signatures.', 'Try a current version of Chrome, Edge, Firefox or Safari.'); };
  if (/^[[{]/.test(t)) {
    const r = J.process(t, { indent: 0, repair: false }); if (!r.ok) stop('The key is not valid JSON.', r.error.msg); const o = JSON.parse(t), list = Array.isArray(o) ? o : Array.isArray(o.keys) ? o.keys : [o]; if (list.some(k => k && (k.d || k.k))) stop(list.some(k => k && k.d) ? 'This JWK holds a private key. It is not needed here.' : 'This JWK holds a shared secret, but the token uses a public key.', 'Paste the public key only.');
    const fit = list.filter(k => k && k.kty === kty(alg) && (k.kty !== 'EC' || k.crv === CURVE[alg]) && (k.kty !== 'OKP' || k.crv === 'Ed25519')); if (!fit.length) stop(`No key here fits ${alg}.`, `${alg} needs a ${kty(alg) === 'EC' ? 'P-' + (alg === 'ES512' ? 521 : alg.slice(2)) + ' EC' : kty(alg) === 'RSA' ? 'RSA' : 'Ed25519'} key.`);
    const named = d.header.kid === undefined ? [] : fit.filter(k => k.kid === d.header.kid), use = named.length ? named : fit; let err = null, tried = 0;
    for (const k of use) { try { const c = await crypto.subtle.importKey('jwk', { kty: k.kty, n: k.n, e: k.e, crv: k.crv, x: k.x, y: k.y }, a, false, ['verify']); tried++; if (await check(c)) return { ok: true, detail: `Checked with ${alg} and ${k.kid ? 'key ' + JSON.stringify(k.kid) : 'your key'}.` }; } catch (e) { err = e; } }
    if (err && !tried) { unsupported(); stop('The key could not be read.', 'Check that the JWK is complete.'); } return { ok: false, detail: list.length > 1 ? (named.length ? `Checked with key ${JSON.stringify(d.header.kid)}.` : `No key has the ID in the token, so ${tried === 1 ? 'the one fitting key was' : `all ${tried} fitting keys were`} tried.`) : `Checked with ${alg} and your key.` };
  }
  const spki = pemToSpki(t); let k; try { k = await crypto.subtle.importKey('spki', spki, a, false, ['verify']); } catch (e) { unsupported(); stop(`This key does not fit ${alg}.`, `${alg} needs ${kty(alg) === 'RSA' ? 'an RSA' : 'a ' + (CURVE[alg] || 'Ed25519')} public key.`); }
  return { ok: await check(k), detail: `Checked with ${alg} and your public key.` };
}
export async function sign(headerText, payloadText, alg, secret, format) {
  const min = (t, name) => { const r = J.process(t, { indent: 0 }); if (!r.ok) stop(`The ${name} is not valid JSON. ${r.error.msg}`, `Line ${r.error.line}, column ${r.error.col}. ${r.error.hint}`); if (r.root.t !== 'object') stop(`The ${name} must be a JSON object.`, 'Put it inside { }.'); if (r.dupCount) stop(`The ${name} has the name ${JSON.stringify(r.dup[0].key)} twice.`, 'Remove one of them.'); return r.out; };
  let h = min(headerText, 'header'); const p = min(payloadText, 'payload'); if (JSON.parse(h).alg !== alg) h = JSON.stringify({ ...JSON.parse(h), alg }); const s = secretBytes(secret, format);
  const body = b64url(utf8.encode(h)) + '.' + b64url(utf8.encode(p)), sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(s, alg, 'sign'), utf8.encode(body)));
  return { token: body + '.' + b64url(sig), short: s.length < alg.slice(2) / 8 ? `The secret is ${s.length} bytes. ${alg} should use at least ${alg.slice(2) / 8} random bytes.` : '' };
}
