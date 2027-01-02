// Navigation: one target at a time (the current task's place, or the bunker), a walkable route to it,
// a small north-up map with the route, and a glowing trail on the ground. Everything is worked out on this computer.
import * as THREE from 'three'
import { onlineCity, mapCity } from './city.js'
import { takenLots } from './token-towers.js'
import { DOORS } from './inside.js'
import { ROOM_DOORS } from './rooms.js'

const PHONE = matchMedia('(pointer: coarse)').matches
const CSS = `
#map{right:16px;bottom:16px;width:216px;font-size:16px;line-height:1.25;user-select:none}
#map canvas{display:block;width:100%;margin-top:6px;border:2px solid #1E1650;border-radius:8px}
#map .hint{font-size:14px;color:#4b3f75;margin-top:4px}
#map.city canvas{cursor:zoom-in}
@media (pointer:fine){html body #map.city.big:not(.min){width:min(560px,80vh) !important;z-index:46 !important} #map.city.big canvas{cursor:zoom-out}}
@media (pointer:coarse){#map{right:auto;left:50%;bottom:auto;top:8px;transform:translateX(-50%);width:156px;font-size:13px;padding:5px 8px !important}
  #map .hint{font-size:11px}}`
const ROUTE = '#3B2FC9'                       // walkable route; the part not worked out yet is the same colour, dashed
const INK = '#1E1650', BG = '#F4F1FF', EDGE = '#E2DCFF'
const SPAN = 220                              // blocks shown across the map
const REACH = 240                             // route search reaches this far; past it the map shows a dashed line

export function startNav({ inside, scene, cam, W, H, GAP, cols, chunks, CHUNK, data, indexAt, heightAt, origin, mission, repair, glitches, flying, bunker, away }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st)
  const box = document.createElement('div'); box.id = 'map'; box.className = 'box'
  box.innerHTML = '<b id="navT">Bunker</b> <span class="d" id="navD"></span><canvas width="400" height="400"></canvas><div class="hint" id="navH"></div>'
  document.body.append(box)
  // Online City: the place picked on the map, the places found so far, and where each is drawn on the map
  let dest = null, hits = []
  const found = new Set(); try { for (const id of JSON.parse(localStorage.getItem('brainblox-found') || '[]')) found.add(id) } catch {}
  const places = () => [
    ...[...DOORS, ...ROOM_DOORS].map(d => ({ id: 'tool:' + d.name, name: d.name, x: d.x, z: d.z, reach: 10, kind: 'tool' })),
    ...(window.__boards?.doors || []).map((d, i) => ({ id: 'ad:' + (i + 1), name: `Billboard #${i + 1}`, x: d.x, z: d.z, reach: 14, kind: 'ad', n: i + 1 })),
    ...takenLots().map(l => ({ id: 'coin:' + l.mint, name: '$' + (l.symbol || '?'), x: l.x + l.w / 2, z: l.z + l.d + 2, reach: 20, kind: 'coin' })),
  ]
  let toast = null, toastFor
  function say(text) {
    if (!toast) { toast = document.createElement('div'); toast.style.cssText = "position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:30;pointer-events:none;font:400 30px 'Jersey 10',Pixel,monospace;color:#1E1650;background:#FFE98A;border:3px solid #1E1650;border-radius:999px;box-shadow:4px 4px 0 #1E1650;padding:4px 22px;white-space:nowrap"; document.body.append(toast) }
    toast.textContent = text; toast.style.display = 'block'; clearTimeout(toastFor); toastFor = setTimeout(() => toast.style.display = 'none', 2600)
  }
  function explore() {
    const all = places(), px = cam.position.x, pz = cam.position.z
    for (const p of all) if (!found.has(p.id) && Math.hypot(p.x - px, p.z - pz) < p.reach) {
      found.add(p.id); try { localStorage.setItem('brainblox-found', JSON.stringify([...found])) } catch {}
      say(`Found ${p.name} · ${all.filter(q => found.has(q.id)).length}/${all.length}`)
    }
    if (dest && Math.hypot(dest.x - px, dest.z - pz) < 7) { say(`You're at ${dest.name}`); dest = null }
  }
  // Online City: its own map (streets, coins, billboards, tools); a click or M makes it big
  const city = onlineCity()
  if (city) {
    box.classList.add('city')
    const big = () => box.classList.toggle('big')
    box.querySelector('canvas').addEventListener('click', e => {
      e.stopPropagation()
      if (!box.classList.contains('big')) { big(); document.exitPointerLock?.(); return }
      const r = e.target.getBoundingClientRect(), u = (e.clientX - r.left) / r.width * 200, v = (e.clientY - r.top) / r.height * 200
      const hit = hits.map(h => ({ ...h, d: Math.hypot(h.u - u, h.v - v) })).filter(h => h.d < 10).sort((a, b) => a.d - b.d)[0]
      if (hit) dest = hit.place
      box.classList.remove('big')
    })
    addEventListener('keydown', e => {                              // M: closed → big map → closed
      if (e.code !== 'KeyM' || /INPUT|TEXTAREA/.test(e.target.tagName)) return
      const open = box.classList.contains('min') || !box.classList.contains('big')
      box.classList.toggle('min', !open); box.classList.toggle('big', open); if (open) document.exitPointerLock?.()
    })
  }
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
    if (city) return dest ? { kind: 'task', x: dest.x, z: dest.z, name: dest.name, hint: 'Follow the line. M to pick another place.' }
      : { kind: 'none', x: cam.position.x, z: cam.position.z, name: 'Block City', hint: '', here: true }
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
    if (city && !away?.()) explore()
    const t = target(), moved = !tgt || t.name !== tgt.name || Math.hypot(t.x - tgt.x, t.z - tgt.z) > 2
    tgt = t
    if (away?.()) { trail.count = 0; return }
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
      if (city) trail.count = 0; else layTrail(route.path, clock)       // Online City shows the way on the map only
    }
  }

  // ---- Map --------------------------------------------------------------------------------------
  const rows = Math.ceil(chunks / cols)
  function drawCity(X, Z, s, px, pz, span) {
    const big = box.classList.contains('big'), near = (x, z, m = 24) => Math.abs(x - px) < span / 2 + m && Math.abs(z - pz) < span / 2 + m
    const rect = (x, z, w, d, fill) => { g.fillStyle = fill; g.fillRect(X(x), Z(z), w * s, d * s) }
    g.fillStyle = '#74c955'; g.fillRect(0, 0, 200, 200)
    const from = v => Math.floor((v - span / 2) / 24) * 24
    for (let x = from(px); x < px + span / 2; x += 24) rect(x, pz - span, 6, span * 2, '#4a5175')            // roads
    for (let z = from(pz); z < pz + span / 2; z += 24) rect(px - span, z, span * 2, 6, '#4a5175')
    const house = (x, z, w, d, wall, roof) => {                                       // a building seen from above
      rect(x + 1.5, z + 2, w, d, 'rgba(20,16,60,.3)'); rect(x, z, w, d, wall); rect(x + 2, z + 2, w - 4, d - 4, roof)
    }
    const { towers, lot } = mapCity(), hex = n => '#' + n.toString(16).padStart(6, '0')
    if (lot) for (let j = Math.floor((pz - span / 2) / 24) - 1; j <= (pz + span / 2) / 24; j++) for (let i = Math.floor((px - span / 2) / 24) - 1; i <= (px + span / 2) / 24; i++) {
      const l = lot(i, j); if (l) { rect(l.x, l.z, l.size, l.size, '#b9e59b'); g.globalAlpha = .38; rect(l.x + 1, l.z + 1, l.size - 2, l.size - 2, l.roof); g.globalAlpha = 1 }
    }
    for (const t of towers) if (near(t.x, t.z)) house(t.x, t.z, t.w, t.d, hex(t.wall), hex(t.roof))
    const pill = (text, x, y, fill, ink, size) => {
      g.font = `800 ${size}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
      const w = g.measureText(text).width + size
      x = Math.max(w / 2 + 2, Math.min(198 - w / 2, x))
      g.fillStyle = fill; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.roundRect(x - w / 2, y - size * .8, w, size * 1.6, size * .8); g.fill(); g.stroke()
      g.fillStyle = ink; g.fillText(text, x, y + .3); g.textBaseline = 'alphabetic'
    }
    // places: gold once you have found them; coins and billboards stay a "?" until then
    hits = []
    for (const p of places()) {
      if (!near(p.x, p.z)) continue
      const x = X(p.x), z = Z(p.z), got = found.has(p.id); hits.push({ u: x, v: z, place: p })
      if (p.kind === 'tool') {
        if (big) pill(p.name, x, z + (p.name.includes('BBLX') ? -9 : p.name === 'DeFi Tools' || p.name === 'NFT Card Hunt' ? 7 : -4), got ? '#ffe98a' : '#ffffff', INK, 5)
        else { g.fillStyle = got ? '#ffe98a' : '#fff'; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc(x, z, 3.5, 0, 7); g.fill(); g.stroke() }
      } else if (p.kind === 'ad') pill(got ? String(p.n) : '?', x, z, '#14203c', '#ffe98a', big ? 4.5 : 6)
      else pill(got ? p.name : '?', x, z, got ? '#ffc233' : '#ffffff', INK, big ? 5 : 6)
    }
  }
  function draw() {
    box.style.visibility = away?.() ? 'hidden' : ''
    if (away?.()) return
    if (box.classList.contains('min') || !tgt) return
    const reach = city && box.classList.contains('big') ? Math.max(0, ...takenLots().map(l => Math.max(Math.abs(l.x - cam.position.x), Math.abs(l.z - cam.position.z)))) : 0
    const S = 200, span = city ? box.classList.contains('big') ? Math.min(1100, Math.max(600, reach * 2 + 60)) : 220 : SPAN, s = S / span, px = cam.position.x, pz = cam.position.z
    g.setTransform(canvas.width / S, 0, 0, canvas.width / S, 0, 0)
    const X = x => S / 2 + (x - px) * s, Z = z => S / 2 + (z - pz) * s
    g.fillStyle = BG; g.fillRect(0, 0, S, S)
    g.strokeStyle = EDGE; g.lineWidth = 1                         // chunk borders, very light, for a sense of scale
    if (city) drawCity(X, Z, s, px, pz, span)
    else for (let i = 0; i < chunks; i++) { const [x, z] = origin(i); if (Math.abs(x + W / 2 - px) < SPAN + W && Math.abs(z + H / 2 - pz) < SPAN + H) g.strokeRect(X(x) + .5, Z(z) + .5, W * s, H * s) }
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
    if (!city && inMap(bx, bz)) { icon(bx, bz, 'bunker'); g.fillStyle = INK; g.font = '600 11px Inter, sans-serif'; g.textAlign = 'center'; if (!city) g.fillText('Bunker', bx, bz + 18) }
    else if (!city && tgt.kind === 'bunker') edge(bx, bz, 'bunker')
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
    if (city && tgt.kind === 'none') { const all = places(); q('#navT').textContent = 'Block City'; q('#navD').textContent = box.classList.contains('big') ? `· found ${all.filter(p => found.has(p.id)).length}/${all.length} · click a place` : '· M to open' }
    q('#navH').textContent = city && tgt.kind === 'none' ? '' : !tgt.here && Math.hypot(tgt.x - px, tgt.z - pz) < 7 && tgt.kind === 'bunker' ? matchMedia('(pointer: coarse)').matches ? 'Tap FIX at the door to go down.' : 'Press E at the door to go down.' : tgt.hint || ''
  }
  return { update, draw, get target() { return tgt }, get route() { return route } }
}
