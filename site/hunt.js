// Card hunt. The hunt server keeps the card places, checks the claim and sends the card; this file only draws.
import * as THREE from 'three'
import { CHARACTERS, RENAMED, makeCharacter, addGun, animate } from './chars.js'
// On brainblox.world the game is plain files, so the hunt server is a separate address. The page stays on
// brainblox.world, so keys and saved things are the same as in the rest of the game.
const API = /^(www\.)?brainblox\.world$/.test(location.hostname) ? 'https://hunt.brainblox.world/api/' : 'api/'
// The card pictures come from the same server as the API.
const ART = API.replace(/api\/$/, 'art/')
const post = async (path, body = {}) => {
  const r = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw new Error('The hunt server did not answer.') })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(new Error(j.error || 'The hunt server did not answer.'), { buy: j.buy })
  return j
}
let scriptReady = null
const turnstileScript = () => scriptReady ||= new Promise((ok, no) => {
  const s = document.createElement('script')
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  s.onload = ok; s.onerror = () => { scriptReady = null; s.remove(); no() }
  document.head.appendChild(s)
})
const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 86400)}d ${String(Math.floor(s / 3600) % 24).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }
const CSS = `#wal{position:fixed;inset:0;z-index:100001;display:flex;align-items:center;justify-content:center;background:rgba(30,22,80,.55);font:400 22px 'Jersey 10',Pixel,monospace;color:#1E1650;padding:16px}
#human{position:fixed;inset:0;z-index:100001;display:flex;align-items:center;justify-content:center;background:rgba(30,22,80,.55);font:400 22px 'Jersey 10',Pixel,monospace;color:#1E1650;padding:16px}
#human>div{background:#fff;border:3px solid #1E1650;border-radius:18px;box-shadow:6px 6px 0 #1E1650;padding:22px;text-align:center;min-width:300px}
#human b{display:block;font-size:34px;font-weight:400;margin-bottom:12px}#human i{display:block;font-style:normal;color:#b3261e;min-height:24px}#human .box{min-height:70px;display:flex;justify-content:center}
#wal form{background:#fff;border:3px solid #1E1650;border-radius:18px;box-shadow:6px 6px 0 #1E1650;padding:22px;width:min(560px,100%);text-align:center}
#wal b{display:block;font-size:34px;font-weight:400}#wal input{width:100%;box-sizing:border-box;margin:14px 0 6px;padding:10px;font:16px monospace;border:3px solid #1E1650;border-radius:10px}
#wal i{display:block;font-style:normal;color:#b3261e;min-height:24px}#wal a{display:block;margin:0 0 8px;color:#3b2fc9;font-size:26px}#wal a[hidden]{display:none}#wal button{font:inherit;font-size:26px;border:3px solid #1E1650;border-radius:12px;padding:6px 22px;margin:4px;background:#ffd84a;color:#1E1650;cursor:pointer}#wal button[type=button]{background:#fff}
#hunthud{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:20;background:#fff;border:3px solid #1E1650;border-radius:14px;padding:8px 18px;text-align:center;font:400 22px 'Jersey 10',Pixel,monospace;color:#1E1650;box-shadow:4px 4px 0 #1E1650;pointer-events:none;white-space:nowrap}
#hunthud small{display:block;font-size:17px;opacity:.7}
#claim{position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:31;display:none;font:400 32px 'Jersey 10',Pixel,monospace;background:#ffd84a;color:#1E1650;border:3px solid #1E1650;border-radius:16px;padding:10px 28px;box-shadow:5px 5px 0 #1E1650;cursor:pointer}
@media (pointer:coarse){#claim{top:56px;bottom:auto;font-size:22px;padding:5px 18px;white-space:nowrap}}
@media (max-height:500px){#wal{padding:8px}#wal form{box-sizing:border-box;max-height:100%;overflow:auto;padding:10px 16px;font-size:16px;line-height:1.15}#wal b{font-size:24px}#wal input{margin:8px 0 4px;padding:6px 10px}#wal i{min-height:14px}#wal a{font-size:18px;margin:0 0 4px}#wal button{font-size:19px;padding:3px 14px;margin-top:4px}#wal p{margin:4px 0}}
#bagbtn{position:fixed;left:50%;top:96px;transform:translateX(-50%);white-space:nowrap;z-index:31;font:400 22px 'Jersey 10',Pixel,monospace;color:#1E1650;background:#fff;border:3px solid #1E1650;border-radius:12px;padding:4px 14px;box-shadow:4px 4px 0 #1E1650;cursor:pointer}
#bag{position:fixed;inset:0;z-index:100000;display:none;align-items:center;justify-content:center;background:rgba(30,22,80,.55);font:400 22px 'Jersey 10',Pixel,monospace;color:#1E1650;padding:16px;outline:0}
#bag.open{display:flex}
#bag .m{background:#fff;border:3px solid #1E1650;border-radius:18px;box-shadow:6px 6px 0 #1E1650;width:min(860px,100%);max-height:min(640px,100%);display:flex;flex-direction:column;overflow:hidden}
#bag header{display:flex;justify-content:space-between;align-items:center;padding:12px 18px;border-bottom:3px solid #1E1650;font-size:32px}
#bag header button{font:inherit;font-size:24px;border:3px solid #1E1650;border-radius:10px;background:#ffd84a;color:#1E1650;padding:0 12px;cursor:pointer}
#bag ul{list-style:none;margin:0;padding:16px;overflow-y:auto;overscroll-behavior:contain;display:grid;grid-template-columns:repeat(auto-fill,minmax(232px,1fr));gap:14px;min-height:0}
#bag li{border:2px solid #d9ceff;border-radius:14px;padding:10px;text-align:center}
#bag img{display:block;width:120px;height:170px;object-fit:contain;margin:0 auto 8px;border:2px solid #1E1650;border-radius:8px;background:#3B2FC9}
#bag li b{display:block;font-weight:400;font-size:22px;margin-bottom:6px}#bag li small{display:block;font-size:16px;opacity:.65;margin-top:6px}
#bag em{display:inline-block;font-style:normal;width:21px;text-align:center;border:2px solid #d9ceff;border-radius:5px;margin:0 1px;color:#bcb3e6;font-size:19px}
#bag em.on{background:#ffd84a;border-color:#1E1650;color:#1E1650}`

// No wallet connect: the player pastes an address and the hunt's relayer would send the card there.
const WALLET = 'brainblox-hunt-wallet'
function askWallet(refused) {
  document.exitPointerLock()
  let saved = ''; try { saved = localStorage.getItem(WALLET) || '' } catch {}
  const w = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'wal' }))
  w.innerHTML = `<form><b>Your wallet for the hunt</b>Paste your Solana wallet address. It must hold enough $BBLX to play. Your letters, and the card you win, belong to this address. You never connect or sign anything.
    <input placeholder="Solana wallet address" autocomplete="off" spellcheck="false"><i></i><a target="_blank" rel="noopener" hidden>Buy $BBLX</a><button>Start collecting</button><button type="button">Play offline</button></form>`
  const input = w.querySelector('input'); input.value = saved; input.focus()
  const note = w.querySelector('i'), buy = w.querySelector('a')
  if (refused) { note.textContent = refused.message; if (refused.buy) { buy.href = refused.buy; buy.hidden = false } }
  input.oninput = () => { note.textContent = '' }
  return new Promise(done => {
    w.addEventListener('keydown', e => e.stopPropagation())
    // no way into the hunt without a wallet that holds enough: the other way out is the normal game
    w.querySelector('button[type=button]').onclick = () => { try { localStorage.removeItem('brainblox-hunt-mode') } catch {} location.reload() }
    w.querySelector('form').onsubmit = e => {
      e.preventDefault(); const a = input.value.trim()
      if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)) { note.textContent = 'That is not a Solana address.'; return }
      try { localStorage.setItem(WALLET, a) } catch {}
      w.remove(); done(a)
    }
  })
}

function showClaimed(to, signature) {
  const w = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'wal' }))
  w.innerHTML = `<form><b>BRAINBLOX! The card is yours.</b><p>Wallet: <code></code></p><p><a target="_blank" rel="noopener">See the transaction on Solscan</a></p><button>OK</button></form>`
  w.querySelector('code').textContent = `${to.slice(0, 6)}…${to.slice(-6)}`
  const link = w.querySelector('a'); if (signature) link.href = 'https://solscan.io/tx/' + signature; else link.remove()
  w.addEventListener('keydown', e => e.stopPropagation())
  w.querySelector('form').onsubmit = e => { e.preventDefault(); w.remove() }
  w.querySelector('button').focus()
}

// A letter card: the real picture of the NFT it belongs to, with the letter on top.
const textures = new Map()
function letterTexture(card, letter) {
  const key = card + letter
  if (textures.has(key)) return textures.get(key)
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 384 }), g = c.getContext('2d')
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const draw = img => {
    g.fillStyle = '#3B2FC9'; g.fillRect(0, 0, 256, 384)
    if (img) { const k = Math.max(256 / img.width, 384 / img.height); g.drawImage(img, (256 - img.width * k) / 2, (384 - img.height * k) / 2, img.width * k, img.height * k) }
    else { g.fillStyle = '#fff'; g.font = '44px Pixel, monospace'; g.textAlign = 'center'; g.fillText('CARD ' + (card + 1), 128, 70) }
    g.lineWidth = 14; g.strokeStyle = '#1E1650'; g.strokeRect(7, 7, 242, 370)
    g.fillStyle = '#ffd84a'; g.fillRect(80, 268, 96, 96); g.lineWidth = 8; g.strokeRect(80, 268, 96, 96)
    g.fillStyle = '#1E1650'; g.font = '84px Pixel, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, 128, 320); g.textBaseline = 'alphabetic'
    t.needsUpdate = true
  }
  draw()
  const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => draw(img); img.src = ART + card
  textures.set(key, t)
  return t
}

// "My NFT box": which letters you have for which card, in a window that scrolls. Opens with the button or the I key.
function letterBag() {
  const open = document.body.appendChild(Object.assign(document.createElement('button'), { id: 'bagbtn', textContent: matchMedia('(pointer: coarse)').matches ? 'NFT box' : 'My NFT box (I)' }))
  const bag = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'bag', tabIndex: -1 }))
  bag.innerHTML = '<div class="m"><header>My NFT box<button aria-label="Close">X</button></header><ul></ul></div>'
  const list = bag.querySelector('ul')
  const show = on => { bag.classList.toggle('open', on); if (on) { document.exitPointerLock(); bag.focus() } else open.blur() }
  open.onclick = () => show(true)
  bag.querySelector('header button').onclick = () => show(false)
  bag.onclick = e => { if (e.target === bag) show(false) }
  // keys pressed in the window stay here, so the player does not walk while reading it
  bag.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape' || (e.code === 'KeyI' && !e.repeat)) show(false) })
  addEventListener('keydown', e => { if (e.code === 'KeyI' && !e.repeat && e.target.tagName !== 'INPUT') show(true) })
  let shown = ''
  return progress => {
    const rows = progress.map(p => {
      const left = {}
      for (const k in p.have) left[k] = p.have[k]
      const word = [...'BRAINBLOX'].map(l => `<em class="${left[l]-- > 0 ? 'on' : ''}">${l}</em>`).join('')
      return { card: p.card, name: p.name, word, note: p.count ? `${9 - p.count} to go` : 'no letters yet' }
    })
    const next = JSON.stringify(rows)
    if (next === shown) return
    shown = next
    list.replaceChildren(...rows.map(r => {
      const li = document.createElement('li')
      li.innerHTML = `<img alt=""><div><b></b>${r.word}<small></small></div>`
      const img = li.querySelector('img'); img.onerror = () => img.removeAttribute('src'); img.src = ART + r.card
      li.querySelector('b').textContent = r.name; li.querySelector('small').textContent = r.note
      return li
    }))
  }
}

// The other players nearby, each as their character, moving smoothly between the server's updates.
function crowd(scene) {
  const here = new Map()
  let last = 0
  return {
    update(players = []) {
      for (const [tag, o] of here) if (!players.some(p => p.tag === tag && p.c === o.c)) { scene.remove(o.hero); here.delete(tag) }
      for (const p of players) {
        if (!CHARACTERS.includes(RENAMED[p.c] || p.c)) continue
        let o = here.get(p.tag)
        if (!o) {
          const hero = makeCharacter(p.c); addGun(hero); hero.scale.setScalar(.68); hero.position.set(p.x, p.y - 1.7, p.z); scene.add(hero)
          here.set(p.tag, o = { c: p.c, hero, to: new THREE.Vector3(), flying: false })
        }
        o.to.set(p.x, p.y - 1.7, p.z); o.flying = p.flying
      }
    },
    draw(now) {
      const dt = Math.min(.1, (now - last) / 1000); last = now
      for (const o of here.values()) {
        const h = o.hero, x = h.position.x, z = h.position.z
        h.position.lerp(o.to, 1 - Math.exp(-dt * 8))
        const dx = h.position.x - x, dz = h.position.z - z, speed = dt ? Math.hypot(dx, dz) / dt : 0
        if (speed > .35) h.rotation.y = Math.atan2(dx, dz)
        animate(h, { speed, climb: 0, flying: o.flying, grounded: !o.flying, turn: 0, accel: 0, impact: 0 }, dt)
      }
    }
  }
}

export function startHunt({ scene, cam, heightAt, isFlying }) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }))
  const geo = new THREE.BoxGeometry(1.2, 1.8, .12), edge = new THREE.MeshBasicMaterial({ color: 0x1E1650 })
  const glow = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: .28, depthWrite: false })
  const beamGeo = new THREE.CylinderGeometry(.35, .35, 60, 8, 1, true)
  const shown = new Map(), drawBag = letterBag(), players = crowd(scene)
  const hud = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'hunthud' }))
  // the NFT box button sits right under the counter, whatever its height
  new ResizeObserver(() => { const b = document.getElementById('bagbtn'); if (b) b.style.top = hud.getBoundingClientRect().bottom + 10 + 'px' }).observe(hud)
  const btn = document.body.appendChild(Object.assign(document.createElement('button'), { id: 'claim' }))
  let siteKey = null, id = null, info = null, near = null, last = 0, sending = false, taking = false, ready = false, wallet = false, problem = 'Joining the hunt…'
  const fail = e => { problem = e.message === 'The hunt server did not answer.' ? (info ? 'Connection lost. Trying again…' : 'The Card Hunt is not open yet.') : e.message }

  // the wallet is asked once, before the first letter, because letters belong to a wallet
  async function useWallet(refused) {
    const to = await askWallet(refused)
    try { await post('wallet', { id, wallet: to }); wallet = true; problem = '' } catch (e) { return useWallet(e) }
  }
  const join = () => post('session').then(async j => { id = j.id; info = j; siteKey = j.captcha; wallet = false; problem = ''; await useWallet(); ready = true }).catch(fail)
  join()

  function update(s) {
    info = s; near = s.near; problem = ''
    if (s.check) check()
    players.update(s.players)
    drawBag(s.progress)
    for (const [k, c] of shown) if (!s.cards.some(x => x.id === k)) { scene.remove(c.o); shown.delete(k) }
    for (const x of s.cards) {
      if (shown.has(x.id)) continue
      const face = new THREE.MeshBasicMaterial({ map: letterTexture(x.card, x.letter) })
      const o = new THREE.Group(), card = new THREE.Mesh(geo, [edge, edge, edge, edge, face, face]), beam = new THREE.Mesh(beamGeo, glow)
      beam.position.y = 31; o.add(card, beam); o.position.set(x.x, heightAt(Math.floor(x.x), Math.floor(x.z)) + 2.2, x.z); scene.add(o)
      beam.visible = false
      shown.set(x.id, { o, card, beam })
    }
  }
  // Cloudflare Turnstile: asked before letters show, and again every few minutes. Loaded only in the hunt.
  let checking = false
  async function check() {
    if (checking || !siteKey) return
    checking = true; document.exitPointerLock()
    const el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'human', innerHTML: '<div><b>Quick check: are you human?</b><div class="box"></div><i></i></div>' }))
    for (const e of ['mousedown', 'click', 'keydown']) el.addEventListener(e, ev => ev.stopPropagation())
    const say = t => { el.querySelector('i').textContent = t }
    try {
      await turnstileScript()
      const widget = window.turnstile.render(el.querySelector('.box'), {
        sitekey: siteKey, action: 'hunt', theme: 'light',
        callback: token => post('human', { id, token }).then(() => { el.remove(); checking = false })
          .catch(e => { say(e.message); window.turnstile.reset(widget) }),
        'error-callback': () => say('The check did not load. Reload the game.'),
      })
    } catch { say('The check did not load. Reload the game.'); setTimeout(() => { el.remove(); checking = false }, 5000) }
  }
  async function claim() {
    if (!near || taking) return
    taking = true; btn.disabled = true
    if (near.letter === 'X') btn.textContent = 'Sending your card…'
    try {
      const r = await post('claim', { id })
      near = null; drawBag(r.progress)
      if (r.won) { document.exitPointerLock(); showClaimed(localStorage.getItem(WALLET) || '', r.signature) }
    } catch (e) {
      if (e.buy) { wallet = ready = false; near = null; await useWallet(e); ready = true } else alert(e.message)
    }
    taking = false; btn.disabled = false
  }
  btn.onclick = claim
  addEventListener('keydown', e => { if (e.code === 'KeyG' && !e.repeat && e.target.tagName !== 'INPUT') claim() })

  function tick(now) {
    players.draw(now)
    for (const c of shown.values()) { c.card.rotation.y = now / 700; c.card.position.y = Math.sin(now / 400) * .2 }
    for (const [k, c] of shown) { c.o.visible = !isFlying(); c.beam.visible = k === near?.id }
    if (isFlying()) { near = null; btn.style.display = 'none' }
    if (now - last < 250) return
    last = now
    if (ready && !sending) {
      sending = true
      post('move', { id, x: cam.position.x, y: cam.position.y, z: cam.position.z, flying: isFlying(), c: localStorage.getItem('brainblox-character') }).then(update)
        .catch(e => { fail(e); if (e.message === 'Reload the game.') { ready = false; join() } }).finally(() => { sending = false })
    }
    btn.style.display = near ? 'block' : 'none'
    const key = matchMedia('(pointer: coarse)').matches ? '' : ' (G)' // phones tap the button
    if (near && !taking) btn.textContent = (near.letter === 'X' ? 'Take the X and win' : `Take letter ${near.letter}`) + key
    const phone = matchMedia('(pointer: coarse)').matches // one short line there
    hud.innerHTML = info ? `${info.left}${phone ? '/' : ' / '}${info.total} cards ·${phone ? '' : ' ends in'} ${clock(info.endsAt - Date.now())}<small></small>` : 'Card hunt<small></small>'
    hud.querySelector('small').textContent = problem || info?.heat || ''
  }
  tick.hint = () => post('hint', { id }).then(j => j.text).catch(e => e.message)
  return tick
}
