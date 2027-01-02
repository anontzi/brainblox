// The little scene under "Building your vault": one character doing what the current step does.
// 'key' = holding up the new key, 'write' = stacking blocks, 'buy' = dropping BBLX coins into the vault.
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

let stage = 'key', last = 0, t = 0, running = false
function frame(now) {
  if (!canvas.isConnected) { running = false; return }
  requestAnimationFrame(frame)
  const dt = Math.min((now - last) / 1000, .05); last = now; t += dt
  animate(hero, { speed: 0, grounded: true }, dt)
  const [left, right] = hero.userData.arms
  keyProp.visible = stage === 'key'; wall.visible = hammer.visible = stage === 'write'; shop.visible = stage === 'buy'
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
