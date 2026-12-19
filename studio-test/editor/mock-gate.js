// Stand-in for js/kits/studio/gate.js (served only while the real file is missing). Same exports, test-mode behaviour.
export const PRICES = { export: 0.99, logokit: 3.99 };
const key = id => 'es-studio:pass:' + id;
export function getPass(id) { try { const p = JSON.parse(localStorage.getItem(key(id)) || 'null'); return p && p.expires > Date.now() ? p : null; } catch (e) { return null; } }
export function hasAccess(id, need) { const p = getPass(id); return !!p && (p.sku === 'logokit' || p.sku === need); }
export async function startCheckout({ sku, tool, projectId }) {
  if (new URLSearchParams(location.search).get('gate') === 'test' && location.hostname === 'localhost') {
    const days = sku === 'logokit' ? 7 : 1; localStorage.setItem(key(projectId), JSON.stringify({ sku, token: 'test', paidAt: new Date().toISOString(), expires: Date.now() + days * 864e5 })); return;
  }
  throw new Error('Checkout is not available here');
}
export async function redeemReturn() { return null; }
