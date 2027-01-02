import { cityDoors } from './city.js'
// Buildings you can walk into: stand at a door, press E (or tap the button) and a panel opens.
const SOL = 'So11111111111111111111111111111111111111112'
const BBLX = 'FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump'
export const DOORS = [                                   // world position just outside each door
  { x: 144, z: -24.8, name: 'Token Shop', tab: 'swap' },
  { x: 69, z: -24.8, name: 'DeFi Tools', tab: 'tools' },
  { x: -11, z: -24.8, name: 'Bridge', tab: 'bridge' },
  { x: 265, z: -24.8, name: 'Perps', tab: 'perps' },
  { x: 437, z: -24.8, name: 'Vault', tab: 'vault' },
  { x: 173, z: -50.8, name: '$BBLX Tower', tab: 'swap' },
  { x: 347.5, z: -24.8, name: 'NFT Card Hunt', tab: 'hunt' },
  { x: 176, z: -24.8, name: 'Launchpad', tab: 'launch' },
]
const BAR = { swap: '#3978BA', tools: '#6E4BC4', bridge: '#1F8A8A', perps: '#B9518C', vault: '#3B2FC9', launch: '#B57424', hunt: '#2F8147' }
const CSS = `
#enter{position:fixed;left:50%;top:62%;transform:translateX(-50%);z-index:31;display:none;font:400 22px 'Jersey 10',monospace;color:#1E1650;background:#FFE98A;border:3px solid #1E1650;border-radius:999px;padding:4px 18px;cursor:pointer}
#inside{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(30,22,80,.35)}
#inside *{box-sizing:border-box}
#inside .card{width:440px;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);overflow:auto;background:#ffffff;color:#1E1650;border:3px solid #1E1650;border-radius:0;box-shadow:0 0 0 3px #000,8px 8px 0 #1E1650;padding:12px;font:500 14px Inter,system-ui,sans-serif}
#inside h2{margin:0;font:400 34px/1 'Jersey 10',monospace;color:#FFE98A;text-shadow:2px 2px 0 #ECE9FF;letter-spacing:1px}
#inside header,#inside nav{display:flex;gap:8px;align-items:center;justify-content:space-between}
#inside header{padding:0 2px 10px;border-bottom:3px solid #ECE9FF;margin-bottom:10px}
#inside nav{justify-content:flex-start;margin:10px 0}
#inside button{font:400 19px/1 'Jersey 10',monospace;letter-spacing:.5px;color:#1E1650;background:#ECE9FF;border:2px solid #1E1650;border-radius:0;box-shadow:0 4px 0 #000;padding:6px 14px;cursor:pointer}
#inside button[data-close]{background:#E8336F;border-color:#1E1650}
#inside button.on{background:#FFE98A;color:#1E1650}
#inside a{color:#FFE98A;font-weight:600}
#inside .pool{border:2px solid #ECE9FF;border-radius:0;padding:10px;margin:8px 0}
#inside code{font-size:11px;word-break:break-all}

/* The same look for every other popup of the game: my vault, teach, card hunt */
html body :is(#vp .card,#teach,#human>div,#wal form,#bag .m){background:#ffffff;color:#1E1650;border:3px solid #1E1650;border-radius:0;box-shadow:0 0 0 3px #000,8px 8px 0 #1E1650}
html body :is(#vp header,#vp .row,#vp .nft,#teach .out){background:#F4F1FF;color:#1E1650;border-color:#ECE9FF;border-radius:0}
html body :is(#vp h2,#teach b.t,#human b,#wal b,#bag header){color:#FFE98A;text-shadow:2px 2px 0 #ECE9FF}
html body :is(#vp .row small,#vp .note,#teach .d,#teach small,#teach p,#teach .f span,#teach label.not,#teach .g,#teach .g b,#bag li small){color:#4b3f75}
html body :is(#vp button,#teach button,#wal button,#bag button){background:#ECE9FF;color:#1E1650;border:2px solid #1E1650;border-radius:0;box-shadow:0 3px 0 #000;text-shadow:none}
html body :is(#vp button.on,#vp .go,#vp button.go,#teach button:not(.ghost),#wal button:not([type=button]),#bag header button){background:#FFE98A;color:#1E1650;border-color:#FFF0A8}
html body :is(#vp .art,#bag li){background:#F4F1FF;border-color:#ECE9FF;border-radius:0}
html body :is(#teach textarea,#teach select,#teach input[type=text],#wal input){background:#F4F1FF;color:#1E1650;border-color:#1E1650;border-radius:0}
html body #wal a{color:#FFE98A}
html body #bag header{border-color:#ECE9FF}
/* the game's own sign-in and the Bunker panels, in the same blocks */
html body :is(#au .card,#bk .card){background:#fff;color:#1E1650;border:3px solid #1E1650;border-radius:0;box-shadow:0 0 0 3px #1E1650,8px 8px 0 #1E1650}
html body :is(#au h2,#bk h2){font-family:'Jersey 10',monospace;color:#3B2FC9;text-shadow:2px 2px 0 #ECE9FF}
html body :is(#au button,#bk button,#bk .flip button){font:400 19px/1.1 'Jersey 10',monospace;background:#fff;color:#1E1650;border:2px solid #1E1650;border-radius:0;box-shadow:0 4px 0 #1E1650}
html body :is(#au button.go,#bk button.go){background:#3B2FC9;color:#fff}
html body #bk a.go{font:400 19px/1.1 'Jersey 10',monospace!important;background:#3B2FC9!important;color:#fff!important;border:2px solid #1E1650!important;border-radius:0!important;box-shadow:0 4px 0 #1E1650!important}
html body #au .fluff{display:none}
html body :is(#au,#bk) :is(input,textarea,select,.words span,.same,.warn,.kv,.side,.ord,.addr,.pill,canvas){border-radius:0}
html body :is(#teach,#teach *,#vp *,#bag *){box-sizing:border-box}
html body #teach button.ghost{background:#ECE9FF;color:#1E1650}
/* title bar in the building colour, the city's violet and yellow */
#inside header{background:#1E1650;border-bottom:3px solid #1E1650;padding:8px 10px}
#inside h2{color:#FFE98A;text-shadow:2px 2px 0 #1E1650}
#inside button[data-close]{background:#E8336F;color:#ffffff;border-color:#1E1650}
#inside button.on{background:#3B2FC9;color:#ffffff}
#inside a{color:#3B2FC9}
#inside .card .tile b,html body :is(#vp h2,#teach b.t,#human b,#wal b,#bag header,#wal a){color:#3B2FC9}
html body :is(#vp button.on,#vp .go,#vp button.go,#teach button:not(.ghost),#wal button:not([type=button]),#bag header button){background:#3B2FC9;color:#ffffff;border-color:#1E1650}
#inside .card,html body :is(#inside,#vp,#teach,#human,#wal,#bag) *{border-radius:0!important}
#inside header{background:var(--bar,#3B2FC9);border:3px solid #1E1650;box-shadow:inset 0 -8px 0 rgba(0,0,0,.18)}
#inside h2{color:#fff;text-shadow:3px 3px 0 #1E1650}
#inside button[data-close]{background:#FFE98A;color:#1E1650;border-color:#1E1650}
#inside .tools{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}
#inside button.tile,#inside .tile{display:flex;flex-direction:column;gap:5px;align-items:flex-start;text-align:left;border:2px solid #1E1650;border-radius:0;padding:10px;color:#1E1650;text-decoration:none;background:#F4F1FF}
#inside .tile b{font:400 24px/1 'Jersey 10',monospace;color:#FFE98A}
#inside .tools .tile span{display:none}
#inside .tile b{padding:6px 0}
#inside .tile em{margin-top:auto;font-style:normal;font-size:11px;font-weight:700;color:#1E1650;background:#9dffbe;border-radius:2px;padding:1px 8px}
#inside .tile:disabled{opacity:.55;cursor:default}
#inside .tile:disabled em{background:#C9B68A;color:#5d4a30}
#inside .card.wide{width:min(900px,calc(100vw - 16px));height:min(820px,calc(100vh - 16px));max-height:calc(100vh - 16px);display:flex;flex-direction:column;overflow:hidden}
#inside .card.wide [data-page=app]{flex:1;min-height:0}#toolframe{width:100%;height:100%;border:0;border-radius:0;background:#F4F1FF}
@media(max-width:600px){#inside .card.wide{width:100vw;max-width:100vw;height:100vh;height:100dvh;max-height:100dvh;border:0;border-radius:0;padding:8px}}`
// Every DeFi tool opens as its own window inside the game: one page of the Brainblox app (?embed=1 hides its menus),
// so each order goes through your v3 vault. One building, one tool.
const TITLES = { rewards: 'Leaderboard', swap: 'Swap', lp: 'Liquidity', vault: 'Your Vault', perps: 'Perps', bridge: 'Bridge', launch: 'Launchpad', billboard: 'Billboards' }
const pageUrl = (tab, mint, slot, view) => 'app.html?embed=1#' + (view ? `${tab}&view=${view}` : tab === 'swap' ? `swap&from=sol&to=other&mint=${mint || BBLX}` : tab === 'billboard' && slot != null ? `billboard&slot=${slot}` : tab)
// The public preview (mode.js sets this) ships the game without the tools: their doors say so.
const SOON = !!globalThis.__SOON
const tile = (title, line, attr, tag) => `<${attr.startsWith('href') ? 'a target="_blank" rel="noopener"' : 'button'} class="tile" ${attr}><b>${title}</b><span>${line}</span><em>${tag}</em></${attr.startsWith('href') ? 'a' : 'button'}>`
const SOON_PAGE = `<p><b>Coming soon.</b> This DeFi tool is not open yet. Nothing here asks for a wallet or moves money.</p>
<p>For now: walk the city${globalThis.__NOLIVE ? ' and look around' : ', meet other players and send an emote'}.</p>`
const TOOLS = SOON ? `<div class="tools">${['Vault', 'Swap', 'Perps', 'Bridge', 'Launchpad', 'Liquidity', 'Lending', 'Staking'].map(t => tile(t, 'Not open yet', 'disabled', 'Coming soon')).join('')}</div>` : `<div class="tools">${[
  tile('Vault', 'Self-custody, two signatures', 'data-tab="vault"', 'Open'),
  tile('Swap', 'From your vault', 'data-tab="swap"', 'Open'),
  tile('Perps', 'Jupiter Perps from your vault', 'data-tab="perps"', 'Open'),
  tile('Bridge', 'USDC, Solana and X Layer', 'data-tab="bridge"', 'Open'),
  tile('Launchpad', 'Launch a coin from your vault', 'data-tab="launch"', 'Open'),
  tile('Liquidity', 'Add LP from your vault', 'disabled', 'Coming soon'),
  tile('Lending', 'Borrow and lend', 'disabled', 'Coming soon'),
  tile('Staking', 'Stake from your vault', 'disabled', 'Coming soon'),
].join('')}</div>
<p>The vault and its tools are not audited. Start small.</p>`
const HUNT = `<p>Cards are hidden in the world. Find one and claim it.</p>
<p><a href="https://hunt.brainblox.world" target="_blank" rel="noopener">Open Card Hunt</a></p>`

export function startInside({ cam, keys, blocked, rooms }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  const prompt = document.createElement('button'); prompt.id = 'enter'
  const root = document.createElement('div'); root.id = 'inside'
  root.innerHTML = `<div class="card" role="dialog" aria-modal="true"><header><h2></h2><span><button data-back hidden></button> <button data-close>Leave (Esc)</button></span></header>
    <section data-page="app"><iframe id="toolframe" title="Brainblox vault tool" allow="publickey-credentials-get *; publickey-credentials-create *; clipboard-write"></iframe></section>
    <section data-page="soon">${SOON_PAGE}</section>
    <section data-page="tools">${TOOLS}</section><section data-page="hunt">${HUNT}</section></div>`
  document.body.append(prompt, root)
  let open = false, current = '', home = '', mint = '', slot = null, view = ''
  // Online City: a tool building's door takes you into its room; the terminals in there open the panel.
  const list = () => {
    if (rooms?.inside) return rooms.spots()
    const city = [...cityDoors(), ...(window.__boards?.doors || []), ...(window.__towers?.doors?.() || [])]
    if (!rooms) return city.filter(d => d.tab || d.href)    // the offline game: windows only
    return [...city.map(d => { const room = d.coin ? rooms.coinRoom(d.coin) : rooms.roomFor(d.name); return room ? { room, x: d.x, z: d.z, hw: d.hw, name: d.name } : d }), ...rooms.doors]
  }
  // a door counts anywhere along its building's front (hw: half that width); the closest one wins
  const near = () => {
    if (cam.position.y >= 6) return
    let best, dist = 1e9
    for (const d of list()) {
      const off = Math.hypot(Math.max(0, Math.abs(cam.position.x - d.x) - (d.hw || 0)), cam.position.z - d.z)
      if (off < (d.exit ? 2.2 : 3.4) && off < dist) { best = d; dist = off }
    }
    return best
  }
  const frame = root.querySelector('#toolframe'), back = root.querySelector('[data-back]'), card = root.querySelector('.card'), title = root.querySelector('h2')
  let hub = false
  function show(tab) {
    current = tab
    card.style.setProperty('--bar', BAR[tab] || '#3B2FC9')   // title bar in the building's own colour
    const soon = SOON && tab in TITLES, inApp = !soon && tab in TITLES
    card.classList.toggle('wide', inApp)
    for (const p of root.querySelectorAll('[data-page]')) p.style.display = p.dataset.page === (soon ? 'soon' : inApp ? 'app' : tab) ? 'block' : 'none'
    title.textContent = soon || inApp ? TITLES[tab] : home
    back.hidden = !(hub && tab !== 'tools'); back.textContent = '‹ All tools'; back.dataset.to = 'tools'
    frame.src = inApp ? pageUrl(tab, mint, slot, view) : 'about:blank'
  }
  // The app can move you on (to make a vault first, say): then a button brings you back to this building's tool.
  frame.addEventListener('load', () => {
    const w = frame.contentWindow
    if (!(current in TITLES) || !w || w.location.href === 'about:blank') return
    w.addEventListener('hashchange', () => {
      const at = w.location.hash.slice(1).split('&')[0]
      if (at && at !== current && at in TITLES) { back.hidden = false; back.textContent = `‹ Back to ${TITLES[current]}`; back.dataset.to = current; title.textContent = TITLES[at] }
      else if (at === current) { title.textContent = TITLES[current]; back.hidden = !hub; back.textContent = '‹ All tools'; back.dataset.to = 'tools' }
    })
    w.addEventListener('keydown', e => { if (e.key === 'Escape' && w.document.getElementById('modal')?.hidden !== false) leave() })
  })
  addEventListener('message', async e => {
    if (e.origin !== location.origin) return
    if (e.data?.brainblox === 'close') return leave()
    if (e.data?.brainblox !== 'goto') return
    // "Go" in My coins: out of the panel and the room, to the front door of that coin's tower
    const from = e.source, door = await window.__towers?.find(String(e.data.mint))
    if (!door) return from?.postMessage({ brainblox: 'nogoto', mint: e.data.mint }, location.origin)
    leave(); rooms?.leave()
    cam.position.set(door.x, cam.position.y, door.z + 1.5); cam.rotation.set(0, 0, 0)
  })
  function enter() {
    const d = near(); if (!d || open || blocked()) return false
    if (d.room) { for (const k in keys) keys[k] = false; rooms.enter(d.room); return true }
    if (d.exit) { for (const k in keys) keys[k] = false; rooms.leave(); return true }
    if (d.soon) return true
    if (d.run) { for (const k in keys) keys[k] = false; document.exitPointerLock?.(); rooms.run(d.run); return true }
    if (d.href) { for (const k in keys) keys[k] = false; document.exitPointerLock?.(); window.open(d.href, '_blank', 'noopener'); return true }
    open = true; for (const k in keys) keys[k] = false
    document.exitPointerLock?.(); prompt.style.display = 'none'
    home = d.name; mint = d.mint || ''; slot = d.slot ?? null; view = d.view || ''; root.style.display = 'flex'; hub = d.tab === 'tools'; show(d.tab)
    return true
  }
  const leave = () => { open = false; root.style.display = 'none'; current = ''; frame.src = 'about:blank' }
  prompt.onclick = enter
  root.onclick = e => { if (e.target === root || e.target.closest('[data-close]')) leave(); if (e.target.closest('[data-back]')) return show(back.dataset.to); const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab) }
  addEventListener('keydown', e => { if (open && e.key === 'Escape') leave() })
  return {
    enter, leave, get open() { return open },
    update() {
      const d = !open && !blocked() && near()
      prompt.style.display = d ? 'block' : 'none'
      if (d) prompt.textContent = (matchMedia('(pointer: coarse)').matches ? '' : 'E · ') + (d.label || 'Enter ' + d.name)
    },
  }
}
