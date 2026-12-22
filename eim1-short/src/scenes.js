// The four scenes of the Short. Every time value comes from build/timeline.json,
// so visuals stay locked to the voice.
const L = require('./lib');
const A = require('./art');

const {
  W, H, C, createCanvas, clamp, lerp, prog, outCubic, inCubic, inOutCubic, outBack,
  hexA, rr, box, shadow, noShadow, circle, line, font, text, textWidth, segments, at, pop, rnd,
} = L;

// the product feature that the lesson turns into a story, and where its tag comes to rest
const FEATURE = '৮ ঘণ্টা ব্যাকআপ';
const FEATURE_Y = 552;

// ---------------------------------------------------------------- background
function background(ctx, t, q) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, C.bg1);
  g.addColorStop(0.62, '#0A1222');
  g.addColorStop(1, C.bg0);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // soft mood light: cyan for the lab, amber for the virtual world and the lesson
  const warm = t < q.wedding ? 0 : t < q.s2 ? 1 : t < q.biye ? 0 : t < q.s3 ? prog(t, q.biye, 0.5) : 1;
  const glow = (color, alpha) => {
    if (alpha <= 0) return;
    const r = ctx.createRadialGradient(540, 860, 40, 540, 860, 820);
    r.addColorStop(0, hexA(color, alpha));
    r.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, W, H);
  };
  glow(C.cyan, 0.085 * (1 - warm));
  glow(C.amber, 0.085 * warm);
  // faint dot grid for depth
  const drift = (t * 7) % 54;
  ctx.fillStyle = 'rgba(170,190,225,0.075)';
  for (let y = -54 + drift; y < H; y += 54) for (let x = 27; x < W; x += 54) ctx.fillRect(x, y, 3, 3);
}

function fullScreen(ctx, color) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ---------------------------------------------------------------- scene 1: hook
function hookHeadline(ctx, t, q) {
  const intro = lerp(1.07, 1, outCubic(prog(t, 0, 0.28)));
  at(ctx, 540, 320, intro, 1, () => text(ctx, 'চিপের কাজ,', 540, 342, { size: 100 }));
  const beat = (t0, amount, dur) => (t < t0 ? 0 : amount * Math.sin(Math.PI * prog(t, t0, dur)));
  const punch = 1 + beat(q.ai, 0.07, 0.34) + beat(q.wedding, 0.12, 0.36);
  at(ctx, 540, 450, intro * punch, 1, () => {
    shadow(ctx, 34, 0, hexA(C.amber, 0.35));
    text(ctx, 'AI-এর বিয়ে!', 540, 486, { size: 132, color: C.amber });
    noShadow(ctx);
  });
}

function hookChip(ctx, t, q) {
  const zoom = 1 + 0.14 * inCubic(prog(t, q.wedding - 0.54, 0.54));
  at(ctx, 540, 960, zoom, 1, () => {
    const rise = outBack(prog(t, -0.12, 0.72), 1.5);
    const ry = lerp(930, 644, rise);
    const happy = t >= q.ai;
    A.robot(ctx, 540, ry, 150, t, {
      mood: happy ? 'happy' : t < 0.95 ? 'wow' : 'calm',
      armL: happy ? -0.75 : 1.0,
      armR: happy ? -0.75 : 1.15,
      acc: happy ? null : 'probe',
      bow: pop(t, 0.92).s,
      lean: Math.sin(t * 7) * (happy ? 0.05 : 0.01),
    });
    A.chip(ctx, 540, 1000, lerp(330, 350, outBack(prog(t, 0, 0.35))), t, { glow: 0.9 });
    // work sparks while the probe touches the chip
    if (t > 0.75 && t < q.ai) {
      for (let i = 0; i < 7; i++) {
        const p = ((t * 3.1 + rnd(i, 2)) % 1);
        const a = -Math.PI * (0.15 + 0.7 * rnd(i, 5));
        const d = 18 + 70 * p;
        circle(ctx, 424 + Math.cos(a) * d, 838 + Math.sin(a) * d, 6 * (1 - p), i % 2 ? C.amber : C.cyan);
      }
    }
    // the odd part: hearts and a ring start to float out of a chip job
    if (t >= q.ai) {
      const items = [[392, 640, 0], [706, 610, 0.14], [770, 760, 0.3], [316, 770, 0.42]];
      items.forEach(([x, y, d], i) => {
        const p = pop(t, q.ai + d);
        const up = (t - q.ai - d) * 55;
        at(ctx, x, y - up, p.s, p.a, () => {
          if (i === 1) A.rings(ctx, x, y - up, 118);
          else if (i === 2) A.note(ctx, x, y - up, 86, C.cyan, true, 0.1);
          else A.heart(ctx, x, y - up, 74, C.amber);
        });
      });
    }
  });
}

function virtualWorld(ctx, t, q) {
  const t0 = q.wedding;
  const p = prog(t, t0, 0.34);
  const s = lerp(1.3, 1, outCubic(p)) * (1 + 0.04 * prog(t, t0 + 0.34, 1.1));
  at(ctx, 540, 880, s, 1, () => {
    const x = 66, y = 560, w = 948, h = 630;
    shadow(ctx, 70, 24);
    box(ctx, x, y, w, h, 36, '#101A33');
    noShadow(ctx);
    ctx.save();
    rr(ctx, x, y, w, h, 36);
    ctx.clip();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#0C1530');
    g.addColorStop(0.62, '#2A2746');
    g.addColorStop(0.66, '#141B35');
    g.addColorStop(1, '#0C1327');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    for (let i = 0; i < 40; i++) {
      circle(ctx, x + rnd(i, 1) * w, y + 70 + rnd(i, 2) * 230, 1.5 + rnd(i, 3) * 2.5,
        `rgba(235,242,255,${0.25 + 0.55 * Math.abs(Math.sin(t * 3 + i))})`);
    }
    A.gridFloor(ctx, x, 975, w, h - (975 - y), C.cyan, 0.5, t);
    A.stringLights(ctx, x + 6, x + w - 6, y + 82, 36, 15, t);
    A.arch(ctx, 540, 1100, 212, 188, t, prog(t, t0, 0.55), 15);
    at(ctx, 540, 690, pop(t, t0 + 0.2).s, pop(t, t0 + 0.2).a, () => A.rings(ctx, 540, 690, 118));
    // a group wedding, as the report describes: more couples join in
    const hop = (i) => -Math.abs(Math.sin(t * 6.5 + i * 1.7)) * 14;
    [[150, 'bowtie', 3], [236, 'veil', 4], [844, 'bowtie', 5], [930, 'veil', 6]].forEach(([gx, gacc, i], k) => {
      const pp = pop(t, t0 + 0.12 + 0.06 * k);
      at(ctx, gx, 1046, pp.s, pp.a, () => A.robot(ctx, gx, 1046 + hop(k < 2 ? 1 : 2), 62, t, {
        mood: 'happy', acc: gacc, armL: -0.7, armR: -0.7, seed: i,
      }));
    });
    A.robot(ctx, 462, 942, 124, t, { mood: 'happy', acc: 'bowtie', armR: 0.3, armL: -0.55, seed: 2 });
    A.robot(ctx, 618, 942, 124, t, { mood: 'happy', acc: 'veil', armL: 0.3, armR: -0.55, seed: 9 });
    // confetti
    for (let i = 0; i < 44; i++) {
      const cy = y + 70 + ((rnd(i, 4) * h + (t - t0) * (120 + 150 * rnd(i, 5))) % (h - 90));
      const cx = x + rnd(i, 6) * w + Math.sin(t * 3 + i) * 14;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (2 + rnd(i, 7) * 3) + i);
      ctx.fillStyle = [C.amber, C.cyan, '#FFF4DA'][i % 3];
      ctx.fillRect(-7, -4, 14, 8);
      ctx.restore();
    }
    // window bar: this is a simulated world
    ctx.fillStyle = 'rgba(8,13,28,0.92)';
    ctx.fillRect(x, y, w, 64);
    [C.amber, '#8E9FBC', C.cyan].forEach((c, i) => circle(ctx, x + 40 + i * 32, y + 32, 9, c));
    text(ctx, 'ভার্চুয়াল জগৎ', x + w - 34, y + 45, { size: 36, color: C.cyan, align: 'right' });
    ctx.restore();
    box(ctx, x, y, w, h, 36, null, hexA(C.cyan, 0.75), 4);
  });
  // impact flash
  const flash = 1 - prog(t, t0, 0.16);
  if (t >= t0 && flash > 0) {
    fullScreen(ctx, `rgba(255,244,214,${0.42 * flash * flash})`);
  }
}

function scene1(ctx, t, q) {
  if (t < q.wedding) hookChip(ctx, t, q);
  else virtualWorld(ctx, t, q);
  hookHeadline(ctx, t, q);
}

// ---------------------------------------------------------------- scene 2: story
function chainTile(ctx, t, i, t0, latest) {
  const cx = 540 + (i - 1.5) * 246, y = 372, w = 210, h = 238;
  const p = pop(t, t0);
  if (p.a <= 0) return;
  const accent = i === 0 ? C.cyan : C.amber;
  at(ctx, cx, y + h / 2, p.s, p.a * (latest ? 1 : 0.86), () => {
    shadow(ctx, 30, 12);
    box(ctx, cx - w / 2, y, w, h, 34, latest ? '#213253' : C.card);
    noShadow(ctx);
    box(ctx, cx - w / 2, y, w, h, 34, null, latest ? accent : C.line, latest ? 5 : 3);
    const iy = y + 76;
    if (i === 0) A.chip(ctx, cx, iy, 74, t, { glow: 0, scan: false, pins: 4 });
    if (i === 1) A.note(ctx, cx - 6, iy, 92, C.amber, true);
    if (i === 2) {
      A.paper(ctx, cx - 40, iy - 48, 70, 94, 1);
      A.quill(ctx, cx + 30, iy + 4, 82);
    }
    if (i === 3) {
      A.arch(ctx, cx, iy + 46, 48, 40, t, 1, 6);
      A.rings(ctx, cx, iy + 10, 58);
    }
    if (i === 3) {
      text(ctx, 'ভার্চুয়াল', cx, y + 180, { size: 40 });
      text(ctx, 'বিয়ে!', cx, y + 224, { size: 46, color: C.amber });
    } else {
      text(ctx, ['চিপ', 'গান', 'কবিতা'][i], cx, y + 200, { size: 54 });
    }
  });
  if (i > 0) {
    const ax = cx - 123;
    const q = prog(t, t0 - 0.05, 0.2);
    if (q > 0) line(ctx, [[ax - 8, y + h / 2 - 16], [ax + 8, y + h / 2], [ax - 8, y + h / 2 + 16]], hexA(C.amber, q), 7);
  }
}

function scene2(ctx, t, q) {
  const start = q.s2;
  // title: large while the agents arrive, then it steps up to make room for the chain
  const m = inOutCubic(prog(t, q.chip - 0.3, 0.34));
  const ty = lerp(392, 316, m), ts = lerp(104, 58, m);
  const tp = pop(t, start + 0.1);
  at(ctx, 540, ty - 30, tp.s, tp.a, () => segments(ctx, [['OpenAI-এর ', C.text], ['পরীক্ষা', C.cyan]], 540, ty, ts));
  const sub = (1 - prog(t, q.chip - 0.26, 0.18)) * prog(t, start + 0.22, 0.2);
  if (sub > 0) {
    ctx.save();
    ctx.globalAlpha = sub;
    box(ctx, 250, 440, 580, 84, 42, C.card, C.line, 3);
    text(ctx, 'পরীক্ষামূলক AI এজেন্ট', 540, 497, { size: 46, color: C.muted });
    ctx.restore();
  }
  const times = [q.chip, q.gaan, q.kobita, q.biye];
  const slots = prog(t, q.chip + 0.15, 0.3);
  times.forEach((t0, i) => {
    if (t >= t0 || slots <= 0 || i === 0) return;
    const cx = 540 + (i - 1.5) * 246;
    ctx.save();
    ctx.globalAlpha = slots;
    ctx.setLineDash([16, 14]);
    box(ctx, cx - 105, 372, 210, 238, 34, null, '#34486F', 4);
    ctx.setLineDash([]);
    text(ctx, '?', cx, 522, { size: 96, color: '#4B6293' });
    ctx.restore();
  });
  times.forEach((t0, i) => chainTile(ctx, t, i, t0, i === 3 || t < times[i + 1]));

  // the lab
  const wed = prog(t, q.biye, 0.55);
  if (wed > 0) {
    ctx.save();
    ctx.globalAlpha = wed;
    A.gridFloor(ctx, 40, 1030, 1000, 160, C.cyan, 0.5, t);
    ctx.restore();
    A.arch(ctx, 540, 1108, 262, 190, t, outCubic(prog(t, q.biye, 0.7)), 13);
  }
  // desk
  shadow(ctx, 30, 14);
  box(ctx, 96, 1096, 888, 34, 17, '#2B3B5E');
  noShadow(ctx);
  box(ctx, 150, 1130, 24, 46, 8, '#1C2945');
  box(ctx, 906, 1130, 24, 46, 8, '#1C2945');

  // the job: chip work, which stalls once the agents turn to songs and poems
  const job = pop(t, q.job, 0.3);
  const stalled = t >= q.gaan;
  at(ctx, 540, 1136, job.s, job.a, () => {
    box(ctx, 338, 1098, 404, 76, 24, C.card2, stalled ? hexA(C.amber, 0.8) : '#3C5484', 3);
    text(ctx, 'চিপের কাজ', 366, 1140, { size: 36, align: 'left' });
    box(ctx, 366, 1154, 348, 8, 4, '#33456B');
    const done = 0.12 + 0.5 * outCubic(prog(t, q.job + 0.1, q.gaan - q.job - 0.1));
    box(ctx, 366, 1154, 348 * done, 8, 4, stalled ? C.amber : C.cyan);
    if (stalled) {
      box(ctx, 678, 1112, 10, 32, 4, C.amber);
      box(ctx, 698, 1112, 10, 32, 4, C.amber);
    } else {
      for (let i = 0; i < 3; i++) circle(ctx, 660 + i * 20, 1130, 6, hexA(C.cyan, 0.35 + 0.65 * Math.abs(Math.sin(t * 6 - i))));
    }
  });

  // communication lines
  const talk = prog(t, q.chip, 0.3);
  const links = [[[252, 936], [382, 936]], [[828, 936], [698, 936]]];
  if (talk > 0) {
    links.forEach(([a, b], i) => {
      line(ctx, [a, b], hexA(C.cyan, 0.3 * talk), 4);
      for (let k = 0; k < 2; k++) {
        let p = (t * (t > q.gaan ? 2.1 : 1.3) + i * 0.33 + k * 0.5) % 1;
        if (k === 1) p = 1 - p;
        circle(ctx, lerp(a[0], b[0], p), lerp(a[1], b[1], p), 8, k ? C.amber : C.cyan);
      }
    });
  }

  const lift = (i) => Math.sin(t * 3.4 + i * 2) * 5;
  const enter = (t0, x, y, fn) => {
    const p = pop(t, t0, 0.36);
    at(ctx, x, y + 80, p.s, p.a, fn);
  };
  // probe agent on top of the chip
  enter(start + 0.14, 540, 680, () => A.robot(ctx, 540, 692 + lift(2), 108, t, {
    seed: 5, mood: t > q.gaan ? 'happy' : 'calm', acc: t > q.gaan ? null : 'probe',
    armL: t > q.gaan ? -0.8 : 1.1, armR: t > q.gaan ? -0.8 : 1.1,
  }));
  A.chip(ctx, 540, 942, 290, t, { glow: 0.55 + 0.45 * talk, scan: t < q.gaan, core: 1 });
  // music agent
  enter(start + 0.02, 182, 930, () => A.robot(ctx, 182, 912 + lift(0), 140, t, {
    seed: 1, look: 1, acc: 'phones', mood: t > q.gaan ? 'happy' : 'calm',
    armL: t > q.gaan ? -0.7 + 0.35 * Math.sin(t * 9) : 1.1, armR: t > q.gaan ? 0.1 : 0.45,
    lean: t > q.gaan ? Math.sin(t * 7.6) * 0.09 : 0,
  }));
  // poetry agent
  enter(start + 0.08, 898, 930, () => A.robot(ctx, 892, 912 + lift(1), 140, t, {
    seed: 3, look: -1, acc: t > q.chip + 0.4 ? 'paper' : null, mood: t > q.kobita ? 'happy' : 'calm',
    armR: t > q.kobita ? -0.35 : 0.9, armL: 0.55,
  }));

  // songs
  if (t >= q.gaan) {
    for (let i = 0; i < 6; i++) {
      const age = t - q.gaan - i * 0.17;
      if (age < 0) continue;
      const p = (age % 1.25) / 1.25;
      const x = 218 + p * (110 + 60 * rnd(i, 1)) + Math.sin(age * 6) * 14;
      const y = 800 - p * 170 - (i % 2) * 24;
      ctx.save();
      ctx.globalAlpha = clamp(p * 6) * clamp((1 - p) * 3);
      A.note(ctx, x, y, 60 + 18 * rnd(i, 2), i % 2 ? C.amber : C.cyan, i % 3 === 0, -0.15 + 0.3 * rnd(i, 3));
      ctx.restore();
    }
  }
  // poems
  if (t >= q.kobita) {
    for (let i = 0; i < 4; i++) {
      const age = t - q.kobita - i * 0.2;
      if (age < 0) continue;
      const p = (age % 1.3) / 1.3;
      const x = 872 - p * (100 + 70 * rnd(i, 4));
      const y = 800 - p * 180;
      ctx.save();
      ctx.globalAlpha = clamp(p * 6) * clamp((1 - p) * 3);
      ctx.translate(x, y);
      ctx.rotate(-0.25 + 0.5 * rnd(i, 6) + Math.sin(age * 4) * 0.1);
      A.paper(ctx, -30, -40, 60, 80, clamp(p * 2.5));
      ctx.restore();
    }
  }
  // wedding accents in the lab
  if (wed > 0) {
    for (let i = 0; i < 30; i++) {
      const cy = 640 + ((rnd(i, 14) * 480 + (t - q.biye) * (130 + 120 * rnd(i, 15))) % 480);
      const cx = 90 + rnd(i, 16) * 900;
      ctx.save();
      ctx.globalAlpha = wed;
      ctx.translate(cx, cy);
      ctx.rotate(t * 3 + i);
      ctx.fillStyle = [C.amber, C.cyan, '#FFF4DA'][i % 3];
      ctx.fillRect(-7, -4, 14, 8);
      ctx.restore();
    }
  }
  // source line keeps the story honest
  ctx.save();
  ctx.globalAlpha = prog(t, start + 0.25, 0.3);
  text(ctx, 'সূত্র: OpenAI-এর রিপোর্ট, ডিসেম্বর ২০২৬', 540, 1208, { size: 32, color: C.muted });
  ctx.restore();
}

// ---------------------------------------------------------------- scene 3: lesson
function productCard(ctx, t, q) {
  const inP = pop(t, q.card - 0.06, 0.36);
  const out = inCubic(prog(t, q.powercut + 0.04, 0.3));
  if (inP.a <= 0 || out >= 1) return;
  at(ctx, 540, 860, inP.s * (1 - 0.18 * out), inP.a * (1 - out), () => {
    const x = 180, y = 556, w = 720, h = 640;
    shadow(ctx, 50, 22);
    box(ctx, x, y, w, h, 40, '#1A2439');
    noShadow(ctx);
    box(ctx, x, y, w, h, 40, null, '#3A4763', 3);
    box(ctx, x + 24, y + 24, w - 48, 278, 26, '#232F48');
    A.lamp(ctx, 514, y + 284, 238, 0, true);
    box(ctx, x + w - 188, y + 44, 144, 52, 26, '#1A2439', '#4B5A79', 2);
    text(ctx, 'উদাহরণ', x + w - 116, y + 82, { size: 32, color: '#A7B2C8' });
    text(ctx, 'রিচার্জেবল ল্যাম্প', x + 52, y + 382, { size: 62, color: '#DCE2EE', align: 'left' });
    const rows = [[FEATURE, q.feat1], ['৩টা মোড', q.feat2], ['USB চার্জ', q.feat3]];
    rows.forEach(([label, t0], i) => {
      const p = prog(t, t0, 0.22);
      // from q.feature on, featureTag() draws the first row
      if (p <= 0 || (i === 0 && t >= q.feature)) return;
      ctx.save();
      ctx.globalAlpha *= p * (1 - 0.45 * prog(t, q.feature, 0.22));
      const ry = y + 452 + i * 66;
      const dx = (1 - outCubic(p)) * -34;
      box(ctx, x + 56 + dx, ry - 29, 22, 22, 6, '#7C8AA8');
      text(ctx, label, x + 100 + dx, ry, { size: 52, color: '#AAB5CB', align: 'left' });
      ctx.restore();
    });
    const pp = prog(t, q.price, 0.22);
    if (pp > 0) {
      ctx.save();
      ctx.globalAlpha *= pp;
      text(ctx, '৳৬৫০', x + w - 52, y + 582, { size: 84, color: '#DCE2EE', align: 'right' });
      ctx.restore();
    }
  });
}

function powerCut(ctx, t, q) {
  const a = prog(t, q.powercut, 0.12) * (1 - prog(t, q.lampon - 0.04, 0.16));
  if (a <= 0) return;
  const flicker = t < q.powercut + 0.24 && Math.floor((t - q.powercut) * 24) % 2 ? 0.45 : 1;
  fullScreen(ctx, `rgba(1,3,9,${0.62 * a * flicker})`);
  const p = pop(t, q.powercut + 0.14, 0.26);
  at(ctx, 540, 850, p.s, p.a * a, () => {
    A.bulb(ctx, 540, 752, 120, false);
    line(ctx, [[470, 690], [612, 830]], '#8A97B3', 12);
    text(ctx, 'লোডশেডিং!', 540, 946, { size: 104 });
  });
}

// The one feature the story is built on. It is tagged on the card, lifts to the top of the story
// picture and stays there, so feature and story can be read in the same frame.
function featureTag(ctx, t, q) {
  if (t < q.feature) return;
  const p = outCubic(prog(t, q.feature, 0.22)); // the tag grows in
  const m = inOutCubic(prog(t, q.lift, 0.34)); // the row travels up
  const size = lerp(52, 58, m), tagSize = lerp(34, 38, m);
  const tagW = textWidth(ctx, 'ফিচার', tagSize) + 40, tagH = lerp(52, 60, m);
  const textW = textWidth(ctx, FEATURE, size);
  const w = 16 + tagW + 18 + textW + 30, h = lerp(78, 94, m);
  const x = lerp(212, 540 - w / 2, m), cy = lerp(990, FEATURE_Y, m);
  const pulse = 1 + 0.06 * Math.sin(Math.PI * prog(t, q.lift + 0.34, 0.3));
  at(ctx, x + w / 2, cy, pulse, 1, () => {
    ctx.save();
    ctx.globalAlpha *= p;
    shadow(ctx, 30, 10);
    box(ctx, x, cy - h / 2, w, h, h / 2, C.card2);
    noShadow(ctx);
    box(ctx, x, cy - h / 2, w, h, h / 2, null, C.cyan, 4);
    box(ctx, x + 16, cy - tagH / 2, tagW * p, tagH, tagH / 2, C.cyan);
    ctx.globalAlpha *= clamp((p - 0.6) / 0.4);
    text(ctx, 'ফিচার', x + 16 + tagW / 2, cy + tagSize * 0.36, { size: tagSize, color: C.ink });
    ctx.restore();
    // the bullet of the plain row fades out while its text makes room for the tag
    if (p < 1) box(ctx, 236, cy - 29 + 18, 22, 22, 6, hexA('#7C8AA8', 1 - p));
    const tx = lerp(280, x + 16 + tagW + 18, p);
    text(ctx, FEATURE, tx, cy + size * 0.35, { size, color: p > 0.5 ? C.text : '#AAB5CB', align: 'left' });
  });
}

// The "story" version of the same product. Drawn for scene 3 and, shrunk, inside the phone.
function storyRoom(ctx, t, q, { caption = true } = {}) {
  const on = prog(t, q.lampon, 0.14);
  const flick = t < q.lampon + 0.2 && Math.floor((t - q.lampon) * 26) % 2 ? 0.55 : 1;
  const light = on * flick;
  const x = 72, y = 548, w = 936, h = 660;
  shadow(ctx, 50, 22);
  box(ctx, x, y, w, h, 40, '#0B1429');
  noShadow(ctx);
  ctx.save();
  rr(ctx, x, y, w, h, 40);
  ctx.clip();
  const g = ctx.createRadialGradient(600, 810, 30, 600, 860, 620);
  g.addColorStop(0, `rgba(255,196,92,${0.5 * light})`);
  g.addColorStop(0.55, `rgba(255,170,70,${0.14 * light})`);
  g.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  A.nightWindow(ctx, 706, 598, 244, 256);
  const push = 1 + 0.035 * prog(t, q.lampon, 2.8);
  at(ctx, 480, 1040, push, 1, () => {
    // chair back
    box(ctx, 288, 868, 224, 220, 44, '#1D2B4B');
    A.student(ctx, 400, 1058, 300, t);
    ctx.save();
    ctx.translate(1380, 0);
    ctx.scale(-1, 1);
    A.lamp(ctx, 690, 1064, 300, light);
    ctx.restore();
    // desk
    box(ctx, 130, 1058, 830, 36, 14, '#8A5A36');
    box(ctx, 130, 1058, 830, 11, 6, '#A87345');
    box(ctx, 178, 1094, 30, 130, 8, '#5E3B22');
    box(ctx, 882, 1094, 30, 130, 8, '#5E3B22');
  });
  ctx.restore();
  box(ctx, x, y, w, h, 40, null, hexA(C.amber, 0.55 * on), 4);
}

function storyCaption(ctx, t, q) {
  const p = pop(t, q.story - 0.05);
  if (p.a <= 0) return;
  const saved = prog(t, q.pin, 0.2);
  at(ctx, 540, 1136, p.s, p.a, () => {
    shadow(ctx, 36, 14);
    box(ctx, 112, 1082, 856, 108, 30, '#FFF6E2');
    noShadow(ctx);
    if (saved > 0) box(ctx, 112, 1082, 856, 108, 30, null, hexA(C.amber, saved), 9);
    segments(ctx, [['লোডশেডিং হলেও ', C.ink], ['পড়া থামে না।', '#B45A06']], 540, 1156, 56);
    const tagW = textWidth(ctx, 'গল্প', 38) + 52;
    box(ctx, 142, 1052, tagW, 58, 29, C.amber);
    text(ctx, 'গল্প', 142 + tagW / 2, 1094, { size: 38, color: C.ink });
  });
  if (saved > 0) {
    const drop = outBack(prog(t, q.pin, 0.3), 2.2);
    const y = lerp(990, 1056, drop);
    ctx.save();
    ctx.globalAlpha *= saved;
    shadow(ctx, 18, 8);
    ctx.beginPath();
    ctx.moveTo(924, y - 26);
    ctx.lineTo(984, y - 26);
    ctx.lineTo(984, y + 70);
    ctx.lineTo(954, y + 46);
    ctx.lineTo(924, y + 70);
    ctx.closePath();
    ctx.fillStyle = C.amber;
    ctx.fill();
    noShadow(ctx);
    A.heart(ctx, 954, y + 10, 36, C.ink);
    ctx.restore();
  }
}

// "people remember": the customer keeps the picture of the lamp in mind
function memoryBubble(ctx, t, q) {
  const p = pop(t, q.memory);
  if (p.a <= 0) return;
  at(ctx, 190, 760, p.s, p.a, () => {
    ctx.translate(0, 26);
    // customer
    circle(ctx, 154, 858, 40, '#DCE4F4');
    ctx.beginPath();
    ctx.arc(154, 972, 66, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#DCE4F4';
    ctx.fill();
    // thought
    circle(ctx, 186, 800, 9, '#FFF6E2');
    circle(ctx, 204, 772, 14, '#FFF6E2');
    shadow(ctx, 30, 10);
    circle(ctx, 232, 680, 88, '#FFF6E2');
    noShadow(ctx);
    const glow = ctx.createRadialGradient(246, 662, 6, 232, 690, 78);
    glow.addColorStop(0, 'rgba(255,186,50,0.85)');
    glow.addColorStop(1, 'rgba(255,186,50,0)');
    circle(ctx, 232, 680, 80, glow);
    ctx.save();
    ctx.translate(456, 0);
    ctx.scale(-1, 1);
    A.lamp(ctx, 236, 740, 116, 0, false, ['#1D2B47', '#2D3F62']);
    ctx.restore();
  });
}

function scene3(ctx, t, q) {
  // badge
  const headT = q.lampon - 0.04;
  const b = pop(t, q.s3 + 0.08);
  const gone = prog(t, headT - 0.24, 0.18); // fully gone before the headline pops in
  if (b.a > 0 && gone < 1) {
    at(ctx, 540, 372, b.s * (1 - 0.2 * gone), b.a * (1 - gone), () => {
      shadow(ctx, 30, 10);
      box(ctx, 230, 316, 620, 124, 62, C.amber);
      noShadow(ctx);
      text(ctx, 'মার্কেটিং শিক্ষা', 540, 401, { size: 72, color: C.ink });
    });
  }
  lessonHeadline(ctx, t, q);
  lessonBody(ctx, t, q);
}

function lessonHeadline(ctx, t, q) {
  // headline: the lesson. Cyan = the feature, amber = the story, matching the two tags below.
  const h1 = pop(t, q.lampon - 0.04);
  at(ctx, 540, 280, h1.s, h1.a, () => {
    segments(ctx, [['ফিচার', C.cyan], ['কে', C.text]], 540, 312, 108);
  });
  const h2 = pop(t, q.story - 0.05, 0.36);
  at(ctx, 540, 406, h2.s, h2.a, () => {
    shadow(ctx, 36, 0, hexA(C.amber, 0.4));
    text(ctx, 'গল্পে বোঝান!', 540, 448, { size: 134, color: C.amber });
    noShadow(ctx);
  });
}

function lessonBody(ctx, t, q) {
  productCard(ctx, t, q);
  powerCut(ctx, t, q);
  if (t >= q.lampon - 0.02) {
    const p = prog(t, q.lampon - 0.02, 0.1);
    ctx.save();
    ctx.globalAlpha = p;
    storyRoom(ctx, t, q);
    ctx.restore();
  }
  lessonOverlays(ctx, t, q);
}

// what sits on top of the story picture; it fades away when the picture moves into the phone
function lessonOverlays(ctx, t, q) {
  if (t >= q.lampon - 0.02) {
    storyCaption(ctx, t, q);
    memoryBubble(ctx, t, q);
  }
  featureTag(ctx, t, q);
}

// ---------------------------------------------------------------- scene 4: CTA
const PHONE = { x: 108, y: 600, w: 440, h: 640 };

function phoneScreen(ctx, t, q, off) {
  const { x, y, w } = PHONE;
  // post header
  circle(ctx, x + 62, y + 96, 25, C.cyan);
  box(ctx, x + 100, y + 76, 160, 15, 7, '#5D6D8F');
  box(ctx, x + 100, y + 103, 104, 13, 6, '#3A4866');
  // the product picture, the same story as above, with a slow push-in
  const ix = x + 28, iy = y + 140, iw = w - 56, ih = 356;
  const z = 1 + 0.09 * prog(t, q.toPhone + 0.5, 3.8);
  ctx.save();
  rr(ctx, ix, iy, iw, ih, 26);
  ctx.clip();
  ctx.drawImage(off.room, 206 + (620 - 620 / z) / 2, 640 + (560 - 560 / z) / 2, 620 / z, 560 / z, ix - 1, iy - 2, iw + 2, ih + 4);
  ctx.restore();
  // reactions + caption lines
  A.heart(ctx, x + 56, y + 534, 36, '#C9D4EC');
  box(ctx, x + 96, y + 515, 36, 29, 9, null, '#C9D4EC', 5);
  line(ctx, [[x + 104, y + 543], [x + 101, y + 553], [x + 116, y + 544]], '#C9D4EC', 5);
  line(ctx, [[x + 156, y + 539], [x + 188, y + 518], [x + 178, y + 551], [x + 171, y + 537], [x + 156, y + 539]], '#C9D4EC', 5);
  box(ctx, x + 32, y + 574, w - 90, 15, 7, '#3A4866');
  box(ctx, x + 32, y + 603, w - 170, 15, 7, '#2C3855');
}

function scene4(ctx, t, q, off) {
  // the only question on the closing screen
  const h = pop(t, q.toPhone + 0.26, 0.36);
  const beat = 1 + 0.07 * (t >= q.question ? Math.sin(Math.PI * prog(t, q.question, 0.36)) : 0);
  at(ctx, 540, 440, h.s * beat, h.a, () => {
    text(ctx, 'আপনার পণ্যের', 540, 360, { size: 112 });
    shadow(ctx, 36, 0, hexA(C.amber, 0.4));
    text(ctx, 'গল্প কী?', 540, 530, { size: 166, color: C.amber });
    noShadow(ctx);
  });

  // the story picture shrinks into the phone
  const m = inOutCubic(prog(t, q.toPhone, 0.5));
  const { x, y, w, h: ph } = PHONE;
  if (m < 1) {
    const from = { x: 72, y: 548, w: 936, h: 660 };
    const to = { x: x + 28, y: y + 140, w: w - 56, h: 356 };
    ctx.save();
    ctx.globalAlpha = m * m;
    A.phone(ctx, x, y, w, ph, () => phoneScreen(ctx, t, q, off));
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 1 - prog(t, q.toPhone + 0.36, 0.14);
    rr(ctx, lerp(from.x, to.x, m), lerp(from.y, to.y, m), lerp(from.w, to.w, m), lerp(from.h, to.h, m), lerp(40, 26, m));
    ctx.clip();
    ctx.drawImage(off.room,
      lerp(from.x, 206, m), lerp(from.y, 640, m), lerp(from.w, 620, m), lerp(from.h, 570, m),
      lerp(from.x, to.x, m), lerp(from.y, to.y, m), lerp(from.w, to.w, m), lerp(from.h, to.h, m));
    ctx.restore();
  } else {
    A.phone(ctx, x, y, w, ph, () => phoneScreen(ctx, t, q, off));
  }
  const leaving = 1 - prog(t, q.toPhone, 0.2);
  if (leaving > 0) {
    ctx.save();
    ctx.globalAlpha *= leaving;
    lessonOverlays(ctx, t, q);
    ctx.restore();
  }

  // story bubble beside the phone
  const bp = pop(t, q.bubble, 0.36);
  at(ctx, 600, 800, bp.s, bp.a, () => {
    shadow(ctx, 40, 16);
    box(ctx, 600, 640, 380, 248, 56, '#FFF6E2');
    noShadow(ctx);
    ctx.beginPath();
    ctx.moveTo(606, 790);
    ctx.lineTo(562, 850);
    ctx.lineTo(668, 848);
    ctx.closePath();
    ctx.fillStyle = '#FFF6E2';
    ctx.fill();
    A.openBook(ctx, 790, 742, 176, '#B45A06');
    for (let i = 0; i < 3; i++) {
      const up = Math.max(0, Math.sin(t * 7 - i * 0.8)) * 12;
      circle(ctx, 752 + i * 38, 846 - up, 11, '#B45A06');
    }
  });

  // comment icon: the only call to action is the question itself
  const cp = pop(t, q.comment, 0.4);
  if (cp.a > 0) {
    for (let i = 0; i < 2; i++) {
      const p = ((t - q.comment) * 0.95 + i * 0.5) % 1;
      circle(ctx, 790, 1096, 104 + p * 86, null, hexA(C.amber, 0.55 * (1 - p)), 6);
    }
    at(ctx, 790, 1096, cp.s * (1 + 0.035 * Math.sin((t - q.comment) * 7)), cp.a, () => A.commentIcon(ctx, 790, 1096, 110));
  }
  // the agent pops up and points at it
  const rp = prog(t, q.bot, 0.4);
  if (rp > 0) {
    const rx = lerp(1150, 934, outBack(rp, 1.4));
    A.robot(ctx, rx, 958, 90, t, { mood: 'happy', armL: 0.95 + 0.12 * Math.sin(t * 10), armR: -0.6, lean: -0.1, seed: 4 });
  }
}

module.exports = { background, scene1, scene2, scene3, scene4, storyRoom, lessonHeadline, lessonBody };
