// Optional on-device AI for the writing tools. One panel, one button, nothing leaves the visitor's computer.
//
//   aiPanel({ label, about, getPrompt, onResult, languages? }) -> { el, destroy() }
//     label      the button text, e.g. "Rewrite with on-device AI"
//     about      one sentence that says what the button does with the text
//     getPrompt  () => ({ system, user }) or null when there is nothing to work on. Called when the button is pressed.
//     onResult   (text, done, info) => void. `text` is everything written so far, not only the newest piece.
//                done is true on the last call. info.stopped or info.failed is true when that text is unfinished.
//     languages  language codes of the text, default ['en']. The browser's model knows en, es, ja, de and fr.
//   Put el on the page straight away: it stays hidden unless this browser can really run the model.
//   Call destroy() from your cleanup function. Styles are the .wr-ai rules in css/kit-write.css.
//
// Checked in the official docs on 25 December 2026 (developer.chrome.com/docs/ai, learn.microsoft.com/microsoft-edge/web-ai):
//   Prompt API (LanguageModel)     open to every web page in Chrome 148 and later on desktop, no trial and no key
//   Summarizer                     open in Chrome 138 and later on desktop
//   Writer, Rewriter, Proofreader  origin trial or flag only, so they are not used here
//   Edge                           all of them need an origin trial or a flag, so in Edge the panel normally stays hidden
// The Prompt API alone covers every use on this site, so it is the only one called.
import { h, icon, announce } from '../../ui.js';

const api = () => (typeof globalThis.LanguageModel === 'function' && typeof globalThis.LanguageModel.create === 'function' ? globalThis.LanguageModel : null);
const langOptions = languages => ({ expectedInputs: [{ type: 'text', languages }], expectedOutputs: [{ type: 'text', languages }] });

// 'none' | 'ready' | 'download' | 'downloading'. Only asks, never starts a download.
export async function aiSupport(languages = ['en']) {
  const LM = api(); if (!LM) return 'none';
  try { return { available: 'ready', downloadable: 'download', downloading: 'downloading' }[await LM.availability(langOptions(languages))] || 'none'; } catch (e) { return 'none'; }
}

const DOWNLOAD_NOTE = 'Your browser has to download its own AI model first. It does this once, for all websites. The download can be a few GB, so use Wi-Fi or another connection without a data limit.';
function plainError(e, downloading) {
  const n = (e && e.name) || '';
  if (n === 'QuotaExceededError') return 'The text is too long for the on-device model. Try a shorter part of it.';
  if (n === 'NotSupportedError') return 'The on-device model does not support this language or request.';
  if (n === 'NotAllowedError') return 'The browser did not allow the on-device model. It may be switched off in the browser settings or by your organization.';
  if (n === 'NetworkError' || downloading) return 'The model could not be downloaded. Check your connection and your free disk space, then try again.';
  return 'The on-device model stopped before it finished. Try again, or use a shorter text.';
}

export function aiPanel({ label = 'Use on-device AI', about = '', getPrompt, onResult, languages = ['en'] }) {
  let state = 'none', job = null, dead = false;
  const btn = h('button', { class: 'btn btn-quiet wr-ai-go', type: 'button' }, label);
  const stop = h('button', { class: 'btn btn-quiet wr-ai-go', type: 'button', hidden: true }, icon('x', 'sm'), 'Stop');
  const fill = h('i'), bar = h('div', { class: 'bar wr-ai-bar', role: 'progressbar', 'aria-label': 'Model download', 'aria-valuemin': '0', 'aria-valuemax': '100', hidden: true }, fill);
  const need = h('p', { class: 'wr-ai-need', hidden: true }, DOWNLOAD_NOTE), line = h('p', { class: 'wr-ai-line', role: 'status' }), err = h('p', { class: 'wr-ai-err', role: 'alert' });
  const el = h('section', { class: 'wr-ai', 'aria-label': 'On-device AI, optional', hidden: true },
    h('div', { class: 'wr-ai-t' }, h('h2', {}, 'On-device AI', h('span', {}, 'Optional')), about ? h('p', {}, about) : null, h('p', { class: 'wr-ai-safe' }, icon('shield', 'sm'), h('span', {}, 'Your text stays on this device. AI can change meaning, so read the result.')), need),
    h('div', { class: 'wr-ai-a' }, btn, stop), h('div', { class: 'wr-ai-s' }, bar, line, err));

  async function refresh() { const s = await aiSupport(languages); if (dead || job) return; state = s; el.hidden = s === 'none'; need.hidden = !(s === 'download' || s === 'downloading'); }
  function progress(p) { // p: 0..1, or null while the browser gives no number
    bar.hidden = false; bar.classList.toggle('ind', p == null);
    if (p == null) { bar.removeAttribute('aria-valuenow'); fill.style.width = ''; } else { const n = Math.round(p * 100); bar.setAttribute('aria-valuenow', String(n)); fill.style.width = n + '%'; }
  }
  const say = t => { if (line.textContent !== t) line.textContent = t; };
  function busy(on) { btn.hidden = on; stop.hidden = !on; if (!on) { bar.hidden = true; } el.setAttribute('aria-busy', String(on)); }

  async function run() {
    if (job || dead) return; err.textContent = ''; say('');
    let prompt = null; try { prompt = getPrompt(); } catch (e) { console.warn(e); }
    if (!prompt || !String(prompt.user || '').trim()) { say('Add some text first.'); return; }
    const me = job = { ac: new AbortController(), session: null }, mine = () => job === me && !dead;
    const hadFocus = el.contains(btn.getRootNode().activeElement); let text = '', downloading = state !== 'ready', step = -1;
    busy(true); if (hadFocus) stop.focus({ preventScroll: true });
    if (downloading) { progress(null); say('Starting the model download.'); } else say('Starting the model.');
    try {
      // create() must be the first thing after the click: the browser only allows a download right after a real press
      me.session = await api().create({
        ...langOptions(languages), signal: me.ac.signal,
        ...(prompt.system ? { initialPrompts: [{ role: 'system', content: String(prompt.system) }] } : {}),
        monitor(m) {
          m.addEventListener('downloadprogress', e => {
            if (!mine() || !downloading) return; const p = e.total > 1 ? e.loaded / e.total : e.loaded; if (!(p >= 0)) return;
            if (p >= 1) { progress(null); say('Downloaded. Getting the model ready.'); return; }
            progress(p); const s = Math.floor(p * 10); if (s !== step) { step = s; say(`Downloading the model: ${Math.round(p * 100)}%.`); } // spoken every 10%, the bar moves all the time
          });
        },
      });
      if (!mine()) { me.session.destroy(); return; }
      downloading = false; state = 'ready'; need.hidden = true; bar.hidden = true; say('Writing.');
      for await (const piece of me.session.promptStreaming(String(prompt.user), { signal: me.ac.signal })) { if (!mine()) return; text += piece; onResult(text, false, {}); }
      if (!mine()) return;
      if (!text.trim()) throw new Error('empty');
      onResult(text, true, {}); say('Done.'); announce(`${label}: done.`);
    } catch (e) {
      if (dead) return; const stopped = me.ac.signal.aborted;
      if (!stopped) { console.warn('On-device AI:', e); err.textContent = plainError(e, downloading); }
      say(stopped ? (downloading ? 'Stopped. Your browser may finish the download in the background.' : 'Stopped.') : '');
      if (text) onResult(text, true, stopped ? { stopped: true } : { failed: true });
    } finally {
      try { if (me.session) me.session.destroy(); } catch (e) { /* already gone */ }
      if (job === me) { const f = el.contains(stop.getRootNode().activeElement); job = null; if (!dead) { busy(false); if (f) btn.focus({ preventScroll: true }); refresh(); } }
    }
  }
  btn.addEventListener('click', run);
  stop.addEventListener('click', () => { if (job) job.ac.abort(); });
  refresh();
  return { el, destroy() { dead = true; if (job) job.ac.abort(); } };
}
