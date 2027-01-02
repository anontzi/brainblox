// Brainblox V2 look: sky, sunlight and soft shadows, shaded byte blocks, rivers in the gaps between chunks, wooden
// bridges, trees on the banks, and swimming. It only changes how the world looks and what lies in the gaps:
// one block is still one byte, nothing is ever drawn on a byte cell, and the same model always builds the same world.
// The game logic (missions, repair, glitches, bunker, chat, XP) is the same as in the classic look.
import * as THREE from 'three'
import { onlineCity, cityUpdate, addCity, cityGround } from './city.js'
import { night, nightAt, utcHour, setNight } from './nightlight.js'

// Which look to use: ?look=classic|high|lite, else the saved choice, else High on a computer and Lite on a phone.
export function chooseLook() {
  const q = new URLSearchParams(location.search).get('look')
  let v = ['classic', 'high', 'lite'].includes(q) ? q : null
  try { v ??= localStorage.getItem('brainblox-quality') || localStorage.getItem('brainblox-look') } catch {}
  // Auto (nothing chosen): a computer that ran High badly before starts in Lite
  try { if (!['classic', 'high', 'lite'].includes(v) && localStorage.getItem('brainblox-quality-auto')) v = 'lite' } catch {}
  if (!['classic', 'high', 'lite'].includes(v)) v = matchMedia('(pointer: coarse)').matches ? 'lite' : 'high'
  // Online City is built in the V2 look
  try { if (v === 'classic' && localStorage.getItem('brainblox-hunt-mode') === 'city') v = 'high' } catch {}
  return v
}
export function saveLook(v) { try { localStorage.setItem('brainblox-look', v) } catch {} }

export const WATER_Y = .72                    // water surface
export const SWIM_EYE = WATER_Y + .62           // eye height while swimming: the (scaled) hero's shoulders at the surface

export function startV2({ scene, renderer, cam, W, H, GAP, cols, chunks, CHUNK, data, indexAt, height, pal, quality }) {
  let HIGH = quality === 'high'   // can be switched while playing (setHigh)
  const rows = Math.ceil(chunks / cols)
  const SX = W + GAP, SZ = H + GAP

  // ---- renderer, light, sky --------------------------------------------------------------------------------------
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.2
  renderer.setPixelRatio(Math.min(devicePixelRatio, HIGH ? 1.5 : 1))
  renderer.shadowMap.enabled = HIGH; renderer.shadowMap.type = THREE.PCFShadowMap
  const HORIZON = new THREE.Color(0xffdcc4), ZENITH = new THREE.Color(0x3f74d6)
  scene.background = HORIZON.clone(); scene.fog = new THREE.Fog(HORIZON, 260, 1500)
  const sunDir = new THREE.Vector3(.5, .62, -.6).normalize()
  const hemi = new THREE.HemisphereLight(0xdfe6ff, 0x8a7f9c, 1.35); scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xffefd6, 2.6); scene.add(sun, sun.target)
  sun.castShadow = HIGH; sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 320 })
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 3
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { zen: { value: ZENITH }, hor: { value: HORIZON }, sun: { value: sunDir }, dark: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 zen, hor, sun; uniform float dark; varying vec3 vD;
      void main(){ float h = clamp(vD.y, 0., 1.); vec3 c = mix(hor, zen, pow(h, .55));
        float s = max(dot(vD, sun), 0.); c += mix(vec3(1., .9, .75), vec3(.55, .65, .9), dark) * (pow(s, mix(600., 2400., dark)) * 2. + pow(s, 12.) * mix(.18, .06, dark));
        vec3 g = floor(vD * 220.); float star = fract(sin(dot(g, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        c += vec3(step(.9975, star)) * dark * smoothstep(.04, .3, vD.y) * .8;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }))
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky)
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, oct: { value: HIGH ? 5 : 3 }, dark: { value: 0 } },
    vertexShader: 'varying vec2 vU; varying float vR; void main(){ vec4 w = modelMatrix * vec4(position,1.); vU = w.xz; vR = length(position.xy); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float t, dark; uniform int oct; varying vec2 vU; varying float vR;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 p = vU / 260. + vec2(t * .012, t * .004); float v = 0., a = .5;
        for (int i = 0; i < 6; i++) { if (i >= oct) break; v += a * n(p); p *= 2.03; a *= .5; }
        float c = smoothstep(.52, .78, v) * (1. - smoothstep(900., 1900., vR));
        gl_FragColor = vec4(mix(vec3(1.), vec3(.09, .11, .22), dark), c * mix(.85, .5, dark)); }`,
  }))
  clouds.rotation.x = Math.PI / 2; clouds.position.y = 220; scene.add(clouds)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000), new THREE.MeshStandardMaterial({ color: 0x9c96b8, roughness: 1 }))
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.3; floor.receiveShadow = true; scene.add(floor)

  // ---- the gaps: banks, rivers, bridges ---------------------------------------------------------------------------
  // A gap is 6 cells wide: a bank cell, 4 cells of river, a bank cell. Gaps only run between two chunks that exist.
  const hasRight = i => i % cols < cols - 1 && i + 1 < chunks
  const hasBelow = i => i + cols < chunks
  const seed = i => data[i * CHUNK] ?? 0
  // Bridges: 3 cells wide, about every 56 cells, placed from the chunk's first byte.
  const bridgesV = i => { const out = []; for (let z = 18 + seed(i) % 14; z < H - 6; z += 56) out.push(z); return out }   // along a vertical gap (local z)
  const bridgesH = i => { const out = []; for (let x = 18 + (seed(i) * 7) % 14; x < W - 6; x += 56) out.push(x); return out } // along a horizontal gap (local x)
  const bV = [], bH = []
  for (let i = 0; i < chunks; i++) { bV[i] = hasRight(i) ? bridgesV(i) : []; bH[i] = hasBelow(i) ? bridgesH(i) : [] }

  // What a world cell is in a gap: 'bank', 'water' or 'bridge'; null for byte cells and outside the world.
  const open = onlineCity()                   // Online City: no byte world, rivers, bridges or trees
  function cell(x, z) {
    if (open) return null
    if (x < 0 || z < 0) return null
    const cx = Math.floor(x / SX), cz = Math.floor(z / SZ); if (cx >= cols || cz >= rows) return null
    const i = cz * cols + cx; if (i >= chunks) return null
    const lx = x - cx * SX, lz = z - cz * SZ, inV = lx >= W, inH = lz >= H
    if (!inV && !inH) return null
    if (inV && !hasRight(i)) return null
    if (inH && !hasBelow(i)) return null
    if (inV && inH && i + cols + 1 >= chunks) return null
    const gx = lx - W, gz = lz - H
    if (inV && !inH && bV[i].some(b => Math.abs(lz - b) <= 1)) return 'bridge'
    if (inH && !inV && bH[i].some(b => Math.abs(lx - b) <= 1)) return 'bridge'
    const river = (inV && gx >= 1 && gx <= 4) || (inH && gz >= 1 && gz <= 4)
    return river ? 'water' : 'bank'
  }
  // Height to stand on. Byte cells keep their own height; banks and bridge decks are level with the lowest blocks.
  function ground(x, z) {
    const k = indexAt(x, z); if (k >= 0) return height(k)
    const city = cityGround(x, z); if (city !== null) return city
    if (open) return 1
    const c = cell(x, z); return c === 'bank' || c === 'bridge' ? 1 : 0
  }

  // ---- water: one plane per gap segment, animated in the shader -----------------------------------------------------
  const waterMat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, sun: { value: sunDir }, zen: { value: ZENITH }, hor: { value: HORIZON }, oct: { value: HIGH ? 4 : 2 } }]),
    vertexShader: `varying vec3 vW; varying vec2 vB;
      attribute vec2 bank;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vB = bank; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float t; uniform vec3 sun, zen, hor; uniform int oct; varying vec3 vW; varying vec2 vB;
      #include <fog_pars_fragment>
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float wav(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { if (i >= oct) break; v += a * n(p); p = p * 2.1 + vec2(1.7, 9.2); a *= .5; } return v; }
      void main(){
        vec2 p = vW.xz * .9 + vec2(-t * .35, -t * .45);
        float e = .06, w0 = wav(p), wx = wav(p + vec2(e, 0.)), wz = wav(p + vec2(0., e));
        vec3 N = normalize(vec3((w0 - wx) * 2.2, 1., (w0 - wz) * 2.2));
        vec3 V = normalize(cameraPosition - vW), R = reflect(-V, N);
        float fr = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
        vec3 skyc = mix(hor, zen, pow(clamp(R.y, 0., 1.), .55));
        float d = min(vB.x, vB.y);                                   // distance to the nearest bank, in cells
        vec3 deep = vec3(.06, .19, .34), shallow = vec3(.16, .45, .52);
        vec3 col = mix(shallow, deep, smoothstep(.2, 2., d));
        col = mix(col, skyc, fr * .85) + vec3(1., .93, .8) * pow(max(dot(R, sun), 0.), 240.) * 3.;
        float foamN = wav(vW.xz * 2.4 + vec2(t * .3, -t * .8));
        col = mix(col, vec3(.95, .97, 1.), (1. - smoothstep(.1, .7, d)) * smoothstep(.35, .6, foamN + .25) * .85);
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  // Each plane carries, per corner, its distance to the two banks across the river, so the shader can shade the edges.
  function waterPlane(x0, z0, x1, z1, across) {   // across: 'x' if the river runs along z (vertical gap), else 'z'
    const g = new THREE.BufferGeometry(), y = WATER_Y
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z0, x0, y, z1, x1, y, z1], 3))
    const wa = across === 'x' ? x1 - x0 : z1 - z0
    const b = across === 'x' ? [0, wa, wa, 0, 0, wa, wa, 0] : [0, wa, 0, wa, wa, 0, wa, 0]
    g.setAttribute('bank', new THREE.Float32BufferAttribute(b, 2)); g.setIndex([0, 2, 1, 1, 2, 3])
    const m = new THREE.Mesh(g, waterMat); m.frustumCulled = false; scene.add(m)
  }
  const grassFar = new THREE.MeshStandardMaterial({ color: 0x5c8f3c, roughness: .95 })
  const bankStrip = (x0, z0, x1, z1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), grassFar); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, .995, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m) }
  for (let i = 0; !open && i < chunks; i++) {
    const ox = (i % cols) * SX, oz = Math.floor(i / cols) * SZ
    if (hasRight(i)) { waterPlane(ox + W + 1, oz, ox + W + 5, oz + H, 'x'); bankStrip(ox + W, oz, ox + W + 1, oz + H); bankStrip(ox + W + 5, oz, ox + W + 6, oz + H) }
    if (hasBelow(i)) { waterPlane(ox, oz + H + 1, ox + W, oz + H + 5, 'z'); bankStrip(ox, oz + H, ox + W, oz + H + 1); bankStrip(ox, oz + H + 5, ox + W, oz + H + 6) }
    if (hasRight(i) && hasBelow(i) && i + cols + 1 < chunks) waterPlane(ox + W + 1, oz + H + 1, ox + W + 5, oz + H + 5, 'x')
  }
  // River bed under the water, so it reads as deep from any angle.
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x2b3550, roughness: 1 })

  // ---- byte blocks: one instance per column, rim / texture / contact shadow in the shader ----------------------------
  const BLOCK = {
    vert: ['#include <common>', `#include <common>
      attribute float aH; attribute vec4 aNb; varying vec3 vLoc; varying vec3 vON; varying vec4 vNb; varying float vH;`],
    vert2: ['#include <begin_vertex>', `#include <begin_vertex>
      vLoc = vec3(position.x, position.y * aH, position.z); vON = normal; vNb = aNb; vH = aH;`],
    frag: ['#include <common>', `#include <common>
      varying vec3 vLoc; varying vec3 vON; varying vec4 vNb; varying float vH;
      float hh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`],
    frag2: ['#include <color_fragment>', `#include <color_fragment>
      {
        float ao = 1., bev = 1., e;
        if (vON.y > .5) {                     // top: the byte's colour; only the rim and shadowed edges change
          vec2 p = vLoc.xz;
          ao *= 1. - .3 * clamp(vNb.x - vH, 0., 1.) * (1. - smoothstep(0., .45, .5 - p.x));
          ao *= 1. - .3 * clamp(vNb.y - vH, 0., 1.) * (1. - smoothstep(0., .45, p.x + .5));
          ao *= 1. - .3 * clamp(vNb.z - vH, 0., 1.) * (1. - smoothstep(0., .45, .5 - p.y));
          ao *= 1. - .3 * clamp(vNb.w - vH, 0., 1.) * (1. - smoothstep(0., .45, p.y + .5));
          e = .5 - max(abs(p.x), abs(p.y)); bev = mix(.68, 1., smoothstep(0., .11, e)) + .16 * smoothstep(.06, .11, e) * (1. - smoothstep(.11, .2, e));
        } else if (vON.y < -.5) { bev = .7; }
        else {                                // sides: darker where they meet the neighbour's top, a seam per block
          float hn = vON.x > .5 ? vNb.x : vON.x < -.5 ? vNb.y : vON.z > .5 ? vNb.z : vNb.w;
          ao *= mix(.5, 1., smoothstep(hn, hn + .65, vLoc.y));
          float u = abs(vON.x) > .5 ? vLoc.z : vLoc.x, fv = fract(vLoc.y - .0001);
          e = min(.5 - abs(u), min(fv, 1. - fv)); bev = mix(.66, 1., smoothstep(0., .12, e)) + .12 * smoothstep(.07, .12, e) * (1. - smoothstep(.12, .2, e));
        }
        vec3 cell = floor(vec3(vLoc.x, fract(vLoc.y), vLoc.z) * 8.);
        diffuseColor.rgb *= ao * bev * (.975 + .05 * hh(cell + floor(vLoc.y)));
      }`],
  }
  const patch = (mat, s) => { mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace(...s.vert).replace(...s.vert2); sh.fragmentShader = sh.fragmentShader.replace(...s.frag).replace(...s.frag2) } }
  const NEAR = 64, MAXC = (NEAR * 2) ** 2
  function columnMesh(mat, max) {
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0)
    g.setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(max), 1))
    g.setAttribute('aNb', new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4))
    const m = new THREE.InstancedMesh(g, mat, max); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); return m
  }
  const blockMat = new THREE.MeshStandardMaterial({ roughness: .82, metalness: 0 }); patch(blockMat, BLOCK)
  const blocks = columnMesh(blockMat, MAXC)
  const grassMat = new THREE.MeshStandardMaterial({ roughness: .95 })
  patch(grassMat, { ...BLOCK, frag2: ['#include <color_fragment>', `#include <color_fragment>
    { vec3 cell = floor(vec3(vLoc.x, fract(vLoc.y), vLoc.z) * 8.);
      float top = step(.5, vON.y), side = 1. - top - step(.5, -vON.y), y = vLoc.y;
      vec3 c = top > .5 || y > .78 ? vec3(.32, .55, .22) : vec3(.42, .3, .2);
      c *= .9 + .2 * hh(cell + floor(y * 8.));
      if (side > .5) c *= mix(.6, 1., smoothstep(0., .5, y));
      diffuseColor.rgb = c; }`] })
  const banks = columnMesh(grassMat, 9000)
  const beds = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .4, 1), bedMat, 16000); beds.count = 0; beds.frustumCulled = false; scene.add(beds)

  // ---- bridges and trees near the player (instanced, rebuilt as the player moves) -----------------------------------
  const grain = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d')
    g.fillStyle = '#b27a44'; g.fillRect(0, 0, 64, 64)
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(${90 + i % 3 * 20},${55 + i % 4 * 6},30,${.18 + (i % 5) * .05})`; g.lineWidth = 1 + (i % 3); g.beginPath(); const y = (i * 37) % 64; g.moveTo(0, y); g.bezierCurveTo(20, y + 3, 44, y - 3, 64, y + 1); g.stroke() }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t })()
  const wood = new THREE.MeshStandardMaterial({ map: grain, roughness: .8 })
  const woodDark = new THREE.MeshStandardMaterial({ map: grain, color: 0x8a6a4c, roughness: .85 })
  const inst = (geo, mat, max, shadow = true) => { const m = new THREE.InstancedMesh(geo, mat, max); m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m }
  const unit = new THREE.BoxGeometry(1, 1, 1)
  const planks = inst(unit, wood, 3000), beams = inst(unit, woodDark, 3000)
  const trunks = inst(unit, new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: .9 }), 600)
  const leaves = inst(unit, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85 }), 1800)
  const LEAF = [0xf7a8c4, 0x4f9a40, 0xffc1d6].map(c => new THREE.Color(c))
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3()
  const put = (mesh, x, y, z, w, h, d) => { if (mesh.count >= mesh.instanceMatrix.count) return -1; mesh.setMatrixAt(mesh.count, m4.compose(v3.set(x, y, z), q, s3.set(w, h, d))); return mesh.count++ }

  function bridge(x0, z0, len, along) {   // along 'z': deck spans x0..x0+len at z centre z0 (vertical gap); 'x': spans z
    const P = (a, b) => along === 'z' ? [a, b] : [b, a]      // a: across the river, b: along it
    const BW = 3.4
    for (let a = .15; a < len - .1; a += .34) { const [x, z] = P(x0 + a + .15, z0); const [w, d] = P(.3, BW); put(planks, x, .98, z, w, .12, d) }
    for (const s of [-1, 1]) {
      { const [x, z] = P(x0 + len / 2, z0 + s * 1.1); const [w, d] = P(len, .24); put(beams, x, .77, z, w, .22, d) }
      for (const a of [.2, len - .2]) { const [x, z] = P(x0 + a, z0 + s * 1.55); put(beams, x, 1.5, z, .28, 1.3, .28) }
      for (const a of [2, 4]) { const [x, z] = P(x0 + a, z0 + s * 1.55); put(beams, x, .3, z, .26, 2.6, .26) }
      { const [x, z] = P(x0 + len / 2, z0 + s * 1.55); const [w, d] = P(len, .2); put(planks, x, 2, z, w, .14, d) }
      { const [x, z] = P(x0 + len / 2, z0 + s * 1.55); const [w, d] = P(len, .12); put(planks, x, 1.5, z, w, .1, d) }
    }
  }
  // A tree on a bank cell. Its crown leans over the river (dx, dz), so it never covers a byte cell.
  function tree(x, z, b, dx, dz) {
    const th = 2.6 + (b % 3) * .6
    put(trunks, x, 1 + th / 2, z, .45, th, .45)
    for (const [w, h, y] of [[2.2, .9, th - .3], [1.8, .9, th + .55], [1.1, .7, th + 1.4]]) {
      const o = w / 2 - .5, n = put(leaves, x + dx * o, 1 + y + h / 2, z + dz * o, w, h, w); if (n >= 0) leaves.setColorAt(n, LEAF[b % 3])
    }
  }

  // Rebuild everything within reach of the player: block columns, bank columns, river bed, bridges, trees.
  let builtX = 1e9, builtZ = 1e9
  function build(px, pz, force) {
    if (!force && Math.abs(px - builtX) < 8 && Math.abs(pz - builtZ) < 8) return
    builtX = px; builtZ = pz
    let n = 0, nb = 0, nr = 0
    const aH = blocks.geometry.attributes.aH.array, aN = blocks.geometry.attributes.aNb.array
    const bHa = banks.geometry.attributes.aH.array, bNa = banks.geometry.attributes.aNb.array
    for (let z = pz - NEAR; z < pz + NEAR; z++) for (let x = px - NEAR; x < px + NEAR; x++) {
      const k = indexAt(x, z)
      if (k >= 0) {
        if (n >= MAXC) continue
        const h = height(k); aH[n] = h
        aN[n * 4] = ground(x + 1, z); aN[n * 4 + 1] = ground(x - 1, z); aN[n * 4 + 2] = ground(x, z + 1); aN[n * 4 + 3] = ground(x, z - 1)
        blocks.setMatrixAt(n, m4.makeScale(1, h, 1).setPosition(x + .5, 0, z + .5)); blocks.setColorAt(n, pal[data[k]]); n++
        continue
      }
      const c = cell(x, z); if (!c) continue
      if (c === 'bank' && nb < banks.instanceMatrix.count) {
        bHa[nb] = 1; bNa.fill(1, nb * 4, nb * 4 + 4)
        banks.setMatrixAt(nb, m4.makeTranslation(x + .5, 0, z + .5)); nb++
      } else if (nr < beds.instanceMatrix.count) { beds.setMatrixAt(nr, m4.makeTranslation(x + .5, -1.4, z + .5)); nr++ }
    }
    blocks.count = n; blocks.instanceMatrix.needsUpdate = true; if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true
    blocks.geometry.attributes.aH.needsUpdate = blocks.geometry.attributes.aNb.needsUpdate = true
    banks.count = nb; banks.instanceMatrix.needsUpdate = true; banks.geometry.attributes.aH.needsUpdate = banks.geometry.attributes.aNb.needsUpdate = true
    beds.count = nr; beds.instanceMatrix.needsUpdate = true
    // bridges and trees within 96 cells
    planks.count = beams.count = trunks.count = leaves.count = 0
    const R = 96, cx0 = Math.max(0, Math.floor((px - R) / SX)), cx1 = Math.min(cols - 1, Math.floor((px + R) / SX))
    const cz0 = Math.max(0, Math.floor((pz - R) / SZ)), cz1 = Math.min(rows - 1, Math.floor((pz + R) / SZ))
    for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) {
      const i = cz * cols + cx; if (open || i >= chunks) continue
      const ox = cx * SX, oz = cz * SZ
      for (const b of bV[i]) if (Math.abs(oz + b - pz) < R && Math.abs(ox + W - px) < R) bridge(ox + W, oz + b + .5, GAP, 'z')
      for (const b of bH[i]) if (Math.abs(ox + b - px) < R && Math.abs(oz + H - pz) < R) bridge(oz + H, ox + b + .5, GAP, 'x')
      // trees on the banks, from the byte on the land next to them; never at a bridge end
      if (hasRight(i)) for (let lz = 3; lz < H - 3; lz++) {
        const z = oz + lz; if (Math.abs(z - pz) > R || Math.abs(ox + W - px) > R) continue
        if (bV[i].some(b => Math.abs(lz - b) < 4)) continue
        const left = data[i * CHUNK + lz * W + W - 1], right = data[(i + 1) * CHUNK + lz * W]
        if ((left * 7 + lz) % 31 === 0) tree(ox + W + .5, z + .5, left, 1, 0)
        else if (right !== undefined && (right * 11 + lz) % 31 === 0) tree(ox + W + 5.5, z + .5, right, -1, 0)
      }
      if (hasBelow(i)) for (let lx = 3; lx < W - 3; lx++) {
        const x = ox + lx; if (Math.abs(x - px) > R || Math.abs(oz + H - pz) > R) continue
        if (bH[i].some(b => Math.abs(lx - b) < 4)) continue
        const top = data[i * CHUNK + (H - 1) * W + lx], below = data[(i + cols) * CHUNK + lx]
        if ((top * 13 + lx) % 31 === 0) tree(x + .5, oz + H + .5, top, 0, 1)
        else if (below !== undefined && (below * 5 + lx) % 31 === 0) tree(x + .5, oz + H + 5.5, below, 0, -1)
      }
    }
    for (const m of [planks, beams, trunks, leaves]) m.instanceMatrix.needsUpdate = true
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true
  }

  // ---- splashes -----------------------------------------------------------------------------------------------------
  const rings = [], ringGeo = new THREE.RingGeometry(.45, .62, 28); ringGeo.rotateX(-Math.PI / 2)
  function splash(x, z, big) {
    const r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false }))
    r.position.set(x, WATER_Y + .02, z); r.userData = { age: 0, life: big ? 1.4 : .9, grow: big ? 3.2 : 1.8 }; scene.add(r); rings.push(r)
  }

  // ---- the swim pose, blended over whatever animate() set ------------------------------------------------------------
  const mixTo = (o, key, v, w) => o[key] += (v - o[key]) * w
  function swimPose(hero, w, moving, t) {
    if (w < .01 || !hero?.userData?.pivot) return
    // While shooting, the body stays upright and the gun arm keeps its aim; only the legs keep kicking.
    const u = hero.userData, aimed = u.aimW || 0, flat = (moving ? 1.2 : .25) * (1 - aimed)
    mixTo(u.pivot.rotation, 'x', flat, w); mixTo(u.pivot.rotation, 'z', 0, w); mixTo(u.head.rotation, 'x', -flat * .85, w)
    const sp = moving ? 6.2 : 2.4
    u.arms.forEach((a, i) => {
      if (i === 0 && aimed > .05) return
      const ph = t * sp + i * Math.PI
      if (moving) { mixTo(a.top.rotation, 'x', -Math.PI + Math.sin(ph) * 1.6 - .2, w); mixTo(a.top.rotation, 'z', (i ? 1 : -1) * (.25 + .2 * Math.cos(ph)), w); mixTo(a.low.rotation, 'x', -.25 - .45 * Math.max(0, Math.cos(ph)), w) }
      else { mixTo(a.top.rotation, 'x', -.4 + Math.sin(ph) * .35, w); mixTo(a.top.rotation, 'z', (i ? 1 : -1) * (.9 + .25 * Math.sin(ph)), w); mixTo(a.low.rotation, 'x', -.5, w) }
    })
    u.legs.forEach((l, i) => { const ph = t * (moving ? 9 : 3) + i * Math.PI; mixTo(l.top.rotation, 'x', Math.sin(ph) * (moving ? .32 : .22) + (moving ? 0 : -.2), w); mixTo(l.low.rotation, 'x', .25 + .2 * Math.max(0, Math.sin(ph)), w) })
  }
  // Characters get materials that react to the sun, and cast shadows in High.
  function dress(hero) {
    hero.traverse(o => { if (o.isMesh) { o.castShadow = true; if (o.material.isMeshLambertMaterial) o.material = new THREE.MeshStandardMaterial({ color: o.material.color, map: o.material.map, roughness: .75 }) } })
  }

  addCity(scene, HIGH)

  // Online City only: day and night by the UTC clock
  const DAY = { hor: HORIZON.clone(), zen: ZENITH.clone(), sky: hemi.color.clone(), ground: hemi.groundColor.clone(), sun: sun.color.clone() }
  const NIGHT = { hor: new THREE.Color(0x2a2f63), zen: new THREE.Color(0x070b22), sky: new THREE.Color(0x8f9dff), ground: new THREE.Color(0x2a2446), sun: new THREE.Color(0xa9bcff) }
  let checked = -1
  function daylight() {
    if (!open || time - checked < 1 && checked >= 0) return
    checked = time
    const n = nightAt(utcHour())
    if (Math.abs(n - night.v) < .002) return
    setNight(n)
    HORIZON.lerpColors(DAY.hor, NIGHT.hor, n); ZENITH.lerpColors(DAY.zen, NIGHT.zen, n)
    scene.background.copy(HORIZON); scene.fog.color.copy(HORIZON)
    hemi.color.lerpColors(DAY.sky, NIGHT.sky, n); hemi.groundColor.lerpColors(DAY.ground, NIGHT.ground, n); hemi.intensity = 1.35 - .6 * n
    sun.color.lerpColors(DAY.sun, NIGHT.sun, n); sun.intensity = 2.6 - 1.9 * n
    sky.material.uniforms.dark.value = clouds.material.uniforms.dark.value = n
    renderer.toneMappingExposure = 1.2 - .1 * n
  }

  let time = 0
  function update(dt, p) {
    daylight()
    cityUpdate(p); time += dt; waterMat.uniforms.t.value = time; clouds.material.uniforms.t.value = time
    sky.position.copy(cam.position)
    if (HIGH) { sun.target.position.set(p.x, 0, p.z); sun.position.set(p.x + sunDir.x * 150, sunDir.y * 150, p.z + sunDir.z * 150) }
    else sun.position.copy(sunDir).multiplyScalar(150)
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i], u = r.userData; u.age += dt; const k = u.age / u.life
      r.scale.setScalar(1 + k * u.grow); r.material.opacity = .8 * (1 - k)
      if (k >= 1) { scene.remove(r); r.material.dispose(); rings.splice(i, 1) }
    }
  }

  // High or Lite while playing, with no reload: sharpness, shadows, block edges, cloud and water detail.
  function setHigh(on) {
    if (on === HIGH) return
    HIGH = on
    renderer.setPixelRatio(Math.min(devicePixelRatio, on ? 1.5 : 1)); renderer.setSize(innerWidth, innerHeight)
    renderer.shadowMap.enabled = on; sun.castShadow = on
    clouds.material.uniforms.oct.value = on ? 5 : 3; waterMat.uniforms.oct.value = on ? 4 : 2
    scene.traverse(o => { if (o.userData.block) o.geometry = o.userData.block[on ? 0 : 1]; for (const m of [].concat(o.material || [])) m.needsUpdate = true })
  }

  return { cell, ground, build, update, splash, swimPose, dress, time: () => time, quality, setHigh, high: () => HIGH }
}
