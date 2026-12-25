// Design Studio paywall client (see SPEC section 5 and PAYMENTS.md).
// Designing is free; every export needs a pass. A pass is only ever created from a server answer
// (GET /_functions/toolStatus) that says the Wix order behind it is really paid. Nothing personal is sent:
// the only values on the wire are sku, tool, a random project id and an opaque pass token.
//
// Public API (unchanged by the factory below):
//   PRICES, GateError, getPass(projectId), hasAccess(projectId, needSku),
//   startCheckout({ sku, tool, projectId }), redeemReturn()
// createGate(env) builds an isolated copy with injectable fetch / storage / location (used by the unit tests).

export const PRICES = { export: 0.99, logokit: 3.99 };
export const SUPPORT_EMAIL = 'support@ecomswiftllc.com';

const TTL_MS = { export: 24 * 3600 * 1000, logokit: 7 * 24 * 3600 * 1000 };
const SLUGS = { logo: 'free-logo-maker', flyer: 'free-flyer-maker', poster: 'free-poster-maker', sticker: 'meme-sticker-maker', post: 'instagram-post-maker', story: 'instagram-story-maker', banner: 'social-media-banner-maker', menu: 'menu-maker' };
const SLUG_TO_TOOL = Object.fromEntries(Object.entries(SLUGS).map(([k, v]) => [v, k]));
const LIVE_HOSTS = ['www.ecomswiftllc.com', 'ecomswiftllc.com'];
const PID_RE = /^p_[a-z0-9]{6,24}$/;
const TOKEN_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PASS_PREFIX = 'es-studio:pass:';
const PENDING_KEY = 'es-studio:pending';
const PENDING_MAX_AGE = 7 * 24 * 3600 * 1000;
const REQUEST_TIMEOUT = 15000;

export class GateError extends Error {
  constructor(code, userMessage, cause) {
    super(userMessage);
    this.name = 'GateError';
    this.code = code;
    this.userMessage = userMessage;
    if (cause) this.cause = cause;
  }
}

const MSG = {
  bad_input: 'We could not start checkout for this design. Reload the page and try again.',
  host: 'Checkout is only available on www.ecomswiftllc.com. Open this tool there to download your design.',
  network: 'We could not reach checkout. Check your connection and try again.',
  server: `Checkout is busy right now. Try again in a minute, or email ${SUPPORT_EMAIL}.`,
  bad_response: `Checkout sent an unexpected answer, so we stopped before taking you anywhere. Try again, or email ${SUPPORT_EMAIL}.`,
  navigation: 'Your browser did not open the checkout. Allow redirects for this site and try again.',
  confirm_network: 'We could not confirm your payment yet. Check your connection and press Already paid, then Restore my download.',
  confirm_server: `We could not confirm your payment right now. Try Restore again in a minute, or email ${SUPPORT_EMAIL} with your receipt.`,
  unknown: `That payment link is not valid. If you paid, email ${SUPPORT_EMAIL} with your receipt and we will fix it.`,
  exhausted: `This payment has already been restored on several devices. Email ${SUPPORT_EMAIL} with your receipt and we will help.`,
  expired: 'Your pass for this design has ended. Editing is still free; buy a new pass to download again.'
};

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const never = () => new Promise(() => {});

function defaultEnv() {
  return {
    now: () => Date.now(),
    fetch: (...a) => globalThis.fetch(...a),
    location: () => globalThis.location,
    history: () => globalThis.history,
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: t => globalThis.clearTimeout(t),
    local: () => { try { return globalThis.localStorage || null; } catch (e) { return null; } },
    session: () => { try { return globalThis.sessionStorage || null; } catch (e) { return null; } },
    sleep: ms => new Promise(r => globalThis.setTimeout(r, ms)),
    navigationTimeoutMs: 30000,
    pollDelayMs: 1500,
    pollTries: 4
  };
}

export function createGate(overrides = {}) {
  const env = { ...defaultEnv(), ...overrides };
  const mem = new Map(); // last resort when storage is blocked (private mode, sandboxed frames)
  let inflight = null;

  // ---------- storage that never throws ----------
  const stores = () => [env.local, env.session].map(f => { try { return f() || null; } catch (e) { return null; } });
  function sGet(key) {
    for (const st of stores()) {
      try { if (st) { const v = st.getItem(key); if (v != null) return v; } } catch (e) { /* try the next store */ }
    }
    return mem.has(key) ? mem.get(key) : null;
  }
  function sSet(key, val) {
    let stored = false;
    for (const st of stores()) {
      try { if (st) { st.setItem(key, val); stored = true; break; } } catch (e) { /* quota or private mode: try the next */ }
    }
    if (!stored) mem.set(key, val); else mem.delete(key);
    return stored;
  }
  function sDel(key) {
    mem.delete(key);
    for (const st of stores()) { try { if (st) st.removeItem(key); } catch (e) { /* ignore */ } }
  }
  const sJson = key => { try { const raw = sGet(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } };

  // ---------- helpers ----------
  const toolInfo = tool => {
    const t = String(tool || '');
    if (SLUGS[t]) return { tool: t, slug: SLUGS[t] };
    if (SLUG_TO_TOOL[t]) return { tool: SLUG_TO_TOOL[t], slug: t };
    return null;
  };
  const loc = () => env.location() || null;
  const hostname = () => { const l = loc(); return l && l.hostname ? String(l.hostname).toLowerCase() : ''; };
  const searchParams = () => { try { return new URLSearchParams((loc() && loc().search) || ''); } catch (e) { return new URLSearchParams(''); } };
  const isTestMode = () => hostname() === 'localhost' && searchParams().get('gate') === 'test';
  const isLiveHost = () => LIVE_HOSTS.includes(hostname());
  const origin = () => { const l = loc(); return (l && l.origin && l.origin !== 'null') ? l.origin : 'https://' + hostname(); };

  function validPass(p, now) {
    if (!isObj(p) || !Object.prototype.hasOwnProperty.call(PRICES, p.sku)) return false;
    if (typeof p.token !== 'string' || !p.token) return false;
    const paid = Date.parse(p.paidAt);
    if (!Number.isFinite(paid) || typeof p.expires !== 'number' || !Number.isFinite(p.expires)) return false;
    if (p.expires <= now) return false;                                // never trust a pass whose expiry passed
    if (p.expires - paid > TTL_MS[p.sku] + 60000) return false;        // an edited, longer-than-allowed pass is not a pass
    return true;
  }

  // ---------- public: passes ----------
  function getPass(projectId) {
    const pid = String(projectId || '');
    if (!PID_RE.test(pid)) return null;
    const p = sJson(PASS_PREFIX + pid);
    if (validPass(p, env.now())) return { sku: p.sku, token: p.token, paidAt: p.paidAt, expires: p.expires };
    if (p) sDel(PASS_PREFIX + pid);
    return null;
  }
  function hasAccess(projectId, needSku = 'export') {
    const p = getPass(projectId);
    if (!p) return false;
    if (p.sku === 'logokit') return needSku === 'export' || needSku === 'logokit';
    return p.sku === needSku;
  }
  function storePass(pid, sku, token, paidAtIso, expiresMs) {
    const pass = { sku, token, paidAt: paidAtIso, expires: expiresMs };
    sSet(PASS_PREFIX + pid, JSON.stringify(pass));
    return pass;
  }

  // ---------- network ----------
  async function getJson(url) {
    let ctl = null, timer = null;
    try { ctl = typeof AbortController === 'function' ? new AbortController() : null; } catch (e) { ctl = null; }
    if (ctl) timer = env.setTimeout(() => { try { ctl.abort(); } catch (e) { /* ignore */ } }, REQUEST_TIMEOUT);
    let res;
    try {
      res = await env.fetch(url, { method: 'GET', credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' }, ...(ctl ? { signal: ctl.signal } : {}) });
    } catch (e) {
      throw new GateError('network', MSG.network, e);
    } finally { if (timer != null) env.clearTimeout(timer); }
    let body = null;
    try { body = await res.json(); } catch (e) { body = null; }
    return { status: res.status, body };
  }

  // ---------- public: checkout ----------
  async function startCheckout(opts) {
    try {
      const { sku, tool, projectId } = opts || {};
      const t = toolInfo(tool);
      if (!Object.prototype.hasOwnProperty.call(PRICES, sku) || !t || !PID_RE.test(String(projectId || '')) || (sku === 'logokit' && t.tool !== 'logo')) {
        throw new GateError('bad_input', MSG.bad_input);
      }
      if (isTestMode()) {
        // localhost stand-in for automated tests only: grants a pass without any payment.
        const now = env.now();
        return storePass(projectId, sku, 'test', new Date(now).toISOString(), now + TTL_MS[sku]);
      }
      if (!isLiveHost()) throw new GateError('host', MSG.host);

      const qs = `sku=${encodeURIComponent(sku)}&tool=${encodeURIComponent(t.slug)}&pid=${encodeURIComponent(projectId)}`;
      const { status, body } = await getJson(`${origin()}/_functions/toolCheckout?${qs}`);
      if (status === 400) throw new GateError('bad_input', MSG.bad_input);
      if (status < 200 || status >= 300) throw new GateError('server', MSG.server);
      const url = isObj(body) ? body.url : null;
      const token = isObj(body) ? body.token : null;
      let target = null;
      try { target = new URL(String(url)); } catch (e) { target = null; }
      if (!target || target.protocol !== 'https:' || !LIVE_HOSTS.includes(target.hostname) || !/^\/checkout\/?$/.test(target.pathname) || !TOKEN_RE.test(String(token))) {
        throw new GateError('bad_response', MSG.bad_response);
      }

      // Keep the design and the pass token so the buyer comes back to exactly this state.
      let project = null;
      const saved = sJson('es-studio:' + t.tool);
      if (saved && isObj(saved.project) && saved.project.id === projectId) project = saved.project;
      sSet(PENDING_KEY, JSON.stringify({ v: 1, sku, tool: t.tool, slug: t.slug, pid: projectId, token, ts: env.now(), project }));

      env.location().assign(target.href);
      // A real navigation unloads the page, so this promise simply never settles. If the browser refused to
      // navigate (or the page came back from the back/forward cache) the caller gets an error after a while.
      return await new Promise((_, reject) => {
        const timer = env.setTimeout(() => reject(new GateError('navigation', MSG.navigation)), env.navigationTimeoutMs);
        if (timer && typeof timer.unref === 'function') timer.unref();
      });
    } catch (e) {
      throw e instanceof GateError ? e : new GateError('server', MSG.server, e);
    }
  }

  // ---------- public: coming back ----------
  function stripTp() {
    try {
      const l = loc(), h = env.history();
      if (!l || !h || typeof h.replaceState !== 'function') return;
      const u = new URL(l.href);
      if (!u.searchParams.has('tp')) return;
      u.searchParams.delete('tp');
      h.replaceState(h.state, '', u.pathname + u.search + u.hash);
    } catch (e) { /* not worth failing for */ }
  }
  const readPending = () => {
    const p = sJson(PENDING_KEY);
    if (!isObj(p) || typeof p.token !== 'string' || !TOKEN_RE.test(p.token)) return null;
    if (typeof p.ts === 'number' && env.now() - p.ts > PENDING_MAX_AGE) { sDel(PENDING_KEY); return null; }
    return p;
  };

  function restoreProject(pending, tool, pid) {
    // Put the saved design back unless the editor already holds a copy of this very project.
    try {
      const pr = pending && isObj(pending.project) ? pending.project : null;
      if (!pr || pr.id !== pid || !SLUGS[tool]) return;
      const key = 'es-studio:' + tool;
      const cur = sJson(key);
      if (cur && isObj(cur.project) && cur.project.id === pid) return;
      sSet(key, JSON.stringify({ v: 1, savedAt: env.now(), project: pr }));
    } catch (e) { /* the editor also restores from the pending record */ }
  }

  async function redeemOnce() {
    const fromUrl = searchParams().get('tp');
    const pending = readPending();
    let token = null, source = null;
    if (fromUrl != null) {
      source = 'url';
      if (TOKEN_RE.test(fromUrl)) token = fromUrl;
    } else if (pending && !getPass(pending.pid)) {
      source = 'pending'; token = pending.token;
    }
    if (fromUrl != null) stripTp();
    if (!source) return null;
    if (!token) throw new GateError('unknown', MSG.unknown);

    // Already redeemed on this device: do not spend another claim.
    if (pending && pending.token === token && PID_RE.test(String(pending.pid))) {
      const have = getPass(pending.pid);
      if (have && have.token === token) { sDel(PENDING_KEY); return { sku: have.sku, token: have.token, paidAt: have.paidAt }; }
    }
    // A link opened on a device with no record: remember the token so Restore can retry if the network fails now.
    if (!pending || pending.token !== token) sSet(PENDING_KEY, JSON.stringify({ v: 1, token, ts: env.now() }));
    const keep = readPending() || { token };

    const url = `${origin()}/_functions/toolStatus?tp=${encodeURIComponent(token)}`;
    const tries = source === 'url' ? env.pollTries : 1;
    for (let i = 0; i < tries; i++) {
      let r;
      try { r = await getJson(url); } catch (e) { throw new GateError('confirm_network', MSG.confirm_network, e); }
      const b = isObj(r.body) ? r.body : {};
      if (r.status >= 500) throw new GateError('server', MSG.confirm_server);
      if (r.status === 400) { sDel(PENDING_KEY); throw new GateError('unknown', MSG.unknown); }
      if (b.paid === true) {
        const t = toolInfo(b.tool) || toolInfo(keep.tool);
        const pid = PID_RE.test(String(b.pid || '')) ? b.pid : keep.pid;
        const sku = Object.prototype.hasOwnProperty.call(PRICES, b.sku) ? b.sku : null;
        const paidMs = Date.parse(b.paidAt);
        if (!sku || !PID_RE.test(String(pid || '')) || !Number.isFinite(paidMs)) throw new GateError('bad_response', MSG.bad_response);
        let expires = paidMs + TTL_MS[sku];
        const srv = Date.parse(b.expires);
        if (Number.isFinite(srv)) expires = Math.min(expires, srv);
        if (expires <= env.now()) { sDel(PENDING_KEY); throw new GateError('expired', MSG.expired); }
        const pass = storePass(pid, sku, token, new Date(paidMs).toISOString(), expires);
        if (t) restoreProject(keep, t.tool, pid);
        sDel(PENDING_KEY);
        return { sku: pass.sku, token: pass.token, paidAt: pass.paidAt };
      }
      if (b.status === 'exhausted') throw new GateError('exhausted', MSG.exhausted);
      if (b.status === 'expired') {
        sDel(PENDING_KEY);
        if (source === 'url') throw new GateError('expired', MSG.expired);
        return null;
      }
      if (b.status === 'unknown') {
        sDel(PENDING_KEY);
        if (source === 'url') throw new GateError('unknown', MSG.unknown);
        return null;
      }
      // pending (or anything else): payment may still be settling
      if (i < tries - 1) await env.sleep(env.pollDelayMs);
    }
    return null; // not paid (yet); the token stays saved so Restore can try again
  }

  function redeemReturn() {
    if (!inflight) inflight = redeemOnce().catch(e => { throw e instanceof GateError ? e : new GateError('server', MSG.confirm_server, e); }).finally(() => { inflight = null; });
    return inflight;
  }

  return { getPass, hasAccess, startCheckout, redeemReturn };
}

const _default = createGate();
export const getPass = projectId => _default.getPass(projectId);
export const hasAccess = (projectId, needSku) => _default.hasAccess(projectId, needSku);
export const startCheckout = opts => _default.startCheckout(opts);
export const redeemReturn = () => _default.redeemReturn();
