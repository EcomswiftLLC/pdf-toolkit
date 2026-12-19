// Unit tests for js/kits/studio/gate.js with a fake fetch, fake storage and fake location.
// Run: node --test studio-test/gate.test.mjs   (or node studio-test/gate.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGate, GateError, PRICES } from '../js/kits/studio/gate.js';

const TOKEN = '3772e2ef-2c57-4c19-83ed-6642b0646610';
const TOKEN2 = '558ce07c-2e9a-4244-93ed-6937397db613';
const PID = 'p_abc123xyz';
const HOUR = 3600 * 1000;

class Store {
  constructor(opts = {}) { this.m = new Map(); this.failSet = !!opts.failSet; this.failGet = !!opts.failGet; }
  getItem(k) { if (this.failGet) throw new Error('blocked'); return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { if (this.failSet) throw new Error('QuotaExceededError'); this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
function fakeLocation(href) {
  const l = { assigned: [], set(h) { const u = new URL(h); Object.assign(l, { href: u.href, search: u.search, hostname: u.hostname, origin: u.origin }); }, assign(u) { l.assigned.push(u); } };
  l.set(href);
  return l;
}
function mk({ href = 'https://www.ecomswiftllc.com/online-tools/free-logo-maker', now = Date.parse('2026-12-19T12:00:00Z'), replies = [], local = new Store(), session = new Store(), navMs = 15, tries = 3 } = {}) {
  const location = fakeLocation(href);
  const calls = [];
  const replaced = [];
  const history = { state: null, replaceState(s, t, url) { replaced.push(url); location.set(new URL(url, location.href).href); } };
  const queue = [...replies];
  const env = {
    now: () => now,
    location: () => location,
    history: () => history,
    local: () => local,
    session: () => session,
    sleep: async () => {},
    navigationTimeoutMs: navMs,
    pollDelayMs: 0,
    pollTries: tries,
    fetch: async (url, opts) => {
      calls.push({ url: String(url), opts });
      const r = queue.length > 1 ? queue.shift() : queue[0];
      if (r instanceof Error) throw r;
      return { status: r.status ?? 200, ok: (r.status ?? 200) < 300, json: async () => { if (r.badJson) throw new Error('bad json'); return r.body; } };
    }
  };
  return { gate: createGate(env), location, calls, replaced, local, session, env, now };
}
const paidBody = (o = {}) => ({ paid: true, sku: 'export', tool: 'free-logo-maker', pid: PID, paidAt: '2026-12-19T11:59:00.000Z', expires: '2026-12-20T11:59:00.000Z', claims: 1, ...o });
const project = { id: PID, tool: 'logo', els: [{ id: 'e_1', type: 'text' }], name: 'Lumen & Oak' };
const seedAutosave = (store, tool = 'logo', p = project) => store.setItem('es-studio:' + tool, JSON.stringify({ v: 1, savedAt: 1, project: p }));
const raceNever = async p => Promise.race([p.then(() => 'resolved', () => 'rejected'), new Promise(r => setTimeout(() => r('pending'), 5))]);

test('prices are the contract values', () => {
  assert.deepEqual(PRICES, { export: 0.99, logokit: 3.99 });
});

test('getPass: empty, valid, expired, tampered and garbage', () => {
  const { gate, local, now } = mk();
  assert.equal(gate.getPass(PID), null);
  assert.equal(gate.getPass('nope'), null);
  assert.equal(gate.getPass(undefined), null);
  const good = { sku: 'export', token: TOKEN, paidAt: new Date(now - HOUR).toISOString(), expires: now + 23 * HOUR };
  local.setItem('es-studio:pass:' + PID, JSON.stringify(good));
  assert.deepEqual(gate.getPass(PID), good);
  // expired
  local.setItem('es-studio:pass:' + PID, JSON.stringify({ ...good, expires: now - 1 }));
  assert.equal(gate.getPass(PID), null);
  assert.equal(local.getItem('es-studio:pass:' + PID), null, 'expired pass is removed');
  // longer than the product allows
  local.setItem('es-studio:pass:' + PID, JSON.stringify({ ...good, expires: now + 400 * HOUR }));
  assert.equal(gate.getPass(PID), null);
  // unknown sku, garbage, non numeric expiry
  local.setItem('es-studio:pass:' + PID, JSON.stringify({ ...good, sku: 'free' }));
  assert.equal(gate.getPass(PID), null);
  local.setItem('es-studio:pass:' + PID, '{not json');
  assert.equal(gate.getPass(PID), null);
  local.setItem('es-studio:pass:' + PID, JSON.stringify({ ...good, expires: '9999999999999' }));
  assert.equal(gate.getPass(PID), null);
});

test('hasAccess: a logokit pass also covers export, not the other way round', () => {
  const { gate, local, now } = mk();
  const p = sku => JSON.stringify({ sku, token: TOKEN, paidAt: new Date(now).toISOString(), expires: now + (sku === 'logokit' ? 7 * 24 : 24) * HOUR - 1000 });
  local.setItem('es-studio:pass:' + PID, p('export'));
  assert.equal(gate.hasAccess(PID, 'export'), true);
  assert.equal(gate.hasAccess(PID, 'logokit'), false);
  assert.equal(gate.hasAccess(PID), true, 'default need is export');
  local.setItem('es-studio:pass:' + PID, p('logokit'));
  assert.equal(gate.hasAccess(PID, 'export'), true);
  assert.equal(gate.hasAccess(PID, 'logokit'), true);
  assert.equal(gate.hasAccess('p_other00', 'export'), false);
});

test('startCheckout rejects bad input with a human message and no network call', async () => {
  for (const bad of [
    { sku: 'free', tool: 'logo', projectId: PID },
    { sku: 'export', tool: 'banner', projectId: PID },
    { sku: 'export', tool: 'logo', projectId: 'x' },
    { sku: 'export', tool: 'logo', projectId: 'P_ABCDEF' },
    { sku: 'logokit', tool: 'flyer', projectId: PID },
    null
  ]) {
    const { gate, calls } = mk({ replies: [{ body: {} }] });
    await assert.rejects(() => gate.startCheckout(bad), e => e instanceof GateError && e.code === 'bad_input' && /try again/i.test(e.userMessage));
    assert.equal(calls.length, 0);
  }
});

test('test stand-in mode only works on localhost with ?gate=test', async () => {
  const ok = mk({ href: 'http://localhost:8781/page.html?gate=test' });
  const pass = await ok.gate.startCheckout({ sku: 'export', tool: 'logo', projectId: PID });
  assert.equal(pass.sku, 'export');
  assert.equal(ok.gate.hasAccess(PID, 'export'), true);
  assert.equal(ok.calls.length, 0);
  for (const href of ['http://localhost:8781/page.html', 'https://ecomswiftllc.github.io/pdf-toolkit/?gate=test', 'https://evil.example/?gate=test', 'https://www.ecomswiftllc.com/online-tools/free-logo-maker?gate=test', 'http://localhost.evil.example/?gate=test']) {
    const m = mk({ href });
    await assert.rejects(() => m.gate.startCheckout({ sku: 'export', tool: 'logo', projectId: PID }), e => e.code === 'host' || e.code === 'network' || e.code === 'bad_response');
    assert.equal(m.gate.hasAccess(PID, 'export'), false, href);
  }
});

test('startCheckout (live): one request with only sku/tool/pid, pending saved with the design, navigates to Wix checkout', async () => {
  const url = 'https://www.ecomswiftllc.com/checkout?checkoutId=520debda-985c-46b5-88ad-464001f92a46';
  const m = mk({ replies: [{ body: { url, token: TOKEN } }] });
  seedAutosave(m.local);
  const outcome = await raceNever(m.gate.startCheckout({ sku: 'export', tool: 'logo', projectId: PID }));
  assert.equal(outcome, 'pending', 'never resolves on success');
  assert.equal(m.calls.length, 1);
  const u = new URL(m.calls[0].url);
  assert.equal(u.origin + u.pathname, 'https://www.ecomswiftllc.com/_functions/toolCheckout');
  assert.deepEqual([...u.searchParams.keys()].sort(), ['pid', 'sku', 'tool']);
  assert.equal(u.searchParams.get('tool'), 'free-logo-maker');
  assert.equal(u.searchParams.get('sku'), 'export');
  assert.equal(u.searchParams.get('pid'), PID);
  assert.equal(m.calls[0].opts.credentials, 'same-origin');
  assert.deepEqual(m.location.assigned, [url]);
  const pend = JSON.parse(m.local.getItem('es-studio:pending'));
  assert.equal(pend.token, TOKEN);
  assert.equal(pend.pid, PID);
  assert.equal(pend.project.id, PID);
  assert.deepEqual(Object.keys(pend).sort(), ['pid', 'project', 'sku', 'slug', 'token', 'tool', 'ts', 'v']);
  assert.equal(m.gate.hasAccess(PID, 'export'), false, 'leaving for checkout grants nothing');
});

test('startCheckout: if the browser does not navigate the caller gets a clear error', async () => {
  const url = 'https://www.ecomswiftllc.com/checkout?checkoutId=520debda-985c-46b5-88ad-464001f92a46';
  const m = mk({ replies: [{ body: { url, token: TOKEN } }], navMs: 5 });
  await assert.rejects(() => m.gate.startCheckout({ sku: 'logokit', tool: 'logo', projectId: PID }), e => e.code === 'navigation' && e.userMessage.length > 20);
  assert.equal(new URL(m.calls[0].url).searchParams.get('sku'), 'logokit');
});

test('startCheckout: untrusted or broken server answers never navigate', async () => {
  const good = 'https://www.ecomswiftllc.com/checkout?checkoutId=520debda-985c-46b5-88ad-464001f92a46';
  const cases = [
    [{ body: { url: 'https://evil.example/checkout', token: TOKEN } }, 'bad_response'],
    [{ body: { url: 'javascript:alert(1)', token: TOKEN } }, 'bad_response'],
    [{ body: { url: 'http://www.ecomswiftllc.com/checkout?x=1', token: TOKEN } }, 'bad_response'],
    [{ body: { url: 'https://www.ecomswiftllc.com/other', token: TOKEN } }, 'bad_response'],
    [{ body: { url: 'https://www.ecomswiftllc.com.evil.example/checkout', token: TOKEN } }, 'bad_response'],
    [{ body: { url: good, token: 'not-a-guid' } }, 'bad_response'],
    [{ body: {}, badJson: false }, 'bad_response'],
    [{ badJson: true }, 'bad_response'],
    [{ status: 400, body: { error: 'bad_request' } }, 'bad_input'],
    [{ status: 500, body: { error: 'checkout' } }, 'server'],
    [new TypeError('Failed to fetch'), 'network']
  ];
  for (const [reply, code] of cases) {
    const m = mk({ replies: [reply] });
    await assert.rejects(() => m.gate.startCheckout({ sku: 'export', tool: 'poster', projectId: PID }), e => e instanceof GateError && e.code === code && !!e.userMessage, code);
    assert.deepEqual(m.location.assigned, []);
    assert.equal(m.local.getItem('es-studio:pending'), null);
  }
});

test('the live gate refuses to run on a foreign host', async () => {
  const m = mk({ href: 'https://ecomswiftllc.github.io/pdf-toolkit/' , replies: [{ body: {} }] });
  await assert.rejects(() => m.gate.startCheckout({ sku: 'export', tool: 'logo', projectId: PID }), e => e.code === 'host' && /www\.ecomswiftllc\.com/.test(e.userMessage));
  assert.equal(m.calls.length, 0);
});

test('redeemReturn: paid link stores the pass, restores the design, strips ?tp and clears pending', async () => {
  const href = 'https://www.ecomswiftllc.com/online-tools/free-logo-maker?tp=' + TOKEN + '&utm=x#top';
  const m = mk({ href, replies: [{ body: paidBody() }] });
  m.local.setItem('es-studio:pending', JSON.stringify({ v: 1, sku: 'export', tool: 'logo', slug: 'free-logo-maker', pid: PID, token: TOKEN, ts: m.now - 60000, project }));
  const out = await m.gate.redeemReturn();
  assert.deepEqual(out, { sku: 'export', token: TOKEN, paidAt: '2026-12-19T11:59:00.000Z' });
  assert.equal(m.calls.length, 1);
  assert.equal(m.calls[0].url, 'https://www.ecomswiftllc.com/_functions/toolStatus?tp=' + TOKEN);
  assert.deepEqual(m.replaced, ['/online-tools/free-logo-maker?utm=x#top']);
  assert.equal(m.location.search, '?utm=x');
  const pass = m.gate.getPass(PID);
  assert.equal(pass.token, TOKEN);
  assert.equal(pass.expires, Date.parse('2026-12-20T11:59:00.000Z'));
  assert.equal(m.gate.hasAccess(PID, 'export'), true);
  assert.equal(m.local.getItem('es-studio:pending'), null);
  assert.equal(JSON.parse(m.local.getItem('es-studio:logo')).project.id, PID, 'design restored for the editor');
});

test('redeemReturn does not overwrite a newer autosave of the same design', async () => {
  const m = mk({ href: 'https://www.ecomswiftllc.com/online-tools/free-logo-maker?tp=' + TOKEN, replies: [{ body: paidBody() }] });
  seedAutosave(m.local, 'logo', { ...project, name: 'NEWER EDIT' });
  m.local.setItem('es-studio:pending', JSON.stringify({ v: 1, tool: 'logo', pid: PID, token: TOKEN, ts: m.now, project }));
  await m.gate.redeemReturn();
  assert.equal(JSON.parse(m.local.getItem('es-studio:logo')).project.name, 'NEWER EDIT');
});

test('redeemReturn on a device with no record (link opened elsewhere) uses the server pid and tool', async () => {
  const m = mk({ href: 'https://www.ecomswiftllc.com/online-tools/free-logo-maker?tp=' + TOKEN, replies: [{ body: paidBody({ sku: 'logokit', paidAt: '2026-12-19T11:59:00.000Z', expires: '2026-12-26T11:59:00.000Z' }) }] });
  const out = await m.gate.redeemReturn();
  assert.equal(out.sku, 'logokit');
  assert.equal(m.gate.hasAccess(PID, 'export'), true);
  assert.equal(m.gate.hasAccess(PID, 'logokit'), true);
  assert.equal(m.gate.getPass(PID).expires, Date.parse('2026-12-26T11:59:00.000Z'));
});

test('redeemReturn without ?tp checks the pending token (Restore button)', async () => {
  const m = mk({ replies: [{ body: paidBody() }] });
  m.local.setItem('es-studio:pending', JSON.stringify({ v: 1, tool: 'logo', pid: PID, token: TOKEN, ts: m.now - HOUR, project }));
  const out = await m.gate.redeemReturn();
  assert.equal(out.sku, 'export');
  assert.equal(m.calls.length, 1);
  assert.deepEqual(m.replaced, [], 'nothing to strip');
});

test('redeemReturn does nothing when there is no ?tp and no pending token', async () => {
  const m = mk({ replies: [{ body: paidBody() }] });
  assert.equal(await m.gate.redeemReturn(), null);
  assert.equal(m.calls.length, 0);
});

test('redeemReturn does not spend another claim when this device already holds the pass', async () => {
  const m = mk({ href: 'https://www.ecomswiftllc.com/online-tools/free-logo-maker?tp=' + TOKEN, replies: [{ body: paidBody() }] });
  m.local.setItem('es-studio:pending', JSON.stringify({ v: 1, tool: 'logo', pid: PID, token: TOKEN, ts: m.now, project }));
  await m.gate.redeemReturn();
  const again = mk({ href: m.location.href, replies: [{ body: paidBody({ claims: 2 }) }], local: m.local });
  again.location.set('https://www.ecomswiftllc.com/online-tools/free-logo-maker?tp=' + TOKEN);
  m.local.setItem('es-studio:pending', JSON.stringify({ v: 1, tool: 'logo', pid: PID, token: TOKEN, ts: m.now, project }));
  const out = await again.gate.redeemReturn();
  assert.equal(out.token, TOKEN);
  assert.equal(again.calls.length, 0);
});

test('redeemReturn: still pending after the polls returns null and keeps the token', async () => {
  const m = mk({ href: 'https://www.ecomswiftllc.com/online-tools/free-logo-maker?tp=' + TOKEN, replies: [{ body: { paid: false, status: 'pending' } }], tries: 3 });
  assert.equal(await m.gate.redeemReturn(), null);
  assert.equal(m.calls.length, 3);
  assert.equal(JSON.parse(m.local.getItem('es-studio:pending')).token, TOKEN);
  assert.equal(m.gate.hasAccess(PID, 'export'), false);
});

test('redeemReturn: pending turning paid on a later poll unlocks', async () => {
  const m = mk({ href: 'https://www.ecomswiftllc.com/online-tools/free-logo-maker?tp=' + TOKEN, replies: [{ body: { paid: false, status: 'pending' } }, { body: paidBody() }] });
  const out = await m.gate.redeemReturn();
  assert.equal(out.sku, 'export');
  assert.equal(m.calls.length, 2);
});

test('redeemReturn: exhausted, expired, unknown and garbled links give clear errors and no pass', async () => {
  const exhausted = mk({ href: 'https://www.ecomswiftllc.com/x?tp=' + TOKEN, replies: [{ body: { paid: false, status: 'exhausted' } }] });
  await assert.rejects(() => exhausted.gate.redeemReturn(), e => e.code === 'exhausted' && /support@ecomswiftllc\.com/.test(e.userMessage));
  assert.equal(exhausted.gate.hasAccess(PID), false);

  const expired = mk({ href: 'https://www.ecomswiftllc.com/x?tp=' + TOKEN, replies: [{ body: { paid: false, status: 'expired' } }] });
  await assert.rejects(() => expired.gate.redeemReturn(), e => e.code === 'expired');

  const unknown = mk({ href: 'https://www.ecomswiftllc.com/x?tp=' + TOKEN2, replies: [{ body: { paid: false, status: 'unknown' } }] });
  await assert.rejects(() => unknown.gate.redeemReturn(), e => e.code === 'unknown');
  assert.equal(unknown.local.getItem('es-studio:pending'), null);

  const garbled = mk({ href: 'https://www.ecomswiftllc.com/x?tp=../../etc/passwd', replies: [{ body: paidBody() }] });
  await assert.rejects(() => garbled.gate.redeemReturn(), e => e.code === 'unknown');
  assert.equal(garbled.calls.length, 0, 'a garbled token is never sent');
  assert.equal(garbled.location.search, '', 'but it is still stripped from the address bar');
});

test('redeemReturn: a stale paid answer (pass already over) is refused', async () => {
  const m = mk({ href: 'https://www.ecomswiftllc.com/x?tp=' + TOKEN, replies: [{ body: paidBody({ paidAt: '2026-12-17T08:00:00.000Z', expires: '2026-12-18T08:00:00.000Z' }) }] });
  await assert.rejects(() => m.gate.redeemReturn(), e => e.code === 'expired');
  assert.equal(m.gate.getPass(PID), null);
});

test('redeemReturn never grants more time than the product allows, even if the server says so', async () => {
  const m = mk({ href: 'https://www.ecomswiftllc.com/x?tp=' + TOKEN, replies: [{ body: paidBody({ expires: '2030-01-01T00:00:00.000Z' }) }] });
  await m.gate.redeemReturn();
  assert.equal(m.gate.getPass(PID).expires, Date.parse('2026-12-19T11:59:00.000Z') + 24 * HOUR);
});

test('redeemReturn refuses odd server answers (unknown sku, missing pid, bad date)', async () => {
  for (const body of [paidBody({ sku: 'free' }), paidBody({ pid: 'zzz' }), paidBody({ paidAt: 'yesterday' })]) {
    const m = mk({ href: 'https://www.ecomswiftllc.com/x?tp=' + TOKEN, replies: [{ body }] });
    await assert.rejects(() => m.gate.redeemReturn(), e => e instanceof GateError, JSON.stringify(body));
    assert.equal(m.gate.hasAccess(PID), false);
  }
});

test('redeemReturn: network and server failures keep the token for a later Restore', async () => {
  const net = mk({ href: 'https://www.ecomswiftllc.com/x?tp=' + TOKEN, replies: [new TypeError('Failed to fetch')] });
  await assert.rejects(() => net.gate.redeemReturn(), e => e.code === 'confirm_network' && /connection/i.test(e.userMessage));
  assert.equal(JSON.parse(net.local.getItem('es-studio:pending')).token, TOKEN);
  const srv = mk({ href: 'https://www.ecomswiftllc.com/x?tp=' + TOKEN, replies: [{ status: 500, body: { paid: false, status: 'error' } }] });
  await assert.rejects(() => srv.gate.redeemReturn(), e => e.code === 'server');
  assert.equal(JSON.parse(srv.local.getItem('es-studio:pending')).token, TOKEN);
});

test('two redeemReturn calls at once share one request', async () => {
  const m = mk({ href: 'https://www.ecomswiftllc.com/x?tp=' + TOKEN, replies: [{ body: paidBody() }] });
  const [a, b] = await Promise.all([m.gate.redeemReturn(), m.gate.redeemReturn()]);
  assert.deepEqual(a, b);
  assert.equal(m.calls.length, 1);
});

test('private mode: blocked storage does not break checkout or redeeming', async () => {
  const blocked = () => new Store({ failSet: true, failGet: true });
  const url = 'https://www.ecomswiftllc.com/checkout?checkoutId=520debda-985c-46b5-88ad-464001f92a46';
  const m = mk({ replies: [{ body: { url, token: TOKEN } }], local: blocked(), session: blocked() });
  const outcome = await raceNever(m.gate.startCheckout({ sku: 'export', tool: 'logo', projectId: PID }));
  assert.equal(outcome, 'pending');
  assert.deepEqual(m.location.assigned, [url]);

  const r = mk({ href: 'https://www.ecomswiftllc.com/x?tp=' + TOKEN, replies: [{ body: paidBody() }], local: blocked(), session: blocked() });
  const out = await r.gate.redeemReturn();
  assert.equal(out.sku, 'export');
  assert.equal(r.gate.hasAccess(PID, 'export'), true, 'kept in memory for this visit');
});

test('no storage objects at all (sandboxed frame) is tolerated', async () => {
  const m = mk({ href: 'https://www.ecomswiftllc.com/x?tp=' + TOKEN, replies: [{ body: paidBody() }] });
  const bare = createGate({ ...m.env, local: () => null, session: () => { throw new Error('SecurityError'); } });
  const out = await bare.redeemReturn();
  assert.equal(out.sku, 'export');
  assert.equal(bare.hasAccess(PID), true);
});

test('only sku, tool, pid and the opaque token ever leave the browser', async () => {
  const url = 'https://www.ecomswiftllc.com/checkout?checkoutId=520debda-985c-46b5-88ad-464001f92a46';
  const m = mk({ replies: [{ body: { url, token: TOKEN } }], navMs: 5 });
  seedAutosave(m.local);
  await m.gate.startCheckout({ sku: 'export', tool: 'logo', projectId: PID }).catch(() => {});
  const r = mk({ href: 'https://www.ecomswiftllc.com/x?tp=' + TOKEN, replies: [{ body: paidBody() }] });
  await r.gate.redeemReturn();
  for (const c of [...m.calls, ...r.calls]) {
    const u = new URL(c.url);
    assert.ok(['/_functions/toolCheckout', '/_functions/toolStatus'].includes(u.pathname));
    assert.ok([...u.searchParams.keys()].every(k => ['sku', 'tool', 'pid', 'tp'].includes(k)), c.url);
    assert.equal(c.opts.method, 'GET');
    assert.equal(c.opts.body, undefined);
    assert.ok(!/@/.test(c.url));
  }
});
