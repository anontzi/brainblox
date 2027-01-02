// Online City: the rooms behind the tool buildings' doors. Like the bunker, a room stands far off the map and you
// are moved there when you go in. Each has its own look, a terminal or two and a way back out.
import * as THREE from 'three'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'
import { coinImage } from './hidden-coins.js'

const Z0 = -900, X0 = -1200, STEP = 60, W = 24, D = 18, H = 9
const NAVY = '#14203c', INK = '#1E1650', GOLD = '#e9b949', CREAM = '#fff1b8', WHITE = '#f4f1ff'
const term = (x, z, label, opts, screen) => ({ x, z, label, screen, ...opts })
// door: where you stand in the city to go in. Room coordinates: x 0..24 west to east, z 0..18 north to south.
const ROOMS = [
  { name: 'Token Shop', door: [144, -24.8], wall: '#f2a541', floor: ['#fff1b8', '#ffd99a'], accent: '#ffd99a', line: 'SOL  ⇄  $BBLX',
    terms: [term(7, 4, 'Swap terminal', { tab: 'swap' }, 'SWAP'), term(17, 4, 'Liquidity desk', { tab: 'lp' }, 'LP SOON')], props: 'coins' },
  { name: 'DeFi Tools', door: [69, -24.8], wall: '#2fbfae', floor: ['#e8fffb', '#a8f5ea'], accent: '#a8f5ea', line: 'PICK A TOOL',
    terms: [term(12, 4, 'Tool directory', { tab: 'tools' }, 'TOOLS')], props: 'shelves' },
  { name: 'Bridge', door: [-11, -24.8], wall: '#3f8fd1', floor: ['#d7ecfb', '#a9d4f7'], accent: '#a9d4f7', line: 'SOLANA  ⇄  X LAYER',
    terms: [term(12, 8, 'Bridge console', { tab: 'bridge' }, 'BRIDGE')], props: 'portals' },
  { name: 'Perps', door: [265, -24.8], wall: '#34405e', floor: ['#2a3350', '#232b45'], accent: '#c6ff4f', line: 'LONG OR SHORT',
    terms: [term(12, 5, 'Trading desk', { tab: 'perps' }, 'PERPS')], props: 'charts' },
  { name: 'Vault', door: [437, -24.8], wall: '#5a4bd8', floor: ['#cfc8ff', '#b3a9f5'], accent: '#ffe98a', line: 'YOUR KEYS, YOUR VAULT',
    terms: [term(12, 6, 'Open your vault', { tab: 'vault' }, 'VAULT')], props: 'vault' },
  { name: '$BBLX Tower', door: [173, -50.8], wall: '#1d2340', floor: ['#3a3350', '#2f2944'], accent: '#ffc233', line: 'EVERY VAULT ORDER BURNS BBLX',
    terms: [term(12, 11, '$BBLX desk', { tab: 'swap' }, '$BBLX')], props: 'furnace' },
  { name: 'NFT Card Hunt', door: [347.5, -24.8], wall: '#e8615a', floor: ['#ffe4e1', '#ffc4be'], accent: '#ffe98a', line: 'FIND IT · CLAIM IT',
    terms: [term(12, 11, 'Hunt radar', { tab: 'hunt' }, 'HUNT')], props: 'radar' },
  { name: 'Billboards', door: [-41, 195.2], wall: '#d46ab0', floor: ['#ffe8f6', '#f6b4dd'], accent: '#ffe98a', line: '20 SPOTS IN THE CITY', listed: true,
    terms: [term(12, 9, 'Billboard desk', { tab: 'billboard' }, 'ADS')], props: 'gallery' },
  { name: 'AI Spark', door: [-41, 51.2], wall: '#3f8fd1', floor: ['#1b2a55', '#243463'], accent: '#a9d4f7', line: 'CHAT WITH Q404 SPARK', listed: true,
    terms: [term(12, 7, 'Talk to Q404 Spark', { run: 'chat' }, 'SPARK')], props: 'core' },
  { name: 'Launchpad', door: [176, -24.8], wall: '#e9a23a', floor: ['#fff1b8', '#ffd98a'], accent: '#c6ff4f', line: 'LAUNCH A COIN FROM YOUR VAULT',
    terms: [term(7, 6, 'Launch a coin', { tab: 'launch' }, 'LAUNCH'), term(17, 6, 'My coins', { tab: 'launch', view: 'coins' }, 'MY COINS')], props: 'charts' },
  { name: 'Teach Q404', door: [-41, 123.2], wall: '#5a4bd8', floor: ['#eee9ff', '#d9d2ff'], accent: '#ffe98a', line: 'TEACH IT ONE ANSWER', listed: true,
    terms: [term(12, 5, 'Teaching board', { run: 'teach' }, 'TEACH')], props: 'class' },
]
ROOMS.forEach((r, i) => r.x = X0 + i * STEP)
// Every launched coin has a room of its own. Only one can be stood in at a time, so they all share one spot,
// after the tool rooms.
const COIN_X = X0 + ROOMS.length * STEP
const short = n => !n ? '$0' : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${Math.round(n)}`
const coinRoomOf = c => ({ name: '$' + c.symbol, coin: c, x: COIN_X, door: [0, 0], wall: '#e9a23a', floor: ['#fff1b8', '#ffd98a'], accent: '#c6ff4f', line: '',
  terms: [term(4.5, 7, `Buy $${c.symbol}`, { tab: 'swap', mint: c.mint }, 'BUY'), term(12, 5, 'Add LP (coming soon)', { soon: true }, 'LP SOON'),
    term(19.5, 7, 'Open on Pump.fun', { href: `https://pump.fun/coin/${c.mint}` }, 'PUMP.FUN')], props: 'coins' })
/** The doors of the rooms that only Online City has, for the map. */
export const ROOM_DOORS = ROOMS.filter(r => r.listed).map(r => ({ name: r.name, x: r.door[0], z: r.door[1] }))
/** The strip of land the rooms stand on, kept free of city buildings. */
export const ROOMS_AREA = [X0 - 30, Z0 - 30, X0 + (ROOMS.length + 1) * STEP + 30, Z0 + D + 30]

/** Floor (1) or wall (99) for a world cell in the rooms' strip, else null. */
export function roomGround(x, z) {
  if (z < Z0 - 1 || z > Z0 + D) return null
  const r = x >= COIN_X - 1 && x <= COIN_X + W ? { x: COIN_X } : ROOMS.find(r => x >= r.x - 1 && x <= r.x + W); if (!r) return null
  return x < r.x || x >= r.x + W || z < Z0 || z >= Z0 + D ? 99 : 1
}

export function startRooms({ scene, cam, actions = {} }) {
  let at = null, back = null
  const built = new Map(), animated = []
  const cube = new RoundedBoxGeometry(.98, .98, .98, 1, .1), unit = new THREE.BoxGeometry(1, 1, 1), m4 = new THREE.Matrix4(), mats = new Map()
  const mat = (color, glow = .45) => { const k = color + glow; if (!mats.has(k)) mats.set(k, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: glow })); return mats.get(k) }

  function build(r) {
    const g = new THREE.Group(); g.position.set(r.x, 1, Z0)
    const bins = new Map(), put = (c, x, y, z) => { let l = bins.get(c); if (!l) bins.set(c, l = []); l.push([x + .5, y + .5, z + .5]) }
    const box = (c, w, h, d, x, y, z, glow) => { const o = new THREE.Mesh(unit, mat(c, glow)); o.position.set(x, y, z); o.scale.set(w, h, d); g.add(o); return o }
    const add = (geo, c, x, y, z, glow) => { const o = new THREE.Mesh(geo, mat(c, glow)); o.position.set(x, y, z); g.add(o); return o }
    const spin = (o, f) => { animated.push({ r, f: t => f(o, t) }); return o }
    const text = (str, w, h, x, y, z, fg = '#ffffff', bg = NAVY, turn = 0) => {
      const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const k = c.getContext('2d')
      k.fillStyle = bg; k.fillRect(0, 0, c.width, c.height); k.strokeStyle = GOLD; k.lineWidth = 16; k.strokeRect(8, 8, c.width - 16, c.height - 16)
      k.fillStyle = fg; k.textAlign = 'center'; k.textBaseline = 'middle'; let s = c.height * .55; k.font = `800 ${s}px Inter, sans-serif`
      const m = k.measureText(str).width; if (m > 940) k.font = `800 ${s * 940 / m}px Inter, sans-serif`
      k.fillText(str, 512, c.height / 2)
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); o.position.set(x, y, z); o.rotation.y = turn; g.add(o); return o
    }
    // the coin's big screen: picture on the left, ticker, name and market cap beside it
    function screen(c) {
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 460
      const k = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4
      const line = (str, size, y, color) => {
        k.fillStyle = color; k.font = `800 ${size}px Inter, sans-serif`
        const w = k.measureText(str).width; if (w > 540) k.font = `800 ${size * 540 / w}px Inter, sans-serif`
        k.fillText(str, 450, y)
      }
      const draw = img => {
        k.fillStyle = NAVY; k.fillRect(0, 0, 1024, 460); k.strokeStyle = GOLD; k.lineWidth = 16; k.strokeRect(8, 8, 1008, 444)
        k.fillStyle = '#0c1226'; k.fillRect(44, 50, 360, 360)
        if (img) { const m = Math.min(img.width, img.height) || 360; k.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 44, 50, 360, 360) }
        k.textAlign = 'left'; k.textBaseline = 'middle'
        line('$' + c.symbol, 120, 130, '#ffd66b'); line(c.name, 60, 245, WHITE); line('MC ' + short(c.mc), 76, 355, '#8ff0c8')
        tex.needsUpdate = true
      }
      draw()
      if (c.image) { const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => draw(img); img.src = coinImage(c) }
      const o = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.5), new THREE.MeshBasicMaterial({ map: tex })); o.position.set(W / 2, 6.2, .06); g.add(o)
    }
    // shell: floor, walls with a band of windows, ceiling lamps
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) put(r.floor[(x + z) % 2], x, -1, z)
    for (let y = 0; y < H; y++) {
      for (let x = -1; x <= W; x++) { put(y === 0 ? INK : y === H - 2 ? r.accent : r.wall, x, y, -1); if (x < 10 || x > 13 || y > 3) put(y === 0 ? INK : y === H - 2 ? r.accent : r.wall, x, y, D) }
      for (let z = 0; z < D; z++) for (const x of [-1, W]) put(y === 0 ? INK : y === H - 2 ? r.accent : y > 1 && y < 5 && z % 5 > 1 ? '#bfe6ff' : r.wall, x, y, z)
    }
    box(r.wall, W + 2, .2, D + 2, W / 2, H + .1, D / 2, .22)
    for (let x = 3; x < W; x += 6) for (let z = 3; z < D; z += 6) box(CREAM, 2, .3, 2, x, H - .2, z, 1)
    if (r.coin) screen(r.coin)
    else { text(r.name.toUpperCase(), 12, 2, W / 2, 7.5, .05); text(r.line, 10, 1, W / 2, 6.1, .05, INK, '#ffe98a') }
    // exit: an open doorway in the south wall with a lit mat
    box('#2fbfae', 4, .1, 1.6, 12, .05, D - .9, .8); box(CREAM, 4, 3.9, .2, 12, 2, D + .9, .9)
    text('EXIT', 3, .9, 12, 4.4, D - .05, INK, '#8ff0c8', Math.PI)
    // terminals: a desk, a screen and a ring on the floor where you stand
    for (const t of r.terms) {
      box(INK, 3.4, 1.1, 1, t.x, .55, t.z - 1.4); box(GOLD, 3.6, .15, 1.2, t.x, 1.17, t.z - 1.4)
      box(INK, .3, .8, .3, t.x, 1.6, t.z - 1.6); box(INK, 3.2, 1.9, .2, t.x, 2.9, t.z - 1.65)
      text(t.screen, 2.9, 1.6, t.x, 2.9, t.z - 1.54, '#8ff0c8', '#0c1226')
      const ring = add(new THREE.TorusGeometry(1.1, .09, 8, 40), r.accent, t.x, .08, t.z, 1); ring.rotation.x = Math.PI / 2
      spin(ring, (o, s) => o.scale.setScalar(1 + Math.sin(s * 3) * .08))
    }
    // what makes each room its own
    const stack = (c, x, z, n, w = 1) => { for (let y = 0; y < n; y++) box(c, w * .96, .96, w * .96, x, y + .5, z) }
    if (r.props === 'coins') {
      for (const [x, z, n] of [[2, 3, 4], [3.4, 4.2, 2], [21, 3, 5], [22, 4.6, 3], [2, 12, 2], [22, 12, 3]]) for (let y = 0; y < n; y++) add(new THREE.CylinderGeometry(.9, .9, .42, 20), y % 2 ? GOLD : '#ffc233', x, .25 + y * .45, z)
    } else if (r.props === 'shelves') {
      for (const x of [1.5, 22.5]) for (let z = 3; z < 15; z += 2) { box(INK, 1.2, 4, 1.6, x, 2, z); for (let y = 1; y < 4; y++) box(['#f2a541', '#d46ab0', '#3f8fd1'][(y + z) % 3], 1.3, .6, 1.2, x, y, z, .7) }
      for (let i = 0; i < 5; i++) { const o = box(['#f2a541', '#5a4bd8', '#3f8fd1', '#d46ab0', '#e8615a'][i], .9, .9, .9, 6 + i * 3, 2.4, 11, .8); spin(o, (o, s) => { o.rotation.y = s + i; o.position.y = 2.4 + Math.sin(s * 2 + i) * .35 }) }
    } else if (r.props === 'portals') {
      for (const [x, c, label] of [[4.5, '#9945ff', 'SOLANA'], [19.5, '#c6ff4f', 'X LAYER']]) {
        const o = add(new THREE.TorusGeometry(2.4, .35, 12, 48), c, x, 2.8, 5, .9); spin(o, (o, s) => o.rotation.z = s * .8)
        const d = add(new THREE.CircleGeometry(2.1, 32), c, x, 2.8, 4.9, .6); spin(d, (o, s) => o.scale.setScalar(.9 + Math.sin(s * 4) * .08))
        text(label, 3.6, .7, x, 6, 5, INK, WHITE)
      }
      for (let i = 0; i < 9; i++) { const o = box(GOLD, .5, .5, .5, 6, 2.8, 5, .8); spin(o, (o, s) => { const p = (s * .22 + i / 9) % 1; o.position.set(4.5 + p * 15, 2.4 + Math.sin(p * Math.PI) * .9, 5); o.rotation.y = s * 3 }) }
    } else if (r.props === 'charts') {
      for (const x0 of [1, 15.5]) for (let i = 0; i < 8; i++) {
        const up = (i * 5 + x0) % 3 > 0, o = box(up ? '#3ddc84' : '#ff5d6c', .55, 1.5, .2, x0 + i * 1, 2.5 + Math.sin(i * 1.3 + x0) * .8, .2, .9)
        spin(o, (o, s) => o.scale.y = 1 + Math.abs(Math.sin(s * .9 + i * 1.7 + x0)) * 1.6)
      }
      for (const [x, c, label] of [[5, '#3ddc84', 'LONG'], [19, '#ff5d6c', 'SHORT']]) { box(c, 3.4, .3, 3.4, x, .15, 11, .7); text(label, 3, .9, x, 2.2, 11, INK, c) }
    } else if (r.props === 'vault') {
      const door = new THREE.Group(); door.position.set(12, 3, .5); g.add(door)
      const part = (geo, c, z, glow) => { const o = new THREE.Mesh(geo, mat(c, glow)); o.position.z = z; door.add(o); return o }
      part(new THREE.CylinderGeometry(3, 3, .5, 40), '#8a8fa3', 0).rotation.x = Math.PI / 2
      part(new THREE.TorusGeometry(3, .28, 10, 48), GOLD, .3)
      const wheel = new THREE.Group(); wheel.position.z = .55; door.add(wheel)
      wheel.add(new THREE.Mesh(new THREE.TorusGeometry(1.2, .18, 8, 32), mat(GOLD)))
      for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(unit, mat(GOLD)); b.scale.set(2.5, .2, .2); b.rotation.z = i * Math.PI / 3; wheel.add(b) }
      spin(wheel, (o, s) => o.rotation.z = Math.sin(s * .6) * 2)
      for (const x of [3, 21]) { box('#8a8fa3', 1.8, 1.2, 1.8, x, .6, 5); const k = add(new THREE.OctahedronGeometry(.8), '#ffe98a', x, 2.4, 5, .8); spin(k, (o, s) => { o.rotation.y = s; o.position.y = 2.4 + Math.sin(s * 2 + x) * .2 }); text('KEY ' + (x < 12 ? '1' : '2'), 1.8, .5, x, .7, 5.95, INK, WHITE) }
    } else if (r.props === 'furnace') {
      box('#55596a', 6, 3, 4, 12, 1.5, 4); box(INK, 4, 2, .2, 12, 1.4, 6.05); box('#8a8fa3', 1.6, 1.4, 1.6, 12, 3.7, 3)
      for (let i = 0; i < 14; i++) { const o = box(['#ff7a1a', '#ffc233', '#e8615a'][i % 3], .45, .6, .2, 10.4 + (i % 7) * .53, 1, 6.2, 1); spin(o, (o, s) => { const p = (s * (.8 + (i % 4) * .2) + i * .37) % 1; o.position.y = .5 + p * 1.6; o.scale.setScalar(.8 * (1 - p) + .1) }) }
      for (const x of [4, 20]) stack('#b9831d', x, 7, 3, 2)
    } else if (r.props === 'radar') {
      add(new THREE.CylinderGeometry(3.4, 3.4, .3, 40), '#123b2a', 12, .16, 7, .8)
      for (const rad of [1.2, 2.2, 3.2]) add(new THREE.TorusGeometry(rad, .04, 6, 48), '#3ddc84', 12, .34, 7, 1).rotation.x = Math.PI / 2
      const arm = new THREE.Group(); arm.position.set(12, .4, 7); g.add(arm); const beam = new THREE.Mesh(unit, mat('#8ff0c8', 1)); beam.scale.set(3.2, .08, .18); beam.position.x = 1.6; arm.add(beam); spin(arm, (o, s) => o.rotation.y = -s * 1.5)
      for (const [i, x] of [3, 6, 18, 21].entries()) { const o = box(GOLD, 1.3, 1.9, .15, x, 2.6, 3); spin(o, (o, s) => { o.rotation.y = s * .8 + i; o.position.y = 2.6 + Math.sin(s * 1.6 + i) * .3 }); text('?', .9, 1.2, x, 2.6, 3.1, '#ffe98a', INK) }
    } else if (r.props === 'gallery') {
      for (let i = 0; i < 20; i++) {
        const west = i < 10, z = 2.6 + (i % 5) * 3.1, y = (i % 10) < 5 ? 2 : 4.4
        text('#' + (i + 1), 2.5, 1.7, west ? .08 : W - .08, y, z, '#ffe98a', NAVY, west ? Math.PI / 2 : -Math.PI / 2)
      }
    } else if (r.props === 'core') {
      const core = add(new THREE.IcosahedronGeometry(1.8, 0), '#8ff0ff', 12, 3.4, 3.2, .8); spin(core, (o, s) => { o.rotation.set(s * .5, s * .8, 0); o.scale.setScalar(1 + Math.sin(s * 2.4) * .07) })
      for (const rad of [2.7, 3.4]) { const o = add(new THREE.TorusGeometry(rad, .08, 8, 60), '#a9d4f7', 12, 3.4, 3.2, 1); spin(o, (o, s) => o.rotation.set(s * .4 * rad, s * .3, 0)) }
      for (const x of [2.5, 5, 19, 21.5]) { box(INK, 1.6, 4.5, 1.6, x, 2.25, 3); for (let y = .6; y < 4.4; y += .7) { const o = box('#3ddc84', 1.2, .12, .1, x, y, 3.85, 1); spin(o, (o, s) => o.visible = Math.sin(s * 5 + y * 7 + x) > -.4) } }
    } else if (r.props === 'class') {
      for (const x of [5, 9, 15, 19]) for (const z of [9, 13]) { box('#8b6b45', 2, .18, 1.2, x, 1, z); box(INK, .18, 1, .18, x, .5, z); box('#d46ab0', .9, .8, .9, x, .4, z + 1.1) }
      box('#123b2a', 10, 3, .2, 12, 2.4, .2); text('Q: WHAT IS A BLOCK?   A: ONE BYTE', 9, .8, 12, 2.4, .32, WHITE, '#123b2a')
    }
    for (const [color, list] of bins) {
      const m = new THREE.InstancedMesh(cube, mat(color, color === '#bfe6ff' ? .8 : .32), list.length)
      list.forEach((p, i) => m.setMatrixAt(i, m4.makeTranslation(...p))); g.add(m)
    }
    scene.add(g); built.set(r, g)
  }

  const coinRooms = new Map()
  const outside = r => ({ room: r, x: r.door[0], z: r.door[1], name: r.name })
  return {
    get inside() { return !!at },
    get name() { return at?.name },
    /** Doors in the city that the panel list does not have yet. */
    doors: ROOMS.filter(r => r.listed).map(outside),
    roomFor: name => ROOMS.find(r => r.name === name),
    /** The room of a launched coin, made new when its market cap has moved. */
    coinRoom(c) {
      const key = c.mint + short(c.mc)
      if (!coinRooms.has(key)) coinRooms.set(key, coinRoomOf(c))
      return coinRooms.get(key)
    },
    /** What you can use inside the room you are in. */
    spots: () => !at ? [] : [
      ...at.terms.map(t => ({ ...t, x: at.x + t.x, z: Z0 + t.z, name: at.name, label: t.label })),
      { exit: true, x: at.x + 12, z: Z0 + D - 1, name: 'Exit', label: 'Go back outside' },
    ],
    enter(r) {
      back = { x: cam.position.x, y: cam.position.y, z: cam.position.z }
      at = r; if (!built.has(r)) build(r); built.get(r).visible = true
      cam.position.set(r.x + 12, 2.7, Z0 + D - 3.5); cam.rotation.set(-.1, 0, 0)
    },
    leave() {
      if (!at) return
      built.get(at).visible = false; at = null
      cam.position.set(back.x, back.y, back.z + 2); cam.rotation.set(0, Math.PI, 0)
    },
    run: what => actions[what]?.(),
    /** Keeps the camera behind you inside the walls. */
    clamp(p) {
      if (!at) return p
      p.x = Math.max(at.x + .6, Math.min(at.x + W - .6, p.x)); p.z = Math.max(Z0 + .6, Math.min(Z0 + D - .3, p.z)); p.y = Math.min(p.y, H - .5)
      return p
    },
    update(t) { if (at) for (const a of animated) if (a.r === at) a.f(t) },
  }
}
