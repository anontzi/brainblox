// Sets the hosted game up in this tab with Q404 Spark, our own model: downloads the file, checks its sha256, builds the
// world from its bytes, and loads Spark for chat with Q404-0.1 as the backup for swap orders. Spark is on Solana mainnet:
// q404-spark-txs.json lists the transaction of every 723-byte piece, so each block links to its own.
// (Lite and Core, the Edgenet models, run from the terminal: play-llm.sh.)
const SPARK = { file: 'q404-spark.gguf', sha256: 'cbf896229bda03b95823f8475bdd13c35a4387dae1b61a92bd248fb1b3be65c8' }
const SAMPLE = 10 * 1024 * 1024
const CMD = 'curl -fsSL https://brainblox.world/play.sh | bash'

const css = `
#cl{position:fixed;inset:0;z-index:100;background:#F4F1FF;color:#1E1650;font-family:Pixel,monospace;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding:18px;overflow-y:auto}
#cl>:first-child{margin-top:auto}#cl>:last-child{margin-bottom:auto}
#cl canvas.alon{display:block;width:min(1032px,100%);max-width:none;height:auto;margin:10px 0 0;flex:none;background:none;border:0;box-shadow:none}
#cl .box{position:relative;flex:none;width:min(980px,100%);background:#fff;border:3px solid #1E1650;box-shadow:8px 8px 0 #1E1650;padding:22px 24px;text-align:center}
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
@media (max-width:620px){#cl .box{padding:18px 16px}}`

export async function sparkChain() {
  const d = await fetch('q404-spark-txs.json').then(r => r.ok ? r.json() : null).catch(() => null)
  return d?.sha256 !== SPARK.sha256 ? null : { model: 'Brainblox Q404 Spark', network: 'mainnet', size: d.size, sha256: d.sha256, pieceSize: 723, pieces: d.txs.slice(0, d.pieces), manifestTx: d.txs[d.pieces] }
}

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

// The crew from the game (crew.png rows: Rizz 0, Sigma 1, Aura 2; 120x160 frames: 8 walking, then standing; feet at
// y=144) build together under the picker: pieces of the model drop in, the nearest free one walks over, catches it and
// carries it to the tower in the middle. A full tower ("rebuilt") starts over.
function crewBuilds(cv) {
  const g = cv.getContext('2d'), img = new Image(); img.src = 'crew.png'
  const W = cv.width, H = cv.height, FLOOR = H - 16, S = 28, TOWER = W / 2 - S / 2, FULL = 4, K = .72
  const COLS = ['#7b6cf6', '#5fcb6f', '#ffd84d', '#ff7aa8', '#4cc3ff', '#ff9f43']
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const crew = [['Rizz', 0, .03, .36], ['Aura', 2, .36, .64], ['Sigma', 1, .64, .97]].map(([name, row, a, b]) => ({ name, row, lo: W * a, hi: W * b, x: W * (a + b) / 2, dir: 1, frame: row * 3, job: null, carry: null, roam: null, rest: Math.random() }))
  let turn = 0
  let pieces = [], tower = [], n = 0, last = performance.now(), next = .3, done = 0
  const cube = (px, py, c) => {
    g.fillStyle = c; g.fillRect(px, py, S, S)
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(px, py, S, 5)
    g.strokeStyle = '#1e1650'; g.lineWidth = 2; g.strokeRect(px + 1, py + 1, S - 2, S - 2)
  }
  function step(dt) {
    if (done > 0) { if ((done -= dt) <= 0) tower = []; }
    if ((next -= dt) <= 0 && pieces.length < 3 && done <= 0) {
      const m = [0, 1, 2].map(i => crew[(turn + i) % crew.length]).find(c => !c.carry && !pieces.some(p => p.who === c)); turn++
      if (m) {                                  // each piece drops in someone's own part of the floor, one at a time each
      let x; do x = m.lo + 10 + Math.random() * (m.hi - m.lo - 20 - S); while (Math.abs(x - TOWER) < 60)
      pieces.push({ x, y: -S, vy: 0, c: COLS[n++ % COLS.length], who: m }) }
      next = .7 + Math.random() * .6
    }
    for (const p of pieces) { p.vy = Math.min(300, p.vy + 560 * dt); p.y = Math.min(FLOOR - S, p.y + p.vy * dt) }
    for (const p of pieces) if (!p.who.job && !p.who.carry && !pieces.some(q => q !== p && q.who === p.who && p.who.job === q)) p.who.job = p
    for (const m of crew) if (!m.job && !m.carry) {      // nothing to carry: stroll around in their own part, never stand still for long
      if (m.roam == null && (m.rest -= dt) <= 0) m.roam = m.lo + 20 + Math.random() * (m.hi - m.lo - 40)
    }
    for (const m of crew) {
      const goal = m.carry ? TOWER + S / 2 + (m.x < TOWER ? -34 : 34) : m.job ? m.job.x + S / 2 : m.roam
      if (goal == null) continue
      const d = goal - m.x
      if (Math.abs(d) > 3) { const v = m.job || m.carry ? 115 : 60; m.dir = Math.sign(d); m.x += m.dir * v * dt; m.frame += dt * v / 10.5; continue }
      if (!m.job && !m.carry) { m.roam = null; m.rest = .6 + Math.random() * 1.4; continue }
      if (m.job && m.job.y >= FLOOR - S) { m.carry = m.job; pieces = pieces.filter(p => p !== m.job); m.job = null }
      else if (m.carry) { m.dir = m.x < TOWER ? 1 : -1; tower.push(m.carry.c); m.carry = null; if (tower.length >= FULL) done = 1.6 }
    }
  }
  function draw(now) {
    if (!cv.isConnected) return
    const dt = Math.min(.05, (now - last) / 1000); last = now
    if (!reduce) step(dt)
    g.clearRect(0, 0, W, H)
    g.fillStyle = 'rgba(30,22,80,.12)'; g.fillRect(0, FLOOR, W, 2)
    tower.forEach((c, i) => cube(TOWER, FLOOR - S * (i + 1), c))
    g.font = '20px Pixel, monospace'; g.fillStyle = '#4b3f75'; g.textAlign = 'center'
    g.fillText(done > 0 ? 'rebuilt ✓' : 'rebuilding', TOWER + S / 2, FLOOR - S * FULL - 14)
    for (const p of pieces) cube(p.x, p.y, p.c)
    if (img.complete && img.naturalWidth) for (const m of crew) {
      const tgt = m.carry ? TOWER + S / 2 + (m.x < TOWER ? -34 : 34) : m.job ? m.job.x + S / 2 : m.roam
      const walking = !reduce && tgt != null && Math.abs(tgt - m.x) > 3
      const f = walking ? Math.floor(m.frame) % 8 : 8
      g.save(); g.translate(m.x, FLOOR); if (m.dir < 0) g.scale(-1, 1)
      g.fillStyle = 'rgba(30,22,80,.18)'; g.beginPath(); g.ellipse(0, 0, 22, 5, 0, 0, 7); g.fill()
      g.drawImage(img, f * 120, m.row * 160, 120, 160, -60 * K, -144 * K, 120 * K, 160 * K)
      g.restore()
      g.font = '15px Pixel, monospace'; g.fillStyle = '#1e1650'; g.fillText(m.name, m.x, FLOOR - 144 * K - (m.carry ? S + 6 : 4))
      if (m.carry) cube(m.x - S / 2, FLOOR - 144 * K + 2 - S, m.carry.c)
    }
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
}

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')

export async function loadModel() {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st)
  const root = document.createElement('div'); root.id = 'cl'; document.body.append(root)
  root.innerHTML = `<div class="box">
    <h2>Setting up Q404 Spark</h2>
    <p class="s">Our own model, trained by Brainblox. 20 MB, runs on this device. Your world is built from its bytes.</p>
    <canvas width="520" height="300"></canvas>
    <div class="bar"><i></i></div>
    <div class="row"><span id="clN">Downloading q404-spark.gguf…</span><span id="clMB"></span></div>
    <div class="tip">Rather use your terminal? One command:<br><code>${CMD}</code></div>
  </div>
  <canvas class="alon" width="1032" height="180" aria-label="Rizz, Aura and Sigma from the game, catching pieces of the model and building a tower together"></canvas>`
  const $ = s => root.querySelector(s)
  const cvs = $('.alon'); if (cvs.clientWidth < 700) { cvs.width = 620; cvs.height = 200 }   // phones: a narrower stage, so the crew stays big
  crewBuilds(cvs)
  let progress = 0
  const stopAnim = voxelLoop($('canvas'), () => progress)
  const fail = msg => { $('#clN').innerHTML = `<span class="err">${msg}</span>`; throw new Error(msg) }

  const res = await fetch(SPARK.file).catch(() => null)
  if (!res?.ok) fail('Q404 Spark did not load. Check your internet and open the page again.')
  const total = +res.headers.get('content-length') || 20e6, parts = []
  let got = 0
  for (const rd = res.body.getReader(); ;) {
    const { value, done } = await rd.read().catch(() => fail('The download stopped. Check your internet and open the page again.')); if (done) break
    parts.push(value); got += value.length; progress = Math.min(1, got / total)
    $('.bar i').style.width = (progress * 100).toFixed(1) + '%'; $('#clMB').textContent = `${(got / 1e6).toFixed(1)} MB`
  }
  const file = new Uint8Array(got); { let at = 0; for (const p of parts) { file.set(p, at); at += p.length } }
  $('#clN').textContent = 'Checking the fingerprint of the whole file…'
  const sha = hex(await crypto.subtle.digest('SHA-256', file))
  if (sha !== SPARK.sha256) fail('The file does not match its fingerprint. Nothing was loaded. Open the page again.')

  $('#clN').textContent = 'Loading Q404 Spark into this tab…'
  const { createSpark } = await import('./spark.js')
  let spark = null
  try { spark = createSpark(file.buffer) } catch (e) { console.warn(e) }
  // Q404-0.1 (3.8 MB) reads a swap order when Spark does not. Its file is checked the same way, against q404-txs.json.
  let order = null
  try {
    const [list, bin] = await Promise.all([fetch('q404-txs.json').then(r => r.json()), fetch('q404.bin').then(r => r.ok ? r.arrayBuffer() : null)])
    if (bin && hex(await crypto.subtle.digest('SHA-256', bin)) === list.sha256) order = (await import('./q404.js')).createOrderModel(new Uint8Array(bin))
  } catch (e) { console.warn(e) }

  // Which mainnet transaction holds each piece. Read now, while there is still a connection.
  const chain = await sparkChain()

  // Last step: prove it runs offline. Online City stays online, so it goes straight in.
  stopAnim()
  let city = false; try { city = localStorage.getItem('brainblox-hunt-mode') === 'city' } catch {}
  if (city) { root.remove(); st.remove(); return { sample: file.subarray(0, Math.min(SAMPLE, file.length)).slice(), ai: { spark, q404: order }, sha, chain } }
  root.querySelector('.box').innerHTML = `
    <h2>Q404 Spark is ready</h2>
    <p class="s">${(file.length / 1e6).toFixed(1)} MB · sha256 <code>${sha.slice(0, 16)}…</code></p>
    <p class="s">${matchMedia('(pointer: coarse)').matches ? globalThis.__SOON ? 'Explore and earn XP.' : 'Explore and earn XP. To chat or swap with Spark, pick AI Spark in the menu.' : spark ? globalThis.__SOON ? 'Ask it about Brainblox.' : 'Ask it about Brainblox, or say "swap 1 sol to usdc" and sign the order with your own ML-DSA key.' : 'The game is ready. Chat could not load in this browser.'}</p>
    <h2 style="margin-top:14px">Now turn off your internet.</h2>
    <p class="s">Wi-Fi off, or airplane mode. Then play: nothing here needs the network. You only turn it back on to sync your XP.</p>
    <div class="net on" id="clNet">You are online</div><br>
    <button id="clPlay" disabled>Play offline</button>`
  const net = $('#clNet'), play = $('#clPlay')
  const check = () => { const off = !navigator.onLine; net.className = 'net ' + (off ? 'off' : 'on'); net.textContent = off ? 'Offline. Nice.' : 'You are online'; play.disabled = !off }
  addEventListener('online', check); addEventListener('offline', check); check()
  await new Promise(r => { play.onclick = r })
  removeEventListener('online', check); removeEventListener('offline', check)
  root.remove(); st.remove()
  return { sample: file.subarray(0, Math.min(SAMPLE, file.length)).slice(), ai: { spark, q404: order }, sha, chain }
}
