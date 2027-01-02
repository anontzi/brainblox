// The moving background of the menu and the character screen (a small block city with everyone in it), and the
// character chooser. It only draws while one of those two screens is showing.
import * as THREE from 'three'
import { CHARACTERS, makeCharacter, animate } from './chars.js'

const $ = id => document.getElementById(id)
const showing = el => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
const lights = s => { s.add(new THREE.HemisphereLight(0xffffff, 0x8878c8, 2.1)); const d = new THREE.DirectionalLight(0xffffff, 1.3); d.position.set(4, 10, 7); s.add(d) }
const mat = c => new THREE.MeshLambertMaterial({ color: c })
const box = (parent, color, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)); m.position.set(x, y, z); parent.add(m); return m }

const canvas = Object.assign(document.createElement('canvas'), { id: 'menu3d' })
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setClearColor(0xF4F2FF)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .1, 200)
scene.fog = new THREE.Fog(0xF4F2FF, 40, 75); lights(scene)

// the floor: lavender tiles
const tiles = document.createElement('canvas'); tiles.width = tiles.height = 256
{ const g = tiles.getContext('2d'), c = ['#d5d0f8', '#c6c0f3', '#ded9fa', '#cbc5f5']
  for (let i = 0; i < 16; i++) { g.fillStyle = '#efecfd'; g.fillRect(i % 4 * 64, (i >> 2) * 64, 64, 64); g.fillStyle = c[(i * 7) % 4]; g.fillRect(i % 4 * 64 + 2, (i >> 2) * 64 + 2, 60, 60) } }
const floorMap = new THREE.CanvasTexture(tiles); floorMap.colorSpace = THREE.SRGBColorSpace; floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping; floorMap.repeat.set(14, 7)
const floor = new THREE.Mesh(new THREE.PlaneGeometry(112, 56), new THREE.MeshLambertMaterial({ map: floorMap })); floor.rotation.x = -Math.PI / 2; floor.position.z = -12; scene.add(floor)

// towers with windows that switch on and off
const windows = []
for (const [x, z, h, color] of [[-17, -4, 5, 0x9b7be8], [-12, -8, 9, 0xf08ac0], [-7, -11, 7, 0x2fa89a], [8, -10, 8, 0x8a5ce0], [13, -8, 10, 0xe9a23a], [18, -3, 5, 0x2fa89a], [-23, -12, 8, 0x3f8fd1], [23, -12, 9, 0xe8615a], [0, -18, 11, 0x3f8fd1]]) {
  for (let i = 0; i < h; i++) {
    box(scene, color, 3, .92, 3, x, i + .5, z)
    for (const dx of [-.75, .75]) windows.push(box(scene, 0xffe98a, .6, .36, .06, x + dx, i + .52, z + 1.52))
  }
}
// the brain block in the middle
const brain = new THREE.Group(); brain.position.set(0, 2.6, -6); scene.add(brain)
for (let x = 0; x < 6; x++) for (let y = 0; y < 5; y++) for (let z = 0; z < 6; z++) {
  if (x % 5 && z !== 5 && y !== 4) continue
  box(brain, y === 4 ? 0x8a79ee : (x * 7 + y * 3 + z) % 11 ? 0x3B2FC9 : 0xffe98a, .96, .96, .96, x - 2.5, y - 2.1, z - 2.5)
}
const cubes = Array.from({ length: 26 }, (_, i) => {
  const s = .3 + (i * 37 % 10) / 14, side = i % 2 ? 1 : -1
  return box(scene, [0x3B2FC9, 0x8a79ee, 0xffe98a, 0x6a55e0][i % 4], s, s, s, side * (6 + (i * 53 % 17)), 2.5 + (i * 29 % 11), -2 - (i * 11 % 9))
})

// everyone, each doing their own thing: wave, jump or walk
const SPOTS = [[-12.5, 1, 'wave'], [-9.5, 3, 'walk'], [-6.5, 0, 'jump'], [-3.5, 3, 'wave'], [3.5, 3, 'jump'], [6.5, 0, 'wave'], [9.5, 3, 'walk'], [12.5, 1, 'jump'], [-1.2, 1.5, 'wave'], [1.4, 2.5, 'jump']]
const cast = CHARACTERS.map((name, i) => {
  const hero = makeCharacter(name), [x, z, act] = SPOTS[i]
  hero.scale.setScalar(.9); scene.add(hero)
  return { hero, x, z, act, top: 0, t: i * 1.7 }
})
const wave = (hero, t) => { const a = hero.userData.arms[1]; a.top.rotation.set(0, 0, 2.5 + Math.sin(t * 7) * .35); a.low.rotation.x = -.3 }
function act(p, dt) {
  p.t += dt
  const h = p.hero
  if (p.act === 'walk') {
    const a = p.t * .8
    h.position.set(p.x + Math.sin(a) * 1.8, p.top, p.z + Math.cos(a) * 1.2); h.rotation.y = Math.atan2(Math.cos(a) * 1.8, -Math.sin(a) * 1.2)
    animate(h, { speed: 2.2, grounded: true }, dt); return
  }
  const beat = (p.t * .9) % 2.4, up = p.act === 'jump' && beat < .8 ? Math.sin(beat / .8 * Math.PI) * 1.4 : 0
  h.position.set(p.x, p.top + up, p.z); h.rotation.y = -p.x * .025 + Math.sin(p.t * .7) * .3
  animate(h, { speed: 0, grounded: up < .05, climb: beat < .4 ? 3 : -3 }, dt)
  if (p.act === 'wave') wave(h, p.t)
}

// The character chooser: one big character in the middle doing its own trick, the others waiting at the sides.
// Swipe, drag, use the arrows (or the arrow keys) to move between them; tap for the trick again. The one in the
// middle is the one picked, and only the Play button starts the game (see game.js).
const LINES = {
  Rizz: 'Spin, wink, finger guns.', Aura: 'Floats, with orbs of pure aura.', Sigma: 'Arms folded. One slow nod.',
  Delulu: 'Twirls and throws hearts.', Yapper: 'Grabs the megaphone and never stops.', Glitch: 'Splits in three and snaps back.',
  Nocap: 'Breaks it down on the beat.', Mochi: 'Squish, bounce, bubbles.', Bean: 'Sprout propeller, up we go.', Boba: 'Shake it, pearls everywhere.',
}
const stage = Object.assign(document.createElement('div'), { id: 'stage' })
stage.innerHTML = '<div class="view"><canvas class="back"></canvas><canvas class="front"></canvas><button type="button" class="nav prev" aria-label="Previous character">&lsaquo;</button><button type="button" class="nav next" aria-label="Next character">&rsaquo;</button></div><div class="who2"><h2 aria-live="polite"><span></span></h2><p></p></div><button type="button" id="playas">Play</button><small>swipe to meet everyone · tap for the trick</small>'
$('start')?.append(stage)
const view = stage.querySelector('.view'), big = view.querySelector('.front')
// the others are drawn on their own canvas behind, dimmed and out of focus, so the eye stays on the one in the middle
const behind = view.querySelector('.back'), bg2 = behind.getContext('2d')
const gl = new THREE.WebGLRenderer({ canvas: big, antialias: true, alpha: true }); gl.setPixelRatio(Math.min(devicePixelRatio, 2))
const eye = new THREE.PerspectiveCamera(30, 1, .1, 80); eye.position.set(0, 4.3, 13.5); eye.lookAt(0, 3.25, 0)
const stageScene = new THREE.Scene(); lights(stageScene)
const N = CHARACTERS.length, GAP = 2.9
let now3 = null            // the one in the middle: { name, hero, fx, parts, ghosts, t }
let slots = [], at = 0, goal = 0, drag = null, size = ''
const HEART = (() => { const s = new THREE.Shape(); s.moveTo(0, -.5); s.bezierCurveTo(-.9, .1, -.45, .75, 0, .3); s.bezierCurveTo(.45, .75, .9, .1, 0, -.5); return new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: false }) })()
const CUBE = new THREE.BoxGeometry(1, 1, 1), BALL = new THREE.SphereGeometry(.5, 14, 10), RING = new THREE.TorusGeometry(1, .05, 8, 48)
// one particle: it moves, falls or rises, shrinks and goes away
function spark(geo, color, pos, vel, size, life, { gravity = 0, opacity = 1, grow = 0 } = {}) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity }))
  m.position.set(...pos); m.scale.setScalar(size); now3.fx.add(m)
  now3.parts.push({ m, v: new THREE.Vector3(...vel), gravity, life, age: 0, size, opacity, grow })
}
const burst = (geo, colors, y, n, speed, size, opts) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; spark(geo, colors[i % colors.length], [Math.cos(a) * .5, y, Math.sin(a) * .5], [Math.cos(a) * speed, speed * .7 + (i % 3) * .5, Math.sin(a) * speed], size, 1.4, opts) } }
const every = (t, dt, gap) => Math.floor(t / gap) !== Math.floor((t - dt) / gap)
const arm = (h, i, x, z, elbow = 0) => { const a = h.userData.arms[i]; a.top.rotation.set(x, 0, z); a.low.rotation.x = elbow }
const leg = (h, i, x, knee = 0) => { const l = h.userData.legs[i]; l.top.rotation.x = x; l.low.rotation.x = knee }
const ease = x => 1 - (1 - Math.min(Math.max(x, 0), 1)) ** 3

// Each trick runs on a loop. t: seconds into the loop. Arm 0 is the right arm (out is -z), arm 1 the left (out is +z).
const TRICKS = {
  Rizz: [3.6, (h, t, dt) => {
    if (t < 1.1) { h.rotation.y = ease(t / 1.1) * Math.PI * 4; arm(h, 0, 0, -1.4); arm(h, 1, 0, 1.4) }
    else { h.userData.head.rotation.z = -.18; arm(h, 1, -2.7, .5, -1.9); arm(h, 0, -1.45, -.15, -.1); leg(h, 0, -.15, .5)
      if (every(t, dt, .35)) spark(CUBE, 0xffd23f, [(t * 7 % 2) - 1, 3 + (t * 3 % 1), .8], [0, .7, 0], .13, .8) }
  }],
  Aura: [5, (h, t, dt) => {
    h.position.y = ease(t / 1.2) * .8 * (t > 4.3 ? 1 - ease((t - 4.3) / .7) : 1) + Math.sin(t * 3) * .08
    arm(h, 0, -.25, -1.25, -.5); arm(h, 1, -.25, 1.25, -.5); leg(h, 0, -.3, .8); leg(h, 1, .1, .35)
    if (every(t, dt, .07)) for (const s of [0, Math.PI]) spark(BALL, [0x9fefff, 0x8a9bff, 0xffffff][Math.floor(t * 9) % 3], [Math.cos(t * 4 + s) * 1.7, 1.6 + Math.sin(t * 2 + s) * 1.1, Math.sin(t * 4 + s) * 1.7], [0, .25, 0], .24, .9, { opacity: .9 })
  }],
  Sigma: [4, (h, t, dt) => {
    arm(h, 0, -.9, .62, -1.55); arm(h, 1, -.75, -.62, -1.55)
    h.rotation.y = t < 1.6 ? -1.9 * (1 - ease(t / 1.6)) : 0
    h.userData.head.rotation.x = t > 1.9 && t < 2.7 ? Math.sin((t - 1.9) / .8 * Math.PI) * .38 : 0
  }],
  Delulu: [3.2, (h, t, dt) => {
    h.rotation.y = ease(t / 1.6) * Math.PI * 6; h.position.y = t < 1.6 ? Math.abs(Math.sin(t / 1.6 * Math.PI * 2)) * .7 : 0
    const up = t > 1.6; arm(h, 0, up ? -2.7 : 0, up ? -.5 : -1.5); arm(h, 1, up ? -2.7 : 0, up ? .5 : 1.5)
    if (every(t, dt, .16)) spark(HEART, [0xff3d9a, 0xff8cc4, 0xffd23f][Math.floor(t * 6) % 3], [Math.sin(t * 17) * 1.5, 1.4 + Math.cos(t * 11), .4], [Math.sin(t * 5) * .4, 1.3, 0], .32, 1.5)
  }],
  Yapper: [3, (h, t, dt) => {
    const talk = Math.sin(t * 16)
    arm(h, 1, -1.9, .1, -1.5); arm(h, 0, -.6 + talk * .5, -1 - talk * .2, -.6)
    h.userData.head.rotation.x = talk * .07; h.userData.head.rotation.y = Math.sin(t * 2.4) * .35; h.position.y = Math.abs(talk) * .06
    if (every(t, dt, .2)) spark(RING, [0xffc233, 0x1f9d8b, 0xe2453c][Math.floor(t * 5) % 3], [.5, 2.2, 1.1], [1.1, .3, 1.6], .15, 1, { grow: 1.2 })
    if (every(t, dt, .45)) spark(CUBE, 0x1e1650, [-.6, 2.6, .9], [-1.4, 1.2, .4], .18, .9)
  }],
  Glitch: [2.8, (h, t, dt) => {
    const on = t < 1.2, j = () => (Math.random() - .5)
    arm(h, 0, on ? j() * 2 : -2.4, -.4, -.4); arm(h, 1, on ? j() * 2 : -.4, on ? 1 : .9, -1.2)
    h.position.x = on && Math.random() < .25 ? j() * .5 : 0; h.scale.x = on && Math.random() < .12 ? 1.25 : 1
    now3.ghosts.forEach((g, i) => { g.visible = on; g.position.set((i ? 1 : -1) * (.45 + j() * .4), j() * .12, -.3); g.rotation.y = h.rotation.y })
    if (every(t, dt, .06)) spark(CUBE, Math.random() < .5 ? 0x22d3ee : 0xff3df0, [j() * 3, .5 + Math.random() * 3, j()], [0, 0, 0], .1 + Math.random() * .16, .22)
  }],
  Nocap: [3.2, (h, t, dt) => {
    const beat = t * Math.PI * 2.5, s = Math.sin(beat), low = Math.abs(Math.sin(beat))
    h.position.y = -low * .18; h.position.x = Math.sin(beat / 2) * .45; h.rotation.y = t > 2.4 ? ease((t - 2.4) / .8) * Math.PI * 2 : Math.sin(beat / 2) * .4
    leg(h, 0, -low * .6, low * 1.1); leg(h, 1, -low * .6, low * 1.1)
    arm(h, 0, -1.4 + s * .9, -.5, -1.4); arm(h, 1, -1.4 - s * .9, .5, -1.4)
    if (every(t, dt, .4)) burst(CUBE, [0x2fae5a, 0xffc233], .15, 8, 1.5, .11, { gravity: 5 })
  }],
  Mochi: [2.6, (h, t, dt) => {
    const hop = t % 1.3 / 1.3, up = Math.sin(hop * Math.PI), squish = hop < .12 || hop > .88 ? .22 : -.08 * up
    h.position.y = up * 1.1; h.scale.set(1 + squish, 1 - squish, 1 + squish)
    arm(h, 0, -.3, -.5 - up * 1.8); arm(h, 1, -.3, .5 + up * 1.8); h.userData.head.rotation.z = Math.sin(t * 4.8) * .14
    if (every(t, dt, .18)) spark(BALL, [0xcdbbf5, 0xffb3c6, 0xbde8ff][Math.floor(t * 6) % 3], [Math.sin(t * 13) * 1.6, .3, Math.cos(t * 7) * .6], [0, 1.2, 0], .34, 1.8, { opacity: .6 })
  }],
  Bean: [4, (h, t, dt) => {
    const up = t < 2.8 ? ease(t / .9) : 1 - ease((t - 2.8) / .8)
    h.position.y = up * 1.1; h.rotation.y = t < 2.8 ? t * t * 2.4 : h.rotation.y * 0
    arm(h, 0, 0, -.3 - up * 1.2); arm(h, 1, 0, .3 + up * 1.2); leg(h, 0, -up * .25, up * .5)
    if (up > .4 && every(t, dt, .09)) spark(CUBE, Math.floor(t * 11) % 2 ? 0x4cc35a : 0x8fd35a, [Math.cos(t * 9), h.position.y + 3.2, Math.sin(t * 9)], [Math.cos(t * 9) * 1.4, -.4, Math.sin(t * 9) * 1.4], .16, .9)
  }],
  Boba: [3, (h, t, dt) => {
    const shake = t < 1.4, w = Math.sin(t * 30)
    h.rotation.z = shake ? w * .11 : 0; h.position.x = shake ? w * .12 : 0
    arm(h, 0, shake ? -1.6 + w * .4 : -2.8, -.4, -1); arm(h, 1, shake ? -1.6 - w * .4 : -2.8, .4, -1)
    if (t > 1.4 && t - dt <= 1.4) { burst(BALL, [0x2b1b14, 0x6b3f2a], 3.2, 22, 2.2, .3, { gravity: 6 }); burst(BALL, [0xffb3c6, 0xfff6ea], 2.8, 12, 1.4, .2, { gravity: 4 }) }
    if (t > 1.4) h.position.y = Math.abs(Math.sin((t - 1.4) * 5)) * .25
  }],
}

function build() {
  slots = CHARACTERS.map((name, i) => {
    const group = new THREE.Group(), hero = makeCharacter(name), fx = new THREE.Group(); group.add(hero, fx)
    const ghosts = name !== 'Glitch' ? [] : [0x22d3ee, 0xff3df0].map(c => {
      const g = makeCharacter(name); g.traverse(o => { if (o.isMesh) o.material = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .35 }) }); g.visible = false; group.add(g); return g })
    stageScene.add(group)
    return { name, group, hero, fx, ghosts }
  })
  let saved = null; try { saved = localStorage.getItem('brainblox-character') } catch {}
  at = goal = Math.max(0, CHARACTERS.indexOf(saved))
}
const mod = i => ((i % N) + N) % N
// the character that reaches the middle becomes the picked one (game.js keeps a hidden button for each)
function focus(i) {
  const slot = slots[i]
  if (now3) {
    const old = now3
    old.parts.forEach(p => p.m.material.dispose()); old.fx.clear(); old.ghosts.forEach(g => g.visible = false); old.hero.scale.setScalar(1)
  }
  now3 = { name: slot.name, hero: slot.hero, fx: slot.fx, ghosts: slot.ghosts, parts: [], t: 0 }
  stage.querySelector('h2 span').textContent = slot.name; stage.querySelector('p').textContent = LINES[slot.name]
  stage.querySelector('#playas').textContent = `Play as ${slot.name}`
  ;[...document.querySelectorAll('.pick')].find(b => b.textContent === slot.name)?.click()
}
// start every frame from the standing pose, then let whatever comes next move what it needs
function stand(h, dt) {
  const u = h.userData
  h.position.set(0, 0, 0); h.rotation.set(0, 0, 0); h.scale.setScalar(1); u.head.rotation.set(0, 0, 0); u.pivot.rotation.set(0, 0, 0)
  animate(h, { speed: 0, grounded: true }, dt)
  u.head.rotation.set(0, 0, 0); arm(h, 0, 0, -.12, -.15); arm(h, 1, 0, .12, -.15); leg(h, 0, 0); leg(h, 1, 0)
}
function drawStage(dt) {
  if (!slots.length) return
  const w = view.clientWidth, h = view.clientHeight
  if (!w || !h) return
  if (size !== w + 'x' + h) { size = w + 'x' + h; gl.setSize(w, h, false); eye.aspect = w / h; eye.updateProjectionMatrix() }
  if (!drag) at += (goal - at) * Math.min(1, dt * 11)
  const mid = mod(Math.round(at))
  if (!now3 || now3.name !== CHARACTERS[mid]) focus(mid)
  slots.forEach((slot, i) => {
    const d = mod(i - at + N / 2) - N / 2, far = Math.min(Math.abs(d), 1)      // steps from the middle, wrapping round
    slot.group.visible = Math.abs(d) < 3.5
    if (!slot.group.visible) return
    slot.group.position.set(d * GAP + Math.sign(d) * far, 0, 0); slot.group.scale.setScalar(1.5 - far * .75)   // the picked one is twice the size
    if (i === mid) return
    stand(slot.hero, 0); slot.hero.rotation.y = -Math.sign(d) * .3      // only the picked one moves
  })
  const n = now3
  n.t += dt
  const hero = n.hero
  stand(hero, dt)
  const INTRO = .8
  if (n.t < INTRO) { hero.rotation.y = ease(n.t / INTRO) * Math.PI * 2; hero.position.y = Math.sin(n.t / INTRO * Math.PI) * .6 }
  else { const [len, trick] = TRICKS[n.name]; trick(hero, (n.t - INTRO) % len, dt) }
  for (let i = n.parts.length - 1; i >= 0; i--) {
    const p = n.parts[i]; p.age += dt
    if (p.age > p.life) { n.fx.remove(p.m); p.m.material.dispose(); n.parts.splice(i, 1); continue }
    const k = p.age / p.life
    p.v.y -= p.gravity * dt; p.m.position.addScaledVector(p.v, dt); p.m.material.opacity = p.opacity * (1 - k * k)
    p.m.scale.setScalar(p.size * (p.grow ? 1 + p.grow * k : 1 - k * .4))
  }
  const others = slots.filter(s => s !== slots[mid]), seen = others.map(s => s.group.visible)
  slots[mid].group.visible = false; gl.render(stageScene, eye)
  if (behind.width !== big.width || behind.height !== big.height) { behind.width = big.width; behind.height = big.height }
  bg2.clearRect(0, 0, behind.width, behind.height); bg2.drawImage(big, 0, 0)
  slots[mid].group.visible = true; others.forEach(s => s.group.visible = false); gl.render(stageScene, eye)
  others.forEach((s, i) => s.group.visible = seen[i])
}
const step = n => { goal = Math.round(goal) + n }
// how many pixels one step is on screen, at the depth of the middle character
const stepPx = () => view.clientHeight / (2 * 13.5 * Math.tan(Math.PI / 12)) * (GAP + .5)
big.onpointerdown = e => { drag = { x: e.clientX, from: at, moved: 0, last: e.clientX, when: e.timeStamp, speed: 0 }; big.setPointerCapture(e.pointerId) }
big.onpointermove = e => {
  const d = drag; if (!d) return
  d.moved = Math.max(d.moved, Math.abs(e.clientX - d.x))
  d.speed = (e.clientX - d.last) / Math.max(1, e.timeStamp - d.when); d.last = e.clientX; d.when = e.timeStamp
  at = d.from - (e.clientX - d.x) / stepPx()
}
const drop = e => {
  const d = drag; if (!d) return; drag = null
  if (d.moved < 8) {   // a tap: on a side character it moves to it, in the middle it plays the trick again
    const r = big.getBoundingClientRect(), off = (e.clientX - r.x - r.width / 2) / stepPx()
    if (Math.abs(off) > .55) goal = Math.round(at) + Math.sign(off) * Math.min(2, Math.max(1, Math.round(Math.abs(off)))); else { goal = Math.round(at); if (now3) now3.t = .8 }
    return
  }
  const flick = e.timeStamp - d.when < 80 && Math.abs(d.speed) > .4 ? -Math.sign(d.speed) * .45 : 0
  goal = Math.round(at + flick)
}
big.onpointerup = drop; big.onpointercancel = drop
let wheel = 0
view.addEventListener('wheel', e => {
  e.preventDefault(); wheel += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
  if (Math.abs(wheel) > 60) { step(Math.sign(wheel)); wheel = 0 }
}, { passive: false })
stage.addEventListener('click', e => {
  if (e.target.closest('#playas')) return            // goes on to #start, which starts the game
  e.stopPropagation()
  if (e.target.closest('.prev')) step(-1); else if (e.target.closest('.next')) step(1)
})
addEventListener('keydown', e => {
  if (!showing($('start')) || e.target.closest?.('input')) return
  if (e.code === 'ArrowLeft') step(-1); else if (e.code === 'ArrowRight') step(1)
})

let last = performance.now(), turn = 0, w = 0, h = 0, wasSoft = false
function frame(now) {
  requestAnimationFrame(frame)
  const screen = [$('gate'), $('start')].find(showing)
  const dt = Math.min((now - last) / 1000, .05); last = now
  if (!screen) return
  if (canvas.parentElement !== screen) screen.prepend(canvas)
  if (!slots.length && document.querySelector('.pick')) build()
  const soft = screen.id === 'start'      // out of focus behind the chooser, so it is drawn smaller
  if (w !== innerWidth || h !== innerHeight || soft !== wasSoft) {
    wasSoft = soft; renderer.setPixelRatio(soft ? .6 : Math.min(devicePixelRatio, 1.5))
    w = innerWidth; h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h
    cam.fov = cam.aspect < 1 ? 58 : 36; cam.updateProjectionMatrix()
  }
  turn += dt
  cam.position.set(Math.sin(turn * .18) * 3, 11, 27); cam.lookAt(0, 5.4, -4)
  brain.visible = screen.id !== 'start'       // behind the big character it looked like a stage
  brain.rotation.y = Math.sin(turn * .35) * .5; brain.position.y = 2.6
  cubes.forEach((c, i) => { c.rotation.x += dt * (.2 + i % 3 * .15); c.rotation.y += dt * .3; c.position.y += Math.sin(turn * 1.2 + i) * dt * .35 })
  windows.forEach((m, i) => m.visible = Math.sin(turn * .9 + i * 12.9) > -.6)
  // the character screen has its own big stage, so the little ones leave it
  for (const p of cast) { p.hero.visible = screen.id !== 'start'; act(p, dt) }
  renderer.render(scene, cam)
  if (screen.id === 'start') drawStage(dt)
}
requestAnimationFrame(frame)
