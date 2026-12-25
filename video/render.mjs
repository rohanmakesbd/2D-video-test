// 2D renderer for the ChatGPT Ads Short. Draws 6 scenes, pipes raw frames to ffmpeg.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { spawn } from 'node:child_process'
import fs from 'node:fs'

GlobalFonts.registerFromPath('../fonts/NotoSansBengali.ttf', 'BN')
GlobalFonts.registerFromPath('../fonts/NotoSans.ttf', 'EN')

const W = 1080, H = 1920, FPS = 60
const canvas = createCanvas(W, H)
const ctx = canvas.getContext('2d')
const tl = JSON.parse(fs.readFileSync('timeline.json'))
const DUR = tl.duration
const LINES = tl.lines

const C = {
  bg: '#07090D', bg2: '#101720', card: '#141B24', card2: '#1B2530',
  line: '#243040', text: '#F5F8FB', muted: '#8B98AA', dim: '#5C6B7E',
  green: '#12A87C', green2: '#3BE0A8', amber: '#F0B429', red: '#E5484D',
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const outCubic = t => 1 - Math.pow(1 - t, 3)
const outBack = t => 1 + 1.9 * Math.pow(t - 1, 3) + 0.9 * Math.pow(t - 1, 2)
const inOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
// progress of t through [a,b]
const p = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a))

function rrect(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr)
  ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h)
  ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr)
  ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y)
  ctx.closePath()
}
function shadow(blur, color = 'rgba(0,0,0,0.55)', dy = 18) {
  ctx.shadowColor = color; ctx.shadowBlur = blur; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = dy
}
const noShadow = () => { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0 }

function font(size, weight = 700, latin = false) { ctx.font = `${weight} ${size}px ${latin ? 'EN' : 'BN'}` }
function text(str, x, y, size, { color = C.text, weight = 700, align = 'left', latin = false, alpha = 1, sp = 0 } = {}) {
  font(size, weight, latin)
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  if (sp) {
    let cx = x
    if (align === 'center') { const w = ctx.measureText(str).width + sp * (str.length - 1); cx = x - w / 2; ctx.textAlign = 'left' }
    for (const ch of str) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + sp }
  } else ctx.fillText(str, x, y)
  ctx.globalAlpha = 1
  ctx.textAlign = 'left'
  return ctx.measureText(str).width
}
function measure(str, size, weight = 700, latin = false) { font(size, weight, latin); return ctx.measureText(str).width }

function wrap(str, maxW, size, weight = 700) {
  const words = str.split(' ')
  const lines = []; let cur = ''
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w
    if (measure(test, size, weight) > maxW && cur) { lines.push(cur); cur = w }
    else cur = test
  }
  if (cur) lines.push(cur)
  return lines
}
function para(str, x, y, maxW, size, lh, opts = {}) {
  const lines = wrap(str, maxW, size, opts.weight ?? 700)
  lines.forEach((ln, i) => text(ln, x, y + i * lh, size, opts))
  return y + (lines.length - 1) * lh
}
function pill(label, x, y, { size = 34, fg = C.text, bg = C.card2, border = null, padX = 30, padY = 18, weight = 700, alpha = 1, latin = false, dot = null } = {}) {
  font(size, weight, latin)
  const tw = ctx.measureText(label).width
  const h = size + padY * 2
  const w = tw + padX * 2 + (dot ? size * 0.9 : 0)
  ctx.globalAlpha = alpha
  rrect(x, y, w, h, h / 2)
  ctx.fillStyle = bg; ctx.fill()
  if (border) { ctx.strokeStyle = border; ctx.lineWidth = 2.5; ctx.stroke() }
  noShadow()
  let tx = x + padX
  if (dot) { ctx.beginPath(); ctx.arc(tx + size * 0.28, y + h / 2, size * 0.28, 0, 7); ctx.fillStyle = dot; ctx.fill(); tx += size * 0.9 }
  ctx.fillStyle = fg; ctx.textBaseline = 'middle'
  font(size, weight, latin)
  ctx.fillText(label, tx, y + h / 2 + 2)
  ctx.textBaseline = 'alphabetic'
  ctx.globalAlpha = 1
  return w
}
function bar(x, y, w, h, color = C.line, r = null) { rrect(x, y, w, h, r ?? h / 2); ctx.fillStyle = color; ctx.fill() }

function background(t) {
  const g = ctx.createLinearGradient(0, 0, W * 0.4, H)
  g.addColorStop(0, C.bg); g.addColorStop(0.55, C.bg2); g.addColorStop(1, C.bg)
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  // soft glow that drifts
  const gx = W * (0.3 + 0.1 * Math.sin(t * 0.5)), gy = H * (0.22 + 0.04 * Math.cos(t * 0.4))
  const rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, 720)
  rg.addColorStop(0, 'rgba(18,168,124,0.16)'); rg.addColorStop(1, 'rgba(18,168,124,0)')
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H)
  // dot grid
  ctx.fillStyle = 'rgba(255,255,255,0.035)'
  for (let y = 120; y < H; y += 64) for (let x = 72; x < W - 40; x += 64) { ctx.beginPath(); ctx.arc(x, y, 1.7, 0, 7); ctx.fill() }
  // bottom vignette
  const vg = ctx.createLinearGradient(0, H - 420, 0, H)
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)')
  ctx.fillStyle = vg; ctx.fillRect(0, H - 420, W, 420)
}
function header(t) {
  // progress bar
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(0, 0, W, 8)
  const g = ctx.createLinearGradient(0, 0, W, 0)
  g.addColorStop(0, C.green); g.addColorStop(1, C.green2)
  ctx.fillStyle = g; ctx.fillRect(0, 0, W * clamp(t / DUR), 8)
  ctx.beginPath(); ctx.arc(96, 112, 9, 0, 7); ctx.fillStyle = C.green2; ctx.fill()
  text('ChatGPT Ads', 120, 123, 30, { color: C.muted, weight: 500, latin: true })
}
function fadeIn(t, at, len = 0.35) { return outCubic(p(t, at, at + len)) }
function slideY(prog, dist) { return (1 - prog) * dist }

/* ---------------------------------- scenes --------------------------------- */

function sceneHook(t) {
  const a1 = fadeIn(t, 0.0, 0.3)
  ctx.globalAlpha = a1
  text('ফেসবুকে বিজ্ঞাপন দেন?', 84, 300 + slideY(a1, 26), 46, { color: C.muted, weight: 500 })
  ctx.globalAlpha = 1

  const a2 = fadeIn(t, 0.28, 0.4)
  ctx.globalAlpha = a2
  const y2 = 400 + slideY(a2, 34)
  text('এখন', 84, y2, 62, { color: C.text, weight: 700 })
  text('চ্যাটজিপিটিতেও', 84, y2 + 96, 96, { color: C.green2, weight: 700 })
  ctx.globalAlpha = 1

  const a3 = fadeIn(t, 1.5, 0.45)
  if (a3 > 0) pill('বাংলাদেশ থেকেই', 84, 540 + slideY(a3, 24), { size: 38, bg: 'rgba(18,168,124,0.18)', border: C.green, fg: C.green2, dot: C.green2, alpha: a3 })

  // phone
  const pa = fadeIn(t, 0.15, 0.6)
  const px = 190, py = 700 + slideY(pa, 120), pw = 700, ph = 980
  ctx.globalAlpha = pa
  shadow(60, 'rgba(0,0,0,0.6)', 30)
  rrect(px, py, pw, ph, 64); ctx.fillStyle = '#0A0E13'; ctx.fill()
  noShadow()
  rrect(px, py, pw, ph, 64); ctx.strokeStyle = '#2B3948'; ctx.lineWidth = 4; ctx.stroke()
  rrect(px + 34, py + 34, pw - 68, ph - 68, 40); ctx.fillStyle = '#0C1116'; ctx.fill()

  const ix = px + 68, iw = pw - 136
  // chat header
  ctx.beginPath(); ctx.arc(ix + 16, py + 96, 18, 0, 7); ctx.fillStyle = C.green; ctx.fill()
  bar(ix + 48, py + 84, 170, 20, '#26313D')
  bar(ix + 48, py + 114, 110, 16, '#1B2530')
  bar(px + 68, py + 160, iw, 2, '#1B2530', 0)

  // user bubble
  const ua = fadeIn(t, 0.5, 0.35)
  ctx.globalAlpha = ua
  const uw = measure('৫০ হাজার টাকার ল্যাপটপ', 34, 500) + 56
  rrect(px + pw - 68 - uw, py + 210 + slideY(ua, 20), uw, 86, 34); ctx.fillStyle = '#1D3040'; ctx.fill()
  text('৫০ হাজার টাকার ল্যাপটপ', px + pw - 68 - uw + 28, py + 264 + slideY(ua, 20), 34, { color: '#DCE8F5', weight: 500 })
  ctx.globalAlpha = 1

  // answer card
  const aa = fadeIn(t, 1.1, 0.5)
  ctx.globalAlpha = aa
  const ax = ix, ay = py + 330 + slideY(aa, 24), aw = iw - 40
  rrect(ax, ay, aw, 250, 28); ctx.fillStyle = '#131B24'; ctx.fill()
  bar(ax + 26, ay + 40, aw - 120, 18, '#2A3644')
  bar(ax + 26, ay + 78, aw - 60, 18, '#2A3644')
  bar(ax + 26, ay + 116, aw - 90, 18, '#2A3644')
  bar(ax + 26, ay + 170, 120, 16, '#1B2530')
  bar(ax + 26, ay + 200, 220, 16, '#1B2530')
  ctx.globalAlpha = 1

  // sponsored card slides up under the answer
  const sa = fadeIn(t, 2.55, 0.55)
  if (sa > 0) {
    const sy = py + 640 + slideY(sa, 70)
    ctx.globalAlpha = sa
    shadow(40, 'rgba(240,180,41,0.22)', 0)
    rrect(ix, sy, iw - 40, 190, 26); ctx.fillStyle = '#171E27'; ctx.fill()
    noShadow()
    rrect(ix, sy, iw - 40, 190, 26); ctx.strokeStyle = 'rgba(240,180,41,0.55)'; ctx.lineWidth = 2.5; ctx.stroke()
    // thumb
    rrect(ix + 24, sy + 24, 130, 142, 18); ctx.fillStyle = '#22303E'; ctx.fill()
    ctx.beginPath(); ctx.arc(ix + 89, sy + 78, 20, 0, 7); ctx.fillStyle = 'rgba(59,224,168,0.7)'; ctx.fill()
    bar(ix + 89 - 34, sy + 116, 68, 12, 'rgba(59,224,168,0.35)')
    // label
    const lb = 'Sponsored'
    font32: { font(24, 700, true) }
    const lw = ctx.measureText(lb).width + 28
    rrect(ix + 178, sy + 26, lw, 40, 20); ctx.fillStyle = 'rgba(240,180,41,0.18)'; ctx.fill()
    text(lb, ix + 192, sy + 55, 24, { color: C.amber, weight: 700, latin: true })
    bar(ix + 178, sy + 86, 300, 18, '#2C3846')
    bar(ix + 178, sy + 120, 220, 18, '#233040')
    rrect(ix + 178, sy + 150, 150, 26, 13); ctx.fillStyle = 'rgba(59,224,168,0.16)'; ctx.fill()
    ctx.globalAlpha = 1
  }
}

function sceneProof(t, lt, dur) {
  const a1 = fadeIn(lt, 0.0, 0.35)
  ctx.globalAlpha = a1
  text('শুরু হয়েছিল শুধু আমেরিকায়', 84, 300 + slideY(a1, 24), 48, { color: C.muted, weight: 500 })
  ctx.globalAlpha = 1

  // timeline
  const tb = fadeIn(lt, 0.15, 0.7)
  const tx1 = 120, tx2 = 960, ty = 470
  ctx.globalAlpha = tb
  rrect(tx1, ty - 5, (tx2 - tx1) * inOut(tb), 10, 5); ctx.fillStyle = '#233040'; ctx.fill()
  const fill = inOut(p(lt, 0.3, 1.9))
  const g = ctx.createLinearGradient(tx1, 0, tx2, 0)
  g.addColorStop(0, '#2C4054'); g.addColorStop(1, C.green)
  rrect(tx1, ty - 5, (tx2 - tx1) * fill, 10, 5); ctx.fillStyle = g; ctx.fill()
  // feb node
  ctx.beginPath(); ctx.arc(tx1 + 10, ty, 18, 0, 7); ctx.fillStyle = '#3A4C60'; ctx.fill()
  text('ফেব্রুয়ারি', tx1 - 6, ty - 42, 34, { color: C.muted, weight: 500 })
  // oct node
  const na = p(lt, 1.4, 1.9)
  ctx.beginPath(); ctx.arc(tx2 - 10, ty, 18 + 10 * na, 0, 7); ctx.fillStyle = C.green; ctx.fill()
  if (na > 0) { ctx.beginPath(); ctx.arc(tx2 - 10, ty, 30 + 26 * na, 0, 7); ctx.strokeStyle = `rgba(59,224,168,${0.6 * (1 - na)})`; ctx.lineWidth = 3; ctx.stroke() }
  text('অক্টোবর', tx2 - 106, ty - 42, 34, { color: C.text, weight: 500 })
  ctx.globalAlpha = 1

  // big counter २६ → ८९
  const cStart = 2.2
  const cProg = inOut(p(lt, cStart, 4.9))
  const shown = Math.round(lerp(26, 89, cProg))
  const ca = fadeIn(lt, 1.7, 0.4)
  ctx.globalAlpha = ca
  text('মোট', 540, 780, 44, { color: C.muted, weight: 500, align: 'center' })
  const numSize = 280
  font(numSize, 700)
  const nw = ctx.measureText(String(shown)).width
  ctx.globalAlpha = ca
  ctx.save()
  ctx.shadowColor = 'rgba(59,224,168,0.35)'; ctx.shadowBlur = 50
  text(String(shown).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]), 540, 1020, numSize, { color: C.text, weight: 700, align: 'center' })
  ctx.restore()
  text('দেশ', 540, 1090, 52, { color: C.muted, weight: 500, align: 'center' })
  ctx.globalAlpha = 1

  const ba = fadeIn(lt, 4.6, 0.5)
  if (ba > 0) pill('+২৬ নতুন দেশ', 540 - 165, 1140 + slideY(ba, 24), { size: 34, bg: 'rgba(240,180,41,0.14)', border: 'rgba(240,180,41,0.5)', fg: C.amber, alpha: ba })

  // bangladesh card
  const da = fadeIn(lt, 3.0, 0.55)
  if (da > 0) {
    const y = 1350 + slideY(da, 40)
    ctx.globalAlpha = da
    shadow(50, 'rgba(0,0,0,0.5)', 24)
    rrect(90, y, 900, 230, 44); ctx.fillStyle = C.card; ctx.fill()
    noShadow()
    rrect(90, y, 900, 230, 44); ctx.strokeStyle = 'rgba(59,224,168,0.35)'; ctx.lineWidth = 2.5; ctx.stroke()
    // flag
    rrect(140, y + 55, 160, 118, 12); ctx.fillStyle = '#006A4E'; ctx.fill()
    ctx.beginPath(); ctx.arc(204, y + 114, 36, 0, 7); ctx.fillStyle = '#F42A41'; ctx.fill()
    text('বাংলাদেশ', 340, y + 128, 76, { color: C.text, weight: 700 })
    text('বিজ্ঞাপন দেওয়া যাবে', 340, y + 182, 34, { color: C.muted, weight: 500 })
    // check
    ctx.beginPath(); ctx.arc(914, y + 115, 38, 0, 7); ctx.fillStyle = 'rgba(59,224,168,0.16)'; ctx.fill()
    ctx.beginPath(); ctx.moveTo(898, y + 115); ctx.lineTo(911, y + 130); ctx.lineTo(932, y + 100)
    ctx.strokeStyle = C.green2; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke()
    ctx.globalAlpha = 1
  }
}

function sceneManager(t) {
  const a1 = fadeIn(t, 0.0, 0.35)
  ctx.globalAlpha = a1
  text('নিজের প্রতিষ্ঠানের নামে', 84, 300 + slideY(a1, 24), 50, { color: C.muted, weight: 500 })
  ctx.globalAlpha = 1

  const pa = fadeIn(t, 0.1, 0.5)
  const py = 400 + slideY(pa, 50)
  ctx.globalAlpha = pa
  shadow(60, 'rgba(0,0,0,0.55)', 26)
  rrect(90, py, 900, 840, 40); ctx.fillStyle = C.card; ctx.fill()
  noShadow()
  rrect(90, py, 900, 840, 40); ctx.strokeStyle = '#2A3644'; ctx.lineWidth = 3; ctx.stroke()
  // window bar
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(140 + i * 34, py + 54, 9, 0, 7); ctx.fillStyle = '#31404F'; ctx.fill() }
  text('Ads Manager', 260, py + 66, 30, { color: C.muted, weight: 500, latin: true })
  bar(120, py + 100, 840, 2, '#222D39', 0)

  const rows = [
    ['১', 'প্রতিষ্ঠানের তথ্য', 0.4],
    ['২', 'বিলিং', 0.8],
    ['৩', 'ক্যাম্পেইন', 1.2],
  ]
  rows.forEach(([n, label, at], i) => {
    const ra = fadeIn(t, at, 0.4)
    if (ra <= 0) return
    const ry = py + 160 + i * 160 + slideY(ra, 30)
    ctx.globalAlpha = ra
    rrect(120, ry, 840, 126, 26); ctx.fillStyle = '#1A232E'; ctx.fill()
    ctx.beginPath(); ctx.arc(184, ry + 63, 34, 0, 7); ctx.fillStyle = 'rgba(18,168,124,0.18)'; ctx.fill()
    text(n, 184, ry + 78, 36, { color: C.green2, weight: 700, align: 'center' })
    text(label, 246, ry + 78, 46, { color: C.text, weight: 500 })
    // tick
    ctx.beginPath(); ctx.moveTo(878, ry + 63); ctx.lineTo(894, ry + 80); ctx.lineTo(922, ry + 46)
    ctx.strokeStyle = C.green2; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke()
    ctx.globalAlpha = 1
  })

  // review chip
  const rv = fadeIn(t, 1.45, 0.4)
  if (rv > 0) {
    const done = t > 2.0
    pill(done ? 'রিভিউ পাস' : 'রিভিউ বাকি', 120, py + 690, {
      size: 34, alpha: rv,
      bg: done ? 'rgba(59,224,168,0.16)' : 'rgba(240,180,41,0.14)',
      border: done ? C.green2 : 'rgba(240,180,41,0.5)',
      fg: done ? C.green2 : C.amber, dot: done ? C.green2 : C.amber,
    })
  }
  text('আঁকা উদাহরণ', 990, py + 800, 28, { color: C.muted, weight: 500, align: 'right', alpha: 0.85 })
  ctx.globalAlpha = 1

  const na = fadeIn(t, 1.75, 0.5)
  if (na > 0) para('রিভিউ পাস হলে বিজ্ঞাপন চালু হয়', 84, 1400 + slideY(na, 24), 912, 46, 56, { color: C.muted, weight: 500, alpha: na })
}

function sceneBudget(t) {
  const a1 = fadeIn(t, 0.0, 0.45)
  ctx.globalAlpha = a1
  text('আগে', 84, 330 + slideY(a1, 30), 62, { color: C.muted, weight: 500 })
  text('টাকা লাগে না', 84, 460 + slideY(a1, 30), 104, { color: C.text, weight: 700 })
  ctx.globalAlpha = 1

  const ca = fadeIn(t, 0.5, 0.5)
  const cy = 640 + slideY(ca, 40)
  ctx.globalAlpha = ca
  shadow(50, 'rgba(0,0,0,0.5)', 22)
  rrect(84, cy, 912, 600, 40); ctx.fillStyle = C.card; ctx.fill()
  noShadow()
  rrect(84, cy, 912, 600, 40); ctx.strokeStyle = '#2A3644'; ctx.lineWidth = 3; ctx.stroke()
  text('ক্যাম্পেইন বাজেট', 130, cy + 80, 36, { color: C.muted, weight: 500 })
  // slider
  const sp = inOut(p(t, 0.7, 2.2))
  const sx = 130, sw = 820, sy = cy + 190
  rrect(sx, sy, sw, 20, 10); ctx.fillStyle = '#1F2A36'; ctx.fill()
  const g = ctx.createLinearGradient(sx, 0, sx + sw, 0)
  g.addColorStop(0, C.green); g.addColorStop(1, C.green2)
  rrect(sx, sy, sw * sp, 20, 10); ctx.fillStyle = g; ctx.fill()
  const kx = sx + sw * sp
  ctx.beginPath(); ctx.arc(kx, sy + 10, 34, 0, 7); ctx.fillStyle = '#EAF6F2'; ctx.fill()
  ctx.beginPath(); ctx.arc(kx, sy + 10, 34, 0, 7); ctx.strokeStyle = C.green; ctx.lineWidth = 4; ctx.stroke()
  // min markers
  text('আপনি ঠিক করবেন', 130, cy + 300, 40, { color: C.text, weight: 500 })
  text('অ্যাকাউন্ট খুলতে আগে টাকা লাগে না', 130, cy + 366, 34, { color: C.dim, weight: 500 })
  bar(130, cy + 410, 820, 2, '#232E3A', 0)
  ctx.beginPath(); ctx.arc(178, cy + 495, 40, 0, 7); ctx.fillStyle = 'rgba(240,180,41,0.14)'; ctx.fill()
  text('৳', 178, cy + 512, 46, { color: C.amber, weight: 700, align: 'center' })
  para('খরচ চলে নিজের বাজেট অনুযায়ী', 250, cy + 488, 660, 40, 50, { color: C.text, weight: 500 })
  ctx.globalAlpha = 1

  const ba = fadeIn(t, 2.0, 0.5)
  if (ba > 0) pill('বাজেট নিজের হাতে', 84, 1320 + slideY(ba, 24), { size: 34, bg: 'rgba(18,168,124,0.16)', border: C.green, fg: C.green2, dot: C.green2, alpha: ba })
}

function sceneLabel(t) {
  const a1 = fadeIn(t, 0.0, 0.4)
  ctx.globalAlpha = a1
  text('উত্তর', 84, 300 + slideY(a1, 24), 44, { color: C.muted, weight: 500 })
  ctx.globalAlpha = 1

  // answer card
  const aa = fadeIn(t, 0.1, 0.45)
  ctx.globalAlpha = aa
  const ay = 360 + slideY(aa, 30)
  rrect(84, ay, 912, 220, 32); ctx.fillStyle = '#131B24'; ctx.fill()
  bar(120, ay + 50, 700, 18, '#2A3644')
  bar(120, ay + 92, 800, 18, '#2A3644')
  bar(120, ay + 134, 480, 18, '#2A3644')
  ctx.globalAlpha = 1

  // dashed separator
  const da = fadeIn(t, 1.6, 0.4)
  if (da > 0) {
    ctx.globalAlpha = da
    ctx.setLineDash([14, 14]); ctx.strokeStyle = 'rgba(240,180,41,0.5)'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.moveTo(84, 650); ctx.lineTo(996, 650); ctx.stroke(); ctx.setLineDash([])
    pill('আলাদা', 440, 618, { size: 28, bg: 'rgba(240,180,41,0.14)', border: 'rgba(240,180,41,0.4)', fg: C.amber, alpha: da })
    ctx.globalAlpha = 1
  }

  // sponsored card
  const sa = fadeIn(t, 0.9, 0.5)
  if (sa > 0) {
    const sy = 720 + slideY(sa, 50)
    ctx.globalAlpha = sa
    rrect(84, sy, 912, 260, 32); ctx.fillStyle = '#171E27'; ctx.fill()
    rrect(84, sy, 912, 260, 32); ctx.strokeStyle = 'rgba(240,180,41,0.55)'; ctx.lineWidth = 2.5; ctx.stroke()
    font(24, 700, true); const lw = ctx.measureText('Sponsored').width + 28
    rrect(120, sy + 34, lw, 40, 20); ctx.fillStyle = 'rgba(240,180,41,0.18)'; ctx.fill()
    text('Sponsored', 134, sy + 63, 24, { color: C.amber, weight: 700, latin: true })
    rrect(120, sy + 100, 170, 120, 18); ctx.fillStyle = '#22303E'; ctx.fill()
    bar(320, sy + 110, 420, 18, '#2C3846')
    bar(320, sy + 152, 300, 18, '#233040')
    bar(320, sy + 194, 240, 16, '#1B2530')
    ctx.globalAlpha = 1
  }

  const ta = fadeIn(t, 2.4, 0.5)
  if (ta > 0) {
    ctx.globalAlpha = ta
    ctx.globalAlpha = ta * 0.5
    rrect(84, 1080, 912, 2, 1); ctx.fillStyle = C.line; ctx.fill()
    ctx.globalAlpha = ta
    text('Sponsored', 84, 1210 + slideY(ta, 26), 72, { color: C.amber, weight: 700, latin: true })
    text('উত্তর নয়', 84, 1310 + slideY(ta, 26), 72, { color: C.text, weight: 700 })
    text('উত্তর বদলায় না', 84, 1430 + slideY(ta, 26), 48, { color: C.muted, weight: 500 })
    ctx.globalAlpha = 1
  }
}

function sceneCTA(t) {
  const a1 = fadeIn(t, 0.0, 0.45)
  ctx.globalAlpha = a1
  text('আপনার দোকানে', 84, 300 + slideY(a1, 30), 62, { color: C.muted, weight: 500 })
  text('কী বিক্রি হয়?', 84, 425 + slideY(a1, 30), 96, { color: C.text, weight: 700 })
  ctx.globalAlpha = 1

  // small 2D shopfront
  const sa = fadeIn(t, 0.25, 0.55)
  if (sa > 0) {
    const cx = 540, top = 600 + slideY(sa, 40)
    ctx.globalAlpha = sa
    // body
    shadow(50, 'rgba(0,0,0,0.5)', 22)
    rrect(cx - 300, top + 90, 600, 330, 28); ctx.fillStyle = '#131B24'; ctx.fill()
    noShadow()
    rrect(cx - 300, top + 90, 600, 330, 28); ctx.strokeStyle = '#2A3644'; ctx.lineWidth = 3; ctx.stroke()
    // awning stripes
    for (let i = 0; i < 7; i++) {
      ctx.save()
      ctx.beginPath(); rrect(cx - 300, top, 600, 96, 16); ctx.clip()
      ctx.fillStyle = i % 2 ? '#12A87C' : '#1B2734'
      ctx.fillRect(cx - 300 + i * 86, top, 86, 96)
      ctx.restore()
    }
    // scalloped bottom edge of the awning
    for (let i = 0; i < 14; i++) {
      ctx.beginPath(); ctx.arc(cx - 300 + 12 + i * 43, top + 96, 12, 0, Math.PI)
      ctx.fillStyle = i % 2 ? '#12A87C' : '#1B2734'; ctx.fill()
    }
    // door + window
    rrect(cx - 250, top + 150, 210, 240, 12); ctx.fillStyle = '#182330'; ctx.fill()
    ctx.beginPath(); ctx.arc(cx - 70, top + 280, 8, 0, 7); ctx.fillStyle = '#3BE0A8'; ctx.fill()
    bar(cx - 250 + 30, top + 200, 150, 16, '#26313D')
    bar(cx - 250 + 30, top + 240, 110, 16, '#26313D')
    rrect(cx + 20, top + 150, 250, 230, 12); ctx.fillStyle = '#0F1720'; ctx.fill()
    rrect(cx + 20, top + 150, 250, 230, 12); ctx.strokeStyle = '#26313D'; ctx.lineWidth = 3; ctx.stroke()
    // product blobs on the shelf
    const cols = ['#3BE0A8', '#F0B429', '#5C9CFF']
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(cx + 80 + i * 80, top + 250, 26, 0, 7); ctx.fillStyle = cols[i]; ctx.globalAlpha = sa * 0.85; ctx.fill()
    }
    ctx.globalAlpha = sa
    // sign
    pill('আপনার দোকান', cx - 130, top - 62, { size: 30, bg: 'rgba(7,9,13,0.85)', border: '#26313D', fg: C.text, alpha: sa })
    ctx.globalAlpha = 1
  }

  const ba = fadeIn(t, 0.85, 0.5)
  if (ba > 0) {
    const y = 1120 + slideY(ba, 30)
    ctx.globalAlpha = ba
    shadow(40, 'rgba(18,168,124,0.4)', 0)
    rrect(84, y, 470, 116, 58); ctx.fillStyle = C.green; ctx.fill()
    noShadow()
    ctx.beginPath(); ctx.arc(146, y + 58, 24, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill()
    ctx.beginPath(); ctx.moveTo(136, y + 78); ctx.lineTo(126, y + 94); ctx.lineTo(150, y + 80); ctx.closePath(); ctx.fill()
    text('কমেন্টে লিখুন', 196, y + 74, 46, { color: '#06231A', weight: 700 })
    ctx.globalAlpha = 1
  }

  // two small comments drifting up on the right
  for (let i = 0; i < 2; i++) {
    const st = 1.2 + i * 0.4
    const k = clamp((t - st) / 2.2)
    if (k <= 0) continue
    const cx = 300 + i * 300 + (i ? 90 : 0)
    const cy = 1660 - k * 220
    ctx.globalAlpha = 0.8 * (1 - k * 0.6)
    rrect(cx, cy, 300 - i * 60, 88, 24); ctx.fillStyle = i ? '#18242F' : '#1B2734'; ctx.fill()
    bar(cx + 24, cy + 26, 170 - i * 30, 14, '#2C3A48')
    bar(cx + 24, cy + 54, 110, 14, '#243140')
    ctx.globalAlpha = 1
  }

  const fa = fadeIn(t, 1.6, 0.5)
  if (fa > 0) text('সূত্র: OpenAI Help Center', 84, 1340, 28, { color: C.muted, weight: 500, alpha: fa * 0.6 })
}

/* ---------------------------------- render --------------------------------- */

function drawFrame(t) {
  background(t)
  header(t)
  const i = LINES.findIndex(l => t < l.end)
  const idx = i === -1 ? LINES.length - 1 : i
  const line = LINES[idx]
  const lt = t - line.start
  const dur = line.end - line.start
  switch (idx) {
    case 0: sceneHook(t); break
    case 1: sceneProof(t, lt, dur); break
    case 2: sceneManager(lt); break
    case 3: sceneBudget(lt); break
    case 4: sceneLabel(lt); break
    default: sceneCTA(lt); break
  }
}

const stillArg = process.argv.indexOf('--still')
if (stillArg > -1) {
  const times = process.argv[stillArg + 1].split(',').map(Number)
  for (const t of times) {
    drawFrame(t)
    fs.writeFileSync(`/tmp/still-${t}.png`, canvas.toBuffer('image/png'))
    console.log('wrote', `/tmp/still-${t}.png`)
  }
  process.exit(0)
}

const ff = process.env.FFMPEG
const total = Math.round(DUR * FPS)
const out = process.env.OUT || '../output/chatgpt-ads.mp4'
fs.mkdirSync('../output', { recursive: true })
const args = ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
  '-i', '../audio/voice-cut.wav', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19',
  '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-ar', '48000', '-b:a', '192k', '-shortest', out]
const proc = spawn(ff, args, { stdio: ['pipe', 'inherit', 'inherit'] })
const t0 = Date.now()
for (let f = 0; f < total; f++) {
  drawFrame(f / FPS)
  const img = ctx.getImageData(0, 0, W, H)
  const buf = Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength)
  if (!proc.stdin.write(buf)) await new Promise(r => proc.stdin.once('drain', r))
  if (f % 300 === 0) console.log(`frame ${f}/${total}  ${((Date.now() - t0) / 1000).toFixed(1)}s`)
}
proc.stdin.end()
await new Promise((res, rej) => proc.on('close', c => (c === 0 ? res() : rej(new Error('ffmpeg ' + c)))))
console.log('done', out, ((Date.now() - t0) / 1000).toFixed(1) + 's')
