import * as THREE from 'three'
// Box characters. Each is about 2 blocks tall and faces +z.
export const CHARACTERS = ['Rizz', 'Aura', 'Sigma', 'Delulu', 'Yapper', 'Glitch', 'Nocap', 'Mochi', 'Bean', 'Boba']
// Names used before, so a saved choice or a player on an older copy still shows up.
export const RENAMED = { Toly: 'Rizz', Alon: 'Aura', Mert: 'Sigma', Cat: 'Bean', Dog: 'Boba' }
const mats = {}
const mat = (c, glow) => mats[c + (glow ? 'g' : '')] ??= glow ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c })
const box = (p, c, w, h, d, x, y, z, glow) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, glow)); b.position.set(x, y, z); p.add(b); return b }
// Plain pixel lettering for a shirt.
function print(p, lines, color, w, h, x, y, z) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 96
  const g = c.getContext('2d'); g.fillStyle = color; g.textAlign = 'center'; g.font = '52px Pixel, monospace'
  lines.forEach((t, i) => g.fillText(t, 64, 42 + i * 44))
  const map = new THREE.CanvasTexture(c); map.magFilter = THREE.NearestFilter; map.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true })); m.position.set(x, y, z); p.add(m)
}
// A limb has two parts, so knees and elbows can bend. It pivots at the top.
function limb(p, c, w, h, d, x, y, tip) {
  const top = new THREE.Group(); top.position.set(x, y, 0); p.add(top)
  box(top, c, w, h / 2 + .04, d, 0, -h / 4, 0)
  const low = new THREE.Group(); low.position.y = -h / 2; top.add(low)
  box(low, c, w * .96, h / 2, d * .96, 0, -h / 4, 0)
  if (tip) box(low, tip, w + .05, h * .2, d + .05, 0, -h * .42, 0)
  return { top, low }
}
// The anime crew: a big head, tall shiny eyes and one thing you can spot from far away.
function anime(name, body, arms, legs, skin) {
  const b = (c, w, h, d, x, y, z, glow) => box(body, c, w, h, d, x, y, z, glow)
  const big = (x, iris, tall = .4) => {
    const y = 2.06 + (tall - .4) / 2
    b(0x1b1630, .34, .06, .04, x, y + tall / 2 + .03, .55, true)                 // lash line
    b(0xffffff, .3, tall, .03, x, y, .535, true); b(iris, .22, tall - .05, .03, x, y - .02, .552, true)
    b(0x1b1630, .11, tall * .42, .02, x, y - .03, .568, true)
    b(0xffffff, .09, .1, .02, x + .05, y + tall * .22, .582, true); b(0xffffff, .05, .05, .02, x - .05, y - tall * .25, .582, true)
  }
  const blush = (c = 0xff9aa8) => { for (const s of [-1, 1]) b(c, .2, .07, .02, s * .47, 1.8, .54, true) }
  const mouth = (w = .18, h = .05, c = 0x6b2f3a) => b(c, w, h, .03, 0, 1.69, .54, true)
  // hair: a cap over the skull, a back panel, side locks and spikes [x, height, z]
  const hair = (c, spikes = [], bangs = []) => {
    b(c, 1.3, .26, 1.14, 0, 2.66, 0); b(c, 1.3, .86, .14, 0, 2.2, -.48)
    for (const s of [-1, 1]) b(c, .1, .7, .72, s * .65, 2.3, -.12)
    for (const [x, h, z] of spikes) { b(c, .3, h, .3, x, 2.76 + h / 2, z); b(c, .16, h * .5, .16, x + .06, 2.76 + h * 1.2, z) }
    for (const [x, w, h] of bangs) b(c, w, h, .1, x, 2.66 - h / 2, .57)
  }
  b(skin, 1.2, 1.12, 1.05, 0, 2.06, 0)
  if (name === 'Rizz') {
    hair(0x8b4dff, [[-.38, .34, .1], [0, .46, -.1], [.36, .28, .18]], [[-.3, .5, .66], [.02, .2, .34], [.28, .4, .22]])
    big(.28, 0xb06bff); b(0x1b1630, .26, .05, .04, .28, 2.38, .56, true); mouth(.24, .05); b(0x6b2f3a, .06, .06, .03, .14, 1.72, .54, true)
    b(0xf4f1ff, .7, .12, .76, 0, 1.45, 0); b(0xffc233, .06, .72, .03, 0, 1.02, .37, true)      // collar and zip
    for (const a of arms) a.low.children[0].material = mat(0x2a1a4a)
    for (const l of legs) box(l.low, 0xf4f1ff, .42, .18, .5, 0, -.39, .03)
  } else if (name === 'Aura') {
    hair(0xf4f6ff, [[-.44, .3, .2], [-.14, .5, -.05], [.2, .38, .1], [.46, .24, -.2]], [[-.36, .3, .42], [.02, .26, .26], [.38, .3, .4]])
    for (const x of [-.28, .28]) big(x, 0x2fd3f5); mouth(.16, .04); blush(0xffc4cc)
    b(0x7c8cff, .34, .7, .03, 0, 1.08, .365); b(0xffe9a0, .1, .1, .03, 0, 1.3, .39, true)
    for (const [x, y, z] of [[-1.05, 2.5, .2], [1.1, 2.15, -.1], [-.95, 1.3, -.3], [1.0, 1.0, .35], [-.7, 3.1, -.2], [.8, 3.0, .15], [-1.15, 1.85, .3], [1.05, 1.6, -.4]])
      b(0x9fefff, .09, .09, .09, x, y, z, true)                                                 // aura sparks
    for (const l of legs) box(l.low, 0x2fd3f5, .42, .14, .5, 0, -.41, .03)
  } else if (name === 'Sigma') {
    hair(0x20222c, [], [[-.3, .44, .26], [.3, .28, .18]])
    b(0x17181f, 1.42, .2, 1.26, 0, 2.86, -.03); b(0x17181f, 1.42, 1.2, .14, 0, 2.2, -.48)           // hood up
    for (const s of [-1, 1]) { b(0x17181f, .12, 1.1, 1.1, s * .71, 2.24, -.02); b(0xe2453c, .14, .5, .46, s * .8, 2.08, .02); b(0x0c0c12, .1, .3, .28, s * .89, 2.08, .02) }
    for (const x of [-.27, .27]) { big(x, 0xe2453c, .26); b(skin, .36, .08, .04, x, 2.25, .585) }   // half closed eyes
    mouth(.14, .035)
    for (const s of [-1, 1]) b(0xd7d9e4, .05, .42, .04, s * .14, 1.22, .37, true)                   // drawstrings
    for (const a of arms) a.low.children[0].material = mat(0x17181f)
  } else if (name === 'Delulu') {
    hair(0xff6fb5, [], [[-.38, .48, .3], [0, .44, .22], [.38, .48, .3]])
    for (const s of [-1, 1]) { b(0xfff07a, .2, .16, .34, s * .75, 2.62, -.1, true); b(0xff6fb5, .34, .56, .42, s * .93, 2.3, -.14); b(0xff8cc4, .26, .42, .34, s * 1.02, 1.86, -.14) }
    for (const x of [-.28, .28]) big(x, 0xff3d9a, .42); mouth(.2, .09); blush()
    b(0xffe14d, .1, .22, .02, .5, 1.92, .56, true); b(0xffe14d, .22, .1, .02, .5, 1.92, .562, true)   // star sticker
    b(0xfff07a, .2, .2, .03, 0, 1.14, .37, true)
    for (const l of legs) box(l.low, 0xff6fb5, .42, .18, .5, 0, -.39, .03)
  } else if (name === 'Yapper') {
    hair(0xff8a1f, [[-.46, .4, .2], [-.16, .26, .3], [.12, .52, -.05], [.44, .34, .15], [0, .3, -.35]], [[-.4, .26, .34], [.06, .34, .2], [.42, .22, .3]])
    for (const x of [-.28, .28]) big(x, 0x1f9d8b, .38); blush(0xff9a7a)
    b(0x6b2f3a, .36, .24, .03, 0, 1.68, .54, true); b(0xff6f85, .2, .08, .02, 0, 1.6, .56, true); b(0xffffff, .28, .05, .02, 0, 1.78, .56, true)  // wide open
    b(0xffe14d, .5, .3, .03, 0, 1.12, .37, true)
    const horn = arms[1].low
    box(horn, 0xe2453c, .2, .2, .2, 0, -.46, .16); box(horn, 0xfff6ea, .32, .32, .14, 0, -.46, .32); box(horn, 0xe2453c, .44, .44, .1, 0, -.46, .44)   // megaphone
    for (const l of legs) box(l.low, 0xfff6ea, .42, .18, .5, 0, -.39, .03)
  } else if (name === 'Glitch') {
    hair(0x1a1830, [[.3, .36, .1], [.5, .2, -.2]], [[-.32, .3, .3]])
    b(0x22d3ee, .66, .28, 1.16, -.33, 2.68, 0); b(0x22d3ee, .12, .72, .74, -.66, 2.29, -.11); b(0x22d3ee, .34, .46, .1, .36, 2.43, .57)
    for (const x of [-.28, .28]) big(x, 0x22d3ee, .34); mouth(.2, .04)
    for (const [x, w] of [[-.4, .34], [-.02, .34], [.41, .34]]) b(0xff3df0, w, .07, .03, x, 2.34, .62, true)   // broken visor
    b(0x0c0c12, 1.24, .05, .04, 0, 2.4, .61, true)
    for (const [c, x, y] of [[0x22d3ee, -.22, 1.3], [0xff3df0, .1, 1.18], [0x22d3ee, .26, .92], [0xff3df0, -.3, .82], [0xffffff, -.02, 1.0]]) b(c, .16, .08, .03, x, y, .37, true)
    for (const l of legs) box(l.low, 0xff3df0, .42, .14, .5, 0, -.41, .03)
  } else if (name === 'Nocap') {
    hair(0x3b2418, [], [[-.26, .22, .24], [.04, .3, .18]])
    b(0x2fae5a, 1.34, .34, 1.18, 0, 2.84, -.01); b(0x2fae5a, .84, .1, .42, 0, 2.72, -.45); b(0xfff6ea, .42, .2, .03, 0, 2.8, .59, true)   // cap worn backwards
    for (const x of [-.27, .27]) big(x, 0x6b4a30, .36); mouth(.26, .06)
    b(0xf5f3ea, 1.12, .34, .78, 0, .56, 0)                                                    // long oversize tee
    b(0x2fae5a, .7, .12, .03, 0, 1.16, .4, true); b(0x1b1630, .44, .08, .03, 0, .98, .4, true)
    for (const l of legs) { box(l.low, skin, .38, .22, .42, 0, -.22, 0); box(l.low, 0xe2453c, .42, .18, .5, 0, -.39, .03) }
  } else if (name === 'Mochi') {
    hair(0xfffdf4, [], [[-.36, .36, .4], [.04, .28, .34], [.4, .36, .34]])
    b(0xfffdf4, 1.06, .18, .92, 0, 2.87, -.02); b(0xfffdf4, .7, .14, .62, 0, 3.02, -.02)
    for (const s of [-1, 1]) { b(0xfffdf4, .3, .3, .24, s * .48, 3.06, 0); b(0xffb3c6, .16, .16, .04, s * .48, 3.05, .13, true); b(0xfffdf4, .26, .5, .5, s * .7, 1.98, -.12) }
    for (const x of [-.28, .28]) big(x, 0x8a6bd8, .42); mouth(.12, .07); blush(0xff8fa8)
    b(0xfff6ea, .4, .14, .03, 0, 1.36, .37, true); b(0xffb3c6, .16, .16, .04, 0, 1.2, .38, true)
    for (const l of legs) box(l.low, 0xffb3c6, .42, .18, .5, 0, -.39, .03)
  } else if (name === 'Bean') {
    hair(0x4a2f1f, [], [[-.34, .34, .3], [.34, .34, .3]])
    b(0x8fd35a, 1.44, .3, 1.28, 0, 2.84, -.02); b(0x8fd35a, 1.44, 1.14, .14, 0, 2.18, -.5)          // sprout hood
    for (const s of [-1, 1]) b(0x8fd35a, .12, 1.0, 1.12, s * .72, 2.2, -.02)
    b(0x2f8f3e, .1, .42, .1, 0, 3.2, 0, true); b(0x4cc35a, .46, .12, .28, -.24, 3.44, 0, true); b(0x6fe07a, .46, .12, .28, .24, 3.52, 0, true)   // the sprout
    for (const x of [-.28, .28]) big(x, 0x2f8f3e, .42); mouth(.16, .07); blush()
    b(0xfff6ea, .62, .34, .03, 0, .92, .37, true); b(0x2f8f3e, .2, .2, .04, 0, .94, .39, true)      // pocket and seed
    for (const a of arms) a.low.children[0].material = mat(0x8fd35a)
    for (const l of legs) box(l.low, 0xfff6ea, .42, .18, .5, 0, -.39, .03)
  } else if (name === 'Boba') {
    hair(0x6b3f2a, [], [[-.38, .4, .34], [.02, .34, .24], [.38, .4, .34]])
    for (const s of [-1, 1]) { b(0x6b3f2a, .42, .42, .42, s * .86, 2.62, -.14); b(0xffb3c6, .2, .2, .04, s * .86, 2.62, .1, true) }   // two buns
    b(0xfff6ea, .96, .14, .9, 0, 2.86, -.02); b(0xff6f85, .14, .66, .14, .22, 3.24, -.02, true)       // cup lid and straw
    for (const x of [-.28, .28]) big(x, 0x7a4a2a, .42); mouth(.2, .08); blush(0xff8f9c)
    for (const [x, y] of [[-.34, .86], [-.06, .78], [.22, .88], [.36, .74], [-.2, .68], [.08, .66]]) b(0x2b1b14, .15, .15, .04, x, y, .38, true)   // pearls
    b(0xfff6ea, .7, .1, .03, 0, 1.2, .37, true)
    for (const l of legs) box(l.low, 0x6b3f2a, .42, .18, .5, 0, -.39, .03)
  }
}

export function makeCharacter(name) {
  name = RENAMED[name] || name
  const root = new THREE.Group(), pivot = new THREE.Group(), body = new THREE.Group()
  root.add(pivot); pivot.add(body); pivot.position.y = 1.42; body.position.y = -1.15
  const look = {
    Rizz: { skin: 0xf2c7a5, shirt: 0x3a2466, leg: 0x1c1a2c, hand: 0xf2c7a5 },
    Aura: { skin: 0xf7d9c4, shirt: 0xf1f3ff, leg: 0x39406b, hand: 0xf7d9c4 },
    Sigma: { skin: 0xe0ad8a, shirt: 0x17181f, leg: 0x2b2d38, hand: 0xe0ad8a },
    Delulu: { skin: 0xf8d3bd, shirt: 0xff7ab8, leg: 0xfff0f6, hand: 0xf8d3bd },
    Yapper: { skin: 0xeab48c, shirt: 0x1f9d8b, leg: 0x2c3352, hand: 0xeab48c },
    Glitch: { skin: 0xe9bfa0, shirt: 0x14121f, leg: 0x232038, hand: 0x22d3ee },
    Nocap: { skin: 0xc98e66, shirt: 0xf5f3ea, leg: 0x3b5b8c, hand: 0xc98e66 },
    Mochi: { skin: 0xfbe0cf, shirt: 0xcdbbf5, leg: 0xfff6ea, hand: 0xfbe0cf },
    Bean: { skin: 0xf6cfb0, shirt: 0x8fd35a, leg: 0x2f5f3a, hand: 0xf6cfb0 },
    Boba: { skin: 0xeec2a0, shirt: 0xd9a87c, leg: 0x6b3f2a, hand: 0xeec2a0 },
  }[name]
  const { skin, shirt, leg, hand } = look
  box(body, shirt, 1, .85, .7, 0, 1.05, 0)
  const arms = [-1, 1].map(s => limb(body, shirt, .3, .98, .34, s * .68, 1.45, hand))
  const legs = [-1, 1].map(s => limb(body, leg, .36, .92, .4, s * .25, .66, 0))
  anime(name, body, arms, legs, skin)
  // Everything above the neck goes in one group so the head can tilt.
  const head = new THREE.Group(); head.position.y = 1.5; body.add(head); head.position.y = 1.5
  root.updateMatrixWorld(true)
  for (const m of [...body.children]) if (m.isMesh && m.position.y > 1.52 && m.position.z > -.5) head.attach(m)
  head.scale.setScalar(.9)
  root.userData = { pivot, head, arms, legs, phase: 0, time: 0 }
  return root
}

// A blocky pistol in the right hand (arms[0] is the right arm: the body faces +z, so its right is -x).
// The barrel runs along the forearm's -y, so a forward arm points the gun forward; the grip hangs along -z.
export function addGun(root) {
  const u = root.userData, hand = u.arms[0].low, gun = new THREE.Group()
  gun.position.set(0, -.42, .02); gun.scale.setScalar(1.5); hand.add(gun)
  box(gun, 0x8a93ad, .18, .5, .22, 0, -.22, .12)           // slide and barrel
  box(gun, 0x3B2FC9, .19, .2, .23, 0, -.08, .12)           // violet band
  box(gun, 0x1E1650, .15, .08, .17, 0, -.49, .12)          // barrel tip
  box(gun, 0x4a4f63, .15, .16, .32, 0, .0, -.06)           // grip
  box(gun, 0xFFE98A, .06, .06, .06, 0, -.03, .26, true)    // sight
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, -.54, .12); gun.add(muzzle)
  const flash = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, .3), new THREE.MeshBasicMaterial({ color: 0xFFE98A, transparent: true, opacity: .95 }))
  flash.position.copy(muzzle.position).add(new THREE.Vector3(0, -.12, 0)); flash.visible = false; gun.add(flash)
  Object.assign(u, { gun, muzzle, flash, aim: null, aimW: 0 })
}

// Blocks the body travels in one full step cycle, measured from the leg swing so feet do not slide.
export const STRIDE = { walk: 1.3, run: 2.3 }

// speed: blocks per second across the ground. climb: upward speed. turn: radians per second.
// accel: change of speed per second. impact: falling speed on the frame the feet touch down.
export function animate(hero, { speed, climb = 0, flying, grounded, turn = 0, accel = 0, impact = 0 }, dt) {
  const u = hero.userData, moving = speed > .35, clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const run = clamp((speed - 4) / 3.5, 0, 1), walk = clamp(speed / 3.5, 0, 1)
  u.time += dt
  if (grounded && !flying) u.phase += speed * dt * 2 * Math.PI / (STRIDE.walk + (STRIDE.run - STRIDE.walk) * run)
  const s = Math.sin(u.phase), c = Math.cos(u.phase), k = 1 - Math.exp(-dt * 40)
  const to = (o, key, v) => o[key] += (v - o[key]) * k
  // A damped spring for the landing crouch, stepped finely so it behaves the same at any frame rate.
  u.squash ??= 0; u.squashV ??= 0
  u.squashV += Math.min(impact, 25) * .28
  for (let left = dt; left > 0; left -= 1 / 120) { const h = Math.min(left, 1 / 120); u.squashV += (-190 * u.squash - 17 * u.squashV) * h; u.squash += u.squashV * h }
  const crouch = clamp(u.squash, -.1, .5)
  let lean = 0, lift = 0, nod = 0, bank = 0, twist = 0
  let arm = [[0, -.1, -.15], [0, .1, -.15]], leg = [[0, 0], [0, 0]]   // [swing, spread, elbow], [swing, knee]
  if (flying && moving) {                      // stretched out, arms forward
    lean = clamp(1.35 - climb * .05, .5, 1.9); nod = -lean * .8; bank = clamp(-turn * .12, -.6, .6)
    arm = [[-3.05, -.08, 0], [-3.05, .08, 0]]
    const f = Math.sin(u.time * 9) * .12; leg = [[.08 + f, .15], [.08 - f, .15]]
  } else if (flying) {                         // hovering
    lean = .08; lift = Math.sin(u.time * 2.4) * .12
    arm = [[-.2, -.75, -.3], [-.2, .75, -.3]]; leg = [[-.35, .7], [.1, .35]]
  } else if (!grounded) {                      // rising or falling
    const up = climb > 0
    arm = up ? [[-2.5, -.35, -.2], [-2.5, .35, -.2]] : [[-.6, -1.2, -.4], [-.6, 1.2, -.4]]
    leg = up ? [[-.7, 1.2], [.15, .5]] : [[-.35, .6], [.1, .4]]
  } else if (moving) {                         // walk blends into run; arms swing opposite to legs
    const swing = walk * (.6 + .55 * run), elbow = -.35 - 1.1 * run
    lean = .05 + .25 * run + clamp(accel * .012, -.18, .18); bank = clamp(-turn * speed * .006, -.28, .28)
    lift = Math.abs(c) * (.08 + .1 * run); twist = s * .1 * walk
    arm = [[-s * swing * 1.05, -.1, elbow - Math.max(0, s) * .35], [s * swing * 1.05, .1, elbow - Math.max(0, -s) * .35]]
    leg = [[s * swing, Math.max(0, -c) * (1.1 + run * .7) * walk], [-s * swing, Math.max(0, c) * (1.1 + run * .7) * walk]]
  } else {                                     // standing: breathe
    const b = Math.sin(u.time * 2.1); lift = b * .02; arm = [[0, -.1 - b * .025, -.15], [0, .1 + b * .025, -.15]]
  }
  if (!flying && grounded && crouch > 0) {
    lift -= crouch * .45; lean += crouch * .5
    leg = leg.map(([a, n]) => [a - crouch * 1.4, n + crouch * 2.6]); arm = arm.map(([a, z, e]) => [a - crouch, z, e])
  }
  // Aiming: the right arm points the gun along the aim pitch; the body stays upright so the gun lines up.
  // u.aim = { pitch, recoil } while aiming, null otherwise; u.aimW blends in and out smoothly.
  if (u.gun) {
    u.aimW += ((u.aim ? 1 : 0) - u.aimW) * (1 - Math.exp(-dt * 16))
    const w = u.aimW, r = u.aim?.recoil || 0
    if (w > .001) {
      const target = [-(Math.PI / 2 + (u.aim?.pitch ?? u.lastPitch ?? 0)) - r * .35, -.04, -r * .25]
      arm[0] = arm[0].map((v, i) => v + (target[i] - v) * w)
      lean *= 1 - w; bank *= 1 - w; twist *= 1 - w
    } else arm[0] = [arm[0][0] * .6 - .25, arm[0][1], Math.min(arm[0][2], -.5)]   // relaxed, gun held low
    if (u.aim) u.lastPitch = u.aim.pitch
  }
  to(u.pivot.rotation, 'x', lean); to(u.pivot.rotation, 'z', bank); to(u.pivot.rotation, 'y', twist)
  to(u.pivot.position, 'y', 1.42 + lift); to(u.head.rotation, 'x', nod); to(u.head.rotation, 'y', -twist)
  u.arms.forEach((a, i) => { to(a.top.rotation, 'x', arm[i][0]); to(a.top.rotation, 'z', arm[i][1]); to(a.low.rotation, 'x', arm[i][2]) })
  u.legs.forEach((l, i) => { to(l.top.rotation, 'x', leg[i][0]); to(l.low.rotation, 'x', leg[i][1]) })
}
