// Token District: every coin launched from BloxVault gets its own tower on its own lot, north of downtown.
// A tower changes shape each time its market cap doubles from $5k (5k, 10k, 20k, 40k ...). It follows the market cap down
// too, and shows damage when the coin is far under its peak. $BBLX has its headquarters at the entrance.
import { pixel } from './pixel-logos.js'
import * as THREE from 'three'

const COINS = 'https://vault-relay.brainblox.world/launch/coins'
const LOT = { w: 16, d: 14, gap: 28 }, LEFT = 8, RIGHT = 460, FIRST_Z = 48, START_Z = -132, MAX_ROWS = 60
import { BUNKER } from './bunker.js'
export const tierFor = mc => !(mc >= 5000) ? 0 : Math.min(14, Math.floor(Math.log2(mc / 5000)) + 1)
/** 0 fine, 1 cracked (30% under the peak), 2 damaged (60%), 3 ruin (85%). */
export const damageFor = (mc, peak) => { const down = peak > 0 ? 1 - (mc || 0) / peak : 0; return down >= .85 ? 3 : down >= .6 ? 2 : down >= .3 ? 1 : 0 }
const money = n => !n ? 'NEW' : n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${n}`

// Coins are spread all over the city on a spiral out from the start, so finding them is a walk in every direction.
// Each lot sits inside one 24-block city block (filler.js), never on a road, and a coin keeps its lot for good.
const taboo = [[-64, -136, 466, 2], [-64, -2, 2, 284], [140, -180, 180, -130], [BUNKER.x - 12, BUNKER.z - 18, BUNKER.x + BUNKER.w + 12, BUNKER.z + BUNKER.d + 8], [120, 0, 200, 60], ROOMS_AREA]
export const LOTS = []
for (let n = 1; n < 900 && LOTS.length < 500; n++) {
  const r = 40 + 48 * Math.sqrt(n), a = n * 2.39996
  const x = Math.floor((165 + r * Math.cos(a)) / 24) * 24 + 7, z = Math.floor((70 + r * Math.sin(a)) / 24) * 24 + 8
  if (taboo.some(t => x < t[2] && x + LOT.w > t[0] && z < t[3] && z + LOT.d > t[1]) || LOTS.some(l => Math.hypot(l.x - x, l.z - z) < 70)) continue
  LOTS.push({ x, z, w: LOT.w, d: LOT.d, gap: LOT.gap })
}
const lots = []   // in launch order
const lotAt = i => LOTS[Math.min(i, LOTS.length - 1)]
const BBLX_Z = START_Z - LOT.d - 2

/** The lots that already carry a coin's tower. */
export const takenLots = () => lots.map((c, i) => ({ ...lotAt(i), w: LOT.w, d: LOT.d, mint: c.mint, symbol: c.symbol }))

import { addGlow } from './nightlight.js'
import { coinImage } from './hidden-coins.js'
import { ROOMS_AREA } from './rooms.js'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'

export function tokenGround(x, z) {
  if (x >= 149 && x < 171 && z >= BBLX_Z && z < BBLX_Z + LOT.d) return 99
  return takenLots().some(l => x >= l.x && x < l.x + l.w && z >= l.z && z < l.z + l.d) ? 99 : null
}

export function addTokenTowers(scene, high, { url = COINS, every = 60_000 } = {}) {
  const box = new THREE.BoxGeometry(1, 1, 1), mats = new Map()
  const mat = (color, glow = 0, metal = 0, rough = .6) => {
    const key = [color, glow, metal, rough].join()
    if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, ...(glow && { emissive: color, emissiveIntensity: glow }) }))
    const m = mats.get(key)
    if (color === 0xffe39a && !m.userData.glow) addGlow(m, glow, 1.25)   // windows
    return m
  }
  const GOLD = () => mat(0xe9b949, .12, .55, .3), GLASS = () => mat(0x1b2a55, .05, .5, .15), WINDOW = () => mat(0xffe39a, .6), STONE = () => mat(0xf4f1ff)
  const unitBlock = high ? new RoundedBoxGeometry(.98, .98, .98, 1, .12) : new THREE.BoxGeometry(.97, .97, .97), at = new THREE.Matrix4()
  // anything at least a block in every direction is built from blocks; thin parts (windows, cracks) stay flat
  const slab = (group, m, x, y, z, w, h, d) => {
    let o
    const nx = Math.max(1, Math.round(w)), ny = Math.max(1, Math.round(h)), nz = Math.max(1, Math.round(d))
    if (Math.min(w, h, d) >= 1 && nx * ny * nz > 1) {
      const list = []
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++)
        if (!i || i === nx - 1 || !j || j === ny - 1 || !k || k === nz - 1) list.push([(i + .5) / nx - .5, (j + .5) / ny - .5, (k + .5) / nz - .5])
      o = new THREE.InstancedMesh(unitBlock, m, list.length)
      const s = new THREE.Matrix4().makeScale(1 / nx, 1 / ny, 1 / nz)
      list.forEach((p, n) => o.setMatrixAt(n, at.copy(s).setPosition(...p)))
    } else o = new THREE.Mesh(box, m)
    o.position.set(x, y, z); o.scale.set(w, h, d); o.castShadow = o.receiveShadow = high; group.add(o); return o
  }

  function sign(coin) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 640
    const g = cv.getContext('2d'), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
    const line = (str, size, y, color) => {
      g.fillStyle = color; g.font = `800 ${size}px Inter, sans-serif`
      const w = g.measureText(str).width
      if (w > 470) g.font = `800 ${size * 470 / w}px Inter, sans-serif`
      g.fillText(str, 256, y)
    }
    const draw = logo => {
      g.fillStyle = '#10152e'; g.fillRect(0, 0, 512, 640); g.strokeStyle = '#e9b949'; g.lineWidth = 14; g.strokeRect(7, 7, 498, 626)
      g.textAlign = 'center'; g.textBaseline = 'middle'
      if (logo) { g.imageSmoothingEnabled = false; g.drawImage(pixel(logo, 28), 96, 40, 320, 320); g.imageSmoothingEnabled = true }
      line('$' + coin.symbol, 96, 428, '#ffd66b'); line(coin.name, 48, 506, '#ffffff'); line('MC ' + money(coin.mc), 60, 580, '#8ff0c8')
      t.needsUpdate = true
    }
    draw()
    if (coin.image) { const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => draw(img); img.src = coinImage(coin) }
    return t
  }

  const rnd = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v) }   // the same cracks every time
  const put = (g, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = high; g.add(o); return o }

  /** One coin's tower. Every tier adds something: floors, a podium, gold, setbacks, a crown, wings, a halo, a gem. */
  function tower(coin, i) {
    const lot = lotAt(i), g = new THREE.Group(), cx = lot.x + LOT.w / 2, cz = lot.z + LOT.d / 2
    const tier = tierFor(coin.mc), hurt = damageFor(coin.mc, coin.peak), floors = tier ? 3 + tier * 3 : 2
    const glass = [0xb5835a, 0x4aa6a0, 0x3f8fd1, 0x5a4bd8, 0x2b3a78, 0x1b2a55][Math.min(5, Math.floor(tier / 2))]
    const wall = () => mat(hurt >= 2 ? 0x55556a : glass, .05, .5, .15), trim = () => hurt >= 2 ? mat(0x8a7a55) : tier >= 2 ? GOLD() : STONE()
    // base: a shop at first, a wide podium from $10k
    const pw = tier >= 2 ? LOT.w : 11, pd = tier >= 2 ? LOT.d : 10
    slab(g, STONE(), cx, 3, cz, pw, 4, pd); slab(g, trim(), cx, 5.25, cz, pw + .6, .5, pd + .6)
    slab(g, hurt >= 2 ? mat(0x222236) : WINDOW(), cx, 2.5, cz + pd / 2 + .05, 4, 3, .2); slab(g, trim(), cx, 4.3, cz + pd / 2 + .8, 6, .4, 1.8)
    if (tier >= 4) for (const dx of [-6, -4, 4, 6]) slab(g, GOLD(), cx + dx, 3, cz + pd / 2 + .15, .5, 4, .4)
    let y = 5.5, w = tier >= 3 ? 11 : 9, d = tier >= 3 ? 10 : 8
    const steps = tier >= 6 ? [.5, .78] : tier >= 3 ? [.7] : []
    const shown = hurt === 3 ? Math.ceil(floors * .55) : floors
    for (let f = 0; f < shown; f++) {
      if (steps.some(p => f === Math.round(floors * p))) {
        slab(g, trim(), cx, y + .2, cz, w + .8, .4, d + .8); y += .4
        if (tier >= 7) for (const sx of [-1, 1]) slab(g, mat(0x74c955), cx + sx * (w / 2 - .6), y + .6, cz + d / 2 - .6, 1.1, 1.1, 1.1)   // roof garden
        w -= 2; d -= 2
      }
      slab(g, wall(), cx, y + .8, cz, w, 1.6, d); slab(g, hurt >= 2 ? mat(0x8b8b99) : STONE(), cx, y + 1.8, cz, w + .3, .4, d + .3)
      for (let k = -w / 2 + 1.5, n = 0; k < w / 2 - 1; k += 2.2, n++) {
        const dead = rnd(i * 97 + f * 13 + n) < hurt * .3
        if (dead) slab(g, mat(0x10101c), cx + k, y + .8, cz + d / 2 + .03, 1.2, 1.2, .1)
        else if ((f * 7 + n * 3 + i) % 3) slab(g, WINDOW(), cx + k, y + .8, cz + d / 2 + .02, 1, 1, .1)
      }
      y += 2
    }
    const top = y
    if (hurt === 3) {                       // ruin: a broken top, bent steel and fire
      for (let n = 0; n < 14; n++) {
        const h = 1 + rnd(i + n) * 3.5
        slab(g, mat(0x55556a), cx + (rnd(n + 1) - .5) * (w - 1), y + h / 2, cz + (rnd(n + 2) - .5) * (d - 1), 1.2, h, 1.2)
      }
      for (let n = 0; n < 5; n++) slab(g, mat(n % 2 ? 0xff7a1a : 0xffc233, 1), cx + (rnd(n + 31) - .5) * w, y + 1 + rnd(n + 7), cz + (rnd(n + 53) - .2) * d / 2, 1, 1.6, 1)
    } else if (tier === 0) {
      slab(g, mat(0xe8615a), cx, y + .6, cz, w + 1, 1.2, d + 1); slab(g, mat(0xe8615a), cx, y + 1.7, cz, w - 3, 1, d - 3)   // small red roof
    } else {
      slab(g, trim(), cx, y + .5, cz, w + .8, 1, d + .8); y += 1
      if (tier >= 5) { slab(g, wall(), cx, y + 1, cz, w - 3, 2, d - 3); slab(g, trim(), cx, y + 2.4, cz, w - 4, .8, d - 4); y += 2.8 }
      if (tier >= 5 || tier === 3) { slab(g, trim(), cx, y + 3, cz, .5, 6, .5); slab(g, mat(0xff6a6a, 1), cx, y + 6.4, cz, .8, .8, .8) }
      if (tier >= 9) put(g, new THREE.TorusGeometry(4.5, .35, 10, 40), GOLD(), cx, y + 3, cz).rotation.x = Math.PI / 2   // halo
      if (tier >= 11) put(g, new THREE.OctahedronGeometry(2.4), mat(0x8ff0ff, .8, .3, .1), cx, y + 10, cz)               // gem
    }
    if (tier >= 4) for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) slab(g, trim(), cx + sx * 5.6, 5.5 + shown * .7, cz + sz * 5.1, .5, shown * 1.4, .5)
    if (tier >= 8) for (const sx of [-1, 1]) { slab(g, wall(), cx + sx * 6.8, 5.5 + shown * .45, cz, 2.2, shown * .9, 6); slab(g, trim(), cx + sx * 6.8, 5.8 + shown * .9, cz, 2.6, .6, 6.4) }
    if (hurt) for (let n = 0; n < hurt * 5; n++) {                  // cracks down the front, then rubble and smoke
      let x = cx + (rnd(i + n * 5) - .5) * (w - 2), h = 7 + rnd(i + n * 11) * Math.max(2, top - 9)
      for (let k = 0; k < 4; k++) { const o = slab(g, mat(0x0b0b14), x, h - k * .9, cz + d / 2 + .12, .22, 1.2, .08); o.rotation.z = (k % 2 ? 1 : -1) * .6; x += (k % 2 ? -1 : 1) * .35 }
    }
    if (hurt >= 2) {
      for (let n = 0; n < hurt * 9; n++) { const s = .5 + rnd(n + i) * 1.2; slab(g, mat(0x6b6b7c), cx + (rnd(n * 3) - .5) * 15, 1 + s / 2, cz + d / 2 + 2 + rnd(n * 7) * 3.5, s, s, s).rotation.y = rnd(n) * 3 }
      const smoke = new THREE.MeshStandardMaterial({ color: 0x44444f, transparent: true, opacity: .55, depthWrite: false })
      for (let n = 0; n < hurt * 3; n++) put(g, new THREE.SphereGeometry(1.2 + n * .35, 10, 8), smoke, cx + 2 + n * .9, top + 2 + n * 2.2, cz)
    }
    const board = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 9), new THREE.MeshBasicMaterial({ map: sign(coin) }))
    board.position.set(cx, 10.5, cz + pd / 2 + .25); g.add(board)
    const back = board.clone(); back.position.z = cz - pd / 2 - .25; back.rotation.y = Math.PI; g.add(back)   // the name reads from behind too
    return g
  }

  /** $BBLX's headquarters: the biggest building of the district, three stepped blocks of violet glass and gold. */
  let home, cube
  function bblx(data = {}) {
    const look = `${data.mc || ''}|${data.burned || ''}`
    if (home?.look === look) return
    if (home) scene.remove(home.group)
    const g = new THREE.Group(), cx = 160, cz = BBLX_Z + LOT.d / 2, violet = () => mat(0x4a38b8, .15, .5, .15)
    // podium with a grand entrance and columns
    slab(g, STONE(), cx, 4.5, cz, 22, 7, 14); slab(g, GOLD(), cx, 8.3, cz, 22.8, .6, 14.8)
    slab(g, WINDOW(), cx, 3.5, cz + 7.05, 7, 5, .2); slab(g, GOLD(), cx, 6.4, cz + 8, 10, .6, 2.4)
    for (const dx of [-9.5, -7, -4.5, 4.5, 7, 9.5]) slab(g, GOLD(), cx + dx, 4.5, cz + 7.2, .8, 7, .8)
    let y = 8.6
    for (const [w, d, floors] of [[17, 11.5, 16], [13, 9.5, 11], [9, 7.5, 8]]) {
      const base = y
      for (let f = 0; f < floors; f++, y += 2) {
        slab(g, violet(), cx, y + .8, cz, w, 1.6, d); slab(g, GOLD(), cx, y + 1.8, cz, w + .3, .4, d + .3)
        for (let k = -w / 2 + 1.5, n = 0; k < w / 2 - 1; k += 2, n++) if ((f * 5 + n * 3) % 4) slab(g, WINDOW(), cx + k, y + .8, cz + d / 2 + .02, 1.1, 1, .1)
      }
      for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) slab(g, GOLD(), cx + sx * w / 2, (base + y) / 2, cz + sz * d / 2, .8, y - base + 1.6, .8)
      slab(g, GOLD(), cx, y + .5, cz, w + 1.2, 1, d + 1.2); y += 1
    }
    slab(g, violet(), cx, y + 1.5, cz, 6, 3, 5); slab(g, GOLD(), cx, y + 3.4, cz, 7, .8, 6)
    // the Brainblox block turns above the spire
    const mark = document.createElement('canvas'); mark.width = 440; mark.height = 472
    const markT = new THREE.CanvasTexture(mark); markT.colorSpace = THREE.SRGBColorSpace
    cube = new THREE.Sprite(new THREE.SpriteMaterial({ map: markT, transparent: true })); cube.scale.set(9, 9.65, 1); cube.position.set(cx, y + 10, cz); g.add(cube)
    cube.onBeforeRender = () => { cube.position.y = y + 10 + Math.sin(performance.now() / 900) * .6 }
    // the name on the front
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 768
    const c = cv.getContext('2d'); c.fillStyle = '#10152e'; c.fillRect(0, 0, 768, 768); c.strokeStyle = '#e9b949'; c.lineWidth = 18; c.strokeRect(9, 9, 750, 750)
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd66b'; c.font = '800 210px Inter, sans-serif'; c.fillText('$BBLX', 384, 450, 710)
    c.fillStyle = '#ffffff'; c.font = '800 76px Inter, sans-serif'; c.fillText('BRAINBLOX HQ', 384, 600, 710)
    c.fillStyle = '#8ff0c8'; c.font = '800 56px Inter, sans-serif'
    c.fillText([data.mc && 'MC ' + money(data.mc), data.burned && 'BURNED ' + money(data.burned).slice(1)].filter(Boolean).join('   '), 384, 695, 710)
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
    const name = put(g, new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: t }), cx, 19, cz + 11.5 / 2 + .5)
    const behind = name.clone(); behind.position.z = cz - 11.5 / 2 - .5; behind.rotation.y = Math.PI; g.add(behind)
    const logo = new Image()
    logo.onload = () => { c.drawImage(logo, 227, 40, 314, 337); t.needsUpdate = true; mark.getContext('2d').drawImage(logo, 0, 0, 440, 472); markT.needsUpdate = true }
    logo.src = './logo.svg'
    home = { look, group: g }; scene.add(g)
  }

  // a beam of light over the newest coin, to walk or fly towards
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 220, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd66b, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))
  beam.visible = false; scene.add(beam)
  function show(coins) {
    // the server lists newest first; lots are given oldest first
    for (const coin of [...coins].reverse()) {
      let i = lots.findIndex(l => l.mint === coin.mint)
      const added = i < 0
      if (added) i = lots.push({ mint: coin.mint }) - 1
      lots[i].symbol = coin.symbol; lots[i].coin = coin
      if (coin === coins[0]) { const l = lotAt(i); beam.position.set(l.x + LOT.w / 2, 140, l.z + LOT.d / 2); beam.visible = true }
      const lot = lots[i], look = `${coin.mc ? money(coin.mc) : ''}|${tierFor(coin.mc)}|${damageFor(coin.mc, coin.peak)}`
      if (lot.look === look) continue
      if (lot.group) { scene.remove(lot.group); lot.group.traverse(o => { if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); o.geometry.dispose() } }) }
      lot.look = look; lot.group = tower(coin, i); scene.add(lot.group)
    }
  }

  const burned = () => fetch('https://relay.brainblox.world/mainnet/stats').then(r => r.json()).then(s => s.ready ? s.burned.total : 0).catch(() => 0)
  async function load() {
    const all = []
    for (let page = 0; page < 10; page++) {
      const res = await fetch(`${url}?page=${page}`), out = await res.json()
      all.push(...out.coins)
      if (!page) bblx({ ...out.bblx, burned: await burned() })
      if (!out.more) break
    }
    show(all)
  }
  // the public preview shows no launched coins: launching is not live yet, and what is on the server so far is test coins
  const run = () => globalThis.__SOON ? null : load().catch(() => {})   // no server, no district; the rest of the city stands
  run(); setInterval(run, every)
  bblx()
  // a coin's tower has a room behind its door (rooms.js); $BBLX's headquarters is the $BBLX desk
  const door = i => ({ x: lotAt(i).x + LOT.w / 2, z: lotAt(i).z + LOT.d + 1.5 })
  const doors = () => [{ name: '$BBLX Tower', tab: 'swap', x: 160, z: BBLX_Z + LOT.d + 1.5, hw: 10 },
    ...lots.map((c, i) => ({ name: '$' + c.symbol, label: `Buy $${c.symbol}`, tab: 'swap', mint: c.mint, coin: c.coin, ...door(i), hw: 6 }))]
  /** The door of one coin's tower. A coin launched a moment ago is not on the list yet, so it is read again first. */
  const find = async mint => {
    let i = lots.findIndex(l => l.mint === mint)
    if (i < 0) { await run(); i = lots.findIndex(l => l.mint === mint) }
    return i < 0 ? null : door(i)
  }
  return { show, bblx, doors, find }
}
