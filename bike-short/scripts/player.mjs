// One viewer for the finished Short: player, sync inspector, chapter jumps,
// timeline strip with the voice lines, and the upload text ready to copy.
//   npm run view   → http://0.0.0.0:4173
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, lines, captions, sfx, cue } from '../src/timeline.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VIDEO = path.join(ROOT, 'output', 'bike-short.mp4');
const AUDIO = path.join(ROOT, 'build', 'audio.wav');
const PORT = Number(process.env.PORT || 4173);
const FPS = 60;

/** 600 peak values from the mixed soundtrack, for the strip under the player. */
function waveform(buckets = 600) {
  if (!existsSync(AUDIO)) return [];
  const buf = readFileSync(AUDIO);
  const at = (tag) => buf.indexOf(Buffer.from(tag));
  const fmt = at('fmt ');
  const channels = buf.readUInt16LE(fmt + 10);
  const bits = buf.readUInt16LE(fmt + 22);
  let i = at('data') + 8;
  const width = bits / 8;
  const step = Math.max(1, Math.floor((buf.length - i) / (width * channels) / buckets));
  const peaks = [];
  let loudest = 1e-6;
  for (let b = 0; b < buckets; b++) {
    let peak = 0;
    for (let s = 0; s < step; s++) {
      const p = i + (b * step + s) * width * channels;
      if (p + width > buf.length) break;
      const v = width === 3 ? buf.readIntLE(p, 3) / 8388608 : buf.readInt16LE(p) / 32768;
      peak = Math.max(peak, Math.abs(v));
    }
    peaks.push(peak);
    loudest = Math.max(loudest, peak);
  }
  return peaks.map((p) => +(p / loudest).toFixed(3));
}

function uploadText() {
  const raw = readFileSync(path.join(ROOT, 'upload.txt'), 'utf8');
  const clean = (s) => s.replace(/^\s*টাইটেল:\s*/, '').replace(/^ডেসক্রিপশন:\s*/m, '').trim();
  const parts = raw.split(/পিন করা কমেন্ট:/);
  const head = parts[0].split(/ডেসক্রিপশন:/);
  return {
    title: clean(head[0]),
    description: (head[1] || '').trim(),
    pinned: (parts[1] || '').trim(),
  };
}

function data() {
  return {
    duration: DURATION,
    fps: FPS,
    safe: { top: 288, bottom: 672, right: 192, left: 48 },
    lines: lines.map((l, i) => ({
      index: i + 1,
      start: +l.start.toFixed(3),
      end: +l.end.toFixed(3),
      words: l.words.map((w) => ({ text: w.text, start: +w.start.toFixed(3), end: +w.end.toFixed(3) })),
    })),
    captions: captions.map((c) => ({
      from: +c.from.toFixed(3),
      to: +c.to.toFixed(3),
      words: c.words.map((w) => ({ text: w.text, start: +w.start.toFixed(3) })),
    })),
    sfx: sfx.map((s) => ({ t: s.t, name: s.name })),
    cues: Object.entries(cue).map(([name, t]) => ({ name, t: +t.toFixed(3) })),
    waveform: waveform(),
    upload: uploadText(),
    version: Math.floor(statSync(VIDEO).mtimeMs),
  };
}

const page = () => `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>বাইক শর্ট — ভিউয়ার</title>
<style>
  :root { --ink:#0b0d1c; --panel:#161a33; --line:#262b4d; --text:#eef0ff; --soft:#9aa3cc; --accent:#ffd60a; --ok:#5f9c9d; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--ink); color:var(--text); font:15px/1.5 system-ui,"Noto Sans Bengali",sans-serif; }
  main { max-width:1120px; margin:0 auto; padding:16px; display:grid; gap:16px; grid-template-columns:minmax(280px,420px) 1fr; align-items:start; }
  @media (max-width:860px) { main { grid-template-columns:1fr; } }
  .stage { position:relative; }
  video { display:block; width:100%; aspect-ratio:9/16; max-height:80vh; background:#000; border-radius:14px; }
  .safe { position:absolute; inset:0; border-radius:14px; pointer-events:none; display:none; }
  .safe.on { display:block; }
  .safe i { position:absolute; background:rgba(255,214,10,.16); border:1px solid rgba(255,214,10,.55); }
  .muted { position:absolute; left:50%; top:14px; transform:translateX(-50%); background:rgba(11,13,28,.86); color:#ffd60a; border:1px solid rgba(255,214,10,.5); border-radius:999px; padding:6px 12px; font-size:13px; display:none; pointer-events:none; }
  .muted.on { display:block; }
  .bars { display:flex; gap:8px; margin-top:10px; flex-wrap:wrap; }
  button, .btn { border:0; border-radius:10px; padding:9px 12px; font:inherit; font-weight:600; background:#232849; color:var(--text); cursor:pointer; }
  button:hover { background:#2c335c; }
  button.on { background:var(--accent); color:#111326; }
  .grow { flex:1; }
  .card { background:var(--panel); border-radius:14px; padding:14px; }
  .card + .card { margin-top:14px; }
  h2 { margin:0 0 10px; font-size:13px; letter-spacing:.04em; text-transform:uppercase; color:var(--soft); font-weight:700; }
  .mono { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-variant-numeric:tabular-nums; }
  .now { display:flex; gap:14px; align-items:baseline; flex-wrap:wrap; }
  .now b { font-size:26px; }
  .cap { font-size:20px; margin:10px 0 4px; min-height:28px; }
  .cap span { opacity:.42; transition:opacity .08s, color .08s; }
  .cap span.live { opacity:1; color:var(--accent); }
  .small { color:var(--soft); font-size:13px; }
  .strip { position:relative; height:96px; margin-top:8px; border-radius:10px; background:#101431; overflow:hidden; cursor:pointer; }
  .strip .wave { position:absolute; inset:26px 0 10px; display:flex; align-items:center; gap:1px; }
  .strip .wave i { flex:1; background:#39406b; border-radius:1px; }
  .strip .ln { position:absolute; top:0; height:26px; background:rgba(95,156,157,.28); border-left:1px solid #5f9c9d; }
  .strip .ln b { position:absolute; top:3px; left:4px; font-size:11px; color:#bfe3e2; font-weight:600; }
  .strip .cue { position:absolute; width:1px; background:#ffd60a; opacity:.5; bottom:6px; }
  .strip .head { position:absolute; top:0; bottom:0; width:2px; background:#fff; }
  .chips { display:flex; gap:8px; flex-wrap:wrap; }
  .chip { background:#20264a; border-radius:999px; padding:6px 11px; font-size:13px; cursor:pointer; border:1px solid transparent; }
  .chip:hover { border-color:var(--accent); }
  .chip.live { background:var(--accent); color:#111326; font-weight:700; }
  textarea { width:100%; background:#101431; color:var(--text); border:1px solid var(--line); border-radius:10px; padding:10px; font:inherit; resize:vertical; }
  .row { display:flex; gap:8px; align-items:center; margin-top:8px; }
  .ok { color:#8fd39a; }
  a { color:var(--accent); }
</style>
</head>
<body>
<main>
  <section>
    <div class="stage">
      <video id="v" src="/video.mp4?${'{VER}'}" playsinline preload="auto" loop></video>
      <div class="muted" id="muted">শব্দ বন্ধ — নিচের 🔊 বাটনে চাপ দিন</div>
      <div class="safe" id="safe"><i id="sTop"></i><i id="sBottom"></i><i id="sRight"></i><i id="sLeft"></i></div>
    </div>
    <div class="bars">
      <button id="play" class="grow">চালাও</button>
      <button id="back">−১ ফ্রেম</button>
      <button id="fwd">+১ ফ্রেম</button>
      <button id="sound" class="on">🔊 শব্দ</button>
      <button id="speed">১×</button>
      <button id="safeBtn">সেফ এরিয়া</button>
      <button id="restart">⟲</button>
      <a class="btn" href="/video.mp4" download>ডাউনলোড</a>
    </div>
    <p class="small" style="margin:10px 2px 0">ভিডিওতে ক্লিক করলেও চলবে/থামবে। স্পেস = চালাও, ← → = ফ্রেম, Shift+← → = ১ সেকেন্ড।</p>
  </section>

  <section>
    <div class="card">
      <h2>এখন যা শোনা যাচ্ছে</h2>
      <div class="now">
        <b class="mono" id="clock">০.০০</b>
        <span class="small" id="frame">ফ্রেম ০ / ০</span>
        <span class="small" id="lineName">লাইন —</span>
      </div>
      <div class="cap" id="cap">—</div>
      <div class="small" id="sfx">শব্দ: —</div>
    </div>

    <div class="card">
      <h2>সময়রেখা — লাইন ও কিউ</h2>
      <div class="strip" id="strip">
        <div class="wave" id="wave"></div>
      </div>
      <div class="chips" id="chapters" style="margin-top:10px"></div>
    </div>

    <div class="card">
      <h2>আপলোডের লেখা</h2>
      <label class="small">টাইটেল</label>
      <textarea id="title" rows="2"></textarea>
      <div class="row"><button data-copy="title">কপি</button><span class="small ok" id="tMsg"></span></div>
      <label class="small" style="display:block;margin-top:10px">ডেসক্রিপশন</label>
      <textarea id="desc" rows="6"></textarea>
      <div class="row"><button data-copy="desc">কপি</button><span class="small ok" id="dMsg"></span></div>
      <label class="small" style="display:block;margin-top:10px">পিন করা কমেন্ট</label>
      <textarea id="pin" rows="3"></textarea>
      <div class="row"><button data-copy="pin">কপি</button><span class="small ok" id="pMsg"></span></div>
    </div>
  </section>
</main>
<script>
const D = ${'{D}'};
const v = document.getElementById('v');
const bn = (n, d = 0) => n.toLocaleString('bn-BD', { minimumFractionDigits: d, maximumFractionDigits: d });
const clock = document.getElementById('clock');
const frameEl = document.getElementById('frame');
const capEl = document.getElementById('cap');
const sfxEl = document.getElementById('sfx');
const lineName = document.getElementById('lineName');
const playBtn = document.getElementById('play');

// waveform + line spans + cues
const wave = document.getElementById('wave');
if (D.waveform.length) {
  D.waveform.forEach((p) => {
    const b = document.createElement('i');
    b.style.height = Math.max(2, Math.round(p * 60)) + 'px';
    wave.append(b);
  });
}
const strip = document.getElementById('strip');
const pos = (t) => (t / D.duration) * 100 + '%';
D.lines.forEach((l) => {
  const d = document.createElement('div');
  d.className = 'ln';
  d.style.left = pos(l.start);
  d.style.width = pos(l.end - l.start);
  d.innerHTML = '<b>' + bn(l.index) + '</b>';
  strip.append(d);
});
D.cues.forEach((c) => {
  const d = document.createElement('div');
  d.className = 'cue';
  d.style.left = pos(c.t);
  d.title = c.name + ' ' + c.t.toFixed(2) + 's';
  strip.append(d);
});
const head = document.createElement('div');
head.className = 'head';
strip.append(head);
strip.addEventListener('click', (e) => {
  const r = strip.getBoundingClientRect();
  v.currentTime = Math.min(D.duration, Math.max(0, ((e.clientX - r.left) / r.width) * D.duration));
});

// chapters
const chapters = document.getElementById('chapters');
const lineNames = ['১. হুক', '২. দোকানের দাবি', '৩. বুস্ট প্যানেল', '৪. দায় কার', '৫. কী করবেন', '৬. প্রশ্ন'];
D.lines.forEach((l) => {
  const b = document.createElement('button');
  b.className = 'chip';
  b.textContent = lineNames[l.index - 1] || 'লাইন ' + bn(l.index);
  b.onclick = () => { v.currentTime = Math.max(0, l.start - 0.05); start(); };
  l.el = b;
  chapters.append(b);
});

// safe area
const safe = document.getElementById('safe');
const sTop = document.getElementById('sTop'), sBottom = document.getElementById('sBottom');
const sRight = document.getElementById('sRight'), sLeft = document.getElementById('sLeft');
function drawSafe() {
  const w = safe.clientWidth, h = safe.clientHeight;
  const sx = w / 1080, sy = h / 1920;
  sTop.style.cssText = 'left:0;top:0;width:100%;height:' + D.safe.top * sy + 'px';
  sBottom.style.cssText = 'left:0;bottom:0;width:100%;height:' + D.safe.bottom * sy + 'px';
  sRight.style.cssText = 'right:0;top:0;height:100%;width:' + D.safe.right * sx + 'px';
  sLeft.style.cssText = 'left:0;top:0;height:100%;width:' + D.safe.left * sx + 'px';
}
addEventListener('resize', drawSafe);

// sound
const soundBtn = document.getElementById('sound');
const mutedBadge = document.getElementById('muted');
function paintSound() {
  soundBtn.textContent = v.muted || v.volume === 0 ? '🔇 শব্দ বন্ধ' : '🔊 শব্দ';
  soundBtn.classList.toggle('on', !v.muted && v.volume > 0);
  mutedBadge.classList.toggle('on', v.muted || v.volume === 0);
}
soundBtn.onclick = () => { v.muted = !v.muted; if (!v.muted) v.volume = 1; paintSound(); };
v.onvolumechange = paintSound;
v.muted = false;
v.volume = 1;
paintSound();

// controls
function start() {
  soundBtn.blur();
  const p = v.play();
  if (p && p.catch) {
    p.catch(() => {
      // the browser refused sound without a gesture: play muted and say so
      v.muted = true;
      paintSound();
      v.play().catch(() => {});
    });
  }
}
const toggle = () => { v.paused ? start() : v.pause(); };
playBtn.onclick = toggle;
v.onclick = toggle;
v.onplay = () => { playBtn.textContent = 'থামাও'; };
v.onpause = () => { playBtn.textContent = 'চালাও'; };
document.getElementById('restart').onclick = () => { v.currentTime = 0; start(); };
const step = (n) => { v.pause(); v.currentTime = Math.min(D.duration, Math.max(0, v.currentTime + n / D.fps)); };
document.getElementById('back').onclick = () => step(-1);
document.getElementById('fwd').onclick = () => step(1);
const speedBtn = document.getElementById('speed');
speedBtn.onclick = () => { v.playbackRate = v.playbackRate === 1 ? 0.5 : 1; speedBtn.textContent = v.playbackRate === 1 ? '১×' : '০.৫×'; speedBtn.classList.toggle('on', v.playbackRate !== 1); };
const safeBtn = document.getElementById('safeBtn');
safeBtn.onclick = () => { safe.classList.toggle('on'); safeBtn.classList.toggle('on'); drawSafe(); };

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'TEXTAREA') return;
  if (e.code === 'Space') { e.preventDefault(); toggle(); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); step(e.shiftKey ? -D.fps : -1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); step(e.shiftKey ? D.fps : 1); }
});

// upload text
document.getElementById('title').value = D.upload.title;
document.getElementById('desc').value = D.upload.description;
document.getElementById('pin').value = D.upload.pinned;
document.querySelectorAll('[data-copy]').forEach((b) => {
  b.onclick = async () => {
    const el = document.getElementById(b.dataset.copy);
    await navigator.clipboard.writeText(el.value);
    const msg = document.getElementById(b.dataset.copy === 'title' ? 'tMsg' : b.dataset.copy === 'desc' ? 'dMsg' : 'pMsg');
    msg.textContent = 'কপি হয়েছে';
    setTimeout(() => (msg.textContent = ''), 1400);
  };
});

// live sync readout
function tick() {
  const t = v.currentTime;
  clock.textContent = bn(t, 2);
  frameEl.textContent = 'ফ্রেম ' + bn(Math.round(t * D.fps)) + ' / ' + bn(Math.round(D.duration * D.fps));
  head.style.left = pos(t);
  const line = D.lines.find((l) => t >= l.start - 0.02 && t <= l.end + 0.02);
  lineName.textContent = line ? 'লাইন ' + bn(line.index) : 'লাইন —';
  D.lines.forEach((l) => l.el.classList.toggle('live', l === line));
  const cap = D.captions.find((c) => t >= c.from && t < c.to);
  if (cap) {
    capEl.innerHTML = cap.words.map((w) => '<span class="' + (t >= w.start ? 'live' : '') + '">' + w.text + '</span>').join(' ');
  } else if (line) {
    capEl.textContent = line.words.map((w) => w.text).join(' ');
  } else {
    capEl.textContent = '—';
  }
  const s = D.sfx.filter((x) => x.t <= t).pop();
  sfxEl.textContent = s && t - s.t < 1.2 ? 'শব্দ: ' + s.name + ' (' + s.t.toFixed(2) + 's)' : 'শব্দ: —';
  requestAnimationFrame(tick);
}
tick();
</script>
</body>
</html>`;

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/video.mp4') {
    if (!existsSync(VIDEO)) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('output/bike-short.mp4 নেই — আগে npm run build চালান');
    }
    const size = statSync(VIDEO).size;
    const range = req.headers.range;
    const type = 'video/mp4';
    if (range) {
      const [a, b] = range.replace('bytes=', '').split('-');
      const start = Number(a) || 0;
      const end = b ? Math.min(Number(b), size - 1) : size - 1;
      res.writeHead(206, {
        'content-type': type,
        'content-range': `bytes ${start}-${end}/${size}`,
        'accept-ranges': 'bytes',
        'content-length': end - start + 1,
      });
      return createReadStream(VIDEO, { start, end }).pipe(res);
    }
    res.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': size });
    return createReadStream(VIDEO).pipe(res);
  }
  if (url.pathname === '/data.json') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify(data()));
  }
  const d = data();
  const html = page().replace('{VER}', String(d.version)).replace('{D}', JSON.stringify(d));
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(html);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`viewer: http://0.0.0.0:${PORT}  (${DURATION.toFixed(2)} s)`);
});
