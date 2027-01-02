// The 20 billboards of Online City, beside the token towers. Who has a spot and what it shows comes
// from the relayer, which reads the owners from the chain.
import * as THREE from 'three'
import { LOTS } from './token-towers.js'

const URL_ = 'https://vault-relay.brainblox.world/billboards'
/** 20 boards beside token lots, at least 80 blocks apart so the ads never crowd each other. Lots are
    taken from the start point outwards, the same way coins fill them. Slot 1 is beside the first coin. */
export const billboardSpots = () => {
  const spots = []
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
    const { g, texture } = b
    g.fillStyle = '#10152e'; g.fillRect(0, 0, 1024, 512)
    const text = (str, size, y, color) => {
      g.fillStyle = color; g.font = `800 ${size}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 512, y, 960)
    }
    if (!s?.owner) {
      text(`BILLBOARD #${i + 1}`, 110, 170, '#ffd66b'); text('YOUR AD HERE', 120, 310, '#ffffff'); text(globalThis.__SOON ? 'COMING SOON' : '50,000 $BBLX', 70, 430, '#8ff0c8')
    } else if (!s.title) text(`BILLBOARD #${i + 1}`, 110, 256, '#ffd66b')
    texture.needsUpdate = true
    if (!s?.owner || !s.title) return
    const ad = image => {
      g.fillStyle = '#10152e'; g.fillRect(0, 0, 1024, 512)
      if (image) g.drawImage(image, 0, 0, 1024, 512)
      g.fillStyle = 'rgba(16,21,46,.82)'; g.fillRect(0, 352, 1024, 160)
      text(s.title, 72, 398, '#ffffff'); text([s.description, s.x && '@' + s.x].filter(Boolean).join('  ·  '), 40, 470, '#ffd66b')
      texture.needsUpdate = true
    }
    ad()
    const image = new Image(); image.crossOrigin = 'anonymous'; image.onload = () => ad(image); image.src = s.image
  }

  for (const [i, { x, z, w, roof, turn, door }] of spots.entries()) {
    const group = new THREE.Group(), h = w / 2, mid = 1.6 + h / 2
    group.position.set(x, roof, z); group.rotation.y = turn
    const add = (m, px, py, pz, bw, bh, bd) => { const o = new THREE.Mesh(box, m); o.position.set(px, py, pz); o.scale.set(bw, bh, bd); o.castShadow = high; group.add(o) }
    for (const px of [-w / 3, w / 3]) add(post, px, .8, -.2, .35, 1.8, .35)
    add(frame, 0, mid, -.15, w + .5, h + .5, .25)
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 512
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }))
    face.position.set(0, mid, .02); group.add(face)
    const back = face.clone(); back.position.z = -.3; back.rotation.y = Math.PI; group.add(back); scene.add(group)   // readable from both sides
    boards.push({ g: canvas.getContext('2d'), texture })
    doors.push({ ...door, name: `Billboard #${i + 1}`, tab: 'billboard', slot: i, label: globalThis.__SOON ? `Billboard #${i + 1}: coming soon` : `Rent billboard #${i + 1}` })
  }

  function show(slots) {
    for (let i = 0; i < 20; i++) {
      const s = slots[i], look = s?.owner ? `${s.owner}|${s.title || ''}|${s.image || ''}` : ''
      if (boards[i].look === look) continue
      boards[i].look = look; paint(boards[i], s, i)
      // E at a board always opens its own form, to rent it or take it over; the owner's X link is in there
      doors[i].label = globalThis.__SOON ? `Billboard #${i + 1}: coming soon` : s?.owner ? `Take over billboard #${i + 1}` : `Rent billboard #${i + 1}`
    }
  }
  const load = () => fetch(url).then(r => r.ok ? r.json() : null).then(got => got?.slots && show(got.slots)).catch(() => {})   // no server: the empty boards stay
  show([]); load(); setInterval(load, every)
  return { doors, show }
}
