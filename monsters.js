// Glitches: small bugs that hop around the world. Shoot them (click, F, or SHOOT on a phone) to clear them.
// They never hurt the player. Each cleared glitch bursts into pixels.
import * as THREE from 'three'

const PHONE = matchMedia('(pointer: coarse)').matches
const MAX = PHONE ? 14 : 36, SIZE = 1.4

function faceTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d')
  g.fillStyle = '#ff3d7f'; g.fillRect(0, 0, 16, 16)
  g.fillStyle = '#c4135a'; for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15], [3, 12], [12, 2], [7, 14]]) g.fillRect(x, y, 1, 1)
  g.fillStyle = '#fff'; g.fillRect(3, 4, 4, 4); g.fillRect(9, 4, 4, 4)
  g.fillStyle = '#1E1650'; g.fillRect(5, 5, 2, 2); g.fillRect(11, 5, 2, 2); g.fillRect(4, 10, 8, 2); g.fillRect(4, 9, 1, 1); g.fillRect(11, 9, 1, 1)
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t
}

export function startMonsters({ scene, cam, ground, hero, view, face, onClear }) {
  const body = new THREE.BoxGeometry(1, 1, 1), side = new THREE.MeshLambertMaterial({ color: 0xff3d7f })
  const front = new THREE.MeshLambertMaterial({ map: faceTexture() })
  const mats = [side, side, side, side, front, side]          // +z face carries the eyes
  const legGeo = new THREE.BoxGeometry(.22, .3, .22), legMat = new THREE.MeshLambertMaterial({ color: 0x1E1650 })
  const shotGeo = new THREE.BoxGeometry(.4, .4, .4), shotMat = new THREE.MeshBasicMaterial({ color: 0xFFE98A })
  const bitGeo = new THREE.BoxGeometry(.2, .2, .2)
  const bitMats = [0xff3d7f, 0xFFE98A, 0xffffff, 0x9b8cff].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true }))
  const bugs = [], shots = [], bits = []
  let spawnIn = 0, cleared = 0

  function spawn(x, z) {
    const a = Math.random() * Math.PI * 2, r = 22 + Math.random() * 30
    x ??= cam.position.x + Math.cos(a) * r; z ??= cam.position.z + Math.sin(a) * r
    if (ground(x, z) <= 1.7 || ground(x, z) > 40) return                            // outside the world
    const g = new THREE.Group(), m = new THREE.Mesh(body, mats); m.position.y = .75; g.add(m)
    for (const s of [-.25, .25]) { const l = new THREE.Mesh(legGeo, legMat); l.position.set(s, .15, 0); g.add(l) }
    g.position.set(x, ground(x, z) - 1.7, z); g.scale.setScalar(.01); scene.add(g)
    bugs.push({ g, m, vy: 0, hop: Math.random() * 2, dir: Math.random() * 6.28, born: 0 })
  }

  // ---- Aiming -------------------------------------------------------------------------------
  // The crosshair is the centre of the screen, so the aim ray starts where the picture is drawn from
  // (view(): over the right shoulder in third person) and runs along the camera's forward direction.
  // Everything between the camera and the hero is skipped, so the hero's own body never blocks it.
  const RANGE = 90
  const solid = q => q.y < 0 || q.y < ground(q.x, q.z) - 1.7          // inside a block (or under the world)
  function rayBug(o, d, maxT) {                                       // first glitch box the ray enters
    let best = maxT, who = null
    for (const u of bugs) {
      const c = u.g.position, s = .5 * SIZE * Math.min(1, u.born * 3), lo = [c.x - s, c.y, c.z - s], hi = [c.x + s, c.y + 1.15 * SIZE, c.z + s]
      let t0 = 0, t1 = best
      for (const [k, i] of [['x', 0], ['y', 1], ['z', 2]]) {
        const inv = 1 / (d[k] || 1e-9); let a = (lo[i] - o[k]) * inv, b = (hi[i] - o[k]) * inv
        if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b)
      }
      if (t0 <= t1 && t0 < best) { best = t0; who = u }
    }
    return { t: best, who }
  }
  function rayBlock(o, d, t0, maxT) {                                 // first block the ray enters
    const q = new THREE.Vector3()
    for (let t = t0; t < maxT; t += .04) { q.copy(o).addScaledVector(d, t); if (solid(q)) return t }
    return maxT
  }
  function aimPoint() {
    const o = view(), d = cam.getWorldDirection(new THREE.Vector3())
    const skip = hero().visible ? Math.max(0, cam.position.clone().sub(o).dot(d)) : 0
    const tb = rayBlock(o, d, skip, RANGE), hb = rayBug(o.clone().addScaledVector(d, skip), d, tb - skip)
    const t = hb.who ? skip + hb.t : tb
    return { o, d, point: o.clone().addScaledVector(d, t), what: hb.who ? 'glitch' : t < RANGE ? 'block' : 'range' }
  }
  // Point the hero (and the gun arm) at the aim point. The shoulder is off to the side, so solve twice.
  let aimUntil = 0, recoil = 0, flashT = 0, clock = 0, queued = 0, aimNow = null
  function poseTo(p) {
    const h = hero(), u = h.userData, sh = new THREE.Vector3()
    for (let i = 0; i < 2; i++) {
      u.arms[0].top.getWorldPosition(sh)
      face(Math.atan2(p.x - sh.x, p.z - sh.z)); h.updateMatrixWorld(true)
    }
    u.arms[0].top.getWorldPosition(sh)
    const v = p.clone().sub(sh)
    u.aim = { pitch: Math.atan2(v.y, Math.hypot(v.x, v.z)), recoil }
  }
  function shoot() {
    aimUntil = clock + 1.2
    if (hero().visible && hero().userData.aimW < .9) { queued = 1; return }   // raise the arm first, then fire
    fire()
  }
  function fire() {
    queued = 0; const h = hero(), a = aimPoint(); aimNow = a
    let from
    if (h.visible) { poseTo(a.point); h.updateMatrixWorld(true); from = h.userData.muzzle.getWorldPosition(new THREE.Vector3()) }
    else from = cam.position.clone().add(new THREE.Vector3(0, -.25, 0))
    const dir = a.point.clone().sub(from).normalize()
    const s = new THREE.Mesh(shotGeo, shotMat); s.position.copy(from); scene.add(s)
    shots.push({ s, v: dir.multiplyScalar(70), left: from.distanceTo(a.point) + 2 })
    recoil = 1; flashT = .06
    if (debug) drawDebug(a, from)
  }
  // Debug: ` (backquote) or ?debug in the address shows the camera ray (red) and the muzzle ray (yellow).
  let debug = /[?&]debug\b/.test(location.search), lines = null
  addEventListener('keydown', e => { if (e.code === 'Backquote') { debug = !debug; if (!debug && lines) { scene.remove(lines); lines = null } } })
  function drawDebug(a, from) {
    if (lines) scene.remove(lines)
    const g = new THREE.BufferGeometry().setFromPoints([a.o, a.point, from, a.point])
    g.setAttribute('color', new THREE.Float32BufferAttribute([1, .2, .2, 1, .2, .2, 1, .9, .3, 1, .9, .3], 3))
    lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false })); lines.renderOrder = 9; scene.add(lines)
  }

  function puff(p) {          // a small spark where a shot hits a block
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(bitGeo, bitMats[1]); b.position.copy(p); b.scale.setScalar(.6)
      bits.push({ b, v: new THREE.Vector3(Math.random() - .5, Math.random() + .2, Math.random() - .5).multiplyScalar(4), life: .35 }); scene.add(b)
    }
  }
  function burst(p) {
    for (let i = 0; i < 16; i++) {
      const b = new THREE.Mesh(bitGeo, bitMats[i % bitMats.length]); b.position.copy(p)
      bits.push({ b, v: new THREE.Vector3(Math.random() - .5, Math.random() * .9 + .3, Math.random() - .5).multiplyScalar(9), life: .8 }); scene.add(b)
    }
  }

  function update(dt) {
    clock += dt; const h = hero(), u = h.userData
    recoil = Math.max(0, recoil - dt * 9); flashT -= dt
    if (u.flash) u.flash.visible = flashT > 0 && h.visible
    if (h.visible && clock < aimUntil) { poseTo(aimPoint().point); if (queued && u.aimW > .9) fire() }
    else { u.aim = null; if (queued) fire() }
    const p = cam.position, eye = view()
    if ((spawnIn -= dt) <= 0 && bugs.length < MAX) { spawn(); spawnIn = .25 }
    for (let i = bugs.length - 1; i >= 0; i--) {
      const u = bugs[i], g = u.g; u.born += dt
      if (u.hold) { g.scale.setScalar(SIZE); continue }
      g.scale.setScalar(Math.min(1, u.born * 3) * SIZE)
      const dx = p.x - g.position.x, dz = p.z - g.position.z, dist = Math.hypot(dx, dz)
      if (dist > 70) { scene.remove(g); bugs.splice(i, 1); continue }  // too far: let a new one appear nearby
      // they never come after you: they wander, and turn away if their walk brings them close. To hunt one, walk up to it.
      if (dist < 10) u.dir = Math.atan2(-dx, -dz); else u.dir += (Math.random() - .5) * dt * 2
      const sp = dist < 5 ? 0 : 1.2                                   // right beside you they hold still, easy to shoot
      const nx = g.position.x + Math.sin(u.dir) * sp * dt, nz = g.position.z + Math.cos(u.dir) * sp * dt
      const floor = ground(nx, nz) - 1.7
      if (floor > 0 && floor - g.position.y < 1.2) { g.position.x = nx; g.position.z = nz } else u.dir += 1.5
      // hop
      u.hop -= dt
      if (u.hop <= 0 && g.position.y <= ground(g.position.x, g.position.z) - 1.7 + .01) { u.vy = 5.5; u.hop = .6 + Math.random() * .8 }
      u.vy -= 20 * dt; g.position.y += u.vy * dt
      const f = ground(g.position.x, g.position.z) - 1.7
      if (g.position.y < f) { g.position.y = f; u.vy = 0 }
      g.rotation.y = u.dir
      g.visible = g.position.distanceTo(eye) > 2.6 * SIZE      // never fill the screen when one hops right by the camera
      const squash = u.vy === 0 ? 1 + Math.sin(u.born * 9) * .05 : 1.08
      u.m.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash))
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      // Move in small steps: the first glitch or block on the way is what gets hit.
      const s = shots[i], step = s.v.length() * dt, dir = s.v.clone().normalize()
      const hb = rayBug(s.s.position, dir, Math.min(step, s.left))
      const tb = rayBlock(s.s.position, dir, 0, Math.min(step, s.left))
      s.s.rotation.x += dt * 12; s.s.rotation.y += dt * 9
      if (hb.who && hb.t <= tb) {
        const g = hb.who.g; burst(g.position.clone().add(new THREE.Vector3(0, .8, 0))); scene.remove(g); bugs.splice(bugs.indexOf(hb.who), 1)
        cleared++; onClear?.(cleared); scene.remove(s.s); shots.splice(i, 1); continue
      }
      if (tb < Math.min(step, s.left)) { puff(s.s.position.clone().addScaledVector(dir, tb)); scene.remove(s.s); shots.splice(i, 1); continue }
      s.s.position.addScaledVector(dir, step); s.left -= step
      if (s.left <= 0) { scene.remove(s.s); shots.splice(i, 1) }
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.v.y -= 22 * dt; b.b.position.addScaledVector(b.v, dt); b.life -= dt; b.b.scale.setScalar(Math.max(.01, b.life / .8))
      if (b.life <= 0) { scene.remove(b.b); bits.splice(i, 1) }
    }
  }
  return { update, shoot, aimPoint, get last() { return aimNow }, get debug() { return debug }, set debug(v) { debug = v }, get count() { return bugs.length }, get cleared() { return cleared }, get list() { return bugs }, spawnAt(x, z, y) { const n = bugs.length; spawn(x, z); const u = bugs.length > n ? bugs.at(-1) : null; if (u) { u.g.position.set(x, y ?? ground(x, z) - 1.7, z); u.born = 1; u.hold = true } return u } }
}
