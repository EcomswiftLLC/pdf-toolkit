// Seven small seaside illustrations drawn in code. They stand in for photos on the first visit and cannot be exported.
import { canvasOf } from './lib.js';
import { rng } from './collage-maker-shared.js';

const C = { ink: '#1E3444', deep: '#1F5C66', sea: '#3F8C91', foam: '#D9ECE6', sand: '#EED9B6', sandD: '#DDBE92', coral: '#DE6B54', blush: '#F2B49C', lemon: '#EFB93A', lemonD: '#D8982A', cream: '#FBF3E2', leaf: '#4E7A54', leafD: '#345A43', sky: '#CBE3E2' };
const grad = (g, x0, y0, x1, y1, ...st) => { const r = g.createLinearGradient(x0, y0, x1, y1); st.forEach((c, i) => r.addColorStop(i / (st.length - 1), c)); return r; };
const blob = (g, fill, pts) => { g.fillStyle = fill; g.beginPath(); pts.forEach((p, i) => (i ? (p.length > 2 ? g.bezierCurveTo(...p) : g.lineTo(...p)) : g.moveTo(...p))); g.closePath(); g.fill(); };
const oval = (g, fill, x, y, a, b, r = 0) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
const leafAt = (g, x, y, len, wid, r, a, b) => { g.save(); g.translate(x, y); g.rotate(r); blob(g, a, [[0, 0], [len * 0.3, -wid, len * 0.75, -wid * 0.8, len, 0], [len * 0.75, wid * 0.8, len * 0.3, wid, 0, 0]]); blob(g, b, [[0, 0], [len * 0.3, wid, len * 0.75, wid * 0.8, len, 0], [len * 0.6, wid * 0.1, len * 0.3, wid * 0.05, 0, 0]]); g.restore(); };
const waves = (g, R, x0, x1, y0, y1, n, col) => { g.strokeStyle = col; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const t = R(), y = y0 + (y1 - y0) * t, w = 20 + 70 * t * R(), x = x0 + (x1 - x0) * R(); g.lineWidth = 1.5 + t * 3.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 4 - 5 * t, x + w, y); g.stroke(); } };

const ART = [
  { name: 'Bay with a sailboat', w: 900, h: 640, d(g, R) {
    g.fillStyle = grad(g, 0, 0, 0, 380, '#F6D9BE', '#F7E8D2', C.sky); g.fillRect(0, 0, 900, 640); oval(g, '#FFF6E3', 640, 190, 58, 58);
    blob(g, '#9DB9B4', [[0, 330], [120, 250, 230, 250, 330, 300], [430, 260, 520, 300, 640, 345], [640, 400], [0, 400]]); blob(g, '#6C9791', [[0, 372], [90, 300, 180, 330, 270, 372], [270, 400], [0, 400]]); blob(g, '#6C9791', [[640, 372], [730, 290, 820, 300, 900, 330], [900, 400], [640, 400]]);
    g.fillStyle = grad(g, 0, 368, 0, 640, '#8FC1BC', C.sea, C.deep); g.fillRect(0, 368, 900, 272); waves(g, R, 0, 880, 385, 630, 90, 'rgba(236,247,240,.42)');
    blob(g, 'rgba(255,246,227,.4)', [[610, 372], [670, 372], [700, 520], [580, 520]]);
    blob(g, C.cream, [[338, 210], [340, 300, 330, 380, 300, 440], [338, 440]]); blob(g, C.coral, [[350, 190], [420, 280, 450, 370, 455, 440], [350, 440]]); g.fillStyle = C.ink; g.fillRect(342, 180, 5, 280); blob(g, C.ink, [[270, 458], [480, 458], [460, 500, 430, 508, 400, 508], [320, 508], [295, 505, 280, 490, 270, 458]]); g.fillStyle = C.cream; g.fillRect(276, 466, 200, 6);
  } },
  { name: 'Lemons on a plate', w: 720, h: 900, d(g) {
    g.fillStyle = '#E9C9B1'; g.fillRect(0, 0, 720, 900); g.fillStyle = '#DDB596'; for (let i = -4; i < 14; i++) { g.save(); g.translate(i * 90, 0); g.transform(1, 0, -0.18, 1, 60, 0); g.fillRect(0, 0, 34, 900); g.restore(); }
    oval(g, 'rgba(70,40,30,.18)', 378, 500, 292, 286); oval(g, C.cream, 360, 470, 290, 284); oval(g, '#EFE3CC', 360, 470, 232, 226); g.strokeStyle = C.sea; g.lineWidth = 7; g.beginPath(); g.ellipse(360, 470, 262, 256, 0, 0, 7); g.stroke();
    leafAt(g, 250, 330, 190, 48, -0.6, C.leaf, C.leafD); leafAt(g, 470, 640, 200, 46, 0.5, C.leaf, C.leafD); leafAt(g, 230, 600, 170, 40, 2.5, C.leaf, C.leafD);
    const lemon = (x, y, r, k) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(k, k); oval(g, 'rgba(90,60,20,.2)', 10, 14, 110, 80); blob(g, C.lemon, [[-128, 0], [-104, -14, -100, -78, 0, -80], [96, -78, 100, -16, 126, 0], [100, 16, 96, 78, 0, 80], [-100, 78, -104, 14, -128, 0]]); blob(g, C.lemonD, [[-128, 0], [-100, 60, -40, 62, 20, 52], [80, 42, 104, 14, 126, 0], [100, 16, 96, 78, 0, 80], [-100, 78, -104, 14, -128, 0]]); oval(g, 'rgba(255,248,215,.55)', -30, -44, 44, 12, -0.15); g.restore(); };
    lemon(290, 420, -0.5, 1); lemon(452, 486, 0.7, 0.96); g.save(); g.translate(330, 590); oval(g, 'rgba(90,60,20,.2)', 6, 10, 86, 86); oval(g, C.lemon, 0, 0, 84, 84); oval(g, C.cream, 0, 0, 74, 74); for (let i = 0; i < 9; i++) { g.save(); g.rotate(i * 0.698); blob(g, '#F6D36B', [[0, -8], [20, -30, 24, -56, 14, -64], [4, -68, -4, -68, -14, -64], [-24, -56, -20, -30, 0, -8]]); g.restore(); } g.restore();
  } },
  { name: 'White steps and a blue door', w: 640, h: 940, d(g, R) {
    g.fillStyle = grad(g, 0, 0, 0, 300, '#6FB0BC', '#B7DAD8'); g.fillRect(0, 0, 640, 940); g.fillStyle = grad(g, 0, 160, 640, 700, '#FFFDF6', '#F1E8D8'); g.fillRect(0, 170, 640, 770); g.fillStyle = '#E2D8C6'; g.fillRect(470, 90, 170, 850); g.fillStyle = '#FBF6EA'; g.fillRect(488, 108, 152, 832);
    g.fillStyle = '#D9CDB8'; g.beginPath(); g.arc(290, 420, 118, Math.PI, 0); g.lineTo(408, 700); g.lineTo(172, 700); g.fill(); g.fillStyle = '#2E6F87'; g.beginPath(); g.arc(296, 424, 100, Math.PI, 0); g.lineTo(396, 700); g.lineTo(196, 700); g.fill();
    g.strokeStyle = '#1F566C'; g.lineWidth = 5; for (const x of [246, 296, 346]) { g.beginPath(); g.moveTo(x, x === 296 ? 326 : 340); g.lineTo(x, 700); g.stroke(); } g.beginPath(); g.moveTo(196, 540); g.lineTo(396, 540); g.stroke(); oval(g, C.lemon, 372, 572, 8, 8);
    for (let i = 0; i < 5; i++) { const y = 700 + i * 50, a = 150 - i * 26, b = 430 + i * 34; g.fillStyle = '#FFFEFA'; g.fillRect(a, y, b - a, 20); g.fillStyle = '#D6CCBA'; g.fillRect(a, y + 20, b - a, 30); }
    blob(g, 'rgba(50,80,100,.13)', [[470, 170], [470, 700], [330, 940], [640, 940], [640, 170]]);
    for (let i = 0; i < 190; i++) { const t = R(), x = 640 - Math.pow(R(), 0.8) * (300 - 170 * t), y = 60 + t * 440 + R() * 40; oval(g, R() < 0.24 ? C.leaf : R() < 0.5 ? '#C7466B' : R() < 0.5 ? '#E0708D' : '#B2375B', x, y, 10 + R() * 12, 8 + R() * 8, R() * 3); }
    g.fillStyle = C.coral; blob(g, '#C8654B', [[60, 800], [160, 800], [146, 890], [74, 890]]); for (let i = 0; i < 11; i++) leafAt(g, 110, 804, 90 + 30 * R(), 13, -Math.PI / 2 + (i - 5) * 0.24, C.leaf, C.leafD);
  } },
  { name: 'Beach from above', w: 800, h: 800, d(g, R) {
    g.fillStyle = grad(g, 0, 0, 800, 800, '#F1DDBB', C.sand, C.sandD); g.fillRect(0, 0, 800, 800); g.fillStyle = 'rgba(150,110,60,.16)'; for (let i = 0; i < 900; i++) g.fillRect(R() * 800, R() * 800, 2.4, 2.4);
    const edge = o => [[800, 0], [800, 470 + o], [720, 420 + o, 660, 470 + o, 590, 400 + o], [500, 310 + o, 470, 330 + o, 420, 240 + o], [370, 150 + o, 330, 130 + o, 290, 0]]; blob(g, '#C9A877', edge(56)); blob(g, '#F7FBF4', edge(34)); blob(g, '#9CCFC8', edge(8)); blob(g, '#5BA6A8', edge(-46)); blob(g, C.sea, edge(-120)); waves(g, R, 560, 790, 20, 230, 24, 'rgba(255,255,255,.4)');
    const brolly = (x, y, r, a, b) => { oval(g, 'rgba(90,60,30,.24)', x + 26, y + 30, r, r); for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? a : b; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, i * Math.PI / 6, (i + 1) * Math.PI / 6); g.fill(); } oval(g, C.cream, x, y, 7, 7); };
    const towel = (x, y, r, a, b) => { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = 'rgba(90,60,30,.18)'; g.fillRect(8, 10, 74, 150); g.fillStyle = a; g.fillRect(0, 0, 74, 150); g.fillStyle = b; for (const q of [18, 58, 98]) g.fillRect(0, q, 74, 16); g.restore(); };
    towel(250, 420, 0.3, C.cream, C.sea); towel(350, 455, 0.3, C.lemon, C.cream); brolly(190, 400, 92, C.coral, C.cream); towel(480, 640, -0.35, C.blush, C.coral); brolly(440, 670, 82, C.deep, C.cream); brolly(120, 670, 74, C.lemon, C.cream); oval(g, C.coral, 330, 330, 17, 17); g.fillStyle = C.cream; g.beginPath(); g.moveTo(330, 330); g.arc(330, 330, 17, 0.3, 1.9); g.fill();
  } },
  { name: 'Moon over the hills', w: 940, h: 600, d(g, R) {
    g.fillStyle = grad(g, 0, 0, 0, 420, '#274B63', '#5F7F8D', '#E5A78E'); g.fillRect(0, 0, 940, 600); oval(g, 'rgba(253,240,214,.16)', 660, 140, 92, 92); oval(g, '#FDF0D6', 660, 140, 54, 54); for (let i = 0; i < 40; i++) oval(g, 'rgba(255,250,235,.7)', R() * 940, R() * 180, 1 + R() * 1.6, 1 + R() * 1.6);
    blob(g, '#8D7F8B', [[0, 330], [90, 270], [170, 310], [300, 190], [420, 310], [520, 260], [640, 340], [780, 230], [940, 330], [940, 420], [0, 420]]); blob(g, '#4F6473', [[0, 390], [150, 320, 260, 390, 400, 350], [560, 310, 720, 400, 940, 340], [940, 440], [0, 440]]);
    g.fillStyle = grad(g, 0, 420, 0, 600, '#B98B83', '#41616F', '#213F52'); g.fillRect(0, 420, 940, 180); waves(g, R, 0, 920, 430, 595, 50, 'rgba(255,232,210,.25)'); waves(g, R, 610, 690, 428, 590, 40, 'rgba(255,244,218,.75)');
    for (let i = 0; i < 26; i++) { const x = R() * 330, hh = 40 + R() * 90; blob(g, '#1C3542', [[x - 15, 600], [x, 560 - hh], [x + 15, 600]]); } blob(g, '#1C3542', [[0, 540], [130, 520, 240, 560, 380, 600], [0, 600]]);
  } },
  { name: 'Palms at sunset', w: 690, h: 900, d(g) {
    g.fillStyle = grad(g, 0, 0, 0, 900, '#D8604F', '#EE9A72', '#F8D9A6', '#F9E6C2'); g.fillRect(0, 0, 690, 900); oval(g, '#FFF1CE', 330, 610, 96, 96); g.fillStyle = grad(g, 0, 660, 0, 900, '#C46A5A', '#6B4A5C'); g.fillRect(0, 660, 690, 240); g.fillStyle = 'rgba(255,236,196,.55)'; [[270, 676, 130], [250, 706, 150], [290, 740, 90], [262, 778, 140], [300, 820, 70]].forEach(b => g.fillRect(b[0], b[1], b[2], 7));
    const palm = (x, y, tx, ty, k) => { g.strokeStyle = '#33283A'; g.lineCap = 'round'; g.lineWidth = 17 * k; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + tx) / 2 + 40 * k, (y + ty) / 2, tx, ty); g.stroke(); for (const [r, l] of [[-2.9, 200], [-2.45, 210], [-1.9, 170], [-1.2, 170], [-0.65, 210], [-0.2, 205], [0.35, 170], [2.75, 170]]) { g.save(); g.translate(tx, ty); g.rotate(r); const L = l * k, s = Math.cos(r) < 0 ? -1 : 1; g.lineWidth = 5 * k; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, -26 * k * s, L, 34 * k * s); g.stroke(); for (let i = 1; i < 15; i++) { const t = i / 15, px = 2 * (1 - t) * t * L * 0.5 + t * t * L, py = 2 * (1 - t) * t * -26 * k * s + t * t * 34 * k * s, q = 58 * k * Math.sin(Math.PI * (0.18 + t * 0.78)); g.lineWidth = 6 * k; g.beginPath(); g.moveTo(px, py); g.lineTo(px + q * 0.55, py + q * s); g.moveTo(px, py); g.lineTo(px + q * 0.8, py - q * 0.42 * s); g.stroke(); } g.restore(); } };
    palm(560, 920, 470, 300, 1.12); palm(120, 930, 170, 470, 0.8); blob(g, '#33283A', [[0, 850], [160, 810, 260, 880, 420, 860], [540, 840, 620, 850, 690, 830], [690, 900], [0, 900]]);
  } },
  { name: 'Rowing boat', w: 860, h: 660, d(g, R) {
    g.fillStyle = grad(g, 0, 0, 860, 660, '#7FC0B9', '#4C9C9E', '#2A7079'); g.fillRect(0, 0, 860, 660); for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(226,246,238,${0.12 + R() * 0.26})`; g.lineWidth = 2 + R() * 4; const x = R() * 860, y = R() * 660, w = 40 + R() * 90; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w * 0.3, y - 18, x + w * 0.6, y + 18, x + w, y); g.stroke(); }
    g.save(); g.translate(430, 335); g.rotate(-0.42); const hull = k => [[-265 * k, 0], [-190 * k, -92 * k, 90 * k, -104 * k, 235 * k, -52 * k], [250 * k, 0], [235 * k, 52 * k], [90 * k, 104 * k, -190 * k, 92 * k, -265 * k, 0]]; g.save(); g.translate(20, 34); blob(g, 'rgba(14,52,62,.35)', hull(1)); g.restore(); blob(g, C.coral, hull(1)); blob(g, C.cream, hull(0.94)); blob(g, '#C68F5B', hull(0.86)); g.save(); g.beginPath(); g.ellipse(0, 0, 215, 72, 0, 0, 7); g.clip(); g.strokeStyle = '#A87443'; g.lineWidth = 3; for (let y = -72; y < 80; y += 18) { g.beginPath(); g.moveTo(-230, y); g.lineTo(230, y); g.stroke(); } g.restore();
    g.fillStyle = '#E8C18F'; for (const x of [-120, 0, 120]) g.fillRect(x, -80, 34, 160); g.lineCap = 'round'; for (const s of [-1, 1]) { g.strokeStyle = '#E8D3AE'; g.lineWidth = 10; g.beginPath(); g.moveTo(40, 30 * s); g.lineTo(-90, 240 * s); g.stroke(); g.save(); g.translate(-108, 268 * s); g.rotate(s * -1.02 + (s < 0 ? Math.PI : 0) * 0); oval(g, C.lemon, 0, 0, 44, 15, s > 0 ? 2.13 + 1.02 : 1.02 - 2.13 + Math.PI); g.restore(); } g.restore();
  } },
];
export function samplePhotos() {
  return ART.map((a, i) => {
    const c = canvasOf(a.w, a.h), g = c.getContext('2d'), R = rng(i + 5); a.d(g, R);
    const n = canvasOf(160, 160), ng = n.getContext('2d'), im = ng.createImageData(160, 160); for (let k = 0; k < im.data.length; k += 4) { im.data[k] = im.data[k + 1] = im.data[k + 2] = R() < 0.5 ? 0 : 255; im.data[k + 3] = R() * 13; } ng.putImageData(im, 0, 0); g.fillStyle = g.createPattern(n, 'repeat'); g.fillRect(0, 0, a.w, a.h); // light paper grain
    return { id: 'sample' + i, name: a.name, canvas: c, w: a.w, h: a.h };
  });
}
