// Canvas setup, fonts, easing and small drawing helpers shared by all scenes.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const W = 1080;
export const H = 1920;
export const FPS = 60;
export { createCanvas };

const FONTS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'fonts');
for (const [file, family] of [
  ['AnekBangla-ExtraBold.ttf', 'AnekX'],
  ['AnekBangla-Bold.ttf', 'AnekB'],
  ['AnekBangla-SemiBold.ttf', 'AnekS'],
  ['AnekBangla-CondensedExtraBold.ttf', 'AnekC'],
]) {
  GlobalFonts.registerFromPath(path.join(FONTS, file), family);
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, p) => a + (b - a) * p;
export const span = (t, a, b) => clamp((t - a) / (b - a));
export const E = {
  out: (p) => 1 - (1 - p) ** 3,
  in: (p) => p ** 3,
  io: (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2),
  expo: (p) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p)),
  back: (p) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2,
};
/** Scale factor for an element that pops in (with overshoot) at time `at`. */
export const pop = (t, at, d = 0.22) => (t < at ? 0 : E.back(span(t, at, at + d)));
/** Decaying camera shake offset after an impact at `at`. */
export function shake(t, at, amp = 28, d = 0.35) {
  if (t < at || t > at + d) return [0, 0];
  const k = amp * (1 - (t - at) / d) ** 2;
  return [k * Math.sin((t - at) * 95), k * Math.cos((t - at) * 71)];
}

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const BN = '০১২৩৪৫৬৭৮৯';
export const bn = (n) => Math.round(n).toLocaleString('en-IN').replace(/\d/g, (d) => BN[d]);

export function rr(ctx, x, y, w, h, r, fill, stroke, lw = 0) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

export function circle(ctx, x, y, r, fill, stroke, lw = 0) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

export function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function line(ctx, points, color, lw, cap = 'round') {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = cap;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

export function poly(ctx, points, fill) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function gradient(ctx, stops, x0 = 0, y0 = 0, x1 = 0, y1 = H) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}

export function background(ctx, stops) {
  ctx.fillStyle = gradient(ctx, stops);
  ctx.fillRect(-200, -200, W + 400, H + 400);
}

/** Text with optional outline and drop shadow; shrinks to `max` width. */
export function text(ctx, str, x, y, {
  size = 80, font = 'AnekX', color = '#fff', align = 'center', stroke = null, lw = 0, max = 0, drop = null,
} = {}) {
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `${size}px ${font}`;
  if (max) {
    const width = ctx.measureText(str).width;
    if (width > max) ctx.font = `${(size * max) / width}px ${font}`;
  }
  ctx.lineJoin = 'round';
  if (drop) {
    ctx.fillStyle = drop;
    ctx.fillText(str, x, y + size * 0.07);
    if (stroke) { ctx.strokeStyle = drop; ctx.lineWidth = lw; ctx.strokeText(str, x, y + size * 0.07); }
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

/** Draw `fn` scaled and rotated around (x, y); skips when scale is 0. */
export function at(ctx, x, y, s, fn, rot = 0, alpha = 1) {
  if (s <= 0.001 || alpha <= 0.001) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.globalAlpha *= alpha;
  fn();
  ctx.restore();
}

/** Rounded label "pill" centred on (x, y). */
export function pill(ctx, str, x, y, { size = 56, font = 'AnekB', color = '#fff', fill = '#000a', padX = 40, h = 0 } = {}) {
  ctx.save();
  ctx.font = `${size}px ${font}`;
  const width = ctx.measureText(str).width + padX * 2;
  const height = h || size * 1.55;
  rr(ctx, x - width / 2, y - height / 2, width, height, height / 2, fill);
  ctx.restore();
  text(ctx, str, x, y + size * 0.04, { size, font, color });
}

export function vignette(ctx, strength = 0.45) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.68);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

export function flash(ctx, t, when, d = 0.14, color = '255,255,255', peak = 0.9) {
  if (t < when - 0.02 || t > when + d) return;
  const a = t < when ? (t - (when - 0.02)) / 0.02 : 1 - (t - when) / d;
  ctx.fillStyle = `rgba(${color},${peak * clamp(a)})`;
  ctx.fillRect(0, 0, W, H);
}

/** Linear blend of two #rrggbb colours. */
export function mixColor(a, b, p) {
  const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(lerp(n(a, i), n(b, i), clamp(p))).toString(16).padStart(2, '0')).join('')}`;
}

/** Smooth 0→1→0 bump centred on `at`. */
export const bump = (t, at, d = 0.35) => (t < at || t > at + d ? 0 : Math.sin(((t - at) / d) * Math.PI));

/** Run `fn` with a soft drop shadow. */
export function shadowed(ctx, fn, { blur = 40, color = 'rgba(0,0,0,0.35)', dy = 16 } = {}) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = dy;
  fn();
  ctx.restore();
}
