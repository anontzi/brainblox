// Usage: node serve.mjs /path/to/model.gguf
import http from 'node:http'
import { readFileSync, existsSync, openSync, readSync, closeSync, createReadStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawn, exec } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FIXED, SYSTEM } from './answers.js'
import { checkRepo, summary, explainPrompt, installTool } from './codecheck.mjs'

const root = dirname(fileURLToPath(import.meta.url))
const model = process.argv[2]
if (!model || !existsSync(model)) { console.error('Usage: node serve.mjs /path/to/model.gguf   (or q404.bin for our own model)'); process.exit(1) }
// Q404 (q404.bin) is our own small model: it reads swap orders in the game's own page, so no llama-server is started.
const Q404 = /q404\.bin$/.test(model)
const PORT = Number(process.env.PORT || 8000), LLM = Number(process.env.LLM_PORT || 8080)

// The local model is small: long instructions make it repeat them for every question.
// So it gets one short instruction, and questions about the game's maker are answered here.

const sample = Buffer.alloc(10 * 1024 * 1024)
const fd = openSync(model, 'r'); const size = readSync(fd, sample, 0, sample.length, 0); closeSync(fd)
// sha256 of the whole model, so the game can show which on-chain transaction each block came from (txs.json).
const modelSha = new Promise((done, fail) => { const h = createHash('sha256'); createReadStream(model).on('data', d => h.update(d)).on('end', () => done(h.digest('hex'))).on('error', fail) })

if (!process.env.NO_LLM && !Q404) {
  const llm = spawn('llama-server', ['-m', model, '--host', '127.0.0.1', '--port', String(LLM), '-c', '4096'], { stdio: 'ignore' })
  llm.on('error', () => console.log('Chat is off: llama-server not found. Install with: brew install llama.cpp'))
  llm.on('exit', c => c && console.log(`llama-server stopped (code ${c}). Chat is off. Try: brew upgrade llama.cpp`))
  process.on('exit', () => llm.kill())
  process.on('SIGINT', () => process.exit())
}

const files = { '/': ['play.html', 'text/html'], '/play.html': ['play.html', 'text/html'], '/game.js': ['game.js', 'text/javascript'], '/chars.js': ['chars.js', 'text/javascript'], '/v2.js': ['v2.js', 'text/javascript'], '/hq.js': ['hq.js', 'text/javascript'], '/answers.js': ['answers.js', 'text/javascript'], '/logo.svg': ['logo.svg', 'image/svg+xml'], '/favicon.svg': ['favicon.svg', 'image/svg+xml'], '/favicon-32.png': ['favicon-32.png', 'image/png'], '/touch.js': ['touch.js', 'text/javascript'], '/auth.js': ['auth.js', 'text/javascript'], '/xp.js': ['xp.js', 'text/javascript'], '/hudmin.js': ['hudmin.js', 'text/javascript'], '/edgenet.js': ['edgenet.js', 'text/javascript'], '/phrase.js': ['phrase.js', 'text/javascript'], '/offline.js': ['offline.js', 'text/javascript'], '/monsters.js': ['monsters.js', 'text/javascript'], '/nav.js': ['nav.js', 'text/javascript'], '/bunker.js': ['bunker.js', 'text/javascript'], '/bunker-ui.js': ['bunker-ui.js', 'text/javascript'], '/assets.js': ['assets.js', 'text/javascript'], '/rewards.js': ['rewards.js', 'text/javascript'], '/q404.bin': ['q404.bin', 'application/octet-stream'],
  '/vendor/three.module.js': ['vendor/three.module.js', 'text/javascript'],
  '/vendor/three.core.js': ['vendor/three.core.js', 'text/javascript'],
  '/vendor/vt323.woff2': ['vendor/vt323.woff2', 'font/woff2'],
  '/txs.json': ['txs.json', 'application/json'] }

let checking = false
http.createServer(async (req, res) => {
  req.url = req.url.split('?')[0]          // ?look=… and other page options are read by the page itself
  // Only answer requests addressed to this computer.
  if (![`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(req.headers.host)) return res.writeHead(403).end()
  if (req.url === '/model.json') return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ sha256: await modelSha.catch(() => null), id: Q404 ? 'q404' : null }))
  // The transaction list of the model this server was started with: Core (txs.json), Lite (txs-lite.json) or Q404 (q404-txs.json)
  if (req.url === '/txs.json') {
    const sha = await modelSha.catch(() => null)
    const pick = Q404 ? 'q404-txs.json' : ['txs.json', 'txs-lite.json'].find(f => { try { return JSON.parse(readFileSync(join(root, f), 'utf8')).sha256 === sha } catch { return false } }) || 'txs.json'
    return res.writeHead(200, { 'content-type': 'application/json' }).end(readFileSync(join(root, pick)))
  }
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
  // CHECK terminal in the bunker: clone a GitHub repo and check its Lean / Rust projects on this computer (codecheck.mjs),
  // then the local model explains the first errors. Streams one JSON object per line. One check at a time.
  // JSON only and same origin only, so another website open in the browser cannot start a check.
  if (req.url === '/check' && req.method === 'POST') {
    const origin = req.headers.origin
    if (req.headers['content-type'] !== 'application/json' || (origin && ![`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`].includes(origin))) return res.writeHead(403).end()
    if (checking) return res.writeHead(409, { 'content-type': 'application/json' }).end(JSON.stringify({ error: 'A check is already running.' }))
    let body = ''
    for await (const d of req) { body += d; if (body.length > 2000) return res.writeHead(413).end() }
    let url, skipMissing; try { const j = JSON.parse(body); url = String(j.url || ''); skipMissing = j.skipMissing === true } catch { return res.writeHead(400).end() }
    checking = true
    res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' })
    const send = o => { try { res.write(JSON.stringify(o) + '\n') } catch {} }
    try {
      const result = await checkRepo(url, send, { skipMissing })
      send({ t: 'done', result, summary: summary(result) })
      const q = explainPrompt(result)
      if (q && Q404) send({ t: 'step', text: 'Q404 reads swap orders, it does not explain code. Run the Lite or Core version for explanations.' })
      else if (q && !process.env.NO_LLM) {
        send({ t: 'step', text: 'Asking the AI on this computer what the errors mean' })
        try {
          const r = await fetch(`http://127.0.0.1:${LLM}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ messages: [{ role: 'system', content: 'You explain compiler errors to programmers. Be short and concrete.' }, { role: 'user', content: q }], stream: true, max_tokens: 400, temperature: 0.2, chat_template_kwargs: { enable_thinking: false } }) })
          if (!r.ok) throw new Error()
          let buf = ''
          for await (const part of r.body) {
            buf += Buffer.from(part).toString(); const lines = buf.split('\n'); buf = lines.pop()
            for (const l of lines) { const j = l.startsWith('data: ') && l !== 'data: [DONE]' ? JSON.parse(l.slice(6)) : null; const t = j?.choices?.[0]?.delta?.content; if (t) send({ t: 'ai', text: t }) }
          }
        } catch { send({ t: 'step', text: 'The AI is off (llama-server not running), so no explanation this time.' }) }
      }
    } catch (e) { send({ t: 'done', result: { ok: false, reason: String(e.message || e) }, summary: `✗ ${e.message || e}` }) }
    finally { checking = false; res.end() }
    return
  }
  // CHECK terminal: install Lean (elan) or Rust (rustup) with their official installers when a repo needs them and they are
  // missing. Only these two names are accepted; same guards as /check.
  if (req.url === '/install' && req.method === 'POST') {
    const origin = req.headers.origin
    if (req.headers['content-type'] !== 'application/json' || (origin && ![`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`].includes(origin))) return res.writeHead(403).end()
    if (checking) return res.writeHead(409).end()
    let body = ''
    for await (const d of req) { body += d; if (body.length > 200) return res.writeHead(413).end() }
    let tools; try { tools = JSON.parse(body).tools } catch { return res.writeHead(400).end() }
    if (!Array.isArray(tools) || !tools.length || tools.some(t => !['lean', 'rust'].includes(t))) return res.writeHead(400).end()
    checking = true
    res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' })
    const send = o => { try { res.write(JSON.stringify(o) + '\n') } catch {} }
    try { const ok = []; for (const t of new Set(tools)) ok.push(await installTool(t, send)); send({ t: 'installed', ok: ok.every(Boolean) }) }
    finally { checking = false; res.end() }
    return
  }
  // fonts and other vendored files, without leaving the vendor folder
  const vend = /^\/vendor\/(fonts\/)?[\w.-]+$/.test(req.url) && !req.url.includes('..')
  // any game module at the top level (game.js imports it), so a new module never breaks the terminal version again
  const mod = /^\/[a-z0-9-]+\.js$/.test(req.url) && !['/serve.mjs'].includes(req.url)
  const types = { woff2: 'font/woff2', js: 'text/javascript', wasm: 'application/wasm' }
  const f = files[req.url] || (mod && [req.url.slice(1), 'text/javascript']) || (vend && [req.url.slice(1), types[req.url.split('.').pop()] || 'application/octet-stream'])
  if (!f || !existsSync(join(root, f[0]))) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': f[1] }).end(readFileSync(join(root, f[0])))
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Brainblox: http://localhost:${PORT}  (Ctrl+C to stop)`)
  if (!process.env.NO_OPEN && process.platform === 'darwin') exec(`open http://localhost:${PORT}`)
})
