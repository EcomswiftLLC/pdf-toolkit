// Classic script for Wix "Custom Element > Server URL". Tag name: pdf-toolkit-app
(function () {
  if (customElements.get('pdf-toolkit-app')) return;
  var BASE = 'https://ecomswiftllc.github.io/pdf-toolkit/';
  // The website and store tools load a lighter file that holds only their own code.
  var SHOP = /^(shopify-|website-|ecommerce-profit-margin|store-policy|wordpress-|wp-config)/;
  // The Design Studio tools (logo, flyer, poster, meme and sticker makers) load their own bundle.
  var DESIGN = /^(free-logo-maker|free-flyer-maker|free-poster-maker|meme-sticker-maker)/;
  class PdfToolkitApp extends HTMLElement {
    static get observedAttributes() { return ['tool', 'hub', 'base', 'kit']; }
    connectedCallback() { this.go(); }
    attributeChangedCallback() { this.go(); }
    go() {
      var self = this; clearTimeout(this._t);
      this._t = setTimeout(function () {
        if (!self.isConnected || (!self.hasAttribute('tool') && !self.hasAttribute('hub'))) return;
        import(BASE + (self.hasAttribute('kit') || self.getAttribute('hub') === 'all' ? (!self.hasAttribute('hub') && DESIGN.test(self.getAttribute('tool') || '') ? 'js/element.design.bundle.js?v=1' : !self.hasAttribute('hub') && SHOP.test(self.getAttribute('tool') || '') ? 'js/element.shop.bundle.js?v=7' : 'js/element.all.bundle.js?v=11') : 'js/element.bundle.js?v=7')).then(function (m) { return m.mount(self); })
          .catch(function () { self.textContent = 'The PDF tools could not load. Please refresh the page.'; });
      }, 40);
    }
  }
  customElements.define('pdf-toolkit-app', PdfToolkitApp);
})();
