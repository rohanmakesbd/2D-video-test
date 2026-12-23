// Draws the first frame of the "extra handlebar" Short, to check the hook before building.
// Run: node bike-short/src/first-frame.mjs  →  bike-short/first-frame.png
// Uses the fonts and drawing helpers of coke-short (run `npm ci` there first).
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { W, H, createCanvas, rr, circle } from '../../coke-short/src/kit.mjs';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'first-frame.png');
const cv = createCanvas(W, H);
const g = cv.getContext('2d');

function line(points, color, width) {
  g.beginPath();
  g.moveTo(...points[0]);
  for (const p of points.slice(1)) g.lineTo(...p);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke();
}

function text(str, x, y, size, family, color, { align = 'center', stroke = 0 } = {}) {
  g.font = `${size}px ${family}`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  if (stroke) {
    g.strokeStyle = '#05060f';
    g.lineWidth = stroke;
    g.lineJoin = 'round';
    g.strokeText(str, x, y);
  }
  g.fillStyle = color;
  g.fillText(str, x, y);
}

/** One line of differently coloured words, centred on x. */
function words(parts, x, y, size, family, stroke) {
  g.font = `${size}px ${family}`;
  const total = g.measureText(parts.map((p) => p[0]).join('')).width;
  let at = x - total / 2;
  for (const [str, color] of parts) {
    text(str, at, y, size, family, color, { align: 'left', stroke });
    at += g.measureText(str).width;
  }
}

// Background.
const bg = g.createLinearGradient(0, 0, 0, H);
bg.addColorStop(0, '#111633');
bg.addColorStop(1, '#0a0c1c');
g.fillStyle = bg;
g.fillRect(0, 0, W, H);

// A social post marked "Sponsored", so it reads as an ad without any words.
g.save();
g.translate(0, -30);
const card = { x: 60, y: 320, w: 960, h: 960 };
rr(g, card.x, card.y, card.w, card.h, 40, '#ffffff');
circle(g, 140, 397, 44, '#f26b3a');
line([[118, 412], [134, 388], [146, 402], [156, 392], [166, 412]], '#ffffff', 7);
text('আউটডোর স্টোর', 204, 392, 44, 'AnekB', '#161a2b', { align: 'left' });
text('Sponsored', 204, 440, 40, 'AnekB', '#5f6677', { align: 'left' });
circle(g, 414, 427, 14, null, '#5f6677', 4);
line([[400, 427], [428, 427]], '#5f6677', 3);
line([[414, 413], [414, 441]], '#5f6677', 3);
for (const dx of [0, 24, 48]) circle(g, 920 + dx, 398, 7, '#5f6677');

// Picture area: sky, hills, ground.
g.save();
g.beginPath();
g.rect(card.x, 470, card.w, 680);
g.clip();
const sky = g.createLinearGradient(0, 470, 0, 1150);
sky.addColorStop(0, '#bfe4ff');
sky.addColorStop(1, '#eaf7ff');
g.fillStyle = sky;
g.fillRect(card.x, 470, card.w, 680);
circle(g, 200, 1090, 260, '#9fd38a');
circle(g, 900, 1120, 330, '#8cc977');
g.fillStyle = '#7cbb63';
g.fillRect(card.x, 1040, card.w, 110);
for (const [x, y] of [[120, 720], [960, 800]]) {
  line([[x, y + 60], [x, y + 260]], '#7a5236', 26);
  circle(g, x, y, 80, '#5fa650');
  circle(g, x + 34, y + 50, 58, '#549a47');
}
g.restore();

// The bicycle.
const R = [300, 960];
const F = [780, 960];
const B = [510, 968];
const S = [446, 735];
const HT = [690, 735];
const HB = [708, 800];
const FRAME = '#e5484d';
const DARK = '#20232f';
g.fillStyle = 'rgba(30,60,20,0.25)';
g.beginPath();
g.ellipse(540, 1122, 380, 22, 0, 0, Math.PI * 2);
g.fill();
for (const [x, y] of [R, F]) {
  circle(g, x, y, 152, null, DARK, 30);
  circle(g, x, y, 130, null, '#c9ced9', 8);
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    line([[x, y], [x + Math.cos(a) * 128, y + Math.sin(a) * 128]], '#8a91a3', 3);
  }
  circle(g, x, y, 18, DARK);
}
// Chain and crank.
line([[R[0], R[1] - 22], [B[0], B[1] - 48]], '#4a4f61', 8);
line([[R[0], R[1] + 22], [B[0], B[1] + 48]], '#4a4f61', 8);
circle(g, B[0], B[1], 50, null, '#4a4f61', 12);
circle(g, R[0], R[1], 26, null, '#4a4f61', 9);
// Frame and fork.
for (const [a, b] of [[R, B], [R, S], [B, S], [S, HT], [B, HB], [HT, HB]]) line([a, b], FRAME, 24);
line([HB, [736, 880], F], FRAME, 20);
line([B, [566, 1030]], DARK, 14);
line([[540, 1036], [598, 1036]], DARK, 20);
line([B, [458, 906]], DARK, 14);
line([[430, 900], [486, 900]], DARK, 20);
// Seat post and saddle.
line([S, [434, 690]], '#3a3f52', 16);
g.fillStyle = DARK;
g.beginPath();
g.moveTo(352, 664);
g.quadraticCurveTo(440, 646, 530, 682);
g.quadraticCurveTo(470, 712, 420, 700);
g.quadraticCurveTo(366, 696, 352, 664);
g.fill();

/** A handlebar: stem, bar and two grips. Both bikes' ends use the same shape. */
function handlebar(x, y) {
  line([[x, y], [x, y - 70]], '#3a3f52', 18);
  line([[x - 66, y - 62], [x - 34, y - 84], [x + 34, y - 84], [x + 66, y - 106]], DARK, 18);
  line([[x - 70, y - 59], [x - 46, y - 76]], '#f2a33c', 28);
  line([[x + 46, y - 92], [x + 70, y - 108]], '#f2a33c', 28);
}
handlebar(690, 735); // the real one
handlebar(436, 660); // the one the ad picture should not have

// Mark only the extra handlebar.
g.setLineDash([26, 18]);
circle(g, 436, 582, 108, null, '#e11d2e', 12);
g.setLineDash([]);
line([[636, 520], [558, 548]], '#e11d2e', 12);
line([[558, 548], [590, 523]], '#e11d2e', 12);
line([[558, 548], [597, 558]], '#e11d2e', 12);
rr(g, 646, 478, 190, 80, 20, '#e11d2e');
text('বাড়তি!', 741, 534, 54, 'AnekX', '#ffffff');

rr(g, 80, 488, 230, 48, 24, 'rgba(10,12,28,0.66)');
text('আঁকা উদাহরণ', 195, 523, 30, 'AnekB', '#ffffff');

// Call-to-action row, another ad signal.
text('নতুন সাইকেল কালেকশন', 110, 1232, 46, 'AnekB', '#161a2b', { align: 'left' });
rr(g, 730, 1178, 250, 82, 16, '#1b64f2');
text('Shop Now', 855, 1232, 40, 'AnekB', '#ffffff');
g.restore();

// The spoken hook as the caption, above the area the Shorts interface covers.
words([['বিজ্ঞাপনে ', '#ffffff'], ['AI ', '#59e3ff'], ['বসাল', '#ffffff']], W / 2, 1382, 116, 'AnekX', 20);
words([['বাড়তি হ্যান্ডেল!', '#ffd23f']], W / 2, 1512, 128, 'AnekX', 22);

writeFileSync(OUT, cv.toBuffer('image/png'));
console.log(OUT);

// A phone-feed sized copy, to check that everything still reads when small.
if (process.argv[2]) {
  const small = createCanvas(360, 640);
  small.getContext('2d').drawImage(cv, 0, 0, 360, 640);
  writeFileSync(process.argv[2], small.toBuffer('image/png'));
}
