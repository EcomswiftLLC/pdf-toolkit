// Writing tools: spelling, rewriting, summaries and guided writers. Everything runs in the browser; no text is uploaded.
import { registerIcons } from '../core.js';
import { mountSpell } from './write/spell-checker.js';
import { mountHumanize } from './write/humanize-ai-text.js';
import { mountParaphrase } from './write/paraphrasing-tool.js';
import { mountSummarize } from './write/text-summarizer.js';
import { mountArticle } from './write/article-writer.js';
import { mountHeadline } from './write/headline-generator.js';
import { mountProduct } from './write/product-description-generator.js';
import { mountEmail } from './write/email-writer.js';

registerIcons({
  wrspell: '<path d="m3 14 4-10 4 10"/><path d="M4.600 10.500h4.800"/><path d="M15 4h2.500a2.500 2.500 0 0 1 0 5H15zM15 9h3a2.500 2.500 0 0 1 0 5h-3z"/><path d="m8 18.500 2.500 2.500 5-5"/>',
  wrhuman: '<path d="M4 6h10M4 10h7M4 14h5"/><circle cx="17" cy="12" r="2.500"/><path d="M12.500 20c.4-2.600 2.200-4 4.500-4s4.100 1.400 4.500 4"/>',
  wrpara: '<path d="M4 7h12.500"/><path d="m13.500 4 3 3-3 3"/><path d="M20 17H7.500"/><path d="m10.500 14-3 3 3 3"/>',
  wrsum: '<path d="M4 5h16M4 9h16M4 13h16"/><path d="M4 18h7"/><path d="m17 16-2 2.500 2 2.500M20 18.500h-5"/>',
  wrarticle: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 11h7M9 14.500h7M9 18h4"/>',
  wrhead: '<path d="M5 5v9M12 5v9M5 9.500h7"/><path d="M16 9v5M16 6.500h.01"/><path d="M4 19h16"/>',
  wrproduct: '<path d="m12 3 8 4.500v9L12 21l-8-4.500v-9z"/><path d="m4 7.500 8 4.500 8-4.500M12 12v9"/>',
  wremail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.500 7 8.500 6 8.500-6"/>',
});

const tool = (slug, name, blurb, keywords, icon, mount) => ({ id: slug, slug, name, blurb, keywords, icon, kind: 'live', mount(container) { return mount(container, { slug }); } });

export const WRITE_TOOLS = [
  tool('spell-checker', 'Spell Checker and Grammar Fixer', 'Find spelling and grammar mistakes and fix them with one click, in US or UK English.', 'spell checker grammar fix grammar checker punctuation correct my sentence proofread', 'wrspell', mountSpell),
  tool('humanize-ai-text', 'Humanize AI Text', 'Replace stock phrases and stiff wording in a draft with plain, natural English.', 'humanize ai text ai humanizer make ai text sound human natural rewrite', 'wrhuman', mountHumanize),
  tool('paraphrasing-tool', 'Paraphrasing Tool', 'Reword sentences to be simpler, shorter, more formal or more casual, and compare the change.', 'paraphrasing tool paraphrase reword sentence rewriter rephrase', 'wrpara', mountParaphrase),
  tool('text-summarizer', 'Text Summarizer', 'Cut a long text down to its main sentences, key points and key terms.', 'text summarizer summary generator summarize article key points tldr', 'wrsum', mountSummarize),
  tool('article-writer', 'Article Writer', 'Answer short questions and get a structured draft with headings and search details.', 'article writer blog post writer generator outline essay content writer seo', 'wrarticle', mountArticle),
  tool('headline-generator', 'Headline Generator', 'Get title ideas for blogs, videos, emails and ads, with length checks.', 'headline generator blog title generator youtube title email subject line', 'wrhead', mountHeadline),
  tool('email-writer', 'Email Writer', 'Write clear business emails for refunds, quotes, reminders, replies and more.', 'email writer business email generator reply template follow up invoice reminder', 'wremail', mountEmail),
];
export const WRITE_SELLER = [
  tool('product-description-generator', 'Product Description Generator', 'Turn product facts into titles, bullets and descriptions for Shopify, Amazon, Etsy and eBay.', 'product description generator shopify amazon etsy ebay listing bullets title bulk csv', 'wrproduct', mountProduct),
];
