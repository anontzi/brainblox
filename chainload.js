// Rebuilds the model in the browser from Solana Edgenet: every piece is read from its own transaction,
// checked, and the whole file is checked against its sha256. Then the chat model is loaded from memory.
// Pieces are saved in this browser as they arrive, so the next visit resumes or loads the finished copy.
const SIG = 3734                                   // ML-DSA-44 typed signature entry at the end of each v2 transaction
const LABEL = new TextEncoder().encode('brainblox')
const SAMPLE = 10 * 1024 * 1024
const CMD = 'curl -fsSL https://brainblox.world/play.sh | bash'
const REUPLOAD_KEY = '7CV26dGQxNgHXyUxFSm9dKnHEQUvvdWk2YXX5ouytTCA'   // the ML-DSA key uploading the model again after the Edgenet reset
const explorer = (id, rpc) => `https://explorer.solana.com/tx/${id}?cluster=custom&customUrl=${encodeURIComponent(rpc)}`

const css = `
#cl{position:fixed;inset:0;z-index:100;background:#F4F1FF;color:#1E1650;font-family:Pixel,monospace;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;overflow-y:auto}
#cl canvas.alon{display:block;width:min(812px,100%);max-width:none;height:auto;margin:10px 0 0;flex:none;background:none;border:0;box-shadow:none}
#cl .box{flex:none;width:min(760px,100%);background:#fff;border:3px solid #1E1650;box-shadow:8px 8px 0 #1E1650;padding:22px 24px;text-align:center}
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
#cl .err{color:#b3261e}
#cl .mpick{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:14px 0 4px;text-align:left}
#cl .mc{position:relative;font:inherit;color:inherit;background:#fff;border:3px solid #1E1650;box-shadow:5px 5px 0 #1E1650;padding:16px 16px 14px;margin:0;cursor:pointer;display:flex;flex-direction:column;gap:4px;text-align:left}
#cl .mc:hover:not(:disabled){transform:translate(-2px,-2px);box-shadow:7px 7px 0 #1E1650}
#cl .mc.rec{background:#F4F1FF;border-color:#3B2FC9;box-shadow:5px 5px 0 #3B2FC9}
#cl .mc .tag{position:absolute;top:-14px;left:12px;background:#3B2FC9;color:#fff;font-size:16px;padding:1px 10px;border:2px solid #1E1650}
#cl .mc b{font-size:28px;line-height:1.05}
#cl .mc .sz{font-size:22px;color:#3B2FC9}
#cl .mc .d{font-size:18px;color:#4b3f75;line-height:1.2}
#cl .mc .go{margin-top:8px;font-size:20px;color:#1E1650}
#cl .mc:disabled{cursor:default;opacity:.55}
#cl .mc.ours{grid-column:1/-1;cursor:default;background:#FFF8D6;border-color:#1E1650}
#cl .mc.ours:hover{transform:none;box-shadow:5px 5px 0 #1E1650}
#cl .mc.ours .tag{background:#FFE98A;color:#1E1650}
#cl .mc.ours a{color:#3B2FC9;font-size:18px}
@media (max-width:620px){#cl .mpick{grid-template-columns:1fr;gap:20px}#cl .box{padding:18px 16px}#cl .mc b{font-size:24px}}`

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

// The rebuilt model is kept in this browser (Origin Private File System), in groups of 1,024 pieces, so a
// closed tab resumes where it stopped and a finished copy loads in seconds. Every load checks the sha256 again.
const GROUP = 1024
async function openCache(list) {
  try {
    const top = await navigator.storage.getDirectory()
    const dir = await top.getDirectoryHandle('brainblox-' + list.sha256.slice(0, 16), { create: true })
    navigator.storage.persist?.().catch(() => {})
    const name = g => 'g' + String(g).padStart(4, '0') + '.bin'
    return {
      async groups() { const have = new Set(); for await (const [n] of dir.entries()) { const m = /^g(\d{4})\.bin$/.exec(n); if (m) have.add(+m[1]) } return have },
      async read(g) { return new Uint8Array(await (await (await dir.getFileHandle(name(g))).getFile()).arrayBuffer()) },
      async write(g, bytes) { const w = await (await dir.getFileHandle(name(g), { create: true })).createWritable(); await w.write(bytes); await w.close() },
      async clear() { await top.removeEntry(dir.name, { recursive: true }) },
    }
  } catch { return null }               // no OPFS (old browser, private mode): download every time
}


// Our own model, shown under the two: it is not a world to rebuild, it reads swap orders in the bunker.
const OURS = { name: 'Q404-0.1', title: 'Brainblox', mb: 3.8, where: 'On Solana mainnet, 5,218 transactions', manifest: 'https://solscan.io/tx/5fhYw9P9RtoXuUikowMg3hkkqe9G8AkadSYB4UYLjoiJokJoxzBPhj4wkYAsrsa2it9ry7AKUKSpGbFbvbwJCYU2',
  d: 'Our own model, trained by Brainblox. Not a world to rebuild: it reads your swap orders in the Bunker Assistant, with the internet off.' }

// Two models are on Edgenet: the full one, and a small one that loads fast in a phone or browser tab.
// The world is built from the first 10 MB of either file, so both give a full world to walk in.
const MODELS = [
  { id: 'lite', file: 'txs-lite.json', name: 'SmolLM2-135M', title: 'Lite', mb: 105,
    d: 'Five times smaller: loads faster and uses little memory. Short chat answers, in English.' },
  { id: 'full', file: 'txs.json', name: 'Qwen3.5-0.8B', title: 'Full', mb: 533,
    d: 'The smarter AI. Heavier: about 1 GB of memory, best on a laptop.' },
]
// Alon from the game (crew.png, 120x160 frames: 8 walking, then standing; feet at y=144) under the picker:
// pieces of the model drop in one at a time, he walks over, catches each one and carries it to the stack.
function alonCatches(cv) {
  const g = cv.getContext('2d'), img = new Image(); img.src = 'crew.png'
  const W = cv.width, H = cv.height, FLOOR = H - 14, S = 30, STACK = W - 90, COLS = ['#7b6cf6', '#5fcb6f', '#ffd84d', '#ff7aa8', '#4cc3ff', '#ff9f43']
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let x = 120, dir = 1, frame = 0, last = performance.now(), carry = null, piece = null, wait = .6, stack = [], n = 0
  const cube = (px, py, c, a = 1) => {
    g.globalAlpha = a; g.fillStyle = c; g.fillRect(px, py, S, S)
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(px, py, S, 4)
    g.strokeStyle = '#1e1650'; g.lineWidth = 2; g.strokeRect(px + 1, py + 1, S - 2, S - 2); g.globalAlpha = 1
  }
  function step(dt) {
    if (!piece && !carry && (wait -= dt) <= 0) piece = { x: 40 + Math.random() * (STACK - 140), y: -S, c: COLS[n++ % COLS.length], vy: 0 }
    if (piece) { piece.vy = Math.min(260, piece.vy + 520 * dt); piece.y = Math.min(FLOOR - S, piece.y + piece.vy * dt) }
    const goal = carry ? STACK - 30 : piece ? piece.x + S / 2 : null
    if (goal == null) return
    const d = goal - x
    if (Math.abs(d) > 3) { dir = Math.sign(d); x += dir * 120 * dt; frame += dt * 11; return }
    if (piece && piece.y >= FLOOR - S) { carry = piece; piece = null }
    else if (carry) { stack.push(carry.c); carry = null; wait = .5; if (stack.length > 4) stack = [] }
  }
  function draw(now) {
    if (!cv.isConnected) return
    const dt = Math.min(.05, (now - last) / 1000); last = now
    if (!reduce) step(dt)
    g.clearRect(0, 0, W, H)
    g.fillStyle = 'rgba(30,22,80,.12)'; g.fillRect(0, FLOOR, W, 2)
    stack.forEach((c, i) => cube(STACK, FLOOR - S * (i + 1), c))
    g.font = '20px Pixel, monospace'; g.fillStyle = '#4b3f75'; g.textAlign = 'center'
    g.fillText('rebuilding', STACK + S / 2, FLOOR - S * stack.length - 10)
    if (piece) cube(piece.x, piece.y, piece.c)
    if (img.complete && img.naturalWidth) {
      const walking = !reduce && Math.abs((carry ? STACK - 30 : piece ? piece.x + S / 2 : x) - x) > 3
      const f = walking ? Math.floor(frame) % 8 : 8, k = .8
      g.save(); g.translate(x, FLOOR); if (dir < 0) g.scale(-1, 1)
      g.fillStyle = 'rgba(30,22,80,.18)'; g.beginPath(); g.ellipse(0, 0, 24, 5, 0, 0, 7); g.fill()
      g.drawImage(img, f * 120, 2 * 160, 120, 160, -60 * k, -144 * k, 120 * k, 160 * k)
      g.restore()
      if (carry) cube(x - S / 2, FLOOR - 160 * k + 4 - S, carry.c)
    }
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
}

async function pickModel(root, mobile) {
  const lists = await Promise.all(MODELS.map(m => fetch(m.file).then(r => r.ok ? r.json() : null).catch(() => null)))
  const ready = lists.map(l => !!(l?.pieces?.length && l.size))
  const rec = 'lite'                    // the small one is always the pick for a browser tab
  root.innerHTML = `<div class="box">
    <h2>Pick the AI to rebuild</h2>
    <p class="s">Both are stored on Solana Edgenet in post-quantum transactions. Your world is built from the one you pick.</p>
    <div class="mpick">${MODELS.map((m, k) => {
      const l = lists[k], mb = l ? Math.round(l.size / 1e6) : m.mb, n = l?.pieces?.length
      return `<button class="mc${m.id === rec ? ' rec' : ''}" data-k="${k}"${ready[k] ? '' : ' disabled'}>
        ${m.id === rec ? `<span class="tag">${mobile ? 'Best for your phone' : 'Best in a browser'}</span>` : ''}
        <b>${m.title} · ${m.name}</b>
        <span class="sz">${mb} MB${n ? ` · ${n.toLocaleString('en-US')} pieces` : ''}</span>
        <span class="d">${ready[k] ? m.d : 'Going on chain soon.'}</span>
        <span class="go">${ready[k] ? 'Use this one →' : ''}</span></button>`
    }).join('')}
    <div class="mc ours"><span class="tag">Ours</span>
      <b>${OURS.title} ${OURS.name} · bunker brain</b>
      <span class="sz">${OURS.mb} MB · ${OURS.where}</span>
      <span class="d">${OURS.d}</span>
      <span><a href="${OURS.manifest}" target="_blank" rel="noopener">Manifest on Solscan ↗</a> · <a href="https://github.com/anontzi/brainblox/tree/main/model" target="_blank" rel="noopener">How it was trained ↗</a></span></div></div>
    <div class="tip">On a laptop the full AI runs smoother in your terminal, with one command:<br><code>${CMD}</code></div>
  </div>
  <canvas class="alon" width="812" height="180" aria-label="Alon from the game, catching pieces of the model and stacking them"></canvas>`
  alonCatches(root.querySelector('.alon'))
  const k = await new Promise(r => root.querySelectorAll('.mc[data-k]').forEach(b => b.onclick = () => r(+b.dataset.k)))
  return { model: MODELS[k], list: lists[k] }
}

export async function loadFromChain() {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st)
  const root = document.createElement('div'); root.id = 'cl'; document.body.append(root)
  const mobile = matchMedia('(pointer: coarse)').matches
  const { model, list } = await pickModel(root, mobile)
  const heavy = list && list.size > 300e6
  root.innerHTML = `<div class="box">
    <h2>Setting up from Solana Edgenet</h2>
    <p class="s">Rebuilding ${model.name} from post-quantum transactions, piece by piece.</p>
    <canvas width="520" height="300"></canvas>
    <div class="bar"><i></i></div>
    <div class="row"><span id="clN">Reading the piece list…</span><span id="clMB"></span></div>
    <div class="row"><span id="clTx">&nbsp;</span><span id="clEta"></span></div>
    <div class="tip">${mobile && heavy ? `On a phone this is heavy: about ${Math.round(list.size / 1e6)} MB and 1 GB of memory. It may be slow or close the tab.<br>` : ''}On a laptop it is smoother in your terminal, with one command:<br><code>${CMD}</code></div>
  </div>`
  const $ = s => root.querySelector(s)
  let progress = 0
  const stopAnim = voxelLoop($('canvas'), () => progress)
  const fail = msg => { $('#clN').innerHTML = `<span class="err">${msg}</span>`; throw new Error(msg) }

  if (!list?.pieces?.length || !list.size) fail('The model is not on Edgenet yet. Use the terminal version for now.')
  const rpc = list.network || 'https://edgenet.solana.com', total = list.pieces.length
  const file = new Uint8Array(list.size)
  let done = 0, bytes = 0, lastId = ''
  const groups = Math.ceil(total / GROUP), groupLen = g => Math.min(GROUP, total - g * GROUP)
  const have = new Uint8Array(total), inGroup = new Uint16Array(groups)
  const cache = list.sha256 ? await openCache(list) : null
  if (cache) {
    const saved = await cache.groups().catch(() => new Set())
    if (saved.size) $('#clN').textContent = 'Reading the pieces saved in this browser…'
    for (const g of saved) {
      if (g >= groups) continue
      try {
        const part = await cache.read(g), at = g * GROUP * list.pieceSize
        if (part.length !== Math.min(GROUP * list.pieceSize, list.size - at)) continue
        file.set(part, at); have.fill(1, g * GROUP, g * GROUP + groupLen(g)); inGroup[g] = groupLen(g)
        done += groupLen(g); bytes += part.length; progress = done / total
        $('.bar i').style.width = (progress * 100).toFixed(1) + '%'
      } catch {}
    }
  }
  const fromCache = done, savedAll = done === total
  if (savedAll) { $('h2').textContent = 'Loading your saved copy'; $('.s').textContent = 'Rebuilt from Solana earlier and kept in this browser. Checking it again…' }
  // Solana resets Edgenet now and then, which wipes every transaction. If the first piece in txs.json is gone,
  // say so at once (instead of retrying every piece) and point to the terminal version while the model goes up again.
  if (!savedAll) {
    const first = await fetch(rpc, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getTransaction', params: [list.pieces[0], { encoding: 'base64', commitment: 'confirmed', maxSupportedTransactionVersion: 2 }] }) })
      .then(r => r.json()).catch(() => null)
    if (first && !first.result) {
      stopAnim()
      root.querySelector('.box').innerHTML = `
        <h2>Solana reset Edgenet</h2>
        <p class="s">Edgenet is a test network, and a reset wiped every transaction on it, our model pieces too. We are uploading the model again right now.</p>
        <div class="bar"><i id="clRe"></i></div>
        <div class="row"><span id="clReN">Checking the re-upload…</span><span id="clReP"></span></div>
        <div class="row"><span id="clReTx">&nbsp;</span></div>
        <div class="tip">Play now from your terminal: the AI runs on your computer, no internet needed while you play.<br>
          <code id="clCmd">${CMD}</code><br><button class="ghost" id="clCopy">Copy</button></div>`
      root.querySelector('#clCopy').onclick = async e => { try { await navigator.clipboard.writeText(CMD); e.target.textContent = 'Copied' } catch {} }
      const watch = async () => {
        try {
          const r = await fetch(rpc, { method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getSignaturesForAddress', params: [REUPLOAD_KEY, { limit: 50 }] }) }).then(r => r.json())
          const mine = (r.result || []).filter(x => (/piece \d+\/(\d+)/.exec(x.memo || '') || [])[1] == total)   // only this model's pieces
          const top = Math.max(0, ...mine.map(x => +/piece (\d+)\//.exec(x.memo)[1]))
          const last = mine.find(x => !x.err)
          if (!top || !root.isConnected) return
          const p = Math.min(100, 100 * top / total)
          root.querySelector('#clRe').style.width = p.toFixed(1) + '%'
          root.querySelector('#clReN').textContent = `${top.toLocaleString('en-US')} / ${total.toLocaleString('en-US')} pieces re-uploaded`
          root.querySelector('#clReP').textContent = p.toFixed(1) + '%'
          if (last) root.querySelector('#clReTx').innerHTML = `latest <a href="${explorer(last.signature, rpc)}" target="_blank" rel="noopener">${last.signature.slice(0, 16)}… ↗</a>`
        } catch {}
      }
      watch(); const tick = setInterval(() => root.isConnected ? watch() : clearInterval(tick), 8000)
      throw new Error('Edgenet was reset')
    }
  }
  let writing = Promise.resolve()
  const saveGroup = g => { if (!cache) return; const at = g * GROUP * list.pieceSize
    writing = writing.then(() => cache.write(g, file.subarray(at, Math.min(at + GROUP * list.pieceSize, list.size)))).catch(() => {}) }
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
  const todo = []
  for (let i = 0; i < total; i++) if (!have[i]) todo.push(i)
  let next = 0
  const workers = Array.from({ length: 24 }, async () => {
    while (next < todo.length) {
      const i = todo[next++], n = await getPiece(i)
      done++; bytes += n; lastId = list.pieces[i]; progress = done / total
      const g = Math.floor(i / GROUP); if (++inGroup[g] === groupLen(g)) saveGroup(g)
    }
  })
  const ui = setInterval(() => {
    $('.bar i').style.width = (progress * 100).toFixed(1) + '%'
    $('#clN').textContent = `${done.toLocaleString('en-US')} / ${total.toLocaleString('en-US')} transactions`
    $('#clMB').textContent = `${(bytes / 1e6).toFixed(1)} / ${(list.size / 1e6).toFixed(0)} MB`
    if (lastId) $('#clTx').innerHTML = `latest <a href="${explorer(lastId, rpc)}" target="_blank" rel="noopener">${lastId.slice(0, 14)}… ↗</a>`
    const rate = (done - fromCache) / ((performance.now() - started) / 1000)
    if (rate > 0) $('#clEta').textContent = `about ${Math.ceil((total - done) / rate / 60)} min left`
  }, 250)
  try { await Promise.all(workers) } catch (e) { clearInterval(ui); await writing; fail(e.message + (cache ? ' The pieces read so far are saved: open the page again to continue.' : ' Try again, or use the terminal version.')) }
  await writing
  clearInterval(ui); progress = 1; $('.bar i').style.width = '100%'

  $('#clN').textContent = 'Checking the fingerprint of the whole file…'
  const sha = hex(await crypto.subtle.digest('SHA-256', file))
  if (list.sha256 && sha !== list.sha256) { await cache?.clear().catch(() => {}); fail('The rebuilt file does not match its fingerprint. Nothing was loaded, and the saved copy was removed: open the page again to download it fresh.') }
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
    <p class="s">${savedAll ? `Loaded from the copy saved in this browser, first rebuilt from ${total.toLocaleString('en-US')} transactions` : `${total.toLocaleString('en-US')} transactions read${fromCache ? ` (${fromCache.toLocaleString('en-US')} from the copy saved in this browser)` : ''}`} · sha256 matches <code>${sha.slice(0, 16)}…</code></p>
    <p class="s">${ai ? 'The AI is loaded in this tab.' : 'The game is ready. Chat could not load in this browser.'}</p>
    <h2 style="margin-top:14px">Now turn off your internet.</h2>
    <p class="s">Wi-Fi off, or airplane mode. Then play: nothing here needs the network. You only turn it back on to sync your XP.</p>
    <div class="net on" id="clNet">You are online</div><br>
    <button id="clPlay" disabled>Play offline</button>
    <div class="tip">${cache ? 'The model stays saved in this browser, so next time it loads in seconds. ' : ''}Opening the page again needs the internet for the page itself.${cache ? '<br><button class="ghost" id="clAgain">Download again from chain</button>' : ''}</div>`
  const net = $('#clNet'), play = $('#clPlay')
  const check = () => { const off = !navigator.onLine; net.className = 'net ' + (off ? 'off' : 'on'); net.textContent = off ? 'Offline. Nice.' : 'You are online'; play.disabled = !off }
  addEventListener('online', check); addEventListener('offline', check); check()
  if ($('#clAgain')) $('#clAgain').onclick = async () => { $('#clAgain').disabled = true; await cache.clear().catch(() => {}); location.reload() }
  await new Promise(r => { play.onclick = r })
  removeEventListener('online', check); removeEventListener('offline', check)
  root.remove(); st.remove()
  return { sample: file.subarray(0, Math.min(SAMPLE, file.length)).slice(), ai, list, sha }
}
