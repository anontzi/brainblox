// Block City signs: chasing bulbs, running text, raised block letters and swaying banners.
import * as THREE from 'three'

// 5x7 pixel letters, one byte per column, lowest bit on top
const FONT = { A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141221C', E: '7F49494941', F: '7F09090901', G: '3E4149497A', H: '7F0808087F', I: '00417F4100', J: '2040413F01', K: '7F08142241', L: '7F40404040', M: '7F020C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946', S: '4649494931', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', Y: '0708700807', Z: '6151494543', 0: '3E5149453E', 4: '1814127F10' }
const isDark = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + ((n >> 8) & 255) * .6 + (n & 255) * .1 < 90 }
const time = () => performance.now() / 1000
const live = (mesh, fn) => { mesh.onBeforeRender = () => fn(time()) }

export function signKit(scene) {
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); scene.add(mesh); return mesh }
  const box = (w, h, d, color, x, y, z) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: .6 })), x, y, z)
  const tex = (cw, ch, draw) => {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch
    draw(c.getContext('2d'))
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
  }
  const face = (map, w, h, x, y, z) => add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map })), x, y, z)
  const words = (g, str, size, x, y, max) => {
    g.font = `800 ${size}px Inter, sans-serif`; const w = g.measureText(str).width
    if (w > max) g.font = `800 ${size * max / w}px Inter, sans-serif`
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, x, y)
  }
  const card = (main, sub, bg, fg) => tex(512, 256, g => {
    g.fillStyle = bg; g.fillRect(0, 0, 512, 256); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(14, 14, 484, 228); g.fillStyle = fg
    words(g, main, 130, 256, sub ? 100 : 134, 450); if (sub) words(g, sub, 62, 256, 195, 430)
  })
  // a framed board with some depth
  const panel = (main, sub, bg, fg, w, x, y, z) => { box(w + .6, w / 2 + .6, .4, fg, x, y, z); face(card(main, sub, bg, fg), w, w / 2, x, y, z + .21) }

  // the same board, facing north
  const north = (main, sub, bg, fg, w, x, y, z) => { box(w + .6, w / 2 + .6, .4, fg, x, y, z); face(card(main, sub, bg, fg), w, w / 2, x, y, z - .21).rotation.y = Math.PI }

  // two posts and a board across the street, printed on both faces
  function arch(bg, fg, x, z0, z1) {
    const span = z1 - z0, mid = (z0 + z1) / 2, map = tex(1024, 192, g => {
      g.fillStyle = bg; g.fillRect(0, 0, 1024, 192)
      g.strokeStyle = fg; g.lineWidth = 8; g.setLineDash([28, 18]); g.strokeRect(14, 14, 996, 164)     // an empty slot
      g.fillStyle = fg; words(g, 'YOUR AD HERE', 104, 512, 80, 920); words(g, globalThis.__SOON ? 'COMING SOON' : 'DM @brainbloxsol on X', 42, 512, 150, 920)
    })
    for (const z of [z0, z1]) box(.6, 11, .6, '#3c4260', x, 6.5, z)
    box(.4, 2.9, span, '#14203c', x, 10.6, mid)
    for (const side of [-1, 1]) face(map, span - .2, 2.6, x + side * .22, 10.6, mid).rotation.y = side * Math.PI / 2
  }

  // letters made of small blocks that stand out of a dark backing, on both faces so the name reads from behind too
  function raised(str, maxW, x, y, z, color, back = '#14203c') {
    const cells = []; let col = 0
    for (const ch of str) {
      const g = FONT[ch]
      if (g) for (let i = 0; i < 5; i++) { const bits = parseInt(g.substr(i * 2, 2), 16); for (let r = 0; r < 7; r++) if (bits >> r & 1) cells.push([col + i, r]) }
      col += g ? 6 : 4
    }
    const u = Math.min(maxW / (col + 1), .5), w = (col - 1) * u
    box(w + 3 * u, 10 * u, .3, back, x, y, z)
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(u * .94, u * .94, u * 1.6), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .45 }), cells.length * 2)
    const m = new THREE.Matrix4()
    cells.forEach(([i, r], n) => {
      for (const side of [1, -1]) mesh.setMatrixAt(n * 2 + (side < 0), m.makeTranslation(x + side * ((i + .5) * u - w / 2), y + (3 - r) * u, z + side * (.15 + u * .8)))
    })
    mesh.computeBoundingSphere(); scene.add(mesh)
    return 10 * u
  }

  // chasing bulbs around a board
  function bulbs(w, h, x, y, z) {
    const mats = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: '#fff3a0' })), geo = new THREE.BoxGeometry(.42, .42, .42)
    const pts = [], nx = Math.round(w / .9), ny = Math.round(h / .9)
    for (let i = 0; i <= nx; i++) pts.push([-w / 2 + i * w / nx, h / 2])
    for (let j = 1; j <= ny; j++) pts.push([w / 2, h / 2 - j * h / ny])
    for (let i = 1; i <= nx; i++) pts.push([w / 2 - i * w / nx, -h / 2])
    for (let j = 1; j < ny; j++) pts.push([-w / 2, -h / 2 + j * h / ny])
    pts.forEach(([dx, dy], n) => {
      const bulb = add(new THREE.Mesh(geo, mats[n % 3]), x + dx, y + dy, z)
      live(bulb, t => mats[n % 3].color.set((Math.floor(t * 6) + n) % 3 === 0 ? '#ffffff' : '#c98a1c'))
    })
  }

  // a strip of text that runs from right to left
  function ticker(str, w, x, y, z, color) {
    const t = tex(2048, 96, g => { g.fillStyle = '#07070f'; g.fillRect(0, 0, 2048, 96); g.fillStyle = color; words(g, str + '   •   ', 62, 1024, 50, 2040) })
    t.wrapS = THREE.RepeatWrapping; t.repeat.x = w * 96 / (1.3 * 2048)
    box(w + .5, 1.8, .35, '#07070f', x, y, z)
    live(face(t, w, 1.3, x, y, z + .19), s => { t.offset.x = (s * .09) % 1 })
  }

  // a cloth banner hanging from a bar, moving a little in the wind
  function banner(str, bg, fg, x, top, z, phase) {
    const t = tex(128, 512, g => {
      g.fillStyle = bg; g.fillRect(0, 0, 128, 512); g.fillStyle = fg; g.fillRect(0, 0, 128, 16)
      g.translate(64, 250); g.rotate(Math.PI / 2); words(g, str, 64, 0, 4, 420)
    })
    box(2.2, .3, .3, '#3c4260', x, top, z)
    const geo = new THREE.PlaneGeometry(1.8, 6.4); geo.translate(0, -3.2, 0)
    const cloth = add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })), x, top - .1, z)
    live(cloth, s => { cloth.rotation.x = -.06 + Math.sin(s * 1.6 + phase) * .07 })
  }

  return { arch, north, panel, raised, bulbs, ticker, banner }
}

const NEWS = {
  BRIDGE: 'USDC BETWEEN SOLANA AND X LAYER   •   EARLY TEAM TEST',
  PERPS: 'PERPS VIA JUPITER   •   EARLY TEAM TEST, NOT AUDITED',
  'AI SPARK': 'CHAT WITH Q404 SPARK ON YOUR OWN COMPUTER',
}
const STYLE = { BRIDGE: 'ticker', PERPS: 'ticker', 'AI SPARK': 'ticker', 'DEFI TOOLS': 'raised', VAULT: 'raised', LEADERBOARD: 'raised', 'TOKEN SHOP': 'bulbs', 'NFT CARD HUNT': 'bulbs', GAMES: 'bulbs', BILLBOARDS: 'bulbs', LAUNCHPAD: 'banner', CAFE: 'banner', 'TEACH Q404': 'banner' }

// one tool or shop building: the sign over its door and, unless it has its own roof piece, a name on the roof
export function dressShop(kit, t) {
  const [main, sub] = t.sign, style = STYLE[main], w = t.w - 3, x = t.x + t.w / 2, front = t.z + t.d
  const y = 5.4 + w / 4, z = front + .3
  if (style === 'ticker') {
    kit.panel(main, sub, t.bg, t.fg, w, x, y + 1.6, z)
    kit.ticker(NEWS[main], t.w, x, 5.9, front + 1.15, '#c6ff4f')
  } else if (style === 'raised') {
    kit.raised(main, t.w + 1, x, y + 1, z, isDark(t.fg) ? t.bg : t.fg)
    kit.panel(sub, null, t.bg, t.fg, w * .6, x, y - 1.9, z)
  } else {
    kit.panel(main, sub, t.bg, t.fg, style === 'banner' ? w - 2 : w, x, y, z)
    if (style === 'bulbs') kit.bulbs(w + 1.3, w / 2 + 1.3, x, y, z + .3)
    else for (const [i, side] of [-1, 1].entries()) kit.banner(sub, t.bg, t.fg, x + side * (t.w / 2 - .7), t.h + .2, front + 1.3, i * 2)
  }
  if (t.card || main === 'CAFE') return
  const top = t.h + 7
  for (const side of [-1, 1]) kit.panel('', null, '#3c4260', '#3c4260', .1, x + side * 4, t.h + 3, t.z + t.d - 2)
  const hgt = kit.raised(main, 22, x, top, t.z + t.d - 2, isDark(t.fg) ? t.bg : t.fg)
  if (style === 'bulbs') kit.bulbs(Math.min(23, main.length * 6 * .5 + 2.5), hgt + .8, x, top, t.z + t.d - 1.5)
}
