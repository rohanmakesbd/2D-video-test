// Flat 2D illustrations used by the scenes. All original drawings; no brand
// logos, trade dress or footage.
import {
  createCanvas, at, rr, circle, ellipse, line, poly, text, seeded, gradient,
} from './kit.mjs';

// ---------------------------------------------------------------- truck
export function wheel(ctx, x, y, r, angle) {
  circle(ctx, x, y, r, '#1c1d26');
  circle(ctx, x, y, r * 0.82, null, '#33343f', r * 0.08);
  circle(ctx, x, y, r * 0.56, '#cfd4de');
  for (let i = 0; i < 5; i++) {
    const a = angle + (i * Math.PI * 2) / 5;
    line(ctx, [[x, y], [x + Math.cos(a) * r * 0.46, y + Math.sin(a) * r * 0.46]], '#8d93a3', r * 0.13);
  }
  circle(ctx, x, y, r * 0.16, '#5b6172');
}

/** Holiday truck facing right; (x, y) is the ground point under its middle. */
export function truck(ctx, { x, y, s = 1, axles, spin = 0, bounce = 0, t = 0 }) {
  at(ctx, x, y, s, () => {
    ellipse(ctx, 0, 6, 500, 26, 'rgba(0,0,0,0.3)');
    ctx.save();
    ctx.translate(0, bounce);
    // chassis
    rr(ctx, -470, -120, 870, 40, 14, '#2b2d38');
    // trailer
    rr(ctx, -480, -390, 620, 285, 34, '#e0303d');
    rr(ctx, -480, -180, 620, 30, 0, '#ffffff');
    rr(ctx, -480, -150, 620, 45, 0, '#b91e2b');
    const rand = seeded(7);
    for (let i = 0; i < 9; i++) {
      const sx = -440 + i * 66 + rand() * 18;
      const sy = -330 + rand() * 110;
      snowflake(ctx, sx, sy, 16 + rand() * 14, 'rgba(255,255,255,0.85)');
    }
    // cab
    ctx.beginPath();
    ctx.moveTo(172, -100);
    ctx.lineTo(172, -345);
    ctx.quadraticCurveTo(175, -368, 200, -368);
    ctx.lineTo(318, -368);
    ctx.quadraticCurveTo(348, -366, 362, -338);
    ctx.lineTo(404, -232);
    ctx.lineTo(444, -218);
    ctx.quadraticCurveTo(466, -208, 466, -180);
    ctx.lineTo(466, -100);
    ctx.closePath();
    ctx.fillStyle = '#c81f2d';
    ctx.fill();
    poly(ctx, [[222, -340], [318, -340], [360, -240], [222, -240]], '#aee3ff');
    poly(ctx, [[248, -340], [276, -340], [252, -240], [224, -240]], 'rgba(255,255,255,0.6)');
    line(ctx, [[196, -214], [196, -112]], '#8d1420', 5);
    rr(ctx, 440, -188, 26, 34, 8, '#ffe27a');
    rr(ctx, 420, -130, 62, 34, 12, '#d7dbe3');
    // lights along the roofs
    const colors = ['#ffd60a', '#4cc9f0', '#7cff6b', '#ff7ab6'];
    for (let i = 0; i < 17; i++) {
      const lx = -455 + i * 36;
      const on = Math.sin(t * 9 + i * 1.7) > -0.3;
      circle(ctx, lx, -392 + Math.sin(i * 2) * 4, 9, on ? colors[i % 4] : '#7a2730');
      if (on) circle(ctx, lx, -392 + Math.sin(i * 2) * 4, 18, `${colors[i % 4]}33`);
    }
    ctx.restore();
    for (const a of axles) wheel(ctx, a.x, -(a.r ?? 66), a.r ?? 66, spin);
  });
}

export function snowflake(ctx, x, y, r, color) {
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3;
    line(ctx, [[x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.cos(a) * r, y + Math.sin(a) * r]], color, r * 0.18);
  }
}

// ---------------------------------------------------------------- clip thumbnails
export const THUMB_W = 196;
export const THUMB_H = 124;

export function makeThumbs() {
  return Array.from({ length: 10 }, (_, i) => {
    const c = createCanvas(THUMB_W, THUMB_H);
    const g = c.getContext('2d');
    const rand = seeded(100 + i);
    g.beginPath();
    g.roundRect(0, 0, THUMB_W, THUMB_H, 16);
    g.clip();
    const skies = [['#0b2a5b', '#3a6ea5'], ['#2a1455', '#8e3f8f'], ['#13315c', '#f4a259'], ['#5a1a1a', '#e05a47'], ['#063b3b', '#3fb8af']];
    const [a, b] = skies[i % skies.length];
    g.fillStyle = gradient(g, [a, b], 0, 0, 0, THUMB_H);
    g.fillRect(0, 0, THUMB_W, THUMB_H);
    for (let s = 0; s < 14; s++) circle(g, rand() * THUMB_W, rand() * 70, 1.6 + rand() * 1.4, '#fff');
    ellipse(g, THUMB_W / 2, 138, 160, 42, '#e8f1fb');
    if (i % 4 === 3) {
      for (let k = 0; k < 3; k++) {
        const tx = 40 + k * 56;
        poly(g, [[tx, 40], [tx - 24, 96], [tx + 24, 96]], '#1f7a4d');
        circle(g, tx - 6, 74, 4, '#ffd60a');
        circle(g, tx + 8, 86, 4, '#ff5d73');
      }
    } else {
      const axles = [{ x: -360 }, { x: -230 }, { x: 250 }, { x: 370 }].slice(i % 2);
      truck(g, { x: 96 + (rand() - 0.5) * 24, y: 108, s: 0.16, axles, spin: i });
    }
    if (i % 5 === 2) {
      for (let k = 0; k < 4; k++) {
        const yy = rand() * 110;
        g.drawImage(c, 0, yy, THUMB_W, 8, (rand() - 0.5) * 40, yy, THUMB_W, 8);
      }
      g.fillStyle = 'rgba(255,0,110,0.25)';
      g.fillRect(0, rand() * 80, THUMB_W, 14);
    }
    circle(g, THUMB_W - 28, THUMB_H - 26, 16, 'rgba(0,0,0,0.55)');
    poly(g, [[THUMB_W - 33, THUMB_H - 35], [THUMB_W - 19, THUMB_H - 26], [THUMB_W - 33, THUMB_H - 17]], '#fff');
    return c;
  });
}

// ---------------------------------------------------------------- faces and people
export function laughFace(ctx, x, y, r, rot = 0) {
  at(ctx, x, y, r / 60, () => {
    circle(ctx, 0, 0, 60, '#ffd23f', '#c98a0a', 6);
    line(ctx, [[-34, -12], [-22, -24], [-10, -12]], '#5a3305', 7);
    line(ctx, [[10, -12], [22, -24], [34, -12]], '#5a3305', 7);
    ctx.beginPath();
    ctx.moveTo(-36, 6);
    ctx.quadraticCurveTo(0, 62, 36, 6);
    ctx.closePath();
    ctx.fillStyle = '#6b1f12';
    ctx.fill();
    ellipse(ctx, 0, 30, 18, 9, '#ff7a7a');
    ellipse(ctx, -48, 2, 9, 16, '#4cc9f0', 0.6);
    ellipse(ctx, 48, 2, 9, 16, '#4cc9f0', -0.6);
  }, rot);
}

export function person(ctx, {
  x, y, s = 1, skin = '#c98e69', hair = '#2b1b12', style = 'short', shirt = '#2a9d8f', mouth = 'smile', blink = false, tilt = 0,
}) {
  at(ctx, x, y, s, () => {
    ctx.beginPath();
    ctx.moveTo(-128, 215);
    ctx.quadraticCurveTo(-132, 14, -52, -8);
    ctx.lineTo(52, -8);
    ctx.quadraticCurveTo(132, 14, 128, 215);
    ctx.closePath();
    ctx.fillStyle = shirt;
    ctx.fill();
    rr(ctx, -24, -48, 48, 62, 18, skin);
    ctx.translate(0, -105);
    ctx.rotate(tilt);
    if (style === 'long') ellipse(ctx, 0, 18, 96, 112, hair);
    if (style === 'bun') circle(ctx, 0, -92, 34, hair);
    circle(ctx, -66, 6, 15, skin);
    circle(ctx, 66, 6, 15, skin);
    ellipse(ctx, 0, 0, 68, 78, skin);
    ctx.beginPath();
    ctx.ellipse(0, -6, 74, 80, 0, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(30, -38, -10, -46);
    ctx.quadraticCurveTo(-46, -48, -72, -6);
    ctx.fillStyle = hair;
    ctx.fill();
    for (const side of [-1, 1]) {
      if (blink) line(ctx, [[side * 36, -4], [side * 14, -4]], '#2a1a10', 6);
      else {
        circle(ctx, side * 25, -4, 8.5, '#2a1a10');
        circle(ctx, side * 25 + 3, -7, 2.6, '#fff');
      }
      line(ctx, [[side * 38, -24], [side * 14, -28]], hair, 6);
      ellipse(ctx, side * 40, 26, 14, 9, 'rgba(230,80,80,0.28)');
    }
    line(ctx, [[0, 4], [-6, 22], [2, 24]], 'rgba(90,40,20,0.45)', 5);
    if (mouth === 'open') {
      ctx.beginPath();
      ctx.moveTo(-28, 36);
      ctx.quadraticCurveTo(0, 74, 28, 36);
      ctx.closePath();
      ctx.fillStyle = '#6b1f12';
      ctx.fill();
      ellipse(ctx, 0, 52, 11, 6, '#ff7a7a');
    } else {
      ctx.beginPath();
      ctx.moveTo(-24, 40);
      ctx.quadraticCurveTo(0, 60, 24, 40);
      ctx.strokeStyle = '#6b1f12';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  });
}

// ---------------------------------------------------------------- dinner table
export function turkey(ctx, x, y, s) {
  at(ctx, x, y, s, () => {
    ellipse(ctx, 0, 44, 190, 34, '#e9ecef');
    ellipse(ctx, 0, 40, 168, 24, '#ced4da');
    ellipse(ctx, 0, -6, 128, 74, '#b8621b');
    ellipse(ctx, -26, -30, 74, 36, '#d9822b', -0.2);
    for (const side of [-1, 1]) {
      ellipse(ctx, side * 110, -6, 56, 30, '#a3510f', side * -0.5);
      line(ctx, [[side * 140, -28], [side * 172, -52]], '#f3e3c3', 18);
      circle(ctx, side * 178, -57, 13, '#f3e3c3');
    }
    for (let i = 0; i < 6; i++) circle(ctx, -150 + i * 60, 36 - (i % 2) * 6, 12, i % 2 ? '#2d6a4f' : '#c9184a');
  });
}

export function candle(ctx, x, y, t, i = 0) {
  rr(ctx, x - 14, y - 108, 28, 112, 8, '#fdf0d5');
  rr(ctx, x - 30, y, 60, 14, 7, '#c9a227');
  const f = 1 + Math.sin(t * 17 + i * 2.1) * 0.12;
  circle(ctx, x, y - 134, 44 * f, 'rgba(255,190,60,0.18)');
  ellipse(ctx, x + Math.sin(t * 11 + i) * 2, y - 130, 11, 24 * f, '#ff9f1c');
  ellipse(ctx, x, y - 122, 5, 12 * f, '#fff3b0');
}

export function football(ctx, x, y, s, rot = -0.35) {
  at(ctx, x, y, s, () => {
    ellipse(ctx, 0, 0, 92, 56, '#8a4b23');
    line(ctx, [[-36, -8], [36, -8]], '#fff', 9);
    for (let i = -2; i <= 2; i++) line(ctx, [[i * 17, -20], [i * 17, 4]], '#fff', 7);
    line(ctx, [[-66, -26], [-66, 26]], '#fff', 6);
    line(ctx, [[66, -26], [66, 26]], '#fff', 6);
  }, rot);
}

export function filmCamera(ctx, x, y, s, t) {
  at(ctx, x, y, s, () => {
    line(ctx, [[0, 60], [-80, 250]], '#2b2d38', 18);
    line(ctx, [[0, 60], [80, 250]], '#2b2d38', 18);
    line(ctx, [[0, 60], [0, 260]], '#2b2d38', 18);
    rr(ctx, -110, -60, 190, 130, 20, '#2b2d38');
    poly(ctx, [[-110, -30], [-185, -62], [-185, 72], [-110, 40]], '#3f4252');
    circle(ctx, -52, -110, 52, '#3f4252', '#2b2d38', 12);
    circle(ctx, 48, -100, 42, '#3f4252', '#2b2d38', 12);
    circle(ctx, -52, -110, 10, '#8d93a3');
    circle(ctx, 48, -100, 9, '#8d93a3');
    if (Math.sin(t * 8) > 0) circle(ctx, 46, -30, 13, '#ff2d55');
  });
}

export function clapper(ctx, x, y, s, open) {
  at(ctx, x, y, s, () => {
    rr(ctx, -110, -30, 220, 140, 14, '#1c1d26');
    text(ctx, 'আসল শুটিং', 0, 44, { size: 44, font: 'AnekB', max: 188 });
    ctx.save();
    ctx.translate(-110, -36);
    ctx.rotate(-open);
    rr(ctx, 0, -34, 220, 36, 8, '#f1f3f5');
    for (let i = 0; i < 4; i++) poly(ctx, [[20 + i * 52, -34], [46 + i * 52, -34], [30 + i * 52, 2], [4 + i * 52, 2]], '#1c1d26');
    ctx.restore();
  });
}

// ---------------------------------------------------------------- robot (stands for "AI")
export function robot(ctx, { x, y, s = 1, step = 0, wave = 0, mood = 'happy', suitcase = false, t = 0 }) {
  at(ctx, x, y, s, () => {
    ellipse(ctx, 0, 8, 150, 22, 'rgba(0,0,0,0.35)');
    const lift = Math.abs(Math.sin(step)) * 12;
    for (const side of [-1, 1]) {
      const dy = Math.max(0, Math.sin(step) * side) * 26;
      rr(ctx, side * 56 - 24, -110 - dy, 48, 100, 20, '#9aa6c3');
      rr(ctx, side * 56 - 40, -26 - dy, 80, 30, 15, '#5c6785');
    }
    ctx.translate(0, -lift);
    rr(ctx, -112, -290, 224, 190, 48, '#dfe6f7');
    rr(ctx, -52, -250, 104, 76, 22, '#4cc9f0');
    text(ctx, 'AI', 0, -210, { size: 56, color: '#0b1030' });
    const hand = wave ? [186, -360 + Math.sin(t * 16) * 26] : [156, -150];
    line(ctx, [[104, -250], [160, -270], hand], '#9aa6c3', 34);
    circle(ctx, hand[0], hand[1], 26, '#dfe6f7');
    line(ctx, [[-104, -250], [-158, -200], [-166, -130]], '#9aa6c3', 34);
    circle(ctx, -166, -124, 26, '#dfe6f7');
    if (suitcase) {
      rr(ctx, -250, -112, 150, 104, 16, '#e76f51');
      rr(ctx, -200, -134, 50, 30, 10, null, '#e76f51', 12);
      line(ctx, [[-220, -112], [-220, -8]], '#b5503a', 10);
      line(ctx, [[-130, -112], [-130, -8]], '#b5503a', 10);
    }
    rr(ctx, -132, -500, 264, 196, 70, '#eef2ff');
    rr(ctx, -102, -470, 204, 136, 46, '#141a3a');
    line(ctx, [[0, -500], [0, -548]], '#9aa6c3', 14);
    circle(ctx, 0, -560, 22, Math.sin(t * 10) > 0 ? '#ff3d81' : '#ffd60a');
    const eye = '#4cc9f0';
    if (mood === 'sad') {
      line(ctx, [[-62, -420], [-30, -408]], eye, 14);
      line(ctx, [[30, -408], [62, -420]], eye, 14);
      ctx.beginPath();
      ctx.arc(0, -352, 26, Math.PI * 1.15, Math.PI * 1.85);
      ctx.strokeStyle = eye;
      ctx.lineWidth = 11;
      ctx.stroke();
    } else {
      for (const side of [-1, 1]) line(ctx, [[side * 62, -408], [side * 46, -426], [side * 30, -408]], eye, 14);
      ctx.beginPath();
      ctx.arc(0, -394, 30, Math.PI * 0.15, Math.PI * 0.85);
      ctx.strokeStyle = eye;
      ctx.lineWidth = 11;
      ctx.stroke();
    }
  });
}

// ---------------------------------------------------------------- shop products
export function jar(ctx, { x, y, s = 1, weird = false, label = 'আমের আচার' }) {
  at(ctx, x, y, s, () => {
    ellipse(ctx, 0, 4, 160, 22, 'rgba(0,0,0,0.22)');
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
    ctx.fillStyle = '#d9f0ea';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#b5540f';
    ctx.fillRect(-150, -240, 300, 250);
    const rand = seeded(11);
    const bits = ['#e9a319', '#cc6b12', '#8ab017', '#f2c14e', '#9c3d0b'];
    for (let i = 0; i < 70; i++) {
      ellipse(ctx, -140 + rand() * 280, -228 + rand() * 230, 16 + rand() * 24, 10 + rand() * 14, bits[i % 5], rand() * 3);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(-118, -300, 34, 300);
    ctx.restore();
    rr(ctx, -104, -176, 208, 112, 16, '#fff8e7');
    if (weird) {
      // the telltale garbled lettering of a generated image
      text(ctx, 'আমেব্র আচ্ঠা্র', 4, -122, { size: 38, color: '#5a1a06', font: 'AnekB' });
      line(ctx, [[-70, -88], [-40, -96], [-10, -84], [34, -98], [74, -86]], '#5a1a06', 5);
      ellipse(ctx, 96, -16, 36, 44, '#b5540f');
    } else {
      text(ctx, label, 0, -128, { size: 46, color: '#7a2305', font: 'AnekX', max: 190 });
      text(ctx, 'ঘরে বানানো', 0, -88, { size: 28, color: '#7a2305', font: 'AnekS' });
    }
    // cloth cover tied with string
    ctx.beginPath();
    ctx.moveTo(-132, -298);
    for (let i = 0; i <= 8; i++) ctx.lineTo(-132 + i * 33, -298 + (i % 2) * 22);
    ctx.lineTo(108, -356);
    ctx.quadraticCurveTo(0, -382, -108, -356);
    ctx.closePath();
    ctx.fillStyle = '#d62839';
    ctx.fill();
    for (let i = -3; i <= 3; i++) line(ctx, [[i * 30, -364], [i * 36, -298]], 'rgba(255,255,255,0.45)', 8, 'butt');
    line(ctx, [[-116, -318], [116, -318]], '#f4e1b0', 9);
    line(ctx, [[30, -318], [58, -274]], '#f4e1b0', 7);
    line(ctx, [[30, -318], [14, -270]], '#f4e1b0', 7);
    if (weird) rr(ctx, -40, -404, 150, 40, 16, '#d62839');
  });
}

// ---------------------------------------------------------------- phone and hands
export function phone(ctx, x, y, w, h, screen) {
  rr(ctx, x - 14, y - 14, w + 28, h + 28, 80, '#111218');
  rr(ctx, x - 6, y - 6, w + 12, h + 12, 72, '#2b2d38');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 66);
  ctx.clip();
  screen(x, y, w, h);
  ctx.restore();
  rr(ctx, x + w / 2 - 80, y + 16, 160, 42, 21, '#111218');
}

export function hand(ctx, { x, y, side = 1, skin = '#c98e69', sleeve = '#2a9d8f' }) {
  // side: 1 = right hand (fingers on the left edge of the hand), -1 = left
  at(ctx, x, y, 1, () => {
    ctx.scale(side, 1);
    line(ctx, [[60, 90], [150, 330]], skin, 150);
    line(ctx, [[130, 290], [220, 500]], sleeve, 190, 'butt');
    ellipse(ctx, 44, 40, 86, 112, skin, -0.35);
    for (let i = 0; i < 3; i++) {
      line(ctx, [[34, -40 + i * 74], [-48, -30 + i * 74]], skin, 62);
      line(ctx, [[-30, -54 + i * 74], [-56, -30 + i * 74]], 'rgba(120,60,30,0.14)', 10);
    }
  });
}

// ---------------------------------------------------------------- company backdrop
export function building(ctx, x, y, s) {
  at(ctx, x, y, s, () => {
    rr(ctx, -260, -620, 520, 620, 18, '#2c335c');
    rr(ctx, -300, -650, 600, 44, 12, '#3a4274');
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 5; c++) {
        rr(ctx, -214 + c * 98, -510 + r * 82, 52, 46, 8, (r * 5 + c) % 3 ? '#56608f' : '#ffd97a');
      }
    }
    rr(ctx, -170, -590, 340, 58, 16, '#e8ecff');
    text(ctx, 'কোম্পানি', 0, -560, { size: 44, color: '#1c2142', font: 'AnekX' });
  });
}

export function podium(ctx, x, y, s, t) {
  at(ctx, x, y, s, () => {
    for (const [dx, tilt] of [[-70, -0.35], [0, 0], [70, 0.35]]) {
      line(ctx, [[dx * 0.4, -200], [dx * 1.1, -300]], '#111218', 12);
      ellipse(ctx, dx * 1.2, -318, 30, 40, '#23252f', tilt);
      for (let k = -1; k <= 1; k++) line(ctx, [[dx * 1.2 - 22, -318 + k * 16], [dx * 1.2 + 22, -318 + k * 16]], '#4a4d5e', 4);
    }
    poly(ctx, [[-180, -200], [180, -200], [134, 130], [-134, 130]], '#7b4b2a');
    rr(ctx, -196, -224, 392, 46, 14, '#9a6238');
    for (let i = 0; i < 3; i++) {
      const on = Math.floor(t * 4) % 3 === i;
      circle(ctx, -56 + i * 56, -60, 18, on ? '#ffd60a' : '#c99a6b');
    }
  });
}
