// Block City: block towers just outside the world's north and west edges. Nothing stands on a byte cell.
// The token buildings cluster in the middle; the tools are spread far apart, so finding them is a walk.
import { pixel } from './pixel-logos.js'
import * as THREE from 'three'
import { signKit, dressShop } from './signs.js'
import { addTokenTowers, tokenGround } from './token-towers.js'
import { addBillboards, billboardSpots } from './billboards.js'
import { shapeOf } from './billboard-shapes.js'
import { addFiller } from './filler.js'
import { roomGround, ROOMS_AREA } from './rooms.js'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'

// the two streets, in world cells (street level is y = 1). North stays clear of the bunker room at x -60..-38.
const NORTH = { x0: -30, x1: 460, z0: -132, z1: 0 }, WEST = { x0: -60, x1: 0, z0: 0, z1: 280 }
const inArea = (a, x, z) => x >= a.x0 && x < a.x1 && z >= a.z0 && z < a.z1
// x, z, width, depth, height, wall, roof, sign lines, sign background, sign text
const TEAL = [0x2fbfae, 0xa8f5ea], PURPLE = [0x5a4bd8, 0x8f82ff], RED = [0xe8615a, 0xffb0a8], AMBER = [0xf2a541, 0xffd99a], BLUE = [0x3f8fd1, 0xa9d4f7], PINK = [0xd46ab0, 0xf6b4dd], NAVY = [0x34405e, 0x7c8ab5], WHITE = [0xf4f1ff, 0xffc233]
const b = (x, z, w, d, h, [wall, roof], sign, bg = '#14203c', fg = '#ffffff') => ({ x, z, w, d, h, wall, roof, sign, bg, fg })
// the north street: tokens in the middle, one tool every 70 blocks or more to either side
const SHOPS = [
  b(-18, -36, 14, 10, 9, BLUE, ['BRIDGE', 'ENTER'], '#14203c', '#a9d4f7'),
  b(62, -36, 14, 10, 9, TEAL, ['DEFI TOOLS', 'ENTER'], '#14203c', '#a8f5ea'),
  b(136, -36, 16, 10, 10, AMBER, ['TOKEN SHOP', 'ENTER'], '#14203c', '#ffd99a'),
  b(168, -36, 16, 10, 11, PURPLE, ['LAUNCHPAD'], '#ffc233', '#1d2340'),
  b(194, -36, 12, 10, 7, RED, ['CAFE', 'OPEN'], '#ffffff', '#e8615a'),
  b(258, -36, 14, 10, 9, NAVY, ['PERPS', 'ENTER'], '#c6ff4f', '#14203c'),
  { ...b(340, -36, 15, 10, 12, RED, ['NFT CARD HUNT', 'CLAIM 1 CARD'], '#1d2340', '#ffe98a'), card: true },
  b(430, -36, 14, 10, 10, TEAL, ['VAULT', 'SELF-CUSTODY'], '#a8f5ea', '#14203c'),
  // the west street
  b(-48, 40, 14, 10, 9, BLUE, ['AI SPARK', 'CHAT'], '#14203c', '#a9d4f7'),
  b(-48, 112, 14, 10, 9, PURPLE, ['TEACH Q404', '+XP'], '#ffffff', '#5a4bd8'),
  b(-48, 184, 14, 10, 9, PINK, ['GAMES', 'PLAY'], '#ffffff', '#d46ab0'),
  b(-48, 254, 16, 10, 8, AMBER, ['LEADERBOARD', 'XP'], '#ffffff', '#b96f10'),
]
// downtown and the skyline behind it
const MID = [
  b(44, -60, 9, 9, 24, NAVY), b(62, -58, 8, 8, 18, RED, ['PQ'], '#ffffff', '#e8615a'), b(80, -62, 10, 10, 32, TEAL), b(100, -57, 8, 8, 20, PINK),
  b(116, -62, 10, 10, 42, PURPLE, ['SOL'], '#000000'), b(134, -58, 9, 9, 26, AMBER), b(144, -82, 11, 11, 52, WHITE, ['BRAINBLOX'], '#5a4bd8'),
  b(168, -62, 10, 10, 36, PURPLE, ['$BBLX'], '#ffc233', '#1d2340'), b(186, -58, 8, 8, 22, BLUE), b(202, -62, 9, 9, 30, PINK), b(220, -57, 9, 9, 17, TEAL),
  b(238, -62, 10, 10, 34, NAVY), b(258, -58, 8, 8, 21, AMBER), b(276, -62, 9, 9, 27, RED),
]
const BACK = [...Array(46)].map((_, i) => {
  const x = -22 + (i % 23) * 20 + (i > 22 ? 9 : 0), z = i > 22 ? -126 : -104, tone = [NAVY, PURPLE, BLUE, TEAL, PINK, AMBER, RED][(i * 3) % 7]
  return b(x, z, 7 + i % 3, 7 + i % 3, 16 + (i * 17) % 31, tone)
}).filter(t => !(t.x + t.w > 154 && t.x < 166))
// both sides of the streets are built up, so you walk between buildings
const TONES = [NAVY, PURPLE, BLUE, TEAL, PINK, AMBER, RED]
const row = (from, to, z, d, taken, height, seed) => {
  const out = []
  for (let x = from, i = seed; x < to - 7; i++) {
    const w = 8 + i % 3, hit = taken.find(([a, b]) => x + w + 2 > a && x < b + 2)
    if (hit) { x = hit[1] + 2; continue }
    if (x + w > to) break
    out.push({ ...b(x, z, w, d, height(x, i), TONES[(i * 3) % 7]), front: true }); x += w + 2
  }
  return out
}
const AVENUES = [[95, 99], [156, 164]]
const NORTHSIDE = row(-20, 456, -36, 10, [...SHOPS.filter(t => t.z === -36).map(t => [t.x, t.x + t.w]), ...AVENUES], (x, i) => 11 + (i * 7) % 12, 0)
const SOUTHSIDE = row(-20, 456, -10, 8, AVENUES, (x, i) => x > 120 && x < 200 ? 8 + i % 3 : 10 + (i * 5) % 10, 3)
const WESTSIDE = [...Array(20)].map((_, i) => ({ ...b(-19, 6 + i * 13, 9, 10, 9 + (i * 5) % 11, TONES[(i * 2) % 7]), front: true }))
const TOWERS = [...SHOPS, ...MID, ...BACK, ...NORTHSIDE, ...SOUTHSIDE, ...WESTSIDE]
const inTower = (x, z) => TOWERS.some(t => x >= t.x && x < t.x + t.w && z >= t.z && z < t.z + t.d)
// names on the boards along the south side
const NAMES = [['BRAINBLOX', null, '#5a4bd8', '#ffffff'], ['$BBLX', null, '#ffc233', '#1d2340'], ['Q404 SPARK', 'ON YOUR COMPUTER', '#14203c', '#a9d4f7'], ['POST-QUANTUM', 'ML-DSA', '#e8615a', '#ffffff'], ['BLOCK CITY', 'SNEAK PEEK', '#c6ff4f', '#14203c']]
const boarded = () => SOUTHSIDE.filter((_, i) => i % 3 === 1)
// What is behind each name. Every building that carries a name can be walked into, anywhere along its front.
const PLACES = {
  'BRIDGE': ['Bridge', { tab: 'bridge' }], 'DEFI TOOLS': ['DeFi Tools', { tab: 'tools' }], 'TOKEN SHOP': ['Token Shop', { tab: 'swap' }],
  'LAUNCHPAD': ['Launchpad', { tab: 'launch' }], 'CAFE': ['Cafe', { run: 'chat' }], 'PERPS': ['Perps', { tab: 'perps' }],
  'NFT CARD HUNT': ['NFT Card Hunt', { tab: 'hunt' }], 'VAULT': ['Vault', { tab: 'vault' }], 'AI SPARK': ['AI Spark', { run: 'chat' }],
  'TEACH Q404': ['Teach Q404', { run: 'teach' }], 'BILLBOARDS': ['Billboards', { tab: 'billboard' }], 'LEADERBOARD': ['Leaderboard', { tab: 'rewards' }],
  'SOL': ['Token Shop', { tab: 'swap' }], 'PQ': ['Vault', { tab: 'vault' }], 'BRAINBLOX': ['DeFi Tools', { tab: 'tools' }], '$BBLX': ['$BBLX Tower', { tab: 'swap' }],
  'Q404 SPARK': ['AI Spark', { run: 'chat' }], 'POST-QUANTUM': ['Vault', { tab: 'vault' }], 'BLOCK CITY': ['Billboards', { tab: 'billboard' }],
}
const door = (key, t, z) => PLACES[key] && { name: PLACES[key][0], ...PLACES[key][1], x: t.x + t.w / 2, z, hw: Math.max(0, t.w / 2 - 1) }
/** The door of every named building: on its south face, or the north face for the boards across the street. */
export const cityDoors = () => [
  ...[...SHOPS, ...MID].filter(t => t.sign).map(t => door(t.sign[0], t, t.z + t.d + 1.2)),
  ...boarded().map((t, n) => door(NAMES[n % NAMES.length][0], t, t.z - 1.2)),
].filter(Boolean)
// Online City (picked on the first screen) has the token towers and billboards; the offline game does not.
export const onlineCity = () => { try { return localStorage.getItem('brainblox-hunt-mode') === 'city' } catch { return false } }
let filler = null
export const cityUpdate = p => filler?.update(p)
/** What the map draws: the buildings of the tool streets and of the city around them. */
export const mapCity = () => ({ towers: TOWERS, lot: filler?.at })
export function cityGround(x, z) {
  const room = onlineCity() ? roomGround(x, z) : null; if (room !== null) return room
  // Online City has no byte world: flat streets everywhere, solid where a building stands
  if (onlineCity() && filler?.solid(x, z)) return 99
  if (!inArea(NORTH, x, z) && !inArea(WEST, x, z)) return onlineCity() ? tokenGround(x, z) : null
  return inTower(x, z) ? 99 : 1
}

export function addCity(scene, high) {
  if (onlineCity()) { window.__towers = addTokenTowers(scene, high); window.__boards = addBillboards(scene, high, billboardSpots())
    const keep = window.__boards.doors.map((d, i) => { const w = shapeOf(i).w   // open ground around each board, and far enough in front to see all of it
      return [d.x - w - 3, d.z - 12, d.x + w + 3, d.z + w * 1.5 + 14] })
    filler = addFiller(scene, high, { keep: [...keep, [136, 10, 184, 46], ROOMS_AREA] }) }   // and room around where you start
  // the old games sign led nowhere: Online City has the billboard desk there, the offline game a plain building
  const spare = SHOPS.find(t => t.sign?.[0] === 'GAMES'); if (spare) spare.sign = onlineCity() ? ['BILLBOARDS', 'ENTER'] : null
  const bins = new Map()
  const put = (col, x, y, z, lit = 0, flat = false) => { const k = col + '|' + lit + '|' + (flat ? 1 : 0); if (!bins.has(k)) bins.set(k, []); bins.get(k).push([x + .5, y + .5, z + .5]) }

  // street level: roads between the rows, avenues through them, grass elsewhere
  const road = (x, z) => z < 0
    ? (z >= -21 && z < -15) || (z >= -42 && z < -37) || (z >= -90 && z < -86) || (x >= 156 && x < 164) || (x >= 95 && x < 99) || (x >= -28 && x < -23)
    : x >= -28 && x < -23
  for (const a of [NORTH, WEST]) for (let x = a.x0; x < a.x1; x++) for (let z = a.z0; z < a.z1; z++) {
    if (road(x, z)) put((x >= 159 && x < 161 && z % 4 < 2) || (z === -18 && x % 4 < 2) || (x === -26 && z % 4 < 2) ? 0xffe08a : 0x6d7390, x, 0, z, 0, true)
    else put((x * 7 + z * 13) % 5 ? 0x74c955 : 0x66bd4a, x, 0, z, 0, true)
  }
  for (const { x: x0, z: z0, w, d, h, wall, roof, sign, front } of TOWERS) {
    const shop = front || SHOPS.some(t => t.x === x0 && t.z === z0) || sign?.[0] === '$BBLX'
    const face = z0 === -10 ? 0 : d - 1                        // the south side looks north, into the street
    for (let y = 1; y <= h; y++) for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
      if (i && i < w - 1 && j && j < d - 1) continue
      const edge = (i === 0 || i === w - 1) && (j === 0 || j === d - 1)
      let win = !edge && y % 3 !== 1 && y < h - 1 && (i + j) % 3 !== 0, lit = win && (x0 + i * 5 + y * 3 + j) % 4 === 0
      let col = win ? (lit ? 0xffe39a : 0xbfe6ff) : y === h ? roof : wall
      if (shop && j === face && y <= 3 && !edge) {           // shop front: glass and a door
        const door = Math.abs(i - (w - 1) / 2) < 1.5
        col = door ? 0x2a2450 : 0xfff1b8; lit = !door
      }
      put(col, x0 + i, y, z0 + j, lit ? 1 : 0)
    }
    if (shop) for (let i = 0; i < w; i++) put(i % 2 ? 0xffffff : roof, x0 + i, 4, face ? z0 + d : z0 - 1)   // striped awning
    for (let k = 0; k < 2; k++) for (let i = 1 + k; i < w - 1 - k; i++) for (let j = 1 + k; j < d - 1 - k; j++) put(roof, x0 + i, h + 1 + k, z0 + j)
  }
  const lamp = (x, z) => { for (let y = 1; y <= 4; y++) put(0x3c4260, x, y, z); put(0xffe39a, x, 5, z, 1) }
  const clear = (x, z) => !SHOPS.some(t => x > t.x - 3 && x < t.x + t.w + 2 && z > t.z - 2 && z < t.z + t.d + 6)   // never in a doorway
  for (let x = NORTH.x0 + 8; x < NORTH.x1; x += 14) if (x < 154 || x > 166) { lamp(x, -24); lamp(x + 7, -12); if (clear(x, -44)) lamp(x, -44) }
  for (let z = 10; z < WEST.z1 - 6; z += 13) { lamp(-23, z + 5); lamp(-30, z) }

  const shapes = [new RoundedBoxGeometry(.98, .98, .98, 1, .12), new THREE.BoxGeometry(.97, .97, .97)], geo = shapes[high ? 0 : 1]   // High, Lite
  const m = new THREE.Matrix4(), plain = new THREE.BoxGeometry(.98, .98, .98)
  for (const [key, list] of bins) {
    const [col, lit, flat] = key.split('|').map(Number)
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: .7, ...(lit && { emissive: col, emissiveIntensity: .55 }) })
    const mesh = new THREE.InstancedMesh(flat ? plain : geo, mat, list.length)
    list.forEach((p, i) => mesh.setMatrixAt(i, m.makeTranslation(...p)))
    mesh.castShadow = !flat; mesh.receiveShadow = true; if (!flat) mesh.userData.block = shapes; mesh.computeBoundingSphere(); scene.add(mesh)
  }

  // signs face south, into the world
  const board = (cw, ch, draw, sw, x, y, z) => {
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch
    draw(cv.getContext('2d'))
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
    const s = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * ch / cw), new THREE.MeshBasicMaterial({ map: t })); s.position.set(x, y, z); scene.add(s); return s
  }
  const text = (g, str, size, x, y, max) => {
    g.font = `800 ${size}px Inter, sans-serif`; const w = g.measureText(str).width
    if (w > max) g.font = `800 ${size * max / w}px Inter, sans-serif`
    g.fillText(str, x, y)
  }
  const kit = signKit(scene)
  // an arch over the street before every tool: ad space, readable from either side
  for (const t of SHOPS.filter(t => t.z === -36 && t.sign[0] !== 'CAFE')) kit.arch(t.bg, t.fg, t.x - 1.5, -25, -11)
  // boards on the south side, facing back across the street
  boarded().forEach((t, n) => kit.north(...NAMES[n % NAMES.length], t.w - 2, t.x + t.w / 2, Math.min(t.h - 2, 8), t.z - .3))
  for (const t of SHOPS) if (t.sign) dressShop(kit, t)
  for (const t of TOWERS) {
    if (!t.sign || SHOPS.includes(t)) continue
    const [main, sub] = t.sign, big = main.length === 1, ch = big ? 512 : sub ? 250 : 200
    const sw = t.w - 1
    if (main === 'SOL') {                                    // the Solana logo instead of text
      const img = new Image(), m = board(512, 512, g => { g.fillStyle = t.bg; g.fillRect(0, 0, 512, 512) }, sw, t.x + t.w / 2, t.h - sw / 2 - 1, t.z + t.d + .06)
      img.onload = () => { const g = m.material.map.image.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(pixel(img, 36), 40, 40, 432, 432); m.material.map.needsUpdate = true }
      img.src = './solana-logo.svg'; continue
    }
    board(512, ch, g => {
      g.fillStyle = t.bg; g.fillRect(0, 0, 512, ch); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = t.fg
      text(g, main, big ? 360 : 130, 256, sub ? 100 : ch / 2 + 6, 464)
      if (sub) text(g, sub, 66, 256, 196, 440)
    }, sw, t.x + t.w / 2, t.h - sw * ch / 512 / 2 - 1, t.z + t.d + .06)
  }
  // the Card Hunt building carries a giant card on its roof
  for (const t of SHOPS.filter(t => t.card)) board(360, 500, g => {
    g.fillStyle = '#ffe98a'; g.fillRect(0, 0, 360, 500); g.fillStyle = '#2b2170'; g.fillRect(18, 18, 324, 464); g.fillStyle = '#5a4bd8'; g.fillRect(40, 92, 280, 290)
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe98a'
    text(g, 'POKÉMON CARD', 56, 180, 56, 300); text(g, '?', 250, 180, 246, 260); text(g, 'CLAIM 1', 62, 180, 432, 290)
  }, 9, t.x + t.w / 2, t.h + 9.2, t.z + t.d - 1)
}
