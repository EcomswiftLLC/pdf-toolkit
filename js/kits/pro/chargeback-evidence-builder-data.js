// Chargeback evidence: dispute reasons, the evidence that matters for each, the drafted letter, and the card-number guard.

export const PROCESSORS = [{ v: 'shopify', t: 'Shopify Payments' }, { v: 'paypal', t: 'PayPal' }, { v: 'stripe', t: 'Stripe' }, { v: 'other', t: 'Another processor' }];
export const REASONS = [
  { v: 'fraud', t: 'Fraudulent or unauthorised' }, { v: 'notreceived', t: 'Item not received' }, { v: 'notasdescribed', t: 'Not as described or defective' },
  { v: 'duplicate', t: 'Duplicate charge' }, { v: 'credit', t: 'Refund or credit not processed' }, { v: 'subscription', t: 'Subscription cancelled' },
];
export const AVS = [['', 'Not known'], ['full', 'Street and postcode matched'], ['zip', 'Postcode matched only'], ['street', 'Street matched only'], ['none', 'No match'], ['na', 'Not checked or unavailable']];
export const CVV = [['', 'Not known'], ['match', 'Matched'], ['none', 'Did not match'], ['na', 'Not checked']];
export const THREEDS = [['', 'Not known'], ['yes', 'Passed (authenticated)'], ['attempted', 'Attempted'], ['no', 'Not used']];
export const LIMITS = [500, 1000, 2000, 5000, 20000];

const has = v => String(v ?? '').trim() !== '';

// Evidence items. ok(s) looks at what was typed; an attached file labelled with the item also counts.
export const ITEMS = {
  order: { label: 'Order record', why: 'What was bought, when and for how much.', at: 'order', ok: s => has(s.orderNo) && has(s.orderDate) && has(s.items) },
  receipt: { label: 'Invoice or order confirmation', why: 'The document the customer received.', at: 'files', ok: () => false },
  avs: { label: 'Address check (AVS) result', why: 'Shows whether the billing address matched the card issuer.', at: 'pay', ok: s => ['full', 'zip', 'street'].includes(s.avs) },
  cvv: { label: 'Security code (CVV) result', why: 'Shows the buyer had the card details.', at: 'pay', ok: s => s.cvv === 'match' },
  threeds: { label: '3-D Secure result', why: 'Authentication by the card issuer can shift fraud liability. Check your processor’s rule.', at: 'pay', ok: s => s.threeds === 'yes' || s.threeds === 'attempted' },
  ip: { label: 'IP address and location', why: 'Links the order to where the customer is.', at: 'pay', ok: s => has(s.ip) && has(s.ipPlace) },
  history: { label: 'Earlier undisputed orders', why: 'Past orders with the same email, address, device or IP.', at: 'reason', ok: s => has(s.priorOrders) },
  tracking: { label: 'Carrier and tracking number', why: 'Lets the reviewer verify the shipment.', at: 'ship', ok: s => has(s.carrier) && has(s.tracking) },
  delivery: { label: 'Proof of delivery', why: 'Delivery date, plus the carrier’s delivered screen if you have it.', at: 'ship', ok: s => has(s.delivered) && has(s.tracking) },
  address: { label: 'Delivered to the customer’s address', why: 'The delivery address should match the one given at checkout.', at: 'ship', ok: s => has(s.shipping) && s.addressMatch },
  signature: { label: 'Signature or delivery photo', why: 'Strong for higher value parcels.', at: 'ship', ok: s => has(s.signedBy) },
  comms: { label: 'Messages with the customer', why: 'Emails or chats about the order, especially any that show receipt or use.', at: 'messages', ok: s => s.messages.some(m => has(m.text)) },
  usage: { label: 'Proof of use or download', why: 'Logins, downloads, activations or a review by the customer.', at: 'reason', ok: s => has(s.usage) },
  policy: { label: 'Refund and return policy', why: 'The exact wording that applied to this order.', at: 'policy', ok: s => has(s.refundPolicy) },
  accepted: { label: 'Customer saw and accepted the policy', why: 'Where it was shown and how it was agreed, for example a checkbox at checkout.', at: 'policy', ok: s => has(s.policyShown) },
  listing: { label: 'Description as sold', why: 'The product page wording and images at the time of purchase.', at: 'reason', ok: s => has(s.listing) },
  photos: { label: 'Photos of the item before dispatch', why: 'Shows condition and that it was the right item.', at: 'files', ok: () => false },
  resolution: { label: 'Your offer to put it right', why: 'Replacement, return or refund you offered and the reply.', at: 'reason', ok: s => has(s.resolution) },
  returned: { label: 'Return status', why: 'Whether the item was ever sent back.', at: 'reason', ok: s => has(s.returnStatus) },
  two: { label: 'Proof the two charges are different', why: 'A second order, its items and its delivery.', at: 'reason', ok: s => has(s.otherTxn) && has(s.difference) },
  refund: { label: 'Refund record, or why none is due', why: 'Refund date and reference, or the policy reason for no refund.', at: 'reason', ok: s => (has(s.refundDate) && has(s.refundRef)) || has(s.noCredit) },
  signup: { label: 'Sign-up and consent record', why: 'When the customer subscribed and what they agreed to.', at: 'reason', ok: s => has(s.signup) },
  cancel: { label: 'Cancellation record', why: 'When, or whether, a cancellation was requested.', at: 'reason', ok: s => has(s.cancelRecord) },
  cancelTerms: { label: 'Cancellation terms', why: 'How to cancel and the notice needed, as shown at sign-up.', at: 'policy', ok: s => has(s.cancelTerms) },
  notice: { label: 'Renewal or billing notices', why: 'Reminders or receipts sent before and after the charge.', at: 'reason', ok: s => has(s.notices) },
};

// [item, weight]: 3 = key, 2 = strong, 1 = helpful
export const NEEDS = {
  fraud: [['delivery', 3], ['avs', 3], ['cvv', 3], ['ip', 2], ['history', 2], ['threeds', 2], ['address', 2], ['comms', 2], ['order', 2], ['usage', 1], ['signature', 1]],
  notreceived: [['delivery', 3], ['tracking', 3], ['address', 3], ['signature', 2], ['comms', 2], ['order', 2], ['usage', 1], ['policy', 1], ['receipt', 1]],
  notasdescribed: [['listing', 3], ['comms', 3], ['policy', 3], ['photos', 2], ['resolution', 2], ['returned', 2], ['delivery', 2], ['accepted', 1], ['order', 1]],
  duplicate: [['two', 3], ['receipt', 3], ['order', 3], ['delivery', 2], ['comms', 1], ['tracking', 1]],
  credit: [['refund', 3], ['policy', 3], ['accepted', 2], ['comms', 2], ['returned', 2], ['order', 1], ['delivery', 1]],
  subscription: [['signup', 3], ['cancelTerms', 3], ['cancel', 3], ['usage', 2], ['notice', 2], ['accepted', 2], ['comms', 2], ['order', 1]],
};

export function checklist(s, files) {
  return NEEDS[s.reason].map(([id, weight]) => ({ id, weight, ...ITEMS[id], done: !!ITEMS[id].ok(s) || files.some(f => f.cat === id), files: files.filter(f => f.cat === id).length }));
}
export function strength(list) {
  const all = list.reduce((a, i) => a + i.weight, 0), got = list.reduce((a, i) => a + (i.done ? i.weight : 0), 0);
  const pct = all ? Math.round(got / all * 100) : 0;
  return { pct, label: pct >= 85 ? 'Thorough' : pct >= 65 ? 'Good' : pct >= 40 ? 'Partial' : 'Thin', keyMissing: list.filter(i => i.weight === 3 && !i.done) };
}

export const niceDate = d => (/^\d{4}-\d{2}-\d{2}/.test(d || '') ? new Date(d.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : d || '');
export const amountText = s => { const n = Number(String(s.amount).replace(/[^\d.]/g, '')); if (!n) return ''; try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: s.currency }).format(n); } catch (e) { return n.toFixed(2) + ' ' + s.currency; } };
export function daysLeft(deadline, today = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline || '')) return null;
  const [y, m, d] = deadline.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5);
}
const label = (list, v) => (list.find(x => x[0] === v) || [])[1] || '';

export function warnings(s, files) {
  const w = [];
  if (s.avs === 'none') w.push('The address check did not match. Do not present it as a match; lean on delivery and customer history.');
  if (s.cvv === 'none') w.push('The security code did not match. Check the transaction before you rely on payment checks.');
  if (s.delivered && s.opened && s.delivered > s.opened) w.push('Delivery is dated after the dispute was opened. Explain the delay in your letter.');
  if (s.shipped && s.delivered && s.delivered < s.shipped) w.push('The delivery date is before the dispatch date. Check both.');
  if (s.reason === 'notreceived' && s.tracking && !s.delivered) w.push('Tracking without a delivery date does not show the parcel arrived.');
  if (s.shipping && !s.addressMatch && (s.reason === 'notreceived' || s.reason === 'fraud')) w.push('Tick the address box only if the delivery address matches what the customer gave at checkout.');
  if (s.reason === 'credit' && s.refundDate && !s.refundRef) w.push('Add the refund reference so the bank can trace the refund.');
  if (files.some(f => f.cat === '')) w.push('Some files have no evidence type yet. Label them so they count.');
  return w;
}

// Exhibits in the order they appear. Text sections only when they hold something.
export function exhibits(s, files) {
  const list = [];
  const add = (key, title, when) => { if (when) list.push({ key, title }); };
  add('order', 'Order and customer details', [s.orderNo, s.orderDate, s.items, s.custName, s.custEmail, s.billing, s.shipping].some(has));
  add('pay', 'Payment and verification', [s.method, s.last4, s.txn, s.avs, s.cvv, s.threeds, s.ip].some(has));
  add('ship', 'Delivery and timeline', [s.carrier, s.tracking, s.shipped, s.delivered, s.signedBy].some(has) || s.events.some(e => has(e.text)));
  add('reason', 'Facts about this dispute', reasonFacts(s).length > 0);
  add('messages', 'Messages with the customer', s.messages.some(m => has(m.text)));
  add('policy', 'Policies and terms', [s.refundPolicy, s.cancelTerms, s.policyShown].some(has));
  for (const f of files) list.push({ key: 'file:' + f.id, title: f.caption || (ITEMS[f.cat] || {}).label || f.name, file: f });
  return list.map((x, i) => ({ ...x, n: i + 1 }));
}

export const REASON_FIELDS = {
  fraud: [['priorOrders', 'Earlier orders from this customer that were not disputed', 'Order numbers and dates, and what matched (email, address, IP)'], ['usage', 'Signs the customer used the order', 'Downloads, logins, a review, a warranty registration']],
  notreceived: [['usage', 'Signs the customer received it', 'A message, review or use after delivery']],
  notasdescribed: [['listing', 'How the item was described when sold', 'Paste the product title, description and key details'], ['resolution', 'What you offered and what the customer said', 'Return, replacement or refund offer, with dates'], ['returnStatus', 'Return status', 'For example: no return requested or received as of today']],
  duplicate: [['otherTxn', 'The other transaction', 'Transaction ID, order number, date and amount'], ['difference', 'Why they are two separate purchases', 'Different items, addresses or delivery, or what was refunded']],
  credit: [['refundDate', 'Refund date', '', 'date'], ['refundRef', 'Refund reference and amount', 'Reference from your processor'], ['noCredit', 'Why no refund is due (if none was made)', 'Which policy term applies and what the customer did'], ['returnStatus', 'Return status', 'Received, not received, or not requested']],
  subscription: [['signup', 'Sign-up and consent', 'Date, plan, price, renewal wording and how it was accepted'], ['cancelRecord', 'Cancellation record', 'For example: no request before the charge; first contact on a date'], ['usage', 'Use after the charge', 'Logins, deliveries or downloads in the billed period'], ['notices', 'Billing notices sent', 'Reminder and receipt dates']],
};
export const reasonFacts = s => REASON_FIELDS[s.reason].filter(([k]) => has(s[k])).map(([k, l, , t]) => [l, t === 'date' ? niceDate(s[k]) : s[k]]);

// Facts as sentences, used by the letter and the short summary. Only what was entered is ever stated.
function facts(s, ref) {
  const see = key => { const e = ref(key); return e ? ` (Exhibit ${e})` : ''; };
  const out = {};
  const order = [s.orderNo && `order ${s.orderNo}`, s.orderDate && `placed on ${niceDate(s.orderDate)}`].filter(Boolean).join(', ');
  out.order = order || s.items ? `The charge is for ${order || 'an order'}${s.items ? `: ${s.items.replace(/\s*\n\s*/g, '; ').replace(/[.;\s]+$/, '')}` : ''}${see('order')}.` : '';
  const checks = [];
  if (['full', 'zip', 'street'].includes(s.avs)) checks.push(`the address check result was “${label(AVS, s.avs).toLowerCase()}”`);
  if (s.cvv === 'match') checks.push('the card security code matched');
  if (s.threeds === 'yes') checks.push('the payment passed 3-D Secure authentication');
  if (s.threeds === 'attempted') checks.push('3-D Secure authentication was attempted');
  out.checks = checks.length ? `At payment, ${checks.join(', ').replace(/, ([^,]*)$/, ' and $1')}${see('pay')}.` : '';
  out.ip = s.ip ? `The order was placed from IP address ${s.ip}${s.ipPlace ? `, located in ${s.ipPlace}` : ''}${see('pay')}.` : '';
  const ship = [s.carrier && `with ${s.carrier}`, s.tracking && `under tracking number ${s.tracking}`, s.shipped && `on ${niceDate(s.shipped)}`].filter(Boolean).join(' ');
  out.shipped = ship ? `The order was sent ${ship}${see('ship')}.` : '';
  out.delivered = s.delivered ? `The carrier record shows delivery on ${niceDate(s.delivered)}${s.signedBy ? `, signed for by ${s.signedBy}` : ''}${see('ship')}.` : '';
  out.address = s.delivered && s.addressMatch && s.shipping ? 'The delivery address is the one the customer entered at checkout.' : '';
  const msgs = s.messages.filter(m => has(m.text));
  out.comms = msgs.length ? `Our contact with the customer is recorded in the message log${see('messages')}.` : '';
  out.policy = s.refundPolicy ? `Our refund and return policy applied to this order${s.policyShown ? ` and was presented to the customer (${s.policyShown.replace(/\s+/g, ' ').replace(/\.$/, '')})` : ''}${see('policy')}.` : '';
  const note = (text, key = 'reason') => (has(text) ? `${String(text).trim().replace(/\s*\n\s*/g, '; ').replace(/[.;]$/, '')}${see(key)}.` : '');
  out.note = note;
  out.see = see;
  return out;
}

const OPENING = {
  fraud: 'We dispute the claim that this payment was not authorised. The records below connect the purchase to the cardholder’s details.',
  notreceived: 'We dispute the claim that the order was not received.',
  notasdescribed: 'We dispute the claim that the item was not as described or was defective.',
  duplicate: 'We dispute the claim that the customer was charged twice for the same purchase.',
  credit: 'We dispute the claim that a refund or credit is owed and has not been processed.',
  subscription: 'We dispute the claim that this charge was made after the subscription was cancelled.',
};
function argument(s, f) {
  const lead = (label, text, key) => (has(text) ? `${label} ${f.note(text, key)}` : '');
  const by = {
    fraud: [f.order, f.checks, f.ip, lead('Earlier orders that were not disputed:', s.priorOrders), f.shipped, f.delivered, f.address, lead('Use of the order:', s.usage), f.comms],
    notreceived: [f.order, f.shipped, f.delivered, f.address, lead('Further signs of receipt:', s.usage), f.comms, f.policy],
    notasdescribed: [f.order, lead('The item was described as follows when sold:', s.listing && s.listing.slice(0, 400)), f.delivered, f.comms, lead('To put things right:', s.resolution), lead('Return status:', s.returnStatus), f.policy],
    duplicate: [f.order, lead('The other transaction is', s.otherTxn), lead('These are separate purchases:', s.difference), f.delivered, f.comms],
    credit: [f.order, has(s.refundDate) && has(s.refundRef) ? `A refund was issued on ${niceDate(s.refundDate)}, reference ${s.refundRef.replace(/\.$/, '')}${f.see('reason')}.` : '', lead('No further refund is due:', s.noCredit), lead('Return status:', s.returnStatus), f.policy, f.comms],
    subscription: [f.order, lead('Sign-up and consent:', s.signup), lead('Cancellation terms shown to the customer:', s.cancelTerms && s.cancelTerms.slice(0, 300), 'policy'), lead('Cancellation record:', s.cancelRecord), lead('Use in the billed period:', s.usage), lead('Billing notices:', s.notices), f.comms],
  };
  return by[s.reason].filter(Boolean);
}

export function draftLetter(s, files) {
  const ex = exhibits(s, files);
  const ref = key => (ex.find(e => e.key === key) || {}).n;
  const f = facts(s, ref);
  const proc = PROCESSORS.find(p => p.v === s.processor).t;
  const re = [s.caseId && `case ${s.caseId}`, s.txn && `transaction ${s.txn}`, amountText(s) && `amount ${amountText(s)}`].filter(Boolean).join(', ');
  const attached = ex.filter(e => e.file).map(e => `Exhibit ${e.n}: ${e.title}`);
  return [
    `To the dispute review team (${proc === 'Another processor' ? 'payment processor' : proc}) and the card issuer,`,
    `Re: dispute${re ? ', ' + re : ''}${s.custName ? `, customer ${s.custName}` : ''}.`,
    OPENING[s.reason],
    argument(s, f).join('\n\n'),
    attached.length ? `Supporting files are attached:\n${attached.join('\n')}` : '',
    'We ask that the dispute be decided in our favour and the amount returned to us. We can provide further records on request.',
    ['Yours faithfully,', s.bizName, s.bizEmail, s.bizSite].filter(has).join('\n'),
  ].filter(Boolean).join('\n\n');
}

// The short block to paste into a processor's text box, cut at a sentence or line end.
export function summaryText(s, files, limit) {
  const ex = exhibits(s, files), ref = key => (ex.find(e => e.key === key) || {}).n;
  const f = facts(s, ref);
  const head = `${REASONS.find(r => r.v === s.reason).t} dispute${s.caseId ? ` ${s.caseId}` : ''}${amountText(s) ? `, ${amountText(s)}` : ''}.`;
  const parts = [head, OPENING[s.reason], ...argument(s, f), 'The attached evidence pack has the full record. We ask that the dispute be decided in our favour.'];
  const full = parts.join(' ').replace(/\s+/g, ' ').replace(/ \(Exhibit \d+\)/g, m => (limit < 1000 ? '' : m));
  if (full.length <= limit) return full;
  const cut = full.slice(0, limit), stop = cut.lastIndexOf('. ');
  return stop > limit * 0.5 ? cut.slice(0, stop + 1) : cut.slice(0, cut.lastIndexOf(' '));
}

// ---- card numbers never belong here ----
const luhn = d => { let sum = 0; for (let i = 0; i < d.length; i++) { let n = +d[d.length - 1 - i]; if (i % 2) { n *= 2; if (n > 9) n -= 9; } sum += n; } return sum % 10 === 0; };
const IIN = /^(4\d{12}(\d{3})?(\d{3})?|5[1-5]\d{14}|(222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)\d{12}|3[47]\d{13}|3(0[0-5]|[68]\d)\d{11}|6(011|5\d\d|4[4-9]\d)\d{12})$/;
// Returns the text with anything that looks like a full card number taken out.
// ids: true for tracking and reference fields, where long numbers are normal and only true card ranges are blocked.
export function scrubCards(text, ids = false) {
  return String(text ?? '').replace(/(?<![A-Za-z0-9])\d(?:[ .\u00a0-]?\d){12,18}(?![A-Za-z0-9])/g, m => {
    if (/\d{4}-\d{2}-\d{2}|\d{1,3}\.\d{1,3}\.\d/.test(m)) return m;
    const d = m.replace(/\D/g, '');
    const grouped = /^[2-6]\d{3}([ .\u00a0-])\d{4}\1\d{4}\1\d{4}$|^3[47]\d\d[ .\u00a0-]\d{6}[ .\u00a0-]\d{5}$/.test(m);
    const looks = grouped || (luhn(d) && (ids ? IIN.test(d) : /^[2-6]/.test(d)));
    return looks ? '[card number removed]' : m;
  });
}
export const ID_FIELDS = new Set(['caseId', 'orderNo', 'txn', 'authCode', 'tracking', 'otherTxn', 'refundRef', 'custPhone', 'priorOrders']);
