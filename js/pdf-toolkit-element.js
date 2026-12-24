// Classic script for Wix "Custom Element > Server URL". Tag name: pdf-toolkit-app
(function () {
  if (customElements.get('pdf-toolkit-app')) return;
  var BASE = 'https://ecomswiftllc.github.io/pdf-toolkit/';
  // The website and store tools load a lighter file that holds only their own code.
  var SHOP = /^(shopify-(?!fee-calculator)|website-|ecommerce-profit-margin|store-policy|wordpress-|wp-config)/;
  // The Design Studio tools (logo, flyer, poster, meme and sticker makers) load their own bundle.
  var DESIGN = /^(free-logo-maker|free-flyer-maker|free-poster-maker|meme-sticker-maker)/;
  // The other design tools (cards, collage, fonts, palette, word cloud, favicon) share a file of their own.
  var MORE = /^(business-card-maker|collage-maker|font-generator|color-palette-generator|word-cloud-generator|favicon-generator)$/;
  class PdfToolkitApp extends HTMLElement {
    static get observedAttributes() { return ['tool', 'hub', 'base', 'kit']; }
    connectedCallback() { this.go(); }
    // The Wix page sets the same attributes again a moment after the first draw; redrawing would wipe the visitor's files.
    attributeChangedCallback(name, was, now) { if (was !== now) this.go(); }
    go() {
      var self = this; clearTimeout(this._t);
      this._t = setTimeout(function () {
        if (!self.isConnected || (!self.hasAttribute('tool') && !self.hasAttribute('hub'))) return;
        import(BASE + (self.hasAttribute('kit') || self.getAttribute('hub') === 'all' ? (!self.hasAttribute('hub') && DESIGN.test(self.getAttribute('tool') || '') ? 'js/element.design.bundle.js?v=3' : !self.hasAttribute('hub') && SHOP.test(self.getAttribute('tool') || '') ? 'js/element.shop.bundle.js?v=9' : !self.hasAttribute('hub') && MORE.test(self.getAttribute('tool') || '') ? 'js/element.more.bundle.js?v=1' : 'js/element.all.bundle.js?v=24') : 'js/element.bundle.js?v=11')).then(function (m) { return m.mount(self); })
          .catch(function () { self.textContent = 'The PDF tools could not load. Please refresh the page.'; });
      }, 40);
    }
  }
  customElements.define('pdf-toolkit-app', PdfToolkitApp);
})();
