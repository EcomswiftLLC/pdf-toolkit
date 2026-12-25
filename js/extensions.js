// Which of our own browser extensions fits which tool. Shown as one quiet row under the tool; links go to our extension pages.
// stores: c = Chrome Web Store, e = Edge Add-ons. Only list a store when the listing is live.
const X = {
  serp: ['serp-snippet-preview', 'SERP Snippet Preview', 'See how any page you visit looks in Google results.', 'e'],
  schema: ['schema-validator-extension', 'Schema and JSON-LD Validator', 'Check the structured data on any page you visit.', 'e'],
  og: ['open-graph-preview-extension', 'Open Graph Preview', 'See the share card of any page you visit.', 'e'],
  redirect: ['redirect-checker-extension', 'Redirect and Canonical Checker', 'Trace redirects from the page you are on.', 'e'],
  hreflang: ['hreflang-checker-extension', 'Hreflang Checker', 'Check language tags on live pages.', 'e'],
  robots: ['robots-txt-checker-extension', 'Robots and Meta-Robots Inspector', 'See whether search engines may crawl the page you are on.', 'e'],
  sitemap: ['sitemap-finder-extension', 'Sitemap Finder', 'Find the sitemap of any site you visit.', 'e'],
  density: ['keyword-density-checker', 'Keyword Density and Word Count', 'Count words and keywords on live pages.', 'e'],
  meta: ['meta-tag-generator-extension', 'Meta Tag Generator', 'Read and write meta tags for the page you are on.', 'e'],
  utm: ['utm-builder-extension', 'UTM Campaign URL Builder', 'Tag the page you are on without copying its address.', 'e'],
  seo: ['seo-checker-extension', 'SEO Inspector', 'Check titles, headings, links and images on any page.', 'e'],
  tech: ['website-technology-detector', 'Technology and CMS Detector', 'See what a site is built with while you browse.', 'e'],
  favicon: ['favicon-checker-extension', 'Favicon and Touch-Icon Checker', 'Check the icons a live site serves.', 'e'],
  color: ['color-picker-eyedropper-extension', 'Color Picker and Eyedropper', 'Pick a color from any web page.', 'e'],
  font: ['font-finder-extension', 'Font Identifier', 'Find out which font a web page uses.', 'e'],
  json: ['json-formatter-extension', 'JSON Formatter and Viewer', 'Read JSON clearly when you open it in a tab.', 'e'],
  jwt: ['jwt-decoder-extension', 'JWT Decoder', 'Decode tokens from your toolbar.', 'e'],
  hash: ['base64-encoder-hash-generator', 'Base64 and Hash Tools', 'Encode and hash from your toolbar.', 'e'],
  url: ['url-encoder-decoder-extension', 'URL Encoder and Parser', 'Take apart the address of the page you are on.', 'e'],
  regex: ['regex-tester-extension', 'Regex Tester', 'Test patterns from your toolbar.', 'e'],
  cookie: ['cookie-editor-extension', 'Cookie Inspector and Editor', 'View and edit the cookies of the site you are on.', 'e'],
  css: ['css-selector-extension', 'CSS Inspector and Selector Copier', 'Copy styles and selectors from any element.', 'e'],
  pdf: ['pdf-editor-extension', 'PDF Editor', 'Edit PDF files from your browser toolbar.', 'c'],
  media: ['image-video-downloader', 'Snag', 'Save images and videos you have the right to use.', 'ce'],
  shot: ['screen-recorder-screenshot-extension', 'Screenshots and Screen Recorder', 'Capture or record your screen from the toolbar.', 'ce'],
  side: ['ai-sidebar-extension', 'AI Sidebar Agent', 'Write and summarize with AI beside any page.', 'ce'],
  yt: ['youtube-summarizer-extension', 'AI YouTube Summarizer', 'Get the main points of a video.', 'e'],
  audit: ['shopify-store-audit-extension', 'Shopify Store Audit', 'Audit a Shopify store while you view it.', 'c'],
  teach: ['shopify-seo-checker-extension', 'Shopify AI Teacher', 'Get guidance on the store page you are viewing.', 'ce'],
};
const MAP = {
  serp: 'google-serp-preview', schema: 'schema-markup-generator', og: 'open-graph-preview',
  redirect: 'shopify-redirect-mapper', hreflang: 'hreflang-tag-generator', robots: 'robots-txt-generator shopify-robots-txt-generator',
  sitemap: 'xml-sitemap-generator llms-txt-generator', density: 'keyword-density-checker word-counter character-counter readability-checker',
  meta: 'meta-tag-analyzer', utm: 'utm-link-builder', seo: 'search-console-analyzer keyword-clustering-tool keyword-combiner',
  tech: 'website-cms-detector', favicon: 'favicon-generator', color: 'color-palette-generator', font: 'font-generator',
  json: 'json-formatter json-to-csv-converter', jwt: 'jwt-decoder', hash: 'base64-encoder-decoder hash-generator', url: 'url-encoder-decoder',
  regex: 'regex-tester find-and-replace', cookie: 'cookie-editor', css: 'html-formatter wordpress-theme-json-generator shopify-section-schema-generator',
  media: 'compress-image resize-image crop-image photo-filters social-media-image-resizer video-compressor mp4-to-gif',
  shot: 'add-text-to-photo blur-image photo-border-maker video-trimmer',
  side: 'spell-checker grammar-style-checker humanize-ai-text paraphrasing-tool text-summarizer article-writer headline-generator email-writer',
  yt: 'youtube-thumbnail-maker subtitle-extractor',
  audit: 'free-shopify-store-audit shopify-csv-validator shopify-fee-calculator', teach: 'product-description-generator shopify-size-chart-generator shopify-metafield-code-generator shopify-variant-generator',
};
const BY = {}; for (const k in MAP) for (const s of MAP[k].split(' ')) BY[s] = k;

/** @returns {{url:string,name:string,line:string,where:string}|null} */
export function extensionFor(tool) {
  const x = X[BY[tool.slug || tool.id] || (tool.kit ? '' : 'pdf')];
  return x ? { url: 'https://www.ecomswiftllc.com/extensions/' + x[0], name: x[1], line: x[2], where: { c: 'Chrome', e: 'Edge', ce: 'Chrome and Edge' }[x[3]] } : null;
}
