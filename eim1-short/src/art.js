// All 2D art is drawn here as vector code, so every asset shares one design language:
// rounded chip bodies with pins, flat fills, one soft shadow, cyan = tech, amber = story.
const {
  C, clamp, prog, outCubic, outBack, hexA, rr, box, shadow, noShadow, circle, line, text, rnd,
} = require('./lib');

// ---------------------------------------------------------------- chip
function chip(ctx, x, y, s, t, { glow = 0.55, scan = true, core = 1, pins = 6 } = {}) {
  const h = s / 2;
  ctx.save();
  if (glow > 0) {
    const g = ctx.createRadialGradient(x, y, s * 0.3, x, y, s * 1.05);
    g.addColorStop(0, hexA(C.cyan, 0.22 * glow));
    g.addColorStop(1, hexA(C.cyan, 0));
    circle(ctx, x, y, s * 1.05, g);
  }
  // pins
  const step = (s * 0.8) / pins;
  for (let i = 0; i < pins; i++) {
    const o = -s * 0.4 + step * (i + 0.5);
    const pw = step * 0.48, pl = s * 0.11;
    box(ctx, x + o - pw / 2, y - h - pl * 0.8, pw, pl, pw / 3, C.pin);
    box(ctx, x + o - pw / 2, y + h - pl * 0.2, pw, pl, pw / 3, C.pin);
    box(ctx, x - h - pl * 0.8, y + o - pw / 2, pl, pw, pw / 3, C.pin);
    box(ctx, x + h - pl * 0.2, y + o - pw / 2, pl, pw, pw / 3, C.pin);
  }
  // body
  const g = ctx.createLinearGradient(x, y - h, x, y + h);
  g.addColorStop(0, '#263A61');
  g.addColorStop(1, '#14203A');
  shadow(ctx, s * 0.12, s * 0.05);
  box(ctx, x - h, y - h, s, s, s * 0.11, g);
  noShadow(ctx);
  box(ctx, x - h, y - h, s, s, s * 0.11, null, hexA(C.cyan, 0.55), Math.max(2, s * 0.008));
  // corner marker
  circle(ctx, x - h + s * 0.1, y - h + s * 0.1, s * 0.022, C.amber);
  // traces
  const d = s * 0.29;
  ctx.globalAlpha *= 0.9;
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((side * Math.PI) / 2);
    for (let i = -2; i <= 2; i++) {
      const o = i * s * 0.1;
      const bend = i * s * 0.035;
      line(ctx, [[o, -d], [o, -d - s * 0.045], [o + bend, -d - s * 0.085], [o + bend, -h + s * 0.07]],
        hexA(C.cyan, 0.38), Math.max(1.5, s * 0.007));
      circle(ctx, o + bend, -h + s * 0.07, Math.max(2, s * 0.011), hexA(C.cyan, 0.7));
    }
    ctx.restore();
  }
  // die
  const dg = ctx.createLinearGradient(x - d, y - d, x + d, y + d);
  dg.addColorStop(0, '#101C33');
  dg.addColorStop(1, '#0A1326');
  box(ctx, x - d, y - d, d * 2, d * 2, s * 0.05, dg, hexA(C.cyan, 0.45), Math.max(2, s * 0.006));
  // core
  if (core > 0) {
    const c = s * 0.11;
    const pulse = 0.8 + 0.2 * Math.sin(t * 5);
    shadow(ctx, s * 0.1 * pulse, 0, hexA(C.cyan, 0.9));
    box(ctx, x - c, y - c, c * 2, c * 2, s * 0.035, hexA(C.cyan, 0.92 * core));
    noShadow(ctx);
    box(ctx, x - c * 0.46, y - c * 0.46, c * 0.92, c * 0.92, s * 0.015, '#0A1326');
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      circle(ctx, x + dx * s * 0.2, y + dy * s * 0.2, s * 0.016, hexA(C.cyan, 0.55));
    }
  }
  if (scan) {
    ctx.save();
    rr(ctx, x - d, y - d, d * 2, d * 2, s * 0.05);
    ctx.clip();
    const sy = y - d + ((t * 0.85) % 1) * d * 2.4 - d * 0.2;
    const sg = ctx.createLinearGradient(0, sy - s * 0.08, 0, sy);
    sg.addColorStop(0, hexA(C.cyan, 0));
    sg.addColorStop(1, hexA(C.cyan, 0.3));
    ctx.fillStyle = sg;
    ctx.fillRect(x - d, sy - s * 0.08, d * 2, s * 0.08);
    line(ctx, [[x - d, sy], [x + d, sy]], hexA(C.cyan, 0.85), 3, 'butt');
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- agent robot
// (x, y) = centre of the head, s = head width. Head is a small chip with side pins.
function robot(ctx, x, y, s, t, {
  mood = 'calm', acc = null, armL = 1.15, armR = 1.15, seed = 1, look = 0, lean = 0, bow = acc === 'bowtie' ? 1 : 0,
} = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (lean) ctx.rotate(lean);
  const bodyFill = (top, bottom) => {
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, C.body0);
    g.addColorStop(1, C.body1);
    return g;
  };
  if (acc === 'veil') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.46);
    ctx.quadraticCurveTo(-s * 0.95, -s * 0.2, -s * 0.78, s * 0.95);
    ctx.quadraticCurveTo(0, s * 0.72, s * 0.78, s * 0.95);
    ctx.quadraticCurveTo(s * 0.95, -s * 0.2, s * 0.3, -s * 0.46);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,248,232,0.30)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,248,232,0.7)';
    ctx.lineWidth = s * 0.018;
    ctx.stroke();
  }
  // feet
  box(ctx, -s * 0.26, s * 1.05, s * 0.18, s * 0.16, s * 0.06, C.pin);
  box(ctx, s * 0.08, s * 1.05, s * 0.18, s * 0.16, s * 0.06, C.pin);
  // body
  shadow(ctx, s * 0.14, s * 0.06);
  box(ctx, -s * 0.33, s * 0.47, s * 0.66, s * 0.62, s * 0.2, bodyFill(s * 0.47, s * 1.09));
  noShadow(ctx);
  circle(ctx, 0, s * 0.76, s * 0.095, C.ink);
  circle(ctx, 0, s * 0.76, s * 0.055, C.cyan);
  // arms
  const arm = (side, a) => {
    const sx = side * s * 0.33, sy = s * 0.63;
    const hx = sx + side * Math.cos(a) * s * 0.36, hy = sy + Math.sin(a) * s * 0.36;
    line(ctx, [[sx, sy], [hx, hy]], C.body1, s * 0.13);
    circle(ctx, hx, hy, s * 0.09, C.body0);
    return [hx, hy];
  };
  const handL = arm(-1, armL);
  const handR = arm(1, armR);
  // antenna
  const wob = Math.sin(t * 6 + seed) * s * 0.025;
  line(ctx, [[0, -s * 0.43], [wob, -s * 0.66]], C.pin, s * 0.05);
  shadow(ctx, s * 0.16, 0, hexA(C.amber, 0.9));
  circle(ctx, wob, -s * 0.69, s * 0.07, C.amber);
  noShadow(ctx);
  // side pins (chip-like head)
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      box(ctx, side > 0 ? s * 0.47 : -s * 0.58, i * s * 0.2 - s * 0.045, s * 0.11, s * 0.09, s * 0.025, C.pin);
    }
  }
  // head
  shadow(ctx, s * 0.14, s * 0.06);
  box(ctx, -s * 0.5, -s * 0.44, s, s * 0.88, s * 0.24, bodyFill(-s * 0.44, s * 0.44));
  noShadow(ctx);
  box(ctx, -s * 0.38, -s * 0.28, s * 0.76, s * 0.54, s * 0.15, C.ink);
  // eyes
  const blink = (t * 0.9 + seed * 0.61) % 2.7 < 0.11;
  const ex = s * 0.16, ey = -s * 0.04, lx = look * s * 0.05;
  for (const side of [-1, 1]) {
    const cx = side * ex + lx;
    if (mood === 'happy') {
      ctx.beginPath();
      ctx.arc(cx, ey + s * 0.035, s * 0.075, Math.PI * 1.1, Math.PI * 1.9);
      ctx.strokeStyle = C.cyan;
      ctx.lineWidth = s * 0.05;
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (mood === 'wow') {
      circle(ctx, cx, ey, s * 0.085, C.cyan);
      circle(ctx, cx + s * 0.025, ey - s * 0.025, s * 0.025, '#FFFFFF');
    } else {
      const eh = blink ? s * 0.025 : s * 0.17;
      box(ctx, cx - s * 0.055, ey - eh / 2, s * 0.11, eh, s * 0.055, C.cyan);
    }
  }
  if (mood !== 'calm') {
    ctx.beginPath();
    ctx.arc(lx, s * 0.11, s * 0.065, Math.PI * 0.15, Math.PI * 0.85);
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = s * 0.032;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // accessories
  if (acc === 'phones') {
    ctx.beginPath();
    ctx.arc(0, -s * 0.06, s * 0.6, Math.PI * 1.12, Math.PI * 1.88);
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = s * 0.075;
    ctx.lineCap = 'round';
    ctx.stroke();
    for (const side of [-1, 1]) box(ctx, side * s * 0.55 - s * 0.09, -s * 0.2, s * 0.18, s * 0.34, s * 0.08, C.amber);
  }
  if (bow > 0) {
    ctx.fillStyle = C.amber;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.51);
      ctx.lineTo(side * s * 0.23 * bow, s * (0.51 - 0.12 * bow));
      ctx.lineTo(side * s * 0.23 * bow, s * (0.51 + 0.12 * bow));
      ctx.closePath();
      ctx.fill();
    }
    circle(ctx, 0, s * 0.51, s * 0.055 * bow, '#E89E1F');
  }
  if (acc === 'veil') {
    for (let i = -2; i <= 2; i++) circle(ctx, i * s * 0.15, -s * 0.45 + Math.abs(i) * s * 0.025, s * 0.062, i % 2 ? '#FFF6E2' : C.amber);
  }
  if (acc === 'paper') {
    const [hx, hy] = handR;
    ctx.save();
    ctx.translate(hx + s * 0.08, hy - s * 0.14);
    ctx.rotate(0.12);
    paper(ctx, -s * 0.21, -s * 0.27, s * 0.42, s * 0.54, (t * 1.4) % 1.6);
    ctx.restore();
  }
  if (acc === 'probe') {
    const [hx, hy] = handL;
    line(ctx, [[hx, hy], [hx - s * 0.25, hy + s * 0.22]], C.pin, s * 0.06);
    circle(ctx, hx - s * 0.27, hy + s * 0.24, s * 0.045, Math.sin(t * 22) > 0 ? C.amber : C.cyan);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- symbols
function note(ctx, x, y, s, color, twin = false, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const head = (hx, hy) => {
    ctx.beginPath();
    ctx.ellipse(hx, hy, s * 0.2, s * 0.14, -0.4, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  if (twin) {
    head(-s * 0.3, s * 0.34);
    head(s * 0.34, s * 0.22);
    line(ctx, [[-s * 0.13, s * 0.3], [-s * 0.13, -s * 0.36]], color, s * 0.075);
    line(ctx, [[s * 0.51, s * 0.18], [s * 0.51, -s * 0.48]], color, s * 0.075);
    line(ctx, [[-s * 0.13, -s * 0.36], [s * 0.51, -s * 0.48]], color, s * 0.14, 'butt');
  } else {
    head(-s * 0.08, s * 0.32);
    line(ctx, [[s * 0.09, s * 0.28], [s * 0.09, -s * 0.44]], color, s * 0.075);
    ctx.beginPath();
    ctx.moveTo(s * 0.09, -s * 0.44);
    ctx.quadraticCurveTo(s * 0.45, -s * 0.26, s * 0.28, s * 0.02);
    ctx.strokeStyle = color;
    ctx.lineWidth = s * 0.085;
    ctx.stroke();
  }
  ctx.restore();
}

function paper(ctx, x, y, w, h, write = 1) {
  shadow(ctx, w * 0.12, w * 0.05);
  box(ctx, x, y, w, h, w * 0.09, '#F7F2E6');
  noShadow(ctx);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const p = clamp(write * n - i);
    if (p <= 0) continue;
    const len = w * (i % 2 ? 0.52 : 0.68) * p;
    line(ctx, [[x + w * 0.15, y + h * (0.2 + i * 0.15)], [x + w * 0.15 + len, y + h * (0.2 + i * 0.15)]], '#8C8575', Math.max(2, h * 0.035));
  }
}

function quill(ctx, x, y, s, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(-s * 0.34, s * 0.34);
  ctx.quadraticCurveTo(-s * 0.3, -s * 0.24, s * 0.42, -s * 0.46);
  ctx.quadraticCurveTo(s * 0.3, s * 0.16, -s * 0.34, s * 0.34);
  ctx.fillStyle = C.amber;
  ctx.fill();
  line(ctx, [[-s * 0.5, s * 0.5], [s * 0.25, -s * 0.3]], '#FFF1D0', s * 0.05);
  ctx.restore();
}

function heart(ctx, x, y, s, color) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.42);
  ctx.bezierCurveTo(x - s * 0.7, y - s * 0.04, x - s * 0.36, y - s * 0.56, x, y - s * 0.18);
  ctx.bezierCurveTo(x + s * 0.36, y - s * 0.56, x + s * 0.7, y - s * 0.04, x, y + s * 0.42);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function rings(ctx, x, y, s, color = C.amber) {
  circle(ctx, x - s * 0.2, y + s * 0.06, s * 0.3, null, color, s * 0.11);
  circle(ctx, x + s * 0.2, y - s * 0.02, s * 0.3, null, '#FFE7B0', s * 0.11);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(x + s * 0.2, y - s * 0.48);
  ctx.lineTo(x + s * 0.31, y - s * 0.37);
  ctx.lineTo(x + s * 0.2, y - s * 0.28);
  ctx.lineTo(x + s * 0.09, y - s * 0.37);
  ctx.fill();
}

// ---------------------------------------------------------------- virtual wedding world
function gridFloor(ctx, x, y, w, h, color, alpha, t = 0) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const p = ((i + (t * 0.6) % 1) / n) ** 2;
    line(ctx, [[x, y + h * p], [x + w, y + h * p]], hexA(color, alpha * (0.35 + 0.65 * p)), 2.5, 'butt');
  }
  const vx = x + w / 2, vy = y - h * 0.55;
  for (let i = -8; i <= 8; i++) {
    const bx = vx + i * (w / 7);
    line(ctx, [[vx + (bx - vx) * 0.34, y], [bx + (bx - vx) * 0.12, y + h]], hexA(color, alpha * 0.55), 2, 'butt');
  }
  ctx.restore();
}

function arch(ctx, cx, floorY, R, pillarH, t, grow = 1, dot = 15) {
  const pts = [];
  const nP = Math.round(pillarH / (dot * 2.1));
  const nA = Math.round((Math.PI * R) / (dot * 2.1));
  for (let i = 0; i < nP; i++) pts.push([cx - R, floorY - (pillarH * i) / nP]);
  for (let i = 0; i <= nA; i++) {
    const a = Math.PI + (Math.PI * i) / nA;
    pts.push([cx + R * Math.cos(a), floorY - pillarH + R * Math.sin(a)]);
  }
  for (let i = nP - 1; i >= 0; i--) pts.push([cx + R, floorY - (pillarH * i) / nP]);
  const shown = Math.floor(pts.length * clamp(grow));
  for (let i = 0; i < shown; i++) {
    const [px, py] = pts[i];
    const tw = 0.85 + 0.15 * Math.sin(t * 7 + i * 1.3);
    shadow(ctx, dot * 1.2, 0, hexA(C.amber, 0.75));
    circle(ctx, px, py, dot * tw * (i % 3 === 0 ? 1.15 : 0.9), i % 3 === 0 ? C.amber : '#FFEFC9');
    noShadow(ctx);
  }
}

function stringLights(ctx, x0, x1, y, sag, n, t, alpha = 1) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.quadraticCurveTo((x0 + x1) / 2, y + sag * 2, x1, y);
  ctx.strokeStyle = 'rgba(255,240,205,0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 1; i < n; i++) {
    const p = i / n;
    const px = x0 + (x1 - x0) * p;
    const py = y + sag * 4 * p * (1 - p);
    const on = 0.65 + 0.35 * Math.sin(t * 6 + i * 2.1);
    shadow(ctx, 18, 0, hexA(C.amber, on));
    circle(ctx, px, py + 9, 8, i % 2 ? C.amber : '#FFF3D6');
    noShadow(ctx);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- lesson scene
function lamp(ctx, x, y, s, on = 0, flat = false, colors = null) {
  // (x, y) = bottom centre of the base, s = overall height
  const headX = x + s * 0.3, headY = y - s * 0.86;
  if (on > 0) {
    const g = ctx.createLinearGradient(headX, headY, headX, y + s * 0.05);
    g.addColorStop(0, `rgba(255,214,120,${0.62 * on})`);
    g.addColorStop(1, `rgba(255,214,120,${0.04 * on})`);
    ctx.beginPath();
    ctx.moveTo(headX - s * 0.17, headY + s * 0.04);
    ctx.lineTo(headX + s * 0.2, headY + s * 0.04);
    ctx.lineTo(headX + s * 0.78, y + s * 0.02);
    ctx.lineTo(headX - s * 0.82, y + s * 0.02);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  }
  const main = colors ? colors[0] : flat ? '#8793AB' : C.body0;
  const dark = colors ? colors[1] : flat ? '#5F6B85' : C.pin;
  box(ctx, x - s * 0.3, y - s * 0.13, s * 0.6, s * 0.13, s * 0.05, main);
  circle(ctx, x, y - s * 0.065, s * 0.028, on > 0.5 ? C.amber : dark);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.08, y - s * 0.13);
  ctx.quadraticCurveTo(x - s * 0.3, y - s * 0.7, x + s * 0.06, y - s * 0.9);
  ctx.quadraticCurveTo(x + s * 0.2, y - s * 0.98, headX, headY - s * 0.07);
  ctx.strokeStyle = dark;
  ctx.lineWidth = s * 0.055;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(headX, headY + s * 0.04, s * 0.2, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = main;
  ctx.fill();
  box(ctx, headX - s * 0.17, headY + s * 0.025, s * 0.34, s * 0.045, s * 0.02, on > 0 ? `rgba(255,224,150,${0.5 + 0.5 * on})` : dark);
  if (on > 0.5) {
    shadow(ctx, s * 0.2, 0, hexA(C.amber, on));
    box(ctx, headX - s * 0.14, headY + s * 0.04, s * 0.28, s * 0.025, s * 0.012, '#FFF0C4');
    noShadow(ctx);
  }
}

// A student reading at a desk. (x, y) = desk surface under the student.
function student(ctx, x, y, s, t) {
  const nod = Math.sin(t * 2.4) * s * 0.008;
  // torso
  ctx.beginPath();
  ctx.moveTo(x - s * 0.34, y);
  ctx.quadraticCurveTo(x - s * 0.34, y - s * 0.46, x - s * 0.1, y - s * 0.5);
  ctx.lineTo(x + s * 0.12, y - s * 0.5);
  ctx.quadraticCurveTo(x + s * 0.36, y - s * 0.44, x + s * 0.34, y);
  ctx.closePath();
  ctx.fillStyle = '#3B6FB6';
  ctx.fill();
  // neck + head
  box(ctx, x - s * 0.07, y - s * 0.6 + nod, s * 0.14, s * 0.14, s * 0.04, '#D89B73');
  circle(ctx, x, y - s * 0.76 + nod, s * 0.21, '#EBB28A');
  // hair
  ctx.beginPath();
  ctx.arc(x, y - s * 0.79 + nod, s * 0.225, Math.PI * 0.93, Math.PI * 2.07);
  ctx.quadraticCurveTo(x + s * 0.06, y - s * 0.86 + nod, x - s * 0.22, y - s * 0.75 + nod);
  ctx.closePath();
  ctx.fillStyle = '#1B1B27';
  ctx.fill();
  // eyes looking down at the book
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + side * s * 0.075 + s * 0.02, y - s * 0.75 + nod, s * 0.032, Math.PI * 0.1, Math.PI * 0.9);
    ctx.strokeStyle = '#2A1F1A';
    ctx.lineWidth = s * 0.018;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x + s * 0.02, y - s * 0.68 + nod, s * 0.045, Math.PI * 0.15, Math.PI * 0.85);
  ctx.strokeStyle = '#8A4B34';
  ctx.lineWidth = s * 0.016;
  ctx.stroke();
  // book
  ctx.fillStyle = '#F7F2E6';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.02);
    ctx.lineTo(x + side * s * 0.33, y - s * 0.08);
    ctx.lineTo(x + side * s * 0.33, y - s * 0.22);
    ctx.quadraticCurveTo(x + side * s * 0.16, y - s * 0.26, x, y - s * 0.14);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      line(ctx, [[x + side * s * 0.06, y - s * (0.115 - i * 0.03)], [x + side * s * 0.27, y - s * (0.19 - i * 0.033)]], '#B3AB98', s * 0.01);
    }
  }
  line(ctx, [[x, y - s * 0.14], [x, y - s * 0.02]], '#C9BFA8', s * 0.012);
  // arms
  for (const side of [-1, 1]) {
    line(ctx, [[x + side * s * 0.28, y - s * 0.33], [x + side * s * 0.45, y - s * 0.06], [x + side * s * 0.31, y - s * 0.07]], '#335F9E', s * 0.1);
    circle(ctx, x + side * s * 0.3, y - s * 0.08, s * 0.055, '#EBB28A');
  }
}

function nightWindow(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#0A1730');
  g.addColorStop(1, '#142548');
  box(ctx, x, y, w, h, 18, g);
  ctx.save();
  rr(ctx, x, y, w, h, 18);
  ctx.clip();
  circle(ctx, x + w * 0.74, y + h * 0.24, w * 0.09, '#DCE6FF');
  circle(ctx, x + w * 0.705, y + h * 0.215, w * 0.085, '#0B1832');
  const b = [[0, 0.62, 0.2], [0.18, 0.5, 0.16], [0.33, 0.7, 0.2], [0.52, 0.55, 0.17], [0.68, 0.66, 0.15], [0.82, 0.47, 0.18]];
  for (const [bx, by, bw] of b) {
    ctx.fillStyle = '#060C1A';
    ctx.fillRect(x + w * bx, y + h * by, w * bw, h);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
      ctx.fillStyle = 'rgba(120,140,185,0.16)';
      ctx.fillRect(x + w * (bx + 0.035 + i * 0.075), y + h * (by + 0.05 + j * 0.1), w * 0.032, h * 0.04);
    }
  }
  ctx.restore();
  box(ctx, x, y, w, h, 18, null, '#3A4C72', 9);
  line(ctx, [[x + w / 2, y], [x + w / 2, y + h]], '#3A4C72', 7, 'butt');
  line(ctx, [[x, y + h / 2], [x + w, y + h / 2]], '#3A4C72', 7, 'butt');
}

function bulb(ctx, x, y, s, on) {
  circle(ctx, x, y, s * 0.42, on ? C.amber : '#56627C');
  box(ctx, x - s * 0.2, y + s * 0.34, s * 0.4, s * 0.34, s * 0.08, '#8A97B3');
}

// ---------------------------------------------------------------- products + phone
function jar(ctx, x, y, s) {
  // pickle jar, (x, y) = bottom centre
  box(ctx, x - s * 0.34, y - s * 0.78, s * 0.68, s * 0.78, s * 0.15, 'rgba(190,225,255,0.20)', '#CFE4FF', s * 0.022);
  ctx.save();
  rr(ctx, x - s * 0.31, y - s * 0.62, s * 0.62, s * 0.59, s * 0.12);
  ctx.clip();
  ctx.fillStyle = '#B4561F';
  ctx.fillRect(x - s * 0.31, y - s * 0.62, s * 0.62, s * 0.6);
  for (let i = 0; i < 14; i++) {
    const px = x - s * 0.26 + rnd(i, 3) * s * 0.52;
    const py = y - s * 0.56 + rnd(i, 7) * s * 0.48;
    box(ctx, px - s * 0.07, py - s * 0.045, s * 0.14, s * 0.09, s * 0.045, i % 3 ? '#E0912E' : '#D4B13C');
  }
  ctx.restore();
  box(ctx, x - s * 0.27, y - s * 0.93, s * 0.54, s * 0.17, s * 0.05, C.amber);
  box(ctx, x - s * 0.22, y - s * 0.44, s * 0.44, s * 0.24, s * 0.05, '#F7F2E6');
  text(ctx, 'আচার', x, y - s * 0.275, { size: s * 0.14, color: '#7A2E12' });
}

function bag(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y - s * 0.6, s * 0.2, Math.PI, 0);
  ctx.strokeStyle = '#E8C9A0';
  ctx.lineWidth = s * 0.06;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - s * 0.33, y - s * 0.6);
  ctx.lineTo(x + s * 0.33, y - s * 0.6);
  ctx.lineTo(x + s * 0.43, y - s * 0.04);
  ctx.quadraticCurveTo(x + s * 0.43, y, x + s * 0.37, y);
  ctx.lineTo(x - s * 0.37, y);
  ctx.quadraticCurveTo(x - s * 0.43, y, x - s * 0.43, y - s * 0.04);
  ctx.closePath();
  ctx.fillStyle = '#B9713F';
  ctx.fill();
  box(ctx, x - s * 0.37, y - s * 0.6, s * 0.74, s * 0.24, s * 0.06, '#A2602F');
  circle(ctx, x, y - s * 0.36, s * 0.05, C.amber);
}

function phone(ctx, x, y, w, h, content) {
  shadow(ctx, 60, 26);
  box(ctx, x, y, w, h, 58, '#E4EAF6');
  noShadow(ctx);
  box(ctx, x + 10, y + 10, w - 20, h - 20, 50, '#0C1528');
  ctx.save();
  rr(ctx, x + 10, y + 10, w - 20, h - 20, 50);
  ctx.clip();
  content();
  ctx.restore();
  box(ctx, x + w / 2 - 56, y + 24, 112, 26, 13, '#000000');
}

function commentIcon(ctx, x, y, r) {
  shadow(ctx, r * 0.7, 0, hexA(C.amber, 0.65));
  circle(ctx, x, y, r, C.amber);
  noShadow(ctx);
  const w = r * 1.12, h = r * 0.84;
  box(ctx, x - w / 2, y - h / 2 - r * 0.07, w, h, r * 0.22, C.ink);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.22, y + h / 2 - r * 0.1);
  ctx.lineTo(x - w * 0.3, y + h / 2 + r * 0.22);
  ctx.lineTo(x + w * 0.06, y + h / 2 - r * 0.1);
  ctx.closePath();
  ctx.fillStyle = C.ink;
  ctx.fill();
  for (let i = -1; i <= 1; i++) circle(ctx, x + i * r * 0.27, y - r * 0.07, r * 0.085, C.amber);
}

function openBook(ctx, x, y, s, color = C.ink) {
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.22);
    ctx.quadraticCurveTo(x + side * s * 0.24, y - s * 0.42, x + side * s * 0.48, y - s * 0.28);
    ctx.lineTo(x + side * s * 0.48, y + s * 0.26);
    ctx.quadraticCurveTo(x + side * s * 0.24, y + s * 0.14, x, y + s * 0.32);
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = s * 0.085;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

module.exports = {
  chip, robot, note, paper, quill, heart, rings, gridFloor, arch, stringLights,
  lamp, student, nightWindow, bulb, jar, bag, phone, commentIcon, openBook,
};
