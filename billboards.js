// The 20 billboards of Online City, beside the token towers. Who has a spot and what it shows comes
// from the relayer, which reads the owners from the chain.
import * as THREE from 'three'
import { LOTS } from './token-towers.js'
import { shapeOf, entryOf } from './billboard-shapes.js'

const URL_ = 'https://vault-relay.brainblox.world/billboards'
/** 20 boards beside token lots, at least 80 blocks apart so the ads never crowd each other. Lots are
    taken from the start point outwards, the same way coins fill them. Slot 1 is beside the first coin. */
export const billboardSpots = () => {
  const spots = [{ x: 160, z: 12, w: 18, roof: 1, turn: 0, door: { x: 160, z: 13.5 } }]   // #1: facing the start point
  for (const l of LOTS) {
    const x = l.x + 29, z = l.z + l.d / 2                     // in the block next to the coin's
    if (spots.every(s => Math.hypot(s.x - x, s.z - z) >= 80)) spots.push({ x, z, w: 10, roof: 1, turn: 0, door: { x, z: z + 1.5 } })
    if (spots.length === 20) break
  }
  return spots
}

export function addBillboards(scene, high, spots, { url = URL_, every = 60_000 } = {}) {
  const box = new THREE.BoxGeometry(1, 1, 1)
  const post = new THREE.MeshStandardMaterial({ color: 0x3c4260, roughness: .6 }), frame = new THREE.MeshStandardMaterial({ color: 0xe9b949, metalness: .5, roughness: .3 })
  const doors = [], boards = []

  function paint(b, s, i) {
    const { g, texture, px: W, py: H } = b
    if (b.video) { b.video.pause(); b.video.removeAttribute('src'); b.video = null; if (b.screen.map !== texture) b.screen.map.dispose(); b.screen.map = texture }
    if (s?.owner && s.video) {   // the clip plays muted, over and over
      const video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous', src: s.video })
      video.preload = 'none'   // nothing is downloaded until a player comes near
      video.onplaying = () => { if (b.video !== video || b.screen.map !== texture) return; const live = new THREE.VideoTexture(video); live.colorSpace = THREE.SRGBColorSpace
        const r = video.videoWidth / video.videoHeight / (W / H)   // cover the board, cropped from the middle, never stretched
        if (r > 1) { live.repeat.x = 1 / r; live.offset.x = (1 - 1 / r) / 2 } else { live.repeat.y = r; live.offset.y = (1 - r) / 2 }
        b.screen.map = live }
      b.video = video
    }
    const text = (str, size, y, color) => {
      g.fillStyle = color; g.font = `800 ${size}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, W / 2, y, W - 64)
    }
    const clear = () => { g.fillStyle = '#10152e'; g.fillRect(0, 0, W, H) }
    clear()
    if (!s?.owner) {   // the picture the board starts with, and its price along the bottom
      const image = new Image()
      image.onload = () => {
        if (b.look) return
        g.drawImage(image, 0, 0, W, H)
        g.fillStyle = 'rgba(16,21,46,.85)'; g.fillRect(0, H - 76, W, 76)
        text(`#${i + 1} · RENT FOR ${entryOf(i).toLocaleString('en-US')} $BBLX`, 38, H - 38, '#8ff0c8')
        texture.needsUpdate = true
      }
      image.src = `./billboards/${i + 1}.jpg`
    }
    if (!s?.owner) {
      const k = Math.min(1, W / 900)   // smaller lettering on the narrow boards
      text(`BILLBOARD #${i + 1}`, 110 * k, H / 2 - 110, '#ffd66b'); text('YOUR AD HERE', 120 * k, H / 2 + 30, '#ffffff'); text(globalThis.__SOON ? 'COMING SOON' : entryOf(i).toLocaleString('en-US') + ' $BBLX', 70 * k, H / 2 + 150, '#8ff0c8')
    } else if (!s.title) text(`BILLBOARD #${i + 1}`, 90, H / 2, '#ffd66b')
    texture.needsUpdate = true
    if (!s?.owner || !s.title) return
    const ad = image => {
      clear()
      if (image) {   // cover the board, cropped from the middle
        const scale = Math.max(W / image.width, H / image.height)
        g.drawImage(image, (W - image.width * scale) / 2, (H - image.height * scale) / 2, image.width * scale, image.height * scale)
      }
      g.fillStyle = 'rgba(16,21,46,.82)'; g.fillRect(0, H - 160, W, 160)
      text(s.title, 72, H - 114, '#ffffff'); text([s.description, s.x && '@' + s.x].filter(Boolean).join('  ·  '), 40, H - 42, '#ffd66b')
      texture.needsUpdate = true
    }
    ad()
    const image = new Image(); image.crossOrigin = 'anonymous'; image.onload = () => ad(image); image.src = s.image
  }

  for (const [i, { x, z, roof, turn, door }] of spots.entries()) {
    const group = new THREE.Group(), { w, h, px: cw, py: ch } = shapeOf(i), lift = shapeOf(i).lift || 0, mid = 1.6 + lift + h / 2
    group.position.set(x, roof, z); group.rotation.y = turn
    const add = (m, px, py, pz, bw, bh, bd) => { const o = new THREE.Mesh(box, m); o.position.set(px, py, pz); o.scale.set(bw, bh, bd); o.castShadow = high; group.add(o) }
    for (const px of [-w / 3, w / 3]) add(post, px, .8 + lift / 2, -.2, .35, 1.8 + lift, .35)
    add(frame, 0, mid, -.15, w + .5, h + .5, .25)
    const canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = ch
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }))
    face.position.set(0, mid, .02); group.add(face)
    const back = face.clone(); back.position.z = -.3; back.rotation.y = Math.PI; group.add(back); scene.add(group)   // readable from both sides
    // a video plays only while its screen is in view and near
    const seen = (renderer, world, camera) => { if (camera.position.distanceTo(group.position) < 90) boards[i].seen = performance.now() }
    face.onBeforeRender = back.onBeforeRender = seen
    boards.push({ g: canvas.getContext('2d'), texture, px: cw, py: ch, screen: face.material })
    doors.push({ ...door, name: `Billboard #${i + 1}`, tab: 'billboard', slot: i, label: globalThis.__SOON ? `Billboard #${i + 1}: coming soon` : `Rent billboard #${i + 1}` })
  }

  function show(slots) {
    for (let i = 0; i < 20; i++) {
      const s = slots[i], look = s?.owner ? `${s.owner}|${s.title || ''}|${s.image || ''}|${s.video || ''}` : ''
      if (boards[i].look === look) continue
      boards[i].look = look; paint(boards[i], s, i)
      // E at a board always opens its own form, to rent it or take it over; the owner's X link is in there
      doors[i].label = globalThis.__SOON ? `Billboard #${i + 1}: coming soon` : s?.owner ? `Take over billboard #${i + 1}` : `Rent billboard #${i + 1}`
    }
  }
  const load = () => fetch(url).then(r => r.ok ? r.json() : null).then(got => got?.slots && show(got.slots)).catch(() => {})   // no server: the empty boards stay
  show([]); load(); setInterval(load, every)
  setInterval(() => boards.forEach(b => {
    if (!b.video) return
    const near = performance.now() - (b.seen || -1e9) < 700 && !document.hidden
    if (near && b.video.paused) b.video.play().catch(() => {})
    else if (!near && !b.video.paused) b.video.pause()
  }), 500)
  return { doors, show }
}
