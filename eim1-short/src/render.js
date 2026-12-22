#!/usr/bin/env node
// Renderer for the EIM1 storytelling Short (1080x1920, 30 fps).
//   node src/render.js video build/video_silent.mp4
//   node src/render.js stills output/dir 0 2.5 5      (PNG per time)
//   node src/render.js sheet build/sheet.png 0 2.5 5  (contact sheet for review)
//   node src/render.js assets assets/visuals          (each 2D asset as a transparent PNG)
//   node src/render.js covers output                   (first_frame.png and thumbnail.png)
// Set FFMPEG=/path/to/ffmpeg if ffmpeg is not on PATH.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const L = require('./lib');
const S = require('./scenes');
const A = require('./art');

const { W, H, FPS, C, createCanvas, clamp, lerp, prog, inOutCubic, hexA, rr, box, text, textWidth, line, rnd } = L;

const TL = JSON.parse(fs.readFileSync(path.join(L.ROOT, 'build/timeline.json'), 'utf8'));
const Q = TL.cues;
const FFMPEG = process.env.FFMPEG || 'ffmpeg';

const main = createCanvas(W, H);
const ctx = main.getContext('2d');
const snap = createCanvas(W, H);
const snapCtx = snap.getContext('2d');
let offscreen = null;

// static copies of the finished story picture, used when it shrinks into the phone
function storyCopies() {
  if (offscreen) return offscreen;
  const room = createCanvas(W, H);
  S.storyRoom(room.getContext('2d'), Q.toPhone - 0.02, Q);
  offscreen = { room };
  return offscreen;
}

function glitch(t) {
  if (t < Q.wedding - 0.17 || t >= Q.wedding + 0.07) return;
  snapCtx.clearRect(0, 0, W, H);
  snapCtx.drawImage(main, 0, 0);
  const k = Math.floor(t * FPS);
  for (let i = 0; i < 16; i++) {
    const y = Math.floor(rnd(i, k) * H);
    const h = Math.floor(16 + rnd(i + 3, k) * 90);
    const dx = Math.round((rnd(i + 7, k) - 0.5) * 190);
    ctx.drawImage(snap, 0, y, W, h, dx, y, W, h);
  }
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = hexA(i % 2 ? C.cyan : C.amber, 0.55);
    ctx.fillRect(rnd(i, k + 1) * W - 250, rnd(i, k + 2) * H, 220 + rnd(i, k + 3) * 520, 5 + rnd(i, k + 4) * 14);
  }
}

// shape wipe between sections
function wipe(t, at) {
  const p = prog(t, at - 0.2, 0.4);
  if (p <= 0 || p >= 1) return;
  const e = inOutCubic(p);
  const bw = W + 520;
  const skew = 220;
  const x = lerp(W + 40, -(bw + skew) - 40, e);
  const poly = (x0, x1, color) => {
    ctx.beginPath();
    ctx.moveTo(x0 + skew, 0);
    ctx.lineTo(x1 + skew, 0);
    ctx.lineTo(x1, H);
    ctx.lineTo(x0, H);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  poly(x - 46, x - 18, hexA(C.amber, 0.95));
  poly(x, x + bw, '#111D36');
  poly(x + bw + 18, x + bw + 40, hexA(C.cyan, 0.9));
}

function subtitles(t) {
  // no captions on the closing screen: it shows its one question only once (the SRT keeps every line)
  if (t >= TL.scenes.s4[0]) return;
  const sub = TL.subs.find((s) => t >= s.t0 && t < s.t1);
  if (!sub) return;
  const size = 62, maxW = 780, lineH = 88;
  const space = textWidth(ctx, ' ', size);
  const lines = [[]];
  let width = 0;
  for (const w of sub.words) {
    const ww = textWidth(ctx, w.w, size);
    if (width && width + space + ww > maxW) {
      lines.push([]);
      width = 0;
    }
    lines[lines.length - 1].push({ ...w, ww });
    width += (width ? space : 0) + ww;
  }
  const appear = prog(t, sub.t0, 0.12);
  const scale = 0.93 + 0.07 * appear;
  const cy = 1392;
  ctx.save();
  ctx.globalAlpha = clamp(appear * 1.6);
  ctx.translate(540, cy);
  ctx.scale(scale, scale);
  ctx.translate(-540, -cy);
  const top = cy - (lines.length * lineH) / 2;
  const widest = Math.max(...lines.map((ln) => ln.reduce((a, w) => a + w.ww, 0) + space * (ln.length - 1)));
  box(ctx, 540 - widest / 2 - 34, top - 6, widest + 68, lines.length * lineH + 14, 30, 'rgba(3,7,16,0.82)');
  const flat = sub.words;
  lines.forEach((ln, li) => {
    let x = 540 - (ln.reduce((a, w) => a + w.ww, 0) + space * (ln.length - 1)) / 2;
    const y = top + li * lineH + 62;
    for (const w of ln) {
      const i = flat.findIndex((o) => o.t0 === w.t0);
      const until = i + 1 < flat.length ? flat[i + 1].t0 : sub.t1;
      const speaking = t >= w.t0 && t < until;
      text(ctx, w.w, x, y, { size, align: 'left', color: sub.hl.includes(w.w) ? C.amber : C.text });
      if (speaking) box(ctx, x, y + 17, w.ww, 8, 4, C.cyan);
      x += w.ww + space;
    }
  });
  ctx.restore();
}

function drawFrame(t, { captions = true, shift = 0 } = {}) {
  ctx.clearRect(0, 0, W, H);
  S.background(ctx, t, Q);
  ctx.save();
  // scene artwork is drawn in its own coordinates, then set a little lower and larger
  ctx.translate(540, 340 + shift);
  ctx.scale(1.05, 1.05);
  ctx.translate(-540, -300);
  // small impact shake when the chip job turns into a wedding world
  const hit = prog(t, Q.wedding, 0.26);
  if (t >= Q.wedding && hit < 1) ctx.translate(Math.sin(t * 95) * 16 * (1 - hit), Math.cos(t * 80) * 10 * (1 - hit));
  const [, s2] = [TL.scenes.s1, TL.scenes.s2];
  if (t < s2[0]) S.scene1(ctx, t, Q);
  else if (t < TL.scenes.s3[0]) S.scene2(ctx, t, Q);
  else if (t < TL.scenes.s4[0]) S.scene3(ctx, t, Q);
  else {
    const fade = 1 - prog(t, TL.scenes.s4[0], 0.22);
    if (fade > 0) {
      ctx.save();
      ctx.globalAlpha = fade;
      S.lessonHeadline(ctx, t, Q);
      ctx.restore();
    }
    S.scene4(ctx, t, Q, storyCopies());
  }
  ctx.restore();
  glitch(t);
  wipe(t, TL.scenes.s2[0]);
  wipe(t, TL.scenes.s3[0]);
  if (captions) subtitles(t);
}

function savePng(canvas, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, canvas.toBuffer('image/png'));
}

async function video(out) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const frames = Math.round(TL.duration * FPS);
  const ff = spawn(FFMPEG, [
    '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-profile:v', 'high', '-level', '4.2',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
    '-movflags', '+faststart', out,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => ff.on('close', (code) => (code ? reject(new Error(`ffmpeg ${code}`)) : resolve())));
  for (let f = 0; f < frames; f++) {
    drawFrame(f / FPS);
    const ok = ff.stdin.write(Buffer.from(main.data()));
    if (!ok) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 90 === 0) process.stdout.write(`frame ${f}/${frames}\n`);
  }
  ff.stdin.end();
  await done;
  console.log(`wrote ${out}: ${frames} frames`);
}

function stills(dir, times) {
  for (const t of times) {
    drawFrame(t);
    savePng(main, path.join(dir, `t${t.toFixed(2).padStart(5, '0')}.png`));
  }
}

function sheet(out, times, cols = 4) {
  const tw = 405, th = 720, gap = 12;
  const rows = Math.ceil(times.length / cols);
  const c = createCanvas(cols * tw + (cols + 1) * gap, rows * (th + 40) + (rows + 1) * gap);
  const x = c.getContext('2d');
  x.fillStyle = '#FFFFFF';
  x.fillRect(0, 0, c.width, c.height);
  times.forEach((t, i) => {
    drawFrame(t);
    const px = gap + (i % cols) * (tw + gap), py = gap + Math.floor(i / cols) * (th + 40 + gap);
    x.drawImage(main, px, py, tw, th);
    x.fillStyle = '#000';
    x.font = '28px HSBold';
    x.fillText(`t = ${t.toFixed(2)} s`, px + 8, py + th + 30);
  });
  savePng(c, out);
}

// first_frame.png is the exact opening frame; thumbnail.png is the wedding moment without captions
function covers(dir) {
  drawFrame(0);
  savePng(main, path.join(dir, 'first_frame.png'));
  drawFrame(Q.wedding + 0.8, { captions: false, shift: 170 });
  savePng(main, path.join(dir, 'thumbnail.png'));
}

function assets(dir) {
  const one = (name, w, h, fn) => {
    const c = createCanvas(w, h);
    fn(c.getContext('2d'));
    savePng(c, path.join(dir, `${name}.png`));
  };
  one('chip', 800, 800, (x) => A.chip(x, 400, 400, 480, 0.4));
  one('agent', 600, 700, (x) => A.robot(x, 300, 300, 300, 0.3, { mood: 'calm' }));
  one('agent-music', 600, 700, (x) => A.robot(x, 300, 300, 300, 0.3, { acc: 'phones', mood: 'happy', armL: -0.7 }));
  one('agent-poet', 600, 700, (x) => A.robot(x, 300, 300, 300, 0.3, { acc: 'paper', mood: 'happy', armR: -0.35 }));
  one('agent-groom', 600, 700, (x) => A.robot(x, 300, 300, 300, 0.3, { acc: 'bowtie', mood: 'happy', armL: -0.55, armR: 0.3 }));
  one('agent-bride', 600, 700, (x) => A.robot(x, 300, 300, 300, 0.3, { acc: 'veil', mood: 'happy', armL: 0.3, armR: -0.55 }));
  one('wedding-arch', 800, 800, (x) => { A.arch(x, 400, 760, 300, 360, 1.0, 1, 20); A.rings(x, 400, 190, 150); });
  one('music-notes', 500, 360, (x) => { A.note(x, 150, 180, 200, C.amber, true); A.note(x, 380, 180, 200, C.cyan); });
  one('poem', 420, 420, (x) => { A.paper(x, 90, 60, 220, 290, 1); A.quill(x, 290, 230, 220); });
  one('lamp', 640, 640, (x) => A.lamp(x, 260, 600, 520, 0, false));
  one('story-room', 976, 700, (x) => { x.translate(-52, -528); S.storyRoom(x, Q.toPhone - 0.02, Q); });
  one('product-jar', 420, 440, (x) => A.jar(x, 210, 420, 400));
  one('product-bag', 440, 420, (x) => A.bag(x, 220, 390, 440));
  one('comment-icon', 420, 420, (x) => A.commentIcon(x, 210, 210, 140));
  one('book', 300, 260, (x) => A.openBook(x, 150, 130, 220, C.amber));
}

const [, , mode, out, ...rest] = process.argv;
const times = rest.map(Number);
(async () => {
  if (mode === 'video') await video(out);
  else if (mode === 'stills') stills(out, times);
  else if (mode === 'sheet') sheet(out, times);
  else if (mode === 'assets') assets(out);
  else if (mode === 'covers') covers(out);
  else console.log('usage: render.js video|stills|sheet|assets|covers <out> [times...]');
})();
