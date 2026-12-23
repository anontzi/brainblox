import * as THREE from 'three'
// Box characters. Each is about 2 blocks tall and faces +z.
export const CHARACTERS = ['Toly', 'Mert', 'Alon', 'Cat', 'Dog']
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
// Cat fur: grey-brown on top fading to white at the feet, speckled like real hair.
const FUR = [[2.9, [112, 92, 76]], [2.2, [142, 122, 106]], [1.5, [178, 164, 150]], [.95, [222, 213, 202]], [.45, [255, 252, 246]]]
function furColor(y) {
  let i = FUR.findIndex(([h]) => y >= h)
  if (i === 0) return FUR[0][1]
  if (i < 0) return FUR.at(-1)[1]
  const [[y1, a], [y0, b]] = [FUR[i - 1], FUR[i]], t = (y - y0) / (y1 - y0)
  return a.map((v, k) => b[k] + (v - b[k]) * t)
}
function paintFur(root) {
  root.updateMatrixWorld(true)
  const fur = []
  root.traverse(o => { if (o.isMesh && o.material.color?.getHex() === 0xfbfbfb) fur.push(o) })
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const m of fur) {
    const b = new THREE.Box3().setFromObject(m)
    const texture = (top, bottom, shade) => {
      const c = document.createElement('canvas'); c.width = 12; c.height = 16; const g = c.getContext('2d')
      for (let y = 0; y < 16; y++) for (let x = 0; x < 12; x++) {
        const rgb = furColor(top + (bottom - top) * y / 15 + (rnd() - .5) * .28), n = (rnd() - .5) * 22
        g.fillStyle = `rgb(${rgb.map(v => Math.round((v + n) * shade))})`; g.fillRect(x, y, 1, 1)
      }
      const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace
      return new THREE.MeshBasicMaterial({ map: t })
    }
    // right, left, top, bottom, front, back
    m.material = [texture(b.max.y, b.min.y, .86), texture(b.max.y, b.min.y, .86), texture(b.max.y, b.max.y, 1),
      texture(b.min.y, b.min.y, .75), texture(b.max.y, b.min.y, .97), texture(b.max.y, b.min.y, .9)]
  }
}

export function makeCharacter(name) {
  const root = new THREE.Group(), pivot = new THREE.Group(), body = new THREE.Group()
  root.add(pivot); pivot.add(body); pivot.position.y = 1.42; body.position.y = -1.15
  const look = {
    Toly: { skin: 0xd9a27c, shirt: 0x191a26, leg: 0x23242f, hand: 0xd9a27c },
    Mert: { skin: 0xd9a27c, shirt: 0x1d1e22, leg: 0xf0eee8, hand: 0xd9a27c },
    Cat: { skin: 0xfbfbfb, shirt: 0xfbfbfb, leg: 0xfbfbfb, hand: 0x141414 },
    Dog: { skin: 0xff8a1f, shirt: 0xff8a1f, leg: 0xe8740f, hand: 0xfffaf2 },
    Alon: { skin: 0xe6b48f, shirt: 0xfff4e0, leg: 0x4a5568, hand: 0xe6b48f },
  }[name]
  const { skin, shirt, leg, hand } = look
  box(body, shirt, 1, .85, .7, 0, 1.05, 0)
  const arms = [-1, 1].map(s => limb(body, shirt, .3, .98, .34, s * .68, 1.45, hand))
  const legs = [-1, 1].map(s => limb(body, leg, .36, .92, .4, s * .25, .66, 0))
  const eye = (x, y, z, c = 0x14122b, glow) => { box(body, c, .24, .3, .05, x, y, z, glow); box(body, 0xffffff, .09, .11, .02, x + .06, y + .08, z + .04, true) }
  if (name === 'Toly') {
    box(body, skin, 1.2, 1.1, 1.05, 0, 2.05, 0)
    box(body, 0x231a33, 1.26, .34, 1.11, 0, 2.5, -.01); box(body, 0x231a33, 1.26, .7, .2, 0, 2.15, -.5)
    box(body, 0x111218, 1.3, .32, 1.16, 0, 2.76, 0); box(body, 0x111218, .9, .1, .45, 0, 2.62, .76)   // cap
    for (const s of [-1, 1]) { eye(s * .27, 2.3, .54, 0x8a4dff); box(body, 0x231a33, .36, .08, .04, s * .27, 2.5, .55) }
    box(body, 0xffcc16, 1.28, .5, 1.14, 0, 1.78, 0); box(body, 0xe5ae00, .8, .3, .1, 0, 1.48, .5); box(body, 0xe5ae00, .36, .26, .1, 0, 1.24, .46)  // scarf
    for (const s of [-1, 1]) box(body, 0x8a4dff, .08, .5, .04, s * .3, 1.05, .37)                  // lanyard
  } else if (name === 'Mert') {
    box(body, skin, 1.18, 1.14, 1.05, 0, 2.07, 0)                                                  // bald head
    box(body, 0x1b1412, 1.22, .5, .5, 0, 1.74, .34); box(body, 0x1b1412, .5, .12, .06, 0, 1.98, .57)  // beard
    for (const s of [-1, 1]) { box(body, 0x1b1412, .12, .5, .5, s * .57, 1.98, .22); eye(s * .27, 2.27, .54); box(body, 0x1b1412, .34, .08, .04, s * .27, 2.49, .55); box(body, skin, .12, .28, .22, s * .64, 2.08, 0) }
    box(body, 0x0c0c0e, .22, .2, .03, -.16, 1.2, .37); box(body, 0x0c0c0e, .22, .2, .03, .16, 1.2, .37); box(body, 0x0c0c0e, .14, .04, .03, 0, 1.28, .37)  // glasses on the shirt
    for (const l of legs) box(l.low, 0xb3202c, .42, .16, .46, 0, -.4, .02)                           // red shoes
  } else if (name === 'Cat') {
    box(body, skin, 1.4, 1.05, 1.05, 0, 2.02, 0)
    for (const s of [-1, 1]) {
      box(body, 0xfffaf2, .42, .28, .3, s * .46, 2.68, 0, true); box(body, 0xf4eee4, .22, .2, .3, s * .52, 2.9, 0, true); box(body, 0xffb3c6, .2, .2, .04, s * .46, 2.66, .16)
      eye(s * .32, 2.15, .54, 0x1d5c34)
      for (const y of [1.82, 1.95]) box(body, 0xffffff, .34, .03, .03, s * .62, y, .55, true)
    }
    for (const x of [-.25, 0, .25]) box(body, 0x6e5a49, .12, .06, .7, x, 2.56, .05)
    box(body, 0xfbfbfb, .6, .36, .08, 0, 1.75, .55); box(body, 0xff6f9f, .14, .1, .03, 0, 1.87, .61); box(body, 0x14122b, .2, .05, .03, 0, 1.69, .61)
    box(body, 0xfffaf2, .56, .55, .06, 0, 1.0, .37, true)
    box(body, skin, .2, .2, .7, 0, .8, -.6); box(body, skin, .2, .7, .2, 0, 1.15, -.95); box(body, 0xfbfbfb, .22, .22, .22, 0, 1.55, -.95)
    // cardboard box over the whole head: holes for the eyes, nose and mouth; ears poke out of the top
    box(body, 0xb98a54, 1.56, 1.16, 1.24, 0, 2.03, 0)
    for (const x of [-.36, .36]) {                                               // eye holes with real cat eyes
      box(body, 0x2a1c10, .42, .36, .02, x, 2.22, .625, true); box(body, 0x9be06a, .3, .24, .02, x, 2.21, .645, true)
      box(body, 0x10220c, .09, .22, .02, x, 2.21, .665, true); box(body, 0xffffff, .06, .06, .02, x + .07, 2.27, .68, true)
    }
    box(body, 0x2a1c10, .74, .46, .02, 0, 1.73, .625, true)                      // muzzle hole
    box(body, 0xfffaf2, .64, .36, .03, 0, 1.73, .645, true)
    box(body, 0xff6f9f, .17, .11, .02, 0, 1.83, .67, true)                       // nose
    box(body, 0x3a2a24, .04, .1, .02, 0, 1.73, .67, true); for (const x of [-.08, .08]) box(body, 0x3a2a24, .14, .04, .02, x, 1.67, .67, true)  // mouth
    for (const s of [-1, 1]) for (const y of [1.72, 1.81]) box(body, 0xffffff, .34, .025, .02, s * .5, y, .68, true)   // whiskers
    box(body, 0xd9b980, .24, .03, 1.26, 0, 2.62, 0); box(body, 0xd9b980, .24, .22, .02, 0, 2.5, .63, true)     // tape
    for (const s of [-1, 1]) box(body, 0x8a6236, .03, .9, .02, s * .72, 2.0, .63, true)                        // box edges
    for (const l of legs) box(l.low, 0x141414, .42, .2, .46, 0, -.37, .01)                          // black paws
  } else if (name === 'Dog') {
    box(body, skin, 1.3, 1.05, 1.05, 0, 2.02, 0)
    for (const s of [-1, 1]) { box(body, 0xb85a0c, .26, .8, .5, s * .76, 2.12, 0); eye(s * .3, 2.18, .54); box(body, 0xb85a0c, .3, .07, .04, s * .3, 2.42, .55) }
    box(body, 0xfffaf2, .7, .46, .34, 0, 1.76, .68, true); box(body, 0x14122b, .26, .17, .08, 0, 1.94, .88); box(body, 0xff6f85, .2, .2, .06, 0, 1.48, .82)  // snout, nose, tongue
    box(body, 0xfffaf2, .56, .55, .06, 0, 1.0, .37, true); box(body, 0xe2453c, 1.04, .13, .76, 0, 1.45, 0); box(body, 0xffd23e, .16, .18, .05, 0, 1.34, .41)  // chest, collar, tag
    box(body, skin, .2, .2, .45, 0, .85, -.52); box(body, skin, .2, .45, .2, 0, 1.1, -.72)
    for (const a of arms) a.low.children[1].material = mat(0xfffaf2, true)       // white paws
  } else if (name === 'Alon') {
    box(body, skin, 1.16, 1.06, 1.02, 0, 2.03, 0)
    box(body, 0xffd93d, 1.24, .34, 1.12, 0, 2.66, -.02); box(body, 0xffd93d, 1.24, .72, .22, 0, 2.2, -.5)      // yellow hair
    box(body, 0xffd93d, .8, .2, .3, -.18, 2.52, .5)
    box(body, 0xff7a1a, 1.3, .34, 1.18, 0, 2.86, 0); box(body, 0xff7a1a, .72, .28, .04, 0, 2.87, .6); box(body, 0xff7a1a, .9, .1, .46, 0, 2.73, .78)  // orange and black cap
    for (const y of [2.8, 2.94]) box(body, 0x141414, .76, .05, .03, 0, y, .63, true)                       // black stripes
    for (const x of [-.2, .2]) box(body, 0x141414, .08, .03, .47, x, 2.8, .78, true)
    for (const s of [-1, 1]) { eye(s * .27, 2.13, .53); box(body, 0xff8fa8, .18, .09, .03, s * .46, 1.88, .53); box(body, 0xb48cff, .2, .55, .5, s * .68, 2.02, 0) }  // headphones
    box(body, 0x14122b, .26, .08, .04, 0, 1.73, .53)
    for (const s of [-1, 1]) {                        // glasses
      for (const y of [1.92, 2.34]) box(body, 0xfff6e6, .46, .06, .04, s * .29, y, .6, true)
      for (const x of [.09, .5]) box(body, 0xfff6e6, .06, .46, .04, s * x, 2.13, .6, true)
      box(body, 0xfff6e6, .05, .06, .55, s * .6, 2.18, .33, true)
    }
    box(body, 0xfff6e6, .14, .06, .04, 0, 2.18, .6, true)
    for (const a of arms) a.low.children[0].material = mat(skin)                                      // short sleeves
    print(body, ['PUMP', 'FUN'], '#14245c', .8, .6, 0, 1.08, .361)
    for (const l of legs) box(l.low, skin, .38, .3, .42, 0, -.3, 0)                                   // shorts
  }
  // Everything above the neck goes in one group so the head can tilt.
  const head = new THREE.Group(); head.position.y = 1.5; body.add(head); head.position.y = 1.5
  root.updateMatrixWorld(true)
  for (const m of [...body.children]) if (m.isMesh && m.position.y > 1.52 && m.position.z > -.5) head.attach(m)
  head.scale.setScalar(.82)
  if (name === 'Cat') paintFur(root)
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
