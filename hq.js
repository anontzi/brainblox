// The V2 bunker: the same building and room as bunker.js (same footprint, door, spots and solid walls, so playing is
// unchanged), drawn as a small headquarters: concrete panels, a lit hazard frame around the hatch, an antenna with a
// blinking light, a dish and solar panels on the roof; inside, glowing screens, server racks with blinking lights and a
// hologram of the model above a table. Used only with the V2 look; the classic look keeps bunker.js's drawing.
import * as THREE from 'three'
import { BUNKER, ROOM, SPOTS } from './bunker.js'

const DOOR = { x: BUNKER.x + 3, w: 3 }
const canvasTex = (w, h, draw, rep) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep) }
  return t
}
const textTex = (lines, { w = 512, h = 256, bg = '#1E1650', fg = '#9dffbe', size = 46, bar } = {}) => canvasTex(w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); if (bar) { g.fillStyle = bar; g.fillRect(0, h - h / 12, w, h / 12) }
  g.fillStyle = fg; g.font = `${size}px Pixel, monospace`; g.textBaseline = 'middle'
  lines.forEach((t, i) => { const [s, al] = Array.isArray(t) ? t : [t, 'left']; g.textAlign = al; g.fillText(s, al === 'center' ? w / 2 : 28, h / (lines.length + 1) * (i + 1)) })
})
// concrete with panel seams and a few stains
const concrete = (rep) => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#8a8e9c'; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 400; i++) { const v = 120 + (i * 37 % 40); g.fillStyle = `rgba(${v},${v},${v + 8},.25)`; g.fillRect((i * 53) % w, (i * 97) % h, 2, 2) }
  g.strokeStyle = 'rgba(40,42,56,.55)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke()
  g.fillStyle = 'rgba(30,30,40,.6)'; for (const [x, y] of [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill() }
}, rep)

export function addHQ(scene, groundAt) {
  const { x, z, w, d, h } = BUNKER
  const base = Math.max(...[[x, z], [x + w - 1, z], [x, z + d - 1], [x + w - 1, z + d - 1]].map(([a, b]) => groundAt(a, b)))
  const g = new THREE.Group(); g.position.set(x, base, z)
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0, ...o })
  const box = (m, bw, bh, bd, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o }
  const glow = c => new THREE.MeshBasicMaterial({ color: c })
  const dx = DOOR.x - x                                  // door's left edge, local

  // body, plinth, roof slab with a parapet
  box(std({ map: concrete([w / 3, h / 3]), color: 0xdfe2ee }), w, h, d, w / 2, h / 2, d / 2)
  box(std({ color: 0x4d5163 }), w + .3, .6, d + .3, w / 2, .3, d / 2)
  box(std({ color: 0x5c6072 }), w + .8, .4, d + .8, w / 2, h + .2, d / 2)
  for (const [bw, bd, px, pz] of [[w + .8, .2, w / 2, -.3], [w + .8, .2, w / 2, d + .3], [.2, d + .8, -.3, d / 2], [.2, d + .8, w + .3, d / 2]]) box(std({ color: 0x4d5163 }), bw, .45, bd, px, h + .6, pz)

  // the hatch: dark ribbed door, round lit window, hazard frame, a lit strip above, two wall lamps
  box(std({ color: 0x1E1650, metalness: .3, roughness: .5 }), DOOR.w, 3.2, .3, dx + DOOR.w / 2, 1.6, -.1)
  for (let i = 0; i < 5; i++) box(std({ color: 0x2a2266 }), DOOR.w - .3, .08, .34, dx + DOOR.w / 2, .5 + i * .55, -.12)
  const win = new THREE.Mesh(new THREE.CircleGeometry(.28, 20), glow(0x9dffbe)); win.position.set(dx + DOOR.w / 2, 2.35, -.29); win.rotation.y = Math.PI; g.add(win)
  const stripe = canvasTex(64, 16, (c, cw, ch) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#1E1650' : '#FFE98A'; c.beginPath(); c.moveTo(i * 8, ch); c.lineTo(i * 8 + 8, 0); c.lineTo(i * 8 + 16, 0); c.lineTo(i * 8 + 8, ch); c.fill() } }, [3, 1])
  const frame = std({ map: stripe })
  box(frame, DOOR.w + .6, .3, .4, dx + DOOR.w / 2, 3.35, -.12)
  for (const px of [dx - .15, dx + DOOR.w + .15]) box(frame, .3, 3.5, .4, px, 1.6, -.12)
  box(glow(0xFFE98A), DOOR.w + .6, .08, .1, dx + DOOR.w / 2, 3.55, -.3)
  for (const px of [dx - .9, dx + DOOR.w + .9]) { box(std({ color: 0x2b2e3c }), .35, .35, .25, px, 2.9, -.1); box(glow(0xfff1b8), .25, .18, .05, px, 2.85, -.25) }
  // wall sign on the front
  const signT = textTex([['BUNKER', 'center']], { w: 512, h: 128, bg: '#1E1650', fg: '#ffffff', size: 84, bar: '#FFE98A' })
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), new THREE.MeshBasicMaterial({ map: signT })); plate.position.set(w / 2, h - .7, -.02); plate.rotation.y = Math.PI; g.add(plate)

  // pipes along the side, an AC unit on the back
  const pipe = std({ color: 0x9aa0b4, metalness: .6, roughness: .35 })
  for (const py of [1.2, 1.6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, d, 10), pipe); p.rotation.x = Math.PI / 2; p.position.set(w + .12, py, d / 2); g.add(p) }
  box(std({ color: 0xc9ccd8 }), 1.6, 1, .6, w / 2 + 2, 1.3, d + .3)
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .05, 20), std({ color: 0x2b2e3c })); fan.rotation.x = Math.PI / 2; fan.position.set(w / 2 + 2, 1.3, d + .61); g.add(fan)

  // roof: solar panels, a dish, an antenna with a blinking light, vents
  const solar = std({ color: 0x24306a, metalness: .4, roughness: .3 })
  for (let i = 0; i < 3; i++) { const s = box(solar, 1.5, .08, 1.1, 1.4 + i * 1.7, h + .75, d - 1.4); s.rotation.x = -.3 }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(.7, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), std({ color: 0xe4e6ee, side: THREE.DoubleSide }))
  dish.rotation.x = Math.PI * .7; dish.position.set(w - 1.6, h + 1.5, 1.6); g.add(dish)
  box(std({ color: 0x8a8fa3 }), .15, 1.1, .15, w - 1.6, h + .95, 1.6)
  box(std({ color: 0x8a8fa3, metalness: .5 }), .08, 3.2, .08, 1.2, h + 2, 1.2)
  for (const py of [1.2, 2.1]) box(std({ color: 0x8a8fa3 }), .7, .05, .05, 1.2, h + py, 1.2)
  const beacon = box(glow(0xff3344), .2, .2, .2, 1.2, h + 3.7, 1.2)
  box(std({ color: 0x8a8fa3 }), .6, .8, .6, w / 2, h + .8, d / 2)
  const s = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const q = c.getContext('2d')
    q.fillStyle = '#1E1650'; q.fillRect(0, 0, 512, 128); q.fillStyle = '#FFE98A'; q.fillRect(0, 112, 512, 16)
    q.fillStyle = '#fff'; q.font = '84px Pixel, monospace'; q.textAlign = 'center'; q.fillText('BUNKER', 256, 88)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); sp.scale.set(8, 2, 1); return sp
  })()
  s.position.set(w / 2, h + 4.6, d / 2); g.add(s)

  scene.add(g)
  let t = 0
  return { group: g, update(dt) { t += dt; beacon.visible = (t % 1.4) < .5; win.material.color.setHSL(.38, 1, .62 + .12 * Math.sin(t * 3)) } }
}

export function addHQRoom(scene) {
  const { x, z, w, d } = ROOM, H = 4.4, g = new THREE.Group(); g.position.set(x, 0, z)
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: .75, metalness: 0, ...o })
  const glow = c => new THREE.MeshBasicMaterial({ color: c })
  const box = (m, bw, bh, bd, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); o.position.set(px, py, pz); g.add(o); return o }

  // floor: dark tiles with thin glowing seams; walls: panels with a lit strip near the ceiling and a yellow foot line
  const floor = canvasTex(128, 128, (q, cw, ch) => { q.fillStyle = '#363a52'; q.fillRect(0, 0, cw, ch); q.fillStyle = '#41465f'; q.fillRect(4, 4, cw - 8, ch - 8); q.strokeStyle = 'rgba(120,110,255,.55)'; q.lineWidth = 2; q.strokeRect(1, 1, cw - 2, ch - 2) }, [w / 2, d / 2])
  box(std({ map: floor }), w, .2, d, w / 2, -.1, d / 2)
  const panel = canvasTex(128, 256, (q, cw, ch) => { q.fillStyle = '#4c5274'; q.fillRect(0, 0, cw, ch); q.fillStyle = '#585e82'; q.fillRect(6, 14, cw - 12, ch - 60); q.fillStyle = '#2f3346'; q.fillRect(0, ch - 34, cw, 34); q.strokeStyle = '#2a2d3e'; q.lineWidth = 3; q.strokeRect(0, 0, cw, ch) }, [w / 2.5, 1])
  const wallM = std({ map: panel }), wallS = std({ map: panel.clone() }); wallS.map.repeat.set(d / 2.5, 1); wallS.map.needsUpdate = true
  box(wallM, w + .4, H, .4, w / 2, H / 2, -.2); box(wallM, w + .4, H, .4, w / 2, H / 2, d + .2)
  box(wallS, .4, H, d, -.2, H / 2, d / 2); box(wallS, .4, H, d, w + .2, H / 2, d / 2)
  box(std({ color: 0x1f2232 }), w + .4, .3, d + .4, w / 2, H + .15, d / 2)
  const strip = glow(0x8f86ff)
  box(strip, w, .07, .05, w / 2, H - .35, .02); box(strip, w, .07, .05, w / 2, H - .35, d - .02)
  box(strip, .05, .07, d, .02, H - .35, d / 2); box(strip, .05, .07, d, w - .02, H - .35, d / 2)
  for (const zz of [.03, d - .03]) box(glow(0xFFE98A), w, .1, .04, w / 2, .35, zz)
  // ceiling light panels (no extra lights: they would cost every block in the world a little)
  for (let i = 0; i < 4; i++) box(glow(0xfff6d0), 2.4, .08, .7, 3 + i * 5.3, H - .06, d / 2)

  // terminals at the same spots: desk with a lit edge, a glowing screen, a chair, a sign above
  const term = (cx, title, lines) => {
    box(std({ color: 0x23263a }), 3.2, 1.05, 1.2, cx, .53, 1)
    box(glow(0x9dffbe), 3.2, .04, .04, cx, 1.06, 1.6)
    box(std({ color: 0x111426, metalness: .3 }), 2.9, 1.8, .2, cx, 2.15, .35)
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 1.55), new THREE.MeshBasicMaterial({ map: textTex(lines) })); scr.position.set(cx, 2.15, .46); g.add(scr)
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.6, .9), new THREE.MeshBasicMaterial({ map: textTex([[title, 'center']], { w: 512, h: 128, bg: '#1E1650', fg: '#ffffff', size: 80, bar: '#FFE98A' }) })); sg.position.set(cx, 3.55, .05); g.add(sg)
    box(std({ color: 0x3B2FC9 }), .7, .12, .7, cx + .9, .55, 2.5); box(std({ color: 0x3B2FC9 }), .7, .8, .12, cx + .9, .95, 2.85); box(std({ color: 0x55596a }), .08, .5, .08, cx + .9, .25, 2.5)
  }
  term(SPOTS.swap.x - x, 'SWAP', ['> swap', '  SOL ETH BNB', '  USDC USDT USDG'])
  term(SPOTS.outbox.x - x, 'OUTBOX', ['> outbox', '  signed orders', '  wait for sync'])
  term(SPOTS.check.x - x, 'CHECK', ['> check', '  github link', '  lean · rust'])

  // hologram between the terminals: the Brainblox cube turning in a cone of light
  const hx = (SPOTS.swap.x + SPOTS.outbox.x) / 2 - x
  box(std({ color: 0x23263a, metalness: .4 }), 1.4, .9, 1.4, hx, .45, 1.3)
  box(glow(0x8f86ff), 1.1, .04, 1.1, hx, .92, 1.3)
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(.9, .45, 1.6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x8f86ff, transparent: true, opacity: .18, side: THREE.DoubleSide, depthWrite: false }))
  cone.position.set(hx, 1.75, 1.3); g.add(cone)
  const holo = new THREE.Group(); holo.position.set(hx, 2.1, 1.3); g.add(holo)
  const cube = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, .7), new THREE.MeshBasicMaterial({ color: 0x6f63f0, transparent: true, opacity: .8 }))
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(cube.geometry), new THREE.LineBasicMaterial({ color: 0xffffff }))
  holo.add(cube, edges)
  for (let i = 0; i < 6; i++) { const dot = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, .08), glow(0xFFE98A)); dot.position.set((i % 3 - 1) * .2, .36, (i < 3 ? -1 : 1) * .12); holo.add(dot) }

  // server racks with blinking lights along the side walls
  const leds = []
  const rack = (px, pz, rot) => {
    const r = new THREE.Group(); r.position.set(px, 0, pz); r.rotation.y = rot; g.add(r)
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.6, .9), std({ color: 0x1a1c28, metalness: .3 })); body.position.y = 1.3; r.add(body)
    for (let row = 0; row < 8; row++) for (let c = 0; c < 3; c++) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(.08, .05, .02), glow(0x9dffbe)); led.position.set(-.35 + c * .12, .45 + row * .27, .46); r.add(led)
      leds.push({ led, ph: (row * 7 + c * 13 + px) % 5, on: [0x9dffbe, 0x7f9cff, 0xFFE98A][(row + c) % 3] })
    }
  }
  for (const pz of [4.5, 6, 7.5]) { rack(.75, pz, Math.PI / 2); rack(w - .75, pz, -Math.PI / 2) }

  // exit ladder on the south wall (same place), crates, a wall screen and a poster
  const ladder = std({ color: 0x8a8fa3, metalness: .5 })
  for (const lx of [-.6, .6]) box(ladder, .12, H, .12, w / 2 + lx, H / 2, d - .25)
  for (let i = 0; i < 7; i++) box(ladder, 1.3, .1, .1, w / 2, .5 + i * .55, d - .25)
  const ex = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .6), new THREE.MeshBasicMaterial({ map: textTex([['EXIT', 'center']], { w: 512, h: 128, bg: '#14803c', fg: '#ffffff', size: 84 }) })); ex.position.set(w / 2, 3.7, d - .06); ex.rotation.y = Math.PI; g.add(ex)
  for (const [cx, cz, s] of [[1.4, d - 1.6, 1.2], [2.7, d - 1.4, .9], [w - 1.5, d - 1.7, 1.3]]) box(std({ color: 0x8b6b45, roughness: .9 }), s, s, s, cx, s / 2, cz)
  const wallScreen = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.6), new THREE.MeshBasicMaterial({ map: textTex(['MODEL ON CHAIN', '130,010 pieces', 'signed ML-DSA-44'], { bg: '#10122a', fg: '#8f86ff', size: 42 }) }))
  wallScreen.position.set(w / 2 - 4.6, 2.3, d - .05); wallScreen.rotation.y = Math.PI; g.add(wallScreen)
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.6), new THREE.MeshBasicMaterial({ map: textTex(['BRAINBLOX', 'offline orders,', 'online delivery'], { bg: '#3B2FC9', fg: '#FFE98A' }) }))
  poster.position.set(w / 2 + 4.6, 2.3, d - .05); poster.rotation.y = Math.PI; g.add(poster)

  scene.add(g)
  let t = 0
  return { group: g, update(dt) {
    t += dt; holo.rotation.y += dt * .8; holo.position.y = 2.1 + Math.sin(t * 1.6) * .06; cone.material.opacity = .14 + .05 * Math.sin(t * 3)
    for (const l of leds) l.led.material.color.setHex(((t * 2 + l.ph) % 5) < 3.2 ? l.on : 0x1a1c28)
  } }
}
