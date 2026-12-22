// Business tools kit: invoices, packing slips, barcode labels, product photos, email signatures. Everything runs in the browser.
import { registerIcons } from '../core.js';
import { mountInvoice } from './office-invoice.js';
import { mountBarcode } from './office-barcode.js';
import { mountBgRemover, mountResizer } from './office-photo.js';
import { mountSignature } from './office-signature.js';

registerIcons({
  invoice: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  slip: '<path d="m4 8 8-4 8 4v8l-8 4-8-4z"/><path d="m4 8 8 4 8-4M12 12v8"/>',
  barcode: '<path d="M4 6v12M7 6v12M10 6v12M14 6v12M16.5 6v12M20 6v12"/>',
  cut: '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.7 8.3 20 16M8.7 15.7 20 8"/>',
  resize: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 16h8V8"/><path d="m8 16 8-8"/>',
  signature: '<path d="M3 17c4-8 6-11 8-10s-3 10-1 10 3-5 5-5 0 4 2 4 2-1 4-2"/><path d="M3 21h18"/>',
});

const tool = (slug, name, blurb, keywords, icon, mount) => ({ id: slug, slug, name, blurb, keywords, icon, kind: 'live', mount(container, ctx) { return mount(container, { slug, gate: ctx && ctx.gate }); } });

export const OFFICE_TOOLS = [
  tool('invoice-generator', 'Invoice Generator', 'Make a clean PDF invoice with your logo, tax, discount and shipping.', 'invoice maker bill pdf receipt freelance business', 'invoice', (c, o) => mountInvoice(c, { ...o, start: 'invoice' })),
  tool('packing-slip-generator', 'Packing Slip Generator', 'Make printable packing slips with SKUs, quantities and a packed checklist.', 'packing slip list delivery note order fulfilment shipping', 'slip', (c, o) => mountInvoice(c, { ...o, start: 'slip' })),
  tool('barcode-generator', 'Barcode and SKU Label Generator', 'Build SKUs and print Code 128, EAN, UPC and Code 39 labels in bulk.', 'barcode sku label maker ean upc code128 product labels avery thermal', 'barcode', mountBarcode),
  tool('product-background-remover', 'Product Photo Background Remover', 'Cut out product photos on your own device, with transparent and white versions.', 'background remover remove bg product photo white transparent amazon', 'cut', mountBgRemover),
  tool('marketplace-photo-resizer', 'Marketplace Photo Resizer', 'Resize product photos for Amazon, Shopify, Etsy, eBay and more in one go.', 'resize product photo amazon etsy ebay shopify walmart image size', 'resize', mountResizer),
  tool('email-signature-generator', 'Email Signature Generator', 'Design a professional signature for Gmail, Outlook and Apple Mail.', 'email signature maker gmail outlook html signature', 'signature', mountSignature),
];
