// Small viewer for the finished Short: player, download and copy-ready title/description.
//   npm run view   → http://0.0.0.0:4173
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION } from '../src/timeline.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VIDEO = path.join(ROOT, 'output', 'coke-short.mp4');
const POSTER = path.join(ROOT, 'output', 'poster.jpg');
const PORT = Number(process.env.PORT || 4173);

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function uploadText() {
  const [head, description = ''] = readFileSync(path.join(ROOT, 'upload.txt'), 'utf8').split('ডেসক্রিপশন:');
  return { title: head.replace('টাইটেল:', '').trim(), description: description.trim() };
}

function page() {
  const { title, description } = uploadText();
  const version = Math.floor(statSync(VIDEO).mtimeMs);
  return `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Short ভিউয়ার</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #0b0d1c; color: #eef0ff; font: 16px/1.55 system-ui, "Noto Sans Bengali", sans-serif; }
  main { max-width: 440px; margin: 0 auto; padding: 14px 14px 40px; }
  video { display: block; width: 100%; max-height: 82vh; aspect-ratio: 9 / 16; margin: 0 auto; background: #000; border-radius: 14px; }
  .meta { color: #9aa3cc; font-size: 14px; text-align: center; margin: 8px 0 14px; }
  .btn { display: block; width: 100%; border: 0; border-radius: 10px; padding: 12px; font: inherit; font-weight: 700; text-align: center; text-decoration: none; cursor: pointer; }
  .primary { background: #ffd60a; color: #111326; }
  section { margin-top: 18px; background: #161a33; border-radius: 12px; padding: 12px; }
  h2 { margin: 0 0 6px; font-size: 14px; color: #9aa3cc; }
  textarea { width: 100%; background: transparent; color: inherit; border: 0; resize: none; font: inherit; }
  .copy { background: #2a3060; color: #eef0ff; margin-top: 8px; padding: 9px; }
</style>
</head>
<body>
<main>
  <video src="video.mp4?v=${version}" poster="poster.jpg?v=${version}" controls loop playsinline preload="auto"></video>
  <p class="meta">${DURATION.toFixed(1).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d])} সেকেন্ড · ১০৮০×১৯২০ · ৬০ fps · সাউন্ড অন রাখুন</p>
  <a class="btn primary" href="download" download="coke-short.mp4">⬇ ভিডিও ডাউনলোড করুন</a>
  <section>
    <h2>টাইটেল</h2>
    <textarea id="t" rows="3" readonly>${esc(title)}</textarea>
    <button class="btn copy" data-for="t">টাইটেল কপি করুন</button>
  </section>
  <section>
    <h2>ডেসক্রিপশন</h2>
    <textarea id="d" rows="14" readonly>${esc(description)}</textarea>
    <button class="btn copy" data-for="d">ডেসক্রিপশন কপি করুন</button>
  </section>
</main>
<script>
  for (const button of document.querySelectorAll('.copy')) {
    button.addEventListener('click', async () => {
      const box = document.getElementById(button.dataset.for);
      const label = button.textContent;
      let ok = false;
      try { await navigator.clipboard.writeText(box.value); ok = true; }
      catch { box.select(); ok = document.execCommand('copy'); }
      button.textContent = ok ? '✓ কপি হয়েছে' : 'লেখাটি চেপে ধরে কপি করুন';
      setTimeout(() => { button.textContent = label; }, 1800);
    });
  }
</script>
</body>
</html>`;
}

/** Serves a file with HTTP Range support, which phone browsers need to play video. */
function sendFile(req, res, file, type, extra = {}) {
  const { size } = statSync(file);
  const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache', ...extra };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  let start = 0;
  let end = size - 1;
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(Number(range[2]), size - 1);
    } else {
      start = Math.max(0, size - Number(range[2]));
    }
    if (start >= size || start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` });
      return res.end();
    }
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
  } else {
    res.writeHead(200, { ...headers, 'Content-Length': size });
  }
  if (req.method === 'HEAD') return res.end();
  createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
}

createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    return res.end(page());
  }
  if (pathname === '/video.mp4') return sendFile(req, res, VIDEO, 'video/mp4');
  if (pathname === '/download') {
    return sendFile(req, res, VIDEO, 'video/mp4', { 'Content-Disposition': 'attachment; filename="coke-short.mp4"' });
  }
  if (pathname === '/poster.jpg' && existsSync(POSTER)) return sendFile(req, res, POSTER, 'image/jpeg');
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('not found');
}).listen(PORT, '0.0.0.0', () => console.log(`viewer on http://0.0.0.0:${PORT}`));
