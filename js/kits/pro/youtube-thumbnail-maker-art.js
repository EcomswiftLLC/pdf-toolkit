// Sample pictures for the thumbnail maker, all drawn in code: people, objects and scenes. They stand in until the visitor adds photos.
import { canvasOf } from './lib.js';
import { rng } from './collage-maker-shared.js';

const P = (g, fill, d) => { g.fillStyle = fill; g.fill(new Path2D(d)); };
const L = (g, col, w, d) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
const O = (g, fill, x, y, a, b = a, r = 0) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
const RR = (g, fill, x, y, w, h, r) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const lin = (g, x0, y0, x1, y1, ...st) => { const r = g.createLinearGradient(x0, y0, x1, y1); st.forEach((c, i) => r.addColorStop(i / (st.length - 1), c)); return r; };
const rad = (g, x, y, r0, r1, ...st) => { const r = g.createRadialGradient(x, y, r0, x, y, r1); st.forEach((c, i) => r.addColorStop(i / (st.length - 1), c)); return r; };
const inside = (g, d, fn) => { g.save(); g.clip(new Path2D(d)); fn(); g.restore(); };
const mirror = (g, cx, fn) => { fn(); g.save(); g.translate(2 * cx, 0); g.scale(-1, 1); fn(); g.restore(); };

// ---------------------------------------------------------------- people: 900 x 960, cut out
const SKIN = { a: ['#F2B78F', '#D98F68', '#FFD3B0'], b: ['#8D5637', '#6B3C24', '#AE7350'], c: ['#C98A5E', '#A4673F', '#E5AC80'], d: ['#F6C6A6', '#E09F7C', '#FFE0C8'] };
const FACE = 'M286 340C282 470 312 566 372 612C420 648 480 648 528 612C588 566 618 470 614 340C612 196 288 196 286 340Z';
function person(o) {
  return g => {
    const [sk, sd, sl] = SKIN[o.skin], [hr, hd, hl] = o.hair, [sh, ss, st] = o.shirt, ink = '#231A24';
    g.save(); if (o.tilt) { g.translate(450, 900); g.rotate(o.tilt); g.translate(-450, -900); }
    // hair behind the head
    if (o.style === 'long') { P(g, hd, 'M250 330C230 120 670 120 652 330C660 470 700 600 690 760C640 800 560 790 450 790C330 790 260 800 212 756C206 600 244 470 250 330Z'); }
    if (o.style === 'bob') P(g, hd, 'M236 350C220 120 680 120 664 350C668 470 676 560 652 624C600 650 300 650 248 624C224 560 232 470 236 350Z');
    if (o.style === 'curly') for (const [x, y, r] of [[262, 330, 92], [240, 430, 84], [262, 530, 74], [638, 330, 92], [660, 430, 84], [638, 530, 74], [330, 200, 110], [450, 160, 118], [570, 200, 110]]) O(g, hd, x, y, r);
    if (o.style === 'bun') { O(g, hd, 450, 116, 92, 84); O(g, hr, 438, 108, 78, 70); L(g, hl, 9, 'M392 96C410 66 456 58 486 74'); }
    // body
    const body = 'M36 980C44 830 110 770 236 738C310 720 352 706 362 664L538 664C548 706 590 720 664 738C790 770 856 830 864 980Z';
    P(g, sh, body); inside(g, body, () => { P(g, ss, 'M560 660C610 760 590 880 560 980L900 980L900 700Z'); P(g, 'rgba(0,0,0,.14)', 'M330 690C370 790 520 800 580 700L560 660L350 660Z'); P(g, st, 'M36 980C44 830 110 770 236 738L262 734C140 780 96 850 92 980Z'); });
    P(g, sd, 'M366 560L534 560L540 690C540 740 500 770 450 770C400 770 360 740 360 690Z'); P(g, sk, 'M366 600L450 660L446 768C400 766 360 740 360 690Z');
    if (o.neck === 'hood') { L(g, ss, 42, 'M330 700C350 800 550 800 570 700'); L(g, st, 9, 'M392 800L386 900M508 800L516 890'); }
    if (o.neck === 'collar') { P(g, '#fff', 'M350 690L450 800L390 850L318 716Z'); P(g, '#E3E6EE', 'M550 690L450 800L510 850L582 716Z'); }
    if (o.neck === 'crew') L(g, ss, 20, 'M348 700C360 790 540 790 552 700');
    if (o.neck === 'apron') { P(g, '#FBF6EC', 'M250 860C330 830 570 830 650 860L680 980L220 980Z'); L(g, '#FBF6EC', 26, 'M330 712L300 860M570 712L600 860'); }
    if (o.neck === 'vee') P(g, sk, 'M360 690L450 850L540 690Z');
    // ears, head
    O(g, sd, 284, 402, 34, 48); O(g, sd, 616, 402, 34, 48); O(g, sk, 288, 398, 28, 42);
    P(g, sk, FACE);
    inside(g, FACE, () => {
      P(g, sd, 'M560 180C520 300 604 360 560 470C540 530 560 600 470 660L700 660L700 180Z'); g.globalAlpha = o.skin === 'b' ? 0.35 : 1; O(g, 'rgba(235,84,80,.26)', 338, 474, 50, 32); O(g, 'rgba(210,60,60,.24)', 566, 474, 46, 32); g.globalAlpha = 1; P(g, sl, 'M286 340C290 260 330 226 372 218C320 280 306 360 316 470C290 440 286 390 286 340Z');
      if (o.beard) P(g, hr, 'M280 400C310 440 312 500 352 500C400 470 500 470 548 500C588 500 590 440 620 400L640 660L260 660Z');
    });
    // eyes
    const ey = 396, wide = o.eyes === 'wide', half = o.eyes === 'calm', look = o.look || 0;
    for (const x of [372, 528]) {
      if (o.eyes === 'closed') { L(g, ink, 13, `M${x - 42} ${ey + 6}C${x - 22} ${ey - 24} ${x + 22} ${ey - 24} ${x + 42} ${ey + 6}`); continue; }
      const rx = 46, ry = wide ? 50 : half ? 27 : 36; O(g, 'rgba(90,30,20,.2)', x, ey + 6, rx + 5, ry + 5); g.save(); g.beginPath(); g.ellipse(x, ey, rx, ry, 0, 0, 7); g.clip();
      g.fillStyle = '#fff'; g.fillRect(x - 60, ey - 60, 120, 120); const ix = x + look * 16, iy = ey + (o.lookY || 0) * 14; O(g, o.iris || '#5A3622', ix, iy, wide ? 23 : 25); O(g, ink, ix, iy, wide ? 12 : 14); O(g, '#fff', ix - 9, iy - 10, 7.5); g.fillStyle = 'rgba(40,20,40,.18)'; g.fillRect(x - 60, ey - ry, 120, 13); g.restore();
      L(g, ink, 10, `M${x - rx} ${ey - ry * 0.3}C${x - rx * 0.6} ${ey - ry * 1.18} ${x + rx * 0.6} ${ey - ry * 1.18} ${x + rx} ${ey - ry * 0.3}`);
      if (o.lash) { const s = x < 450 ? -1 : 1; L(g, ink, 8, `M${x + s * rx} ${ey - ry * 0.3}L${x + s * (rx + 16)} ${ey - ry * 0.75}`); }
    }
    const by = wide ? 306 : half ? 344 : 326, bc = o.browc || hd;
    const br = { up: [10, -20, 6], flat: [0, -10, 0], angry: [-18, -6, 26], worry: [18, -8, -22], one: [0, -10, 0] }[o.brow || 'flat'];
    mirror(g, 450, () => L(g, bc, 20, `M322 ${by + br[0]}C345 ${by + br[1] - 6} 390 ${by + br[1]} 418 ${by + br[2]}`));
    if (o.brow === 'one') { P(g, sk, 'M470 280L590 280L590 350L470 350Z'); L(g, bc, 20, `M482 ${by - 30}C510 ${by - 56} 556 ${by - 54} 580 ${by - 24}`); }
    P(g, sd, 'M446 420C440 460 424 476 420 490C430 508 470 508 482 490C472 480 466 460 462 420Z'); O(g, sk, 446, 480, 20, 13); O(g, sl, 440, 474, 9, 5);
    // mouths
    const M = {
      gasp() { const d = 'M450 512C492 512 506 548 502 582C498 616 476 630 450 630C424 630 402 616 398 582C394 548 408 512 450 512Z'; P(g, '#5A1626', d); inside(g, d, () => { RR(g, '#fff', 410, 500, 80, 28, 10); O(g, '#E0596A', 450, 628, 38, 26); }); L(g, o.beard ? hd : '#B4483F', 7, d); },
      grin() { const d = 'M364 528C410 546 490 546 536 528C532 596 492 622 450 622C408 622 368 596 364 528Z'; P(g, '#6A1A2C', d); inside(g, d, () => { P(g, '#fff', 'M360 520L540 520L528 566C490 578 410 578 372 566Z'); O(g, '#E0596A', 450, 624, 48, 22); }); L(g, o.beard ? hd : '#A5433C', 7, d); },
      shout() { const d = 'M360 516C410 500 490 500 540 516C548 590 510 636 450 636C390 636 352 590 360 516Z'; P(g, '#5A1626', d); inside(g, d, () => { RR(g, '#fff', 374, 494, 152, 36, 12); RR(g, '#fff', 400, 612, 100, 30, 10); O(g, '#E0596A', 450, 604, 50, 26); }); L(g, o.beard ? hd : '#A5433C', 8, d); },
      smile() { L(g, '#8E3431', 12, 'M388 546C420 580 480 580 512 546'); L(g, 'rgba(142,52,49,.5)', 7, 'M380 538L390 550M520 538L510 550'); },
      hmm() { L(g, '#8E3431', 12, 'M410 566C432 552 470 552 500 560'); L(g, sd, 9, 'M428 592C444 598 458 598 472 592'); },
      smirk() { L(g, '#8E3431', 12, 'M400 562C440 578 486 570 516 540'); },
    }; (M[o.mouth] || M.smile)();
    // hair in front
    if (o.style === 'short') { P(g, hr, 'M266 372C240 210 330 120 470 126C600 130 668 216 636 372C624 350 616 318 606 290C540 300 450 286 392 240C360 280 296 290 288 312C280 330 276 350 266 372Z'); L(g, hl, 12, 'M330 200C370 164 440 154 500 166'); }
    if (o.style === 'quiff') { P(g, hr, 'M268 366C244 280 270 210 318 190C300 110 440 60 560 96C660 116 672 230 632 366C620 340 618 306 600 268C530 280 430 270 360 226C320 250 292 290 268 366Z'); L(g, hl, 13, 'M350 160C410 114 500 112 560 136M400 206C450 222 520 228 566 220'); }
    if (o.style === 'long') { P(g, hr, 'M450 152C300 140 240 250 246 400C240 520 214 620 214 730C250 716 286 640 296 520C306 420 330 320 450 240C570 320 594 420 604 520C614 640 650 716 688 730C688 620 660 520 654 400C660 250 600 140 450 152Z'); L(g, hl, 12, 'M300 300C320 232 370 196 420 190M262 560C262 500 272 450 278 420'); }
    if (o.style === 'bob') { P(g, hr, 'M450 142C296 134 228 230 236 390C236 480 236 550 256 610C290 600 306 520 300 440C300 400 316 360 330 330C420 340 540 310 584 250C600 320 602 390 604 440C598 520 612 600 646 610C666 550 664 480 664 390C672 230 604 134 450 142Z'); L(g, hl, 13, 'M296 296C322 218 390 184 456 184'); }
    if (o.style === 'bun') { P(g, hr, 'M270 384C246 230 330 160 450 160C570 160 654 230 630 384C616 310 560 262 450 256C340 262 284 310 270 384Z'); L(g, hl, 11, 'M316 262C350 216 400 198 446 196'); }
    if (o.style === 'curly') { for (const [x, y, r] of [[300, 262, 62], [372, 216, 66], [452, 196, 68], [532, 216, 66], [602, 262, 62], [264, 336, 44], [638, 336, 44]]) O(g, hr, x, y, r); L(g, hl, 10, 'M340 196C352 178 374 170 394 172M430 160C450 150 474 152 488 162M276 250C282 234 294 224 308 220'); }
    if (o.style === 'cap') { P(g, hr, 'M270 392C262 340 270 310 286 290L614 290C630 310 638 340 630 392C612 360 606 330 604 310L296 310C294 330 288 360 270 392Z'); P(g, o.cap[0], 'M256 304C246 90 654 90 644 304C540 268 360 268 256 304Z'); P(g, o.cap[1], 'M500 142C620 160 648 230 644 304C610 292 570 284 530 280C540 230 530 180 500 142Z'); P(g, o.cap[1], 'M244 296C340 238 560 238 668 300C700 320 690 346 656 342C540 306 360 306 262 338C226 344 222 314 244 296Z'); O(g, o.cap[1], 450, 146, 18, 11); }
    if (o.glasses) { for (const x of [370, 530]) { L(g, o.glasses, 12, `M${x - 62} 396C${x - 62} 334 ${x + 62} 334 ${x + 62} 396C${x + 62} 462 ${x - 62} 462 ${x - 62} 396Z`); P(g, 'rgba(255,255,255,.16)', `M${x - 40} 430L${x - 8} 348L${x + 14} 346L${x - 22} 440Z`); } L(g, o.glasses, 11, 'M432 388C442 378 458 378 468 388M308 384L286 378M592 384L614 378'); }
    if (o.phones) { L(g, o.phones[1], 40, 'M262 400C222 60 678 60 638 400'); L(g, o.phones[0], 24, 'M262 400C222 64 678 64 638 400'); for (const s of [0, 1]) { const x = s ? 598 : 228; RR(g, o.phones[1], x, 330, 74, 150, 34); RR(g, o.phones[0], x + (s ? 18 : 8), 340, 48, 130, 24); } L(g, o.phones[1], 11, 'M262 470C262 590 330 612 396 606'); RR(g, o.phones[1], 380, 590, 54, 30, 15); }
    g.restore();
    // hands
    const finger = (w, d) => { L(g, sd, w + 8, d); L(g, sk, w, d); };
    if (o.hand === 'cheeks') mirror(g, 450, () => { L(g, ss, 128, 'M118 980L176 800'); L(g, sh, 112, 'M112 980L172 800'); finger(82, 'M196 756L236 640'); finger(34, 'M262 640L300 520'); finger(35, 'M238 624L268 486'); finger(34, 'M212 630L234 500'); finger(30, 'M190 648L204 540'); finger(34, 'M250 700L318 630'); });
    if (o.hand === 'point') { L(g, ss, 136, 'M96 990L128 850'); L(g, sh, 118, 'M88 990L120 850'); finger(92, 'M136 790L152 730'); finger(40, 'M116 720L62 500'); finger(38, 'M158 700L194 742'); finger(38, 'M168 664L214 704'); finger(36, 'M192 640L226 670'); }
    if (o.hand === 'chin') { L(g, ss, 132, 'M700 990L640 850'); L(g, sh, 114, 'M708 990L648 850'); finger(86, 'M616 790L580 720'); finger(36, 'M572 690L480 664'); finger(36, 'M588 722L500 704'); finger(34, 'M600 756L524 744'); finger(38, 'M570 680L574 592'); }
    if (o.hand === 'fist') { L(g, ss, 140, 'M800 990L786 780'); L(g, sh, 122, 'M808 990L794 780'); finger(110, 'M770 690L790 690'); finger(38, 'M730 640L738 720'); finger(38, 'M768 628L772 716'); finger(38, 'M806 632L808 716'); finger(36, 'M840 650L838 716'); finger(38, 'M738 738L806 744'); }
  };
}
const HAIR = { black: ['#2B2230', '#17111C', '#5A4A66'], brown: ['#5B3322', '#3B1E14', '#8F5A3C'], blond: ['#E0A548', '#B37A2A', '#F7D084'], red: ['#C2502A', '#8E3218', '#EE8455'], gray: ['#B9BDC9', '#878C9C', '#E4E7EE'], plum: ['#6B2F5E', '#471C3F', '#A35A92'] };
const PEOPLE = {
  gasp: { n: 'Surprised woman', skin: 'a', hair: HAIR.red, style: 'bob', shirt: ['#19A7A0', '#0F7E7C', '#4FCEC6'], neck: 'crew', eyes: 'wide', brow: 'up', mouth: 'gasp', lash: 1, iris: '#2F7A6B', hand: 'cheeks' },
  point: { n: 'Man pointing', skin: 'b', hair: HAIR.black, style: 'short', shirt: ['#FFC22E', '#DB9410', '#FFE08A'], neck: 'hood', eyes: 'wide', brow: 'up', mouth: 'grin', hand: 'point', look: -0.5 },
  gamer: { n: 'Player with headset', skin: 'd', hair: HAIR.black, style: 'quiff', shirt: ['#5B2BD6', '#3E1899', '#8F66F2'], neck: 'hood', eyes: 'open', brow: 'angry', mouth: 'shout', phones: ['#20E3C2', '#0E8F86'], iris: '#2D5BB8' },
  host: { n: 'Podcast guest', skin: 'c', hair: HAIR.black, style: 'curly', shirt: ['#E9553B', '#B83822', '#FF8D73'], neck: 'collar', eyes: 'open', brow: 'flat', mouth: 'smile', lash: 1 },
  think: { n: 'Man thinking', skin: 'a', hair: HAIR.brown, style: 'quiff', shirt: ['#2F5BD3', '#1F3F9C', '#6E92F2'], neck: 'crew', eyes: 'calm', brow: 'one', mouth: 'hmm', hand: 'chin', look: 0.7, lookY: -0.9, glasses: '#23202E', beard: 1 },
  coach: { n: 'Trainer', skin: 'b', hair: HAIR.black, style: 'bun', shirt: ['#F0386B', '#B81C49', '#FF7FA1'], neck: 'vee', eyes: 'open', brow: 'angry', mouth: 'grin', hand: 'fist', lash: 1 },
  cook: { n: 'Home cook', skin: 'd', hair: HAIR.blond, style: 'long', shirt: ['#3E8E5A', '#2A6A41', '#73BD8C'], neck: 'apron', eyes: 'closed', brow: 'up', mouth: 'grin', lash: 1 },
  cap: { n: 'Man in a cap', skin: 'c', hair: HAIR.brown, style: 'cap', cap: ['#E43D30', '#B02318'], shirt: ['#F4F1EA', '#CFC9BC', '#FFFFFF'], neck: 'crew', eyes: 'wide', brow: 'worry', mouth: 'gasp', beard: 1 },
  elder: { n: 'Speaker', skin: 'd', hair: HAIR.gray, style: 'short', shirt: ['#2B3550', '#1B2338', '#526089'], neck: 'collar', eyes: 'calm', brow: 'flat', mouth: 'smirk', glasses: '#3A3F55', browc: '#878C9C' },
};

// ---------------------------------------------------------------- objects (cut out)
const OBJ = {
  pad: ['Game controller', 1000, 720, g => {
    const b = 'M250 130C330 100 380 150 500 150C620 150 670 100 750 130C890 180 970 470 940 590C920 680 820 680 760 600C710 530 680 500 610 500L390 500C320 500 290 530 240 600C180 680 80 680 60 590C30 470 110 180 250 130Z';
    P(g, '#120B2E', b.replace(/^M250 130/, 'M250 150')); P(g, lin(g, 0, 100, 0, 660, '#FF5DA2', '#B32BE0', '#4B22C9'), b); inside(g, b, () => { P(g, 'rgba(255,255,255,.28)', 'M100 330C150 170 260 130 380 160C500 190 640 180 720 150C560 260 260 210 160 380Z'); P(g, 'rgba(20,6,60,.3)', 'M60 600C300 420 700 420 940 600L940 720L60 720Z'); });
    O(g, '#1C1140', 270, 300, 84); O(g, '#38276F', 270, 290, 62); RR(g, '#1C1140', 246, 226, 48, 148, 12); RR(g, '#1C1140', 196, 276, 148, 48, 12); RR(g, '#EDE7FF', 254, 236, 32, 128, 8); RR(g, '#EDE7FF', 206, 284, 128, 32, 8);
    for (const [x, y, c] of [[730, 226, '#FFD23F'], [800, 296, '#3FF0C5'], [730, 366, '#FF6B6B'], [660, 296, '#5CB6FF']]) { O(g, '#1C1140', x, y + 7, 41); O(g, c, x, y, 36); O(g, 'rgba(255,255,255,.55)', x - 10, y - 12, 12, 8); }
    for (const x of [395, 605]) { O(g, '#1C1140', x, 420, 70); O(g, '#4A3590', x, 410, 54); O(g, '#2A1B5E', x, 412, 36); } RR(g, '#1C1140', 446, 250, 40, 20, 10); RR(g, '#1C1140', 514, 250, 40, 20, 10);
  }],
  headset: ['Headphones', 860, 900, g => {
    L(g, '#1C2233', 84, 'M150 520C90 40 770 40 710 520'); L(g, '#39435F', 56, 'M150 520C94 52 766 52 710 520'); L(g, '#7D8AB0', 11, 'M176 330C214 206 300 164 392 156');
    mirror(g, 430, () => { RR(g, '#141927', 60, 430, 190, 350, 90); RR(g, lin(g, 60, 0, 220, 0, '#FF8A3D', '#E8501F'), 40, 446, 130, 318, 64); RR(g, 'rgba(255,255,255,.35)', 62, 480, 26, 190, 13); RR(g, '#2A324A', 176, 452, 78, 306, 38); L(g, '#1C2233', 9, 'M205 480L205 730M228 486L228 724'); });
  }],
  phone: ['Phone with three cameras', 620, 1000, g => {
    g.save(); g.translate(310, 500); g.rotate(0.12); RR(g, '#1B1C28', -218, -430, 452, 870, 84); RR(g, lin(g, -220, -430, 220, 430, '#9FE8DA', '#3EB5B0', '#16697A'), -232, -440, 444, 866, 82); P(g, 'rgba(255,255,255,.24)', 'M-232 100L212 -330L212 -120L-232 330Z'); RR(g, 'rgba(8,44,54,.42)', -200, -408, 226, 250, 56);
    for (const [x, y] of [[-142, -346], [-142, -224], [-36, -286]]) { O(g, '#E7F6F3', x, y, 50); O(g, '#141826', x, y, 42); O(g, '#2A3A66', x, y, 25); O(g, '#0A0D18', x, y, 15); O(g, 'rgba(255,255,255,.85)', x - 12, y - 14, 7); } O(g, '#FFF3C9', -36, -372, 13); g.restore();
  }],
  mic: ['Studio microphone', 520, 1000, g => {
    L(g, '#22283C', 26, 'M96 330C96 660 424 660 424 330'); RR(g, '#22283C', 236, 570, 48, 330, 20); RR(g, '#161B2B', 110, 880, 300, 60, 30); RR(g, '#0F1320', 130, 60, 260, 520, 130); RR(g, lin(g, 130, 0, 390, 0, '#F6F7FB', '#C9CFDD', '#8C95AB'), 138, 66, 244, 330, 120);
    inside(g, 'M138 186C138 26 382 26 382 186L382 390L138 390Z', () => { for (let y = 80; y < 390; y += 26) L(g, 'rgba(34,40,60,.55)', 6, `M130 ${y}L390 ${y}`); for (let x = 150; x < 390; x += 26) L(g, 'rgba(34,40,60,.35)', 5, `M${x} 60L${x} 390`); P(g, 'rgba(255,255,255,.4)', 'M160 60L230 60L200 390L150 390Z'); });
    RR(g, '#F2B632', 130, 384, 260, 34, 6); RR(g, '#2B3350', 138, 418, 244, 90, 6); O(g, '#F2B632', 260, 462, 14);
  }],
  ramen: ['Bowl of noodles from above', 1000, 1000, g => {
    O(g, 'rgba(40,10,0,.32)', 520, 530, 470); O(g, '#1F3A57', 500, 500, 470); O(g, '#F6EFE0', 500, 500, 440); g.strokeStyle = '#C8402C'; g.lineWidth = 16; g.beginPath(); g.arc(500, 500, 418, 0, 7); g.stroke(); O(g, '#8E3F12', 500, 500, 388); O(g, rad(g, 440, 420, 40, 420, '#F0A33A', '#D9761E', '#AF4D12'), 500, 508, 376);
    const R = rng(5); g.save(); g.beginPath(); g.arc(500, 508, 372, 0, 7); g.clip(); for (let i = 0; i < 26; i++) { const y = 420 + i * 17, a = 40 + R() * 40; for (const [c, w] of [['#C98C33', 20], ['#F9DD92', 14], ['#FFF0BE', 4]]) L(g, c, w, `M190 ${y}C300 ${y - a} 420 ${y + a} 520 ${y}C620 ${y - a} 720 ${y + a} 860 ${y - 20}`); }
    for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(255,226,150,.6)'; g.lineWidth = 4; g.beginPath(); g.arc(160 + R() * 680, 150 + R() * 700, 6 + R() * 16, 0, 7); g.stroke(); } g.restore();
    P(g, '#173D2B', 'M610 130L870 260L800 480L560 330Z'); P(g, '#23573D', 'M622 150L850 266L792 450L580 322Z');
    for (const [x, y, r] of [[330, 340, -0.3], [560, 640, 0.2]]) { g.save(); g.translate(x, y); g.rotate(r); O(g, 'rgba(70,20,0,.35)', 10, 16, 150, 116); O(g, '#FFFDF4', 0, 0, 148, 114); O(g, '#E77A17', 0, 0, 74, 70); O(g, '#FFB02E', -4, -5, 62, 58); O(g, 'rgba(255,255,255,.75)', -26, -26, 18, 11); g.restore(); }
    for (const [x, y] of [[700, 500], [760, 610]]) { O(g, 'rgba(70,20,0,.35)', x + 8, y + 12, 104, 92); O(g, '#A34A35', x, y, 102, 90); O(g, '#E79A86', x, y, 88, 76); L(g, '#FBE3D6', 14, `M${x - 60} ${y - 14}C${x - 20} ${y + 24} ${x + 20} ${y - 34} ${x + 60} ${y + 8}`); }
    for (let i = 0; i < 40; i++) { const a = R() * 7, d = R() * 110, x = 300 + Math.cos(a) * d, y = 640 + Math.sin(a) * d; g.strokeStyle = R() < 0.5 ? '#3E9B47' : '#7CCB58'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, 15, 0, 7); g.stroke(); }
    L(g, '#5B2A16', 24, 'M880 60L560 420'); L(g, '#5B2A16', 24, 'M950 120L600 450'); L(g, '#8A4526', 9, 'M876 56L560 410M946 116L600 440');
  }],
  burger: ['Burger', 900, 860, g => {
    O(g, 'rgba(40,12,0,.25)', 450, 800, 380, 40); RR(g, '#C9792B', 100, 640, 700, 150, 70); RR(g, '#E79A41', 100, 632, 700, 120, 60); P(g, '#4A2115', 'M80 560C70 480 830 480 820 560C830 660 70 660 80 560Z'); P(g, '#6B3421', 'M90 545C90 490 810 490 810 545C800 590 100 590 90 545Z'); P(g, '#FFC52E', 'M96 470L804 470L820 500L700 516L640 600L570 514L340 512L280 580L210 512L80 498Z'); RR(g, '#D8392B', 120, 420, 660, 62, 30); RR(g, '#F4695A', 130, 424, 640, 26, 13);
    P(g, '#4C9E3A', 'M70 420C110 350 170 440 230 390C290 350 330 440 400 392C460 350 510 440 570 392C630 350 680 440 740 392C790 360 840 400 830 430C770 470 720 420 660 450C600 480 550 420 490 450C430 480 380 420 320 450C260 480 210 420 150 450C110 462 80 450 70 420Z'); P(g, '#86CC4C', 'M90 412C130 366 170 432 230 392C290 356 330 432 400 394C460 356 510 432 570 394C630 356 680 432 740 394C780 372 820 396 820 410C760 440 700 400 650 424C590 450 540 400 480 424C420 450 380 400 310 424C250 450 210 400 150 424Z');
    P(g, '#D07A25', 'M90 390C80 130 260 60 450 60C640 60 820 130 810 390C700 420 200 420 90 390Z'); P(g, lin(g, 0, 60, 0, 400, '#FFC26B', '#EE9A3A', '#D67F27'), 'M100 372C96 140 270 66 450 66C630 66 804 140 800 372C690 398 210 398 100 372Z'); P(g, 'rgba(255,245,215,.55)', 'M170 260C200 150 310 110 400 106C300 150 230 210 210 300C190 310 170 290 170 260Z'); for (const [x, y, r] of [[330, 180, 0.4], [430, 130, -0.2], [540, 170, 0.6], [640, 210, -0.5], [470, 230, 0.1], [370, 270, -0.4], [580, 270, 0.3], [700, 300, 0.2], [270, 320, 0.8]]) O(g, '#FFF3D2', x, y, 22, 12, r);
  }],
  vinyl: ['Vinyl record', 1000, 1000, g => {
    O(g, '#0B0A12', 500, 500, 490); for (let r = 480; r > 210; r -= 11) { g.strokeStyle = r % 3 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.13)'; g.lineWidth = 3; g.beginPath(); g.arc(500, 500, r, 0, 7); g.stroke(); } for (const a of [-0.9, 2.25]) { const c = g.createConicGradient ? g.createConicGradient(a - 0.35, 500, 500) : null; if (c) { c.addColorStop(0, 'rgba(255,255,255,0)'); c.addColorStop(0.055, 'rgba(255,255,255,.3)'); c.addColorStop(0.11, 'rgba(255,255,255,0)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.beginPath(); g.arc(500, 500, 484, 0, 7); g.fill(); } }
    O(g, '#FF7A4F', 500, 500, 190); inside(g, 'M310 500A190 190 0 0 1 690 500A190 190 0 0 1 310 500Z', () => { O(g, '#FFD08A', 500, 560, 110); P(g, '#7A2E6E', 'M300 560C380 520 440 590 520 560C600 530 640 580 710 550L710 710L300 710Z'); P(g, '#4A1C52', 'M300 620C400 590 470 650 560 620C620 600 660 630 710 610L710 710L300 710Z'); }); O(g, '#F7EDE0', 500, 500, 22); O(g, '#0B0A12', 500, 500, 10);
  }],
  shoe: ['Running shoe', 1000, 640, g => {
    O(g, 'rgba(0,0,0,.18)', 510, 596, 440, 26); P(g, '#F4F6FA', 'M60 500C60 470 940 450 950 500C956 560 930 590 870 590L130 590C80 590 60 550 60 500Z'); P(g, '#FF5A36', 'M60 556L950 552C940 580 920 592 870 592L130 592C90 592 66 580 60 556Z');
    const up = 'M90 500C60 380 80 250 120 130C190 170 260 170 330 110C400 220 520 320 680 350C850 380 950 420 950 500Z'; P(g, lin(g, 80, 100, 940, 500, '#2443C9', '#2F6BFF', '#19C2E6'), up); inside(g, up, () => { P(g, '#12246F', 'M60 500L60 380C200 440 300 460 360 520Z'); P(g, 'rgba(255,255,255,.92)', 'M330 520L430 400L500 452L590 372L640 420L700 372L736 400L650 486L586 440L506 520L428 462L386 520Z'); P(g, '#0E1C57', 'M780 520C800 430 860 400 960 410L960 520Z'); }); L(g, '#fff', 17, 'M372 176L330 236M428 222L386 282M490 262L450 322M556 296L520 352'); P(g, '#0E1C57', 'M120 130C190 170 260 170 330 110C340 130 344 140 352 150C280 214 180 214 108 172Z');
  }],
  plant: ['Healthy plant', 700, 900, g => plant(g, 1)], wilt: ['Wilted plant', 700, 900, g => plant(g, 0)],
};
function plant(g, ok) {
  O(g, 'rgba(0,0,0,.2)', 350, 866, 200, 24); const c = ok ? ['#1F7A48', '#2FA862', '#7BE0A0'] : ['#7A6430', '#A48A48', '#CDB878'];
  const leaf = (x, y, l, w, r, a, b) => { g.save(); g.translate(x, y); g.rotate(r); P(g, a, `M0 0C${l * 0.25} ${-w} ${l * 0.75} ${-w} ${l} 0C${l * 0.75} ${w} ${l * 0.25} ${w} 0 0Z`); P(g, b, `M0 0C${l * 0.25} ${-w} ${l * 0.75} ${-w} ${l} 0Z`); L(g, 'rgba(0,0,0,.16)', 5, `M10 0L${l * 0.9} 0`); g.restore(); };
  if (ok) { L(g, c[0], 16, 'M350 640C350 500 350 400 350 260'); for (const [x, y, l, w, r] of [[350, 620, 300, 74, -0.45], [350, 620, 300, 74, -2.7], [350, 540, 310, 80, -0.85], [350, 540, 310, 80, -2.3], [350, 440, 290, 76, -1.2], [350, 440, 290, 76, -1.95], [350, 380, 330, 80, -1.57]]) leaf(x, y, l, w, r, c[0], x % 2 ? c[2] : c[1]); }
  else { L(g, c[0], 16, 'M350 640C346 520 330 430 280 400M350 640C360 520 400 460 450 450'); for (const [x, y, l, w, r] of [[280, 400, 220, 46, 2.3], [300, 440, 200, 40, 2.0], [450, 450, 220, 46, 0.95], [420, 470, 190, 40, 1.35], [340, 560, 190, 36, 2.5], [360, 570, 180, 36, 0.6]]) leaf(x, y, l, w, r, c[0], c[1]); leaf(150, 850, 150, 26, 0.1, c[0], c[1]); }
  P(g, '#C2562F', 'M180 610L520 610L480 860C478 876 222 876 220 860Z'); P(g, '#96391B', 'M380 610L520 610L480 860C478 872 420 874 380 874Z'); RR(g, '#DB7446', 160, 580, 380, 66, 14); RR(g, '#B24D28', 390, 580, 150, 66, 14);
}

// ---------------------------------------------------------------- scenes (full pictures, 1600 x 1000)
const sky = (g, ...c) => { g.fillStyle = lin(g, 0, 0, 0, 1000, ...c); g.fillRect(0, 0, 1600, 1000); };
const FJORD = g => { // the near ridge, also used alone in front of lettering
  P(g, '#1D4D63', 'M-10 560L150 430L240 500L390 330L470 420L560 470L690 640L820 760L-10 800Z'); P(g, '#2F6E86', 'M150 430L200 520L170 640L60 700L-10 640L-10 560ZM390 330L430 470L380 620L300 700L250 600L240 500Z'); P(g, '#F4FAFC', 'M390 330L342 384L372 400L392 384L420 418L436 392L470 420ZM150 430L104 468L132 476L156 460L186 484L200 466Z');
  P(g, '#173F53', 'M1610 480L1470 380L1340 520L1240 480L1090 620L900 770L1610 800Z'); P(g, '#28627A', 'M1470 380L1440 540L1500 680L1380 760L1610 780L1610 480ZM1240 480L1230 600L1290 700L1200 760L1100 700L1090 620Z'); P(g, '#F4FAFC', 'M1470 380L1424 428L1456 440L1480 420L1520 450L1540 430Z');
  g.fillStyle = lin(g, 0, 720, 0, 1000, '#2C7D92', '#0F4356'); g.fillRect(0, 740, 1600, 260); const R = rng(8); for (let i = 0; i < 60; i++) { const y = 760 + R() * 230, w = 40 + (y - 740) * 0.9 * R(), x = R() * 1600; L(g, `rgba(220,246,250,${0.14 + R() * 0.25})`, 3 + (y - 740) / 60, `M${x} ${y}L${x + w} ${y}`); }
  P(g, '#C93A2B', 'M690 838L930 838C920 880 890 896 850 896L760 896C720 896 700 876 690 838Z'); P(g, '#FFF7E8', 'M812 590L812 820L690 820C740 760 790 690 812 590ZM828 640C850 720 890 780 930 820L828 820Z'); L(g, '#3A2A24', 8, 'M820 580L820 840');
};
const SCENE = {
  fjord: ['Mountain lake', g => { sky(g, '#FFB36B', '#FFD9A0', '#FFF0D2'); O(g, '#FFF6DC', 1010, 330, 88); P(g, '#E79A76', 'M0 520L220 360L420 500L640 300L860 480L1100 330L1340 500L1600 380L1600 800L0 800Z'); P(g, '#B7747A', 'M0 620L260 480L520 620L760 460L980 600L1260 470L1600 610L1600 800L0 800Z'); FJORD(g); }],
  ridge: ['Mountain lake, front only', g => FJORD(g)],
  desk: ['Tidy desk', g => room(g, 1)], mess: ['Messy desk', g => room(g, 0)],
  forest: ['Forest at night', g => {
    sky(g, '#0E2B3E', '#1C5560', '#3C8A7C'); O(g, 'rgba(230,250,220,.18)', 1090, 190, 170); O(g, '#EEF7D6', 1090, 190, 104); const R = rng(21);
    for (const [n, c, y, hh] of [[26, '#1D5A5C', 720, 520], [18, '#123F47', 820, 640], [11, '#0A2832', 960, 820]]) for (let i = 0; i < n; i++) { const x = (i + 0.2 + R() * 0.6) * 1600 / n, H = hh * (0.7 + R() * 0.4), w = H * 0.2; if (n === 11 && x > 850 && x < 1300) continue; P(g, c, `M${x} ${y - H}L${x + w * 0.5} ${y - H * 0.62}L${x + w * 0.3} ${y - H * 0.64}L${x + w * 0.8} ${y - H * 0.3}L${x + w * 0.45} ${y - H * 0.33}L${x + w} ${y}L${x - w} ${y}L${x - w * 0.45} ${y - H * 0.33}L${x - w * 0.8} ${y - H * 0.3}L${x - w * 0.3} ${y - H * 0.64}L${x - w * 0.5} ${y - H * 0.62}Z`); }
    P(g, '#071D25', 'M0 880C300 830 620 900 900 870C1200 840 1400 890 1600 860L1600 1000L0 1000Z'); P(g, '#05141B', 'M1000 880C990 740 1030 690 1080 680C1070 640 1080 610 1110 600C1150 610 1160 640 1150 680C1200 700 1240 760 1230 880Z'); O(g, '#FFE45C', 1096, 640, 9); O(g, '#FFE45C', 1132, 640, 9);
  }],
  storm: ['City in a storm', g => {
    sky(g, '#2A3350', '#566084', '#A7A3AE'); const R = rng(3); for (let i = 0; i < 26; i++) O(g, `rgba(${30 + R() * 30},${36 + R() * 30},${64 + R() * 30},.5)`, R() * 1600, R() * 260, 180 + R() * 160, 70 + R() * 50);
    P(g, '#FFF3B0', 'M1120 120L1010 400L1090 400L1000 660L1210 330L1120 330L1200 120Z'); for (const [n, c, w, lo, hi] of [[14, '#48506F', 130, 300, 480], [10, '#272E49', 170, 240, 560]]) for (let i = 0; i < n; i++) { const x = i * 1600 / n, H = lo + R() * (hi - lo); g.fillStyle = c; g.fillRect(x, 900 - H, w, H); g.fillStyle = 'rgba(255,214,120,.75)'; if (n === 10) for (let a = 0; a < 5; a++) for (let b = 0; b < H / 52 - 1; b++) if (R() < 0.42) g.fillRect(x + 16 + a * 30, 916 - H + b * 52, 15, 24); }
    g.fillStyle = lin(g, 0, 840, 0, 1000, '#3B4666', '#1A2138'); g.fillRect(0, 850, 1600, 150); for (let i = 0; i < 150; i++) { const x = R() * 1700, y = R() * 1000; L(g, 'rgba(220,232,255,.34)', 3.5, `M${x} ${y}L${x - 22} ${y + 74}`); }
  }],
  gym: ['Gym', g => {
    sky(g, '#263043', '#39465E', '#1A2130'); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(i * 280, 0, 140, 720); } g.fillStyle = '#141925'; g.fillRect(0, 720, 1600, 280); for (const x of [220, 800, 1380]) { g.fillStyle = 'rgba(255,240,205,.9)'; g.fillRect(x - 130, 60, 260, 22); P(g, 'rgba(255,240,205,.08)', `M${x - 130} 82L${x + 130} 82L${x + 330} 760L${x - 330} 760Z`); }
    L(g, '#9BA7C0', 20, 'M160 560L1440 560'); for (const s of [0, 1]) { const x = s ? 1130 : 180; for (const [d, H, c] of [[0, 300, '#E8483B'], [64, 250, '#F2B632'], [120, 190, '#3C7DD9']]) RR(g, c, x + (s ? d : 130 - d), 560 - H / 2, 50, H, 16); }
  }],
};
function room(g, ok) {
  sky(g, ...(ok ? ['#FCE8CF', '#F9DDBD', '#F2CFA8'] : ['#8C8B84', '#7D7A72', '#6A665E'])); const R = rng(14), w = ok ? '#B9723F' : '#6E5138';
  if (ok) { RR(g, '#fff', 990, 110, 420, 400, 14); g.fillStyle = lin(g, 0, 120, 0, 500, '#8ED0F2', '#E3F5FB'); g.fillRect(1010, 130, 380, 360); g.fillStyle = '#fff'; g.fillRect(1192, 130, 16, 360); g.fillRect(1010, 300, 380, 14); RR(g, '#F2784B', 180, 130, 250, 330, 8); O(g, '#FFE0A8', 305, 260, 70); P(g, '#2D6A73', 'M180 330C260 290 330 370 430 320L430 460L180 460Z'); } else { RR(g, '#5E5B54', 990, 110, 420, 400, 14); g.fillStyle = '#97A0A0'; g.fillRect(1010, 130, 380, 360); for (let i = 0; i < 12; i++) { g.fillStyle = '#7C817E'; g.fillRect(1010, 130 + i * 30, 380, 12); } g.save(); g.translate(300, 300); g.rotate(0.16); RR(g, '#9A8B74', -120, -150, 240, 310, 6); g.restore(); }
  g.fillStyle = w; g.fillRect(90, 700, 1420, 54); g.fillStyle = ok ? '#8F5227' : '#4F3824'; g.fillRect(90, 754, 1420, 18); for (const x of [150, 1400]) g.fillRect(x, 772, 50, 230);
  RR(g, '#262B3A', 560, 380, 480, 290, 18); RR(g, ok ? '#3E6BE8' : '#4C5264', 576, 396, 448, 250, 8); if (ok) { RR(g, '#fff', 610, 430, 170, 100, 10); RR(g, '#A9C1FF', 800, 430, 190, 100, 10); RR(g, '#7F9FF6', 610, 550, 380, 66, 10); } else { for (let i = 0; i < 9; i++) RR(g, ['#C7C2B4', '#8D93A8', '#B8836A'][i % 3], 590 + R() * 330, 406 + R() * 160, 110, 74, 5); } P(g, '#1B1F2C', 'M770 670L830 670L860 700L740 700Z');
  if (ok) { P(g, '#fff', 'M1120 610L1200 610L1192 700L1128 700Z'); L(g, '#fff', 12, 'M1200 630C1236 630 1230 676 1194 672'); L(g, '#2D8A57', 12, 'M320 620C300 560 270 520 230 510M320 620C322 550 330 500 340 460M320 620C350 560 390 540 430 530'); for (const [x, y, r] of [[230, 508, -2.4], [342, 452, -1.4], [434, 526, -0.5]]) O(g, '#37A368', x, y, 58, 28, r); P(g, '#FFFDF8', 'M262 610L380 610L366 700L276 700Z'); RR(g, '#F2B632', 1270, 640, 150, 28, 5); RR(g, '#2D6A73', 1260, 668, 170, 32, 5); }
  else { for (let i = 0; i < 46; i++) { g.save(); g.translate(110 + R() * 1380, 690 - R() * 70); g.rotate((R() - 0.5) * 1.2); RR(g, ['#D9D3C4', '#B4AC98', '#9C6A4E', '#7E8496', '#C7BFA9', '#59606E'][i % 6], -60, -16, 120, 34, 4); g.restore(); } for (const x of [180, 480, 1130, 1330]) { P(g, '#A7A08E', `M${x} 560L${x + 76} 560L${x + 66} 696L${x + 10} 696Z`); g.fillStyle = '#6B4A33'; g.fillRect(x + 5, 560, 66, 16); } L(g, '#2E2B28', 9, 'M330 700C420 820 560 860 700 780C820 720 900 900 1080 860C1200 830 1240 760 1260 700'); for (let i = 0; i < 26; i++) { g.save(); g.translate(R() * 1600, 960 - R() * 90); g.rotate(R() * 3); RR(g, ['#C9C2B0', '#A59C86', '#87604A'][i % 3], -50, -30, 100, 60, 8); g.restore(); } }
}

const ALL = {};
for (const [k, o] of Object.entries(PEOPLE)) ALL[k] = { n: o.n, w: 900, h: 960, d: person(o), cut: true, set: 'People' };
for (const [k, [n, w, h, d]] of Object.entries(OBJ)) ALL[k] = { n, w, h, d, cut: true, set: 'Objects' };
for (const [k, [n, d]] of Object.entries(SCENE)) ALL[k] = { n, w: 1600, h: 1000, d, cut: k === 'ridge', set: 'Scenes' };
export const ART = ALL;
const made = new Map();
// A picture at about the size it is needed, so large exports stay sharp.
export function artImage(name, side = 800) {
  const a = ALL[name]; if (!a) return null; const m = Math.max(a.w, a.h), k = [0.25, 0.5, 1, 2, 3].find(x => m * x >= side) || 3, key = name + k;
  if (!made.has(key)) { const c = canvasOf(a.w * k, a.h * k), g = c.getContext('2d'); g.scale(k, k); a.d(g); if (made.size > 60) made.delete(made.keys().next().value); made.set(key, c); }
  return made.get(key);
}
