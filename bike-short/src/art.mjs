// Flat 2D illustrations for the Short. Everything is an original drawing:
// no brand logos, no real product photos and no footage.
import {
  E, at, rr, circle, ellipse, line, poly, text, gradient, seeded, shadowed, clamp, lerp,
} from './kit.mjs';

/** Muted palette: nothing fully saturated, nothing pure black or white. */
export const C = {
  bgTop: '#1c2233',
  bgBottom: '#10131d',
  paper: '#f4f0e9',
  paper2: '#e8e2d8',
  ink: '#1f2330',
  grey: '#6c7183',
  greyLight: '#b9bcc6',
  terracotta: '#bb6253',
  ochre: '#cd9a55',
  gold: '#eec272',
  teal: '#5f9c9d',
  tealLight: '#93c6c4',
  red: '#c5544a',
  redDeep: '#a8453d',
  green: '#6a9f73',
  blue: '#4a74b5',
};

// ---------------------------------------------------------------- bicycle
const R = 140;
const REAR = [-230, -R];
const FRONT = [230, -R];
const BB = [-28, -134];
const SEAT = [-90, -352];
const HEAD_TOP = [140, -352];
const HEAD_LOW = [158, -296];
/** Centre of each handlebar, in bike coordinates. */
export const HANDLE_REAL = [140, -430];
export const HANDLE_EXTRA = [-102, -474];

function bikeWheel(ctx, [x, y], spin) {
  circle(ctx, x, y, R - 11, null, '#2c2f37', 22);
  circle(ctx, x, y, R - 2, null, '#4c505b', 2);
  circle(ctx, x, y, R - 26, null, '#c6c5c1', 8);
  for (let i = 0; i < 22; i++) {
    const a = spin + (i / 22) * Math.PI * 2;
    line(ctx, [[x, y], [x + Math.cos(a) * (R - 30), y + Math.sin(a) * (R - 30)]], '#8f929a', 2.2, 'butt');
  }
  circle(ctx, x, y, 16, '#3a3d47');
  circle(ctx, x, y, 6, '#c6c5c1');
}

function tube(ctx, a, b, w = 20) {
  line(ctx, [a, b], C.terracotta, w);
  line(ctx, [[a[0] - 1, a[1] - w * 0.22], [b[0] - 1, b[1] - w * 0.22]], 'rgba(255,236,228,0.28)', w * 0.2);
}

/** A handlebar whose stem rises from `base`. Both copies share this shape. */
function handlebar(ctx, [bx, by]) {
  line(ctx, [[bx, by + 4], [bx + 2, by - 62]], '#40434e', 15);
  ctx.beginPath();
  ctx.moveTo(bx - 66, by - 62);
  ctx.bezierCurveTo(bx - 40, by - 86, bx - 20, by - 66, bx + 2, by - 66);
  ctx.bezierCurveTo(bx + 30, by - 66, bx + 30, by - 92, bx + 68, by - 96);
  ctx.strokeStyle = '#2a2d35';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.stroke();
  line(ctx, [[bx - 70, by - 59], [bx - 46, by - 74]], C.ochre, 24);
  line(ctx, [[bx + 46, by - 93], [bx + 74, by - 97]], C.ochre, 24);
  // brake lever
  line(ctx, [[bx + 38, by - 82], [bx + 54, by - 56], [bx + 70, by - 52]], '#8f929a', 6);
  circle(ctx, bx + 2, by - 64, 10, '#40434e');
}

/**
 * Side view of a bicycle; (x, y) is the ground point under its middle.
 * `extra` (0..1) grows the handlebar that does not belong there.
 */
export function bike(ctx, { x, y, s = 1, extra = 1, wiggle = 0, spin = 0.1, shadow = true }) {
  at(ctx, x, y, s, () => {
    if (shadow) ellipse(ctx, 0, 6, 390, 18, 'rgba(30,38,30,0.24)');
    bikeWheel(ctx, REAR, spin);
    bikeWheel(ctx, FRONT, spin + 0.07);
    // chain, sprockets
    ctx.save();
    ctx.setLineDash([9, 5]);
    line(ctx, [[REAR[0], REAR[1] - 22], [BB[0], BB[1] - 46]], '#565a66', 7, 'butt');
    line(ctx, [[REAR[0], REAR[1] + 22], [BB[0], BB[1] + 46]], '#565a66', 7, 'butt');
    ctx.restore();
    circle(ctx, BB[0], BB[1], 47, null, '#4a4e59', 11);
    circle(ctx, REAR[0], REAR[1], 24, null, '#4a4e59', 9);
    // frame
    tube(ctx, REAR, BB, 16);
    tube(ctx, REAR, SEAT, 15);
    tube(ctx, BB, [SEAT[0] - 4, SEAT[1] - 12]);
    tube(ctx, SEAT, HEAD_TOP);
    tube(ctx, BB, HEAD_LOW, 22);
    tube(ctx, HEAD_TOP, HEAD_LOW, 28);
    ctx.beginPath();
    ctx.moveTo(...HEAD_LOW);
    ctx.quadraticCurveTo(186, -200, FRONT[0], FRONT[1]);
    ctx.strokeStyle = C.terracotta;
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.stroke();
    // cranks and pedals
    line(ctx, [BB, [BB[0] + 34, BB[1] + 56]], '#2a2d35', 13);
    line(ctx, [[BB[0] + 12, BB[1] + 58], [BB[0] + 60, BB[1] + 58]], '#2a2d35', 17);
    line(ctx, [BB, [BB[0] - 34, BB[1] - 56]], '#2a2d35', 13);
    line(ctx, [[BB[0] - 60, BB[1] - 58], [BB[0] - 12, BB[1] - 58]], '#2a2d35', 17);
    circle(ctx, BB[0], BB[1], 13, '#c6c5c1');
    // seat post and saddle
    line(ctx, [[SEAT[0] - 4, SEAT[1] - 10], [-100, -390]], '#40434e', 14);
    ctx.beginPath();
    ctx.moveTo(-170, -408);
    ctx.bezierCurveTo(-120, -424, -74, -402, -26, -396);
    ctx.bezierCurveTo(-60, -378, -120, -380, -146, -386);
    ctx.bezierCurveTo(-164, -390, -176, -398, -170, -408);
    ctx.fillStyle = '#2a2d35';
    ctx.fill();
    line(ctx, [[-158, -406], [-112, -408]], 'rgba(255,255,255,0.14)', 5);
    handlebar(ctx, [HEAD_TOP[0], HEAD_TOP[1] - 4]);
    if (extra > 0.001) {
      ctx.save();
      ctx.translate(-104, -396);
      ctx.rotate(wiggle);
      ctx.scale(lerp(0.6, 1, extra), extra);
      ctx.globalAlpha *= clamp(extra * 1.6);
      handlebar(ctx, [0, 0]);
      ctx.restore();
    }
  });
}

// ---------------------------------------------------------------- outdoor "photo"
function pine(ctx, x, y, s, color) {
  line(ctx, [[x, y], [x, y - 40 * s]], '#6f5642', 14 * s);
  for (let i = 0; i < 3; i++) {
    const w = (74 - i * 18) * s;
    const base = y - (30 + i * 46) * s;
    poly(ctx, [[x - w, base], [x, base - 80 * s], [x + w, base]], color);
  }
}

/** Sky, mountains, pines and a path, filling the rectangle. */
export function scenery(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = gradient(ctx, ['#bfd0d8', '#e5ebe8'], 0, y, 0, y + h);
  ctx.fillRect(x, y, w, h);
  const base = y + h * 0.78;
  const u = w / 900;
  poly(ctx, [[x - 20, base], [x + 190 * u, y + h * 0.26], [x + 380 * u, base]], '#a6b7c1');
  poly(ctx, [[x + 190 * u, y + h * 0.26], [x + 150 * u, y + h * 0.37], [x + 182 * u, y + h * 0.35], [x + 205 * u, y + h * 0.39], [x + 232 * u, y + h * 0.35]], C.paper);
  poly(ctx, [[x + 250 * u, base], [x + 560 * u, y + h * 0.16], [x + 880 * u, base]], '#93a8b4');
  poly(ctx, [[x + 560 * u, y + h * 0.16], [x + 505 * u, y + h * 0.27], [x + 545 * u, y + h * 0.255], [x + 575 * u, y + h * 0.3], [x + 622 * u, y + h * 0.265]], C.paper);
  poly(ctx, [[x + 640 * u, base], [x + 830 * u, y + h * 0.36], [x + w + 30, base]], '#a6b7c1');
  ctx.fillStyle = '#9cb08c';
  ctx.fillRect(x, base - 6, w, h);
  poly(ctx, [[x, base + h * 0.06], [x + w, base + h * 0.04], [x + w, y + h], [x, y + h]], '#c9b798');
  for (const [dx, s, c] of [[46, 1.15, '#5d7d62'], [118, 0.8, '#6f8d6c'], [850, 1.25, '#5d7d62'], [780, 0.75, '#6f8d6c']]) {
    pine(ctx, x + dx * u, base + 8, s * u, c);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- social ad card
export const AD = { x: 90, y: 548, w: 900, h: 696, head: 104, foot: 100 };
/** The picture area of the ad card. */
export const PICTURE = { x: AD.x, y: AD.y + AD.head, w: AD.w, h: AD.h - AD.head - AD.foot };

export function avatar(ctx, x, y, r) {
  circle(ctx, x, y, r, C.terracotta);
  line(ctx, [[x - r * 0.55, y + r * 0.32], [x - r * 0.14, y - r * 0.3], [x + r * 0.1, y + r * 0.04], [x + r * 0.3, y - r * 0.18], [x + r * 0.56, y + r * 0.32]], C.paper, r * 0.15);
}

/** A "Sponsored" post, so it reads as an advertisement without any narration. */
export function adCard(ctx, picture) {
  const { x, y, w, h, head, foot } = AD;
  shadowed(ctx, () => rr(ctx, x, y, w, h, 34, C.paper), { blur: 50, dy: 22 });
  avatar(ctx, x + 68, y + head / 2 + 2, 34);
  text(ctx, 'আউটডোর স্টোর', x + 122, y + 40, { size: 40, font: 'AnekB', color: C.ink, align: 'left' });
  text(ctx, 'Sponsored', x + 122, y + 80, { size: 30, font: 'AnekS', color: C.grey, align: 'left' });
  circle(ctx, x + 280, y + 78, 11, null, C.grey, 3);
  ellipse(ctx, x + 280, y + 78, 4.5, 11, 'rgba(0,0,0,0)');
  line(ctx, [[x + 269, y + 78], [x + 291, y + 78]], C.grey, 2.5);
  line(ctx, [[x + 280, y + 67], [x + 280, y + 89]], C.grey, 2.5);
  for (let i = 0; i < 3; i++) circle(ctx, x + w - 92 + i * 24, y + head / 2, 6, C.grey);
  ctx.save();
  ctx.beginPath();
  ctx.rect(PICTURE.x, PICTURE.y, PICTURE.w, PICTURE.h);
  ctx.clip();
  picture(ctx);
  ctx.restore();
  const fy = y + h - foot / 2;
  text(ctx, 'নতুন সাইকেল কালেকশন', x + 40, fy + 2, { size: 40, font: 'AnekB', color: C.ink, align: 'left' });
  rr(ctx, x + w - 254, fy - 34, 218, 68, 14, C.blue);
  text(ctx, 'Shop Now', x + w - 145, fy + 2, { size: 34, font: 'AnekB', color: C.paper });
}

// ---------------------------------------------------------------- small shop product
export function jar(ctx, { x, y, s = 1, weird = false }) {
  at(ctx, x, y, s, () => {
    ellipse(ctx, 0, 4, 160, 22, 'rgba(0,0,0,0.2)');
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-100, -300);
    ctx.quadraticCurveTo(-140, -285, -140, -235);
    ctx.lineTo(-140, -34);
    ctx.quadraticCurveTo(-140, 0, -104, 0);
    ctx.lineTo(104, 0);
    ctx.quadraticCurveTo(140, 0, 140, -34);
    ctx.lineTo(140, -235);
    ctx.quadraticCurveTo(140, -285, 100, -300);
    ctx.closePath();
    ctx.fillStyle = '#d5e6e0';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#a5581f';
    ctx.fillRect(-150, -240, 300, 250);
    const rand = seeded(11);
    const bits = ['#d29a36', '#b96a24', '#8a9c3a', '#dbb565', '#8b421a'];
    for (let i = 0; i < 70; i++) {
      ellipse(ctx, -140 + rand() * 280, -228 + rand() * 230, 16 + rand() * 24, 10 + rand() * 14, bits[i % 5], rand() * 3);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(-118, -300, 34, 300);
    ctx.restore();
    rr(ctx, -104, -176, 208, 112, 16, '#f7f0df');
    if (weird) {
      // the garbled lettering typical of generated images
      text(ctx, 'আমেব্র আচ্ঠা্র', 4, -122, { size: 38, color: '#642611', font: 'AnekB' });
      line(ctx, [[-70, -88], [-40, -96], [-10, -84], [34, -98], [74, -86]], '#642611', 5);
    } else {
      text(ctx, 'আমের আচার', 0, -128, { size: 46, color: '#77301a', font: 'AnekX', max: 190 });
      text(ctx, 'ঘরে বানানো', 0, -88, { size: 28, color: '#77301a', font: 'AnekS' });
    }
    ctx.beginPath();
    ctx.moveTo(-132, -298);
    for (let i = 0; i <= 8; i++) ctx.lineTo(-132 + i * 33, -298 + (i % 2) * 22);
    ctx.lineTo(108, -356);
    ctx.quadraticCurveTo(0, -382, -108, -356);
    ctx.closePath();
    ctx.fillStyle = '#b4474b';
    ctx.fill();
    for (let i = -3; i <= 3; i++) line(ctx, [[i * 30, -364], [i * 36, -298]], 'rgba(255,255,255,0.4)', 8, 'butt');
    line(ctx, [[-116, -318], [116, -318]], '#eddcb0', 9);
    line(ctx, [[30, -318], [58, -274]], '#eddcb0', 7);
    line(ctx, [[30, -318], [14, -270]], '#eddcb0', 7);
    if (weird) {
      // a second lid where none should be
      rr(ctx, -62, -424, 124, 38, 14, '#b4474b');
      line(ctx, [[-56, -402], [56, -402]], '#eddcb0', 7);
    }
  });
}

/**
 * The product photo of a small shop's post. `ai` (0..1) wipes in a version
 * that a generative tool has altered.
 */
export function shopPhoto(ctx, x, y, w, h, ai = 0) {
  const paint = (weird) => {
    if (weird) {
      ctx.fillStyle = gradient(ctx, ['#6d6596', '#4e8a8d'], x, y, x + w, y + h);
      ctx.fillRect(x, y, w, h);
      const rand = seeded(3);
      for (let i = 0; i < 26; i++) sparkle(ctx, x + rand() * w, y + rand() * h * 0.8, 6 + rand() * 14, 'rgba(244,236,214,0.7)');
      ellipse(ctx, x + w / 2, y + h * 0.9, w * 0.3, h * 0.08, 'rgba(244,236,214,0.35)');
    } else {
      ctx.fillStyle = gradient(ctx, ['#ecd3ac', '#dcb888'], 0, y, 0, y + h);
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#94653f';
      ctx.fillRect(x, y + h * 0.74, w, h);
      for (let i = 1; i < 3; i++) line(ctx, [[x, y + h * (0.74 + i * 0.09)], [x + w, y + h * (0.73 + i * 0.09)]], '#85592f', 6, 'butt');
    }
    jar(ctx, { x: x + w / 2, y: y + h * 0.95, s: (h * 0.9) / 430, weird });
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  paint(false);
  if (ai > 0.001) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w * ai, h);
    ctx.clip();
    paint(true);
    ctx.restore();
    if (ai < 0.999) scanEdge(ctx, x + w * ai, y, h);
  }
  ctx.restore();
}

/** Soft glowing edge of a left-to-right "AI is changing this" wipe. */
export function scanEdge(ctx, x, y, h) {
  const g = ctx.createLinearGradient(x - 70, 0, x, 0);
  g.addColorStop(0, 'rgba(147,198,196,0)');
  g.addColorStop(1, 'rgba(147,198,196,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 70, y, 70, h);
  line(ctx, [[x, y - 4], [x, y + h + 4]], '#c9ecea', 7, 'butt');
}

// ---------------------------------------------------------------- small UI pieces
export function sparkle(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fillStyle = color;
  ctx.fill();
}

/** `on` 0..1 slides the knob. */
export function toggle(ctx, x, y, on) {
  const track = on > 0.5 ? C.teal : C.greyLight;
  rr(ctx, x - 52, y - 29, 104, 58, 29, track);
  shadowed(ctx, () => circle(ctx, x - 23 + 46 * on, y, 23, C.paper), { blur: 8, dy: 3, color: 'rgba(0,0,0,0.3)' });
}

/** Fingertip tap: a dot and an expanding ring. p: 0..1 */
export function tap(ctx, x, y, p) {
  if (p <= 0 || p >= 1) return;
  circle(ctx, x, y, 18 + 58 * E.out(p), null, `rgba(31,35,48,${0.55 * (1 - p)})`, 8);
  circle(ctx, x, y, 22 * (1 - p * 0.5), `rgba(31,35,48,${0.35 * (1 - p)})`);
}

export function check(ctx, x, y, r, s = 1) {
  at(ctx, x, y, s, () => {
    circle(ctx, 0, 0, r, C.green);
    line(ctx, [[-r * 0.45, r * 0.02], [-r * 0.1, r * 0.36], [r * 0.48, -r * 0.3]], C.paper, r * 0.2);
  });
}

/** Rounded label centred on (x, y) with an optional leading AI sparkle. */
export function chip(ctx, str, x, y, { size = 46, fill = 'rgba(244,240,233,0.12)', color = C.paper, icon = null, border = 'rgba(244,240,233,0.28)' } = {}) {
  ctx.save();
  ctx.font = `${size}px AnekB`;
  const iconW = icon ? size * 0.95 : 0;
  const width = ctx.measureText(str).width + iconW + size * 1.3;
  const height = size * 1.65;
  rr(ctx, x - width / 2, y - height / 2, width, height, height / 2, fill, border, border ? 3 : 0);
  ctx.restore();
  if (icon) sparkle(ctx, x - width / 2 + size * 0.65 + iconW * 0.32, y, size * 0.4, icon);
  text(ctx, str, x + iconW / 2, y + size * 0.05, { size, font: 'AnekB', color });
}

/** Dashed warning ring; `phase` animates the dashes. */
export function ring(ctx, x, y, r, phase = 0, color = C.red, lw = 11) {
  ctx.save();
  ctx.setLineDash([30, 19]);
  ctx.lineDashOffset = -phase;
  circle(ctx, x, y, r, null, color, lw);
  ctx.restore();
}

/** Red label with an arrow pointing to (tx, ty). */
export function callout(ctx, str, x, y, tx, ty, s = 1) {
  if (s <= 0) return;
  const dx = tx - x;
  const dy = ty - y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const tip = [tx - ux * 4, ty - uy * 4];
  const head = (a) => [tip[0] - (ux * Math.cos(a) - uy * Math.sin(a)) * 30, tip[1] - (ux * Math.sin(a) + uy * Math.cos(a)) * 30];
  line(ctx, [[x + ux * 70, y + uy * 30], tip], C.red, 11);
  line(ctx, [head(0.55), tip, head(-0.55)], C.red, 11);
  at(ctx, x, y, s, () => {
    ctx.font = '50px AnekX';
    const w = ctx.measureText(str).width + 52;
    rr(ctx, -w / 2, -40, w, 80, 20, C.red);
    text(ctx, str, 0, 4, { size: 50, font: 'AnekX', color: C.paper });
  });
}
