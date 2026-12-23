// Renders the video frames and pipes them to ffmpeg.
//   node src/render.mjs                        → build/video.mp4
//   node src/render.mjs --still 0,1.5,3.3      → build/stills/t-*.png
//   node src/render.mjs --sheet 0,1.5,3.3      → build/sheet.png (contact sheet)
//   SAFE=1 …                                   → also draw the Shorts safe area
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { W, H, FPS, createCanvas } from './kit.mjs';
import { drawBackground, drawScenes, drawOverlay, samples } from './scenes.mjs';
import { DURATION, DRAFT, lines, sfx, music, cue } from './timeline.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(ROOT, 'build');
mkdirSync(BUILD, { recursive: true });

const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
const sample = createCanvas(W, H);
const sx = sample.getContext('2d');

function frame(t) {
  const n = samples(t);
  if (n === 1) {
    drawBackground(ctx, t);
    drawScenes(ctx, t);
  } else {
    // average several instants across a 180° shutter
    for (let i = 0; i < n; i++) {
      const ti = Math.max(0, t + ((i / (n - 1) - 0.5) * 0.5) / FPS);
      drawBackground(sx, ti);
      drawScenes(sx, ti);
      ctx.globalAlpha = 1 / (i + 1);
      ctx.drawImage(sample, 0, 0);
    }
    ctx.globalAlpha = 1;
  }
  drawOverlay(ctx, t);
}

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1].split(',').map(Number) : null;
};

const stills = arg('--still');
const sheet = arg('--sheet');
if (stills) {
  const dir = path.join(BUILD, 'stills');
  mkdirSync(dir, { recursive: true });
  for (const t of stills) {
    frame(t);
    writeFileSync(path.join(dir, `t-${t.toFixed(2)}.png`), canvas.toBuffer('image/png'));
  }
} else if (sheet) {
  const cols = Math.min(6, sheet.length);
  const cw = 360;
  const ch = 640;
  const out = createCanvas(cols * (cw + 8), Math.ceil(sheet.length / cols) * (ch + 34));
  const o = out.getContext('2d');
  o.fillStyle = '#777';
  o.fillRect(0, 0, out.width, out.height);
  sheet.forEach((t, i) => {
    frame(t);
    const x = (i % cols) * (cw + 8);
    const y = Math.floor(i / cols) * (ch + 34);
    o.drawImage(canvas, x, y, cw, ch);
    o.fillStyle = '#000';
    o.font = '24px AnekB';
    o.fillText(`${t.toFixed(2)} s`, x + 6, y + ch + 25);
  });
  writeFileSync(path.join(BUILD, 'sheet.png'), out.toBuffer('image/png'));
} else {
  writeFileSync(path.join(BUILD, 'events.json'), JSON.stringify({
    duration: DURATION,
    draft: DRAFT,
    voice: lines.filter((l) => l.file).map((l) => ({ file: l.file, start: l.start, end: l.end })),
    spoken: lines.map((l) => ({ start: l.start, end: l.end })),
    sfx,
    music,
    hush: cue.yours,
  }, null, 1));
  const ffmpeg = process.env.FFMPEG || execFileSync('python3', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())']).toString().trim();
  const out = path.join(BUILD, 'video.mp4');
  const ff = spawn(ffmpeg, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-profile:v', 'high',
    out,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = Math.round(DURATION * FPS);
  const started = Date.now();
  for (let f = 0; f < frames; f++) {
    frame(f / FPS);
    if (!ff.stdin.write(canvas.data())) await once(ff.stdin, 'drain');
    if (f % 240 === 0) console.log(`frame ${f}/${frames}  ${((Date.now() - started) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  const [code] = await once(ff, 'close');
  if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  console.log(`video: ${out} (${DURATION.toFixed(2)}s, ${frames} frames, ${((Date.now() - started) / 1000).toFixed(0)}s)`);
}
