// Minimal single-player server: "/" serves the player page, /video streams the mp4
// with Range support so the browser can scrub.
import { createServer } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const PAGE = path.join(ROOT, 'player/index.html')
const VIDEO = path.join(ROOT, 'output/chatgpt-ads.mp4')
const PORT = Number(process.env.PORT || 8080)

createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  if (url.pathname === '/' || url.pathname === '/index.html') {
    const html = fs.readFileSync(PAGE)
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
    return res.end(html)
  }
  if (url.pathname === '/video') {
    const stat = fs.statSync(VIDEO)
    const range = req.headers.range
    if (!range) {
      res.writeHead(200, {
        'content-type': 'video/mp4',
        'content-length': stat.size,
        'accept-ranges': 'bytes',
        'cache-control': 'no-store',
      })
      return fs.createReadStream(VIDEO).pipe(res)
    }
    const m = /bytes=(\d*)-(\d*)/.exec(range)
    const start = m[1] ? parseInt(m[1], 10) : 0
    const end = m[2] ? parseInt(m[2], 10) : stat.size - 1
    res.writeHead(206, {
      'content-type': 'video/mp4',
      'content-range': `bytes ${start}-${end}/${stat.size}`,
      'content-length': end - start + 1,
      'accept-ranges': 'bytes',
      'cache-control': 'no-store',
    })
    return fs.createReadStream(VIDEO, { start, end }).pipe(res)
  }
  res.writeHead(404, { 'content-type': 'text/plain' })
  res.end('not found')
}).listen(PORT, '0.0.0.0', () => console.log(`player on http://0.0.0.0:${PORT}`))
