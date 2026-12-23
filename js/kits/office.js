// Business tools kit: invoices, packing slips, barcode labels, product photos, email signatures. Everything runs in the browser.
import { registerIcons } from '../core.js';
import { mountInvoice } from './office-invoice.js';
import { mountBarcode } from './office-barcode.js';
import { mountBgRemover, mountResizer } from './office-photo.js';
import { mountSignature } from './office-signature.js';
import { mountPngSvg } from './pro/png-to-svg.js';
import { mountPassport } from './pro/passport-photo-maker.js';
import { mountSignature as mountHandSignature } from './pro/signature-generator.js';
import { mountLabelsSheet } from './pro/address-label-maker.js';
import { mountBizName } from './pro/business-name-generator.js';

registerIcons({
  tosvg: '<path d="M4 18C4 9 9 6 20 6"/><rect x="2" y="16" width="4" height="4" rx="1"/><rect x="18" y="4" width="4" height="4" rx="1"/><path d="M8 4h5M4 8v3"/><path d="m14 14 3 6 1.5-2.5L21 16z"/>',
  passport: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="2.6"/><path d="M7.8 17c.6-2.4 2.2-3.6 4.2-3.6s3.6 1.2 4.2 3.6"/>',
  handsign: '<path d="m14 5 4 4-8 8-5 1 1-5z"/><path d="M4 21c4-1.5 6 1 9 0s4-1.5 7-.5"/>',
  labelsheet: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M12 3v18"/>',
  bizname: '<path d="M4 9 5.5 4h13L20 9"/><path d="M5 11v9h14v-9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9"/><path d="M9 16h6"/>',
  invoice: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  slip: '<path d="m4 8 8-4 8 4v8l-8 4-8-4z"/><path d="m4 8 8 4 8-4M12 12v8"/>',
  barcode: '<path d="M4 6v12M7 6v12M10 6v12M14 6v12M16.5 6v12M20 6v12"/>',
  cut: '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.7 8.3 20 16M8.7 15.7 20 8"/>',
  resize: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 16h8V8"/><path d="m8 16 8-8"/>',
  signature: '<path d="M3 17c4-8 6-11 8-10s-3 10-1 10 3-5 5-5 0 4 2 4 2-1 4-2"/><path d="M3 21h18"/>',
});

const tool = (slug, name, blurb, keywords, icon, mount) => ({ id: slug, slug, name, blurb, keywords, icon, kind: 'live', mount(container, ctx) { return mount(container, { slug, gate: ctx && ctx.gate }); } });

export const OFFICE_TOOLS = [
  tool('png-to-svg', 'PNG to SVG Converter', 'Turn logos and artwork into clean, scalable SVG files.', 'png to svg converter vectorize image jpg to svg cricut logo vector', 'tosvg', mountPngSvg),
  tool('passport-photo-maker', 'Passport Photo Maker', 'Crop to the official head size and print a true-size sheet.', 'passport photo maker visa id photo 2x2 35x45 print sheet size', 'passport', mountPassport),
  tool('signature-generator', 'Signature Generator', 'Type, draw or photograph a signature and get a transparent PNG.', 'signature generator maker creator handwritten cursive draw transparent png', 'handsign', mountHandSignature),
  tool('address-label-maker', 'Address Label Maker', 'Print address and product labels from a spreadsheet.', 'address label template maker avery 5160 mailing return product labels excel', 'labelsheet', mountLabelsSheet),
  tool('business-name-generator', 'Business Name Generator', 'Brand and store names, each with the reason it works.', 'business name generator company brand store name ideas', 'bizname', mountBizName),
  tool('invoice-generator', 'Invoice Generator', 'Make a clean PDF invoice with your logo, tax, discount and shipping.', 'invoice maker bill pdf receipt freelance business', 'invoice', (c, o) => mountInvoice(c, { ...o, start: 'invoice' })),
  tool('packing-slip-generator', 'Packing Slip Generator', 'Make printable packing slips with SKUs, quantities and a packed checklist.', 'packing slip list delivery note order fulfilment shipping', 'slip', (c, o) => mountInvoice(c, { ...o, start: 'slip' })),
  tool('barcode-generator', 'Barcode and SKU Label Generator', 'Build SKUs and print Code 128, EAN, UPC and Code 39 labels in bulk.', 'barcode sku label maker ean upc code128 product labels avery thermal', 'barcode', mountBarcode),
  tool('product-background-remover', 'Product Photo Background Remover', 'Cut out product photos on your own device, with transparent and white versions.', 'background remover remove bg product photo white transparent amazon', 'cut', mountBgRemover),
  tool('marketplace-photo-resizer', 'Marketplace Photo Resizer', 'Resize product photos for Amazon, Shopify, Etsy, eBay and more in one go.', 'resize product photo amazon etsy ebay shopify walmart image size', 'resize', mountResizer),
  tool('email-signature-generator', 'Email Signature Generator', 'Design a professional signature for Gmail, Outlook and Apple Mail.', 'email signature maker gmail outlook html signature', 'signature', mountSignature),
];
