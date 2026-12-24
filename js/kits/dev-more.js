// DEV_MORE: tools listed in the hub from here; their code lives in js/kits/dev/ and loads from its own bundle.
import { registerIcons } from '../core.js';
import { mount as m0 } from './dev/regex-tester.js';
import { mount as m1 } from './dev/sql-formatter.js';
import { mount as m2 } from './dev/html-formatter.js';
import { mount as m3 } from './dev/cron-expression-generator.js';
import { mount as m4 } from './dev/markdown-to-html-converter.js';
import { mount as m5 } from './dev/password-generator.js';

registerIcons({
  'x-regex-tester': '<path d="M12 4v8M8.500 6l7 4M15.500 6l-7 4"/><path d="M5 18h.01M9 18h10"/>',
  'x-sql-formatter': '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3"/>',
  'x-html-formatter': '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
  'x-cron-expression-generator': '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  'x-markdown-to-html-converter': '<rect x="2.500" y="5" width="19" height="14" rx="2"/><path d="M6 15V9l3 3.500L12 9v6M17 9v6M14.500 12.500 17 15l2.500-2.500"/>',
  'x-password-generator': '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.500v2.500"/>',
});

const tool = (slug, name, blurb, keywords, mount) => ({ id: slug, slug, name, blurb, keywords, icon: 'x-' + slug, kind: 'live', mount(container, ctx) { return mount(container, { slug, gate: ctx && ctx.gate }); } });
export const DEV_MORE = [
  tool('regex-tester', 'Regex Tester', 'Test a pattern live, see every match and read what it means.', 'regex tester regular expression javascript explain replace groups', m0),
  tool('sql-formatter', 'SQL Formatter', 'Make SQL readable for MySQL, PostgreSQL, SQL Server and more.', 'sql formatter beautifier minify mysql postgresql t-sql pretty print', m1),
  tool('html-formatter', 'HTML, CSS and XML Formatter', 'Tidy or minify HTML, CSS and XML and find unclosed tags.', 'html formatter css minifier xml formatter beautifier unclosed tags', m2),
  tool('cron-expression-generator', 'Cron Expression Generator', 'Build a cron schedule and see its next run times.', 'cron expression generator crontab generator next run quartz aws github actions', m3),
  tool('markdown-to-html-converter', 'Markdown to HTML Converter', 'Convert Markdown to clean HTML, or HTML back to Markdown.', 'markdown to html converter html to markdown preview table github', m4),
  tool('password-generator', 'Password Generator', 'Create strong passwords, passphrases, PINs and UUIDs.', 'password generator strong random passphrase pin uuid generator bulk', m5),
];
