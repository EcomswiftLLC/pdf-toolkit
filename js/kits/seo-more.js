// SEO_MORE: tools listed in the hub from here; their code lives in js/kits/seo/ and loads from its own bundle.
import { registerIcons } from '../core.js';
import { mount as m0 } from './seo/keyword-density-checker.js';
import { mount as m1 } from './seo/robots-txt-generator.js';
import { mount as m2 } from './seo/xml-sitemap-generator.js';
import { mount as m3 } from './seo/hreflang-tag-generator.js';
import { mount as m4 } from './seo/open-graph-preview.js';
import { mount as m5 } from './seo/meta-tag-analyzer.js';
import { mount as m6 } from './seo/keyword-clustering-tool.js';
import { mount as m7 } from './seo/keyword-combiner.js';
import { mount as m8 } from './seo/llms-txt-generator.js';
import { mount as m9 } from './seo/readability-checker.js';
import { mount as m10 } from './seo/search-console-analyzer.js';
import { mount as m11 } from './seo/google-review-link-generator.js';

registerIcons({
  'x-keyword-density-checker': '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  'x-robots-txt-generator': '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M9 17h6"/>',
  'x-xml-sitemap-generator': '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/>',
  'x-hreflang-tag-generator': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  'x-open-graph-preview': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 14h18M7 17h7"/>',
  'x-meta-tag-analyzer': '<path d="M4 6h10M4 11h7M4 16h5"/><circle cx="16" cy="15" r="4"/><path d="m19 18 2.500 2.500"/>',
  'x-keyword-clustering-tool': '<circle cx="7" cy="7" r="3"/><circle cx="17" cy="9" r="3"/><circle cx="10" cy="17" r="3"/><path d="M9.500 8l4.500.500M9 9.500l.500 4.500"/>',
  'x-keyword-combiner': '<path d="M4 6h4c5 0 5 12 10 12h2M4 18h4c5 0 5-12 10-12h2M17 3l3 3-3 3M17 15l3 3-3 3"/>',
  'x-llms-txt-generator': '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h4"/>',
  'x-readability-checker': '<path d="M12 6c-2-1.500-5-2-8-2v14c3 0 6 .500 8 2 2-1.500 5-2 8-2V4c-3 0-6 .500-8 2zM12 6v14"/>',
  'x-search-console-analyzer': '<path d="M3 20h18M5 16l5-6 4 3 6-8"/><path d="M16 5h4v4"/>',
  'x-google-review-link-generator': '<path d="m12 3 2.700 5.600 6.300.900-4.500 4.300 1 6.200-5.500-2.900L6.500 20l1-6.200L3 9.500l6.300-.900z"/>',
});

const tool = (slug, name, blurb, keywords, mount) => ({ id: slug, slug, name, blurb, keywords, icon: 'x-' + slug, kind: 'live', mount(container, ctx) { return mount(container, { slug, gate: ctx && ctx.gate }); } });
export const SEO_MORE = [
  tool('keyword-density-checker', 'Keyword Density Checker', 'Count words and phrases in any text or page code.', 'keyword density checker word frequency phrase count seo content analysis stop words', m0),
  tool('robots-txt-generator', 'Robots.txt Generator and Tester', 'Build a robots.txt file and test which pages it blocks.', 'robots txt generator tester validator crawl block ai bots sitemap disallow', m1),
  tool('xml-sitemap-generator', 'XML Sitemap Generator', 'Turn a list of links into a sitemap, or check one you have.', 'xml sitemap generator validator google sitemap index image sitemap url list', m2),
  tool('hreflang-tag-generator', 'Hreflang Tag Generator', 'Create and check hreflang tags for languages and countries.', 'hreflang tag generator checker international seo x-default language country', m3),
  tool('open-graph-preview', 'Open Graph Preview and Generator', 'See how a link looks when shared, and copy the tags.', 'open graph preview generator og tags facebook linkedin x twitter card whatsapp share image', m4),
  tool('meta-tag-analyzer', 'Meta Tag Analyzer', 'Check a page\u2019s titles, headings, links and tags from its code.', 'meta tag analyzer heading checker canonical checker on page seo html title description alt text', m5),
  tool('keyword-clustering-tool', 'Keyword Clustering Tool', 'Group a long keyword list into topics and pages.', 'keyword clustering tool keyword grouping topic clusters search intent csv', m6),
  tool('keyword-combiner', 'Keyword Combiner', 'Mix word lists into every useful keyword combination.', 'keyword combiner mixer merge words keyword generator google ads match types local keywords', m7),
  tool('llms-txt-generator', 'LLMs.txt Generator', 'Create an llms.txt file that points AI tools to your key pages.', 'llms.txt generator validator ai search llm txt file markdown', m8),
  tool('readability-checker', 'Readability Checker', 'Score text by grade level and find sentences to simplify.', 'readability checker flesch kincaid grade level reading ease gunning fog smog', m9),
  tool('search-console-analyzer', 'Search Console Analyzer', 'Find quick wins in a Google Search Console export.', 'google search console analysis export csv striking distance low ctr cannibalization query report', m10),
  tool('google-review-link-generator', 'Google Review Link Generator', 'Make a direct review link, QR code and printable card.', 'google review link generator place id qr code review card local seo', m11),
];
