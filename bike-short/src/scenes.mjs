// The six scenes (one per script line), the transitions between them and the
// overlays. Everything important stays inside the area that the Shorts
// interface leaves free: x 48–888 for small items, y 288–1248.
import {
  W, H, FPS, E, clamp, lerp, span, pop, shake, bump, rr, circle, line, poly, text, at,
  shadowed, seeded, createCanvas,
} from './kit.mjs';
import {
  C, PICTURE, adCard, bike, scenery, shopPhoto, scanEdge, sparkle, toggle, tap, check, chip,
  ring, callout,
} from './art.mjs';
import { lines, cue, captions, offAt, DURATION, DRAFT } from './timeline.mjs';

// ---------------------------------------------------------------- shared
export function drawBackground(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, C.bgTop);
  g.addColorStop(1, C.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(540, 800, 0, 540, 800, 900);
  glow.addColorStop(0, 'rgba(118,138,184,0.16)');
  glow.addColorStop(1, 'rgba(118,138,184,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  // faint dot grid, drifting slowly so the frame is never completely still
  const off = ((t / DURATION) * 4 * 72) % 72;
  ctx.fillStyle = 'rgba(244,240,233,0.045)';
  for (let y = -72; y < H + 72; y += 72) {
    for (let x = 36; x < W; x += 72) ctx.fillRect(x, y + off, 5, 5);
  }
}

/** Zoom by `z` about (fx, fy), placing that point at (tx, ty). */
function camera(ctx, z, fx, fy, tx = fx, ty = fy) {
  ctx.translate(tx, ty);
  ctx.scale(z, z);
  ctx.translate(-fx, -fy);
}

const speaking = (words, t) => words.reduce((found, w, i) => (t >= w.start - 0.03 && t < w.end + 0.12 ? i : found), -1);
const show = (s) => s.replace(/এআই/g, 'AI').replace(/\.\.\.$/, '…');

/** A large title whose words are all visible; the spoken one is marked. */
function headline(ctx, t, rows) {
  for (const { words, y, size, color } of rows) {
    ctx.save();
    let s = size;
    ctx.font = `${s}px AnekX`;
    const total = () => words.reduce((n, w) => n + ctx.measureText(show(w.text)).width, 0) + s * 0.26 * (words.length - 1);
    if (total() > 900) {
      s = (s * 900) / total();
      ctx.font = `${s}px AnekX`;
    }
    const widths = words.map((w) => ctx.measureText(show(w.text)).width);
    let x = 540 - total() / 2;
    ctx.restore();
    const now = speaking(words, t);
    words.forEach((word, i) => {
      const cx = x + widths[i] / 2;
      if (i === now) {
        const grow = E.out(span(t, word.start - 0.03, word.start + 0.09));
        rr(ctx, x - 12, y + s * 0.34, (widths[i] + 24) * grow, s * 0.13, s * 0.065, color === C.gold ? C.paper : C.gold);
      }
      at(ctx, cx, y - (i === now ? 5 : 0), 1, () => {
        text(ctx, show(word.text), 0, 0, { size: s, font: 'AnekX', color, drop: 'rgba(0,0,0,0.4)' });
      });
      x += widths[i] + s * 0.26;
    });
  }
}

function tag(ctx, str, x, y) {
  ctx.save();
  ctx.font = '30px AnekB';
  const w = ctx.measureText(str).width + 36;
  rr(ctx, x, y - 24, w, 48, 24, 'rgba(31,35,48,0.72)');
  ctx.restore();
  text(ctx, str, x + w / 2, y + 2, { size: 30, font: 'AnekB', color: C.paper });
}

function badge(ctx, n, x, y, s, fill) {
  at(ctx, x, y, s, () => {
    shadowed(ctx, () => circle(ctx, 0, 0, 34, fill), { blur: 10, dy: 4 });
    circle(ctx, 0, 0, 34, null, C.paper, 5);
    text(ctx, n, 0, 3, { size: 44, font: 'AnekX', color: C.paper });
  });
}

// ---------------------------------------------------------------- 1: hook
const AD_BIKE = { x: 540, y: PICTURE.y + PICTURE.h - 40, s: 0.84 };

function scene1(ctx, t) {
  const L = lines[0];
  headline(ctx, t, [
    { words: L.words.slice(0, 3), y: 372, size: 74, color: C.paper },
    { words: L.words.slice(3), y: 482, size: 122, color: C.gold },
  ]);
  const punch = E.io(span(t, cue.handle - 0.12, cue.handle + 0.2));
  ctx.save();
  camera(ctx, (1 + 0.035 * span(t, 0, cue.claim)) * (1 + 0.17 * punch), lerp(540, 552, punch), lerp(896, 775, punch), 540, lerp(896, 868, punch));
  adCard(ctx, () => {
    scenery(ctx, PICTURE.x, PICTURE.y, PICTURE.w, PICTURE.h);
    const wiggle = Math.sin(t * 24) * 0.09 * (bump(t, cue.two, 0.5) + bump(t, cue.set, 0.4));
    bike(ctx, { ...AD_BIKE, extra: 1, wiggle });
    tag(ctx, 'আঁকা উদাহরণ', PICTURE.x + 22, PICTURE.y + PICTURE.h - 36);
  });
  const beat = 1 + 0.09 * bump(t, cue.two, 0.3) + 0.09 * bump(t, cue.handle, 0.3);
  [[356, 800, 0], [548, 752, 2.1], [392, 850, 4.2]].forEach(([x, y, phase]) => {
    sparkle(ctx, x, y, 17 + 7 * Math.sin(t * 7 + phase), C.teal);
  });
  const sponsored = span(t, L.words[2].start - 0.05, L.words[2].start + 0.15) * (1 - span(t, cue.two + 0.1, cue.two + 0.35));
  if (sponsored > 0) {
    ctx.save();
    ctx.globalAlpha *= sponsored;
    const grow = 1 - E.out(span(t, L.words[2].start - 0.05, L.words[2].start + 0.3));
    rr(ctx, 200 - 20 * grow, 606 - 14 * grow, 196 + 40 * grow, 44 + 28 * grow, 22, null, C.red, 6);
    ctx.restore();
  }
  ring(ctx, 455, 728, 88 * beat, t * 60);
  callout(ctx, 'বাড়তি!', 222, 690, 368, 716, beat);
  badge(ctx, '১', 752, 702, pop(t, cue.two - 0.02), C.teal);
  badge(ctx, '২', 540, 652, pop(t, cue.set - 0.02), C.red);
  ctx.restore();
}

// ---------------------------------------------------------------- 2: what the store says
function storefront(ctx, x, y, s) {
  at(ctx, x, y, s, () => {
    shadowed(ctx, () => circle(ctx, 0, 0, 46, C.paper), { blur: 12, dy: 5 });
    rr(ctx, -24, -4, 48, 30, 3, C.ink);
    rr(ctx, -8, 6, 16, 20, 2, C.paper);
    for (let i = 0; i < 4; i++) {
      rr(ctx, -30 + i * 15, -24, 15, 16, [0, 0, 7, 7], i % 2 ? C.paper2 : C.terracotta);
    }
    line(ctx, [[-28, -26], [28, -26]], C.ink, 5);
  });
}

const PHOTO = { x: 90, y: 394, w: 900, h: 606 };

function scene2(ctx, t) {
  chip(ctx, 'REI, আমেরিকা · জুন ২০২৬', 540, 330, { size: 48 });
  const wipe = E.io(span(t, cue.changed, cue.changed + 0.7));
  const { x, y, w, h } = PHOTO;
  shadowed(ctx, () => rr(ctx, x, y, w, h, 34, C.paper), { blur: 50, dy: 22 });
  const inner = { x: x + 14, y: y + 14, w: w - 28, h: h - 28 };
  const zoom = 1 + 0.06 * E.out(span(t, cue.claim, cue.boost));
  const picture = (extra) => {
    ctx.save();
    camera(ctx, zoom, 500, 700);
    scenery(ctx, inner.x, inner.y, inner.w, inner.h);
    bike(ctx, { x: 540, y: inner.y + inner.h - 34, s: 0.94, extra });
    ctx.restore();
  };
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(inner.x, inner.y, inner.w, inner.h, 22);
  ctx.clip();
  picture(0);
  if (wipe > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(inner.x, inner.y, inner.w * wipe, inner.h);
    ctx.clip();
    picture(1);
    ctx.restore();
    if (wipe < 1) scanEdge(ctx, inner.x + inner.w * wipe, inner.y, inner.h);
  }
  ctx.restore();
  const after = wipe > 0.45;
  const born = after ? pop(t, cue.changed + 0.33) : pop(t, cue.photo - 0.04);
  at(ctx, inner.x + inner.w - 150, inner.y + 52, born, () => {
    ctx.font = '42px AnekB';
    const label = after ? 'AI-বদলানো' : 'আসল ছবি';
    const width = ctx.measureText(label).width + 64;
    rr(ctx, -width / 2, -36, width, 72, 36, after ? C.red : C.green);
    text(ctx, label, 0, 3, { size: 42, font: 'AnekB', color: C.paper });
  });
  tag(ctx, 'আঁকা উদাহরণ', inner.x + 22, inner.y + inner.h - 36);
  storefront(ctx, inner.x + 72, inner.y + 68, pop(t, lines[1].words[2].start - 0.04, 0.26));
  at(ctx, inner.x + 176, inner.y + 50, pop(t, lines[1].words[3].start - 0.02, 0.26), () => {
    shadowed(ctx, () => rr(ctx, -50, -34, 100, 64, 24, C.paper), { blur: 12, dy: 5 });
    poly(ctx, [[-34, 24], [-52, 44], [-10, 28]], C.paper);
    [-22, 0, 22].forEach((dx, i) => circle(ctx, dx, -2 - 5 * bump(t, lines[1].words[3].start + 0.1 + i * 0.09, 0.28), 7, C.ink));
  });
  const found = pop(t, cue.changed + 0.7);
  if (found > 0) {
    // follows the slow zoom of the picture
    const zx = (v) => 500 + (v - 500) * zoom;
    const zy = (v) => 700 + (v - 700) * zoom;
    ring(ctx, zx(444), zy(522), 100 * found, t * 60);
  }
  at(ctx, 540, 1062, pop(t, cue.meta - 0.02, 0.26), () => {
    chip(ctx, 'দোকানের দাবি: মেটার AI টুল', 0, 0, { size: 44, fill: C.teal, border: null, icon: C.paper });
  });
}

// ---------------------------------------------------------------- 3 & 5: the boost panel
const SHEET = { x: 90, y: 398, w: 900, h: 704 };
const ROWS = ['Advantage+ creative', 'Text generation', 'Background generation'];
const rowY = (i) => SHEET.y + 512 + i * 70;
const TOGGLE_X = SHEET.x + SHEET.w - 96;
const OLD_TEXT = 'ঘরে বানানো আমের আচার, টক-ঝাল-মিষ্টি!';
const NEW_TEXT = 'আজকের সেরা অফার! এখনই কিনুন';

/** Post text that slides from the owner's words to the rewritten ones. */
function postText(ctx, x, y, p, size = 40, max = 820) {
  if (p < 0.5) {
    ctx.save();
    ctx.globalAlpha *= 1 - p * 2;
    text(ctx, OLD_TEXT, x, y - 24 * p, { size, font: 'AnekB', color: C.ink, align: 'left', max });
    ctx.restore();
  }
  if (p > 0.5) {
    ctx.save();
    ctx.globalAlpha *= p * 2 - 1;
    text(ctx, NEW_TEXT, x, y + 24 * (1 - p), { size, font: 'AnekB', color: C.redDeep, align: 'left', max });
    ctx.restore();
  }
}

function sheet(ctx, { ai, words, on, glow }) {
  const { x, y, w, h } = SHEET;
  shadowed(ctx, () => rr(ctx, x, y, w, h, 34, C.paper), { blur: 50, dy: 22 });
  text(ctx, 'পোস্ট বুস্ট', x + 34, y + 52, { size: 46, font: 'AnekX', color: C.ink, align: 'left' });
  tag(ctx, 'আঁকা উদাহরণ', x + w - 250, y + 50);
  line(ctx, [[x + 24, y + 94], [x + w - 24, y + 94]], C.paper2, 4);
  postText(ctx, x + 34, y + 134, words, 40, w - 68);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 30, y + 170, w - 60, 292, 20);
  ctx.clip();
  shopPhoto(ctx, x + 30, y + 170, w - 60, 292, ai);
  ctx.restore();
  ROWS.forEach((label, i) => {
    const cy = rowY(i);
    if (glow[i] > 0.01) {
      ctx.save();
      ctx.globalAlpha *= glow[i];
      rr(ctx, x + 20, cy - 32, w - 40, 64, 18, 'rgba(95,156,157,0.18)', C.teal, 4);
      ctx.restore();
    }
    text(ctx, label, x + 44, cy + 2, { size: 38, font: 'AnekB', color: C.ink, align: 'left' });
    toggle(ctx, TOGGLE_X, cy, on[i]);
  });
}

function scene3(ctx, t) {
  chip(ctx, 'পোস্ট বুস্ট করার সময়', 540, 328, { size: 48 });
  const ai = E.io(span(t, cue.img, cue.img + 0.45));
  const words = E.io(span(t, cue.img + 0.28, cue.img + 0.55));
  const glow = [E.out(span(t, cue.adv - 0.05, cue.adv + 0.2)), 0, 0];
  if (t > cue.ai) glow[1] = E.out(span(t, cue.ai, cue.ai + 0.2)) * 0.8;
  if (t > cue.ai + 0.1) glow[2] = E.out(span(t, cue.ai + 0.1, cue.ai + 0.3)) * 0.8;
  ctx.save();
  camera(ctx, 1 + 0.025 * span(t, cue.boost, cue.blame), 540, 750);
  sheet(ctx, { ai, words, on: [1, 1, 1], glow });
  tap(ctx, TOGGLE_X, rowY(0), span(t, cue.on - 0.04, cue.on + 0.45));
  if (bump(t, cue.on, 0.3) > 0) circle(ctx, TOGGLE_X, rowY(0), 40 + 24 * bump(t, cue.on, 0.3), null, 'rgba(95,156,157,0.6)', 7);
  // sparks travel from the switch to the post
  const rand = seeded(9);
  for (let i = 0; i < 14; i++) {
    const delay = rand() * 0.22;
    const p = span(t, cue.ai + delay, cue.ai + delay + 0.5);
    if (p <= 0 || p >= 1) continue;
    const k = E.io(p);
    const tx = SHEET.x + 80 + rand() * 740;
    const ty = SHEET.y + 130 + rand() * 300;
    const px = lerp(TOGGLE_X, tx, k) + Math.sin(k * Math.PI) * (rand() - 0.5) * 220;
    const py = lerp(rowY(0), ty, k) - Math.sin(k * Math.PI) * 60;
    sparkle(ctx, px, py, 26 * Math.sin(p * Math.PI) + 4, i % 2 ? C.gold : C.teal);
  }
  const changed = pop(t, cue.change - 0.02);
  if (changed > 0) {
    ring(ctx, 540, SHEET.y + 170 + 80, 58 * changed, t * 60, C.red, 9);
    callout(ctx, 'বদলে গেল!', 800, SHEET.y + 262, 606, SHEET.y + 250, changed);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 4: who is responsible
function scene4(ctx, t) {
  const [dx, dy] = shake(t, cue.yours + 0.02, 16, 0.32);
  ctx.save();
  camera(ctx, 1 + 0.05 * E.out(span(t, cue.blame, cue.fix)), 540, 720);
  ctx.translate(dx, dy);
  const card = { x: 150, y: 372, w: 780, h: 560 };
  ctx.save();
  ctx.translate(540, 652);
  ctx.rotate(-0.025);
  ctx.translate(-540, -652);
  shadowed(ctx, () => rr(ctx, card.x, card.y, card.w, card.h, 34, C.paper), { blur: 55, dy: 24 });
  circle(ctx, card.x + 62, card.y + 62, 32, C.ochre);
  text(ctx, 'দোকান', card.x + 62, card.y + 65, { size: 21, font: 'AnekB', color: C.ink });
  text(ctx, 'আপনার দোকান', card.x + 112, card.y + 46, { size: 38, font: 'AnekB', color: C.ink, align: 'left' });
  text(ctx, 'Sponsored', card.x + 112, card.y + 86, { size: 27, font: 'AnekS', color: C.grey, align: 'left' });
  postText(ctx, card.x + 34, card.y + 142, 1, 40, card.w - 68);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(card.x + 24, card.y + 180, card.w - 48, card.h - 204, 20);
  ctx.clip();
  shopPhoto(ctx, card.x + 24, card.y + 180, card.w - 48, card.h - 204, 1);
  ctx.restore();
  ctx.restore();
  // the stamp lands on "আপনার"
  if (t >= cue.yours - 0.13) {
    const p = span(t, cue.yours - 0.13, cue.yours + 0.02);
    const s = lerp(2.1, 1, E.in(p));
    at(ctx, 540, 744, s, () => {
      ctx.save();
      ctx.globalAlpha *= clamp(p * 2);
      shadowed(ctx, () => rr(ctx, -300, -105, 600, 210, 30, 'rgba(244,240,233,0.96)'), { blur: 30, dy: 12 });
      rr(ctx, -284, -89, 568, 178, 22, null, C.redDeep, 14);
      text(ctx, 'দায় আপনার', 0, 8, { size: 118, font: 'AnekX', color: C.redDeep, max: 520 });
      ctx.restore();
    }, -0.12);
  }
  const src = E.out(span(t, cue.duty, cue.duty + 0.25));
  if (src > 0) {
    ctx.save();
    ctx.globalAlpha *= src;
    chip(ctx, 'সূত্র: Meta Self-Serve Ad Terms', 540, 1022 + 24 * (1 - src), { size: 36 });
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 5: what to do
function scene5(ctx, t) {
  const second = t >= cue.preview - 0.04;
  at(ctx, 540, 328, 1 + 0.08 * bump(t, cue.preview - 0.04, 0.3), () => {
    chip(ctx, second ? '২. প্রিভিউ দেখুন' : '১. বন্ধ করুন', 0, 0, { size: 52, fill: C.green, border: null });
  });
  const back = E.io(span(t, cue.off + 0.05, cue.off + 0.5));
  const on = offAt.map((when) => 1 - E.io(span(t, when, when + 0.12)));
  const mark = E.out(span(t, cue.unwanted - 0.05, cue.unwanted + 0.2)) * (1 - span(t, cue.off + 0.6, cue.off + 0.9));
  ctx.save();
  camera(ctx, 1 + 0.02 * span(t, cue.fix, cue.ask), 540, 750);
  sheet(ctx, { ai: 1 - back, words: 1 - back, on, glow: [mark, mark, mark] });
  offAt.forEach((when, i) => tap(ctx, TOGGLE_X, rowY(i), span(t, when - 0.03, when + 0.4)));
  const open = E.back(span(t, cue.preview - 0.04, cue.preview + 0.22));
  if (t >= cue.preview - 0.04) {
    ctx.save();
    ctx.globalAlpha *= 0.55 * clamp(open);
    rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 34, C.ink);
    ctx.restore();
    at(ctx, 540, 752, lerp(0.7, 1, open), () => {
      shadowed(ctx, () => rr(ctx, -390, -290, 780, 580, 30, C.paper), { blur: 45, dy: 18 });
      text(ctx, 'প্রিভিউ', -352, -238, { size: 48, font: 'AnekX', color: C.ink, align: 'left' });
      postText(ctx, -352, -168, 0, 38, 700);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-366, -128, 732, 394, 20);
      ctx.clip();
      shopPhoto(ctx, -366, -128, 732, 394, 0);
      ctx.restore();
    });
    check(ctx, 872, 500, 62, pop(t, cue.ok - 0.02, 0.28));
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 6: the question
function bubble(ctx, x, y, s) {
  at(ctx, x, y, s, () => {
    rr(ctx, -34, -30, 68, 52, 18, C.ink);
    poly(ctx, [[-16, 18], [-22, 36], [2, 20]], C.ink);
    for (const dx of [-16, 0, 16]) circle(ctx, dx, -4, 5, C.paper);
  });
}

function scene6(ctx, t) {
  const L = lines[5];
  headline(ctx, t, [
    { words: L.words.slice(0, 3), y: 372, size: 74, color: C.paper },
    { words: L.words.slice(3), y: 482, size: 96, color: C.gold },
  ]);
  const born = [cue.these, cue.options, cue.ever];
  ROWS.forEach((label, i) => {
    const p = E.back(span(t, born[i] - 0.06, born[i] + 0.2));
    const cy = 660 + i * 148;
    const settle = E.out(span(t, born[i] - 0.06, born[i] + 0.14));
    ctx.save();
    ctx.globalAlpha *= 0.35 + 0.65 * settle;
    at(ctx, 540, cy, lerp(0.94, 1, p), () => {
      shadowed(ctx, () => rr(ctx, -430, -62, 860, 124, 30, C.paper), { blur: 34, dy: 14 });
      toggle(ctx, -350, 0, 1);
      text(ctx, label, -268, 3, { size: 44, font: 'AnekB', color: C.ink, align: 'left' });
      const q = 1 + 0.18 * bump(t, born[i], 0.3) + 0.12 * bump(t, cue.noticed + i * 0.09, 0.3);
      at(ctx, 366, 0, q, () => {
        circle(ctx, 0, 0, 36, C.gold);
        text(ctx, '?', 0, 4, { size: 50, font: 'AnekX', color: C.ink });
      });
    });
    ctx.restore();
  });
  const say = pop(t, cue.noticed + 0.08, 0.28);
  at(ctx, 540, 1150 + Math.sin(t * 8) * 6 * clamp(say), say, () => {
    shadowed(ctx, () => rr(ctx, -240, -52, 480, 104, 52, C.gold), { blur: 30, dy: 10 });
    bubble(ctx, -166, -2, 1);
    text(ctx, 'কমেন্টে বলুন', 30, 4, { size: 54, font: 'AnekX', color: C.ink });
  });
}

// ---------------------------------------------------------------- transitions
const SCENES = [scene1, scene2, scene3, scene4, scene5, scene6];
const CUTS = [
  { at: cue.claim, kind: 'zoom' },
  { at: cue.boost, kind: 'up' },
  { at: cue.blame, kind: 'zoom' },
  { at: cue.fix, kind: 'left' },
  { at: cue.ask, kind: 'up' },
];
const BEFORE = 0.15;
const AFTER = 0.21;
const LOOP_END = DURATION - 2 / 60;

const layerA = createCanvas(W, H);
const layerB = createCanvas(W, H);
const shutter = createCanvas(W, H);

function layer(canvas, draw) {
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, W, H);
  c.save();
  draw(c);
  c.restore();
  return canvas;
}

function put(ctx, img, { alpha = 1, z = 1, x = 0, y = 0 } = {}) {
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(540 + x, 800 + y);
  ctx.scale(z, z);
  ctx.drawImage(img, -540, -800);
  ctx.restore();
}

function compose(ctx, kind, p, a, b) {
  const k = E.io(p);
  if (kind === 'zoom') {
    put(ctx, a, { alpha: 1 - span(p, 0.08, 0.52), z: 1 + 0.4 * E.in(span(p, 0, 0.55)) });
    put(ctx, b, { alpha: span(p, 0.46, 0.8), z: 0.86 + 0.14 * E.out(span(p, 0.46, 1)) });
  } else if (kind === 'up') {
    put(ctx, a, { y: -k * H * 0.36, alpha: 1 - span(p, 0.1, 0.65) });
    put(ctx, b, { y: (1 - k) * H * 0.36, alpha: span(p, 0.3, 0.75) });
  } else {
    put(ctx, a, { x: -k * W });
    put(ctx, b, { x: (1 - k) * W });
  }
}

/** Average the move over a 180° shutter, so fast transitions stay smooth. */
function transition(ctx, t, kind, p, step, from, to) {
  const a = layer(layerA, from);
  const b = layer(layerB, to);
  const s = shutter.getContext('2d');
  const n = 20;
  for (let i = 0; i < n; i++) {
    drawBackground(s, t);
    compose(s, kind, clamp(p + (i / (n - 1) - 0.5) * 0.5 * step), a, b);
    ctx.globalAlpha = 1 / (i + 1);
    ctx.drawImage(shutter, 0, 0);
  }
  ctx.globalAlpha = 1;
}

export function drawScenes(ctx, t) {
  if (t >= cue.loop) {
    const p = span(t, cue.loop, LOOP_END);
    if (p >= 1) return scene1(ctx, 0);
    return transition(ctx, t, 'zoom', p, 1 / (FPS * (LOOP_END - cue.loop)), (c) => scene6(c, t), (c) => scene1(c, 0));
  }
  for (let i = 0; i < CUTS.length; i++) {
    const { at: when, kind } = CUTS[i];
    if (t >= when - BEFORE && t < when + AFTER) {
      const step = 1 / (FPS * (BEFORE + AFTER));
      return transition(ctx, t, kind, span(t, when - BEFORE, when + AFTER), step, (c) => SCENES[i](c, t), (c) => SCENES[i + 1](c, t));
    }
  }
  const index = CUTS.filter((c) => t >= c.at).length;
  return SCENES[index](ctx, t);
}

/** How many instants to average for this frame (motion blur inside a scene). */
export function samples(t) {
  if (t >= cue.loop || CUTS.some((c) => t >= c.at - BEFORE && t < c.at + AFTER)) return 1;
  if (t > cue.handle - 0.12 && t < cue.handle + 0.2) return 3;
  if (t > cue.yours - 0.13 && t < cue.yours + 0.05) return 5;
  return 1;
}

// ---------------------------------------------------------------- overlays
function drawCaption(ctx, t) {
  const caption = captions.find((c) => t >= c.from && t < c.to);
  if (!caption || t >= cue.loop) return;
  let size = 94;
  ctx.save();
  ctx.font = `${size}px AnekX`;
  const gap = () => size * 0.27;
  const total = () => caption.words.reduce((n, w) => n + ctx.measureText(w.text).width, 0) + gap() * (caption.words.length - 1);
  if (total() > 800) {
    size = (size * 800) / total();
    ctx.font = `${size}px AnekX`;
  }
  const widths = caption.words.map((w) => ctx.measureText(w.text).width);
  const width = total();
  ctx.restore();
  const current = caption.words.reduce((found, w, i) => (t >= w.start - 0.03 ? i : found), 0);
  const s = lerp(0.86, 1, E.back(span(t, caption.from, caption.from + 0.14)));
  at(ctx, 540, 1182, s, () => {
    let x = -width / 2;
    caption.words.forEach((word, i) => {
      const on = i === current;
      at(ctx, x + widths[i] / 2, on ? -5 : 0, on ? 1.05 : 1, () => {
        text(ctx, word.text, 0, 0, {
          size, color: on ? C.gold : C.paper, stroke: '#0e1119', lw: size * 0.17, drop: 'rgba(0,0,0,0.45)',
        });
      });
      x += widths[i] + gap();
    });
  });
}

export function drawOverlay(ctx, t) {
  drawCaption(ctx, t);
  if (DRAFT) chip(ctx, 'খসড়া · ভয়েস এখনো বসেনি', 540, 190, { size: 32, fill: 'rgba(197,84,74,0.85)', border: null });
  if (process.env.SAFE) {
    ctx.save();
    ctx.setLineDash([20, 12]);
    rr(ctx, 48, 288, 840, 960, 0, null, 'rgba(0,255,0,0.7)', 3);
    ctx.restore();
  }
}
