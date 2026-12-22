// Rebuilds the model in the browser from Solana Edgenet: every piece is read from its own transaction,
// checked, and the whole file is checked against its sha256. Then the chat model is loaded from memory.
const SIG = 3734                                   // ML-DSA-44 typed signature entry at the end of each v2 transaction
const LABEL = new TextEncoder().encode('brainblox')
const SAMPLE = 10 * 1024 * 1024
const CMD = 'curl -fsSL https://anontzi.github.io/brainblox/play.sh | bash'
const explorer = (id, rpc) => `https://explorer.solana.com/tx/${id}?cluster=custom&customUrl=${encodeURIComponent(rpc)}`

const css = `
#cl{position:fixed;inset:0;z-index:100;background:#F4F1FF;color:#1E1650;font-family:Pixel,monospace;display:flex;align-items:center;justify-content:center;padding:18px}
#cl .box{width:min(760px,100%);background:#fff;border:3px solid #1E1650;box-shadow:8px 8px 0 #1E1650;padding:22px 24px;text-align:center}
#cl h2{font-size:clamp(28px,5vw,42px);line-height:1;margin:0 0 4px}
#cl .s{font-size:20px;color:#4b3f75;margin:0 0 6px}
#cl canvas{width:100%;max-width:520px;height:auto;display:block;margin:4px auto}
#cl .bar{height:22px;border:3px solid #1E1650;background:#ECE9FF;margin:8px 0}
#cl .bar i{display:block;height:100%;width:0;background:repeating-linear-gradient(90deg,#3B2FC9 0 12px,#6F63F0 12px 24px)}
#cl .row{display:flex;justify-content:space-between;gap:12px;font-size:20px;flex-wrap:wrap}
#cl a{color:#3B2FC9}
#cl .tip{margin-top:14px;font-size:18px;color:#4b3f75;border-top:2px dashed #d9ceff;padding-top:10px}
#cl code{font-size:15px;background:#F4F1FF;border:2px solid #d9ceff;padding:2px 6px;display:inline-block;margin-top:4px;word-break:break-all}
#cl button{font:inherit;font-size:26px;padding:8px 26px;margin:10px 6px 0;border:3px solid #1E1650;background:#3B2FC9;color:#fff;box-shadow:4px 4px 0 #1E1650;cursor:pointer}
#cl button.ghost{background:#fff;color:#1E1650;font-size:20px}
#cl button:disabled{opacity:.45;cursor:default}
#cl .net{display:inline-block;padding:4px 14px;border:3px solid #1E1650;font-size:24px;margin:8px 0}
#cl .net.on{background:#FFE98A}#cl .net.off{background:#9dffbe}
#cl .err{color:#b3261e}`

// building, holding, then breaking apart a voxel stack, again and again while the download runs
function voxelLoop(canvas, getProgress) {
  const g = canvas.getContext('2d'), N = 6, L = 3, TW = 22, TH = 11
  const cells = []
  for (let z = 0; z < L; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) cells.push({ x, y, z, a: Math.random() * 6.28, d: 160 + Math.random() * 220, o: (z * N * N + y * N + x) / (N * N * L) })
  const shade = (h, l) => `hsl(${h},70%,${l}%)`
  let stop = false
  function frame(now) {
    if (stop) return
    const t = (now / 1000) % 3.2, p = getProgress()
    g.clearRect(0, 0, canvas.width, canvas.height)
    const build = Math.min(1, t / 1.5), hold = t < 2.1, out = Math.max(0, (t - 2.1) / 1.1)
    const order = [...cells].sort((a, b) => (a.x + a.y) - (b.x + b.y) || a.z - b.z)
    for (const c of order) {
      const k = Math.min(1, Math.max(0, (build - c.o * .7) / .3)), e = 1 - Math.pow(1 - k, 3)
      const fly = (1 - e) + (hold ? 0 : Math.pow(out, 2) * (.4 + c.o))
      if (k <= 0 || fly > 1.6) continue
      const ox = canvas.width / 2 + (c.x - c.y) * TW + Math.cos(c.a) * c.d * fly
      const oy = 70 + (c.x + c.y) * TH - c.z * 18 + Math.sin(c.a) * c.d * fly * .6
      const filled = c.o <= p, h = filled ? 252 + c.z * 6 : 250, l = filled ? 46 + c.z * 8 : 88
      g.globalAlpha = Math.max(0, 1 - Math.max(0, fly - .8))
      g.fillStyle = shade(h, l); g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + TW, oy + TH); g.lineTo(ox, oy + 2 * TH); g.lineTo(ox - TW, oy + TH); g.fill()
      g.fillStyle = shade(h, l - 10); g.beginPath(); g.moveTo(ox - TW, oy + TH); g.lineTo(ox, oy + 2 * TH); g.lineTo(ox, oy + 2 * TH + 18); g.lineTo(ox - TW, oy + TH + 18); g.fill()
      g.fillStyle = shade(h, l - 20); g.beginPath(); g.moveTo(ox + TW, oy + TH); g.lineTo(ox, oy + 2 * TH); g.lineTo(ox, oy + 2 * TH + 18); g.lineTo(ox + TW, oy + TH + 18); g.fill()
    }
    g.globalAlpha = 1
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  return () => stop = true
}

function find(hay, needle, from = 0) {
  outer: for (let i = from; i <= hay.length - needle.length; i++) { for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer; return i }
  return -1
}
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')

export async function loadFromChain() {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st)
  const root = document.createElement('div'); root.id = 'cl'; document.body.append(root)
  const mobile = matchMedia('(pointer: coarse)').matches
  root.innerHTML = `<div class="box">
    <h2>Setting up from Solana Edgenet</h2>
    <p class="s">Rebuilding the model from post-quantum transactions, piece by piece.</p>
    <canvas width="520" height="300"></canvas>
    <div class="bar"><i></i></div>
    <div class="row"><span id="clN">Reading the piece list…</span><span id="clMB"></span></div>
    <div class="row"><span id="clTx">&nbsp;</span><span id="clEta"></span></div>
    <div class="tip">${mobile ? 'On a phone this is heavy: about 533 MB and 1 GB of memory. It may be slow or close the tab.<br>' : ''}On a laptop it is smoother in your terminal, with one command:<br><code>${CMD}</code></div>
  </div>`
  const $ = s => root.querySelector(s)
  let progress = 0
  const stopAnim = voxelLoop($('canvas'), () => progress)
  const fail = msg => { $('#clN').innerHTML = `<span class="err">${msg}</span>`; throw new Error(msg) }

  const list = await fetch('txs.json').then(r => r.ok ? r.json() : null).catch(() => null)
  if (!list?.pieces?.length || !list.size) fail('The model is not on Edgenet yet. Use the terminal version for now.')
  const rpc = list.network || 'https://edgenet.solana.com', total = list.pieces.length
  const file = new Uint8Array(list.size)
  let done = 0, bytes = 0, lastId = ''
  const started = performance.now()

  async function getPiece(i) {
    for (let attempt = 1; ; attempt++) {
      try {
        const r = await fetch(rpc, { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: i, method: 'getTransaction', params: [list.pieces[i], { encoding: 'base64', commitment: 'confirmed', maxSupportedTransactionVersion: 2 }] }) })
        if (!r.ok) throw new Error('HTTP ' + r.status)
        const j = await r.json(); if (!j.result) throw new Error('missing')
        const tx = b64(j.result.transaction[0]), at = find(tx, LABEL, 40)
        if (at < 0) throw new Error('no label')
        const v = new DataView(tx.buffer, at + LABEL.length, 8)
        if (v.getUint32(0, true) !== i || v.getUint32(4, true) !== total) throw new Error('wrong piece')
        const len = Math.min(list.pieceSize, list.size - i * list.pieceSize), from = at + LABEL.length + 8
        if (from + len > tx.length - SIG) throw new Error('wrong size')
        const piece = tx.subarray(from, from + len)
        file.set(piece, i * list.pieceSize)
        return piece.length
      } catch (e) {
        if (attempt >= 6) throw new Error(`Piece ${i + 1} could not be read: ${e.message}`)
        await new Promise(r => setTimeout(r, 400 * 2 ** attempt))
      }
    }
  }
  let next = 0
  const workers = Array.from({ length: 24 }, async () => {
    while (next < total) {
      const i = next++, n = await getPiece(i)
      done++; bytes += n; lastId = list.pieces[i]; progress = done / total
    }
  })
  const ui = setInterval(() => {
    $('.bar i').style.width = (progress * 100).toFixed(1) + '%'
    $('#clN').textContent = `${done.toLocaleString('en-US')} / ${total.toLocaleString('en-US')} transactions`
    $('#clMB').textContent = `${(bytes / 1e6).toFixed(1)} / ${(list.size / 1e6).toFixed(0)} MB`
    if (lastId) $('#clTx').innerHTML = `latest <a href="${explorer(lastId, rpc)}" target="_blank" rel="noopener">${lastId.slice(0, 14)}… ↗</a>`
    const rate = done / ((performance.now() - started) / 1000)
    if (rate > 0) $('#clEta').textContent = `about ${Math.ceil((total - done) / rate / 60)} min left`
  }, 250)
  try { await Promise.all(workers) } catch (e) { clearInterval(ui); fail(e.message + ' Try again, or use the terminal version.') }
  clearInterval(ui); progress = 1; $('.bar i').style.width = '100%'

  $('#clN').textContent = 'Checking the fingerprint of the whole file…'
  const sha = hex(await crypto.subtle.digest('SHA-256', file))
  if (list.sha256 && sha !== list.sha256) fail('The rebuilt file does not match its fingerprint. Nothing was loaded.')
  const blob = new Blob([file], { type: 'application/octet-stream' })

  $('#clN').textContent = 'Loading the AI into this tab…'
  let ai = null
  try {
    const { Wllama } = await import('./vendor/wllama/index.js')
    ai = new Wllama({ default: new URL('vendor/wllama/wllama.wasm', import.meta.url).href })
    await ai.loadModel([blob], { n_ctx: 2048 })
  } catch (e) { ai = null; console.warn(e) }

  // Last step: prove it runs offline.
  stopAnim()
  root.querySelector('.box').innerHTML = `
    <h2>All ${(list.size / 1e6).toFixed(0)} MB rebuilt from Solana</h2>
    <p class="s">${total.toLocaleString('en-US')} transactions read · sha256 matches <code>${sha.slice(0, 16)}…</code></p>
    <p class="s">${ai ? 'The AI is loaded in this tab.' : 'The game is ready. Chat could not load in this browser.'}</p>
    <h2 style="margin-top:14px">Now turn off your internet.</h2>
    <p class="s">Wi-Fi off, or airplane mode. Then play: nothing here needs the network anymore.</p>
    <div class="net on" id="clNet">You are online</div><br>
    <button id="clPlay" disabled>Play offline</button><button class="ghost" id="clSkip">Play online anyway</button>
    <div class="tip">Keep this tab open: reloading the page needs the internet again.</div>`
  const net = $('#clNet'), play = $('#clPlay')
  const check = () => { const off = !navigator.onLine; net.className = 'net ' + (off ? 'off' : 'on'); net.textContent = off ? 'Offline. Nice.' : 'You are online'; play.disabled = !off }
  addEventListener('online', check); addEventListener('offline', check); check()
  await new Promise(r => { play.onclick = r; $('#clSkip').onclick = r })
  removeEventListener('online', check); removeEventListener('offline', check)
  root.remove(); st.remove()
  return { sample: file.subarray(0, Math.min(SAMPLE, file.length)).slice(), ai }
}
