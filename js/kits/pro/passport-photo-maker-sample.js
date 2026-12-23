// An illustrated sample portrait drawn in code. It shows no real person. Marker positions are known, so the sample is framed exactly.
import { canvasOf } from './lib.js';
export function samplePortrait() {
  const W = 1800, H = 2400, c = canvasOf(W, H), g = c.getContext('2d'), X = W / 2;
  const lin = (x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach((v, i) => q.addColorStop(i / (s.length - 1), v)); return q; };
  const fill = (f, path) => { g.fillStyle = f; g.beginPath(); path(); g.fill(); };
  g.fillStyle = lin(0, 0, 0, H, '#F7F8FA', '#F1F3F6'); g.fillRect(0, 0, W, H);
  // back hair
  fill('#33231C', () => { g.moveTo(X, 640); g.bezierCurveTo(X - 400, 620, X - 430, 1000, X - 372, 1330); g.bezierCurveTo(X - 350, 1500, X - 300, 1560, X - 210, 1580); g.lineTo(X + 210, 1580); g.bezierCurveTo(X + 300, 1560, X + 350, 1500, X + 372, 1330); g.bezierCurveTo(X + 430, 1000, X + 400, 620, X, 640); });
  // shoulders and jacket
  fill(lin(0, 1700, 0, H, '#2E4A6B', '#223853'), () => { g.moveTo(X - 170, 1660); g.bezierCurveTo(X - 420, 1760, X - 700, 1800, X - 770, 2060); g.lineTo(X - 800, H); g.lineTo(X + 800, H); g.lineTo(X + 770, 2060); g.bezierCurveTo(X + 700, 1800, X + 420, 1760, X + 170, 1660); });
  fill('#FBFBF8', () => { g.moveTo(X - 190, 1665); g.lineTo(X, 2130); g.lineTo(X + 190, 1665); });
  // neck
  fill(lin(0, 1380, 0, 1860, '#C98F6E', '#DDA684'), () => { g.moveTo(X - 158, 1350); g.lineTo(X - 168, 1690); g.quadraticCurveTo(X, 1950, X + 168, 1690); g.lineTo(X + 158, 1350); });
  fill('#24405F', () => { g.moveTo(X - 200, 1640); g.lineTo(X - 300, 1800); g.lineTo(X - 140, 1960); g.lineTo(X, 2170); g.lineTo(X - 60, 2400); g.lineTo(X - 420, 2400); g.lineTo(X - 380, 1730); });
  fill('#24405F', () => { g.moveTo(X + 200, 1640); g.lineTo(X + 300, 1800); g.lineTo(X + 140, 1960); g.lineTo(X, 2170); g.lineTo(X + 60, 2400); g.lineTo(X + 420, 2400); g.lineTo(X + 380, 1730); });
  // ears and face
  for (const s of [-1, 1]) fill('#D69C7A', () => g.ellipse(X + s * 312, 1130, 42, 88, s * -.12, 0, 7));
  const face = () => { g.moveTo(X, 740); g.bezierCurveTo(X + 260, 740, X + 330, 940, X + 312, 1150); g.bezierCurveTo(X + 296, 1330, X + 170, 1500, X, 1500); g.bezierCurveTo(X - 170, 1500, X - 296, 1330, X - 312, 1150); g.bezierCurveTo(X - 330, 940, X - 260, 740, X, 740); };
  fill(lin(0, 740, 0, 1500, '#EBBB9B', '#E3AD8B'), face);
  g.save(); g.beginPath(); face(); g.clip();
  for (const s of [-1, 1]) { const q = g.createRadialGradient(X + s * 180, 1240, 10, X + s * 180, 1240, 130); q.addColorStop(0, 'rgba(214,120,96,.28)'); q.addColorStop(1, 'rgba(214,120,96,0)'); g.fillStyle = q; g.fillRect(X - 400, 1050, 800, 400); }
  g.restore();
  // eyes and brows
  for (const s of [-1, 1]) {
    const ex = X + s * 128, ey = 1110;
    fill('#fff', () => { g.moveTo(ex - 62, ey + 4); g.quadraticCurveTo(ex, ey - 52, ex + 62, ey + 4); g.quadraticCurveTo(ex, ey + 40, ex - 62, ey + 4); });
    fill('#5A3B25', () => g.arc(ex, ey - 3, 28, 0, 7)); fill('#17100C', () => g.arc(ex, ey - 3, 13, 0, 7)); fill('#fff', () => g.arc(ex + 9, ey - 13, 6, 0, 7));
    g.strokeStyle = '#2B1C15'; g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(ex - 64, ey + 3); g.quadraticCurveTo(ex, ey - 55, ex + 64, ey + 3); g.stroke();
    g.strokeStyle = '#3A271E'; g.lineWidth = 20; g.beginPath(); g.moveTo(ex - s * 66, 1018); g.quadraticCurveTo(ex + s * 6, 984, ex + s * 78, 1020); g.stroke();
  }
  // nose and mouth
  g.strokeStyle = '#B97C5B'; g.lineWidth = 8; g.beginPath(); g.moveTo(X - 14, 1130); g.quadraticCurveTo(X - 24, 1210, X - 42, 1246); g.quadraticCurveTo(X, 1276, X + 42, 1246); g.stroke();
  fill('#B9604F', () => { g.moveTo(X - 88, 1366); g.quadraticCurveTo(X - 34, 1338, X, 1352); g.quadraticCurveTo(X + 34, 1338, X + 88, 1366); g.quadraticCurveTo(X, 1420, X - 88, 1366); });
  g.strokeStyle = '#8E4639'; g.lineWidth = 6; g.beginPath(); g.moveTo(X - 88, 1366); g.quadraticCurveTo(X, 1374, X + 88, 1366); g.stroke();
  // front hair with a side parting
  fill('#3D2A21', () => { g.moveTo(X + 70, 660); g.bezierCurveTo(X - 260, 600, X - 400, 800, X - 372, 1130); g.bezierCurveTo(X - 340, 1080, X - 320, 1000, X - 300, 940); g.bezierCurveTo(X - 130, 920, X + 20, 850, X + 70, 760); g.bezierCurveTo(X + 130, 860, X + 230, 910, X + 300, 940); g.bezierCurveTo(X + 320, 1000, X + 340, 1080, X + 372, 1130); g.bezierCurveTo(X + 400, 800, X + 300, 640, X + 70, 660); });
  g.strokeStyle = 'rgba(120,86,66,.45)'; g.lineWidth = 5;
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(X + 60 - i * 6, 690 + i * 4); g.bezierCurveTo(X - 150 - i * 12, 700 + i * 12, X - 270, 820 + i * 10, X - 318 - i * 4, 930 + i * 14); g.stroke(); g.beginPath(); g.moveTo(X + 84 + i * 5, 690 + i * 4); g.bezierCurveTo(X + 180 + i * 10, 710 + i * 12, X + 280, 820 + i * 10, X + 318 + i * 4, 930 + i * 14); g.stroke(); }
  return { canvas: c, marks: { top: { x: X, y: 655 }, chin: { x: X, y: 1500 }, left: { x: X - 128, y: 1108 }, right: { x: X + 128, y: 1108 } } };
}