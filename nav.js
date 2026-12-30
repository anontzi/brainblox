// Navigation: one target at a time (the current task's place, or the bunker), a walkable route to it,
// a small north-up map with the route, and a glowing trail on the ground. Everything is worked out on this computer.
import * as THREE from 'three'

const PHONE = matchMedia('(pointer: coarse)').matches
const CSS = `
#map{right:16px;bottom:16px;width:216px;font-size:16px;line-height:1.25;user-select:none}
#map canvas{display:block;width:100%;margin-top:6px;border:2px solid #1E1650;border-radius:8px}
#map .hint{font-size:14px;color:#4b3f75;margin-top:4px}
@media (pointer:coarse){#map{right:auto;left:50%;bottom:auto;top:8px;transform:translateX(-50%);width:156px;font-size:13px;padding:5px 8px !important}
  #map .hint{font-size:11px}}`
const ROUTE = '#3B2FC9'                       // walkable route; the part not worked out yet is the same colour, dashed
const INK = '#1E1650', BG = '#F4F1FF', EDGE = '#E2DCFF'
const SPAN = 220                              // blocks shown across the map
const REACH = 240                             // route search reaches this far; past it the map shows a dashed line

export function startNav({ inside, scene, cam, W, H, GAP, cols, chunks, CHUNK, data, indexAt, heightAt, origin, mission, repair, glitches, flying, bunker }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st)
  const box = document.createElement('div'); box.id = 'map'; box.className = 'box'
  box.innerHTML = '<b id="navT">Bunker</b> <span class="d" id="navD"></span><canvas width="200" height="200"></canvas><div class="hint" id="navH"></div>'
  document.body.append(box)
  const canvas = box.querySelector('canvas'), g = canvas.getContext('2d'), q = s => box.querySelector(s)

  // ---- Target --------------------------------------------------------------------------------
  let hunt = null                                             // cache for "nearest block with this value"
  function nearestValue(v) {
    const px = Math.floor(cam.position.x), pz = Math.floor(cam.position.z)
    if (hunt && hunt.v === v && Math.hypot(hunt.cx - px, hunt.cz - pz) < 12) return hunt.p
    let p = null
    for (let r = 1; r < 90 && !p; r++) for (let i = -r; i <= r && !p; i++) for (const [x, z] of [[px + i, pz - r], [px + i, pz + r], [px - r, pz + i], [px + r, pz + i]]) {
      const k = indexAt(x, z); if (k >= 0 && data[k] === v) { p = { x: x + .5, z: z + .5 }; break }
    }
    hunt = { v, cx: px, cz: pz, p }; return p
  }
  function target() {
    if (inside()) return { kind: 'bunker', x: cam.position.x, z: cam.position.z, name: 'Bunker', hint: matchMedia('(pointer: coarse)').matches ? 'Inside. The Rewards terminal is on the north wall.' : 'Inside. The Swap and Rewards terminals are on the north wall.', here: true }
    const m = mission(), toBunker = hint => ({ kind: 'bunker', x: bunker.x, z: bunker.z, name: 'Bunker', hint })
    if (m?.kind === 'find') { const [ox, oz] = origin(m.area); return { kind: 'task', x: ox + W / 2, z: oz + H / 2, name: `Chunk ${m.area + 1}`, hint: m.detail } }
    if (m?.kind === 'fix') {
      const r = repair()
      if (r) return { kind: 'task', x: r.x + .5, z: r.z + .5, name: 'Red block', hint: matchMedia('(pointer: coarse)').matches ? 'Walk up to it and tap FIX' : 'Walk up to it and press E' }
      return toBunker(matchMedia('(pointer: coarse)').matches ? 'Fix the brain: tap REPAIR to start' : 'Fix the brain: press R anywhere to start')
    }
    if (m?.kind === 'bug') {
      let best = null
      for (const u of glitches()) { const d = Math.hypot(u.g.position.x - cam.position.x, u.g.position.z - cam.position.z); if (!best || d < best.d) best = { d, p: u.g.position } }
      return best ? { kind: 'task', x: best.p.x, z: best.p.z, name: 'Glitch', hint: 'Shoot it: click or F', moving: true } : toBunker('Glitches appear near you')
    }
    if (m?.kind === 'hunt') {
      const p = nearestValue(m.value)
      return p ? { kind: 'task', ...p, name: m.name.replace('Byte hunt: ', 'Byte '), hint: 'Point at it' } : toBunker(m.detail)
    }
    if (m?.kind === 'train') return toBunker(matchMedia('(pointer: coarse)').matches ? 'Train the AI: tap CHAT to ask the guide' : 'Train the AI: press T to ask the guide')
    if (m?.kind === 'fly') return toBunker(matchMedia('(pointer: coarse)').matches ? 'Fly 500 blocks: tap FLY' : 'Fly 500 blocks: press Space twice')
    return toBunker('')
  }

  // ---- Route: A* over world cells. A step may climb at most one block, the bunker walls block. --------
  const key = (x, z) => (x + 4096) * 8192 + (z + 4096)
  function findRoute(sx, sz, tx, tz) {
    const open = [], gs = new Map(), from = new Map(), h = (x, z) => Math.hypot(tx - x, tz - z)
    const push = n => { open.push(n); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p].f <= n.f) break; open[i] = open[p]; i = p } open[i] = n }
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i
      if (l < open.length && open[l].f < (m === i ? last.f : open[m].f)) m = l
      if (r < open.length && open[r].f < (m === i ? last.f : open[m].f)) m = r
      if (m === i) break; open[i] = open[m]; i = m } open[i] = last } return top }
    gs.set(key(sx, sz), 0); push({ x: sx, z: sz, f: h(sx, sz) })
    let best = { x: sx, z: sz, h: h(sx, sz) }, n = 0
    while (open.length && n++ < 30000) {
      const c = pop(), cg = gs.get(key(c.x, c.z)), ch = heightAt(c.x, c.z)
      const hd = h(c.x, c.z); if (hd < best.h) best = { x: c.x, z: c.z, h: hd }
      if (hd < 1.5 || Math.hypot(c.x - sx, c.z - sz) > REACH) { if (hd < 1.5) best = { x: c.x, z: c.z, h: hd }; break }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const x = c.x + dx, z = c.z + dz, nh = heightAt(x, z)
        if (nh - ch > 1) continue                                          // too high to step up
        if (dx && dz && (heightAt(c.x + dx, c.z) - ch > 1 || heightAt(c.x, c.z + dz) - ch > 1)) continue   // no corner cutting
        const ng = cg + (dx && dz ? 1.414 : 1), k = key(x, z)
        if (ng < (gs.get(k) ?? 1e9)) { gs.set(k, ng); from.set(k, key(c.x, c.z)); push({ x, z, f: ng + h(x, z) * 1.05 }) }
      }
    }
    const path = []; let k = key(best.x, best.z)
    while (k !== undefined) { const x = Math.floor(k / 8192) - 4096, z = k % 8192 - 4096; path.push({ x: x + .5, z: z + .5 }); k = from.get(k) }
    return { path: path.reverse(), done: best.h < 1.5 }
  }

  // ---- Ground trail: small glowing tiles along the first part of the route ----------------------
  const TRAIL = 70
  const trail = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .08, .5), new THREE.MeshBasicMaterial({ color: 0xFFF3A0 }), TRAIL)
  trail.frustumCulled = false; trail.count = 0; scene.add(trail)
  const M = new THREE.Matrix4()
  function layTrail(path, t) {
    let n = 0
    for (let i = 2; i < path.length && n < TRAIL; i++) {
      const p = path[i], y = heightAt(Math.floor(p.x), Math.floor(p.z)) + .18 + .06 * Math.sin(t * 3 + i * .5)
      const pulse = .8 + .45 * Math.max(0, Math.sin(t * 4 - i * .35))        // a soft wave running toward the target
      M.makeScale(pulse, 1, pulse).setPosition(p.x, y, p.z); trail.setMatrixAt(n++, M)
    }
    trail.count = n; trail.instanceMatrix.needsUpdate = true
  }

  // ---- Update -----------------------------------------------------------------------------------
  let route = { path: [], done: false }, tgt = null, lastAt = -9, clock = 0
  const off = () => {                                            // distance from the player to the route
    let d = 1e9; for (let i = 0; i < Math.min(route.path.length, 40); i++) d = Math.min(d, Math.hypot(route.path[i].x - cam.position.x, route.path[i].z - cam.position.z)); return d
  }
  function update(dt) {
    clock += dt
    const t = target(), moved = !tgt || t.name !== tgt.name || Math.hypot(t.x - tgt.x, t.z - tgt.z) > 2
    tgt = t
    if (t.here) { route = { path: [], done: true }; trail.count = 0 }
    else if (flying()) { route = { path: [{ x: cam.position.x, z: cam.position.z }], done: false, air: true }; trail.count = 0 }
    else if (moved || off() > 3 || clock - lastAt > (t.moving ? .6 : 2.5)) {
      route = findRoute(Math.floor(cam.position.x), Math.floor(cam.position.z), Math.floor(t.x), Math.floor(t.z)); lastAt = clock
    }
    if (!route.air) {
      // drop the part of the route already walked
      let i = 0, best = 1e9
      for (let j = 0; j < Math.min(route.path.length, 30); j++) { const d = Math.hypot(route.path[j].x - cam.position.x, route.path[j].z - cam.position.z); if (d < best) { best = d; i = j } }
      if (i > 0) route.path.splice(0, i)
      layTrail(route.path, clock)
    }
  }

  // ---- Map --------------------------------------------------------------------------------------
  const rows = Math.ceil(chunks / cols)
  function draw() {
    if (box.classList.contains('min') || !tgt) return
    const S = canvas.width, s = S / SPAN, px = cam.position.x, pz = cam.position.z
    const X = x => S / 2 + (x - px) * s, Z = z => S / 2 + (z - pz) * s
    g.fillStyle = BG; g.fillRect(0, 0, S, S)
    g.strokeStyle = EDGE; g.lineWidth = 1                         // chunk borders, very light, for a sense of scale
    for (let i = 0; i < chunks; i++) { const [x, z] = origin(i); if (Math.abs(x + W / 2 - px) < SPAN + W && Math.abs(z + H / 2 - pz) < SPAN + H) g.strokeRect(X(x) + .5, Z(z) + .5, W * s, H * s) }
    // bunker
    const bx = X(bunker.x), bz = Z(bunker.z), inMap = (x, z) => x > 8 && x < S - 8 && z > 8 && z < S - 8
    // route: solid for the walkable part, dashed straight on for the rest
    const p = route.path
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = ROUTE; g.lineWidth = 3.5
    if (p.length > 1) { g.setLineDash([]); g.beginPath(); g.moveTo(X(p[0].x), Z(p[0].z)); for (const c of p) g.lineTo(X(c.x), Z(c.z)); g.stroke() }
    if (!route.done) { const e = p.at(-1) || { x: px, z: pz }; g.setLineDash([5, 6]); g.lineWidth = 2.5; g.beginPath(); g.moveTo(X(e.x), Z(e.z)); g.lineTo(X(tgt.x), Z(tgt.z)); g.stroke(); g.setLineDash([]) }
    const icon = (x, z, kind) => {
      if (kind === 'bunker') { g.fillStyle = INK; g.fillRect(x - 7, z - 5, 14, 11); g.fillStyle = '#FFE98A'; g.fillRect(x - 3, z - 1, 6, 7); g.fillStyle = INK; g.beginPath(); g.moveTo(x - 9, z - 4); g.lineTo(x, z - 11); g.lineTo(x + 9, z - 4); g.fill() }
      else { g.fillStyle = '#E8336F'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x, z - 8); g.lineTo(x + 8, z); g.lineTo(x, z + 8); g.lineTo(x - 8, z); g.closePath(); g.fill(); g.stroke() }
    }
    const edge = (x, z, kind) => {                                // arrow on the map edge toward something off the map
      const a = Math.atan2(z - S / 2, x - S / 2), r = S / 2 - 12, ex = S / 2 + Math.cos(a) * r, ez = S / 2 + Math.sin(a) * r
      g.save(); g.translate(ex, ez); g.rotate(a); g.fillStyle = kind === 'bunker' ? INK : '#E8336F'; g.strokeStyle = '#fff'; g.lineWidth = 2
      g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -7); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke(); g.restore()
    }
    if (inMap(bx, bz)) { icon(bx, bz, 'bunker'); g.fillStyle = INK; g.font = '600 11px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('Bunker', bx, bz + 18) }
    else if (tgt.kind === 'bunker') edge(bx, bz, 'bunker')
    if (tgt.kind === 'task') { const tx = X(tgt.x), tz = Z(tgt.z); if (inMap(tx, tz)) icon(tx, tz, 'task'); else edge(tx, tz, 'task') }
    // player: arrow pointing where the camera looks (north is up)
    const a = cam.rotation.y, fx = -Math.sin(a), fz = -Math.cos(a)
    g.save(); g.translate(S / 2, S / 2); g.rotate(Math.atan2(fz, fx) + Math.PI / 2)
    g.fillStyle = '#FFE98A'; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 7); g.lineTo(0, 3); g.lineTo(-7, 7); g.closePath(); g.fill(); g.stroke(); g.restore()
    g.fillStyle = INK; g.font = '600 10px Inter, sans-serif'; g.textAlign = 'left'; g.fillText('N', 6, 14)
    // header: what and how far (along the route where it is known)
    let dist = 0; for (let i = 1; i < p.length; i++) dist += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)
    const e = p.at(-1) || { x: px, z: pz }; if (!route.done) dist += Math.hypot(tgt.x - e.x, tgt.z - e.z)
    if (route.air) dist = Math.hypot(tgt.x - px, tgt.z - pz)
    q('#navT').textContent = tgt.name; q('#navD').textContent = tgt.here ? '· you are inside' : `· ${Math.round(dist).toLocaleString('en-US')} blocks`
    q('#navH').textContent = !tgt.here && Math.hypot(tgt.x - px, tgt.z - pz) < 7 && tgt.kind === 'bunker' ? matchMedia('(pointer: coarse)').matches ? 'Tap FIX at the door to go down.' : 'Press E at the door to go down.' : tgt.hint || ''
  }
  return { update, draw, get target() { return tgt }, get route() { return route } }
}
