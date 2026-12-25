import * as THREE from 'three'
import { chooseLook, saveLook, startV2, SWIM_EYE } from './v2.js'
import { CHARACTERS, makeCharacter, animate, addGun } from './chars.js'
import { FIXED, SYSTEM, COMPLAINT, JOKES } from './answers.js'
const $ = id => document.getElementById(id)
const W = 320, H = 288, CHUNK = W * H, GAP = 6, NEAR = 64
// Look: 'classic' (the original blocks) or the V2 look in 'high' or 'lite' quality (v2.js). The game is the same in all.
const LOOK = chooseLook(), V2 = LOOK !== 'classic'

await document.fonts.load('40px Pixel')
// Running serve.mjs gives your own file at ./sample. The hosted page rebuilds the model from Solana Edgenet
// (chainload.js); if that is not possible it points to the terminal version.
const SIZE = 10 * 1024 * 1024
let AI = null
// Proof that these bytes are the ones on Solana: txs.json lists every piece's transaction, and the sha256 of the
// whole model must match it (rebuilt from chain in the browser, or the file serve.mjs was started with).
let CHAIN = null, FILE_SHA = null
async function loadSample() {
  const local = await fetch('sample').catch(() => null)
  if (local?.ok) {
    const buf = await local.arrayBuffer()
    CHAIN = await fetch('txs.json').then(r => r.ok ? r.json() : null).catch(() => null)
    const info = await fetch('model.json').then(r => r.ok ? r.json() : null).catch(() => null)
    FILE_SHA = info?.sha256 || null
    // started with q404.bin (play.sh q404): our own model reads swap orders in this page, like on brainblox.world
    if (info?.id === 'q404' && CHAIN) {
      const l = CHAIN
      CHAIN = { model: 'Brainblox Q404-0.1', network: 'mainnet', size: l.size, sha256: l.sha256, pieceSize: 723, pieces: l.txs.slice(0, l.pieces) }
      try { const { createOrderModel } = await import('./q404.js'); AI = { q404: createOrderModel(new Uint8Array(buf)) } } catch (e) { console.warn(e) }
    }
    const { askOffline } = await import('./offline.js')
    await askOffline('The model and the game are running on this computer.')
    return buf
  }
  try {
    const { loadFromChain } = await import('./chainload.js')
    const r = await loadFromChain(); AI = r.ai; CHAIN = r.list; FILE_SHA = r.sha; return r.sample
  } catch (e) {
    console.warn(e)
    // the setup screen already shows the terminal command; only if it is missing is it added here
    if (e.message !== 'Edgenet was reset' && !document.querySelector('#cl .tip')) {
      const note = document.getElementById('cl')?.querySelector('.box') || document.body.appendChild(document.createElement('div'))
      const p = note.appendChild(document.createElement('p')); p.style.cssText = 'margin-top:14px;font-size:20px'
      p.innerHTML = 'Play from your terminal instead, it runs on your computer:<br><code>curl -fsSL https://brainblox.world/play.sh | bash</code>'
    }
    await new Promise(() => {})
  }
}
const data = new Uint8Array(await loadSample())
// Q404 mode: the order assistant answers the chat instead of a language model
const Q404_MODEL = AI?.q404 || null
const Q404 = AI?.q404 ? createAssistant(AI.q404) : null
// a swap verb in a message Q404 reads as a swap but without both tokens ("can you help swap my sol")
const SWAPWORD = /\b(swap|swp|swpa|trade|exchange|convert|buy|sell|tukar|échange|echange|cambia|tausch|wissel)\w*|обмен|поменя|换|兑换/i
let ORDER = Q404                       // the order assistant: Q404 mode, or made on the first swap message in Lite and Core
let PENDING = null                     // the order the Q404 chat built, filled in when the player uses the Swap terminal
if (Q404) AI = null
if (Q404) {
  document.querySelector('#chat > b').innerHTML = 'Chat with Brainblox Q404-0.1 <span class="d">· swap orders, offline</span>'
  document.getElementById('q').placeholder = 'Try: swap 1 sol to usdc   (help lists every command)'
  const tag = [...document.querySelectorAll('#start > p')].find(e => /Edgenet/.test(e.textContent)); if (tag) tag.textContent = 'Walk inside Brainblox Q404-0.1, our own AI, stored on Solana mainnet.'
  document.querySelector('#chat > small').textContent = 'Our own small model. It only reads swap orders; check the order before you sign.'
}
import { addTouchControls } from './touch.js'
import { ensureKey } from './auth.js'
import { startXP } from './xp.js'
import { foldCards } from './hudmin.js'
import { startMonsters } from './monsters.js'
import { startNav } from './nav.js'
import { addBunker, addRoom, solidAt, spotAt, inRoom, SPOTS, ROOM_START, BUNKER_DOOR } from './bunker.js'
import { startBunkerUI } from './bunker-ui.js'
import { createAssistant, HELP, EXAMPLES } from './order-assistant.js'
import { asset, chainOf } from './assets.js'
import qrcode from './vendor/qr.js'
import { addHQ, addHQRoom } from './hq.js'
import { askOffline } from './offline.js'
import { startTeach, loadQ404 } from './teach.js'
foldCards()
let XP = null, KEY = null
const chunks = Math.ceil(data.length / CHUNK), cols = Math.ceil(Math.sqrt(chunks))
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
const short = h => h.slice(0, 10) + '…' + h.slice(-8)
const EDGENET_CLUSTER = 'edgenet'
const hashOf = async i => hex(await crypto.subtle.digest('SHA-256', data.slice(i * CHUNK, (i + 1) * CHUNK)))
const saved = []                       // hash of each area as loaded
const savedHash = async i => saved[i] ??= await hashOf(i)
// On chain only if the whole file's sha256 matches the one the uploaded pieces add up to.
const ON_CHAIN = !!(CHAIN?.pieces?.length && FILE_SHA && FILE_SHA === CHAIN.sha256), PIECE = CHAIN?.pieceSize || 4096
const pieceOf = k => Math.floor(k / PIECE)
const txOfPiece = p => ON_CHAIN ? CHAIN.pieces[p] ?? null : null
const piecesOf = i => [pieceOf(i * CHUNK), pieceOf(Math.min(data.length, (i + 1) * CHUNK) - 1)]
const txOf = async i => txOfPiece(piecesOf(i)[0])

// 256 colours: the first hex digit picks the hue, the second the lightness.
const pal = [...Array(256)].map((_, b) => new THREE.Color().setHSL((b >> 4) / 16, .65, .32 + (b & 15) * .032, THREE.SRGBColorSpace))
const rgb = pal.map(c => { const s = c.clone().convertLinearToSRGB(); return [s.r * 255, s.g * 255, s.b * 255] })

// Zero bytes are very common, so draw them as plain grey stone.
pal[0].set(0x77777f); rgb[0] = [0x77, 0x77, 0x7f]
const scene = new THREE.Scene()
scene.background = new THREE.Color(0xc9c0ff); scene.fog = new THREE.Fog(0xc9c0ff, 250, 1400)
const cam = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, .1, 3000); cam.rotation.order = 'YXZ'
const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight)
document.body.prepend(renderer.domElement)
addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight) })
if (!V2) { scene.add(new THREE.HemisphereLight(0xffffff, 0x554488, 2.2)); const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(3, 8, 5); scene.add(sun) }

// Areas: one flat texture each for the distance.
const origin = i => [(i % cols) * (W + GAP), Math.floor(i / cols) * (H + GAP)]
const textures = []
function paint(i) {
  const px = textures[i].image.data
  for (let k = 0; k < CHUNK; k++) {
    const b = data[i * CHUNK + k], o = k * 4
    if (i * CHUNK + k >= data.length) { px[o + 3] = 0; continue }
    px[o] = rgb[b][0]; px[o + 1] = rgb[b][1]; px[o + 2] = rgb[b][2]; px[o + 3] = 255
  }
  textures[i].needsUpdate = true
}
function label(lines, x, z) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 160
  const g = c.getContext('2d'); g.fillStyle = '#17152b'; g.fillRect(0, 0, 640, 160)
  g.fillStyle = '#fff'; g.font = '60px Pixel'; g.fillText(lines[0], 30, 66); g.fillStyle = '#aaa6d0'; g.font = '46px Pixel'; g.fillText(lines[1], 30, 122)
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) })); s.scale.set(32, 8, 1); s.position.set(x, 18, z); scene.add(s)
}
for (let i = 0; i < chunks; i++) {
  const [x, z] = origin(i)
  const t = new THREE.DataTexture(new Uint8Array(CHUNK * 4), W, H); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter
  textures[i] = t; paint(i)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute([x, .98, z, x + W, .98, z, x, .98, z + H, x + W, .98, z + H], 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); geo.setIndex([0, 2, 1, 1, 2, 3])
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true })))
  if (!V2) scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([[0, 0], [W, 0], [W, H], [0, H], [0, 0]].map(([a, b]) => new THREE.Vector3(x + a, 1.1, z + b))), new THREE.LineBasicMaterial({ color: 0xffffff })))
  { const [a, b] = piecesOf(i); label([`Chunk ${i + 1} of ${chunks}`, ON_CHAIN ? `On chain · pieces ${(a + 1).toLocaleString('en-US')}–${(b + 1).toLocaleString('en-US')}` : 'Not the file on chain'], x + 24, z + 24) }
}

// Block lookup. Returns the byte index at world cell (x, z), or -1.
function indexAt(x, z) {
  if (x < 0 || z < 0) return -1
  const cx = Math.floor(x / (W + GAP)), cz = Math.floor(z / (H + GAP)), lx = x - cx * (W + GAP), lz = z - cz * (H + GAP)
  if (cx >= cols || lx >= W || lz >= H) return -1
  const k = (cz * cols + cx) * CHUNK + lz * W + lx
  return k < data.length ? k : -1
}
const height = k => k < 0 ? 0 : data[k] === 0 ? 1 : 1 + (data[k] % 23 === 0) + (data[k] % 97 === 0)
// Height to walk on at a world cell: the block there, or the bunker's walls (too high to climb).
// V2: rivers, banks and bridges fill the gaps between chunks; they never sit on a byte cell.
const v2 = V2 ? startV2({ scene, renderer, cam, W, H, GAP, cols, chunks, CHUNK, data, indexAt, height, pal, quality: LOOK }) : null
const groundAt = (x, z) => v2 ? v2.ground(x, z) : height(indexAt(x, z))
const heightAt = (x, z) => solidAt(x, z) ? 99 : groundAt(x, z)

// Real 3D voxels around the player.
const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d')
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = x % 15 && y % 15 ? 225 + ((x * 7 + y * 13 + (x >> 2) * 31) % 31) : 170; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1) }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t })()
const voxels = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: tex }), (NEAR * 2) ** 2 * 2)
voxels.frustumCulled = false; voxels.visible = !V2; scene.add(voxels)
let builtX = 1e9, builtZ = 1e9
function build(force) {
  const px = Math.floor(cam.position.x), pz = Math.floor(cam.position.z)
  if (v2) return v2.build(px, pz, force)
  if (!force && Math.abs(px - builtX) < 8 && Math.abs(pz - builtZ) < 8) return
  builtX = px; builtZ = pz
  const m = new THREE.Matrix4(); let n = 0
  for (let z = pz - NEAR; z < pz + NEAR; z++) for (let x = px - NEAR; x < px + NEAR; x++) {
    const k = indexAt(x, z); if (k < 0) continue
    const h = height(k)
    for (let y = h > 1 ? 1 : 0; y < h && n < voxels.instanceMatrix.count; y++) {
      voxels.setMatrixAt(n, m.makeTranslation(x + .5, y + .5, z + .5)); voxels.setColorAt(n, pal[data[k]]); n++
    }
    if (h > 1 && n < voxels.instanceMatrix.count) { voxels.setMatrixAt(n, m.makeTranslation(x + .5, .5, z + .5)); voxels.setColorAt(n, pal[data[k]]); n++ }
  }
  voxels.count = n; voxels.instanceMatrix.needsUpdate = true; if (voxels.instanceColor) voxels.instanceColor.needsUpdate = true
}

// Aim: step along the view ray until it enters a block.
function aim() {
  const d = cam.getWorldDirection(new THREE.Vector3()), p = new THREE.Vector3()
  for (let t = 0; t < 90; t += .05) {
    p.copy(cam.position).addScaledVector(d, t)
    const k = indexAt(Math.floor(p.x), Math.floor(p.z))
    if (k >= 0 && p.y >= 0 && p.y <= height(k)) return { k, x: Math.floor(p.x), z: Math.floor(p.z) }
  }
  return null
}
const cursor = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.04, 1.04)), new THREE.LineBasicMaterial({ color: 0xffffff }))
scene.add(cursor)

// Repair the Brain: damages a copy in memory only. model.gguf is never written.
let game = null, picking = null, won = 0
const h2 = b => '0x' + b.toString(16).padStart(2, '0')
const swatch = b => `<span class="sw" style="background:#${pal[b].getHexString()}"></span>`
async function startRepair() {
  if (game) return
  const px = Math.floor(cam.position.x), pz = Math.floor(cam.position.z)
  let home = -1
  for (let r = 0; r < 40 && home < 0; r++) home = indexAt(px + r, pz + r)
  if (home < 0) return
  const area = Math.floor(home / CHUNK), broken = new Map()
  await savedHash(area)
  if (game) return
  for (let tries = 0; broken.size < 5 && tries < 4000; tries++) {
    const x = px + Math.floor(Math.random() * 40) - 20, z = pz + Math.floor(Math.random() * 40) - 20, k = indexAt(x, z)
    if (k < 0 || Math.floor(k / CHUNK) !== area || broken.has(k)) continue
    const was = data[k]; data[k] = (was + 80 + Math.floor(Math.random() * 96)) & 255
    const mat = new THREE.MeshBasicMaterial({ color: 0xff2030 })
    const beam = new THREE.Group(), pole = new THREE.Mesh(new THREE.BoxGeometry(.25, 16, .25), mat), cube = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.08, 1.08), mat)
    pole.position.y = 11; cube.position.y = height(k) - .5; beam.add(pole, cube); beam.position.set(x + .5, 0, z + .5); scene.add(beam)
    broken.set(k, { x, z, was, beam, fixed: false })
  }
  game = { area, broken, start: Date.now() }; won = 0; paint(area); build(true)
}
function nearest() {
  let best = null
  for (const [k, b] of game?.broken ?? []) {
    if (b.fixed) continue
    const dx = b.x + .5 - cam.position.x, dz = b.z + .5 - cam.position.z, d = Math.hypot(dx, dz)
    if (!best || d < best.d) best = { k, b, d, dx, dz }
  }
  return best
}
// Which way to turn, relative to where the player is looking.
function arrow(n) {
  const y = cam.rotation.y, ahead = -Math.sin(y) * n.dx - Math.cos(y) * n.dz, right = Math.cos(y) * n.dx - Math.sin(y) * n.dz
  return ['AHEAD ↑', 'RIGHT →', 'BEHIND ↓', 'LEFT ←'][(Math.round(Math.atan2(right, ahead) / (Math.PI / 2)) + 4) % 4]
}
function openFix() {
  const n = nearest()
  if (!n || n.d > 14) return
  const opts = new Set([n.b.was])
  while (opts.size < 3) opts.add(Math.floor(Math.random() * 256))
  picking = { k: n.k, b: n.b, opts: [...opts].sort(() => Math.random() - .5) }
  drawFix('')
}
function drawFix(msg) {
  $('fix').style.display = 'block'
  $('fix').innerHTML = `The saved record says this block was ${swatch(picking.b.was)} <b>${h2(picking.b.was)}</b><div class="opts">` +
    picking.opts.map((o, i) => `<div class="opt" data-i="${i}">[${i + 1}]<br>${swatch(o)}<br>${h2(o)}</div>`).join('') + `</div>Press 1, 2 or 3, or tap one, to put it back. <span class="r">${msg}</span><div class="row2"><button class="pill" data-act="close">Close</button><button class="pill" data-act="quit">Quit repair</button></div>`
  for (const o of $('fix').querySelectorAll('.opt')) o.onclick = e => { e.stopPropagation(); choose(Number(o.dataset.i)) }
  $('fix').querySelector('[data-act=close]').onclick = e => { e.stopPropagation(); closeFix() }
  $('fix').querySelector('[data-act=quit]').onclick = e => { e.stopPropagation(); quitRepair() }
}
const closeFix = () => { picking = null; $('fix').style.display = 'none' }
function choose(i) {
  if (picking.opts[i] !== picking.b.was) return drawFix('Not that one!')
  data[picking.k] = picking.b.was; picking.b.fixed = true; XP?.repaired(); scene.remove(picking.b.beam); paint(game.area); build(true); closeFix()
}
function quitRepair() {
  if (!game) return
  for (const [k, b] of game.broken) { data[k] = b.was; scene.remove(b.beam) }
  paint(game.area); build(true); closeFix(); game = null; $('repair').style.display = 'none'
}

let infoBusy = false, aimedTx = null
const txUrl = tx => CHAIN?.network === 'mainnet' ? `https://solscan.io/tx/${tx}` : `https://explorer.solana.com/tx/${tx}?cluster=${EDGENET_CLUSTER}`
const openTx = () => { if (aimedTx && navigator.onLine) window.open(txUrl(aimedTx), '_blank', 'noopener') }
$('info').onclick = openTx                         // on a phone: tap the card
async function hud() {
  if (infoBusy) return; infoBusy = true
  const t = aim(); cursor.visible = !!t
  if (t) {
    cursor.position.set(t.x + .5, height(t.k) - .5, t.z + .5); XP?.looked(t.k)
    const a = Math.floor(t.k / CHUNK), was = await savedHash(a), p = pieceOf(t.k), tx = txOfPiece(p); aimedTx = tx
    const now = game?.area === a ? await hashOf(a) : was
    $('info').innerHTML = `<b>Byte #${t.k.toLocaleString('en-US')} = 0x${data[t.k].toString(16).padStart(2, '0')}</b><br><span class="d">chunk</span> ${a + 1} of ${chunks}<br><span class="d">piece</span> ${(p + 1).toLocaleString('en-US')} of ${(CHAIN?.pieces?.length || 0).toLocaleString('en-US')}<br><span class="d">tx</span> ${tx ? short(tx) : CHAIN ? 'not this file' : 'list not loaded'}<br><span class="d">sha256</span> ${short(now)}<br><b class="${now === was ? 'g' : 'r'}">${now === was ? '✓ Matches loaded file' : '✕ Mismatch'}</b>${tx ? `<br><span class="d">O</span> ${navigator.onLine ? 'open this tx on the explorer' : 'open the tx (needs internet)'}` : ''}`
  } else { $('info').textContent = 'Point at a block'; aimedTx = null }
  if (game) {
    const g = game, done = [...g.broken.values()].filter(b => b.fixed).length, ok = await hashOf(g.area) === saved[g.area]
    if (game === g) {
      if (ok && !won) won = Math.round((Date.now() - g.start) / 1000)
      const n = nearest()
      $('repair').style.display = 'block'
      $('repair').innerHTML = `REPAIR THE BRAIN<br>Fixed ${done} of ${g.broken.size}<br>` + (ok
        ? `<span class="g">BRAIN REPAIRED in ${won}s!<br>Press X to close.</span>`
        : n.d > 14 ? `Go to the red block:<br><b>${arrow(n)} ${Math.round(n.d)} blocks</b>` : `<span class="r">Red block is close.<br><b>Press E</b></span>`)
    }
  }
  $('status').innerHTML = `<b>${flying ? '✈ FLY' : swimming ? '🏊 SWIM' : '🚶 WALK'}</b> · height ${Math.floor(cam.position.y)}<br><span class="g">● Running on this computer</span>`
  infoBusy = false
}

// Characters and the third-person view
let chosen = 'Toly', third = true, hero = null, heading = null, lastSpeed = 0, air = 0
try { const v = localStorage.getItem('brainblox-character'); if (CHARACTERS.includes(v)) chosen = v } catch {}
function setCharacter(name) {
  chosen = name; if (hero) scene.remove(hero)
  hero = makeCharacter(name); addGun(hero); hero.scale.setScalar(.68); v2?.dress(hero); scene.add(hero)
  try { localStorage.setItem('brainblox-character', name) } catch {}
  for (const b of document.querySelectorAll('.pick')) b.classList.toggle('on', b.textContent === name)
}
{ // Small pictures for the picker, drawn once.
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setSize(300, 360)
  const c = new THREE.PerspectiveCamera(30, 300 / 360, .1, 50); c.position.set(0, 1.9, 7.4); c.lookAt(0, 1.5, 0)
  for (const name of CHARACTERS) {
    const s = new THREE.Scene(), h = makeCharacter(name); h.rotation.y = -.45
    s.add(h, new THREE.HemisphereLight(0xffffff, 0x554488, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 1.2); d.position.set(3, 8, 5); s.add(d)
    r.render(s, c)
    const b = document.createElement('button'), img = new Image(); b.className = 'pick'; img.src = r.domElement.toDataURL(); img.alt = ''
    b.append(img, name); b.onclick = e => { e.stopPropagation(); setCharacter(name); ready() }; $('picker').append(b)
  }
  r.dispose()
}
setCharacter(chosen)
// Look switch on the start screen: saved in this browser, applied by reloading the page.
for (const b of document.querySelectorAll('#look button')) {
  b.classList.toggle('on', b.dataset.l === LOOK)
  b.onclick = e => { e.stopPropagation(); if (b.dataset.l === LOOK) return; saveLook(b.dataset.l); const u = new URL(location.href); u.searchParams.delete('look'); location.href = u }
}
// Where the picture is drawn from: behind the hero in third person (same as drawWithHero below).
// Third person: 5.5 back, 1 up, and 0.9 to the right, so the hero stands left of the crosshair.
const SHOULDER = .9
const viewPos = () => { const p = cam.position.clone(); if (!third) return p
  const y = cam.rotation.y
  p.addScaledVector(cam.getWorldDirection(new THREE.Vector3()), -5.5); p.x += Math.cos(y) * SHOULDER; p.z -= Math.sin(y) * SHOULDER
  p.y = Math.max(p.y + 1, 3.4); return p }
// "+1 XP" rises from the crosshair when a glitch is shot down (only once signed in, since XP needs the key)
function plusOne() {
  const d = document.createElement('div'); d.textContent = '+1 XP'
  d.style.cssText = "position:fixed;left:50%;top:44%;transform:translate(-50%,0);z-index:30;pointer-events:none;font:400 30px 'Jersey 10',Pixel,monospace;color:#FFE98A;-webkit-text-stroke:1px #1E1650;text-shadow:2px 2px 0 #1E1650"
  document.body.append(d); d.animate([{ transform: 'translate(-50%,0)', opacity: 1 }, { transform: 'translate(-50%,-50px)', opacity: 0 }], { duration: 900, easing: 'ease-out' }).onfinish = () => d.remove()
}
const bugs = startMonsters({ scene, cam, hero: () => hero, view: viewPos, face: y => { heading = y; if (hero) hero.rotation.y = y }, ground: (x, z) => heightAt(Math.floor(x), Math.floor(z)) + 1.7, onClear: () => { if (XP) { XP.cleared(); plusOne() } } })
function drawWithHero(dt, from) {
  hero.visible = third; $('cross').style.display = 'block'
  const dx = cam.position.x - from.x, dz = cam.position.z - from.z, dy = cam.position.y - from.y
  const speed = dt ? Math.hypot(dx, dz) / dt : 0
  heading ??= cam.rotation.y + Math.PI
  // Turn the body toward where it is going, the short way round.
  let turn = 0
  if (speed > .35 && !hero.userData.aim) { const d = Math.atan2(dx, dz) - heading, step = Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 10)); heading += step; turn = dt ? step / dt : 0 }
  const accel = dt ? (speed - lastSpeed) / dt : 0; lastSpeed = speed
  const eyePos = cam.position.clone()
  hero.position.set(eyePos.x, eyePos.y - 1.7, eyePos.z); hero.rotation.y = heading
  const floor = swimming ? SWIM_EYE : groundAt(Math.floor(eyePos.x), Math.floor(eyePos.z)) + 1.7
  air = eyePos.y - floor > .15 ? air + dt : 0     // ignore tiny drops between blocks
  animate(hero, { speed: swimming ? 0 : speed, climb: swimming ? 0 : dt ? dy / dt : 0, flying, grounded: air < .12 || swimming, turn, accel, impact }, dt); impact = 0
  // V2: the swim pose blends in over the walk pose while in the water
  if (v2) { swimW += ((swimming ? 1 : 0) - swimW) * (1 - Math.exp(-dt * 7)); v2.swimPose(hero, swimW, speed > .6, v2.time()) }
  if (!third) return renderer.render(scene, cam)
  cam.position.copy(viewPos())
  renderer.render(scene, cam); cam.position.copy(eyePos)
}

// Movement
const keys = {}; let flying = false, vy = 0, lastSpace = 0, chatting = false
cam.position.set(W / 2, 3, 40); cam.rotation.set(-.35, Math.PI, 0)
// The game starts only after a character is picked; then a floating hand says the next click plays.
let picked = false
function ready() { picked = true; $('start').classList.add('ready') }
$('start').onclick = () => { if (!picked) { $('start').classList.add('nudge'); setTimeout(() => $('start').classList.remove('nudge'), 500); return }
  $('start').style.display = 'none'
  // post-quantum sign-in is required once, right before the first game
  if (!XP) { document.exitPointerLock(); ensureKey().then(key => { KEY = key; XP = startXP(key, { chunks, CHUNK, W, H, data, origin, savedHash, pos: () => cam.position, yaw: () => cam.rotation.y, areaHere: () => { const k = indexAt(Math.floor(cam.position.x), Math.floor(cam.position.z)); return k < 0 ? -1 : Math.floor(k / CHUNK) } }); renderer.domElement.requestPointerLock() }); return }
  renderer.domElement.requestPointerLock() }
renderer.domElement.onmousedown = e => { if (document.pointerLockElement) { if (e.button === 0) bugs.shoot() } else renderer.domElement.requestPointerLock() }
function look(mx, my) {
  cam.rotation.y -= mx * .0022
  cam.rotation.x = Math.max(-1.55, Math.min(1.55, cam.rotation.x - my * .0022))
}
addEventListener('mousemove', e => { if (document.pointerLockElement) look(e.movementX, e.movementY) })
addTouchControls(look, () => { flying = !flying; vy = 0; return flying })
addEventListener('keydown', e => {
  if (chatting) { if (e.key === 'Escape') toggleChat(false); return }
  if (bunkerUI.open) return
  if (teach.open) return
  if (picking && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) return choose(Number(e.code.slice(-1)) - 1)
  keys[e.code] = true
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { if (Date.now() - lastSpace < 300) { flying = !flying; vy = 0 } else if (!flying && vy === 0) vy = 8; lastSpace = Date.now() } }
  if (e.code === 'KeyV') third = !third
  if (e.code === 'KeyC') { $('start').style.display = 'flex'; document.exitPointerLock(); for (const k in keys) keys[k] = false }
  if (e.code === 'KeyT') { e.preventDefault(); toggleChat(true) }
  if (e.code === 'KeyY' && KEY) { e.preventDefault(); for (const k in keys) keys[k] = false; teach.toggle(true) }
  if (e.code === 'KeyF' && !e.repeat) bugs.shoot()
  if (e.code === 'KeyR') startRepair()
  if (e.code === 'KeyE' && !useSpot()) openFix()
  // O opens the transaction that holds the byte you point at (the explorer needs the internet)
  if (e.code === 'KeyO' && !e.repeat) openTx()
  if (e.code === 'KeyX') quitRepair()
})
addEventListener('keyup', e => keys[e.code] = false)
addEventListener('blur', () => { for (const k in keys) keys[k] = false })
let vx = 0, vz = 0, impact = 0, swimming = false, swimW = 0, ringT = 0
function move(dt) {
  let f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)
  const len = Math.hypot(f, s) || 1, y = cam.rotation.y, shift = keys.ShiftLeft || keys.ShiftRight
  if (flying) swimming = false
  const top = flying ? 24 : swimming ? (shift ? 3.4 : 2.3) : shift ? 7.5 : 3.2
  const tx = (-Math.sin(y) * f + Math.cos(y) * s) / len * top, tz = (-Math.cos(y) * f - Math.sin(y) * s) / len * top
  // Speed eases toward the target: quicker to stop than to start, floaty in the air.
  const ease = 1 - Math.exp(-dt * (flying ? 3.5 : swimming ? 3.5 : f || s ? 7 : 11))
  vx += (tx - vx) * ease; vz += (tz - vz) * ease
  const dx = vx * dt, dz = vz * dt
  // In V2 a river cell is water: you sink to swimming height. Under a bridge you can swim, on top of it you walk.
  const ground = (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z)
    if (v2 && !solidAt(ix, iz)) { const c = v2.cell(ix, iz); if (c === 'water' || (c === 'bridge' && swimming)) return SWIM_EYE }
    return heightAt(ix, iz) + 1.7
  }
  if (flying) {
    cam.position.x += dx; cam.position.z += dz
    cam.position.y += ((keys.Space ? 1 : 0) - (shift ? 1 : 0)) * 17 * dt
    cam.position.y = Math.max(ground(cam.position.x, cam.position.z), Math.min(400, cam.position.y)); vy = 0
  } else if (swimming) {
    // Swimming: slow, bobbing at the surface. A bank or a low block next to the water can be climbed onto.
    for (const [ax, d] of [['x', dx], ['z', dz]]) {
      const nx = cam.position.x + (ax === 'x' ? d : 0), nz = cam.position.z + (ax === 'z' ? d : 0), g = ground(nx, nz)
      if (g <= SWIM_EYE + .01) cam.position[ax] = ax === 'x' ? nx : nz
      else if (g <= cam.position.y + 2.2) { cam.position.x = nx; cam.position.z = nz; cam.position.y = g; vy = 2.5; swimming = false; v2.splash(nx, nz, false); break }
      else if (ax === 'x') vx = 0; else vz = 0
    }
    if (swimming) {
      vy = 0
      cam.position.y += (SWIM_EYE + Math.sin(v2.time() * 2.2) * .05 - cam.position.y) * (1 - Math.exp(-dt * 6))
      const sp = Math.hypot(vx, vz)
      if (sp > .6 && (ringT -= dt) <= 0) { const y = cam.rotation.y; v2.splash(cam.position.x + Math.sin(y) * .4, cam.position.z + Math.cos(y) * .4, false); ringT = .42 }
      if (ground(cam.position.x, cam.position.z) > SWIM_EYE + .01) swimming = false
    }
  } else {
    if (ground(cam.position.x + dx, cam.position.z) <= cam.position.y + 1.2) cam.position.x += dx; else vx = 0
    if (ground(cam.position.x, cam.position.z + dz) <= cam.position.y + 1.2) cam.position.z += dz; else vz = 0
    vy -= 24 * dt; cam.position.y += vy * dt
    const g = ground(cam.position.x, cam.position.z)
    if (cam.position.y <= g) {
      if (vy < -5) impact = -vy
      if (v2 && g === SWIM_EYE) { swimming = true; v2.splash(cam.position.x, cam.position.z, vy < -2); impact = Math.min(-vy, 18); cam.position.y = g; vy = 0 }
      // Rise smoothly onto a higher block instead of jumping there.
      else { cam.position.y = vy < -5 ? g : cam.position.y + (g - cam.position.y) * (1 - Math.exp(-dt * 18)); vy = 0 }
    }
  }
}

// Chat with the local model
const history = []
function toggleChat(on) {
  chatting = on; $('chat').style.display = on ? 'flex' : 'none'; $('info').style.display = on ? 'none' : 'block'
  for (const k in keys) keys[k] = false
  if (on) { document.exitPointerLock(); $('q').focus() } else $('q').blur()
}
const bubble = (cls, text) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; $('log').append(d); $('log').scrollTop = 1e9; return d }
let asking = false
// Feedback on answers is kept in this browser as training data (question, answer, rating, better answer).
const FEEDBACK = 'brainblox-feedback'
function feedbackRow(out, q) {
  if (!XP?.training?.()) return
  const row = document.createElement('div'); row.className = 'fb'
  row.innerHTML = '<button data-r="up">👍</button><button data-r="down">👎</button><button data-r="fix">✎ better answer</button>'
  const keep = (rating, better = '') => {
    let all = []; try { all = JSON.parse(localStorage.getItem(FEEDBACK) || '[]') } catch {}
    all.push({ q, a: out.textContent, rating, better, t: Date.now() }); try { localStorage.setItem(FEEDBACK, JSON.stringify(all.slice(-500))) } catch {}
    row.textContent = rating === 'fix' ? '✓ Saved your answer as training data' : '✓ Thanks, saved as training data'; XP?.trained()
  }
  row.querySelector('[data-r=up]').onclick = () => keep('up')
  row.querySelector('[data-r=down]').onclick = () => keep('down')
  row.querySelector('[data-r=fix]').onclick = () => { const b = prompt('What should the guide have said?'); if (b) keep('fix', b) }
  out.after(row); $('log').scrollTop = 1e9
}
// Q404 answers in about 10 ms. A short "thinking" beat and a quick type-out make it read like an answer, not a flash.
const sleepMs = ms => new Promise(r => setTimeout(r, ms))
async function thinkQ404(out, q) {
  const steps = ['reading your message', /\d/.test(q) ? 'working out the amount' : 'thinking', 'checking the order']
  for (const [i, s] of steps.entries()) {
    for (let d = 0; d < 3; d++) { out.textContent = `${s}${'.'.repeat(d + 1)}`; $('log').scrollTop = 1e9; await sleepMs(110 + Math.random() * 60) }
    if (i === 0 && q.length < 8) break
  }
}
async function typeOut(out, text) {
  const step = Math.max(2, Math.ceil(text.length / 60))
  for (let i = step; i < text.length; i += step) { out.textContent = text.slice(0, i); $('log').scrollTop = 1e9; await sleepMs(16) }
  out.textContent = text; $('log').scrollTop = 1e9
}

// Q404 chat: the whole swap happens here, step by step, with the internet rule: sign offline (PIN), turn the internet
// on only to sync (memo on Edgenet, deposit address), then off again once the deposit is seen; 1Click delivers by itself.
const chatCard = html => { const d = document.createElement('div'); d.className = 'ai'; d.innerHTML = html; $('log').append(d); $('log').scrollTop = 1e9; return d }
const netIs = want => new Promise(res => navigator.onLine === want ? res() : addEventListener(want ? 'online' : 'offline', () => res(), { once: true }))
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
async function orderFlow(o) {
  const c = chatCard(`Check it, then sign it with your ML-DSA key. Signing happens offline and asks for your PIN.\n<button class="pill" data-a="sign">Sign with ML-DSA</button> <button class="pill" data-a="drop">Discard</button>`)
  const act = await new Promise(res => c.onclick = e => { const a = e.target.closest('button')?.dataset.a; if (a) res(a) })
  c.querySelectorAll('button').forEach(b => b.disabled = true)
  if (act === 'drop') { PENDING = null; ORDER.reply('clear'); bubble('ai', 'Discarded. Tell me a new swap whenever you like.'); return }
  if (navigator.onLine) { bubble('ai', 'Turn your internet off first (Wi-Fi off, or airplane mode): orders are signed offline. I will wait.'); await netIs(false) }
  document.exitPointerLock?.()
  const hash = await bunkerUI.signNew(o)
  if (!hash) { bubble('ai', 'Not signed. Say "show" to see the order again, or tell me a new one.'); return }
  PENDING = null; ORDER.reply('clear')
  bubble('ai', `Signed with ML-DSA-44 ✓ (${hash.slice(0, 12)}…)\nNow turn your internet on to sync it: only long enough to put it on Edgenet and get your deposit address.`)
  for (;;) {
    await netIs(true)
    const st = bubble('ai', 'You are online. Syncing…')
    try { await bunkerUI.syncOrder(hash, t => { st.textContent = t; $('log').scrollTop = 1e9 }); st.textContent = 'Synced ✓ The order is on Edgenet.'; break }
    catch (e) {
      st.textContent = `The sync did not finish: ${e.message}`
      const b = chatCard('<button class="pill">Try again</button>')
      await new Promise(res => b.onclick = res); b.remove()
    }
  }
  const ord = bunkerUI.order(hash), q = ord.quote, a = asset(ord.order.from), b = asset(ord.order.to)
  const dep = chatCard(`Send exactly <b>${esc(q.amountInFormatted || ord.order.amount)} ${a.symbol}</b> on ${chainOf(a.chain).name}, in one transfer, to:\n<code style="word-break:break-all">${esc(q.depositAddress)}</code>${q.depositMemo ? `\nMemo (required): <code style="word-break:break-all">${esc(q.depositMemo)}</code>` : ''}\n<canvas width="1" height="1" style="background:#fff;border-radius:6px;margin:6px 0;width:132px;height:132px;image-rendering:pixelated"></canvas>\nYou get about ${esc(q.amountOutFormatted)} ${b.symbol} on ${chainOf(b.chain).name}. Send before ${new Date(q.deadline).toLocaleTimeString()}, or it is refunded to your refund address.\n<button class="pill" data-copy>Copy address</button>`)
  const qr = qrcode(0, 'M'); qr.addData(q.depositAddress); qr.make()
  const n = qr.getModuleCount(), cv = dep.querySelector('canvas'), g = cv.getContext('2d'); cv.width = cv.height = n + 8
  g.fillStyle = '#fff'; g.fillRect(0, 0, n + 8, n + 8); g.fillStyle = '#1E1650'
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) g.fillRect(x + 4, y + 4, 1, 1)
  dep.querySelector('[data-copy]').onclick = e => navigator.clipboard?.writeText(q.depositAddress).then(() => e.target.textContent = 'Copied')
  const wait = bubble('ai', 'Waiting for your deposit…')
  for (let seen = false; ;) {
    await new Promise(r => setTimeout(r, 8000))
    if (!navigator.onLine) { if (seen) return; continue }
    const now = await bunkerUI.checkStatus(hash).catch(() => null), s = now?.status
    if (s === 'SUCCESS') { bubble('ai', `Swap done ✓ ${now.details?.amountOutFormatted || q.amountOutFormatted} ${b.symbol} sent to ${ord.order.recipient}.${navigator.onLine ? ' You can turn your internet off again.' : ''}`); return }
    if (s === 'REFUNDED' || s === 'FAILED') { bubble('ai', s === 'REFUNDED' ? `Refunded: your deposit went back to ${ord.order.refundTo}.` : 'The swap failed. Nothing was swapped; check your refund address.'); return }
    if (!seen && (s === 'KNOWN_DEPOSIT_TX' || s === 'PROCESSING')) {
      seen = true; wait.textContent = 'Deposit seen ✓'
      bubble('ai', 'Your deposit is in. Turn your internet off now and keep playing: 1Click finishes the swap by itself and the coins land in your wallet, even while you are offline.')
    }
  }
}

$('chatX').onclick = () => toggleChat(false)
// The CHECK terminal can also be opened from the chat, without walking to the bunker
$('chatCheck').onclick = () => { toggleChat(false); bunkerUI.check() }
$('qGo').onclick = () => $('q').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
$('q').addEventListener('keydown', async e => {
  const q = $('q').value.trim()
  if (e.key !== 'Enter' || !q || asking) return
  asking = true; $('q').value = ''; bubble('me', q); XP?.chatted(); const out = bubble('ai', 'thinking…'); history.push({ role: 'user', content: q })
  let text = ''
  try {
    if (COMPLAINT.test(q) && history.length > 1) {
      text = JOKES[Math.floor(Math.random() * JOKES.length)]; out.textContent = text; history.push({ role: 'assistant', content: text }); asking = false; return
    }
    // The model cannot see the world, so the game tells it where the player is.
    // Only for questions about the place, and only in this one request, so the small model does not repeat it later.
    let msgs = history.slice(-6)
    const k = aim()?.k, area = Math.floor((k ?? indexAt(Math.floor(cam.position.x), Math.floor(cam.position.z))) / CHUNK)
    if (area >= 0 && /\b(where|here|this|chunk|byte|block|sha|area|value|di ?mana|ini|blok)\b/i.test(q)) {
      const facts = `[Game facts, use them if relevant: the player is in chunk ${area + 1} of ${chunks}, sha256 ${(await savedHash(area)).slice(0, 12)}…` +
        (k != null ? `, pointing at byte #${k} with value 0x${data[k].toString(16).padStart(2, '0')}` : '') + `. Each block is one byte of the model file.]`
      msgs = [...msgs.slice(0, -1), { role: 'user', content: facts + '\n' + q }]
    }
    const fixed = FIXED.find(([re]) => re.test(q))
    if (fixed) { text = fixed[1]; out.textContent = text; history.push({ role: 'assistant', content: text }); feedbackRow(out, q); asking = false; return }
    // Lite and Core: Q404-0.1 reads every message first (on this device, in about 10 ms). Swap orders, and the rest of an
    // order in progress, go to the order assistant; everything else goes to the language model, so the chat can do both.
    let ord = Q404
    if (!ord) {
      const m = await loadQ404()
      if (m) {
        const r = m.translate(q), addr = /0x[0-9a-fA-F]{40}|[1-9A-HJ-NP-Za-km-z]{32,44}/.test(q)
        const take = ORDER?.active ? r.intent !== 'other' || addr || /^(recipient|refund|amount|to|send|flip)\b/i.test(q) : r.intent === 'swap' && (r.cmd || SWAPWORD.test(q))
        if (take) ord = ORDER ||= createAssistant(m)
      }
    }
    if (ord) {                           // Brainblox Q404-0.1: the chat builds the swap order and takes it to the deposit
      const a = ord.reply(q)
      await thinkQ404(out, q)
      if (a.ready || a.review) {
        const o = a.review || ord.reply('review').review, f = asset(o.from), t = asset(o.to)
        PENDING = { fromChain: f.chain, from: f.assetId, toChain: t.chain, to: t.assetId, amount: o.amount, recipient: o.recipient, refundTo: o.refundTo }
        text = `Order ready:\n${o.amount} ${f.symbol} on ${chainOf(f.chain).name} → ${t.symbol} on ${chainOf(t.chain).name}\nRecipient: ${o.recipient}\nRefund: ${o.refundTo}`
        await typeOut(out, text); history.push({ role: 'assistant', content: text }); asking = false
        orderFlow({ ...PENDING }); return
      } else { if (/^Cleared/.test(a.text)) PENDING = null; text = a.text + (a.help ? '\n' + HELP.filter(([c]) => c !== 'review').map(([c, d]) => `${c}: ${d}`).join('\n') : '') + (a.unknown ? '\nTry: ' + EXAMPLES.slice(0, 2).join(' · ') : '') }
      await typeOut(out, text); history.push({ role: 'assistant', content: text })
      asking = false; return
    }
    if (AI) {
      const stream = await AI.createChatCompletion({ messages: [{ role: 'system', content: SYSTEM }, ...msgs], stream: true, max_tokens: 300, temperature: 0.2, repeat_penalty: 1.1, chat_template_kwargs: { enable_thinking: false } })
      for await (const c of stream) { text += c.choices?.[0]?.delta?.content || ''; if (text) out.textContent = text.replaceAll('**', ''); $('log').scrollTop = 1e9 }
      history.push({ role: 'assistant', content: text }); feedbackRow(out, q); asking = false; return
    }
    const res = await fetch('chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: msgs }) })
    if (!res.ok) throw 0
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = ''
    for (;;) {
      const { value, done } = await reader.read(); if (done) break
      const lines = (buf += value).split('\n'); buf = lines.pop()
      for (const l of lines) if (l.startsWith('data: {')) { text += JSON.parse(l.slice(6)).choices[0]?.delta?.content || ''; if (text) out.textContent = text.replaceAll('**', ''); $('log').scrollTop = 1e9 }
    }
    history.push({ role: 'assistant', content: text }); feedbackRow(out, q)
  } catch {
    const fixed = FIXED.find(([re]) => re.test(q))
    out.textContent = fixed ? fixed[1] : ['localhost', '127.0.0.1'].includes(location.hostname)
      ? 'The local model is not ready. Wait a few seconds, or check the Terminal.'
      : 'Free chat needs the model on your own computer: clone the repo and run "node serve.mjs model.gguf".'
    history.pop()
  }
  asking = false
})

build(true)
// V2 draws the same bunker and room as a small headquarters (hq.js); walls, door and spots are the same
const hq = v2 ? [addHQ(scene, (x, z) => height(indexAt(x, z))), addHQRoom(scene)] : (addBunker(scene, (x, z) => height(indexAt(x, z))), addRoom(scene), [])
// Bunker: E at its door goes down into the room (first person, the room is small), E at the ladder comes back up.
const bunkerUI = startBunkerUI({ getKey: () => KEY, offline: msg => askOffline(msg) })
// Teach Q404 (Y, or the button under the tasks): examples for the next model's training data, +XP each
const teach = startTeach({ getKey: () => KEY, onTaught: () => XP?.taught(), getModel: () => Q404_MODEL })
addEventListener('brainblox-teach', () => teach.toggle(true))
let thirdBefore = true
function useSpot() {
  const s = spotAt(cam.position); if (!s) return false
  for (const k in keys) keys[k] = false
  if (s === 'door') { thirdBefore = third; third = false; flying = false; vy = 0; cam.position.set(ROOM_START.x, 1.7, ROOM_START.z); cam.rotation.set(0, ROOM_START.yaw, 0) }
  else if (s === 'exit') { third = thirdBefore; cam.position.set(SPOTS.door.x, height(indexAt(Math.floor(SPOTS.door.x), Math.floor(SPOTS.door.z - 3))) + 1.7, SPOTS.door.z - 3); cam.rotation.set(-.2, 0, 0) }
  else if (s === 'swap') bunkerUI.swap(PENDING || {})
  else if (s === 'outbox') bunkerUI.outbox()
  else if (s === 'check') bunkerUI.check()
  return true
}
const prompt = document.createElement('div'); prompt.id = 'spot'
prompt.style.cssText = "position:fixed;left:50%;top:58%;transform:translateX(-50%);z-index:20;font:400 22px 'Jersey 10',Pixel,monospace;color:#1E1650;background:#FFE98A;border:3px solid #1E1650;border-radius:999px;padding:4px 16px;display:none;pointer-events:none"
document.body.append(prompt)
const showSpot = () => { const s = spotAt(cam.position); prompt.style.display = s && !bunkerUI.open ? 'block' : 'none'; if (s) prompt.textContent = matchMedia('(pointer: coarse)').matches ? SPOTS[s].label.replace('E ·', 'FIX ·') : SPOTS[s].label }
const nav = startNav({ scene, cam, W, H, GAP, cols, chunks, CHUNK, data, indexAt, heightAt, origin, bunker: BUNKER_DOOR,
  inside: () => inRoom(Math.floor(cam.position.x), Math.floor(cam.position.z)),
  mission: () => XP?.mission ?? window.__testMission, repair: () => nearest()?.b, glitches: () => bugs.list, flying: () => flying })
let last = performance.now(), tick = 0
renderer.setAnimationLoop(now => {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now   // never negative, even if the clock jumps back
  const from = cam.position.clone(); move(dt); v2?.update(dt, cam.position); for (const h of hq) h.update(dt); bugs.update(dt); XP?.moved(Math.hypot(cam.position.x - from.x, cam.position.z - from.z), flying); build(); nav.update(dt); if (tick++ % 8 === 0) { hud(); nav.draw(); showSpot() } drawWithHero(dt, from)
})
window.__g = { get xp() { return XP }, teach, get third() { return third }, set third(v) { third = v }, setCharacter, get hero() { return hero }, get heading() { return heading }, cam, startRepair, openFix, choose, nearest, get picking() { return picking }, toggleChat, get game() { return game }, data, bugs, nav, bunkerUI, useSpot, get key() { return KEY }, set key(k) { KEY = k }, viewPos, heightAt: (x, z) => groundAt(Math.floor(x), Math.floor(z)), get swimming() { return swimming }, look: LOOK, v2 }
