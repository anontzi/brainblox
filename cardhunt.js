// Card hunt: real graded trading cards (held as NFTs) hidden in the world, or an offline practice version with
// no real cards behind it. The player picks the mode once, on the start screen (see play.html / game.js).
//
// Real mode needs the internet the whole time: card positions are secret (never shipped in this open client), so
// they live on a small server that also locks a card the instant it is found, so two players can never both walk
// away with the same one. The server here is a local stand-in for testing (tools/cardhunt-server.mjs) — the real
// one is a Brainblox-run relayer, the same shape as the open relay.
//
// Offline mode never touches the network: the positions are made up on this device from the player's own key, so
// there is nothing to race over, and nothing real is ever sent.
import * as THREE from 'three'
import { signText, hex } from './edgenet.js'

const N = 6
const enc = new TextEncoder()

async function sha256hex(s) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))) }

// A small deterministic PRNG from a text seed, so the offline positions are the same every time for the same player.
function seeded(seedText) {
  let h = 1779033703 ^ seedText.length
  for (let i = 0; i < seedText.length; i++) { h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19 }
  return () => { h = Math.imul(h ^ h >>> 16, 2246822519); h = Math.imul(h ^ h >>> 13, 3266489917); h ^= h >>> 16; return (h >>> 0) / 4294967296 }
}

function cardMesh() {
  const g = new THREE.Group()
  const body = new THREE.Mesh(new THREE.BoxGeometry(.8, 1.1, .08), new THREE.MeshLambertMaterial({ color: 0xfff8d6 }))
  const edge = new THREE.Mesh(new THREE.BoxGeometry(.86, 1.16, .05), new THREE.MeshLambertMaterial({ color: 0x1E1650 }))
  edge.position.z = -.02
  const glow = new THREE.PointLight(0xFFE98A, 1.2, 4)
  g.add(edge, body, glow)
  return g
}

export function startCardHunt(key, mode, { scene, cam, ground, local }) {
  const PREFIX = `brainblox-cardhunt-${mode}-${key.address}`
  let found = []; try { found = JSON.parse(localStorage.getItem(PREFIX + '-found') || '[]') } catch {}
  let claims = {}; try { claims = JSON.parse(localStorage.getItem(PREFIX + '-claims') || '{}') } catch {}
  const save = () => { try { localStorage.setItem(PREFIX + '-found', JSON.stringify(found)); localStorage.setItem(PREFIX + '-claims', JSON.stringify(claims)) } catch {} }

  const RELAY = local ? 'http://127.0.0.1:7777' : 'https://cardhunt-relay.brainblox.world'   // the local one is for testing only
  let cards = [], ready = false, note = mode === 'nft' ? 'Finding the cards on the server…' : ''
  let panelOpen = false, root = null, signing = false

  async function place() {
    if (mode === 'off') {
      const rnd = seeded(PREFIX)
      cards = Array.from({ length: N }, (_, i) => {
        // Keep drawing from the same seeded stream (so it is still the same cards every time for this player)
        // until a spot that is actually in the generated world turns up, instead of one that lands in the void.
        let x, z
        for (let tries = 0; tries < 60; tries++) {
          const a = rnd() * Math.PI * 2, r = 18 + rnd() * 40
          x = cam.position.x + Math.cos(a) * r; z = cam.position.z + Math.sin(a) * r
          if (ground(x, z) !== 0) break   // 0 means outside the generated chunks; any real ground height is 1 or more
        }
        return { id: `off-${i + 1}`, name: `Card ${i + 1}`, x, z }
      })
      ready = true; return
    }
    try {
      const r = await fetch(RELAY + '/cardhunt/positions', { signal: AbortSignal.timeout(6000) })
      if (!r.ok) throw new Error('bad status')
      const j = await r.json()
      cards = (j.cards || []).map(c => ({ ...c, x: cam.position.x + c.dx, z: cam.position.z + c.dz }))
      ready = true; note = ''
    } catch {
      note = "Couldn't reach the card server. Real cards need the internet — try again, or switch to the offline mode from the start screen."
    }
  }
  place()

  // Real mode only: every few seconds, ask the server which cards are still unclaimed, and pull the marker for
  // any that someone else just got — so people don't keep walking toward one that is already gone. A card this
  // player already found stays shown either way, so their own sign-and-claim flow is never pulled out from
  // under them mid-step.
  let gone = new Set()
  async function poll() {
    if (mode !== 'nft') return
    try {
      const r = await fetch(RELAY + '/cardhunt/positions', { signal: AbortSignal.timeout(6000) })
      if (r.ok) {
        const j = await r.json()
        const stillThere = new Set((j.cards || []).map(c => c.id))
        for (const c of cards) if (!stillThere.has(c.id) && !found.includes(c.id)) gone.add(c.id)
        note = ''
      }
    } catch {}
    setTimeout(poll, 5000)
  }
  setTimeout(poll, 5000)

  const marks = new Map()
  function spawnMarks() {
    for (const c of cards) {
      if (found.includes(c.id) || marks.has(c.id) || gone.has(c.id)) continue
      if (ground(c.x, c.z) === 0) continue   // outside the generated chunks: try again once more cards/world load in
      const g = cardMesh()
      g.position.set(c.x, ground(c.x, c.z) + 1.1, c.z)
      scene.add(g); marks.set(c.id, g)
    }
    for (const [id, g] of marks) if (gone.has(id)) { scene.remove(g); marks.delete(id) }   // someone else just took it
  }

  const css = `
  #ch{position:fixed;right:16px;bottom:16px;z-index:40;background:#fff;border:2px solid #1E1650;border-radius:14px;box-shadow:4px 4px 0 #1E1650;
    padding:8px 14px;font:600 16px 'Jersey 10',monospace;color:#1E1650;cursor:pointer;user-select:none}
  #chp{position:fixed;inset:0;z-index:95;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(30,22,80,.35)}
  #chp .card{width:min(420px,100%);background:#fff;border:2px solid #1E1650;border-radius:18px;box-shadow:6px 6px 0 #1E1650;padding:22px 24px;font:15px Inter,sans-serif;color:#1E1650}
  #chp h2{font:400 32px/1 'Jersey 10',sans-serif;margin:0 0 4px}
  #chp p{margin:4px 0 12px;color:#3f3a5e;line-height:1.4;font-size:14px}
  #chp .row{display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-top:1px solid #ECE9FF}
  #chp .tag{font:600 12px Inter,sans-serif;padding:2px 10px;border-radius:999px;background:#FFE98A;border:1px solid #1E1650}
  #chp .warn{background:#F4F1FF;border:2px solid #d9ceff;border-radius:12px;padding:10px 12px;font-size:13px;margin:10px 0}
  #chp .ok{background:#EEF0FF;border:2px dashed #3B2FC9;border-radius:12px;padding:10px 12px;font-size:13px;margin:10px 0}
  #chp button{font:600 15px Inter,sans-serif;padding:11px 20px;border-radius:999px;border:2px solid #1E1650;background:#3B2FC9;color:#fff;box-shadow:3px 3px 0 #1E1650;cursor:pointer;width:100%;margin-top:4px}
  #chp button:disabled{opacity:.5;cursor:default}
  #chp button.ghost{background:#fff;color:#1E1650}`

  function drawHud() {
    let el = document.getElementById('ch')
    if (!el) { const st = document.createElement('style'); st.textContent = css; document.head.append(st); el = document.createElement('div'); el.id = 'ch'; document.body.append(el); el.onclick = openPanel }
    el.textContent = `Cards ${found.length}/${N} (K)`
  }

  async function signClaim(id) {
    signing = true; drawPanel()
    const claimText = `brainblox-card-claim|${mode}|${key.address}|${id}`
    const sig = signText(key, claimText)
    const h = (await sha256hex(claimText + hex(sig))).slice(0, 12)
    claims[id] = { signed: true, hash: h, sentToRelay: false }
    if (mode === 'nft') {
      try {
        const r = await fetch(RELAY + '/cardhunt/claim', { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id, address: key.address, text: claimText, signature: Array.from(sig) }) })
        const j = await r.json().catch(() => null)
        claims[id].sentToRelay = true
        claims[id].relay = j?.ok ? 'Sent on chain. Check your wallet.' : (j?.reason || 'The relay turned it down.')
      } catch { claims[id].relay = "Signed here, but couldn't reach the relay yet. It stays saved and you can try again." }
    }
    save(); signing = false; drawPanel()
  }

  function drawPanel() {
    if (!root) return
    const unsigned = found.filter(id => !claims[id]?.signed)
    root.innerHTML = `<div class="chp"><div class="card">
      <h2>Cards</h2>
      <p>${mode === 'nft'
        ? 'Cards you found in the game. Sign a claim for them with your ML-DSA-44 key, offline.'
        : 'Practice cards, no real NFTs. Just for fun and XP — nothing is ever sent anywhere.'}</p>
      <p><b>${found.length} of ${N} found</b></p>
      ${found.map(id => { const c = cards.find(x => x.id === id), cl = claims[id]
        return `<div class="row"><span>${c?.name || id}</span>${cl?.signed ? `<span class="tag">Claim signed</span>` : `<span class="tag">Found</span>`}</div>
        ${cl?.signed ? `<div class="ok">Claim signed offline (${cl.hash}…). ${mode === 'nft' ? (cl.relay || 'It waits here until the relay is live.') : 'Nothing real to send — practice mode.'}</div>` : ''}`
      }).join('') || '<p>Walk around the world to find one.</p>'}
      ${note ? `<div class="warn">${note}</div>` : ''}
      <div style="display:flex;gap:8px">
        <button class="ghost" id="chClose">Close</button>
        <button id="chSign" ${(unsigned.length === 0 || signing) ? 'disabled' : ''}>${signing ? 'Signing…' : `Sign claim for ${unsigned.length || 'no'} card${unsigned.length === 1 ? '' : 's'}`}</button>
      </div>
    </div></div>`
    root.querySelector('#chClose').onclick = closePanel
    root.querySelector('#chSign').onclick = () => { for (const id of unsigned) signClaim(id) }
  }

  function openPanel() {
    if (panelOpen) return
    panelOpen = true
    root = document.createElement('div'); root.id = 'chp'; document.body.append(root)
    document.exitPointerLock()
    drawPanel()
  }
  function closePanel() { root?.remove(); root = null; panelOpen = false }

  drawHud()

  function update() {
    if (!ready || panelOpen) return
    spawnMarks()
    for (const [id, g] of marks) {
      g.rotation.y += .02
      g.position.y += Math.sin(performance.now() / 500 + g.position.x) * .0015
      if (Math.hypot(cam.position.x - g.position.x, cam.position.z - g.position.z) < 2.2) {
        scene.remove(g); marks.delete(id); found.push(id); save(); drawHud()
        openPanel()
      }
    }
  }

  const api = { update, openPanel, get count() { return found.length } }
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) window.__cardHuntDebug = { found, claims, signClaim, save, drawHud, teleportTo: (x, z) => { cam.position.x = x; cam.position.z = z }, get cards() { return cards }, get note() { return note }, get ready() { return ready }, get groundAt() { return (x, z) => ground(x, z) }, get camPos() { return { x: cam.position.x, y: cam.position.y, z: cam.position.z } }, get marksCount() { return marks.size }, get gone() { return [...gone] }, poll }   // local testing only
  return api
}
