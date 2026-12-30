// The standalone /bunker page (separate from the game): the Vault (your open relay vault, with Jupiter swaps), the
// assistant chat that fills in a swap, the Rewards wallet and Teach Q404. Everything is signed offline with the ML-DSA-44
// key and sent online to the open relay yard; the page itself never holds funds.
import { asset, chainOf } from './assets.js'
import { ensureKey, confirmPin } from './auth.js'
import { rewardsScreen, savedBind, REWARDS_LIVE, recheckBind } from './rewards.js'
import { createAssistant, HELP, EXAMPLES } from './order-assistant.js'
import { loadOrderModel } from './q404.js'
import { loadSpark } from './spark.js'
import { startTeach } from './teach.js'
import { createVault, NETWORK_NAME, setNetwork } from './vault.js'

const app = document.getElementById('app'), pill = document.getElementById('netPill')
const sleep = ms => new Promise(r => setTimeout(r, ms))
const $ = s => app.querySelector(s)

// Everything must be in memory before the internet goes off, fonts included.
const orderModel = loadOrderModel('q404.bin').catch(() => null)   // Brainblox Q404-0.1, kept in memory for offline use
const sparkModel = loadSpark('q404-spark.gguf').catch(() => null)   // Q404 Spark (20 MB), the chat model; the page works without it
await Promise.allSettled(["400 20px 'Jersey 10'", '400 15px Inter', '600 15px Inter', "14px 'JetBrains Mono'", '700 24px Caveat'].map(f => document.fonts.load(f)))

// One listener for the whole page: the header pill, plus whatever the current screen wants to do.
let onNet = () => {}
const net = () => { const on = navigator.onLine; pill.textContent = on ? 'Online' : 'Offline'; pill.classList.toggle('on', on); onNet(on) }
addEventListener('online', net); addEventListener('offline', net)
const screen = (html, watch = () => {}) => { app._rw = null; app.innerHTML = html; onNet = watch; net(); scrollTo(0, 0) }
// A gate over the whole screen: the form or order behind it cannot be touched until the internet is in the state
// this step needs (off to build and sign, on to sync). It lifts by itself when the player switches.
const WIFI = off => `<svg viewBox="0 0 24 24" fill="none" stroke="#1E1650" stroke-width="2" stroke-linecap="round"><path d="M2 8.5a15 15 0 0 1 20 0"/><path d="M5 12a10 10 0 0 1 14 0"/><path d="M8.5 15.5a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1" fill="#1E1650"/>${off ? '<path d="M3 3l18 18" stroke="#c0263b" stroke-width="2.6"/>' : ''}</svg>`
// Before the page says "turn off your internet" it makes sure everything works offline: the Q404 model is in memory and,
// in the bunker app, the service worker has stored every file. On brainblox.world/bunker (no service worker) the open tab
// has everything loaded, so it only must not be reloaded while offline.
let offlineState = null
async function checkOffline() {
  const model = await Promise.race([Promise.all([orderModel, sparkModel]).then(([m]) => !!m), sleep(60000).then(() => false)])
  const sw = navigator.serviceWorker, reg = sw && await sw.getRegistration().catch(() => null)
  if (!reg) return offlineState = { ready: model, tab: true, have: 0, total: 0 }
  const worker = (await Promise.race([sw.ready, sleep(5000)]))?.active
  const ans = worker && await new Promise(res => {
    const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data); worker.postMessage('ready?', [ch.port2]); setTimeout(() => res(null), 3000)
  })
  return offlineState = { ready: model && !!ans && ans.have === ans.total, tab: false, have: ans?.have || 0, total: ans?.total || 0 }
}
function whenOfflineReady(update) {
  let stop = false
  ;(async () => { while (!stop) { const st = await checkOffline(); update(st); if (st.ready) return; await sleep(1000) } })()
  return () => { stop = true }
}

function gateScreen(html, need, title, text, watch = () => {}, extra = '') {
  screen(`<div class="gated">${html}</div><div class="ngate" hidden><div class="box${need === 'online' ? ' on' : ''}">${WIFI(need === 'offline')}<b>${title}</b><p>${text}</p>${extra}</div></div>`, on => {
    const block = need === 'offline' ? on : !on
    app.querySelector('.ngate').hidden = !block
    app.querySelector('.gated').inert = block
    watch(on)
  })
  if (need !== 'offline') return
  // While it is not all stored yet, the gate says to keep the internet on; once it is, it says to turn it off.
  const box = app.querySelector('.ngate .box'), paint = st => {
    if (!box.isConnected) return stopCheck()
    if (st.ready) {
      box.className = 'box'
      box.innerHTML = `${WIFI(true)}<span class="rdy">✓ Ready offline${st.tab ? '' : `: ${st.total} of ${st.total} files on this device`}</span><b>${title}</b><p>${text}${st.tab ? ' Keep this tab open and do not reload it while you are offline.' : ''}</p>`
    } else {
      box.className = 'box wait'
      box.innerHTML = `${WIFI(false)}<b>Getting ready for offline</b><p>Keep your internet on for a moment. ${st.total ? `Saving the app on this device: ${st.have} of ${st.total} files.` : 'Loading the order model and the app files.'}</p>`
    }
  }
  const stopCheck = whenOfflineReady(paint)
  if (offlineState) paint(offlineState); else paint({ ready: false, have: 0, total: 0 })
}

screen(`<h1>Bunker</h1><p class="sub">Sign in with your ML-DSA-44 key.</p>`)
const key = await ensureKey()
recheckBind(key); addEventListener('online', () => recheckBind(key))   // puts the rewards binding back after an Edgenet reset

// ---- Assistant: a small keyword chat that fills in the Vault swap (order-assistant.js) ----------------
// It runs in this page with no download and no network. It never signs: "Open in Vault swap" opens the Vault's swap form
// (Jupiter prices it) with the order filled in, and the player checks it and signs there with the PIN, offline.
const spark = { ask: async q => (await sparkModel)?.ask(q) || '' }   // never holds the page up while Spark loads
const assistant = createAssistant(await orderModel, spark)
const log = [{ who: 'bot', text: `Tell me the swap you want, in your own words or as a command like "swap 0.2 SOL to USDC". I fill it in and open your Vault's swap form: Jupiter prices it, you sign it offline with your ML-DSA key. Type "help" to see every command.`, ex: ['turn half a sol into usdc', ...EXAMPLES.slice(0, 2)] }]
const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
let lastSwap = null   // the Vault swap fields of the order the chat just built
function chatScreen() {
  screen(`<h1>Assistant</h1><p class="sub">Chat and swap, read by Q404 Spark on this device, with Q404-0.1 as backup. It fills in the Vault swap form; Jupiter prices it and you sign it offline.</p>
    <div class="chat" id="chat"></div>
    <form class="ask" id="ask"><input id="q" placeholder="swap 0.2 SOL to USDC" autocomplete="off" spellcheck="false"><button class="go" type="submit">Send</button></form>
    <div class="chips"><button data-q="help">help</button><button data-q="tokens">tokens</button><button data-q="show">show</button><button data-q="clear">clear</button></div>`)
  function draw() {
    const box = $('#chat'); if (!box) return
    box.innerHTML = log.map(m => `<div class="msg ${m.who}">${esc(m.text)}${m.acts ? `<div class="ex">${m.acts.map(([a, l]) => `<button data-act="${a}"${m.done ? ' disabled' : ''}>${l}</button>`).join('')}</div>` : ''}${m.help ? `<table>${HELP.filter(([c]) => c !== 'review').map(([c, d]) => `<tr><td>${esc(c)}</td><td>${esc(d)}</td></tr>`).join('')}</table>` : ''}${m.ex ? `<div class="ex">${m.ex.map(e => `<button data-q="${esc(e)}">${esc(e)}</button>`).join('')}</div>` : ''}</div>`).join('')
    box.scrollTop = box.scrollHeight
  }
  let busy = false
  const say = async text => {
    if (!text.trim() || busy) return
    log.push({ who: 'me', text })
    const pending = assistant.ask(text)
    // Spark takes under a second: a short "thinking" beat, then the answer types out, so it reads like a reply
    const m = { who: 'bot', text: '' }; log.push(m)
    const steps = ['reading your message', /\d/.test(text) ? 'working out the amount' : 'thinking', 'checking the order']
    busy = true
    for (const [i, st] of steps.entries()) {
      for (let d = 0; d < 3; d++) { m.text = st + '.'.repeat(d + 1); draw(); await sleep(110 + Math.random() * 60) }
      if (i === 0 && text.length < 8) break
    }
    const r = await pending
    const full = r.text, step = Math.max(2, Math.ceil(full.length / 60))
    for (let i = step; i < full.length; i += step) { m.text = full.slice(0, i); draw(); await sleep(16) }
    if (r.vault) lastSwap = r.vault
    Object.assign(m, { text: r.review ? 'Order ready. Opening your Vault swap…' : full, help: r.help, ex: r.unknown ? EXAMPLES : null, acts: r.ready ? [['open', 'Open in Vault swap'], ['drop', 'Discard']] : null }); busy = false
    draw()
    if (r.review && r.vault) setTimeout(() => tab('swap', r.vault), 400)
  }
  $('#ask').onsubmit = e => { e.preventDefault(); const q = $('#q'); say(q.value); q.value = ''; q.focus() }
  app.querySelector('.chips').onclick = e => { const q = e.target.closest('button')?.dataset.q; if (q) say(q) }
  $('#chat').onclick = e => {
    const btn = e.target.closest('button[data-act]')
    if (btn) {
      const m = log.find(x => x.acts?.some(([k]) => k === btn.dataset.act) && !x.done)
      if (m) m.done = true
      if (btn.dataset.act === 'drop') { assistant.reply('clear'); lastSwap = null; log.push({ who: 'bot', text: 'Discarded. Tell me a new swap whenever you like.' }); draw(); return }
      draw(); if (lastSwap) tab('swap', lastSwap)
      return
    }
    const q = e.target.closest('button')?.dataset.q; if (!q) return; if (q.includes('<')) { $('#q').value = q.replace(/\s*<[^>]+>/, ' ').trimEnd() + ' '; $('#q').focus() } else say(q) }
  draw(); $('#q').focus()
}

// Tabs: Assistant, Swap and Rewards wallet; the Vault opens from the button next to Online/Offline. The Swap tab is the Vault's
// swap form (Jupiter, from your vault). A link like /bunker#swap&from=sol&to=usdc&amount=0.2 opens it filled in (the game uses it).
const tabs = document.getElementById('tabs')
let syncing = false
const vaultBtn = document.getElementById('vaultBtn')
function tab(t, prefill) {
  tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === t))
  vaultBtn.classList.toggle('on', t === 'vault')
  document.getElementById('netnote').hidden = !(NETWORK_NAME === 'devnet' && t !== 'vault')   // swaps are always mainnet
  paintDrop(t)
  const rw = tabs.querySelector('[data-t="rewards"]')   // the devnet site has no Rewards tab
  if (rw) rw.textContent = !REWARDS_LIVE ? 'Rewards · soon' : savedBind(key) ? 'Rewards wallet ✓' : 'Rewards wallet'
  if (t === 'assistant') return chatScreen()
  if (t === 'vault') return vault.open()
  if (t === 'rewards') { onNet = () => {}; scrollTo(0, 0); rewardsScreen(app, key, { onBound: () => { tabs.querySelector('[data-t="rewards"]').textContent = 'Rewards wallet ✓' } }); return }
  if (t === 'swap') return vault.open({ swap: prefill || {} })
}
const vault = createVault({ app, key, screen, gateScreen, confirmPin })
// Teach Q404 opens over the current tab: examples for the next model's training data (teach.js)
let readyModel = null; orderModel.then(m => { readyModel = m })
const teach = startTeach({ getKey: () => key, getModel: () => readyModel })
// On phones the tabs are one dropdown in the header, where the Vault button is: it shows the current tab, its menu the others.
const tdrop = document.getElementById('tdrop'), tcur = document.getElementById('tcur'), tmenu = document.getElementById('tmenu')
function paintDrop(t) {
  const all = [...tabs.querySelectorAll('button')]
  const items = [{ t: 'vault', label: '🔐 Vault' }, ...all.map(b => ({ t: b.dataset.t, label: b.textContent }))]
  tcur.querySelector('span').textContent = items.find(i => i.t === t)?.label || ''
  tmenu.innerHTML = items.filter(i => i.t !== t).map(i => `<li><button data-t="${i.t}">${i.label}</button></li>`).join('')
}
tcur.onclick = e => { e.stopPropagation(); document.getElementById('nmenu').hidden = true; tmenu.hidden = !tmenu.hidden; tcur.setAttribute('aria-expanded', String(!tmenu.hidden)) }
tmenu.onclick = e => { const t = e.target.closest('button')?.dataset.t; tmenu.hidden = true; if (t === 'teach') return teach.toggle(true); if (t && !syncing) tab(t) }
document.addEventListener('click', e => { if (!e.target.closest('#tdrop')) tmenu.hidden = true })
tabs.hidden = false
// Opened as AI Spark from the phone menu: only the AI and what it needs to swap, no XP rewards here.
if (location.hash === '#assistant' && matchMedia('(pointer: coarse)').matches) document.head.append(Object.assign(document.createElement('style'), { textContent: '#tabs [data-t=rewards],#tmenu li:has([data-t=rewards]){display:none !important}' }))
// Network: the pill next to the Vault works from bunker.html's own script, before sign-in too (and whatever this file's
// version in the browser cache). Picking the network already in use opens the Vault.
// A different network switches the Vault right here, no reload and no PIN again.
addEventListener('brainblox-net-same', () => { if (!syncing) tab('vault') })
addEventListener('brainblox-net-change', e => { setNetwork(e.detail); vault.reset(); if (!syncing) tab('vault') })
window.brainbloxNetLive = true
tdrop.hidden = false
vaultBtn.hidden = false
vaultBtn.onclick = () => { if (!syncing) tab('vault') }
tabs.onclick = e => { const t = e.target.closest('button')?.dataset.t; if (t === 'teach') return teach.toggle(true); if (t && !syncing) tab(t) }
// What the page opens on: the Vault, or the Vault's swap form when the link says so (#swap, with fields to fill in).
function startTab() {
  try {
    if (sessionStorage.getItem('brainblox-open') === 'vault') { sessionStorage.removeItem('brainblox-open'); return ['vault'] }
    const h = location.hash.replace(/^#/, '')
    if (h === 'assistant') return ['assistant']
    if (h === 'swap' || h.startsWith('swap&')) {
      const q = new URLSearchParams(h.slice(5)), pick = (k, ok) => { const v = q.get(k) || ''; return ok.test(v) ? v : '' }
      history.replaceState(null, '', location.pathname + location.search)
      const sw = { from: pick('from', /^(sol|usdc)$/) || 'sol', to: pick('to', /^(sol|usdc|other)$/), mint: pick('mint', /^[1-9A-HJ-NP-Za-km-z]{32,44}$/), amount: pick('amount', /^\d{1,12}(\.\d{1,9})?$/), dest: pick('dest', /^[1-9A-HJ-NP-Za-km-z]{32,44}$/) }
      sw.where = sw.dest || sw.to === 'other' ? 'address' : 'vault'
      if (!sw.to) delete sw.to
      return ['swap', sw]
    }
  } catch {}
  return ['vault']
}
tab(...startTab())   // opens on the Vault (or the swap form a link asked for)
