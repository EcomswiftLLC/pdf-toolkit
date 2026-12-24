// Developer tools. They have their own file, js/element.dev.bundle.js; the hub only lists them.
import { registerIcons } from '../core.js';
import { mountCookies } from './dev/cookie-editor.js';
import { mountJson } from './dev/json-formatter.js';
import { mountJsonCsv } from './dev/json-to-csv-converter.js';
import { mountJwt } from './dev/jwt-decoder.js';
import { mountBase64 } from './dev/base64-encoder-decoder.js';
import { mountUrl } from './dev/url-encoder-decoder.js';
import { mountTimestamp } from './dev/unix-timestamp-converter.js';
import { mountHash } from './dev/hash-generator.js';

registerIcons({
  cookie: '<path d="M12 3a9 9 0 1 0 9 9 3.500 3.500 0 0 1-4-3.500A3.500 3.500 0 0 1 12 5z"/><path d="M8.500 10h.01M8 15h.01M12.500 13h.01M14.500 17h.01"/>',
  json: '<path d="M9 4H8a2 2 0 0 0-2 2v3.500A2.500 2.500 0 0 1 3.500 12 2.500 2.500 0 0 1 6 14.500V18a2 2 0 0 0 2 2h1M15 4h1a2 2 0 0 1 2 2v3.500a2.500 2.500 0 0 0 2.500 2.500 2.500 2.500 0 0 0-2.500 2.500V18a2 2 0 0 1-2 2h-1"/>',
  jsoncsv: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.500h18M3 14.500h18M9 4v16M15 4v16"/>',
  jwt: '<circle cx="8" cy="15" r="4.500"/><path d="m11.500 11.500 8-8M16 7l3 3M13.500 9.500l2 2"/>',
  base64: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7.500 9.500v5M11 9.500h2.500v5H11zM17 9.500v5"/>',
  urlenc: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>',
  timestamp: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>',
  hash: '<path d="M9 4 7 20M17 4l-2 16M4.500 9h16M3.500 15h16"/>',
});

const tool = (slug, name, blurb, keywords, icon, mount) => ({ id: slug, slug, name, blurb, keywords, icon, kind: 'live', mount(container, ctx) { return mount(container, { slug, gate: ctx && ctx.gate }); } });

export const DEV_TOOLS = [
  tool('cookie-editor', 'Cookie Editor and Converter', 'Edit exported cookies and convert JSON, cookies.txt and header strings.', 'cookie editor online cookie converter netscape cookies txt json to netscape header string set-cookie', 'cookie', mountCookies),
  tool('json-formatter', 'JSON Formatter', 'Format, validate, repair, minify and browse JSON.', 'json formatter validator beautifier viewer minify json lint tree pretty print', 'json', mountJson),
  tool('json-to-csv-converter', 'JSON to CSV Converter', 'Turn JSON into a CSV table, or a CSV file into JSON.', 'json to csv converter csv to json excel flatten nested json table', 'jsoncsv', mountJsonCsv),
  tool('jwt-decoder', 'JWT Decoder', 'Read a token, see when it expires and check its signature.', 'jwt decoder json web token verify signature hs256 rs256 claims expiry', 'jwt', mountJwt),
  tool('base64-encoder-decoder', 'Base64 Encoder and Decoder', 'Encode or decode Base64 text and files.', 'base64 decode encode online text file image base64url data uri', 'base64', mountBase64),
  tool('url-encoder-decoder', 'URL Encoder and Decoder', 'Encode or decode links and edit their parameters.', 'url encoder decoder percent encoding query string parser parameters', 'urlenc', mountUrl),
  tool('unix-timestamp-converter', 'Unix Timestamp Converter', 'Convert epoch time to a date, or a date to epoch time.', 'unix timestamp converter epoch time milliseconds utc discord timestamp', 'timestamp', mountTimestamp),
  tool('hash-generator', 'Hash Generator', 'Create MD5, SHA-1, SHA-256 and SHA-512 hashes of text or files.', 'hash generator sha256 md5 sha512 checksum file hmac compare', 'hash', mountHash),
];
