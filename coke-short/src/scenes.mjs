// The six scenes, their transitions and the captions. Everything is a pure
// function of time, so any frame can be drawn on its own.
import {
  W, H, E, clamp, lerp, span, pop, shake, seeded, bn, rr, circle, ellipse, line, poly, text, at, pill,
  background, gradient, vignette, flash,
} from './kit.mjs';
import {
  truck, snowflake, makeThumbs, THUMB_W, THUMB_H, laughFace, person, turkey, candle, football, filmCamera,
  clapper, robot, jar, phone, hand, building, podium,
} from './art.mjs';
import { cue, captions, wheelChanges, DURATION } from './timeline.mjs';

const thumbs = makeThumbs();

function camera(ctx, zoom, fx, fy, sx = 0, sy = 0, cx = W / 2, cy = H / 2) {
  ctx.translate(cx + sx, cy + sy);
  ctx.scale(zoom, zoom);
  ctx.translate(-fx, -fy);
}

function yearChip(ctx, year, t, born) {
  at(ctx, W / 2, 215, pop(t, born), () => pill(ctx, year, 0, 0, { size: 66, font: 'AnekX', fill: '#ff3d81' }));
}

function bubble(ctx, x, y, str, s, rot = 0) {
  at(ctx, x, y, s, () => {
    ctx.font = '58px AnekB';
    const w = ctx.measureText(str).width + 70;
    rr(ctx, -w / 2, -52, w, 104, 46, '#fff');
    poly(ctx, [[-30, 48], [10, 48], [-44, 88]], '#fff');
    text(ctx, str, 0, 4, { size: 58, font: 'AnekB', color: '#14162b' });
  }, rot);
}

function snowfall(ctx, t, count = 90, seed = 3, alpha = 0.8) {
  const rand = seeded(seed);
  for (let i = 0; i < count; i++) {
    const x = (rand() * W + Math.sin(t * 2 + i) * 22 - t * 40 * rand() + W * 4) % W;
    const y = (rand() * H + t * (120 + rand() * 220)) % H;
    circle(ctx, x, y, 2 + rand() * 5, `rgba(255,255,255,${alpha * (0.4 + rand() * 0.6)})`);
  }
}

// ------------------------------------------------------------------ 1. the clip flood
const CELLS = (() => {
  const rand = seeded(42);
  const cells = [];
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 5; c++) {
      cells.push({ x: 540 + (c - 2) * (THUMB_W + 18), y: 40 + r * (THUMB_H + 18), k: (r * 3 + c * 7) % thumbs.length, o: rand() });
    }
  }
  cells.sort((a, b) => a.o - b.o);
  return cells;
})();

function clipWall(ctx, t) {
  const collapse = E.in(span(t, cue.coke - 0.2, cue.coke + 0.02));
  const loop = 15 * (THUMB_H + 18);
  CELLS.forEach((cell, i) => {
    const early = 44;
    const born = i < early ? -1 : 0.04 + ((i - early) / (CELLS.length - early)) ** 0.8 * 1.3;
    if (t < born) return;
    const p = E.out(span(t, born, born + 0.2));
    let y = ((cell.y - t * 46 + loop * 2) % loop) - 40;
    let x = cell.x;
    x = lerp(x, 540, collapse);
    y = lerp(y, 860, collapse);
    at(ctx, x, y, lerp(2.3, 1, p) * (1 - 0.9 * collapse), () => {
      ctx.drawImage(thumbs[cell.k], -THUMB_W / 2, -THUMB_H / 2);
    }, collapse * (cell.o - 0.5) * 3, p * (1 - collapse * 0.5));
  });
}

function scene1(ctx, t) {
  background(ctx, ['#0a0c24', '#22124c', '#0a0c24']);
  const [sx, sy] = shake(t, cue.troll, 34, 0.4);
  ctx.save();
  if (t < cue.coke) {
    const zoom = lerp(1.16, 1, E.out(span(t, 0, 0.8))) + span(t, 0.8, cue.coke) * 0.05;
    camera(ctx, zoom, W / 2, 860, 0, 0, W / 2, 860);
    clipWall(ctx, t);
    ctx.fillStyle = 'rgba(8,9,28,0.35)';
    ctx.fillRect(-200, -200, W + 400, H + 400);
  }
  ctx.restore();

  // counter card
  const gone = E.in(span(t, cue.coke - 0.2, cue.coke - 0.02));
  if (gone < 1) {
    const count = lerp(46000, 70000, E.out(span(t, 0, 0.6)));
    const beat = t > cue.ai ? 1 + 0.05 * Math.max(0, 1 - (t - cue.ai) / 0.2) : 1;
    at(ctx, 540, 850, (1 - gone) * beat * (1 + 0.04 * Math.max(0, 1 - Math.abs(t - 0.6) / 0.12)), () => {
      rr(ctx, -470, -250, 940, 500, 60, 'rgba(9,10,32,0.9)', '#4cc9f0', 8);
      text(ctx, bn(count), 0, -70, { size: 270, font: 'AnekC', color: '#ffd60a', max: 860, stroke: '#000', lw: 14 });
      text(ctx, 'AI ভিডিও ক্লিপ', 0, 130, { size: 110, color: '#fff', max: 860 });
    });
  }

  // the ad on a screen, then the trolling
  const tv = pop(t, cue.coke - 0.02, 0.24);
  if (tv > 0) {
    ctx.save();
    camera(ctx, 1 + span(t, cue.coke, cue.truck) * 0.05, 540, 860, sx, sy, 540, 860);
    at(ctx, 540, 860, tv, () => {
      rr(ctx, -492, -312, 984, 624, 46, '#05060f', '#3a3f6b', 8);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-466, -286, 932, 572, 30);
      ctx.clip();
      ctx.fillStyle = gradient(ctx, ['#0b2a5b', '#4361a8'], 0, -286, 0, 286);
      ctx.fillRect(-466, -286, 932, 572);
      circle(ctx, 300, -170, 70, '#fff5c2');
      ellipse(ctx, -200, 300, 620, 190, '#dbe7fa');
      ellipse(ctx, 330, 320, 520, 170, '#eef4ff');
      truck(ctx, { x: lerp(-200, 10, E.out(span(t, cue.coke, cue.coke + 0.7))) + (t - cue.coke) * 30, y: 200, s: 0.66, axles: [{ x: -360 }, { x: -225 }, { x: 250 }, { x: 380 }], spin: t * 9, bounce: Math.sin(t * 22) * 3, t });
      const rand = seeded(5);
      for (let i = 0; i < 46; i++) circle(ctx, ((rand() * 932 + t * 60) % 932) - 466, ((rand() * 572 + t * (90 + rand() * 90)) % 572) - 286, 2 + rand() * 4, '#fff');
      ctx.restore();
    });
    ctx.restore();
    at(ctx, 540, 362, pop(t, cue.coke), () => text(ctx, 'কোকা-কোলার', 0, 0, { size: 140, stroke: '#000', lw: 16, max: 960 }));
    at(ctx, 540, 488, pop(t, cue.coke + 0.12), () => text(ctx, 'AI বিজ্ঞাপন', 0, 0, { size: 112, color: '#4cc9f0', stroke: '#000', lw: 14 }));
    at(ctx, 205, 1215, pop(t, cue.coke + 0.3), () => pill(ctx, 'আঁকা উদাহরণ', 0, 0, { size: 36, font: 'AnekS', fill: '#0009' }));
  }

  if (t >= cue.troll) {
    const faces = [[120, 590, 70, -0.3], [955, 640, 78, 0.25], [105, 1120, 62, 0.2], [965, 1120, 70, -0.2], [560, 1215, 56, 0.1]];
    faces.forEach(([x, y, r, rot], i) => {
      at(ctx, x, y - (t - cue.troll) * 60, pop(t, cue.troll + 0.05 + i * 0.07), () => laughFace(ctx, 0, 0, r, rot + Math.sin(t * 18 + i) * 0.12));
    });
    bubble(ctx, 850, 1235 - (t - cue.troll) * 40, 'চাকা কই?!', pop(t, cue.troll + 0.16), 0.06);
    const slam = lerp(2.8, 1, E.in(span(t, cue.troll - 0.01, cue.troll + 0.11)));
    at(ctx, 540 + sx, 850 + sy, slam, () => {
      rr(ctx, -330, -165, 660, 330, 50, '#fff', '#e5172f', 26);
      text(ctx, 'ট্রল!', 0, 6, { size: 250, color: '#e5172f' });
    }, -0.17, span(t, cue.troll - 0.01, cue.troll + 0.05));
  }
  yearChip(ctx, '২০২৫', t, -0.3);
  flash(ctx, t, cue.coke, 0.16);
  flash(ctx, t, cue.troll + 0.1, 0.12, '255,60,90', 0.45);
}

// ------------------------------------------------------------------ 2. the wheels
const CONFIGS = [
  [{ x: -360 }, { x: -225 }, { x: 250 }, { x: 380 }],
  [{ x: -385 }, { x: -250 }, { x: -115 }, { x: 250 }, { x: 380 }],
  [{ x: -290, r: 100 }, { x: 310 }],
  [{ x: -410, r: 46 }, { x: -310, r: 46 }, { x: -210, r: 46 }, { x: -110, r: 46 }, { x: -10, r: 46 }, { x: 370 }],
  [{ x: -340 }, { x: 250 }, { x: 390 }],
  [{ x: -400, r: 40 }, { x: -265, r: 86 }, { x: -100, r: 52 }, { x: 320, r: 86 }],
  [{ x: -390 }, { x: -255 }, { x: -120 }, { x: 15 }, { x: 150 }, { x: 370 }],
  [{ x: -200 }, { x: -65 }, { x: 70 }, { x: 370 }],
  [{ x: -380 }, { x: -240, r: 94 }, { x: 310, r: 46 }, { x: 410, r: 46 }],
  [{ x: -420, r: 46 }, { x: -325, r: 46 }, { x: -230, r: 46 }, { x: 320, r: 104 }],
  [{ x: -350, r: 92 }, { x: -150, r: 92 }, { x: 350, r: 52 }],
];

function miniAxles(ctx, config, x, y, color) {
  rr(ctx, x - 178, y - 40, 356, 34, 10, color);
  for (const a of config) {
    const r = (a.r ?? 66) * 0.36;
    circle(ctx, x + a.x * 0.4, y, r, '#15161f', '#fff', 4);
  }
}

function roadWorld(ctx, t) {
  ctx.fillStyle = gradient(ctx, ['#06122f', '#1b2a63', '#46539a'], 0, 0, 0, 1100);
  ctx.fillRect(-900, -600, 2900, 1760);
  const rand = seeded(9);
  for (let i = 0; i < 80; i++) circle(ctx, rand() * 1400 - 160, rand() * 760 - 100, 1.5 + rand() * 2.5, `rgba(255,255,255,${0.4 + 0.5 * Math.abs(Math.sin(t * 3 + i))})`);
  circle(ctx, 890, 520, 66, '#fff3c4');
  for (const [speed, color, base, amp] of [[60, '#2f3f7d', 930, 90], [160, '#5a6db3', 1010, 66]]) {
    const off = (t * speed) % 420;
    for (let i = -3; i < 7; i++) ellipse(ctx, i * 420 - off, base + 80, 300, 80 + amp * (0.5 + 0.5 * ((i + Math.floor((t * speed) / 420)) % 2)), color);
  }
  ctx.fillStyle = '#e4edfc';
  ctx.fillRect(-900, 1060, 2900, 1500);
  ctx.fillStyle = '#3b4266';
  ctx.fillRect(-900, 1096, 2900, 74);
  const dash = (t * 900) % 160;
  for (let i = -6; i < 16; i++) rr(ctx, i * 160 - dash, 1128, 84, 12, 6, '#ffd60a');
  const post = (t * 520) % 620;
  for (let i = -1; i < 4; i++) {
    const x = i * 620 - post + 200;
    line(ctx, [[x, 1070], [x, 700]], '#1b2250', 16);
    circle(ctx, x, 690, 26, '#ffe27a');
    circle(ctx, x, 690, 74, 'rgba(255,226,122,0.18)');
  }
}

function glitch(ctx, seed, amount, top, height) {
  const rand = seeded(seed);
  for (let i = 0; i < 9; i++) {
    const y = top + rand() * height;
    const h = 14 + rand() * 70;
    const dx = (rand() - 0.5) * 2 * amount;
    ctx.drawImage(ctx.canvas, 0, y, W, h, dx, y, W, h);
  }
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(0,240,255,0.28)' : 'rgba(255,0,120,0.28)';
    ctx.fillRect(rand() * W * 0.6, top + rand() * height, 180 + rand() * 520, 6 + rand() * 22);
  }
}

function scene2(ctx, t) {
  const changes = wheelChanges.filter((c) => t >= c).length;
  const last = changes ? wheelChanges[changes - 1] : -1;
  const punch = E.out(span(t, cue.wheels - 0.02, cue.wheels + 0.2));
  const finale = E.out(span(t, cue.times - 0.02, cue.times + 0.18));
  const [sx, sy] = shake(t, last, changes === 10 ? 30 : 13, changes === 10 ? 0.35 : 0.1);
  const truckX = 560 + (1 - E.out(span(t, cue.truck, cue.truck + 0.6))) * 260;

  ctx.save();
  const zoom = lerp(lerp(1.0, 1.06, span(t, cue.truck, cue.wheels)), 1.5, punch) - finale * 0.35;
  camera(ctx, zoom, lerp(540, lerp(340, 470, finale), punch), lerp(900, 1000, punch), sx, sy, 540, lerp(900, 920, punch));
  roadWorld(ctx, t);
  truck(ctx, { x: truckX, y: 1110, axles: CONFIGS[changes], spin: t * 11, bounce: Math.sin(t * 24) * 4, t });
  if (t >= cue.wheels && changes < 10) {
    const pulse = 1 + Math.sin(t * 20) * 0.05;
    ctx.beginPath();
    ctx.ellipse(truckX - 215, 1044, 255 * pulse, 112 * pulse, 0, -0.3, lerp(-0.3, Math.PI * 1.9, E.out(span(t, cue.wheels, cue.wheels + 0.3))));
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();
  snowfall(ctx, t, 80, 3);
  if (changes && t - last < 0.085) glitch(ctx, 300 + changes + Math.floor(t * 60), 90, 620, 520);

  // the 60-second clock
  const clock = E.io(span(t, cue.truck + 0.1, cue.times));
  if (t < cue.wheels) {
    const s = pop(t, cue.truck + 0.06) * (1 - E.in(span(t, cue.wheels - 0.16, cue.wheels)));
    at(ctx, 540, 520, s, () => {
      circle(ctx, 0, 0, 175, '#fff', '#111326', 16);
      rr(ctx, -30, -222, 60, 40, 12, '#111326');
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 150, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * span(t, cue.truck + 0.06, cue.wheels - 0.1));
      ctx.closePath();
      ctx.fillStyle = '#ffd60a';
      ctx.fill();
      text(ctx, '৬০', 0, -16, { size: 170, font: 'AnekC', color: '#111326' });
      text(ctx, 'সেকেন্ড', 0, 92, { size: 52, font: 'AnekB', color: '#111326' });
    });
  }
  yearChip(ctx, '২০২৫', t, cue.truck - 0.3);
  if (t < cue.times) {
    rr(ctx, 190, 292, 700, 20, 10, 'rgba(255,255,255,0.25)');
    rr(ctx, 190, 292, Math.max(20, 700 * clock), 20, 10, '#ffd60a');
    const secs = Math.round(clock * 60);
    text(ctx, `${bn(Math.floor(secs / 60))}:${bn(secs % 60).padStart(2, '০')}`, 940, 304, { size: 44, font: 'AnekB', align: 'left' });
  }

  // before → after card
  if (changes >= 1 && changes <= 9) {
    at(ctx, 540, 470, pop(t, wheelChanges[0]), () => {
      rr(ctx, -470, -105, 940, 210, 40, 'rgba(8,10,34,0.88)', '#fff', 5);
      text(ctx, 'আগে', -250, -58, { size: 46, font: 'AnekB', color: '#aab3d9' });
      text(ctx, 'পরে', 250, -58, { size: 46, font: 'AnekB', color: '#ffd60a' });
      miniAxles(ctx, CONFIGS[changes - 1], -250, 44, '#8b93bd');
      miniAxles(ctx, CONFIGS[changes], 250, 44, '#e0303d');
      text(ctx, '→', 0, 14, { size: 90, font: 'AnekB' });
    });
  }
  // counter
  if (changes >= 1 && t < cue.times) {
    at(ctx, 540, 1268, 1 + 0.3 * Math.max(0, 1 - (t - last) / 0.09), () => {
      text(ctx, `চাকা বদল: ${bn(changes)}`, 0, 0, { size: 112, color: '#ffd60a', stroke: '#000', lw: 18 });
    });
  }
  if (t >= cue.times) {
    const s = lerp(2.4, 1, E.in(span(t, cue.times, cue.times + 0.09)));
    at(ctx, 540 + sx, 520 + sy, s, () => {
      const rays = 16;
      for (let i = 0; i < rays; i++) {
        const a = (i * Math.PI * 2) / rays + t;
        line(ctx, [[Math.cos(a) * 330, Math.sin(a) * 190], [Math.cos(a) * 440, Math.sin(a) * 260]], '#ffd60a', 18);
      }
      text(ctx, '১০ বার!', 0, 0, { size: 260, color: '#ffd60a', stroke: '#000', lw: 34 });
    }, -0.05);
  }
  if (t >= cue.wheels) at(ctx, 540, 1150, pop(t, cue.wheels + 0.1), () => pill(ctx, 'আঁকা উদাহরণ · গুনেছেন দর্শকেরা', 0, 0, { size: 40, font: 'AnekS', fill: '#000b' }));
  flash(ctx, t, cue.times, 0.16);
}

// ------------------------------------------------------------------ 3. real people
function calendar(ctx, year, color) {
  rr(ctx, -330, -250, 660, 500, 46, '#fff');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-330, -250, 660, 500, 46);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(-330, -250, 660, 130);
  ctx.restore();
  for (const x of [-170, 170]) rr(ctx, x - 18, -292, 36, 100, 18, '#3a2314');
  text(ctx, year, 0, 70, { size: 270, font: 'AnekC', color: '#3a2314' });
}

function chip(ctx) {
  for (let i = -2; i <= 2; i++) {
    for (const [a, b, c, d] of [[i * 46, -150, i * 46, -120], [i * 46, 120, i * 46, 150], [-150, i * 46, -120, i * 46], [120, i * 46, 150, i * 46]]) {
      line(ctx, [[a, b], [c, d]], '#3a2314', 16);
    }
  }
  rr(ctx, -125, -125, 250, 250, 36, '#20264d');
  rr(ctx, -92, -92, 184, 184, 22, '#2f3770');
  text(ctx, 'AI', 0, 6, { size: 130, color: '#4cc9f0' });
}

function dinner(ctx, t) {
  const z = 1.0 + span(t, cue.humans, cue.bye) * 0.1;
  ctx.save();
  camera(ctx, z, 540, 960, 0, 0, 540, 960);
  background(ctx, ['#4a1f24', '#a4503a', '#c9784a']);
  // window with snow
  rr(ctx, 60, 520, 300, 360, 24, '#173057', '#f5deb3', 20);
  line(ctx, [[210, 520], [210, 880]], '#f5deb3', 12);
  line(ctx, [[60, 700], [360, 700]], '#f5deb3', 12);
  const rand = seeded(21);
  for (let i = 0; i < 26; i++) circle(ctx, 70 + rand() * 280, 530 + ((rand() * 340 + t * 70) % 340), 4, '#fff');
  // tree
  for (let i = 0; i < 3; i++) poly(ctx, [[900, 470 + i * 110], [760 - i * 26, 650 + i * 130], [1040 + i * 26, 650 + i * 130]], '#1f6b45');
  snowflake(ctx, 900, 462, 34, '#ffd60a');
  for (let i = 0; i < 9; i++) circle(ctx, 820 + rand() * 170, 600 + rand() * 320, 13, Math.sin(t * 8 + i) > 0 ? '#ffd60a' : '#ff5d73');
  // string lights
  ctx.beginPath();
  ctx.moveTo(-40, 360);
  ctx.quadraticCurveTo(270, 470, 540, 372);
  ctx.quadraticCurveTo(810, 470, 1120, 356);
  ctx.strokeStyle = '#2b1710';
  ctx.lineWidth = 7;
  ctx.stroke();
  for (let i = 0; i < 17; i++) {
    const u = (i % 8.5) / 8.5;
    const x = i * 68 + 8;
    const y = 372 + Math.sin(Math.PI * ((x % 540) / 540)) * 56 + u * 0;
    const color = ['#ffd60a', '#4cc9f0', '#7cff6b', '#ff7ab6'][i % 4];
    circle(ctx, x, y + 14, 13, color);
    circle(ctx, x, y + 14, 30, `${color}33`);
  }
  const people = [
    { x: 170, skin: '#f0c4a0', hair: '#c8893b', style: 'long', shirt: '#2a9d8f', mouth: 'smile' },
    { x: 415, skin: '#8d5a3b', hair: '#1d120c', style: 'short', shirt: '#e9c46a', mouth: 'open' },
    { x: 665, skin: '#c98e69', hair: '#2b1b12', style: 'bun', shirt: '#d62839', mouth: 'smile' },
    { x: 910, skin: '#e3ab82', hair: '#57453a', style: 'short', shirt: '#457b9d', mouth: 'open' },
  ];
  people.forEach((p, i) => {
    const bob = Math.sin(t * 7 + i * 1.9) * 7;
    person(ctx, { ...p, y: 910 + bob, s: 1.08, tilt: Math.sin(t * 4.5 + i * 2.4) * 0.07, blink: (t * 1.3 + i * 0.37) % 1.6 < 0.09 });
  });
  // table
  rr(ctx, -40, 1070, 1160, 60, 20, '#fff8ee');
  poly(ctx, [[-40, 1120], [1120, 1120], [1120, 1330], [-40, 1330]], '#f3e3cf');
  for (let i = 0; i < 8; i++) line(ctx, [[20 + i * 150, 1140], [8 + i * 154, 1330]], 'rgba(120,70,40,0.14)', 26);
  ctx.fillStyle = '#b5202e';
  ctx.fillRect(-40, 1150, 1160, 34);
  ctx.fillStyle = '#5a2c1c';
  ctx.fillRect(-200, 1330, W + 400, 800);
  turkey(ctx, 540, 1052, 1.05);
  candle(ctx, 292, 1070, t, 0);
  candle(ctx, 800, 1070, t, 1);
  for (const x of [130, 395, 690, 950]) {
    ellipse(ctx, x, 1104, 72, 18, '#dfe3ea');
    rr(ctx, x + 56, 1028, 34, 52, 8, 'rgba(255,255,255,0.55)');
    rr(ctx, x + 56, 1052, 34, 28, 8, '#d8a03a');
    line(ctx, [[x + 73, 1080], [x + 73, 1100]], '#e9ecef', 8);
  }
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    for (let k = 0; k < 12; k++) {
      const y = 950 - k * 13;
      const x = 540 + i * 60 + Math.sin(k * 0.8 - t * 7 + i) * 16;
      if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 9;
    ctx.stroke();
  }
  football(ctx, 140, 1250, 0.95);
  filmCamera(ctx, 930, 1190, 0.92, t);
  clapper(ctx, 640, 1262, 0.9, 0.55 * (1 - E.in(span(t, cue.humans, cue.humans + 0.12))));
  ctx.restore();
}

function scene3(ctx, t) {
  if (t < cue.humans - 0.04) {
    background(ctx, ['#fff4e0', '#ffd9a0', '#ffb767']);
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI * 2) / 14 + t * 0.35;
      poly(ctx, [[540, 760], [540 + Math.cos(a) * 1500, 760 + Math.sin(a) * 1500], [540 + Math.cos(a + 0.2) * 1500, 760 + Math.sin(a + 0.2) * 1500]], 'rgba(255,255,255,0.22)');
    }
    const lift = E.io(span(t, cue.noAI - 0.12, cue.noAI + 0.12));
    const flip = span(t, cue.year + 0.14, cue.year + 0.4);
    at(ctx, 540, lerp(790, 560, lift), lerp(1, 0.7, lift) * pop(t, cue.year - 0.02) * (1 + span(t, cue.year, cue.noAI) * 0.06), () => {
      if (flip < 0.5) {
        calendar(ctx, '২০২৫', '#8d93ad');
      } else {
        calendar(ctx, '২০২৬', '#d7263d');
      }
      if (flip > 0 && flip < 1) {
        const sy = Math.abs(1 - 2 * flip);
        ctx.save();
        ctx.translate(0, -120);
        ctx.scale(1, sy);
        rr(ctx, -330, 0, 660, 370, 30, flip < 0.5 ? '#f1ece2' : '#e9e1d2', '#c9bda8', 4);
        ctx.restore();
      }
    });
    if (t >= cue.noAI) {
      at(ctx, 540, 945, pop(t, cue.noAI) * 1.05, () => {
        chip(ctx);
        const a = E.out(span(t, cue.noAI + 0.16, cue.noAI + 0.28));
        const b = E.out(span(t, cue.noAI + 0.3, cue.noAI + 0.42));
        if (a > 0) line(ctx, [[-180, -180], [-180 + 360 * a, -180 + 360 * a]], '#d7263d', 52);
        if (b > 0) line(ctx, [[180, -180], [180 - 360 * b, -180 + 360 * b]], '#d7263d', 52);
      });
      at(ctx, 540, 1215, pop(t, cue.noAI + 0.1), () => pill(ctx, 'আমেরিকায় Generative AI ছাড়া', 0, 0, { size: 70, font: 'AnekX', fill: '#3a2314' }));
    }
  } else {
    dinner(ctx, t);
    at(ctx, 540, 510, pop(t, cue.people - 0.06), () => text(ctx, 'আসল অভিনেতা ✓', 0, 0, { size: 138, stroke: '#3a1408', lw: 22, max: 980 }));
    at(ctx, 540, 625, pop(t, cue.people + 0.08), () => pill(ctx, 'আঁকা উদাহরণ', 0, 0, { size: 34, font: 'AnekS', fill: '#0008' }));
    yearChip(ctx, '২০২৬ · আমেরিকা', t, cue.year);
    flash(ctx, t, cue.humans - 0.03, 0.2, '255,244,214');
  }
  if (t < cue.humans - 0.04) yearChip(ctx, '২০২৬ · আমেরিকা', t, cue.year + 0.4);
}

// ------------------------------------------------------------------ 4. goodbye AI? no
function scene4(ctx, t) {
  const no = t >= cue.no;
  const [sx, sy] = shake(t, cue.no, 46, 0.45);
  ctx.save();
  const tension = span(t, cue.company, cue.no);
  camera(ctx, no ? 1 : 1 + E.in(tension) * 0.2, 540, 900, sx, sy, 540, 900);
  background(ctx, no ? ['#2b0a3d', '#7b1e5c', '#2b0a3d'] : ['#141838', '#252c5c', '#0c0e24']);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-300, 1200, W + 600, 900);
  if (t < cue.company - 0.04) {
    const x = lerp(400, 700, span(t, cue.bye, cue.company));
    robot(ctx, { x, y: 1205, s: 1.08, step: t * 15, wave: 1, mood: 'sad', suitcase: true, t });
    for (let i = 0; i < 4; i++) line(ctx, [[x - 300 - i * 30, 860 + i * 80], [x - 210 - i * 30, 860 + i * 80]], 'rgba(255,255,255,0.35)', 12);
  } else if (!no) {
    ctx.translate(0, 80);
    building(ctx, 540, 1205, 1.08);
    ctx.fillStyle = `rgba(5,6,20,${0.25 + tension * 0.35})`;
    ctx.fillRect(-300, -300, W + 600, H + 600);
    poly(ctx, [[470, -100], [610, -100], [900, 1260], [180, 1260]], 'rgba(255,240,190,0.16)');
    podium(ctx, 540, 1085, 1.15 * pop(t, cue.company - 0.04), t);
    at(ctx, 540, 395, pop(t, cue.company + 0.1), () => {
      rr(ctx, -200, -95, 400, 190, 90, '#fff');
      poly(ctx, [[-30, 90], [50, 90], [0, 150]], '#fff');
      for (let i = 0; i < 3; i++) {
        const up = Math.max(0, Math.sin(t * 9 - i * 0.9)) * 26;
        circle(ctx, -90 + i * 90, -up, 28, '#252c5c');
      }
    });
    const peek = E.out(span(t, cue.company + 0.45, cue.company + 0.8));
    robot(ctx, { x: lerp(1330, 1040, peek), y: 1300, s: 0.82, mood: 'sad', t });
  } else {
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI * 2) / 18 - t * 0.8;
      poly(ctx, [[540, 640], [540 + Math.cos(a) * 1700, 640 + Math.sin(a) * 1700], [540 + Math.cos(a + 0.14) * 1700, 640 + Math.sin(a + 0.14) * 1700]], 'rgba(255,214,10,0.12)');
    }
    const walk = E.out(span(t, cue.no + 0.04, cue.no + 0.45));
    robot(ctx, { x: lerp(1300, 560, walk), y: 1250, s: 0.92, step: walk < 1 ? t * 18 : 0, wave: walk >= 1 ? 1 : 0, mood: 'happy', suitcase: walk < 1, t });
  }
  ctx.restore();
  if (t < cue.company - 0.04) {
    at(ctx, 540, 430, pop(t, cue.bye + 0.05), () => text(ctx, 'AI-কে বিদায়?', 0, 0, { size: 160, stroke: '#000', lw: 20, max: 980 }));
    at(ctx, 190, 760, pop(t, cue.bye + 0.3), () => text(ctx, '?', 0, 0, { size: 300, color: '#ffd60a', stroke: '#000', lw: 24 }), Math.sin(t * 8) * 0.2);
  }
  if (no) {
    const s = lerp(3, 1, E.in(span(t, cue.no, cue.no + 0.09)));
    at(ctx, 540 + sx, 545 + sy, s, () => text(ctx, 'না!', 0, 0, { size: 500, color: '#ffd60a', stroke: '#000', lw: 52, drop: '#000' }), -0.04);
    at(ctx, 540, 1345, pop(t, cue.no + 0.03), () => pill(ctx, 'ব্রিটেনে এবারও AI ট্রাক!', 0, 0, { size: 78, font: 'AnekX', fill: '#000d' }));
    flash(ctx, t, cue.no, 0.2);
  }
  yearChip(ctx, '২০২৬', t, cue.bye - 0.3);
}

// ------------------------------------------------------------------ 5. your shop
function shopFront(ctx, t) {
  const p = E.io(span(t, cue.shop, cue.product));
  ctx.save();
  camera(ctx, 1.0 + p * 0.16, 540, lerp(900, 940, p), 0, 0, 540, 920);
  background(ctx, ['#7fd3ff', '#d9f3ff', '#d9f3ff']);
  for (const [x, y, s] of [[160, 250, 1], [860, 330, 0.8]]) {
    const dx = x + (t - cue.shop) * 40;
    circle(ctx, dx, y, 50 * s, '#fff');
    circle(ctx, dx + 55 * s, y - 20 * s, 66 * s, '#fff');
    circle(ctx, dx + 118 * s, y, 46 * s, '#fff');
  }
  rr(ctx, 90, 540, 900, 760, 20, '#ffe8c2', '#8a5a33', 14);
  for (const y of [760, 900]) {
    rr(ctx, 130, y + 62, 820, 20, 8, '#8a5a33');
    for (let i = 0; i < 7; i++) {
      if (y === 900 && i > 1 && i < 5) continue;
      rr(ctx, 160 + i * 112, y - 22, 70, 84, 16, ['#e76f51', '#2a9d8f', '#e9c46a', '#9b5de5'][(i + y) % 4]);
      rr(ctx, 168 + i * 112, y - 38, 54, 20, 6, '#6d4c41');
    }
  }
  person(ctx, { x: 540, y: 905 + Math.sin(t * 7) * 6, s: 1.3, skin: '#b97a56', hair: '#1d120c', style: 'short', shirt: '#1d6fb8', mouth: 'open', blink: t % 1.4 < 0.09 });
  line(ctx, [[660, 1000], [760, 940], [780 + Math.sin(t * 14) * 30, 830]], '#1d6fb8', 56);
  circle(ctx, 780 + Math.sin(t * 14) * 30, 812, 36, '#b97a56');
  rr(ctx, 70, 1100, 940, 220, 18, '#c97b42', '#8a5a33', 10);
  for (let i = 1; i < 6; i++) line(ctx, [[70 + i * 157, 1120], [70 + i * 157, 1300]], '#a9622e', 8);
  jar(ctx, { x: 240, y: 1105, s: 0.55 });
  jar(ctx, { x: 850, y: 1105, s: 0.55 });
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 107;
    ctx.fillStyle = i % 2 ? '#fff' : '#e63946';
    ctx.fillRect(x, 500, 108, 130);
    ctx.beginPath();
    ctx.arc(x + 54, 630, 54, 0, Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = '#d9f3ff';
  ctx.fillRect(1023, 500, 57, 200);
  ctx.restore();
}

function tableShot(ctx, t) {
  background(ctx, ['#f6d9b0', '#f3c99a', '#e9b47f']);
  poly(ctx, [[0, 200], [620, 0], [1080, 700], [1080, 1000]], 'rgba(255,255,255,0.22)');
  rr(ctx, -40, 1110, 1160, 900, 0, '#9b6238');
  for (let i = 0; i < 6; i++) line(ctx, [[-40, 1170 + i * 120], [1120, 1150 + i * 126]], '#87522d', 10);
}

function viewfinder(ctx, t, x, y, w, h) {
  ctx.fillStyle = gradient(ctx, ['#f6d9b0', '#e9b47f'], 0, y, 0, y + h);
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#9b6238';
  ctx.fillRect(x, y + h * 0.7, w, h * 0.3);
  const wobble = t < cue.snap ? Math.sin(t * 9) * 10 * (1 - span(t, cue.product, cue.snap - 0.2)) : 0;
  jar(ctx, { x: x + w / 2 + wobble, y: y + h * 0.74, s: 1.32 });
  const locked = t > cue.product + 0.45;
  const size = lerp(262, 228, E.out(span(t, cue.product + 0.1, cue.product + 0.45)));
  const cx = x + w / 2;
  const cy = y + h * 0.46;
  const color = locked ? '#38ef7d' : '#ffd60a';
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    line(ctx, [[cx + dx * size, cy + dy * (size - 70)], [cx + dx * size, cy + dy * size], [cx + dx * (size - 70), cy + dy * size]], color, 12);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x, y + h - 140, w, 140);
  const press = t > cue.snap - 0.08 && t < cue.snap + 0.08 ? 0.82 : 1;
  circle(ctx, cx, y + h - 70, 52, null, '#fff', 8);
  circle(ctx, cx, y + h - 70, 40 * press, '#fff');
}

function photoCard(ctx, w, h, inside) {
  rr(ctx, -w / 2 - 22, -h / 2 - 22, w + 44, h + 44, 34, '#fff');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 20);
  ctx.clip();
  ctx.fillStyle = gradient(ctx, ['#f6d9b0', '#e9b47f'], 0, -h / 2, 0, h / 2);
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#9b6238';
  ctx.fillRect(-w / 2, h * 0.24, w, h);
  inside();
  ctx.restore();
}

const CAPTION_TEXT = ['ঘরে বানানো আমের আচার,', 'টক-ঝাল-মিষ্টি!'];

function postShot(ctx, t) {
  background(ctx, ['#0f766e', '#14b8a6', '#0f766e']);
  const enter = E.out(span(t, cue.caption - 0.08, cue.caption + 0.14));
  ctx.save();
  camera(ctx, 1 + span(t, cue.caption, cue.quiz) * 0.035, 540, 780, 0, (1 - enter) * 500, 540, 780);
  rr(ctx, 90, 270, 900, 990, 48, '#fff');
  circle(ctx, 170, 350, 48, '#ffb703');
  text(ctx, 'দোকান', 170, 353, { size: 30, color: '#3a2314', font: 'AnekB' });
  text(ctx, 'আপনার দোকান', 240, 352, { size: 56, color: '#111326', align: 'left', font: 'AnekB' });
  at(ctx, 540, 660, 1, () => photoCard(ctx, 820, 470, () => jar(ctx, { x: 0, y: 190, s: 1.12 })));
  at(ctx, 300, 480, pop(t, cue.caption + 0.08), () => pill(ctx, '✓ আসল ছবি', 0, 0, { size: 46, fill: '#16a34a' }));
  // AI typing the caption
  const chars = [...CAPTION_TEXT.join('\n')];
  const n = Math.floor(chars.length * span(t, cue.caption + 0.02, cue.written - 0.08));
  const typed = chars.slice(0, n).join('').split('\n');
  typed.forEach((str, i) => text(ctx, str, 135, 972 + i * 80, { size: 60, font: 'AnekB', color: '#111326', align: 'left', max: 810 }));
  if (n < chars.length && Math.floor(t * 8) % 2) {
    ctx.font = '60px AnekB';
    const row = typed.length - 1;
    rr(ctx, 140 + ctx.measureText(typed[row]).width, 942 + row * 80, 7, 62, 3, '#7c3aed');
  }
  at(ctx, 800, 905, pop(t, cue.caption), () => pill(ctx, '✦ AI লিখছে', 0, 0, { size: 38, fill: '#7c3aed' }), Math.sin(t * 6) * 0.03);
  const like = pop(t, cue.written - 0.02);
  at(ctx, 170, 1170, 1 + like * 0.15, () => {
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.bezierCurveTo(-70, -12, -30, -68, 0, -26);
    ctx.bezierCurveTo(30, -68, 70, -12, 0, 30);
    ctx.fillStyle = like > 0 ? '#e63946' : '#cbd0dd';
    ctx.fill();
  });
  rr(ctx, 260, 1140, 70, 52, 20, null, '#8a90a6', 8);
  line(ctx, [[390, 1148], [455, 1166], [390, 1188]], '#8a90a6', 8);
  for (let i = 0; i < 7; i++) {
    const p = span(t, cue.written + i * 0.04, cue.written + 0.7 + i * 0.04);
    if (p > 0 && p < 1) snowflake(ctx, 180 + i * 130, 1150 - p * 420 - (i % 3) * 40, 22 * (1 - p) + 6, '#ffb703');
  }
  ctx.restore();
}

function scene5(ctx, t) {
  if (t < cue.product - 0.05) {
    shopFront(ctx, t);
    at(ctx, 540, 400, pop(t, cue.shop + 0.05), () => pill(ctx, 'আপনার দোকানে?', 0, 0, { size: 100, font: 'AnekX', fill: '#111326' }));
    at(ctx, 250, 800 + Math.sin(t * 11) * 14, pop(t, cue.shop + 0.3), () => {
      pill(ctx, 'আপনি', 0, 0, { size: 62, font: 'AnekX', color: '#111326', fill: '#ffd60a' });
      line(ctx, [[96, 26], [170, 70]], '#111326', 14);
      poly(ctx, [[196, 86], [140, 80], [170, 40]], '#111326');
    }, -0.06);
  } else if (t < cue.caption - 0.08) {
    tableShot(ctx, t);
    jar(ctx, { x: 165, y: 1150, s: 0.95 });
    const enter = E.back(span(t, cue.product - 0.05, cue.product + 0.2));
    const shot = E.out(span(t, cue.snap + 0.06, cue.snap + 0.24));
    const [sx, sy] = shake(t, cue.snap, 18, 0.2);
    ctx.save();
    ctx.translate(sx, (1 - enter) * 900 + sy);
    hand(ctx, { x: 815, y: 1010, side: 1, skin: '#b97a56', sleeve: '#1d6fb8' });
    hand(ctx, { x: 265, y: 1070, side: -1, skin: '#b97a56', sleeve: '#1d6fb8' });
    phone(ctx, 270, 360, 540, 890, (x, y, w, h) => viewfinder(ctx, t, x, y, w, h));
    line(ctx, [[868, 1128], [806, 1046]], '#b97a56', 66);
    line(ctx, [[214, 1188], [274, 1106]], '#b97a56', 66);
    ctx.restore();
    at(ctx, 540, 215, pop(t, cue.product + 0.05), () => pill(ctx, 'ধাপ ১ · ছবি', 0, 0, { size: 84, font: 'AnekX', fill: '#111326' }));
    if (shot > 0) {
      ctx.fillStyle = `rgba(10,10,20,${0.55 * shot})`;
      ctx.fillRect(0, 0, W, H);
      at(ctx, 540, 800, lerp(1.35, 1, shot), () => photoCard(ctx, 620, 720, () => jar(ctx, { x: 0, y: 260, s: 1.45 })), -0.06 * shot);
      at(ctx, 540, 1215, pop(t, cue.snap + 0.14), () => pill(ctx, '✓ আসল ছবি', 0, 0, { size: 80, font: 'AnekX', fill: '#16a34a' }));
    }
    flash(ctx, t, cue.snap, 0.22);
  } else {
    postShot(ctx, t);
    at(ctx, 540, 165, pop(t, cue.caption), () => pill(ctx, 'ধাপ ২ · ক্যাপশন', 0, 0, { size: 84, font: 'AnekX', fill: '#111326' }));
    at(ctx, 540, 1315, pop(t, cue.written - 0.3), () => {
      rr(ctx, -480, -62, 960, 124, 62, '#111326', '#ffd60a', 7);
      text(ctx, 'ছবি: আপনি  |  লেখা: AI', 0, 6, { size: 72, color: '#fff', max: 900 });
    });
  }
}

// ------------------------------------------------------------------ 6. the question
function sixFingers(ctx) {
  const skin = '#d99a72';
  ellipse(ctx, 20, 80, 86, 74, skin);
  [-100, -62, -24, 14, 52, 92].forEach((x, i) => line(ctx, [[x * 0.7, 80], [x * 1.12, -20 + Math.abs(i - 2.5) * 16]], skin, 30));
  line(ctx, [[40, 120], [130, 220]], skin, 100);
}

function quizCard(ctx, t, x, weird) {
  at(ctx, x, 800, 1, () => photoCard(ctx, 430, 620, () => {
    jar(ctx, { x: 0, y: 190, s: 1.15, weird });
    if (weird) at(ctx, 96, 150, 0.9, () => sixFingers(ctx), -0.25);
    else at(ctx, 92, 150, 0.9, () => {
      const skin = '#d99a72';
      ellipse(ctx, 20, 80, 86, 74, skin);
      [-84, -40, 4, 48].forEach((dx, i) => line(ctx, [[dx * 0.7, 80], [dx * 1.1, -16 + Math.abs(i - 1.5) * 18]], skin, 36));
      line(ctx, [[40, 120], [130, 220]], skin, 100);
    }, -0.25);
  }));
}

function scene6(ctx, t) {
  background(ctx, ['#0a0c24', '#2a1660', '#0a0c24']);
  const left = E.back(span(t, cue.quiz - 0.02, cue.quiz + 0.22));
  const right = E.back(span(t, cue.quiz + 0.06, cue.quiz + 0.3));
  const beat = 1 + span(t, cue.quiz, DURATION) * 0.04;
  ctx.save();
  camera(ctx, beat, 540, 800, 0, 0, 540, 800);
  ctx.save();
  ctx.translate((1 - left) * -700, 0);
  quizCard(ctx, t, 290, false);
  at(ctx, 290, 450, 1, () => { circle(ctx, 0, 0, 58, '#ffd60a'); text(ctx, '১', 0, 6, { size: 74, color: '#111326' }); });
  ctx.restore();
  ctx.save();
  ctx.translate((1 - right) * 700, 0);
  quizCard(ctx, t, 790, true);
  at(ctx, 790, 450, 1, () => { circle(ctx, 0, 0, 58, '#ffd60a'); text(ctx, '২', 0, 6, { size: 74, color: '#111326' }); });
  ctx.restore();
  // magnifying glass sweeping over both labels
  const sweep = E.io(span(t, cue.quiz + 0.3, cue.fooled + 0.25));
  const mx = lerp(290, 790, sweep);
  const my = 835 + Math.sin(sweep * Math.PI) * -60;
  const ms = pop(t, cue.quiz + 0.28);
  if (ms > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(mx, my, 150 * ms, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(mx, my);
    ctx.scale(1.75, 1.75);
    ctx.translate(-mx, -my);
    quizCard(ctx, t, 290, false);
    quizCard(ctx, t, 790, true);
    ctx.restore();
    circle(ctx, mx, my, 150 * ms, null, '#fff', 22);
    line(ctx, [[mx + 108 * ms, my + 108 * ms], [mx + 210 * ms, my + 210 * ms]], '#fff', 40);
  }
  ctx.restore();
  at(ctx, 540, 265, pop(t, cue.quiz + 0.1), () => text(ctx, 'AI ছবি?', 0, 0, { size: 170, color: '#4cc9f0', stroke: '#000', lw: 20 }));
  at(ctx, 540, 1245 + Math.sin(t * 12) * 8, pop(t, cue.fooled), () => pill(ctx, 'কমেন্টে বলুন ↓', 0, 0, { size: 68, font: 'AnekX', color: '#111326', fill: '#ffd60a' }));
}

// ------------------------------------------------------------------ sequencing
const scenes = [scene1, scene2, scene3, scene4, scene5, scene6];
const cuts = [cue.truck, cue.year, cue.bye, cue.shop, cue.quiz];
const transitions = [
  { kind: 'left', before: 0.11, after: 0.09 },
  { kind: 'circle', before: 0.1, after: 0.16 },
  { kind: 'up', before: 0.09, after: 0.09 },
  { kind: 'zoom', before: 0.09, after: 0.12 },
  { kind: 'left', before: 0.09, after: 0.09 },
];
const OUTRO = { from: cue.outro, to: DURATION - 2 / 60 };

function clipped(ctx, dx, dy, draw) {
  ctx.save();
  ctx.translate(dx, dy);
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  draw();
  ctx.restore();
}

function slide(ctx, kind, p, from, to) {
  const k = E.io(p);
  if (kind === 'left') {
    clipped(ctx, -k * W, 0, from);
    clipped(ctx, (1 - k) * W, 0, to);
  } else {
    clipped(ctx, 0, -k * H, from);
    clipped(ctx, 0, (1 - k) * H, to);
  }
}

function drawScenes(ctx, t) {
  if (t >= OUTRO.from) {
    const p = span(t, OUTRO.from, OUTRO.to);
    if (p >= 1) return scene1(ctx, 0);
    return slide(ctx, 'left', p, () => scene6(ctx, t), () => scene1(ctx, 0));
  }
  for (let i = 0; i < cuts.length; i++) {
    const { kind, before, after } = transitions[i];
    if (t >= cuts[i] - before && t < cuts[i] + after) {
      const p = span(t, cuts[i] - before, cuts[i] + after);
      const from = () => scenes[i](ctx, t);
      const to = () => scenes[i + 1](ctx, t);
      if (kind === 'circle') {
        from();
        ctx.save();
        ctx.beginPath();
        ctx.arc(540, 790, E.in(p) * 1500 + 1, 0, Math.PI * 2);
        ctx.clip();
        to();
        ctx.restore();
        circle(ctx, 540, 790, E.in(p) * 1500, null, '#fff', 46 * (1 - p) + 4);
      } else if (kind === 'zoom') {
        const k = E.io(p);
        ctx.save();
        camera(ctx, 0.82 + 0.18 * k, 540, 960);
        to();
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 1 - k;
        camera(ctx, 1 + k * 1.4, 540, 960);
        from();
        ctx.restore();
      } else {
        slide(ctx, kind, p, from, to);
      }
      return;
    }
  }
  const index = cuts.filter((c) => t >= c).length;
  scenes[index](ctx, t);
}

/** Motion-blur samples needed at time `t` (only during fast moves). */
export function samples(t) {
  if (t >= OUTRO.from && t < OUTRO.to) return 14;
  for (let i = 0; i < cuts.length; i++) {
    const { kind, before, after } = transitions[i];
    if (kind !== 'circle' && t >= cuts[i] - before && t < cuts[i] + after) return 14;
  }
  if ((t > cue.coke - 0.2 && t < cue.coke) || (t > cue.no && t < cue.no + 0.09)) return 3;
  return 1;
}

function drawCaption(ctx, t) {
  const caption = captions.find((c) => t >= c.from && t < c.to);
  if (!caption || t >= OUTRO.from) return;
  let size = 104;
  ctx.font = `${size}px AnekX`;
  const gap = () => size * 0.28;
  const total = () => caption.words.reduce((n, w) => n + ctx.measureText(w.text).width, 0) + gap() * (caption.words.length - 1);
  if (total() > 960) {
    size = (size * 960) / total();
    ctx.font = `${size}px AnekX`;
  }
  const widths = caption.words.map((w) => ctx.measureText(w.text).width);
  const width = widths.reduce((n, w) => n + w, 0) + gap() * (caption.words.length - 1);
  const current = caption.words.reduce((found, w, i) => (t >= w.start - 0.03 ? i : found), 0);
  const s = lerp(0.72, 1, E.back(span(t, caption.from, caption.from + 0.13)));
  at(ctx, 540, 1462, s, () => {
    let x = -width / 2;
    caption.words.forEach((word, i) => {
      const on = i === current;
      at(ctx, x + widths[i] / 2, on ? -6 : 0, on ? 1.07 : 1, () => {
        text(ctx, word.text, 0, 0, { size, color: on ? '#ffd60a' : '#fff', stroke: '#0b0b12', lw: size * 0.2, drop: 'rgba(0,0,0,0.55)' });
      });
      x += widths[i] + gap();
    });
  });
}

/** Scene layer only (used for motion blur), then the overlays on top. */
export function drawScene(ctx, t) {
  drawScenes(ctx, t);
}

export function drawOverlay(ctx, t) {
  vignette(ctx, 0.3);
  drawCaption(ctx, t);
  const done = t >= OUTRO.to ? 0 : clamp(t / OUTRO.to);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 0, W, 10);
  ctx.fillStyle = '#ffd60a';
  ctx.fillRect(0, 0, W * done, 10);
}
