// Card hunt. The hunt server keeps the card places, checks the claim and sends the card; this file only draws.
import * as THREE from 'three'
const post = async (path, body = {}) => {
  const r = await fetch('api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'The hunt server did not answer.')
  return j
}
const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 86400)}d ${String(Math.floor(s / 3600) % 24).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }
const CSS = `#wal{position:fixed;inset:0;z-index:100001;display:flex;align-items:center;justify-content:center;background:rgba(30,22,80,.55);font:400 22px 'Jersey 10',Pixel,monospace;color:#1E1650;padding:16px}
#wal form{background:#fff;border:3px solid #1E1650;border-radius:18px;box-shadow:6px 6px 0 #1E1650;padding:22px;width:min(560px,100%);text-align:center}
#wal b{display:block;font-size:34px;font-weight:400}#wal input{width:100%;box-sizing:border-box;margin:14px 0 6px;padding:10px;font:16px monospace;border:3px solid #1E1650;border-radius:10px}
#wal i{display:block;font-style:normal;color:#b3261e;min-height:24px}#wal button{font:inherit;font-size:26px;border:3px solid #1E1650;border-radius:12px;padding:6px 22px;margin:4px;background:#ffd84a;color:#1E1650;cursor:pointer}#wal button[type=button]{background:#fff}
#hunthud{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:20;background:#fff;border:3px solid #1E1650;border-radius:14px;padding:8px 18px;text-align:center;font:400 22px 'Jersey 10',Pixel,monospace;color:#1E1650;box-shadow:4px 4px 0 #1E1650;pointer-events:none;white-space:nowrap}
#hunthud small{display:block;font-size:17px;opacity:.7}
#claim{position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:21;display:none;font:400 32px 'Jersey 10',Pixel,monospace;background:#ffd84a;color:#1E1650;border:3px solid #1E1650;border-radius:16px;padding:10px 28px;box-shadow:5px 5px 0 #1E1650;cursor:pointer}`

// No wallet connect: the player pastes an address and the hunt's relayer would send the card there.
const WALLET = 'brainblox-hunt-wallet'
function askWallet() {
  document.exitPointerLock()
  let saved = ''; try { saved = localStorage.getItem(WALLET) || '' } catch {}
  const w = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'wal' }))
  w.innerHTML = `<form><b>Where should we send the card?</b>Paste your Solana wallet address. It must hold $BBLX. You never connect or sign anything.
    <input placeholder="Solana wallet address" autocomplete="off" spellcheck="false"><i></i><button>Claim card</button><button type="button">Cancel</button></form>`
  const input = w.querySelector('input'); input.value = saved; input.focus()
  input.oninput = () => { w.querySelector('i').textContent = '' }
  return new Promise(done => {
    const close = v => { w.remove(); done(v) }
    w.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(null) })
    w.querySelector('button[type=button]').onclick = () => close(null)
    w.querySelector('form').onsubmit = e => {
      e.preventDefault(); const a = input.value.trim()
      if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)) { w.querySelector('i').textContent = 'That is not a Solana address.'; return }
      try { localStorage.setItem(WALLET, a) } catch {}
      close(a)
    }
  })
}

function showClaimed(to, signature) {
  const w = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'wal' }))
  w.innerHTML = `<form><b>Card sent!</b><p>Wallet: <code></code></p><p><a target="_blank" rel="noopener">See the transaction on Solscan</a></p><button>OK</button></form>`
  w.querySelector('code').textContent = `${to.slice(0, 6)}…${to.slice(-6)}`
  const link = w.querySelector('a'); if (signature) link.href = 'https://solscan.io/tx/' + signature; else link.remove()
  w.addEventListener('keydown', e => e.stopPropagation())
  w.querySelector('form').onsubmit = e => { e.preventDefault(); w.remove() }
  w.querySelector('button').focus()
}

function cardTexture() {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 192 }), g = c.getContext('2d')
  g.fillStyle = '#1E1650'; g.fillRect(0, 0, 128, 192); g.fillStyle = '#ffd84a'; g.fillRect(8, 8, 112, 176)
  g.fillStyle = '#3B2FC9'; g.fillRect(18, 46, 92, 128); g.fillStyle = '#1E1650'; g.font = '26px Pixel, monospace'; g.textAlign = 'center'; g.fillText('GRADED', 64, 34)
  g.fillStyle = '#fff'; g.font = '80px Pixel, monospace'; g.fillText('?', 64, 138)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

// Put the real picture of the NFT on the card. The question mark stays if there is none.
function showPicture(card, id) {
  new THREE.TextureLoader().load('art/' + id, t => {
    t.colorSpace = THREE.SRGBColorSpace
    const face = new THREE.MeshBasicMaterial({ map: t, transparent: true }), edge = new THREE.MeshBasicMaterial({ color: 0x1E1650 })
    card.material = [edge, edge, edge, edge, face, face]
    card.scale.set(2.4 * t.image.width / t.image.height / 1.2, 2.4 / 1.8, 1)
  })
}

export function startHunt({ scene, cam, heightAt, isFlying }) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }))
  const map = cardTexture(), geo = new THREE.BoxGeometry(1.2, 1.8, .12)
  const mat = new THREE.MeshBasicMaterial({ map }), glow = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: .28, depthWrite: false })
  const beamGeo = new THREE.CylinderGeometry(.35, .35, 60, 8, 1, true)
  const shown = new Map()
  const hud = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'hunthud' }))
  const btn = document.body.appendChild(Object.assign(document.createElement('button'), { id: 'claim', textContent: 'Claim card (G)' }))
  let id = null, info = null, near = null, last = 0, sending = false, asking = false, problem = 'Joining the hunt…'
  const join = () => post('session').then(j => { id = j.id; info = j; problem = '' }).catch(e => { problem = e.message === 'The hunt server did not answer.' ? 'The Card Hunt is not open yet.' : e.message })
  join()

  function update(s) {
    info = s; near = s.near; problem = ''
    for (const [k, c] of shown) if (!s.cards.some(x => x.id === k)) { scene.remove(c.o); shown.delete(k) }
    for (const x of s.cards) {
      if (shown.has(x.id)) continue
      const o = new THREE.Group(), card = new THREE.Mesh(geo, mat), beam = new THREE.Mesh(beamGeo, glow)
      beam.position.y = 31; o.add(card, beam); o.position.set(x.x, heightAt(Math.floor(x.x), Math.floor(x.z)) + 2.2, x.z); scene.add(o)
      beam.visible = false
      showPicture(card, x.id)
      shown.set(x.id, { o, card, beam })
    }
  }
  async function claim() {
    if (near === null || asking) return
    asking = true
    const to = await askWallet()
    if (to) {
      btn.textContent = 'Sending…'; btn.disabled = true
      try { const r = await post('claim', { id, wallet: to }); near = null; showClaimed(to, r.signature) }
      catch (e) { alert(e.message) }
      btn.textContent = 'Claim card (G)'; btn.disabled = false
    }
    asking = false
  }
  btn.onclick = claim
  addEventListener('keydown', e => { if (e.code === 'KeyG' && !e.repeat && e.target.tagName !== 'INPUT') claim() })

  function tick(now) {
    for (const c of shown.values()) { c.card.rotation.y = now / 700; c.card.position.y = Math.sin(now / 400) * .2 }
    for (const [k, c] of shown) { c.o.visible = !isFlying(); c.beam.visible = k === near }
    if (isFlying()) { near = null; btn.style.display = 'none' }
    if (now - last < 250) return
    last = now
    if (id && !sending) {
      sending = true
      post('move', { id, x: cam.position.x, z: cam.position.z, flying: isFlying() }).then(update)
        .catch(e => { problem = e.message; if (e.message === 'Reload the game.') join() }).finally(() => { sending = false })
    }
    btn.style.display = near !== null ? 'block' : 'none'
    hud.innerHTML = info ? `${info.left} / ${info.total} cards · ends in ${clock(info.endsAt - Date.now())}<small></small>` : 'Card hunt<small></small>'
    hud.querySelector('small').textContent = problem || info?.heat || ''
  }
  tick.hint = () => post('hint', { id }).then(j => j.text).catch(e => e.message)
  return tick
}
