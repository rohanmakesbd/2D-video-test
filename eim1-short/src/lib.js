// Shared drawing helpers: fonts, palette, easing, shapes and Bengali-safe text.
const path = require('path');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');

const ROOT = path.resolve(__dirname, '..');
GlobalFonts.registerFromPath(path.join(ROOT, 'assets/fonts/HindSiliguri-Bold.ttf'), 'HSBold');
GlobalFonts.registerFromPath(path.join(ROOT, 'assets/fonts/HindSiliguri-SemiBold.ttf'), 'HSSemi');

const W = 1080;
const H = 1920;
const FPS = 30;

const C = {
  bg0: '#070C17', bg1: '#0F1A2E',
  card: '#15213A', card2: '#1D2B47', line: '#2D3F62',
  text: '#F3F6FB', muted: '#8E9FBC',
  cyan: '#3EE6D0', amber: '#FFC247',
  body0: '#F1F5FC', body1: '#BFCBE2', pin: '#7C8FB3', ink: '#0B1222',
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, p) => a + (b - a) * p;
const prog = (t, start, dur) => clamp((t - start) / dur);
const outCubic = (p) => 1 - Math.pow(1 - p, 3);
const inCubic = (p) => p * p * p;
const inOutCubic = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const outBack = (p, s = 1.8) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2));

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function box(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
  rr(ctx, x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function shadow(ctx, blur, offY = 0, color = 'rgba(0,0,0,0.45)') {
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = offY;
  ctx.shadowColor = color;
}

function noShadow(ctx) {
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.shadowColor = 'rgba(0,0,0,0)';
}

function circle(ctx, x, y, r, fill, stroke, lw = 2) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function line(ctx, pts, color, lw, cap = 'round') {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = cap;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

const font = (size, family = 'HSBold') => `${size}px ${family}`;

function text(ctx, str, x, y, { size = 48, color = C.text, family = 'HSBold', align = 'center' } = {}) {
  ctx.font = font(size, family);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function textWidth(ctx, str, size, family = 'HSBold') {
  ctx.font = font(size, family);
  return ctx.measureText(str).width;
}

// One centred line made of differently coloured segments: [[text, colour], ...]
function segments(ctx, segs, cx, y, size, family = 'HSBold') {
  ctx.font = font(size, family);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const widths = segs.map(([s]) => ctx.measureText(s).width);
  let x = cx - widths.reduce((a, b) => a + b, 0) / 2;
  segs.forEach(([s, color], i) => {
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
    x += widths[i];
  });
}

// Scale/alpha around a point, then draw.
function at(ctx, cx, cy, scale, alpha, fn, rot = 0) {
  if (alpha <= 0 || scale <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  if (rot) ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);
  fn();
  ctx.restore();
}

// Pop-in helper: returns {s, a} for an element that appears at time t0.
function pop(t, t0, dur = 0.32) {
  const p = prog(t, t0, dur);
  return { s: p <= 0 ? 0 : 0.55 + 0.45 * outBack(p), a: clamp(p * 2.2) };
}

// Deterministic pseudo-random in [0,1)
function rnd(i, salt = 0) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

module.exports = {
  ROOT, W, H, FPS, C, createCanvas,
  clamp, lerp, prog, outCubic, inCubic, inOutCubic, outBack,
  hexA, rr, box, shadow, noShadow, circle, line, font, text, textWidth, segments, at, pop, rnd,
};
