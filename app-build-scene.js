// A little scene with one character: under "Building your vault" it follows the steps, on Security it follows the tab.
// 'key' = holding up the key, 'write' = stacking blocks, 'buy' = dropping BBLX coins into the vault,
// 'paper' = writing the words down, 'sign' = stamping an order, 'chat' = talking, 'audit' = looking closely.
import * as THREE from 'three'
import { makeCharacter, animate } from './chars.js'

const canvas = Object.assign(document.createElement('canvas'), { className: 'buildscene' })
canvas.setAttribute('aria-hidden', 'true')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(360, 250, false)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 360 / 250, .1, 60)
cam.position.set(0, 3.4, 11.5); cam.lookAt(0, 1.45, 0)
scene.add(new THREE.HemisphereLight(0xffffff, 0x8878c8, 2.1))
const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(4, 10, 7); scene.add(sun)
const mat = c => new THREE.MeshLambertMaterial({ color: c })
const box = (p, c, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); p.add(m); return m }
const group = p => { const g = new THREE.Group(); p.add(g); return g }
for (let x = -3; x <= 3; x++) for (let z = -1; z <= 1; z++) box(scene, (x + z) & 1 ? 0xcbc5f5 : 0xded9fa, .96, .2, .96, x, -.1, z)

const hero = makeCharacter('Rizz'); scene.add(hero)

// step 1: a big key, turning above the character's hands
const keyProp = group(scene)
const ring = new THREE.Mesh(new THREE.TorusGeometry(.42, .15, 8, 4), mat(0xf2b632)); ring.position.x = -.65; keyProp.add(ring)
box(keyProp, 0xf2b632, 1.15, .2, .2, .25, 0, 0); box(keyProp, 0xf2b632, .18, .32, .2, .55, -.24, 0); box(keyProp, 0xf2b632, .18, .24, .2, .82, -.2, 0)
const sparks = Array.from({ length: 6 }, () => box(keyProp, 0xffe98a, .14, .14, .14, 0, 0, 0))

// step 2: a wall of blocks going up, one falling into place at a time
const wall = group(scene)
const bricks = Array.from({ length: 12 }, (_, i) => box(wall, [0x3B2FC9, 0x8a79ee, 0x6a55e0, 0xffe98a][i % 4], .6, .45, .6, 1.25 + (i % 3) * .64, .23 + (i / 3 | 0) * .48, 0))
const hammer = group(hero.userData.arms[1].low)
hammer.position.set(0, -.62, .1); box(hammer, 0x8a5a2b, .1, .1, .6, 0, 0, .25); box(hammer, 0x4a4560, .3, .34, .22, 0, 0, .58)

// step 3: an open safe and BBLX coins arcing into it
const shop = group(scene)
const safe = group(shop); safe.position.x = 1.9
box(safe, 0x3B2FC9, 1.5, .18, 1.1, 0, .09, 0); box(safe, 0x3B2FC9, .18, 1.3, 1.1, -.66, .8, 0); box(safe, 0x3B2FC9, .18, 1.3, 1.1, .66, .8, 0)
box(safe, 0x1E1650, 1.5, 1.3, .18, 0, .8, -.46); box(safe, 0xffe98a, .22, .22, .06, .66, .8, .58)
const face = new THREE.TextureLoader().load('tokens/bblx.png'); face.colorSpace = THREE.SRGBColorSpace
const gold = mat(0xf2b632), coinGeo = new THREE.CylinderGeometry(.3, .3, .1, 24), faceMat = new THREE.MeshBasicMaterial({ map: face })
const coins = Array.from({ length: 4 }, () => { const c = new THREE.Mesh(coinGeo, [gold, faceMat, faceMat]); shop.add(c); return c })

// Security: paper with words, a stamp on an order, speech bubbles, a magnifying glass
const desk = group(scene)
box(desk, 0x8a5a2b, 1.9, .16, 1.1, 1.35, 1, 0); for (const x of [.55, 2.15]) box(desk, 0x6e4420, .16, .95, .9, x, .48, 0)
const sheet = group(scene); sheet.position.set(1.35, 1.12, .05); box(sheet, 0xffffff, 1.3, .06, .85, 0, 0, 0)
const lines = Array.from({ length: 8 }, (_, i) => box(sheet, 0x3B2FC9, .42, .03, .07, i < 4 ? -.3 : .3, .05, -.27 + (i % 4) * .18))
const pen = group(scene); box(pen, 0xf2b632, .1, .6, .1, 0, .3, 0); box(pen, 0x1E1650, .11, .12, .11, 0, -.02, 0); pen.rotation.z = -.5
const stamp = group(scene); box(stamp, 0x3B2FC9, .5, .18, .4, 0, 0, 0); box(stamp, 0x1E1650, .16, .45, .16, 0, .3, 0); box(stamp, 0x1E1650, .3, .18, .3, 0, .6, 0)
const seal = box(sheet, 0x2fa89a, .36, .04, .3, .25, .06, .15)
const talk = group(scene)
const bubbles = [[1.2, 2.7, 0x3B2FC9], [2.2, 1.7, 0xffe98a]].map(([x, y, c]) => { const b = group(talk); b.position.set(x, y, 0); box(b, c, 1.4, .75, .25, 0, 0, 0); box(b, c, .22, .22, .24, -.55, -.45, 0)
  b.dots = [-.35, 0, .35].map(dx => box(b, c === 0xffe98a ? 0x1E1650 : 0xffffff, .16, .16, .05, dx, 0, .16)); return b })
const look = group(scene)
const glass = new THREE.Mesh(new THREE.TorusGeometry(.5, .1, 8, 20), mat(0x1E1650)); look.add(glass); box(look, 0x8a5a2b, .14, .6, .14, .42, -.62, 0).rotation.z = .6
const code = group(scene)
for (let i = 0; i < 6; i++) box(code, i === 3 ? 0xd6455d : 0x8a79ee, .6 + (i * 37 % 5) * .16, .14, .1, 1.6, .75 + i * .32, -.2)

let stage = 'key', last = 0, t = 0, running = false
function frame(now) {
  if (!canvas.isConnected) { running = false; return }
  requestAnimationFrame(frame)
  const dt = Math.min((now - last) / 1000, .05); last = now; t += dt
  animate(hero, { speed: 0, grounded: true }, dt)
  const [left, right] = hero.userData.arms
  keyProp.visible = stage === 'key'; wall.visible = hammer.visible = stage === 'write'; shop.visible = stage === 'buy'
  desk.visible = sheet.visible = stage === 'paper' || stage === 'sign'; pen.visible = stage === 'paper'; stamp.visible = seal.visible = stage === 'sign'
  talk.visible = stage === 'chat'; look.visible = code.visible = stage === 'audit'
  if (stage === 'key') {
    hero.position.set(0, Math.abs(Math.sin(t * 3)) * .08, 0); hero.rotation.y = Math.sin(t) * .25
    left.top.rotation.set(0, 0, -2.75); right.top.rotation.set(0, 0, 2.75)
    keyProp.position.set(0, 3.95 + Math.sin(t * 2.4) * .12, 0); keyProp.rotation.y = t * 1.6
    sparks.forEach((s, i) => { const a = t * 1.2 + i * 1.05; s.position.set(Math.cos(a) * 1.4, Math.sin(a * 2) * .4, Math.sin(a) * .6); s.scale.setScalar(.6 + Math.abs(Math.sin(t * 4 + i))) })
  } else if (stage === 'write') {
    hero.position.set(-.7, 0, .1); hero.rotation.y = .95
    const swing = Math.abs(Math.sin(t * 5))
    right.top.rotation.set(-.5 - swing * 1.5, 0, 0); right.low.rotation.x = -.4
    const beat = (t * 2.4) % (bricks.length + 3)
    bricks.forEach((b, i) => { const k = Math.min(Math.max(beat - i, 0), 1); b.visible = beat > i; b.position.y = .23 + (i / 3 | 0) * .48 + (1 - k) * 1.6 })
  } else if (stage === 'paper' || stage === 'sign') {
    hero.position.set(-.35, 0, .15); hero.rotation.y = .9
    if (stage === 'paper') {
      right.top.rotation.set(-1.15 + Math.sin(t * 9) * .08, 0, 0); right.low.rotation.x = -.25
      const n = Math.floor((t * 2) % 11); lines.forEach((l, i) => l.visible = i < n)
      pen.position.set(.95 + Math.sin(t * 9) * .14, 1.2, .25 + Math.cos(t * 4) * .1)
    } else {
      const k = (t % 1.6) / 1.6, lift = k < .6 ? Math.sin(k / .6 * Math.PI) : 0
      right.top.rotation.set(-1 - lift * .9, 0, 0); right.low.rotation.x = -.3
      stamp.position.set(1.6, 1.25 + lift * .9, .2); lines.forEach((l, i) => l.visible = i < 3); seal.visible = k > .6
    }
  } else if (stage === 'chat') {
    hero.position.set(-1, Math.abs(Math.sin(t * 2.5)) * .06, .2); hero.rotation.y = .55
    right.top.rotation.set(0, 0, 2.3 + Math.sin(t * 6) * .25); right.low.rotation.x = -.3
    bubbles.forEach((b, i) => { b.scale.setScalar(.9 + Math.sin(t * 2.2 + i * 3) * .1); b.dots.forEach((d, n) => d.position.y = Math.max(Math.sin(t * 5 - n), 0) * .14) })
  } else if (stage === 'audit') {
    hero.position.set(-1.1, 0, .25); hero.rotation.y = .75
    right.top.rotation.set(-1.55 + Math.sin(t * 1.6) * .25, 0, 0); right.low.rotation.x = -.15
    look.position.set(.55, 1.75 + Math.sin(t * 1.6) * .55, .5)
  } else {
    hero.position.set(-1.5, 0, .2); hero.rotation.y = .8
    right.top.rotation.set(-1.3 + Math.sin(t * 6) * .5, 0, 0); right.low.rotation.x = -.3
    coins.forEach((c, i) => {
      const k = (t * .8 + i / coins.length) % 1
      c.position.set(-1.05 + k * 2.95, 1.5 + Math.sin(k * Math.PI) * 1.5 - k * .7, .25)
      c.rotation.set(Math.PI / 2, 0, t * 2 + i); c.rotation.y = Math.sin(t * 3 + i) * .6
    })
  }
  renderer.render(scene, cam)
}
export function mount(parent, next) {
  stage = next
  if (canvas.parentElement !== parent) parent.append(canvas)
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame) }
}
