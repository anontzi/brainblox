// The bunker: a small concrete building near the start, with a closed hatch door facing the start point.
// It sits on top of the byte world and never changes a byte. Its walls are solid (solidAt), so it has to be walked to.
import * as THREE from 'three'

export const BUNKER = { x: 231, z: 101, w: 9, d: 7, h: 5 }           // footprint in world cells, chunk 1
const DOOR = { x: BUNKER.x + 3, w: 3 }                                // door cells on the north wall (low z, facing the start)
export const BUNKER_DOOR = { x: DOOR.x + DOOR.w / 2, z: BUNKER.z - 1.5 }   // where the route ends: just outside the door

// The room under the bunker. It is built off the edge of the byte world (negative cells hold no bytes),
// so its floor is flat ground and nothing in it can change a byte. A ring of wall cells keeps the player inside.
export const ROOM = { x: -60, z: -40, w: 22, d: 14 }
export const SPOTS = {
  door: { x: BUNKER_DOOR.x, z: BUNKER_DOOR.z, label: 'E · Enter the bunker' },
  exit: { x: ROOM.x + ROOM.w / 2, z: ROOM.z + ROOM.d - 1.2, label: 'E · Go back up' },
  swap: { x: ROOM.x + 7, z: ROOM.z + 2.2, label: 'E · Swap terminal' },
  check: { x: ROOM.x + 11, z: ROOM.z + 2.2, label: 'E · Check a GitHub repo' },
  outbox: { x: ROOM.x + 15, z: ROOM.z + 2.2, label: 'E · Outbox' },
}
export const ROOM_START = { x: ROOM.x + ROOM.w / 2, z: ROOM.z + ROOM.d - 5, yaw: 0 }       // facing the terminals (north)
export const inRoom = (x, z) => x >= ROOM.x - 1 && x <= ROOM.x + ROOM.w && z >= ROOM.z - 1 && z <= ROOM.z + ROOM.d

export function solidAt(x, z) {
  if (x >= BUNKER.x && x < BUNKER.x + BUNKER.w && z >= BUNKER.z && z < BUNKER.z + BUNKER.d) return true
  if (inRoom(x, z)) return x < ROOM.x || x >= ROOM.x + ROOM.w || z < ROOM.z || z >= ROOM.z + ROOM.d
  return false
}
// Which spot the player stands at, if any: the nearest one in reach (the terminals stand 4 cells apart).
export function spotAt(p) {
  let best = null, bd = Infinity
  for (const [k, s] of Object.entries(SPOTS)) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < (k === 'door' ? 3.2 : 2.4) && d < bd) { best = k; bd = d } }
  return best
}

function sign(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')
  g.fillStyle = '#1E1650'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#FFE98A'; g.fillRect(0, 112, 512, 16)
  g.fillStyle = '#fff'; g.font = '84px Pixel, monospace'; g.textAlign = 'center'; g.fillText(text, 256, 88)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(8, 2, 1); return s
}

function panelTex(lines, w = 512, h = 256, bg = '#1E1650', fg = '#9dffbe') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = '46px Pixel, monospace'
  lines.forEach((t, i) => g.fillText(t, 28, 70 + i * 56))
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
export function addRoom(scene) {
  const { x, z, w, d } = ROOM, H = 4.4, g = new THREE.Group(); g.position.set(x, 0, z)
  const mat = (c, map) => new THREE.MeshLambertMaterial(map ? { map } : { color: c })
  const box = (m, bw, bh, bd, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); o.position.set(px, py, pz); g.add(o); return o }
  // concrete floor with a tile pattern, walls, ceiling
  const fc = document.createElement('canvas'); fc.width = fc.height = 64; const fg = fc.getContext('2d')
  fg.fillStyle = '#5a5e70'; fg.fillRect(0, 0, 64, 64); fg.strokeStyle = '#4a4e60'; fg.lineWidth = 2; fg.strokeRect(1, 1, 62, 62)
  const ft = new THREE.CanvasTexture(fc); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(w / 2, d / 2); ft.colorSpace = THREE.SRGBColorSpace
  box(mat(0, ft), w, .2, d, w / 2, -.1, d / 2)
  const wall = mat(0x3d4152), trim = mat(0xFFE98A)
  box(wall, w + .4, H, .4, w / 2, H / 2, -.2); box(wall, w + .4, H, .4, w / 2, H / 2, d + .2)
  box(wall, .4, H, d, -.2, H / 2, d / 2); box(wall, .4, H, d, w + .2, H / 2, d / 2)
  box(mat(0x2b2e3c), w + .4, .3, d + .4, w / 2, H + .15, d / 2)
  for (const zz of [.02, d - .02]) box(trim, w, .18, .06, w / 2, .5, zz)                // yellow safety line at the foot of the walls
  // ceiling lamps
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6d0 })
  for (let i = 0; i < 4; i++) box(lamp, 2.2, .12, .5, 3 + i * 5.3, H - .1, d / 2)
  // terminals: a desk, a screen with a label, and a sign above
  const term = (cx, title, lines) => {
    box(mat(0x23263a), 3.2, 1.1, 1.2, cx, .55, 1)
    box(mat(0x111426), 2.8, 1.7, .2, cx, 2.1, .35)
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.MeshBasicMaterial({ map: panelTex(lines) })); scr.position.set(cx, 2.1, .46); g.add(scr)
    const s = sign(title); s.scale.set(3.6, .9, 1); s.position.set(cx, 3.6, .5); g.add(s)
  }
  term(SPOTS.swap.x - x, 'SWAP', ['> swap', '  SOL ETH BNB', '  USDC USDT USDG'])
  term(SPOTS.check.x - x, 'CHECK', ['> check', '  github link', '  lean · rust'])
  term(SPOTS.outbox.x - x, 'OUTBOX', ['> outbox', '  signed orders', '  wait for sync'])
  // exit ladder on the south wall
  const ladder = mat(0x8a8fa3)
  for (const lx of [-.6, .6]) box(ladder, .12, H, .12, w / 2 + lx, H / 2, d - .25)
  for (let i = 0; i < 7; i++) box(ladder, 1.3, .1, .1, w / 2, .5 + i * .55, d - .25)
  const up = sign('EXIT'); up.scale.set(3, .75, 1); up.position.set(w / 2, 3.7, d - .5); g.add(up)
  // a few crates and a poster
  for (const [cx, cz, s] of [[1.4, d - 1.6, 1.2], [2.7, d - 1.4, .9], [w - 1.5, d - 1.7, 1.3], [w - 1.4, 5, 1]]) box(mat(0x8b6b45), s, s, s, cx, s / 2, cz)
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.6), new THREE.MeshBasicMaterial({ map: panelTex(['BRAINBLOX', 'offline orders,', 'online delivery'], 512, 256, '#3B2FC9', '#FFE98A') }))
  poster.position.set(.05, 2.4, d / 2); poster.rotation.y = Math.PI / 2; g.add(poster)
  scene.add(g)
  return g
}

export function addBunker(scene, groundAt) {
  const { x, z, w, d, h } = BUNKER, base = Math.max(...[[x, z], [x + w - 1, z], [x, z + d - 1], [x + w - 1, z + d - 1]].map(([a, b]) => groundAt(a, b)))
  const g = new THREE.Group(); g.position.set(x, base, z)
  const mat = c => new THREE.MeshLambertMaterial({ color: c })
  const box = (c, bw, bh, bd, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat(c)); m.position.set(px, py, pz); g.add(m); return m }
  box(0x6b6f80, w, h, d, w / 2, h / 2, d / 2)                                   // concrete block
  box(0x55596a, w + .6, .5, d + .6, w / 2, h + .25, d / 2)                      // roof slab
  box(0x1E1650, DOOR.w, 3.2, .3, DOOR.x - x + DOOR.w / 2, 1.6, -.1)              // hatch door
  for (let i = 0; i < 4; i++) box(i % 2 ? 0x1E1650 : 0xFFE98A, DOOR.w / 4, .35, .32, DOOR.x - x + (i + .5) * DOOR.w / 4, 3.4, -.12)   // hazard stripe
  box(0xFFE98A, .3, .3, .1, DOOR.x - x + DOOR.w - .5, 1.6, -.3)                 // handle
  box(0x8a8fa3, .6, 1.4, .6, 1.4, h + 1.2, 1.4); box(0x8a8fa3, .6, 1, .6, w - 1.6, h + 1, d - 1.6)   // vents
  const s = sign('BUNKER'); s.position.set(w / 2, h + 3, -.5); g.add(s)
  scene.add(g)
  return g
}
