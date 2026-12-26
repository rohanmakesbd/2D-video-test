// 2D renderer — "কাস্টমারের মেসেজের উত্তর AI দিয়ে" (online sellers, Bengali)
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
  bg: '#07090D', bg2: '#0F151D', card: '#141B24', card2: '#1B2530', line: '#233040',
  text: '#F5F8FB', muted: '#8B98AA', dim: '#5B6A7D',
  green: '#16B981', green2: '#3BE0A8', amber: '#F0B429', red: '#E5484D',
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const outCubic = t => 1 - Math.pow(1 - t, 3)
const inOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
const p = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a))

function rrect(x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y); ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr)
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
function measure(str, size, weight = 700, latin = false) { font(size, weight, latin); return ctx.measureText(str).width }
function text(str, x, y, size, { color = C.text, weight = 700, align = 'left', latin = false, alpha = 1 } = {}) {
  font(size, weight, latin)
  ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'
  ctx.fillText(str, x, y)
  ctx.globalAlpha = 1; ctx.textAlign = 'left'
  return ctx.measureText(str).width
}
function wrap(str, maxW, size, weight = 700) {
  const words = str.split(' '); const lines = []; let cur = ''
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w
    if (measure(test, size, weight) > maxW && cur) { lines.push(cur); cur = w } else cur = test
  }
  if (cur) lines.push(cur)
  return lines
}
function para(str, x, y, maxW, size, lh, opts = {}) {
  const lines = wrap(str, maxW, size, opts.weight ?? 700)
  lines.forEach((ln, i) => text(ln, x, y + i * lh, size, opts))
  return lines.length
}
function pill(label, x, y, { size = 34, fg = C.text, bg = C.card2, border = null, padX = 30, padY = 18, weight = 700, alpha = 1, latin = false, dot = null } = {}) {
  font(size, weight, latin)
  const tw = ctx.measureText(label).width
  const h = size + padY * 2, w = tw + padX * 2 + (dot ? size * 0.9 : 0)
  ctx.globalAlpha = alpha
  rrect(x, y, w, h, h / 2); ctx.fillStyle = bg; ctx.fill()
  if (border) { ctx.strokeStyle = border; ctx.lineWidth = 2.5; ctx.stroke() }
  noShadow()
  let tx = x + padX
  if (dot) { ctx.beginPath(); ctx.arc(tx + size * 0.28, y + h / 2, size * 0.28, 0, 7); ctx.fillStyle = dot; ctx.fill(); tx += size * 0.9 }
  ctx.fillStyle = fg; ctx.textBaseline = 'middle'; font(size, weight, latin)
  ctx.fillText(label, tx, y + h / 2 + 2)
  ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = 1
  return w
}
function bar(x, y, w, h, color = C.line, r = null) { rrect(x, y, w, h, r ?? h / 2); ctx.fillStyle = color; ctx.fill() }
function card(x, y, w, h, { r = 32, fill = C.card, stroke = C.line, glow = null } = {}) {
  if (glow) shadow(60, glow, 0)
  rrect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); noShadow()
  if (stroke) { rrect(x, y, w, h, r); ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke() }
}

function background(t) {
  const g = ctx.createLinearGradient(0, 0, W * 0.5, H)
  g.addColorStop(0, C.bg); g.addColorStop(0.55, C.bg2); g.addColorStop(1, C.bg)
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  const gx = W * (0.35 + 0.08 * Math.sin(t * 0.6)), gy = H * (0.2 + 0.05 * Math.cos(t * 0.5))
  const rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, 760)
  rg.addColorStop(0, 'rgba(22,185,129,0.17)'); rg.addColorStop(1, 'rgba(22,185,129,0)')
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = 'rgba(255,255,255,0.032)'
  for (let y = 120; y < H; y += 64) for (let x = 72; x < W - 40; x += 64) { ctx.beginPath(); ctx.arc(x, y, 1.7, 0, 7); ctx.fill() }
  const vg = ctx.createLinearGradient(0, H - 400, 0, H)
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)')
  ctx.fillStyle = vg; ctx.fillRect(0, H - 400, W, 400)
}
function header(t) {
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(0, 0, W, 8)
  const g = ctx.createLinearGradient(0, 0, W, 0)
  g.addColorStop(0, C.green); g.addColorStop(1, C.green2)
  ctx.fillStyle = g; ctx.fillRect(0, 0, W * clamp(t / DUR), 8)
  ctx.beginPath(); ctx.arc(96, 110, 9, 0, 7); ctx.fillStyle = C.green2; ctx.fill()
  text('অনলাইন দোকান · AI', 120, 121, 30, { color: C.muted, weight: 500 })
}
const fadeIn = (t, at, len = 0.35) => outCubic(p(t, at, at + len))
const slideY = (prog, dist) => (1 - prog) * dist

// --- small icons -----------------------------------------------------------
function iconClock(cx, cy, r, color) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.stroke()
  ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.5); ctx.lineTo(cx, cy); ctx.lineTo(cx + r * 0.45, cy + r * 0.3)
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke()
}
function iconTruck(x, y, s, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineJoin = 'round'
  ctx.strokeRect(x, y + s * 0.15, s * 0.62, s * 0.55)
  ctx.beginPath(); ctx.moveTo(x + s * 0.62, y + s * 0.35); ctx.lineTo(x + s * 0.9, y + s * 0.35)
  ctx.lineTo(x + s, y + s * 0.55); ctx.lineTo(x + s, y + s * 0.7); ctx.lineTo(x + s * 0.62, y + s * 0.7); ctx.stroke()
  for (const dx of [s * 0.2, s * 0.78]) { ctx.beginPath(); ctx.arc(x + dx, y + s * 0.85, s * 0.13, 0, 7); ctx.fillStyle = color; ctx.fill() }
}
function iconReturn(cx, cy, r, color) {
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.35, Math.PI * 1.75)
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke()
  const a = Math.PI * 0.35
  const tx = cx + r * Math.cos(a), ty = cy + r * Math.sin(a)
  ctx.beginPath(); ctx.moveTo(tx - 16, ty - 12); ctx.lineTo(tx, ty); ctx.lineTo(tx + 16, ty - 14)
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.stroke()
}
function iconShop(cx, y, w, color) {
  const h = w * 0.55
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineJoin = 'round'
  ctx.strokeRect(cx - w / 2, y, w, h)
  ctx.beginPath(); ctx.moveTo(cx - w / 2 - 12, y); ctx.lineTo(cx - w / 2 + w * 0.16, y - h * 0.5)
  ctx.lineTo(cx + w / 2 - w * 0.16, y - h * 0.5); ctx.lineTo(cx + w / 2 + 12, y); ctx.closePath(); ctx.stroke()
  ctx.strokeRect(cx - w * 0.12, y + h * 0.42, w * 0.24, h * 0.58)
}

/* --------------------------------- scenes --------------------------------- */

function sceneHook(t) {
  const a1 = fadeIn(t, 0.0, 0.28)
  ctx.globalAlpha = a1
  text('দেরি মানে', 84, 520 + slideY(a1, 24), 96, { color: C.muted, weight: 700 })
  const a2 = fadeIn(t, 0.12, 0.32)
  ctx.globalAlpha = a2
  const y = 675 + slideY(a2, 30)
  text('অর্ডার গেল', 84, y, 150, { color: C.text, weight: 700 })
  const a3 = fadeIn(t, 0.45, 0.4)
  rrect(84, y + 36, 700 * inOut(a3), 12, 6); ctx.fillStyle = C.red; ctx.globalAlpha = a3 * 0.85; ctx.fill()
  ctx.globalAlpha = 1

  const ca = fadeIn(t, 0.5, 0.4)
  if (ca > 0) {
    ctx.globalAlpha = ca
    const cw = 250, cx = W - 84 - cw, cy = 300
    rrect(cx, cy, cw, 100, 50); ctx.fillStyle = C.card; ctx.fill()
    iconClock(cx + 54, cy + 50, 25, C.amber)
    text('রাত ২:৪৫', cx + 96, cy + 63, 40, { color: C.text, weight: 500 })
    ctx.globalAlpha = 1
  }

  const m1 = fadeIn(t, 1.0, 0.45)
  if (m1 > 0) {
    const bw = 600, bx = W - 84 - bw, by = 1010 + slideY(m1, 44)
    ctx.globalAlpha = m1
    rrect(bx, by, bw, 136, 38); ctx.fillStyle = '#1B2A34'; ctx.fill()
    bar(bx + 34, by + 44, bw - 150, 20, '#2E4250')
    bar(bx + 34, by + 84, bw - 280, 20, '#263A47')
    ctx.beginPath(); ctx.arc(bx - 38, by + 68, 28, 0, 7); ctx.fillStyle = '#233040'; ctx.fill()
    ctx.globalAlpha = 1
  }
  const m2 = fadeIn(t, 1.9, 0.5)
  if (m2 > 0) {
    const cw = 700, cx = 84, cy = 1240 + slideY(m2, 44)
    ctx.globalAlpha = m2
    card(cx, cy, cw, 170, { fill: '#101820', stroke: 'rgba(59,224,168,0.3)' })
    text('অন্য দোকান', cx + 40, cy + 70, 46, { color: C.text, weight: 700 })
    text('উত্তর দিয়ে দিয়েছে', cx + 40, cy + 130, 38, { color: C.muted, weight: 500 })
    ctx.beginPath(); ctx.moveTo(cx + cw - 104, cy + 82); ctx.lineTo(cx + cw - 80, cy + 110); ctx.lineTo(cx + cw - 38, cy + 50)
    ctx.strokeStyle = C.green2; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke()
    ctx.globalAlpha = 1
  }
  const ta = fadeIn(t, 2.4, 0.5)
  if (ta > 0) text('আপনি তখন ঘুমিয়ে', 84, 1540 + slideY(ta, 24), 46, { color: C.dim, weight: 500, alpha: ta })
}

function sceneRules(t) {
  const a0 = fadeIn(t, 0.0, 0.35)
  ctx.globalAlpha = a0
  text('দোকানের ৩টা নিয়ম', 84, 420 + slideY(a0, 26), 78, { color: C.text, weight: 700 })
  text('এআই-কে এটাই বলবেন', 84, 495 + slideY(a0, 26), 42, { color: C.muted, weight: 500 })
  ctx.globalAlpha = 1

  const rows = [
    { label: 'দাম', sub: 'কত টাকা, ছাড় আছে কি না', at: 0.5 },
    { label: 'ডেলিভারি', sub: 'কত দিনে, চার্জ কত', at: 1.6 },
    { label: 'রিটার্ন', sub: 'ফেরত নেওয়ার নিয়ম', at: 2.7 },
  ]
  rows.forEach((r, i) => {
    const a = fadeIn(t, r.at, 0.45)
    if (a <= 0) return
    const y = 620 + i * 330 + slideY(a, 48)
    ctx.globalAlpha = a
    card(84, y, 912, 270, { fill: C.card, stroke: C.line })
    ctx.beginPath(); ctx.arc(190, y + 135, 70, 0, 7); ctx.fillStyle = 'rgba(22,185,129,0.14)'; ctx.fill()
    if (i === 0) text('৳', 190, y + 162, 74, { color: C.green2, weight: 700, align: 'center' })
    if (i === 1) iconTruck(148, y + 94, 86, C.green2)
    if (i === 2) iconReturn(190, y + 135, 42, C.green2)
    text(r.label, 300, y + 130, 70, { color: C.text, weight: 700 })
    text(r.sub, 300, y + 198, 38, { color: C.muted, weight: 500 })
    const ta = fadeIn(t, r.at + 0.35, 0.3)
    if (ta > 0) {
      ctx.globalAlpha = a * ta
      ctx.beginPath(); ctx.moveTo(890, y + 135); ctx.lineTo(912, y + 162); ctx.lineTo(950, y + 106)
      ctx.strokeStyle = C.green2; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke()
    }
    ctx.globalAlpha = 1
  })
}

function sceneAsk(t) {
  const a0 = fadeIn(t, 0.0, 0.35)
  ctx.globalAlpha = a0
  text('১টা প্রশ্ন বসান', 84, 420 + slideY(a0, 26), 78, { color: C.text, weight: 700 })
  ctx.globalAlpha = 1

  const ba = fadeIn(t, 0.15, 0.4)
  const bx = 84, by = 570, bw = 912, bh = 180
  ctx.globalAlpha = ba
  card(bx, by, bw, bh, { r: 34, fill: '#101821', stroke: 'rgba(59,224,168,0.45)' })
  ctx.globalAlpha = 1
  const q = 'এই শার্টের দাম কত?'
  const typed = Math.floor(clamp((t - 0.4) / 1.1) * q.length)
  const caret = t < 1.7 && Math.floor(t * 3) % 2 === 0 ? '|' : ''
  text(q.slice(0, typed) + caret, bx + 44, by + 114, 52, { color: C.text, weight: 500 })

  const aa = fadeIn(t, 1.75, 0.5)
  if (aa > 0) {
    const ay = 860 + slideY(aa, 44)
    ctx.globalAlpha = aa
    card(84, ay, 880, 270, { fill: '#12201C', stroke: 'rgba(59,224,168,0.35)' })
    bar(128, ay + 50, 700, 20, '#2C4A40')
    bar(128, ay + 96, 540, 20, '#264039')
    bar(128, ay + 142, 320, 18, '#1E332E')
    pill('আপনার নিয়মে', 128, ay + 178, { size: 30, bg: 'rgba(59,224,168,0.14)', border: C.green2, fg: C.green2, alpha: aa })
    ctx.globalAlpha = 1
  }

  const sa = fadeIn(t, 2.7, 0.45)
  if (sa > 0) {
    ctx.globalAlpha = sa
    text('উত্তর আসবে আপনার ভাষায়', 84, 1280 + slideY(sa, 26), 50, { color: C.muted, weight: 500 })
    text('এবং আপনার নিয়ম মেনে', 84, 1355 + slideY(sa, 26), 50, { color: C.dim, weight: 500 })
    ctx.globalAlpha = 1
  }
}

function sceneTemplates(t) {
  const a0 = fadeIn(t, 0.0, 0.35)
  ctx.globalAlpha = a0
  text('একবারে ৫টা', 84, 420 + slideY(a0, 26), 86, { color: C.text, weight: 700 })
  text('তৈরি করে রাখুন', 84, 520 + slideY(a0, 26), 58, { color: C.muted, weight: 500 })
  ctx.globalAlpha = 1

  const items = ['দাম', 'ডেলিভারি', 'স্টক', 'রিটার্ন', 'অর্ডার কনফার্ম']
  items.forEach((it, i) => {
    const at = 0.5 + i * 0.32
    const a = fadeIn(t, at, 0.4)
    if (a <= 0) return
    const col = i % 2, row = Math.floor(i / 2)
    const wide = i === 4
    const x = wide ? 84 : 84 + col * 500, y = 640 + row * 260 + slideY(a, 30)
    const w = wide ? 940 : 450
    ctx.globalAlpha = a
    rrect(x, y, w, 200, 44); ctx.fillStyle = '#151E28'; ctx.fill()
    rrect(x, y, w, 200, 44); ctx.strokeStyle = 'rgba(59,224,168,0.28)'; ctx.lineWidth = 3; ctx.stroke()
    ctx.beginPath(); ctx.moveTo(x + 44, y + 100); ctx.lineTo(x + 63, y + 124); ctx.lineTo(x + 99, y + 72)
    ctx.strokeStyle = C.green2; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.stroke()
    text(it, x + 130, y + 128, wide ? 56 : 52, { color: C.text, weight: 600 })
    ctx.globalAlpha = 1
  })

  const na = fadeIn(t, 2.4, 0.45)
  if (na > 0) {
    ctx.globalAlpha = na
    text('বারবার একই কথা লিখতে হবে না', 84, 1560 + slideY(na, 26), 50, { color: C.muted, weight: 500 })
    ctx.globalAlpha = 1
  }
}

function sceneWarn(t) {
  const a0 = fadeIn(t, 0.0, 0.4)
  ctx.globalAlpha = a0
  text('তবে —', 84, 400 + slideY(a0, 24), 58, { color: C.muted, weight: 500 })
  ctx.globalAlpha = 1
  const a1 = fadeIn(t, 0.15, 0.4)
  ctx.globalAlpha = a1
  text('আসল তথ্য নয়', 84, 520 + slideY(a1, 28), 92, { color: C.text, weight: 700 })
  ctx.globalAlpha = 1

  const ca = fadeIn(t, 0.5, 0.45)
  if (ca > 0) {
    const cx = 84, cy = 650, cw = 760, ch = 300
    ctx.globalAlpha = ca
    card(cx, cy, cw, ch, { fill: '#1A1418', stroke: 'rgba(229,72,77,0.45)' })
    text('ফোন নম্বর', cx + 50, cy + 116, 60, { color: C.text, weight: 600 })
    text('ঠিকানা', cx + 50, cy + 212, 60, { color: C.text, weight: 600 })
    const sp = inOut(p(t, 1.0, 1.7))
    if (sp > 0) {
      ctx.beginPath(); ctx.arc(cx + cw - 140, cy + ch / 2, 86, 0, 7)
      ctx.strokeStyle = C.red; ctx.lineWidth = 9; ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx + cw - 140 - 60 * sp, cy + ch / 2 - 60 * sp)
      ctx.lineTo(cx + cw - 140 + 60 * sp, cy + ch / 2 + 60 * sp)
      ctx.strokeStyle = C.red; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  const ba = fadeIn(t, 1.7, 0.5)
  if (ba > 0) {
    ctx.globalAlpha = ba
    pill('টেমপ্লেটে ফাঁকা রাখুন', 84, 1040 + slideY(ba, 26), { size: 38, bg: 'rgba(240,180,41,0.12)', border: 'rgba(240,180,41,0.45)', fg: C.amber, dot: C.amber, alpha: ba })
    ctx.globalAlpha = 1
  }
  const na = fadeIn(t, 2.1, 0.5)
  if (na > 0) {
    ctx.globalAlpha = na
    rrect(84, 1200 + slideY(na, 26), 520, 130, 32); ctx.fillStyle = '#141B24'; ctx.fill()
    text('[নাম]  [ফোন]  [ঠিকানা]', 118, 1286 + slideY(na, 26), 42, { color: C.dim, weight: 500 })
    para('এগুলো পরে নিজে পূরণ করবেন', 84, 1420, 900, 46, 60, { color: C.muted, weight: 500, alpha: na })
    ctx.globalAlpha = 1
  }
}

function sceneCTA(t) {
  const sa = fadeIn(t, 0.05, 0.45)
  if (sa > 0) { ctx.globalAlpha = sa; iconShop(540, 560, 340, 'rgba(59,224,168,0.85)'); ctx.globalAlpha = 1 }
  const a0 = fadeIn(t, 0.25, 0.4)
  ctx.globalAlpha = a0
  text('সবচেয়ে বেশি কোন প্রশ্ন আসে?', 84, 920 + slideY(a0, 26), 64, { color: C.text, weight: 700 })
  ctx.globalAlpha = 1

  const ba = fadeIn(t, 0.8, 0.5)
  if (ba > 0) {
    const y = 1080 + slideY(ba, 30)
    ctx.globalAlpha = ba
    shadow(44, 'rgba(22,185,129,0.45)', 0)
    rrect(84, y, 510, 130, 65); ctx.fillStyle = C.green; ctx.fill(); noShadow()
    ctx.beginPath(); ctx.arc(154, y + 65, 26, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.fill()
    ctx.beginPath(); ctx.moveTo(142, y + 88); ctx.lineTo(131, y + 105); ctx.lineTo(158, y + 89); ctx.closePath(); ctx.fill()
    text('কমেন্টে লিখুন', 208, y + 84, 48, { color: '#04231A', weight: 700 })
    ctx.globalAlpha = 1
  }

  // comments drifting up
  for (let i = 0; i < 3; i++) {
    const st = 1.0 + i * 0.45
    const k = clamp((t - st) / 2.2)
    if (k <= 0) continue
    const cx = 110 + (i % 2) * 380 + (i === 2 ? 170 : 0)
    const cy = 1700 - k * 250
    ctx.globalAlpha = 0.75 * (1 - k * 0.55)
    rrect(cx, cy, 320 - i * 30, 100, 26); ctx.fillStyle = i % 2 ? '#18242F' : '#1B2734'; ctx.fill()
    bar(cx + 26, cy + 30, 180 - i * 24, 15, '#2C3A48')
    bar(cx + 26, cy + 62, 120, 15, '#243140')
    ctx.globalAlpha = 1
  }
}

/* --------------------------------- render --------------------------------- */

function drawFrame(t) {
  background(t)
  header(t)
  const i = LINES.findIndex(l => t < l.end)
  const idx = i === -1 ? LINES.length - 1 : i
  const line = LINES[idx]
  const lt = t - line.start
  switch (idx) {
    case 0: sceneHook(t); break
    case 1: sceneRules(lt); break
    case 2: sceneAsk(lt); break
    case 3: sceneTemplates(lt); break
    case 4: sceneWarn(lt); break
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
const out = process.env.OUT || '../output/message-video.mp4'
fs.mkdirSync('../output', { recursive: true })
const args = ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
  '-i', '../audio/voice-cut.wav', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19',
  '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
  '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-ar', '48000', '-b:a', '192k', '-shortest', out]
const proc = spawn(ff, args, { stdio: ['pipe', 'inherit', 'inherit'] })
const t0 = Date.now()
for (let f = 0; f < total; f++) {
  drawFrame(f / FPS)
  const img = ctx.getImageData(0, 0, W, H)
  const buf = Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength)
  if (!proc.stdin.write(buf)) await new Promise(r => proc.stdin.once('drain', r))
  if (f % 400 === 0) console.log(`frame ${f}/${total}  ${((Date.now() - t0) / 1000).toFixed(1)}s`)
}
proc.stdin.end()
await new Promise((res, rej) => proc.on('close', c => (c === 0 ? res() : rej(new Error('ffmpeg ' + c)))))
console.log('done', out, ((Date.now() - t0) / 1000).toFixed(1) + 's')
