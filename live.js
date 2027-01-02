// The other players in Online City: their characters, name tags and emotes. The relay is presence.mjs.
import * as THREE from 'three'
import { makeCharacter, animate } from './chars.js'
import { cleanNick, nickProblem } from './names.js'

const EMOTES = { wave: ['👋', '1'], jump: ['🦘', '2'], gg: ['GG', '3'], heart: ['❤️', '4'] }

function tag(draw, w, h, sw, sh) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'))
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(sw, sh, 1)
  return s
}
const pill = (g, w, h, text, font, bg, fg) => {
  g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, (h - 8) / 2); g.fill()
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 3, w - 24)
}
// brainblox.world only serves files, so its players meet on the relayer; a local copy uses its own server.
const RELAY = /^(www\.)?brainblox\.world$/.test(location.hostname) ? 'wss://vault-relay.brainblox.world/live'
  : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/live`
const drop = o => { o.removeFromParent(); o.material.map.dispose(); o.material.dispose() }

const myNick = () => { try { const n = localStorage.getItem('brainblox-name'); return nickProblem(n) ? '' : cleanNick(n) } catch { return '' } }

export function startLive({ scene, cam, hero, character, playing, blocked = () => false }) {
  const others = new Map()
  const room = new URLSearchParams(location.search).get('room')
  let ws, joined = null, myName = '', sent = '', sentAt = 0, emotedAt = 0, myEmote = null, wait = 1000

  const ui = document.createElement('div'); ui.id = 'live'
  ui.innerHTML = `<style>
#live{position:fixed;left:50%;bottom:70px;transform:translateX(-50%);z-index:19;display:none;gap:6px;align-items:center;padding:6px;border-radius:999px;background:#fffd;border:2px solid #1E1650;font:400 18px 'Jersey 10',monospace;color:#1E1650;white-space:nowrap}
#live button{font:inherit;color:inherit;background:#FFE98A;border:2px solid #1E1650;border-radius:999px;min-width:42px;padding:3px 10px;cursor:pointer}
#live span{padding:0 8px}
#live button small{font-size:12px;opacity:.6;margin-left:4px;vertical-align:top}#live button b{font-weight:400}
@media (pointer:coarse){#live button small{display:none}}
/* on a phone it sits top left, under the header button, above the touch layer so it can be tapped */
@media (pointer:coarse){#live{left:52px;top:8px;bottom:auto;transform:none;z-index:31;height:36px;box-sizing:border-box;font-size:15px;gap:3px;padding:1px 3px}#live button{min-width:30px;height:28px;padding:0 5px}#live span{padding:0 4px}}
@media (pointer:coarse) and (max-width:760px){#live [data-n]{display:none}#live{gap:2px}#live button{min-width:28px;padding:0 3px;font-size:13px}}
</style><span data-n>Connecting…</span>${Object.entries(EMOTES).map(([e, [face, key]]) => `<button data-e="${e}" title="Press ${key}">${face}<small>${key}</small></button>`).join('')}<button data-invite title="Press 5"><b>Invite</b><small>5</small></button>`
  document.body.append(ui)
  const count = ui.querySelector('[data-n]'), invite = ui.querySelector('[data-invite]')
  const phone = matchMedia('(pointer: coarse)').matches   // one row on a phone: only how many are here
  const status = () => { count.textContent = joined ? `${others.size + 1} here` + (phone ? '' : ` · you are ${myNick() || myName} #${joined.tag}`) : 'Offline' }
  const send = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)) }

  function emote(e) {
    if (!joined || performance.now() - emotedAt < 1300) return
    emotedAt = performance.now(); send({ t: 'emote', e })
    if (hero()) { myEmote = { e, t: 0, bubble: bubble(e) }; scene.add(myEmote.bubble) }
  }
  ui.querySelectorAll('[data-e]').forEach(b => b.onclick = ev => { ev.stopPropagation(); b.blur(); emote(b.dataset.e) })
  const label = invite.querySelector('b'), say = text => { label.textContent = text; setTimeout(() => label.textContent = 'Invite', 2000) }
  invite.onclick = async ev => {
    ev.stopPropagation(); invite.blur()
    if (!joined) { say('Offline, try again'); return }
    const u = new URL(location.href); u.searchParams.set('room', joined.room)
    try { await navigator.clipboard.writeText(u.href); say('Link copied') } catch { say(joined.room) }
  }
  addEventListener('keydown', e => {
    // Cmd or Ctrl with a number belongs to the browser; while a popup asks for 1, 2 or 3 the numbers answer it
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName) || !playing() || blocked()) return
    const digit = e.code.replace(/^(Digit|Numpad)/, '')
    if (digit === '5') return invite.click()
    const found = Object.entries(EMOTES).find(([, [, key]]) => digit === key)
    if (found) emote(found[0])
  })

  const bubble = e => tag(g => pill(g, 160, 120, EMOTES[e][0], "800 64px Inter, sans-serif", '#ffffff', '#1E1650'), 160, 120, 1.1, .82)
  function remove(id) { const o = others.get(id); if (!o) return; others.delete(id); scene.remove(o.group); drop(o.label); if (o.emote) drop(o.emote.bubble) }
  function add({ id, name, nick, tag: num, pos }) {
    const old = others.get(id); if (old) remove(id)
    const group = new THREE.Group(), body = makeCharacter(name); body.scale.setScalar(.68)
    const label = tag(g => pill(g, 440, 72, `${!nickProblem(nick) ? cleanNick(nick) : name} #${num}`, "700 36px Inter, sans-serif", '#1E1650cc', '#ffffff'), 440, 72, 2.32, .38)
    label.position.y = 2.45; group.add(body, label); group.visible = false; scene.add(group)
    const o = { group, body, label, to: old?.to || null, speed: 0, emote: null }
    if (pos) move(o, pos)
    others.set(id, o)
  }
  function move(o, [x, y, z, h]) {
    if (!o.to || Math.hypot(x - o.group.position.x, z - o.group.position.z) > 12) { o.group.position.set(x, y, z); o.body.rotation.y = h }   // first sight, or stepped through a door
    o.to = { x, y, z, h }; o.group.visible = true
  }

  function connect() {
    ws = new WebSocket(RELAY)
    ws.onopen = () => { wait = 1000; myName = character(); send({ t: 'hello', name: myName, nick: myNick(), room }) }
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data), o = others.get(m.id)
      if (m.t === 'welcome') { joined = m; sent = ''; m.players.forEach(add) }
      else if (m.t === 'player') add(m)
      else if (m.t === 'move' && o) move(o, m.pos)
      else if (m.t === 'left') remove(m.id)
      else if (m.t === 'emote' && o && EMOTES[m.e]) { if (o.emote) drop(o.emote.bubble); o.emote = { e: m.e, t: 0, bubble: bubble(m.e) }; o.group.add(o.emote.bubble) }
      status()
    }
    ws.onclose = () => { joined = null; for (const id of [...others.keys()]) remove(id); status(); setTimeout(connect, wait); wait = Math.min(30_000, wait * 2) }
  }

  // Emotes are poses on top of the walk animation.
  function pose(body, state, dt) {
    state.t += dt
    const u = body.userData
    if (state.e === 'wave') { u.arms[1].top.rotation.x = 0; u.arms[1].top.rotation.z = 2.5 + Math.sin(state.t * 14) * .35 }
    else if (state.e === 'jump') body.position.y += Math.abs(Math.sin(state.t * 6)) * .6
    else if (state.e === 'gg') u.arms.forEach((a, i) => { a.top.rotation.x = -2.8; a.top.rotation.z = i ? .35 : -.35 })
    else body.rotation.y += state.t * 5
    state.bubble.scale.setScalar(Math.min(1, state.t * 6)).multiply(new THREE.Vector3(1.1, .82, 1))
    return state.t > 2.2
  }

  let on = false
  return dt => {
    const now = playing()
    if (now && !on) { on = true; connect() }
    ui.style.display = now ? 'flex' : 'none'
    if (!on) return
    const me = hero()
    if (joined && me) {
      if (character() !== myName) { myName = character(); send({ t: 'look', name: myName }); status() }
      const pos = [me.position.x, me.position.y, me.position.z, me.rotation.y].map(v => Math.round(v * 100) / 100), key = pos.join()
      // ten times a second while moving, and now and then while standing so newcomers see everyone
      if (performance.now() - sentAt > (key === sent ? 2000 : 100)) { sent = key; sentAt = performance.now(); send({ t: 'move', pos }) }
    }
    if (myEmote && me) {
      me.position.y = cam.position.y - 1.7
      myEmote.bubble.position.set(me.position.x, me.position.y + 2.9, me.position.z)
      if (pose(me, myEmote, dt)) { drop(myEmote.bubble); myEmote = null }
    }
    const k = 1 - Math.exp(-dt * 10)
    for (const o of others.values()) {
      if (!o.to) continue
      const p = o.group.position, dx = (o.to.x - p.x) * k, dy = (o.to.y - p.y) * k, dz = (o.to.z - p.z) * k
      p.x += dx; p.y += dy; p.z += dz
      o.speed += ((dt ? Math.hypot(dx, dz) / dt : 0) - o.speed) * k
      o.body.rotation.y += Math.atan2(Math.sin(o.to.h - o.body.rotation.y), Math.cos(o.to.h - o.body.rotation.y)) * k
      o.body.position.y = 0
      animate(o.body, { speed: o.speed, flying: Math.abs(dy) < .001 && o.to.y > 6, grounded: o.to.y < 6 }, dt)
      if (o.emote) {
        o.emote.bubble.position.set(0, 2.95, 0)
        if (pose(o.body, o.emote, dt)) { drop(o.emote.bubble); o.emote = null }
      }
    }
  }
}
