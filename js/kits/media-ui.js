// Preview and timeline panel for the video and audio tools: a player, a thumbnail strip (video) or waveform (audio),
// a draggable start/end selection with keyboard control, exact time boxes, and optional frame capture.
// State lives in S.ext so it survives redraws: { fileId, start, end, captures: [seconds] }.
import { h, icon } from '../core.js';
import { field } from '../ui.js';
import { mb, openInput, fmtTime, parseTime, durLabel, waveform } from './media-lib.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = v => Math.round(v * 100) / 100;

// The object URL for the player, made once per file and freed with the file.
function playUrl(f) {
  if (!f._purl) {
    f._purl = URL.createObjectURL(f.file);
    const prev = f.dispose; f.dispose = () => { URL.revokeObjectURL(f._purl); f._purl = null; if (f._wave) f._wave.ac.abort(); if (prev) prev(); };
  }
  return f._purl;
}

// o: { title, range (bool), maxLen, defaultLen, minLen, capture (bool), maxCaptures, help, preview(media, S), onRange(S) }
export function mediaPanel(api, o = {}) {
  const { S } = api; const f = S.files[0]; const st = S.ext;
  const D = Math.max(0.1, f.duration || 0), isVideo = f.kind === 'video';
  const minLen = o.minLen || 0.1;
  if (st.fileId !== f.id) {
    for (const k of Object.keys(st)) delete st[k];
    st.fileId = f.id; st.start = 0; st.end = o.maxLen ? Math.min(D, o.defaultLen || o.maxLen) : D; st.captures = [];
  }
  const el = h('section', { class: 'card panel media-panel', 'aria-label': o.title || 'Preview' });
  if (o.title) el.append(h('h2', {}, o.title));

  // ----- player
  const media = h(isVideo ? 'video' : 'audio', { class: 'media-player', controls: true, preload: 'metadata', playsinline: true, src: playUrl(f) });
  const noPlay = h('p', { class: 'help media-noplay', hidden: true }, 'This browser cannot play a preview of this file, but the tool can still process it. Use the time boxes below to choose the part you want.');
  media.addEventListener('error', () => { noPlay.hidden = false; media.hidden = true; });
  el.append(h('div', { class: 'media-stage' + (isVideo ? '' : ' is-audio') }, media), noPlay);

  // ----- timeline
  let tl = null, setRange = () => {};
  if (o.range || o.capture) {
    const cv = h('canvas', { class: 'media-tl-bg', 'aria-hidden': 'true' });
    const shL = h('div', { class: 'media-tl-shade', 'aria-hidden': 'true' }), shR = h('div', { class: 'media-tl-shade', 'aria-hidden': 'true' });
    const sel = h('div', { class: 'media-tl-sel', 'aria-hidden': 'true' });
    const ph = h('div', { class: 'media-tl-ph', 'aria-hidden': 'true' });
    const marks = h('div', { class: 'media-tl-marks', 'aria-hidden': 'true' });
    const hs = o.range ? h('div', { class: 'media-tl-h s', role: 'slider', tabindex: '0', 'aria-label': 'Start of the part to keep' }) : null;
    const he = o.range ? h('div', { class: 'media-tl-h e', role: 'slider', tabindex: '0', 'aria-label': 'End of the part to keep' }) : null;
    tl = h('div', { class: 'media-tl' + (o.range ? '' : ' no-range') }, cv, o.range ? shL : null, o.range ? shR : null, o.range ? sel : null, marks, ph, hs, he);
    const scale = h('div', { class: 'media-tl-scale', 'aria-hidden': 'true' }, h('span', {}, '0:00'), h('span', {}, fmtTime(D / 2)), h('span', {}, fmtTime(D)));
    el.append(tl, scale);

    const pos = t => (t / D * 100) + '%';
    const paintSel = () => {
      if (!o.range) return;
      const a = st.start / D * 100, b = st.end / D * 100;
      Object.assign(shL.style, { left: 0, width: a + '%' }); Object.assign(shR.style, { left: b + '%', width: (100 - b) + '%' });
      Object.assign(sel.style, { left: a + '%', width: (b - a) + '%' });
      hs.style.left = a + '%'; he.style.left = b + '%';
      for (const [n, v] of [[hs, st.start], [he, st.end]]) { n.setAttribute('aria-valuemin', '0'); n.setAttribute('aria-valuemax', String(r2(D))); n.setAttribute('aria-valuenow', String(r2(v))); n.setAttribute('aria-valuetext', fmtTime(v, true)); }
    };
    const paintMarks = () => { marks.replaceChildren(...(st.captures || []).map(t => h('i', { style: 'left:' + pos(t) }))); };
    media.addEventListener('timeupdate', () => { ph.style.left = pos(media.currentTime || 0); });

    setRange = (a, b, from) => {
      if (o.maxLen) { if (from === 's' && b - a > o.maxLen) b = a + o.maxLen; if (from === 'e' && b - a > o.maxLen) a = b - o.maxLen; }
      a = clamp(r2(a), 0, D - minLen); b = clamp(r2(b), a + minLen, D);
      if (o.maxLen && b - a > o.maxLen) b = a + o.maxLen;
      st.start = a; st.end = b; paintSel(); syncInputs(); if (o.onRange) o.onRange(S); api.refresh();
    };

    // pointer: handles move one end, the selection moves both, the rest of the strip seeks the player
    let drag = null;
    const tAt = e => { const r = tl.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width * D, 0, D); };
    tl.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      const t = tAt(e);
      if (e.target === hs || e.target === he) drag = { k: e.target === hs ? 's' : 'e' };
      else if (e.target === sel) drag = { k: 'm', t0: t, a: st.start, b: st.end };
      else { drag = { k: 'seek' }; seek(t); }
      drag.id = e.pointerId; try { tl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      e.preventDefault();
    });
    tl.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const t = tAt(e);
      if (drag.k === 's') { setRange(t, st.end, 's'); seek(st.start); }
      else if (drag.k === 'e') { setRange(st.start, t, 'e'); seek(st.end); }
      else if (drag.k === 'm') { const len = drag.b - drag.a, a = clamp(drag.a + t - drag.t0, 0, D - len); setRange(a, a + len); seek(a); }
      else seek(t);
    });
    const end = e => { if (drag && e.pointerId === drag.id) drag = null; };
    tl.addEventListener('pointerup', end); tl.addEventListener('pointercancel', end);
    for (const n of [hs, he].filter(Boolean)) n.addEventListener('keydown', e => {
      const big = e.shiftKey ? 1 : 0.1, k = n === hs ? 's' : 'e';
      const d = { ArrowLeft: -big, ArrowDown: -big, ArrowRight: big, ArrowUp: big, PageDown: -5, PageUp: 5 }[e.key];
      let v = k === 's' ? st.start : st.end;
      if (d !== undefined) v += d; else if (e.key === 'Home') v = 0; else if (e.key === 'End') v = D; else return;
      e.preventDefault();
      if (k === 's') setRange(v, st.end, 's'); else setRange(st.start, v, 'e');
      seek(k === 's' ? st.start : st.end);
    });

    // background: thumbnails for video, waveform for audio; redrawn on resize
    let frames = null, peaks = null;
    const draw = () => {
      const w = Math.max(1, Math.round(tl.clientWidth * (window.devicePixelRatio || 1))), hh = Math.max(1, Math.round(tl.clientHeight * (window.devicePixelRatio || 1)));
      if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
      const c = cv.getContext('2d'); c.clearRect(0, 0, w, hh);
      if (frames && frames.length) {
        const tw = w / frames.length;
        frames.forEach((fr, i) => { if (!fr) return; const k = Math.max(tw / fr.width, hh / fr.height), dw = fr.width * k, dh = fr.height * k; c.save(); c.beginPath(); c.rect(i * tw, 0, tw + 1, hh); c.clip(); c.drawImage(fr, i * tw + (tw - dw) / 2, (hh - dh) / 2, dw, dh); c.restore(); });
      } else if (peaks) {
        const n = peaks.length / 2, mid = hh / 2; c.fillStyle = '#4558E8';
        for (let x = 0; x < w; x++) { const b = Math.floor(x / w * n), lo = peaks[b * 2], hi = peaks[b * 2 + 1]; const y1 = mid - Math.max(0.01, hi) * mid * 0.95, y2 = mid - Math.min(-0.01, lo) * mid * 0.95; c.fillRect(x, y1, 1, Math.max(1, y2 - y1)); }
      }
    };
    if ('ResizeObserver' in window) new ResizeObserver(draw).observe(tl);
    if (isVideo) {
      (async () => {
        if (!f._strip) {
          f._strip = (async () => {
            const M = await mb(); const input = openInput(M, f.file);
            try {
              const v = await input.getPrimaryVideoTrack(); const first = await v.getFirstTimestamp();
              const sink = new M.CanvasSink(v, { height: 72, poolSize: 0 });
              const n = 12, ts = Array.from({ length: n }, (_, i) => first + D * (i + 0.5) / n), out = [];
              for await (const w of sink.canvasesAtTimestamps(ts)) out.push(w ? w.canvas : null);
              return out;
            } finally { input.dispose(); }
          })().catch(() => []);
        }
        frames = await f._strip; draw();
      })();
    } else {
      if (!f._wave) { f._wave = { ac: new AbortController(), peaks: null, subs: new Set() }; waveform(f.file, 600, D, (p, done) => { f._wave.peaks = p; f._wave.done = done; f._wave.subs.forEach(fn => fn()); }, f._wave.ac.signal); }
      const sub = () => { peaks = f._wave.peaks; draw(); };
      f._wave.subs.add(sub); if (f._wave.peaks) sub();
    }
    requestAnimationFrame(() => { paintSel(); paintMarks(); draw(); });
    st._paintMarks = paintMarks;
  }

  const seek = t => { try { media.currentTime = clamp(t, 0, D); } catch (e) { /* ignore */ } };

  // ----- frame-by-frame stepping (video only), for picking an exact start, end or still
  if (isVideo && (o.range || o.capture)) {
    const fd = 1 / ((f.info && f.info.fps) || 30);
    const stepBtn = (t, d, label) => h('button', { class: 'btn btn-quiet btn-sm', type: 'button', 'aria-label': label, onclick: () => { media.pause(); seek((media.currentTime || 0) + d); } }, t);
    const now = h('output', { class: 'media-len', 'aria-live': 'off' }, fmtTime(0, true));
    media.addEventListener('timeupdate', () => { now.textContent = fmtTime(media.currentTime || 0, true); });
    media.addEventListener('seeked', () => { now.textContent = fmtTime(media.currentTime || 0, true); });
    el.append(h('div', { class: 'media-bar media-step' },
      stepBtn('−1 s', -1, 'Back 1 second'), stepBtn('◀ 1 frame', -fd, 'Back 1 frame'),
      stepBtn('1 frame ▶', fd, 'Forward 1 frame'), stepBtn('+1 s', 1, 'Forward 1 second'), now));
  }

  // ----- exact times
  let syncInputs = () => {};
  if (o.range) {
    const fs = field({ label: 'Start', value: fmtTime(st.start, true), placeholder: '0:00', help: '', onInput: () => typed('s') });
    const fe = field({ label: 'End', value: fmtTime(st.end, true), placeholder: fmtTime(D), onInput: () => typed('e') });
    const lenOut = h('output', { class: 'media-len', 'aria-live': 'polite' });
    const btn = (t, fn, ic) => h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: fn }, ic ? icon(ic, 'sm') : null, t);
    const playSel = btn('Play selection', () => { seek(st.start); stopAt = st.end; media.play().catch(() => {}); });
    let stopAt = null;
    media.addEventListener('timeupdate', () => { if (stopAt !== null && media.currentTime >= stopAt) { media.pause(); stopAt = null; } });
    media.addEventListener('pause', () => { stopAt = null; });
    function typed(k) {
      const fld = k === 's' ? fs : fe, v = parseTime(fld.get());
      if (!isFinite(v)) return fld.error('Use a time like 1:05 or 65.5');
      if (v < 0 || v > D) return fld.error(`Use a time from 0:00 to ${fmtTime(D, true)}.`);
      if (k === 's' && v >= st.end) return fld.error('The start has to be before the end.');
      if (k === 'e' && v <= st.start) return fld.error('The end has to be after the start.');
      if (o.maxLen && (k === 's' ? st.end - v : v - st.start) > o.maxLen + 0.001) return fld.error(`The part can be at most ${o.maxLen} seconds long.`);
      fld.clear(); st.start = k === 's' ? r2(v) : st.start; st.end = k === 'e' ? r2(v) : st.end;
      setRangeQuiet();
    }
    const setRangeQuiet = () => { const prev = syncInputs; syncInputs = () => { lenOut.textContent = lenText(); }; setRange(st.start, st.end); syncInputs = prev; };
    const lenText = () => `Selected: ${durLabel(st.end - st.start)} of ${durLabel(D)}` + (o.maxLen ? ` (up to ${o.maxLen} s)` : '');
    syncInputs = () => { fs.set(fmtTime(st.start, true)); fe.set(fmtTime(st.end, true)); fs.clear(); fe.clear(); lenOut.textContent = lenText(); };
    el.append(
      h('div', { class: 'row2 media-times' }, fs.el, fe.el),
      h('div', { class: 'media-bar' },
        btn('Set start here', () => setRange(media.currentTime || 0, st.end, 's'), 'mStart'),
        btn('Set end here', () => setRange(st.start, media.currentTime || 0, 'e'), 'mEnd'),
        playSel, lenOut),
      h('p', { class: 'help' }, o.help || 'Drag the handles on the strip, type exact times, or play the video and use Set start here and Set end here. With a handle focused, arrow keys move it by 0.1 seconds and Shift plus arrow keys by 1 second.'));
    syncInputs();
  }

  // ----- frame capture (thumbnail tool)
  if (o.capture) {
    const list = h('ul', { class: 'media-caps', 'aria-label': 'Frames you picked' });
    const capBtn = h('button', { class: 'btn btn-primary btn-sm', type: 'button' }, icon('mCapture', 'sm'), 'Pick this frame');
    const clr = h('button', { class: 'btn btn-quiet btn-sm', type: 'button' }, 'Clear picks');
    const max = o.maxCaptures || 30;
    const draw = () => {
      list.replaceChildren(...st.captures.map((t, i) => h('li', {}, h('button', { class: 'media-cap', type: 'button', title: 'Go to this frame', onclick: () => seek(t) }, fmtTime(t, true)),
        h('button', { class: 'iconbtn media-cap-x', type: 'button', 'aria-label': `Remove the frame at ${fmtTime(t, true)}`, onclick: () => { st.captures.splice(i, 1); draw(); } }, icon('x', 'sm')))));
      list.hidden = !st.captures.length; clr.disabled = !st.captures.length;
      if (st._paintMarks) st._paintMarks(); api.refresh();
    };
    capBtn.addEventListener('click', () => {
      const t = r2(media.currentTime || 0);
      if (st.captures.includes(t)) return api.announce(`The frame at ${fmtTime(t, true)} is already picked.`);
      if (st.captures.length >= max) return api.alert('info', `You can pick up to ${max} frames.`);
      st.captures.push(t); st.captures.sort((a, b) => a - b); draw(); api.announce(`Frame at ${fmtTime(t, true)} picked.`);
    });
    clr.addEventListener('click', () => { st.captures = []; draw(); });
    el.append(h('div', { class: 'media-bar' }, capBtn, clr), h('p', { class: 'help' }, 'Play or scrub the video, pause on a frame you like and press Pick this frame. Picked frames are saved along with any automatic ones you choose below.'), list);
    draw();
  }

  if (o.preview) o.preview(media, S, el);
  return {
    el, media,
    update(S2) { if (o.preview && o.previewUpdate) o.previewUpdate(media, S2); },
  };
}
