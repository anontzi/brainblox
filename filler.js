// Online City only: streets and buildings in every direction, where the offline game has the byte world.
// The city is worked out from the lot's position, so a building is always in the same place.
import * as THREE from 'three'
import { takenLots } from './token-towers.js'
import { BUNKER } from './bunker.js'
import { night, addGlow } from './nightlight.js'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'

const P = 24, REACH = 18                                  // one lot every 24 blocks (6 of them street), built this many lots around you
const HEIGHTS = [4, 5, 7, 9, 12]                       // in blocks; kept low so coin towers stand out
// wall and roof of each building colour, the same as the tool streets
const TONES = [['#34405e', '#7c8ab5'], ['#5a4bd8', '#8f82ff'], ['#3f8fd1', '#a9d4f7'], ['#2fbfae', '#a8f5ea'], ['#d46ab0', '#f6b4dd'], ['#f2a541', '#ffd99a'], ['#e8615a', '#ffb0a8']]
const GLASS = '#bfe6ff', LIT = '#ffe39a', SHOP = '#fff1b8', DOOR = '#2a2450', WHITE = '#ffffff'
/** What one block of a wall is: i runs along a face of n blocks, y up a building of h blocks. */
const block = (i, n, y, h, front, seed, wall, roof) => {
  const edge = i === 0 || i === n - 1
  if (front && y <= 3 && !edge) return Math.abs(i - (n - 1) / 2) < 1.5 ? DOOR : SHOP
  if (!edge && y % 3 !== 1 && y < h - 1 && i % 3 !== 0) return (seed + i * 5 + y * 3) % 4 === 0 ? LIT : GLASS
  return y === h ? roof : wall
}
const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) }
const hit = (a, x0, z0, x1, z1) => x0 < a[2] && x1 > a[0] && z0 < a[3] && z1 > a[1]

export function addFiller(scene, high, { keep = [] } = {}) {
  // rectangles [x0, z0, x1, z1] that stay free: the streets with the tools, the token avenue, the bunker, the start point
  const fixed = [[-64, -136, 466, 2], [-64, -2, 2, 284], [140, -180, 180, -130], [BUNKER.x - 12, BUNKER.z - 18, BUNKER.x + BUNKER.w + 12, BUNKER.z + BUNKER.d + 8], ...keep]
  let taken = [], count = -1
  const refresh = () => { const got = takenLots(); if (got.length === count) return false; count = got.length; taken = got.map(l => [l.x - 2, l.z - 2, l.x + l.w + 2, l.z + l.d + 2]); return true }
  const lot = (i, j) => {
    const size = 13 + Math.floor(rnd(i, j) * 3), x = i * P + 7 + Math.floor(rnd(j, i) * (17 - size)), z = j * P + 7 + Math.floor(rnd(i + 7, j) * (17 - size))
    if (fixed.some(a => hit(a, x, z, x + size, z + size)) || taken.some(a => hit(a, x, z, x + size, z + size))) return null
    return { x, z, size, h: Math.floor(rnd(i + 3, j + 9) ** 1.6 * HEIGHTS.length), tone: Math.floor(rnd(i + 11, j + 5) * TONES.length) }
  }

  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
  // the ground: one lot of road and grass blocks, repeated as far as you can see
  const street = canvas(384, 384, g => {               // 16 pixels a block
    for (let x = 0; x < P; x++) for (let z = 0; z < P; z++) {
      const road = x < 6 || z < 6
      g.fillStyle = road ? '#6d7390' : (x * 7 + z * 13) % 5 ? '#74c955' : '#66bd4a'; g.fillRect(x * 16, z * 16, 16, 16)
      g.fillStyle = 'rgba(20,16,60,.14)'; g.fillRect(x * 16, z * 16, 16, 1); g.fillRect(x * 16, z * 16, 1, 16)
    }
    g.fillStyle = '#ffe08a'; for (let s = 7; s < P; s += 4) { g.fillRect(s * 16, 40, 32, 16); g.fillRect(40, s * 16, 16, 32) }
  })
  const FAR = 6000
  street.repeat.set(FAR / P, FAR / P)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(FAR, FAR), new THREE.MeshStandardMaterial({ map: street, roughness: .95 }))
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, .9, 0); ground.receiveShadow = high; scene.add(ground)

  const meshes = new Map(), unit = new THREE.BoxGeometry(1, 1, 1), MAX = (REACH * 2 + 1) ** 2
  const meshFor = (h, tone) => {
    const key = h * 10 + tone
    if (meshes.has(key)) return meshes.get(key)
    const H = HEIGHTS[h], [w, r] = TONES[tone]
    const face = (front, glow) => canvas(14 * 12, H * 12, g => {
      if (glow) { g.fillStyle = '#000'; g.fillRect(0, 0, 168, H * 12) }
      for (let y = 1; y <= H; y++) for (let i = 0; i < 14; i++) {
        const c = block(i, 14, y, H, front, tone + h, w, r)
        if (glow) { if (c === LIT || c === SHOP) { g.fillStyle = '#ffd27a'; g.fillRect(i * 12 + 1, (H - y) * 12 + 1, 10, 10) } continue }
        g.fillStyle = c; g.fillRect(i * 12, (H - y) * 12, 12, 12)
        g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(i * 12, (H - y) * 12, 12, 2)
        g.fillStyle = 'rgba(10,8,40,.28)'; g.fillRect(i * 12, (H - y) * 12 + 10, 12, 2); g.fillRect(i * 12 + 11, (H - y) * 12, 1, 12)
      }
    })
    const mat = front => new THREE.MeshStandardMaterial({ map: face(front), roughness: .7, emissive: 0xffffff, emissiveMap: face(front, true) })
    const side = mat(false), front = mat(true), roof = new THREE.MeshStandardMaterial({ color: new THREE.Color(r), roughness: .8 })
    const m = new THREE.InstancedMesh(unit, [side, side, roof, roof, front, side], MAX)
    addGlow(side, 0, 1); addGlow(front, 0, 1)
    m.count = 0; m.frustumCulled = false; m.receiveShadow = high; scene.add(m); meshes.set(key, m); return m
  }

  // buildings close to you are made block by block, like the tool streets
  const NEAR = high ? 2 : 1, cube = high ? new RoundedBoxGeometry(.98, .98, .98, 1, .12) : new THREE.BoxGeometry(.97, .97, .97)
  const near = new Map()
  function buildNear(lots) {
    const bins = new Map()
    const put = (c, x, y, z) => { let l = bins.get(c); if (!l) bins.set(c, l = []); l.push(x + .5, y + .5, z + .5) }
    for (const l of lots) {
      const [w, r] = TONES[l.tone], H = HEIGHTS[l.h], n = l.size, seed = l.tone + l.h
      for (let y = 1; y <= H; y++) for (let i = 0; i < n; i++) {
        put(block(i, n, y, H, true, seed, w, r), l.x + i, y, l.z + n - 1)
        put(block(i, n, y, H, false, seed, w, r), l.x + i, y, l.z)
        if (i && i < n - 1) { put(block(i, n, y, H, false, seed, w, r), l.x, y, l.z + i); put(block(i, n, y, H, false, seed, w, r), l.x + n - 1, y, l.z + i) }
      }
      for (let i = 0; i < n; i++) put(i % 2 ? WHITE : r, l.x + i, 4, l.z + n)                          // striped awning
      for (let k = 0; k < 2; k++) for (let i = 1 + k; i < n - 1 - k; i++) for (let j = 1 + k; j < n - 1 - k; j++) put(r, l.x + i, H + 1 + k, l.z + j)
    }
    for (const m of near.values()) m.count = 0
    for (const [color, list] of bins) {
      const total = list.length / 3
      let m = near.get(color)
      if (!m || m.instanceMatrix.count < total) {
        if (m) { scene.remove(m); m.dispose() }
        const glow = color === LIT
        const mat = m?.material || new THREE.MeshStandardMaterial({ color, roughness: .7, ...((glow || color === SHOP) && { emissive: color, emissiveIntensity: .3 }) })
        if (!m && (glow || color === SHOP)) addGlow(mat, .35, .9)
        m = new THREE.InstancedMesh(cube, mat, Math.ceil(total * 1.4)); m.frustumCulled = false; m.castShadow = m.receiveShadow = high; scene.add(m); near.set(color, m)
      }
      for (let k = 0; k < total; k++) m.setMatrixAt(k, m4.makeTranslation(list[k * 3], list[k * 3 + 1], list[k * 3 + 2]))
      m.count = total; m.instanceMatrix.needsUpdate = true
    }
  }

  // street lamps on the corners near you: a post, a bulb and a pool of light
  const LAMPS = 13 * 13
  const pool = canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,130,.85)'); r.addColorStop(1, 'rgba(255,214,130,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64) })
  const bulb = new THREE.MeshBasicMaterial(), light = new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const parts = [[unit, new THREE.MeshStandardMaterial({ color: 0x3c4260 })], [new THREE.SphereGeometry(.38, 10, 8), bulb], [new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), light]]
    .map(([geo, mat]) => { const m = new THREE.InstancedMesh(geo, mat, LAMPS); m.count = 0; m.frustumCulled = false; scene.add(m); return m })
  const DAY_BULB = new THREE.Color(0x9a9ab0), NIGHT_BULB = new THREE.Color(0xfff0c0)
  function lamps(i0, j0) {
    let n = 0
    for (let j = j0 - 6; j <= j0 + 6; j++) for (let i = i0 - 6; i <= i0 + 6; i++) {
      const x = i * P + 7, z = j * P + 7
      if (fixed.some(a => hit(a, x - .5, z - .5, x + .5, z + .5)) || taken.some(a => hit(a, x - .5, z - .5, x + .5, z + .5))) continue
      parts[0].setMatrixAt(n, m4.makeScale(.22, 4.2, .22).setPosition(x, 3, z))
      parts[1].setMatrixAt(n, m4.makeTranslation(x, 5.3, z)); parts[2].setMatrixAt(n, m4.makeTranslation(x, .96, z)); n++
    }
    for (const m of parts) { m.count = n; m.instanceMatrix.needsUpdate = true }
  }

  const m4 = new THREE.Matrix4()
  let atI = NaN, atJ = NaN
  function update(p) {
    bulb.color.lerpColors(DAY_BULB, NIGHT_BULB, night.v); light.opacity = night.v; parts[2].visible = night.v > .01
    const i0 = Math.floor(p.x / P), j0 = Math.floor(p.z / P), changed = refresh()
    if (!changed && i0 === atI && j0 === atJ) return
    atI = i0; atJ = j0; lamps(i0, j0)
    for (const m of meshes.values()) m.count = 0
    const close = []
    for (let j = j0 - REACH; j <= j0 + REACH; j++) for (let i = i0 - REACH; i <= i0 + REACH; i++) {
      const l = lot(i, j); if (!l) continue
      if (Math.abs(i - i0) <= NEAR && Math.abs(j - j0) <= NEAR) { close.push(l); continue }
      const m = meshFor(l.h, l.tone), h = HEIGHTS[l.h]
      m.setMatrixAt(m.count++, m4.makeScale(l.size, h, l.size).setPosition(l.x + l.size / 2, .9 + h / 2, l.z + l.size / 2))
    }
    for (const m of meshes.values()) m.instanceMatrix.needsUpdate = true
    buildNear(close)
  }
  refresh()
  /** True when a building of this city stands on the world cell. */
  const solid = (x, z) => { const l = lot(Math.floor(x / P), Math.floor(z / P)); return !!l && x >= l.x && x < l.x + l.size && z >= l.z && z < l.z + l.size }
  /** The building on a lot of the 24-block grid and its colour, for the map. */
  const at = (i, j) => { const l = lot(i, j); return l && { ...l, color: TONES[l.tone][0], roof: TONES[l.tone][1] } }
  return { update, solid, ground, at }
}
