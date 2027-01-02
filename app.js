// The Brainblox app (/app): a first screen for Game or DeFi tools, then the dashboard: Vault, Swap, Rewards, Teach Q404,
// and a Q404 Spark chat button. Sidebar on a computer, bottom bar on a phone. The vault is a BloxVault Gate (v3)
// vault made from the same 24 words; a relayer carries its signed orders. The page itself never holds funds.
import { ensureKey, confirmPin } from './auth.js'
import { pixelLogos } from './pixel-logos.js'
pixelLogos()
import { rewardsScreen, recheckBind } from './rewards.js'
import { createAssistant, HELP, EXAMPLES } from './app-order-assistant.js'
import { loadOrderModel } from './q404.js'
import { loadSpark } from './spark.js'
import { startTeach } from './app-teach.js'
import { createVault } from './app-vault.js'
import { createLaunch } from './app-launch.js'
import { createBillboard } from './app-billboard.js'
import { createEvm, evmLive, EVM_NAME } from './evm.js'
import { seedToWords } from './phrase.js'

const byId = id => document.getElementById(id)
const app = byId('app'), ghost = byId('ghost'), modal = byId('modal'), veil = byId('veil'), gate = byId('gate'), chatp = byId('chatp')
const sleep = ms => new Promise(r => setTimeout(r, ms))
const icon = n => `<svg class="i"><use href="#i-${n}"/></svg>`
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

// Everything must be in memory before the internet goes off, fonts included.
const orderModel = loadOrderModel('q404.bin').catch(() => null)     // Q404-0.1, reads orders
const sparkModel = loadSpark('q404-spark.gguf').catch(() => null)   // Q404 Spark (20 MB), the chat model; the app works without it
;["400 20px 'Jersey 10'", '400 15px Inter', '600 15px Inter', "14px 'JetBrains Mono'"].forEach(f => document.fonts.load(f).catch(() => {}))

// ---- Online / offline, and the surfaces a vault screen can be drawn on (the page, or a chat reply) -----------------
const surfaces = new Set()
const net = () => {
  const on = navigator.onLine
  surfaces.forEach(s => s.watch(on))
  if (!byId('gate').hidden && location.hash === '#game') showGate('game')
}
addEventListener('online', net); addEventListener('offline', net)

const WIFI = off => `<svg viewBox="0 0 24 24" fill="none" stroke="#1E1650" stroke-width="2" stroke-linecap="round"><path d="M2 8.5a15 15 0 0 1 20 0"/><path d="M5 12a10 10 0 0 1 14 0"/><path d="M8.5 15.5a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1" fill="#1E1650"/>${off ? '<path d="M3 3l18 18" stroke="#c0263b" stroke-width="2.6"/>' : ''}</svg>`
// Before the app says "turn off your internet" it makes sure everything works offline: the models are in memory and the
// service worker has stored every file (without a service worker, the open tab must simply not be reloaded).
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

// The gate over one step: the form behind it cannot be touched until the internet is in the state the step needs
// (off to sign, on to read or send). It lifts by itself when the player switches.
function gateOn(el, screen) {
  return (html, need, title, text, watch = () => {}, extra = '') => {
    const ok = need === 'offline' ? '✓ Internet is off. You can sign now.' : /back on/.test(title) ? '✓ Internet is back on. You can send now.' : ''
    screen(`<div class="gated">${ok ? `<div class="netok" hidden>${ok}</div>` : ''}${html}</div><div class="ngate" hidden><div class="box${need === 'online' ? ' on' : ''}">${WIFI(need === 'offline')}<b>${title}</b><p>${text}</p>${extra}</div></div>`, on => {
      const block = need === 'offline' ? on : !on
      const g = el.querySelector('.ngate'); if (!g) return
      g.hidden = !block
      const line = el.querySelector('.netok'); if (line) line.hidden = block
      el.querySelector('.gated').inert = block
      watch(on)
    })
    if (need !== 'offline') return
    const box = el.querySelector('.ngate .box'), paint = st => {
      if (!box.isConnected) return stopCheck()
      box.className = st.ready ? 'box' : 'box wait'
      box.innerHTML = st.ready
        ? `${WIFI(true)}<span class="rdy">✓ Ready offline</span><b>${title}</b><p>${text}${st.tab ? ' Do not close or reload this page while offline.' : ''}</p>`
        : `${WIFI(false)}<b>Getting ready for offline</b><p>Do not turn your internet off yet. ${st.total ? `Saving: ${st.have} of ${st.total} files.` : 'Loading the app files.'}</p>`
    }
    const stopCheck = whenOfflineReady(paint)
    paint(offlineState || { ready: false, have: 0, total: 0 })
  }
}

// ---- Sheets: a vault step over the dashboard, or a menu step -----------------------------------------------------
function sheetOff() { app.classList.remove('sheet'); ghost.hidden = true; ghost.innerHTML = ''; if (modal.hidden) veil.hidden = true }
function closeModal() { modal.hidden = true; modal.innerHTML = ''; if (!app.classList.contains('sheet')) veil.hidden = true; mark() }
const xButton = (root, fn) => { const x = Object.assign(document.createElement('button'), { className: 'sx', textContent: '✕' }); x.setAttribute('aria-label', 'Close'); x.onclick = fn; root.prepend(x) }
function showModal(html) {
  modal.innerHTML = html; modal.hidden = false; veil.hidden = false; xButton(modal, closeModal); modal.scrollTop = 0
  return s => modal.querySelector(s)
}

const page = { watch: () => {} }
surfaces.add(page)
function screen(html, watch = () => {}) {
  app._rw = null
  const home = html.includes('data-home=') || html.includes('data-page=')
  if (home) { sheetOff(); app.innerHTML = html; scrollTo(0, 0) }
  else {
    if (!app.classList.contains('sheet')) { ghost.innerHTML = app.innerHTML; ghost.hidden = false; app.classList.add('sheet'); veil.hidden = false }
    app.innerHTML = html; app.scrollTop = 0; xButton(app, () => ['swap', 'bridge', 'perps', 'launch', 'billboard'].includes(current) || onEvmSide() ? tab(current) : vault.close())
  }
  page.watch = watch; net()
}
const gateScreen = gateOn(app, screen)

// ---- The key, asked for when the DeFi tools are first opened ------------------------------------------------------
let key = null, vault = null, launch = null, billboard = null, evmScreens = null, teach = null, assistant = null, signingIn = null
function signIn() {
  return signingIn ||= ensureKey({ quick: true, careful: true, onBack: () => { signingIn = null; location.hash = '' } }).then(k => {
    key = k
    vault = createVault({ app, key, screen, gateScreen, confirmPin,
      ...(evmLive() && { fundFromEvm: o => evmScreens.fund(o), evmName: EVM_NAME,
        xlayer: { name: EVM_NAME, card: () => evmScreens.card(), refresh: () => evmScreens.refresh(), balance: () => evmScreens.usdcText(), open: () => openSide('evm'), deposit: () => evmScreens.deposit() } }) })
    evmScreens = createEvm({ app, key, screen, confirmPin, toBridge: () => tab('bridge'), bridgeOut: order => vault.bridgeOrder(order),
      solana: { balance: () => vault.solText(), open: () => openSide('sol'), deposit: () => vault.deposit(), shown: () => current !== 'vault' || side === 'evm' } })
    launch = createLaunch({ app, kit: vault.launchKit })
    billboard = createBillboard({ app, kit: vault.billboardKit })
    // No Launch button until the fee program is live. Once it is, Launch takes LP's place in the bottom bar and LP moves to More.
    if (!vault.launchKit.net().feeProgram) document.querySelectorAll('[data-go="launch"]').forEach(b => b.remove())
    else { document.querySelector('#tabbar [data-go="lp"]')?.remove(); document.querySelector('#tabbar [data-go="launch"]').hidden = false }
    teach = startTeach({ getKey: () => key, getModel: () => readyModel })
    recheckBind(key); addEventListener('online', () => recheckBind(key))
  })
}
let readyModel = null; orderModel.then(m => { readyModel = m })

// ---- The Vault page holds both vaults: Solana (required) and X Layer (optional, evm.js). ------------------------
let side = 'sol'
function openSide(s) { side = s; closeModal(); tab('vault') }
const onEvmSide = () => current === 'vault' && side === 'evm'

// ---- Navigation --------------------------------------------------------------------------------------------------
let current = 'vault'
// on phones everything that is not in the bottom bar lives under More, so More stays lit there
const mark = () => document.querySelectorAll('[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === current || (b.dataset.go === 'more' && !['vault', 'swap', 'bridge', 'perps', document.querySelector('#tabbar [data-go="lp"]') ? 'lp' : 'launch'].includes(current))))
// Bridge, perps and LP have their place in the menu; they say plainly that they are not live
function soon(title, line, rows) {
  app.innerHTML = `<h1>${title}</h1><p class="sub"><b class="soonb">Coming soon</b> ${line}</p>
    <div class="review">${rows.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('')}</div>
    <div class="btns"><button class="go" data-go="swap">Go to Swap</button></div>
    <div class="wide" aria-hidden="true">${icon(current)}</div>`
}
function tab(t, prefill) {
  document.querySelector('.picker')?.remove()
  closeModal(); page.watch = () => {}; sheetOff()
  current = t; mark(); document.body.dataset.tab = t
  app.hidden = false; teachPage.hidden = true
  if (t !== 'teach') teach.toggle(false)
  if (PAGES.includes(t)) return showPage(t)
  if (t === 'vault') { if (side !== 'evm') return vault.open(); vault.reset(); return evmScreens.open() }
  if (t === 'swap') return vault.open({ swap: prefill || {} })
  if (t === 'rewards') { app.innerHTML = ''; scrollTo(0, 0); return rewardsScreen(app, key, {}) }
}
// Menu entries are pages of their own. Popups are only for doing something: deposit, send, sign, PIN.
const PAGES = ['bridge', 'perps', 'lp', 'launch', 'billboard', 'backup', 'security', 'install', 'teach']
const teachPage = byId('teachpage')
function showPage(t) {
  vault.reset(); app._rw = null; scrollTo(0, 0)
  if (t !== 'teach') return void MENU[t]()
  app.hidden = true; teachPage.hidden = false; teach.toggle(true)
  const panel = byId('teach'); if (panel) teachPage.append(panel)
}
let securityTab = 'key'
const SECURITY = {
  key: { tab: 'Your key', art: 'key', title: 'It stays on your device', points: [
    'Your key is made in this browser and kept here. We never receive it.',
    'It is saved encrypted (AES-256). The lock comes from your password, at least 15 characters.',
    'Where your device supports it, a passkey (fingerprint or face) can open it too.',
    'There is no email login and no password reset, because we hold nothing to reset.'], cards: [
    ['What the key is', 'An ML-DSA-44 key, a post-quantum signature standard. It is made from your 24 words.'],
    ['A password is not enough', 'It only unlocks the ML-DSA key saved in this browser. On another computer it opens nothing: there you need your 24 words.'],
    ['What you can do', 'Use a long sentence only you know. Do not clear this browser before your 24 words are on paper.']] },
  backup: { tab: 'Backup', art: 'paper', title: '24 words, on paper', go: ['backup', 'Back up now'], points: [
    'The 24 words bring your key back on a new device, or if you forget the password.',
    'Anyone who has them can take what is in your vault. Never share or screenshot them.',
    'Lose them and the password, and nobody can recover it. Not even us.',
    'A new key asks twice before it is used: are the words on paper?'], cards: [
    ['One set of words', 'The same 24 words open your Solana vault, and your X Layer vault when you use it without an EVM wallet.'],
    ['Not a wallet phrase', 'Do not type these words into Phantom or any other wallet. They are your Brainblox key.'],
    ['What you can do', 'Write them in order, keep the paper somewhere safe and dry, and read it back once to check.']] },
  sign: { tab: 'Signing', art: 'sign', title: 'Nothing moves without you', points: [
    'Every vault order is approved with your ML-DSA-44 key, a post-quantum signature.',
    'You confirm with your password or passkey before it is signed.',
    'If you post an order for a relayer to run, it can only run what you approved.',
    'Each order is signed for one use, so an old one cannot be run again.'], cards: [
    ['Two signatures', 'An order needs your ML-DSA-44 approval and a second signature: the vault key on Solana, the gas key or your wallet on X Layer.'],
    ['Who checks it', "On Solana, new vaults use Blueshift's Vector program to check the ML-DSA-44 signature on chain."],
    ['What you can do', 'Read the amount and the address on the review screen before you confirm. A sent order cannot be taken back.']] },
  chat: { tab: 'Chat', art: 'chat', title: 'The chat only prepares', points: [
    'Q404 runs in your browser and turns your words into an order.',
    'It cannot sign or send by itself. You check the order and confirm it.',
    'Confirming asks for your password or passkey, the same as the buttons do.'], cards: [
    ['It can be wrong', 'A model can misread a number, a token or an address. The review screen shows what will really be signed.'],
    ['Never paste these', 'Your 24 words and your password do not belong in the chat, or in any message to anyone.'],
    ['What you can do', 'Check the amount, token and address every time, and try a small amount first.']] },
  audit: { tab: 'Audit', art: 'audit', title: 'Not audited yet', points: [
    'No outside auditor has checked the programs.',
    'The deployer can still upgrade them.',
    'The source is public: <a href="https://github.com/anontzi/bloxvault-gate" target="_blank" rel="noopener">github.com/anontzi/bloxvault-gate</a>.'], cards: [
    ['What is proven', 'Lean proofs cover the Lean gate and balance guard. They do not cover the Vector path or the Rust program.'],
    ['What we rely on', "Blueshift's Vector program and verifier. Blueshift can still upgrade them, and their audit is not complete."],
    ['What you can do', 'Keep amounts small, and only put in what you can afford to lose.']] },
}
const MENU = {
  bridge() {
    if (evmLive()) return evmScreens.bridge()
    soon('Bridge', 'Not live yet. Do not send funds to any EVM address.', [['Route', 'Solana ⇄ X Layer'], ['Token', 'USDC, through Circle’s CCTP']])
  },
  perps() { vault.perps() },
  launch() { launch.open() },
  billboard() { billboard.open() },
  lp() { soon('LP', 'Provide liquidity from your vault. Not in the app yet.', [['Status', 'On the roadmap']]) },
  more() {
    const items = [['lp', 'lp', 'LP', 'Provide liquidity'], ['launch', 'rocket', 'Launch', 'Create a coin from your vault'], ['billboard', 'rocket', 'Billboards', 'Your ad in Brainblox City'], ['rewards', 'gift', 'Rewards', 'Claim and bind'], ['teach', 'teach', 'Teach Q404', 'Help train the next model'], ['backup', 'key', 'Backup & restore', 'Your 24 words'],
      ['install', 'install', 'Install app', 'On your Home Screen'], ['security', 'shield', 'Security', 'Where your key lives'], ['home', 'home', 'Home', 'Game or DeFi tools']]
      .filter(([go]) => !document.querySelector(`#tabbar [data-go="${go}"]`) && (go !== 'launch' || vault?.launchKit.net().feeProgram) && (go !== 'billboard' || vault?.billboardKit.net().program) && (go !== 'lp' || vault?.launchKit.net().feeProgram))
    const $ = showModal(`<h1>More</h1><div class="menu">${items.map(([go, i, t, s]) => `<button data-go="${go}">${icon(i)}<span>${t}<small>${s}</small></span></button>`).join('')}</div>`)
  },
  backup() {
    app.innerHTML = `<h1>Backup & restore</h1><p class="sub">Your 24 words are the only backup of your key. There is no password reset.</p>
      <div class="menu"><button id="show">${icon('key')}<span>Show my 24 words<small>Write them on paper</small></span></button>
      <button id="restore">${icon('install')}<span>Restore from 24 words<small>Bring a key to this device</small></span></button></div><div class="wide" aria-hidden="true">${icon('key')}</div>`
    const $ = q => app.querySelector(q)
    $('#show').onclick = async () => {
      closeModal()
      if (!await confirmPin(key, 'show your 24 words')) return
      const q = showModal(`<h1>Your 24 words</h1><p class="sub">Never share them. Not a Solana wallet phrase.</p>
        <div class="words">${seedToWords(key.seed).map((w, i) => `<span><i>${i + 1}</i>${w}</span>`).join('')}</div>
        <div class="btns"><button class="go" id="done">I wrote them down</button></div>`)
      q('#done').onclick = closeModal
    }
    $('#restore').onclick = () => {
      const q = showModal(`<h1>Restore a key</h1><p class="sub">The key you restore <b>replaces</b> the one on this device. Make sure you have the current 24 words first.</p>
        <div class="btns"><button class="go" id="go">I have them, continue</button></div>`)
      q('#go').onclick = async () => { closeModal(); if (await ensureKey({ quick: true, restore: true })) location.reload() }
    }
  },
  install() {
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const body = standalone ? '<p class="sub">Brainblox is already installed on this device.</p>'
      : installPrompt ? '<p class="sub">Add Brainblox to your Home Screen. It opens like an app, also offline.</p><div class="btns"><button class="go" id="do">Install</button></div>'
      : ios ? '<p class="sub">On iPhone or iPad:</p><ol class="steps"><li>Open this page in <b>Safari</b>.</li><li>Tap <b>Share</b> (the square with an arrow).</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol><div class="warn">The installed app has its own storage. Have your 24 words ready to restore your key there.</div>'
      : '<p class="sub">In your browser menu, choose <b>Install app</b> or <b>Add to Home Screen</b>.</p>'
    app.innerHTML = `<h1>Install app</h1>${body}<div class="note" id="off">Checking offline files…</div><div class="wide" aria-hidden="true">${icon('install')}</div>`
    const $ = q => app.querySelector(q)
    $('#do') && ($('#do').onclick = async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; MENU.install() })
    const stop = whenOfflineReady(st => {
      const el = app.querySelector('#off'); if (!el) return stop()
      el.textContent = st.tab ? (st.ready ? 'Ready while this tab stays open.' : 'Loading…') : st.ready ? `✓ Ready offline: ${st.total} of ${st.total} files.` : `Saving for offline: ${st.have} of ${st.total} files.`
    })
  },
  security() {
    app.innerHTML = `<h1>Security</h1><div class="sectabs" role="tablist">${Object.entries(SECURITY).map(([k, t]) => `<button role="tab" data-v="${k}">${t.tab}</button>`).join('')}</div>
      <div class="secbody"><div class="sectop"><div class="secart" id="art"></div><div id="sectext"></div></div><div class="seccards" id="seccards"></div></div>
      <div class="note">Please only use small amounts until the audit is done.</div>`
    const show = k => {
      const t = SECURITY[k]; securityTab = k
      app.querySelectorAll('.sectabs button').forEach(b => { b.classList.toggle('on', b.dataset.v === k); b.setAttribute('aria-selected', b.dataset.v === k) })
      app.querySelector('#sectext').innerHTML = `<h2>${t.title}</h2><ul>${t.points.map(p => `<li>${p}</li>`).join('')}</ul>${t.go ? `<div class="btns"><button class="go" data-go="${t.go[0]}">${t.go[1]}</button></div>` : ''}`
      app.querySelector('#seccards').innerHTML = t.cards.map(([h, p]) => `<section><h3>${h}</h3><p>${p}</p></section>`).join('')
      // the picture is extra: the page reads the same without it
      import('./app-build-scene.js').then(s => { const at = app.querySelector('#art'); if (at && securityTab === k) s.mount(at, t.art) }).catch(() => {})
    }
    app.querySelector('.sectabs').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.v) }
    show(securityTab)
  },
}
let installPrompt = null
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e })
document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]')?.dataset.go; if (!go || !key) return
  if (go === 'home') { closeModal(); location.hash = ''; return }
  if (MENU[go] && !PAGES.includes(go)) return MENU[go]()
  location.hash = go === current ? location.hash : go
  if (go === current) tab(go)
})
veil.onclick = () => { if (!modal.hidden) closeModal() }

// ---- Chat: Q404 Spark, with the swap done inside the conversation -------------------------------------------------
const spark = { ask: async q => (await sparkModel)?.ask(q) || '' }
const log = [{ who: 'bot', text: 'Hi, I am Q404 Spark. I run on this device, so we can chat offline. Tell me a swap, like "swap 0.2 SOL to USDC". Prices and sending need internet. You confirm every order with your password or passkey.', ex: ['turn half a sol into usdc', EXAMPLES[1]] }]
let lastSwap = null, busy = false, flow = null
const box = byId('chat')
function draw() {
  box.replaceChildren(...log.map(m => {
    if (m.el) return m.el
    const d = document.createElement('div'); d.className = `msg ${m.who}`
    d.innerHTML = `${esc(m.text)}${m.acts ? `<div class="ex">${m.acts.map(([a, l]) => `<button data-act="${a}"${m.done ? ' disabled' : ''}>${l}</button>`).join('')}</div>` : ''}${m.help ? `<table>${HELP.filter(([c]) => c !== 'review').map(([c, t]) => `<tr><td>${esc(c)}</td><td>${esc(t)}</td></tr>`).join('')}</table>` : ''}${m.ex ? `<div class="ex">${m.ex.map(x => `<button data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}`
    return d
  }))
  box.scrollTop = box.scrollHeight
}
// The vault's own swap steps, drawn as a reply in the chat: price, PIN, send.
function startFlow(swap) {
  if (flow) { flow.el.inert = true; surfaces.delete(flow.surface) }
  const el = Object.assign(document.createElement('div'), { className: 'msg bot flow' }), surface = { watch: () => {} }
  const show = (html, watch = () => {}) => {
    const state = html.match(/data-home="(\w+)"/)?.[1]
    if (state === 'open') { el.innerHTML = 'Closed. Your balance and history are on the Vault tab.'; watch = () => {} }
    else if (state === 'make') { el.innerHTML = 'You do not have a vault yet. <div class="ex"><button data-act="mkvault">Make one</button></div>'; watch = () => {} }
    else el.innerHTML = html
    surface.watch = watch; net(); el.scrollIntoView({ block: 'start' })
  }
  flow = { el, surface }
  surfaces.add(surface)
  log.push({ el })
  draw()
  createVault({ app: el, key, screen: show, gateScreen: gateOn(el, show), confirmPin }).open({ swap: { ...swap, auto: true } })
}
async function say(text) {
  if (!text.trim() || busy) return
  busy = true
  log.push({ who: 'me', text })
  const pending = assistant.ask(text), m = { who: 'bot', text: '…' }
  log.push(m); draw()
  const r = await pending
  const step = Math.max(2, Math.ceil(r.text.length / 60))
  for (let i = step; i < r.text.length; i += step) { m.text = r.text.slice(0, i); draw(); await sleep(16) }
  if (r.vault) lastSwap = r.vault
  const go = r.review && r.vault
  Object.assign(m, { text: go ? 'Order ready. Checking the price…' : r.text, help: r.help, ex: r.unknown ? EXAMPLES : null, acts: !go && r.ready ? [['open', 'Continue'], ['drop', 'Cancel']] : null })
  busy = false; draw()
  if (go) startFlow(r.vault)
}
box.onclick = e => {
  const b = e.target.closest('button'); if (!b) return
  if (b.dataset.act === 'mkvault') { toggleChat(false); return void (location.hash = 'vault') }
  if (b.dataset.act) {
    const m = log.find(x => x.acts?.some(([k]) => k === b.dataset.act) && !x.done); if (m) m.done = true
    if (b.dataset.act === 'drop') { assistant.reply('clear'); lastSwap = null; log.push({ who: 'bot', text: 'Cancelled.' }); return draw() }
    draw(); if (lastSwap) startFlow(lastSwap)
    return
  }
  const q = b.dataset.q; if (!q) return
  if (q.includes('<')) { byId('q').value = q.replace(/\s*<[^>]+>/, ' ').trimEnd() + ' '; byId('q').focus() } else say(q)
}
byId('ask').onsubmit = e => { e.preventDefault(); const q = byId('q'); say(q.value); q.value = '' }
byId('chips').onclick = e => { const q = e.target.closest('button')?.dataset.q; if (q) say(q) }
async function toggleChat(on) {
  chatp.hidden = !on; byId('fab').hidden = on; document.body.classList.toggle('chatting', on)
  if (!on) return
  assistant ||= createAssistant(await orderModel, spark)
  draw()
  if (matchMedia('(pointer: fine)').matches) byId('q').focus()
}
byId('fab').onclick = () => toggleChat(true)
byId('chatx').onclick = () => toggleChat(false)
// On a phone the keyboard shrinks the visible area: keep the chat inside it.
window.visualViewport?.addEventListener('resize', () => { chatp.style.height = innerWidth <= 860 ? visualViewport.height + 'px' : ''; box.scrollTop = box.scrollHeight })

// ---- First screen: Game or DeFi tools ----------------------------------------------------------------------------
const LOGO = '<div class="logo"><img src="logo.svg" alt="">Brainblox</div>'
function showGate(which) {
  gate.hidden = false
  // the same moving city and characters as the game's menu; the app still works if it cannot load
  if (!new URLSearchParams(location.search).has('embed')) import('./menu3d.js').catch(() => {})
  if (which === 'home') {
    gate.innerHTML = `${LOGO}<div class="gopts">
      <button data-to="game">${icon('game')}<b>Game</b><span>Online City and Offline Game</span><em>Play</em></button>
      <button data-to="vault">${icon('vault')}<b>DeFi Tools</b><span>Vault, swap and rewards</span><em>Open</em></button></div>`
  } else {
    gate.innerHTML = `<button class="back" data-to="">‹ Back</button>${LOGO}<div class="gopts">
      <button data-play="city"${navigator.onLine ? '' : ' disabled'}><b>Online City</b><span>Token towers, billboards, DeFi tools and the NFT hunt</span><em>${navigator.onLine ? 'Enter' : 'Needs internet'}</em></button>
      <button data-play="off"><b>Offline Game + XP</b><span>DeFi tools city and XP, no internet needed</span><em>Play</em></button></div>`
  }
}
gate.onclick = e => {
  const b = e.target.closest('button'); if (!b) return
  if (b.dataset.to !== undefined) return void (location.hash = b.dataset.to)
  if (b.dataset.play) {
    // the game reads these, so it starts in the chosen mode without its own first menu
    try { localStorage.setItem('brainblox-hunt-mode', b.dataset.play); sessionStorage.setItem('brainblox-gate', 'play') } catch {}
    location.href = 'play.html'
  }
}

// ---- Routes: #(nothing) first screen, #game, #vault, #swap, #rewards, #assistant. A link like
// /app#swap&from=sol&to=usdc&amount=0.2 opens the swap filled in (the game uses it). --------------------------------
function readSwap(h) {
  const q = new URLSearchParams(h.slice(5)), pick = (k, ok) => { const v = q.get(k) || ''; return ok.test(v) ? v : '' }
  const sw = { from: pick('from', /^(sol|usdc)$/) || 'sol', to: pick('to', /^(sol|usdc|other)$/), mint: pick('mint', /^[1-9A-HJ-NP-Za-km-z]{32,44}$/), amount: pick('amount', /^\d{1,12}(\.\d{1,9})?$/), dest: pick('dest', /^[1-9A-HJ-NP-Za-km-z]{32,44}$/) }
  sw.where = sw.dest || sw.to === 'other' ? 'address' : 'vault'
  if (!sw.to) delete sw.to
  return sw
}
let routing = 0
// The game opens one tool at a time in a window (?embed=1): no menus, header or chat, only that tool.
const EMBED = new URLSearchParams(location.search).has('embed') && parent !== window
document.documentElement.classList.toggle('embed', EMBED)
async function route() {
  const mine = ++routing
  let h = location.hash.slice(1), prefill = null
  // inside a game window there is no first screen: going back to it closes the window
  if (EMBED && (h === '' || h === 'game')) return parent.postMessage({ brainblox: 'close' }, location.origin)
  if (h.startsWith('swap&')) { prefill = readSwap(h); h = 'swap'; history.replaceState(null, '', location.pathname + location.search + '#swap') }
  closeModal(); toggleChat(false); document.querySelector('.picker')?.remove()
  if (h === '' || h === 'game') return showGate(h || 'home')
  gate.hidden = true
  await signIn()
  if (mine !== routing) return
  const page = h.startsWith('billboard&') ? 'billboard' : h.startsWith('launch&') ? 'launch' : h   // one board or the rewards: the billboard screen reads the rest
  tab(['swap', 'rewards', ...PAGES].includes(page) ? page : 'vault', prefill)
  if (h === 'assistant') toggleChat(true)
}
addEventListener('hashchange', route)
net()
route()
