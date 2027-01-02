// Usage: node serve.mjs q404-spark.gguf        (Q404 Spark runs in the page itself)
//        node serve.mjs /path/to/model.gguf     (any other model runs in llama-server)
import http from 'node:http'
import { readFileSync, existsSync, openSync, readSync, closeSync, createReadStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawn, exec } from 'node:child_process'
import { join, dirname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FIXED, SYSTEM } from './answers.js'
import { attachPresence } from './presence.mjs'

const root = dirname(fileURLToPath(import.meta.url))
const model = process.argv[2]
if (!model || !existsSync(model)) { console.error('Usage: node serve.mjs /path/to/model.gguf'); process.exit(1) }
const SPARK = basename(model) === 'q404-spark.gguf'
const PORT = Number(process.env.PORT || 8000), LLM = Number(process.env.LLM_PORT || 8080)

// The local model is small: long instructions make it repeat them for every question.
// So it gets one short instruction, and questions about the game's maker are answered here.

const sample = Buffer.alloc(10 * 1024 * 1024)
const fd = openSync(model, 'r'); const size = readSync(fd, sample, 0, sample.length, 0); closeSync(fd)
// sha256 of the whole model, so the game can show which on-chain transaction each block came from (txs.json).
const modelSha = new Promise((done, fail) => { const h = createHash('sha256'); createReadStream(model).on('data', d => h.update(d)).on('end', () => done(h.digest('hex'))).on('error', fail) })

if (!SPARK && !process.env.NO_LLM) {
  const llm = spawn('llama-server', ['-m', model, '--host', '127.0.0.1', '--port', String(LLM), '-c', '4096'], { stdio: 'ignore' })
  llm.on('error', () => console.log('Chat is off: llama-server not found. Install with: brew install llama.cpp'))
  llm.on('exit', c => c && console.log(`llama-server stopped (code ${c}). Chat is off. Try: brew upgrade llama.cpp`))
  process.on('exit', () => llm.kill())
  process.on('SIGINT', () => process.exit())
}

const files = { '/menu3d.js': ['menu3d.js', 'text/javascript'], '/hidden-coins.js': ['hidden-coins.js', 'text/javascript'], '/nightlight.js': ['nightlight.js', 'text/javascript'], '/pixel-icons.js': ['pixel-icons.js', 'text/javascript'], '/quality.js': ['quality.js', 'text/javascript'], '/names.js': ['names.js', 'text/javascript'], '/rooms.js': ['rooms.js', 'text/javascript'], '/signs.js': ['signs.js', 'text/javascript'], '/solana-logo.svg': ['solana-logo.svg', 'image/svg+xml'], '/': ['play.html', 'text/html'], '/play.html': ['play.html', 'text/html'], '/game.js': ['game.js', 'text/javascript'], '/chars.js': ['chars.js', 'text/javascript'], '/v2.js': ['v2.js', 'text/javascript'], '/hq.js': ['hq.js', 'text/javascript'], '/answers.js': ['answers.js', 'text/javascript'], '/logo.svg': ['logo.svg', 'image/svg+xml'], '/filler.js': ['filler.js', 'text/javascript'], '/token-towers.js': ['token-towers.js', 'text/javascript'], '/billboards.js': ['billboards.js', 'text/javascript'], '/menu-city.webp': ['menu-city.webp', 'image/webp'], '/favicon.svg': ['favicon.svg', 'image/svg+xml'], '/favicon-32.png': ['favicon-32.png', 'image/png'], '/touch.js': ['touch.js', 'text/javascript'], '/auth.js': ['auth.js', 'text/javascript'], '/xp.js': ['xp.js', 'text/javascript'], '/hudmin.js': ['hudmin.js', 'text/javascript'], '/edgenet.js': ['edgenet.js', 'text/javascript'], '/phrase.js': ['phrase.js', 'text/javascript'], '/offline.js': ['offline.js', 'text/javascript'], '/monsters.js': ['monsters.js', 'text/javascript'], '/nav.js': ['nav.js', 'text/javascript'], '/bunker.js': ['bunker.js', 'text/javascript'], '/bunker-ui.js': ['bunker-ui.js', 'text/javascript'], '/assets.js': ['assets.js', 'text/javascript'], '/rewards.js': ['rewards.js', 'text/javascript'], '/q404.bin': ['q404.bin', 'application/octet-stream'],
  '/vendor/three.module.js': ['vendor/three.module.js', 'text/javascript'],
  '/vendor/three.core.js': ['vendor/three.core.js', 'text/javascript'],
  '/vendor/vt323.woff2': ['vendor/vt323.woff2', 'font/woff2'],
  '/txs.json': ['txs.json', 'application/json'], '/txs-lite.json': ['txs-lite.json', 'application/json'],
  '/q404-spark.gguf': ['q404-spark.gguf', 'application/octet-stream'], '/q404.bin': ['q404.bin', 'application/octet-stream'], '/q404-txs.json': ['q404-txs.json', 'application/json'],
  '/q404-spark-txs.json': ['q404-spark-txs.json', 'application/json'] }
// The app (vault, swap, perps, bridge, launch), which the tool rooms in Online City open.
const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' }
for (const f of ['app.html', 'app.css', 'app.js', 'app-order-assistant.js', 'spark.js', 'app-teach.js', 'app-vault.js', 'app-launch.js', 'app-billboard.js', 'evm.js',
  'q404.js', 'assets.js', 'edgenet.js', 'auth.js', 'phrase.js', 'rewards.js', 'vendor/pq.js', 'vendor/qr.js', 'vendor/bip39-english.js', 'vendor/bloxvault3.js', 'vendor/bloxvault-evm.js',
  'vendor/fonts/jersey-10-latin-400-normal.woff2', 'vendor/fonts/inter-latin-400-normal.woff2', 'vendor/fonts/inter-latin-600-normal.woff2', 'vendor/fonts/caveat-latin-700-normal.woff2',
  'vendor/fonts/jetbrains-mono-latin-400-normal.woff2', 'tokens/sol.png', 'tokens/usdc.png', 'tokens/bblx.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'app.webmanifest'])
  files['/' + f] ||= [f, TYPES[f.split('.').pop()]]

const server = http.createServer(async (req, res) => {
  req.url = req.url.split('?')[0]          // ?look=… and other page options are read by the page itself
  // Only answer requests addressed to this computer.
  if (![`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(req.headers.host)) return res.writeHead(403).end()
  if (req.url === '/model.json') return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ sha256: await modelSha.catch(() => null), kind: SPARK ? 'spark' : 'llm' }))
  if (req.url === '/sample') return res.writeHead(200, { 'content-type': 'application/octet-stream' }).end(sample.subarray(0, size))
  if (req.url === '/chat' && req.method === 'POST') {
    if (req.headers['content-type'] !== 'application/json') return res.writeHead(415).end()
    let body = ''
    for await (const d of req) { body += d; if (body.length > 20000) return res.writeHead(413).end() }
    try {
      const { messages } = JSON.parse(body)
      const asked = String(messages.at(-1)?.content ?? '')
      const fixed = FIXED.find(([re]) => re.test(asked))
      if (fixed) {
        res.writeHead(200, { 'content-type': 'text/event-stream' })
        return res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: fixed[1] } }] })}\n\n`)
      }
      const r = await fetch(`http://127.0.0.1:${LLM}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'system', content: SYSTEM }, ...messages], stream: true, max_tokens: 300, temperature: 0.2, repeat_penalty: 1.1, chat_template_kwargs: { enable_thinking: false } }) })
      if (!r.ok) return res.writeHead(503).end()
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      for await (const part of r.body) res.write(part)
      return res.end()
    } catch { if (!res.headersSent) res.writeHead(503); return res.end() }
  }
  // fonts and other vendored files, without leaving the vendor folder
  const vend = /^\/vendor\/(fonts\/)?[\w.-]+$/.test(req.url) && !req.url.includes('..')
  // any game module at the top level (game.js imports it), so a new module never breaks the terminal version again
  const mod = /^\/[a-z0-9-]+\.js$/.test(req.url) && !['/serve.mjs'].includes(req.url)
  const types = { woff2: 'font/woff2', js: 'text/javascript', wasm: 'application/wasm' }
  const f = files[req.url] || (mod && [req.url.slice(1), 'text/javascript']) || (vend && [req.url.slice(1), types[req.url.split('.').pop()] || 'application/octet-stream'])
  if (!f || !existsSync(join(root, f[0]))) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': f[1] }).end(readFileSync(join(root, f[0])))
})
// Online City: other players on this server. Only this computer's own page may connect.
const HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`]
attachPresence(server, { allow: req => HOSTS.includes(req.headers.host) && (!req.headers.origin || req.headers.origin === `http://${req.headers.host}`) })
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Brainblox: http://localhost:${PORT}  (Ctrl+C to stop)`)
  if (!process.env.NO_OPEN && process.platform === 'darwin') exec(`open http://localhost:${PORT}`)
})
