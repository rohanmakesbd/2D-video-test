// Renders the video frames and pipes them to ffmpeg.
//   node src/render.mjs                      → build/video.mp4
//   node src/render.mjs --still 0,1.5,3.3    → build/stills/t-*.png
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { W, H, FPS, createCanvas } from './kit.mjs';
import { drawScene, drawOverlay, samples } from './scenes.mjs';
import { DURATION, lines, sfx, music, cue } from './timeline.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(ROOT, 'build');
mkdirSync(BUILD, { recursive: true });

const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
const layer = createCanvas(W, H);
const lx = layer.getContext('2d');

function frame(t) {
  const n = samples(t);
  if (n === 1) {
    drawScene(ctx, t);
  } else {
    // average several instants across a 180° shutter
    for (let i = 0; i < n; i++) {
      lx.clearRect(0, 0, W, H);
      drawScene(lx, t + ((i / (n - 1) - 0.5) * 0.5) / FPS);
      ctx.globalAlpha = 1 / (i + 1);
      ctx.drawImage(layer, 0, 0);
    }
    ctx.globalAlpha = 1;
  }
  drawOverlay(ctx, t);
}

const stillArg = process.argv.indexOf('--still');
if (stillArg > -1) {
  const dir = path.join(BUILD, 'stills');
  mkdirSync(dir, { recursive: true });
  for (const t of process.argv[stillArg + 1].split(',').map(Number)) {
    frame(t);
    writeFileSync(path.join(dir, `t-${t.toFixed(2)}.png`), canvas.toBuffer('image/png'));
  }
} else {
  writeFileSync(path.join(BUILD, 'events.json'), JSON.stringify({
    duration: DURATION,
    voice: lines.map((l) => ({ file: l.file, start: l.start })),
    sfx,
    music,
    stop: cue.company - 0.02,
  }, null, 1));
  const ffmpeg = process.env.FFMPEG || execFileSync('python3', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())']).toString().trim();
  const out = path.join(BUILD, 'video.mp4');
  const ff = spawn(ffmpeg, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-profile:v', 'high',
    out,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = Math.round(DURATION * FPS);
  const started = Date.now();
  for (let f = 0; f < frames; f++) {
    frame(f / FPS);
    if (!ff.stdin.write(canvas.data())) await once(ff.stdin, 'drain');
    if (f % 120 === 0) console.log(`frame ${f}/${frames}  ${((Date.now() - started) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  const [code] = await once(ff, 'close');
  if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  console.log(`video: ${out} (${DURATION}s, ${frames} frames, ${((Date.now() - started) / 1000).toFixed(0)}s)`);
}
