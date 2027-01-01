// Classic script for Wix "Custom Element > Server URL". Tag name: pdf-toolkit-app
(function () {
  if (customElements.get('pdf-toolkit-app')) return;
  var BASE = 'https://ecomswiftllc.github.io/pdf-toolkit/';
  // The website and store tools load a lighter file that holds only their own code.
  var SHOP = /^(shopify-(?!fee-calculator)|website-|ecommerce-profit-margin|store-policy|wordpress-|wp-config)/;
  // The Design Studio tools (logo, flyer, poster, meme and sticker makers) load their own bundle.
  var DESIGN = /^(free-logo-maker|free-flyer-maker|free-poster-maker|meme-sticker-maker|instagram-post-maker|instagram-story-maker|social-media-banner-maker|menu-maker)/;
  // The other design tools (cards, collage, fonts, palette, word cloud, favicon) share a file of their own.
  var MORE = /^(business-card-maker|collage-maker|font-generator|color-palette-generator|word-cloud-generator|favicon-generator)$/;
  // Calendars, invitations, certificates, sketches and thumbnails share another one.
  var MAKE = /^(calendar-maker|photo-to-sketch|invitation-maker|certificate-maker|youtube-thumbnail-maker)$/;
  // Photo editing tools: text on photos, filters, circle crop, blur, resizer and borders.
  var PHOTO = /^(add-text-to-photo|photo-filters|circle-crop|blur-image|social-media-image-resizer|photo-border-maker)$/;
  // Cookie, JSON, token and other developer tools.
  var DEV = /^(cookie-editor|json-formatter|json-to-csv-converter|jwt-decoder|base64-encoder-decoder|url-encoder-decoder|unix-timestamp-converter|hash-generator)$/;
  // Newer SEO, WordPress and Shopify, and developer tools: checked before the older lists, because some names start with shopify- or wordpress-.
  var NEWER = [[/^(social-media-video-downloader|tiktok-video-downloader|instagram-video-downloader|instagram-image-downloader|facebook-video-downloader|facebook-image-downloader|x-video-downloader|x-image-downloader|pinterest-video-downloader|pinterest-image-downloader|snapchat-video-downloader|threads-video-downloader|threads-image-downloader)$/, 'social'], [/^(keyword-density-checker|robots-txt-generator|xml-sitemap-generator|hreflang-tag-generator|open-graph-preview|meta-tag-analyzer|keyword-clustering-tool|keyword-combiner|llms-txt-generator|readability-checker|search-console-analyzer|google-review-link-generator)$/, 'seo'], [/^(wordpress-child-theme-generator|wordpress-custom-post-type-generator|wordpress-theme-json-generator|wordpress-nginx-config-generator|wordpress-plugin-boilerplate-generator|wordpress-query-generator)$/, 'wpx'], [/^(shopify-section-schema-generator|shopify-size-chart-generator|shopify-discount-calculator|shopify-variant-generator|shopify-metafield-code-generator|shopify-robots-txt-generator)$/, 'shx'], [/^(regex-tester|sql-formatter|html-formatter|cron-expression-generator|markdown-to-html-converter|password-generator)$/, 'code'], [/^(spell-checker|humanize-ai-text|paraphrasing-tool|text-summarizer|article-writer|headline-generator|product-description-generator|email-writer)$/, 'write']];
  var newer = function (el) { if (el.hasAttribute('hub')) return ''; var t = el.getAttribute('tool') || ''; for (var i = 0; i < NEWER.length; i++) if (NEWER[i][0].test(t)) return 'js/element.' + NEWER[i][1] + '.bundle.js?v=' + ({ write: 2, wpx: 4, social: 1 }[NEWER[i][1]] || 3); return ''; };
  class PdfToolkitApp extends HTMLElement {
    static get observedAttributes() { return ['tool', 'hub', 'base', 'kit']; }
    connectedCallback() { this.go(); }
    // The Wix page sets the same attributes again a moment after the first draw; redrawing would wipe the visitor's files.
    attributeChangedCallback(name, was, now) { if (was !== now) this.go(); }
    go() {
      var self = this; clearTimeout(this._t);
      this._t = setTimeout(function () {
        if (!self.isConnected || (!self.hasAttribute('tool') && !self.hasAttribute('hub'))) return;
        import(BASE + (self.hasAttribute('kit') || self.getAttribute('hub') === 'all' ? newer(self) || (!self.hasAttribute('hub') && DESIGN.test(self.getAttribute('tool') || '') ? 'js/element.design.bundle.js?v=6' : !self.hasAttribute('hub') && SHOP.test(self.getAttribute('tool') || '') ? 'js/element.shop.bundle.js?v=12' : !self.hasAttribute('hub') && DEV.test(self.getAttribute('tool') || '') ? 'js/element.dev.bundle.js?v=5' : !self.hasAttribute('hub') && MAKE.test(self.getAttribute('tool') || '') ? 'js/element.make.bundle.js?v=4' : !self.hasAttribute('hub') && PHOTO.test(self.getAttribute('tool') || '') ? 'js/element.photo.bundle.js?v=2' : !self.hasAttribute('hub') && MORE.test(self.getAttribute('tool') || '') ? 'js/element.more.bundle.js?v=4' : 'js/element.all.bundle.js?v=30') : 'js/element.bundle.js?v=14')).then(function (m) { return m.mount(self); })
          .catch(function () { self.textContent = 'The PDF tools could not load. Please refresh the page.'; });
      }, 40);
    }
  }
  customElements.define('pdf-toolkit-app', PdfToolkitApp);
})();
