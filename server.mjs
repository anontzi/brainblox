// The public preview: the game as plain files from ./site, plus the Online City relay on /live.
// Every file is read once at start and served from memory, so no request ever names a path on disk.
import http from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { join, extname, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { attachPresence } from './presence.mjs'

const site = join(dirname(fileURLToPath(import.meta.url)), 'site')
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
const files = new Map()
for (const name of readdirSync(site, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => join(e.parentPath, e.name))) {
  const body = readFileSync(name), type = TYPES[extname(name)] || 'application/octet-stream'
  files.set(name.slice(site.length).replaceAll('\\', '/'), {
    body, type, tag: '"' + createHash('sha256').update(body).digest('hex').slice(0, 16) + '"',
    gz: /^text|json|svg/.test(type) ? gzipSync(body) : null })
}
files.set('/', files.get('/play.html'))

const server = http.createServer((req, res) => {
  const f = files.get(req.url.split('?')[0])
  if (!['GET', 'HEAD'].includes(req.method) || !f) return res.writeHead(404).end()
  const head = { 'content-type': f.type, etag: f.tag, 'cache-control': 'no-cache', vary: 'accept-encoding',
    'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin' }
  if (req.headers['if-none-match'] === f.tag) return res.writeHead(304, head).end()
  const gz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '')
  res.writeHead(200, { ...head, ...(gz && { 'content-encoding': 'gzip' }), 'content-length': (gz ? f.gz : f.body).length })
  res.end(req.method === 'HEAD' ? undefined : gz ? f.gz : f.body)
})
// Only pages from this same site may join. Limits keep one visitor from filling the rooms.
attachPresence(server, {
  allow: req => { try { return new URL(req.headers.origin).host === req.headers.host } catch { return false } },
  ip: req => req.headers['x-real-ip'] || req.socket.remoteAddress,
})
const PORT = Number(process.env.PORT || 8000)
server.listen(PORT, '0.0.0.0', () => console.log(`Brainblox on port ${PORT}`))
