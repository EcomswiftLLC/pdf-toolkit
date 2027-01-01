// Membership bridge. The Wix page knows who is signed in; this module only carries its ticket to the server, which reads the plan again every time.
// The page sets member="" on the tool element: "pending" while it checks, a ticket for a member, "none" for everyone else,
// or "blocked:<reason>" for a plan that needs attention. Without the attribute every tool works exactly as before.
import { h, icon } from './core.js';

const TICKET = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const PLANS_URL = '/membership';
const WHY = {
  payment_failed: 'Your last membership payment did not go through, so saving files is paused.',
  payment_pending: 'Your membership payment is still being confirmed. Try again in a few minutes.',
  paused: 'Your membership is paused.',
  ended: 'Your membership has ended.',
  not_started: 'Your membership has not started yet.',
  network: 'We could not check your membership. Check your connection and try again.'
};
export const memberReason = r => WHY[r] || WHY.network;

const host = () => document.querySelector('pdf-toolkit-app');
const read = () => { const el = host(); return (el && el.getAttribute('member')) || ''; };
const tell = name => { const el = host(); if (el) el.dispatchEvent(new CustomEvent(name, { detail: {} })); };

function change(from, ms) {
  return new Promise(res => {
    const el = host(); if (!el) return res(read());
    let t = null; const done = () => { mo.disconnect(); clearTimeout(t); res(read()); };
    const mo = new MutationObserver(() => { const v = read(); if (v !== from && v !== 'pending') done(); });
    mo.observe(el, { attributes: true, attributeFilter: ['member'] }); t = setTimeout(done, ms);
  });
}
async function check(ticket) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(`${location.origin}/_functions/memberCheck?mt=${encodeURIComponent(ticket)}`, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' }, signal: ctl.signal });
    if (r.status !== 200) return { ok: false, reason: 'network' };
    const b = await r.json(); return b && b.ok === true ? { ok: true, tier: b.tier } : { ok: false, reason: (b && b.reason) || 'network' };
  } catch (e) { return { ok: false, reason: 'network' }; } finally { clearTimeout(timer); }
}

// -> { ok:true } a member; { ok:false, reason:null } not a member: go to checkout as usual; { ok:false, reason } a member whose plan needs attention.
export async function memberAccess() {
  let v = read();
  if (v === 'pending') v = await change('pending', 8000);
  if (v === 'pending') return { ok: false, reason: 'network' };
  if (v.startsWith('blocked:')) return { ok: false, reason: v.slice(8) };
  if (!TICKET.test(v)) return { ok: false, reason: null };
  let r = await check(v);
  if (!r.ok && (r.reason === 'ticket_expired' || r.reason === 'bad_ticket')) {
    tell('es-member-refresh'); const n = await change(v, 8000);
    if (n.startsWith('blocked:')) return { ok: false, reason: n.slice(8) };
    if (n === 'none') return { ok: false, reason: 'ended' };
    r = TICKET.test(n) && n !== v ? await check(n) : { ok: false, reason: 'network' };
  }
  if (r.ok) return r;
  return { ok: false, reason: WHY[r.reason] ? r.reason : 'network' };
}

// The quiet line under a download button. It follows the page: visitors see the offer, members see that saving is included.
export function memberLine(cls = 'es-mline') {
  const el = h('p', { class: cls }), t = host();
  if (!t || !t.hasAttribute('member')) { el.hidden = true; if (!t) return el; }
  const paint = () => {
    const v = read(); el.hidden = !v || v === 'pending';
    if (TICKET.test(v)) el.replaceChildren(icon('check', 'sm'), h('span', {}, 'Included in your membership'));
    else el.replaceChildren(h('span', {}, 'Or ', h('a', { href: PLANS_URL }, 'save from every tool with a membership')), h('button', { type: 'button', class: 'es-msign', onclick: () => tell('es-member-signin') }, 'Already a member? Sign in'));
  };
  paint(); new MutationObserver(paint).observe(t, { attributes: true, attributeFilter: ['member'] });
  return el;
}
