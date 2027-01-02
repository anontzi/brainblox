// The Vault of the app: a BloxVault Gate (v3) vault on Solana mainnet, made and used from the same 24 words.
// Two keys come from the words: ML-DSA-44 approves every order, and an Ed25519 "vault key" signs the transaction.
// The vault key's address is the setup address: the user sends SOL there once, and the vault is made with it.
// Every order has two ways to run: the user runs it from the setup address, or posts it to the open relay yard on
// Solana Edgenet, where anyone can run it for the fee signed in it. Because the vault key signs, signing is online.
// The server at relayerUrl gives the page its RPC and Jupiter prices, and is one of the yard's runners. The programs are not audited and the deployer can still upgrade them.
// The old open relay vault (v1) has no screen here any more: tools/exit-v1.mjs in brainblox-openrelay moves it out.
import * as BV from './vendor/bloxvault3.js'
import qrcode from './vendor/qr.js'

const MAINNET = {
  vector: true,   // new vaults approve orders through Blueshift's Vector program (ML-DSA-44)
  network: 'mainnet',
  lean: 'TSzJMe5ayZsTfEDk43USkwuQXseC4NbrneZrkot8krH',
  executor: '9i9q7tvUqJ1gCASrXMGA9EGdweBS8AQpn6cwHYC2Fb4C',
  guard: '9SMFvPQ4fYW5f2iutEcHsFjXPguyzqPQALKn4JQk4foa',
  scratch: '9j69TeTCmgJDoHj8zSFAt7zGf2RczMaTEJRtTMfHKqkZ',
  burnMint: 'FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump',
  pool: { address: 'Ek2LqUWXzBt3rLu7W8qZo5GBq8Piz2KKPv8qhrLesTKX', base: 'GMos6VveSZsqH51HcFTCScLDzA3wVB1xcJT3AfuFj4jE', quote: '7gxKf98yiPLqVYhfXRV6J9zJ6UNTXQGKvpP5t4ca3WyE' },
  relayerUrl: 'https://vault-relay.brainblox.world',
  usdc: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  // Launch stays "Coming soon" until the fee program is deployed and these three are filled in.
  // `platform` is built into the program and gets the video fee. `url` is the relayer that keeps the banners.
  billboard: { program: 'DzJ4X7mrMsDsH9ZuqZnQSmxjsabcEqCQjjJGj2Mxd39v', platform: 'HUV9A9SNTegBpe9oz2z618CHQu9AT8S27wXCLLAFRVaL', url: 'https://vault-relay.brainblox.world' },
  launch: { feeProgram: 'CXFbtTkYgk9SHP5AL3jVm3BjacNtdCf2JGmKqndnsmVJ', platform: 'HUV9A9SNTegBpe9oz2z618CHQu9AT8S27wXCLLAFRVaL', files: 'https://vault-relay.brainblox.world/launch' },
}
// For testing on this computer only: localStorage['brainblox-vault3-test'] (JSON) replaces fields.
let NET = MAINNET
try { if (['localhost', '127.0.0.1'].includes(location.hostname)) NET = { ...MAINNET, ...JSON.parse(localStorage.getItem('brainblox-vault3-test') || '{}') } } catch {}

const BURN = 69n * 1_000_000n          // BBLX burned by every order (6 decimals)
const RENT_FLOOR = 890_880n            // an account with SOL in it keeps at least this, or nothing
const EXPLORER = 'https://solscan.io'
const EXIT_DOCS = 'https://docs.brainblox.world/openrelay/exit'
const svg = d => `<svg class="i" viewBox="0 0 24 24"><path d="${d}"/></svg>`
const ICON = { down: svg('M12 4v14M6 12l6 6 6-6'), up: svg('M12 20V6M6 12l6-6 6 6'), bridge: '<svg class="i" viewBox="0 0 24 24"><path d="M3 7v12M21 7v12M3 14h18M3 9c4 6 14 6 18 0"/></svg>', swap: svg('M7 7h13l-4-4M17 17H4l4 4') }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const short = a => a.slice(0, 4) + '…' + a.slice(-4)
const validSol = a => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a || '')
const toUnits = (s, dec) => { const m = String(s).trim().replace(',', '.').match(new RegExp(`^(\\d+)(?:\\.(\\d{0,${dec}}))?$`)); return m ? BigInt(m[1]) * 10n ** BigInt(dec) + BigInt((m[2] || '').padEnd(dec, '0') || 0) : null }
const fmt = (raw, dec) => (Number(raw) / 10 ** dec).toLocaleString('en-US', { maximumFractionDigits: Math.min(dec, 6) })
/** The exact number, for putting into an input. */
const plain = (raw, dec) => { const s = raw.toString().padStart(dec + 1, '0'); return (s.slice(0, -dec || undefined) + (dec ? '.' + s.slice(-dec) : '')).replace(/\.?0+$/, '') }
const sol = l => fmt(l, 9)
const up3 = l => (l + 999_999n) / 1_000_000n * 1_000_000n   // rounded up to 0.001 SOL
// One top-up covers opening, leaves SOL in the vault to use it, and keeps some at the setup address for fees.
const FIRST_TOPUP = 110_000_000n, VAULT_SOL = 20_000_000n

// The vault engine, made once.
let ready = null, rpc = null
function connect() {
  return ready ||= (async () => {
    const quote = async q => {
      const x = await fetch(NET.relayerUrl + '/quote?' + new URLSearchParams(q)), j = await x.json()
      if (j.error) throw new Error(j.error)
      return j
    }
    const pause = NET.pause ? { pause: NET.pause } : {}
    return BV.createVaultEngine({
      config: NET, chain: (rpc = BV.rpcChain(NET.relayerUrl + '/rpc', pause)), quote,
      yard: BV.edgenetYard({ ...(NET.yardUrl && { url: NET.yardUrl }), ...pause }), wait: () => new Promise(res => setTimeout(res, 1500)),
    })
  })().catch(e => { ready = null; throw e })
}

export const NETWORK_NAME = NET.network

/** What the bridge needs of the Solana vault of this key. */
export async function solanaSide(key) {
  const engine = await connect(), keys = await BV.keysFromSeed(key.seed), vault = await engine.find(keys)
  const side = { engine, keys, vault, usdc: 0n, hasUsdcAccount: false }
  if (vault.status !== 'open') return side
  side.usdcAccount = await BV.ataOf(vault.authority, BV.solAddress(NET.usdc), BV.TOKEN_PROGRAM)
  const held = await engine.holdings(vault), mine = held.tokens.find(t => t.mint === NET.usdc)
  side.usdc = mine?.amount ?? 0n
  side.hasUsdcAccount = await engine.hasAccount(side.usdcAccount)
  return side
}
let making = null   // a vault being made goes on even if the user looks at another screen

// ---- The two vaults on the Vault screen: Solana (required) and X Layer (optional), two cards of the same size. The
// selected one is filled, and everything under the cards belongs to it: one screen, one chain. -------------------
export const chainName = (logo, name) => `<img class="chain" src="vendor/coins/${logo}.png" alt="">${name}`
export function vaultCards(active, open, other) {
  const second = `<button class="vother" id="oth"><span>${other.label}</span><b>${other.value}</b><small>${other.note || 'Open ›'}</small></button>`
  return `<div class="vcards ${active}">${active === 'sol' ? open + second : second + open}</div>`
}
export function depositChoice(app, show, { sol, evm, evmName }) {
  show(`<h1>Deposit</h1><p class="sub">To which vault?</p><div class="pick">
    <button id="dsol"><i class="tk">S</i><span><b>Solana</b><small>SOL or any token</small></span></button>
    <button id="devm"><i class="tk">X</i><span><b>${evmName}</b><small>USDC or OKB · optional</small></span></button></div>`)
  app.querySelector('#dsol').onclick = sol
  app.querySelector('#devm').onclick = evm
}

export function createVault({ app, key, screen, confirmPin, fundFromEvm, evmName, xlayer }) {
  const $ = s => app.querySelector(s)
  let after = null, afterLabel = ''   // set for a bridge or Perps: result screens return there, not to the vault
  const leave = () => { if (after) return after(); vault = null; home() }
  let engine = null, keys = null, vault = null, held = null, wantSwap = null, turn = 0, poll = 0
  let solText = null   // the SOL balance last shown, for the card on the X Layer side

  const store = () => `brainblox-vault3-${vault.authority}`
  // the public address, so the game's My Vault panel can show what it holds
  const remember = () => { try { if (vault?.status === 'open') localStorage.setItem('brainblox-vault-authority', vault.authority) } catch {} }
  const history = () => { try { return JSON.parse(localStorage.getItem(store())) || [] } catch { return [] } }
  const note = (text, tx) => { try { localStorage.setItem(store(), JSON.stringify([{ text, tx, at: Date.now() }, ...history()].slice(0, 100))) } catch {} }
  const pendingKey = () => store() + '-pending'
  const getPending = () => { try { return JSON.parse(localStorage.getItem(pendingKey())) } catch { return null } }
  const setPending = p => { try { p ? localStorage.setItem(pendingKey(), JSON.stringify(p, (_, v) => typeof v === 'bigint' ? String(v) : v)) : localStorage.removeItem(pendingKey()) } catch {} }
  const review = rows => rows.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')
  const link = (kind, id, text) => `<a href="${EXPLORER}/${kind}/${id}" target="_blank" rel="noopener">${text} ↗</a>`
  const show = (html, watch) => { clearInterval(poll); screen(html, watch) }
  const copyable = (button, text) => button && (button.onclick = () => navigator.clipboard?.writeText(text).then(() => { button.textContent = 'Copied' }))
  function qr(canvas, text) {
    const q = qrcode(0, 'M'); q.addData(text); q.make()
    const n = q.getModuleCount(), sc = 5; canvas.width = canvas.height = (n + 8) * sc; const g = canvas.getContext('2d')
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.fillStyle = '#1E1650'
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * sc, (y + 4) * sc, sc, sc)
  }
  const solscanSig = s => typeof s === 'string' ? s : s?.signature

  // ---- Reading ------------------------------------------------------------------------------------------------
  async function load() {
    engine = await connect()
    keys ||= await BV.keysFromSeed(key.seed)
    vault = await engine.find(keys)
    if (vault.status === 'open') held = await engine.holdings(vault)
  }
  const solHeld = () => held.sol
  const orders = () => held.bblx / held.burnPerOrder
  const tokenList = () => [{ id: 'sol', mint: BV.WSOL, symbol: 'SOL', name: 'Solana', amount: held.sol, decimals: 9 },
    ...(held.bblx > 0n ? [{ id: NET.burnMint, mint: NET.burnMint, symbol: 'BBLX', name: 'Brainblox', amount: held.bblx, decimals: 6 }] : []),
    ...held.tokens.map(t => ({ id: t.mint, mint: t.mint, amount: t.amount, decimals: t.decimals, ...names(t.mint) }))]
  const known = {}
  const names = mint => mint === NET.usdc ? { symbol: 'USDC', name: 'USD Coin' } : known[mint] || { symbol: short(mint), name: 'Token' }
  async function lookUp(mint) {
    if (mint === NET.usdc || mint === NET.burnMint || known[mint]) return
    let found = null
    try { const j = await (await fetch('https://api.jup.ag/tokens/v2/search?query=' + mint)).json(); const f = (Array.isArray(j) ? j : []).find(x => x.id === mint); if (f) { learnIcon(mint, f.icon); found = { symbol: String(f.symbol).slice(0, 12), name: String(f.name).slice(0, 28) } } } catch {}
    found ||= await dexToken(mint)
    if (found) known[mint] = found
  }

  async function home() {
    const mine = ++turn
    if (making) return progressScreen()
    if (!vault) show(`<i data-home="loading"></i><h1>Vault</h1><p class="sub">Reading your vault…</p>`)
    if (!navigator.onLine) return offline()
    try { await load(); remember() } catch (e) {
      if (mine !== turn) return
      show(`<i data-home="loading"></i><h1>Vault</h1><div class="warn"><b>Cannot reach the vault service</b>Nothing is lost: your vault is on Solana. Try again in a moment.</div><p class="note">${esc(e.message)}</p><div class="btns"><button class="go" id="again">Try again</button></div>`)
      $('#again').onclick = home
      return
    }
    if (mine !== turn) return
    if (vault.status !== 'open') return makeScreen()
    if (wantSwap) { const w = wantSwap; wantSwap = null; return swapForm(w) }
    openScreen()
    Promise.all(held.tokens.map(t => lookUp(t.mint))).then(() => { if (mine === turn && $('[data-home="open"]') && held.tokens.length) openScreen() })
  }
  function offline() {
    show(`<i data-home="loading"></i><h1>Vault</h1><div class="warn"><b>You are offline</b>Turn your internet on to see and use your vault. This screen continues by itself.</div>`, on => { if (on) home() })
  }

  // ---- Making the vault: what happens, send SOL once, build ----------------------------------------------------
  async function makeScreen() {
    const mine = turn
    const [cost, have] = await Promise.all([engine.openCost(keys), engine.setupBalance(keys)])
    if (mine !== turn) return
    const partial = vault.status === 'opening', setup = keys.vaultKey.address
    const need = !partial && up3(cost) < FIRST_TOPUP ? FIRST_TOPUP : up3(cost)
    if (partial || have >= need) return readyScreen(partial, have)
    const back = have > 0n ? `<button class="ghost" id="sweep">Take ${sol(have)} SOL back</button>` : ''
    show(`<i data-home="make"></i><div class="stepn"><i class="on"></i><i></i><i></i></div>
      <h1>Make your own vault</h1><div class="warn ok"><b>Your own vault. Self-custody.</b>Only your keys move what is inside. Close it any time and the rent comes back to you.</div>
      <ol class="todo"><li class="now"><b>Send ${sol(need)} SOL once</b><small>to your setup address</small></li><li><b>The app builds your vault</b><small>keep this page open</small></li><li><b>Deposit and use it</b><small>send, receive, swap</small></li></ol>
      <div class="btns"><button class="go" id="start">Start</button>${back}</div>
      <div class="note">Not audited yet, and the programs can still be upgraded by their deployer. Keep only small amounts. Money in the old vault? <a href="${EXIT_DOCS}" target="_blank" rel="noopener">Move it out with the terminal ↗</a></div>`)
    $('#start').onclick = () => fundScreen(need)
    $('#sweep') && ($('#sweep').onclick = sweepScreen)
  }
  function fundScreen(need) {
    const setup = keys.vaultKey.address
    show(`<div class="stepn"><i class="on"></i><i></i><i></i></div><h1>Send ${sol(need)} SOL</h1>
      <p class="sub">From any Solana wallet to your <b>setup address</b>. You only do this once.</p>
      <div class="qrbox"><canvas id="vqr" aria-label="QR code of your setup address"></canvas></div>
      <div class="addr" id="va">${setup}</div>
      <div class="note" id="got">Waiting for your SOL…</div>
      <div class="btns"><button class="go" id="cp">Copy address</button><button class="ghost" id="bk">Back</button></div>
      <div class="warn"><b>Why ${sol(need)} SOL?</b>${need === FIRST_TOPUP ? `&bull; About 0.055: Solana rent. <u>Comes back when you close your vault.</u><br>&bull; 0.02: buys BBLX for your vault<br>&bull; 0.02: lands in your vault as SOL<br>&bull; The rest: fees. Leftovers stay yours.` : `Part is Solana rent, which <u>comes back when you close your vault</u>. The rest buys BBLX and pays fees.`}</div>`)
    qr($('#vqr'), setup); copyable($('#cp'), setup)
    $('#bk').onclick = () => makeScreen()
    const check = async () => {
      if (!$('#got') || !navigator.onLine) return
      try {
        const have = await engine.setupBalance(keys)
        if (!$('#got')) return
        if (have >= need) return readyScreen(false, have)
        if (have > 0n) $('#got').innerHTML = `Received <b>${sol(have)} SOL</b>. Send ${sol(need - have)} more.`
      } catch {}
    }
    poll = setInterval(check, NET.pause ? 500 : 4000); check()
  }
  function readyScreen(partial, have) {
    show(`<i data-home="make"></i><div class="stepn"><i class="on"></i><i class="on"></i><i></i></div>
      <h1>${partial ? 'Finish your vault' : 'SOL received'}</h1>
      <p class="sub">${partial ? 'Making it was interrupted. It continues where it stopped.' : `Your setup address holds ${sol(have)} SOL. Now the app builds your vault.`}</p>
      <div class="warn ok"><b>Keep this page open</b>It sends ${viaVector() ? 'a few' : 'about 25'} transactions by itself. You confirm once with your password or passkey.</div>
      <div class="err" id="err"></div><div class="btns"><button class="go" id="mk">${partial ? 'Continue' : 'Make my vault'}</button></div>`)
    $('#mk').onclick = async () => {
      if (!await confirmPin(key, 'make your vault')) return
      build()
    }
  }
  // A new vault with Vector takes a few transactions. A half-made older one still needs every step.
  const viaVector = () => NET.vector && vault?.status !== 'opening'
  function build() {
    const total = viaVector() ? 2 : BV.PREPARE_STEPS + 2
    making = { done: 0, total, vector: viaVector(), error: '' }
    progressScreen()
    const mine = making
    engine.open(keys, (stage, i) => { mine.done = stage === 'create' ? 0 : stage === 'prepare' ? i + 1 : total - 1; mine.paint?.() })
      .then(async v => { await fundVault(v); making = null; vault = v; held = await engine.holdings(v); note('Vault made'); madeScreen() })
      .catch(e => { mine.error = e.need ? `Not enough SOL: send ${sol(up3(e.need - e.have))} more to the setup address.` : e.message; mine.paint?.() })
  }
  // Move a little SOL from the setup address into the new vault. If it cannot, the SOL simply stays where it is.
  async function fundVault(v) {
    try {
      if (await engine.setupBalance(keys) < VAULT_SOL + 5_000_000n) return
      const data = new Uint8Array(12), d = new DataView(data.buffer)
      d.setUint32(0, 2, true); d.setBigUint64(4, VAULT_SOL, true)   // System Program transfer
      await engine.fromSetup(keys, payer => [{ programAddress: '11111111111111111111111111111111', data,
        accounts: [{ address: payer.address, role: 3, signer: payer }, { address: v.authority, role: 1 }] }])
    } catch {}
  }
  function progressScreen() {
    const m = making
    show(`<i data-home="loading"></i><div class="stepn"><i class="on"></i><i class="on"></i><i></i></div><h1>Building your vault</h1>
      <p class="sub">Keep this page open. It takes ${m.vector ? 'a few seconds' : 'about a minute or two'}.</p>
      <div class="bar"><i id="fill"></i></div><div class="note" id="stage"></div><div id="scene"></div><div class="err" id="err"></div><div class="btns" id="rt" hidden><button class="go" id="retry">Try again</button></div>`)
    m.paint = () => {
      if (making !== m || !$('#fill')) return
      $('#fill').style.width = Math.round(100 * m.done / m.total) + '%'
      $('#stage').textContent = m.done === 0 ? (m.vector ? 'Registering your ML-DSA key…' : 'Creating the vault account…') : m.done < m.total - 1 ? `Writing your ML-DSA key: ${m.done} of ${m.total - 2}` : 'Buying your first BBLX…'
      $('#err').textContent = m.error; $('#rt').hidden = !m.error
      $('#scene').hidden = !!m.error
      // the picture is extra: the setup goes on if it cannot load
      const step = m.done === 0 ? 'key' : m.done < m.total - 1 ? 'write' : 'buy'
      import('./app-build-scene.js').then(s => { const at = $('#scene'); if (making === m && at) s.mount(at, step) }).catch(() => {})
      $('#retry').onclick = () => { making = null; vault = null; home() }
    }
    m.paint()
  }
  function madeScreen() {
    show(`<div class="stepn"><i class="on"></i><i class="on"></i><i class="on"></i></div><h1>Your vault is ready</h1>
      <p class="sub">It holds ${fmt(held.bblx, 6)} BBLX, enough for ${orders()} orders, and ${sol(solHeld())} SOL.</p>
      <div class="warn ok"><b>Next: deposit</b>Send SOL or any token to your vault address. That is a different address from the setup address.</div>
      <div class="btns"><button class="go" id="dep">Show my vault address</button><button class="ghost" id="bk">Later</button></div>`)
    $('#dep').onclick = depositScreen
    $('#bk').onclick = home
  }

  // ---- The open vault -------------------------------------------------------------------------------------------
  const histItem = h => `<li><span>${esc(h.text)}</span><span>${h.tx ? link('tx', h.tx, 'tx') : ''}</span></li>`
  function balanceCard() {
    solText = `${sol(solHeld())} SOL`
    const card = `<div class="hero"><span>${xlayer ? chainName('sol', 'Solana') : 'SOL in vault'}</span><b>${solText}</b><button id="copya">${short(vault.authority)} · Copy</button></div>`
    return xlayer ? vaultCards('sol', card, { label: chainName('okb', xlayer.name), ...xlayer.card() }) : card
  }
  function openScreen() {
    const bblxShort = held.bblx < held.burnPerOrder, waiting = getPending()
    const notice = bblxShort ? `<div class="warn"><b>Add BBLX to use your vault</b>Every order burns 69 BBLX. Deposit 690 for 10 orders.</div>`
      : waiting ? `<div class="warn"><b>Waiting in the yard</b>${esc(waiting.what)}. <button class="maxb" id="see">See it</button></div>`
      : orders() <= 3n ? `<div class="warn"><b>Only ${orders()} order${orders() === 1n ? '' : 's'} left</b>Deposit more BBLX.</div>` : ''
    const off = bblxShort ? 'disabled' : ''
    show(`<i data-home="open"></i><h1>Your vault</h1><p class="sub">Solana · only your 24 words can move it</p>
      ${balanceCard()}
      <div class="acts"><button id="dep"><i>${ICON.down}</i>Deposit</button><button id="send" ${off}><i>${ICON.up}</i>Send</button><button id="swap" ${off}><i>${ICON.swap}</i>Swap</button>${xlayer ? `<button id="brg"><i>${ICON.bridge}</i>Bridge</button>` : ''}</div>
      ${notice}
      <ul class="assets" data-title="Assets on Solana">${tokenList().map(t => `<li>${badge(t.symbol, t.id)}<span><b>${esc(t.symbol)}</b><small>${esc(t.name)}${t.id === 'sol' ? '' : ` · ${short(t.id)}`}</small></span><em>${fmt(t.amount, t.decimals)}</em></li>`).join('')}</ul>
      <div class="links"><button id="hist">Activity</button><button id="det">Details</button><button id="rf">Refresh</button></div>
      <div class="dash"><section><h2>Activity</h2><p class="note">On Solana · saved on this device</p><ul class="vhist">${history().map(histItem).join('') || '<li><span>Nothing yet.</span></li>'}</ul></section>
      <section><h2>Details</h2><p class="note">${orders()} orders left</p><div class="review">${review(detailRows())}</div>
      <div class="btns"><button class="ghost" id="det2">Manage vault</button></div></section></div>`, on => { if (!on) offline() })
    copyable($('#copya'), vault.authority)
    $('#see') && ($('#see').onclick = () => yardScreen())
    $('#dep').onclick = depositScreen
    $('#oth') && ($('#oth').onclick = xlayer.open)
    $('#brg') && ($('#brg').onclick = () => { location.hash = 'bridge' })
    // X Layer's card shows real numbers as soon as they can be read without asking for anything
    xlayer?.refresh().then(c => { const b = $('#oth'); if (b && c) { b.querySelector('b').textContent = c.value; b.querySelector('small').textContent = c.note } }).catch(() => {})
    $('#send').onclick = () => pickSend()
    $('#swap').onclick = () => app.id === 'app' ? (location.hash = 'swap') : swapForm()
    $('#hist').onclick = historyScreen
    $('#det').onclick = detailsScreen; $('#det2').onclick = detailsScreen
    $('#rf').onclick = () => { vault = null; home() }
  }
  function depositScreen() {
    show(`<h1>Deposit</h1><p class="sub">Send SOL or any token from a wallet to your <b>vault address</b>.</p>
      <div class="qrbox"><canvas id="vqr" aria-label="QR code of your vault address"></canvas></div>
      <div class="addr" id="vaddr">${vault.authority}</div>
      <div class="btns"><button class="go" id="cpv">Copy address</button></div>
      <div class="note">Some exchanges cannot send to this kind of address. Send from a wallet.</div>`)
    qr($('#vqr'), vault.authority); copyable($('#cpv'), vault.authority)
  }
  function historyScreen() {
    const all = history()
    show(`<h1>Activity</h1><p class="sub">Saved on this device${all.length ? ` · ${all.length} in total` : ''}</p><ul class="vhist">${all.map(histItem).join('') || '<li><span>Nothing yet.</span></li>'}</ul>`)
  }
  const detailRows = () => [['Self-sign', 'no fee'], ['Run from the yard', '0.001 SOL'], ['Burn per order', '69 BBLX'], ['Audit', 'Not audited yet'], ['Programs', 'Upgradeable by the deployer']]
  async function detailsScreen() {
    const setup = await engine.setupBalance(keys).catch(() => 0n)
    show(`<h1>Manage vault</h1><p class="sub">${link('account', vault.authority, 'See it on Solscan')}</p>
      <div class="review">${review([...detailRows(), ['Setup address holds', `${sol(setup)} SOL`]])}</div>
      <div class="btns">${setup > 5_000n ? '<button class="ghost" id="sweep">Take setup SOL back</button>' : ''}<button class="ghost" id="close">Close vault</button></div>`)
    $('#sweep') && ($('#sweep').onclick = sweepScreen)
    $('#close').onclick = closeScreen
  }

  // ---- One action: who runs it, PIN, result ----------------------------------------------------------------------
  /** `rent` = what a new token account costs; `spend` = the SOL the order itself takes out of the vault. */
  async function chooseRunner({ what, rent = 0n, spend = 0n, run, back, selfOnly }) {
    if (selfOnly) return signOnly({ what, spend, run, back })
    show(`<h1>Checking…</h1>`)
    const setup = await engine.setupBalance(keys).catch(() => 0n), need = BV.SETUP_MIN + rent
    const yardFee = BV.ORDER_FEE + rent, left = solHeld() - spend
    const noSetup = setup < need, noSelf = noSetup || left < rent, noYard = setup < BV.SETUP_MIN || left < yardFee
    const option = (id, title, text, off) => `<button id="${id}" ${off ? 'disabled' : ''}><span><b>${title}</b><small>${text}</small></span></button>`
    show(`<h1>Who runs it?</h1>
      <div class="pick">${option('yard', 'Post to the yard', noYard && left < yardFee ? `Needs ${sol(yardFee)} SOL left in the vault` : `Anyone can run it for ${sol(yardFee)} SOL. Ours does after 30 s.`, noYard)}
      ${option('self', 'Self-sign', rent ? `Now. The ${sol(rent)} SOL account rent goes back to your setup address.` : 'Now, no fee. Your setup address pays the network fee.', noSelf)}</div>
      <div class="err">${noSetup ? `Your setup address needs ${sol(need)} SOL to send orders. Send it some, then try again.` : ''}</div>
      ${getPending() ? '<div class="note">This replaces the order still waiting in the yard.</div>' : ''}
      <div class="btns">${noSetup ? '<button class="go" id="cp">Copy setup address</button>' : ''}<button class="ghost" id="bk">Back</button></div>`)
    copyable($('#cp'), keys.vaultKey.address)
    $('#yard').onclick = () => act(what, () => run('yard'))
    $('#self').onclick = () => act(what, () => run('self'))
    $('#bk').onclick = back
  }
  /** An order only its owner runs (a launch: the new coin's key stays on this device). */
  async function signOnly({ what, spend, run, back }) {
    const setup = await engine.setupBalance(keys).catch(() => 0n), short_ = setup < BV.SETUP_MIN, poor = solHeld() < spend
    if (short_ || poor) {
      show(`<h1>Not enough SOL</h1><div class="warn">${poor ? `The vault needs about ${sol(spend)} SOL to create a coin.` : `Your setup address needs ${sol(BV.SETUP_MIN)} SOL to send orders.`}</div>
        <div class="btns"><button class="go" id="cp">${poor ? 'Copy vault address' : 'Copy setup address'}</button><button class="ghost" id="bk">Back</button></div>`)
      copyable($('#cp'), poor ? vault.authority : keys.vaultKey.address); $('#bk').onclick = back
      return
    }
    act(what, () => run('self'), back)
  }
  const sentence = what => what.charAt(0).toUpperCase() + what.slice(1)
  const doneTitle = what => /^swap /i.test(what) ? 'Swapped' : /^bridge /i.test(what) ? 'Bridging' : 'Sent'
  const doneText = what => /^bridge /i.test(what) ? `${sentence(what).replace(/^Bridge /, 'Sent ')}. Circle mints it there, usually within a minute.` : sentence(what).replace(/^Swap /, 'Swapped ').replace(/^Send /, 'Sent ')
  function finished(title, text, tx) {
    show(`<h1>${title}</h1><div class="warn ok"><b>${esc(text)}</b>${tx ? link('tx', tx, 'See the transaction') : ''}</div>
      <div class="btns"><button class="go" id="ok">${title === 'Vault closed' ? 'OK' : after ? afterLabel : 'Back to my vault'}</button></div>`)
    $('#ok').onclick = leave
  }
  // The price moved past the limit. A wider limit is the user's own choice: it opens the swap again, where the new
  // minimum is shown before anything is signed. 5% is the most there is.
  function priceMovedScreen(s) {
    const wider = (s.bps < 200 ? [200, 300] : s.bps < 300 ? [300] : s.bps < BV.MAX_SLIPPAGE_BPS ? [BV.MAX_SLIPPAGE_BPS] : [])
    const open = bps => swapForm({ from: s.from, to: s.to, amount: s.amount, bps })
    show(`<h1>The price moved too fast</h1><div class="warn"><b>Nothing was swapped</b>The price changed by more than your ${s.bps / 100}% limit.${wider.length ? ' A wider limit goes through more easily, but you can get a little less.' : ''}</div>
      ${getPending() ? '<div class="note">Your posted order is still waiting. A new swap replaces it.</div>' : ''}
      <div class="btns"><button class="go" id="same">Try again at ${s.bps / 100}%</button>${wider.map(b => `<button class="ghost" data-bps="${b}">Use ${b / 100}%</button>`).join('')}<button class="ghost" id="ok">${after ? afterLabel : 'Back to my vault'}</button></div>`)
    $('#same').onclick = () => open(s.bps)
    app.querySelectorAll('[data-bps]').forEach(b => b.onclick = () => open(Number(b.dataset.bps)))
    $('#ok').onclick = leave
  }
  function failed(e, again) {
    if (e.swap) return priceMovedScreen(e.swap)
    show(`<h1>It did not go through</h1><div class="warn"><b>Check your balance before trying again</b>${esc(String(e.message).split('\n')[0])}</div>
      <div class="btns"><button class="go" id="ok">${after ? afterLabel : 'Back to my vault'}</button>${again ? '<button class="ghost" id="re">Try again</button>' : ''}</div>`)
    $('#re') && ($('#re').onclick = again)
    $('#ok').onclick = leave
  }
  async function act(what, work, again) {
    if (!await confirmPin(key, what)) return
    show(`<h1>Sending…</h1><p class="sub">Keep this page open.</p><div class="bar busy"><i></i></div>`)
    try {
      const r = await work(), tx = solscanSig(r)
      if (r?.what) what = r.what   // a swap sent again at a new price shows that price's minimum
      if (r?.post) { setPending({ ...r, what: sentence(what) }); return yardScreen() }
      setPending(null)
      if (r?.done) { note(sentence(what), solscanSig(r.signature)); return r.done() }
      const closed = what === 'close the vault'
      note(sentence(what), tx)
      if (r?.request) return keeperScreen(r.request, sentence(what))
      finished(closed ? 'Vault closed' : doneTitle(what), closed ? 'Its rent is back on your setup address.' : doneText(what), tx)
    } catch (e) {
      // Approved but not posted: keep it, so it can be posted again or run by hand.
      if (e.pending) { setPending({ ...e.pending, what: sentence(what) }); return yardScreen(e) }
      failed(e, again)
    }
  }

  // ---- A posted order: wait for someone to run it, or run it yourself --------------------------------------------
  function yardScreen(problem) {
    const p = getPending()
    if (!p) return openScreen()
    show(`<h1>${problem ? 'Not posted yet' : 'In the yard'}</h1><p class="sub">${esc(p.what)}.</p>
      ${problem ? `<div class="warn"><b>The yard did not take it</b>Your approval is on chain and nothing has moved.</div><p class="note">${esc(String(problem.message).split('\n')[0])}</p>` : '<div class="bar busy"><i></i></div><div class="note">Waiting for someone to run it. You can leave this screen.</div>'}
      <div class="btns"><button class="go" id="mine">Self-sign</button>${problem ? '<button class="ghost" id="re">Post again</button>' : '<button class="ghost" id="ok">Close</button>'}</div>`)
    $('#ok') && ($('#ok').onclick = leave)
    $('#re') && ($('#re').onclick = async () => { show(`<h1>Posting…</h1><div class="bar busy"><i></i></div>`); try { await engine.repost(keys, p); yardScreen() } catch (e) { yardScreen(e) } })
    $('#mine').onclick = async () => {
      if (!await confirmPin(key, 'self-sign it')) return
      show(`<h1>Sending…</h1><p class="sub">Keep this page open.</p><div class="bar busy"><i></i></div>`)
      try { const r = await engine.runPosted(keys, p); setPending(null); note(p.what, solscanSig(r)); if (p.request) return keeperScreen(p.request, p.what); finished(doneTitle(p.what), doneText(p.what), solscanSig(r)) }
      catch (e) { if (p.swap && BV.isSlippage(e)) e.swap = p.swap; failed(e, () => yardScreen()) }
    }
    const mark = $('#mine')
    clearInterval(poll)
    poll = setInterval(async () => {
      if (!mark.isConnected) return clearInterval(poll)
      let at
      try { at = await engine.status(keys, p) } catch { return }
      if (at === 'waiting' || !mark.isConnected) return
      clearInterval(poll); setPending(null)
      if (at === 'done') { note(p.what, null); if (p.request) return keeperScreen(p.request, p.what); finished(doneTitle(p.what), doneText(p.what)) }
      else failed(new Error(at === 'expired' ? 'Nobody ran it in time, so nothing moved.' : 'A newer order took its place.'))
    }, NET.pause ? 300 : 3000)
  }

  // ---- Bridge out: the last two steps of a bridge the EVM screens prepared --------------------------------------
  async function bridgeOrder({ what, domain, evm, amount, maxFee, rent, back }) {
    await load()
    if (vault.status !== 'open') return home()
    after = back; afterLabel = 'Back to the bridge'
    chooseRunner({ what, spend: rent, run: mode => engine.bridge(keys, { domain, evm, amount, maxFee }, mode), back })
  }

  // ---- Perps: SOL, ETH and BTC on Jupiter Perps, ordered by the vault --------------------------------------------------------
  const flowKey = () => store() + '-perp-flow', askKey = () => store() + '-perp-request'
  const saved = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
  const save = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k) } catch {} }
  const usd = v => (v < 0n ? '-$' : '$') + (Number(v < 0n ? -v : v) / 1e6).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const form = { market: 'sol', side: 'long', from: 'sol', amount: '', lev: 2, range: '1D' }
  const COINS = { sol: 'Solana', eth: 'Ethereum', btc: 'Bitcoin' }
  const page = html => show(`<i data-page="perps"></i><h1>Perps</h1>${html}`)

  /** `resume`: open the waiting step again, for the moment a bridge has just been sent. */
  async function perps(resume = false) {
    const mine = ++turn
    after = () => perps(); afterLabel = 'Back to Perps'
    if (!$('[data-page="perps"]') || app.classList.contains('sheet')) page(`<p class="sub">Loading…</p><div class="bar busy"><i></i></div>`)
    let now, cost
    try {
      await load()
      if (vault.status !== 'open') return page(`<p class="sub">Make your Solana vault first. Perps are ordered by it.</p><div class="btns"><button class="go" data-go="vault">Make my Solana vault</button></div>`)
      ;[now, cost] = await Promise.all([engine.perps(keys, form.market), engine.perpsCost('yard')])
    } catch (e) {
      if (mine !== turn) return
      page(`<div class="warn"><b>Could not read Perps</b>${esc(String(e.message).split('\n')[0])}</div><div class="btns"><button class="go" id="re">Try again</button></div>`)
      return void ($('#re').onclick = perps)
    }
    if (mine !== turn) return
    perpsScreen(now, cost)
    if (resume === true && saved(flowKey())) arriving(now)
  }

  // while a chart is on its way, never the previous one: the coin and a row of pixel candles
  const chartLoading = m => `<div class="cload" role="status"><img src="vendor/coins/${m}.png" alt="" width="54" height="54"><div class="candles">${'<i></i>'.repeat(9)}</div><b>Loading ${m.toUpperCase()} chart</b></div>`

  function perpsScreen(now, cost) {
    const open = now.open, M = now.market.toUpperCase()
    const noBblx = held.bblx < held.burnPerOrder, noSol = held.sol < cost.need
    const blocked = noBblx ? `<div class="warn"><b>Add BBLX first</b>Every order burns 69 BBLX. Opening and closing is two orders.</div>`
      : noSol ? `<div class="warn"><b>Add a little SOL first</b>An order needs about ${sol(cost.need)} SOL in your vault. It holds ${sol(held.sol)}.</div>` : ''
    const card = p => { const m = p.market.toUpperCase(); return `<div class="review pos"><div><span>${m} ${p.side}</span><b>${usd(p.size)}</b></div><div><span>Entry</span><b>${usd(p.price)}</b></div><div><span>Profit or loss, before fees</span><b>${usd(BV.profit(p, p.now))}</b></div></div>
      <div class="btns"><button class="ghost" data-close="${p.market}:${p.side}" ${noBblx || noSol ? 'disabled' : ''}>Close ${m} ${p.side}</button></div>` }
    // An order still on its way is shown on the page, and opens again on request.
    const asked = saved(askKey()), inYard = getPending()?.request, flow = saved(flowKey())
    const waiting = asked ? `${asked.what}: waiting for Jupiter.` : inYard ? `${getPending().what}: waiting in the yard.` : flow ? `${flow.side === 'long' ? 'Long' : 'Short'}: waiting for your USDC from ${evmName}.` : ''
    // On a phone, with a position open, the form stays out of the way until asked for.
    const hidden = open.length && !form.more
    page(`${blocked}
      ${waiting ? `<div class="warn"><b>On the way</b>${esc(waiting)} <button class="maxb" id="see">See it</button></div>` : ''}
      <div class="mkts" role="tablist" id="pm">${Object.entries(COINS).map(([k, name]) => `<button data-v="${k}" class="${k === now.market ? 'on' : ''}"><img src="vendor/coins/${k}.png" alt="" width="54" height="54"><b>${k.toUpperCase()}</b><span>${name}</span></button>`).join('')}</div>
      <div class="pgrid"><section class="ppos"><div class="chart" id="pc">${chartLoading(now.market)}</div>
        <div class="seg" role="tablist" id="pr2">${['1D', '1W', '1M'].map(r => `<button data-v="${r}" class="${r === form.range ? 'on' : ''}">${r}</button>`).join('')}</div>
        <h2>Your positions</h2>${open.map(card).join('') || '<div class="pempty">Nothing open.</div>'}</section><section>
      ${open.length ? `<div class="links"><button id="more">${hidden ? 'New position' : 'Hide the form'}</button></div>` : ''}
      <div id="pform" class="${hidden ? 'folded' : ''}"><div class="seg" role="tablist" id="ps"><button data-v="long">Long ↑</button><button data-v="short">Short ↓</button></div>
      ${fundFromEvm ? `<div class="flabel">Pay with USDC from</div><div class="seg" role="tablist" id="pf"><button data-v="sol">Solana vault</button><button data-v="evm">${evmName} vault</button></div>` : ''}
      <div class="sbox"><div class="shead"><span>You pay</span><span id="ph"></span></div>
        <div class="srow"><input id="pa" inputmode="decimal" placeholder="10" autocomplete="off" aria-label="USDC to put in" value="${esc(form.amount)}"><span class="tsel">USDC</span></div></div>
      <div class="flabel">Leverage</div><div class="seg four" role="tablist" id="pl">${[1.5, 2, 3, 5].map(x => `<button data-v="${x}">${x}x</button>`).join('')}</div>
      <div class="review" id="pr"></div>
      <div class="btns"><button class="go" id="po" disabled>Enter an amount</button></div>
      <div class="note">At least 10 USDC. Each order burns 69 BBLX. Jupiter fills it and takes its own fees. You can lose what you put in. Not audited.</div></div></section></div>`)
    const waitFor = m => { const box = $('#pc'); box.dataset.req = ''; box.innerHTML = chartLoading(m) }
    const chart = () => import('./app-chart.js').then(c => $('#pc') && c.draw($('#pc'), now.market, form.range, open.filter(p => p.market === now.market).map(p => ({ price: Number(p.price) / 1e6, label: `your ${p.side}` })))).catch(() => {})
    chart()
    $('#pm').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.v !== now.market) { form.market = b.dataset.v; form.more = true; app.querySelectorAll('#pm button').forEach(x => x.classList.toggle('on', x === b))
      // the old coin's chart, price and button go at once: nothing on screen may belong to the other market
      waitFor(form.market); $('#pr').innerHTML = '<div><span>Reading the price…</span></div>'; $('#po').disabled = true; $('#po').textContent = 'Loading…'; $('#pa').disabled = true; perps() } }
    $('#pr2').onclick = e => { const b = e.target.closest('button'); if (b) { form.range = b.dataset.v; app.querySelectorAll('#pr2 button').forEach(x => x.classList.toggle('on', x === b)); waitFor(now.market); chart() } }
    $('#see') && ($('#see').onclick = () => asked ? keeperScreen(asked.request, asked.what) : inYard ? yardScreen() : arriving(now))
    $('#more') && ($('#more').onclick = () => { form.more = !form.more; perpsScreen(now, cost) })
    const paint = () => {
      form.amount = $('#pa').value
      for (const [id, v] of [['ps', form.side], ['pf', form.from], ['pl', String(form.lev)]]) app.querySelectorAll(`#${id} button`).forEach(b => b.classList.toggle('on', b.dataset.v === v))
      const a = toUnits(form.amount, 6), size = a ? a * BigInt(Math.round(form.lev * 10)) / 10n : 0n
      $('#ph').textContent = form.from === 'sol' ? `Vault holds ${fmt(now.usdc, 6)}` : `Comes from your ${evmName} vault`
      $('#pr').innerHTML = review([['Market', `${M} ${form.side}`], ['Price now', usd(now.price)], ['Position size', size ? usd(size) : '-'], ['Liquidated', `before a ${Math.round(100 / form.lev)}% ${form.side === 'long' ? 'drop' : 'rise'}`]])
      const bad = !form.amount ? 'Enter an amount' : !(a > 0n) ? 'Check the amount' : a < BV.MIN_COLLATERAL ? 'At least 10 USDC'
        : now[form.side].size ? `Close your ${form.side} first` : noBblx ? 'Add BBLX first' : noSol ? 'Add SOL first' : form.from === 'sol' && a > now.usdc ? 'Not enough USDC in your Solana vault' : ''
      $('#po').textContent = bad || `Open ${M} ${form.side}`; $('#po').disabled = !!bad
    }
    const pick = (id, set) => $(id) && ($(id).onclick = e => { const b = e.target.closest('button'); if (b) { set(b.dataset.v); paint() } })
    pick('#ps', v => form.side = v); pick('#pf', v => form.from = v); pick('#pl', v => form.lev = Number(v))
    $('#pa').oninput = paint
    $('#po').onclick = () => {
      const a = toUnits(form.amount, 6), o = { market: now.market, side: form.side, collateral: String(a), size: String(a * BigInt(Math.round(form.lev * 10)) / 10n) }
      if (form.from === 'sol' || a <= now.usdc) return openPerp(o)
      // Only what the Solana vault lacks comes over. The order waits here until it has arrived.
      fundFromEvm({ need: a - now.usdc, back: () => perps(), sent: () => { save(flowKey(), o); perps(true) } })
    }
    app.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { const [market, side] = b.dataset.close.split(':'); chooseRunner({ what: `close ${market.toUpperCase()} ${side}`, run: mode => engine.perpClose(keys, { market, side }, mode), back: perps }) })
    paint()
  }
  const openPerp = o => chooseRunner({ what: `open ${(o.market || 'sol').toUpperCase()} ${o.side}, ${usd(BigInt(o.size))}`, back: () => { save(flowKey(), null); perps() },
    run: async mode => { const r = await engine.perpOpen(keys, { market: o.market || 'sol', side: o.side, collateral: BigInt(o.collateral), size: BigInt(o.size) }, mode); save(flowKey(), null); return r } })

  /** The USDC is on its way from the other chain: open as soon as it is here. */
  function arriving(now) {
    const o = saved(flowKey())
    if (now.usdc >= BigInt(o.collateral)) return openPerp(o)
    show(`<h1>On its way</h1><p class="sub">Waiting for your USDC from ${evmName}.</p><div class="bar busy"><i></i></div>
      <div class="note">Circle usually takes under a minute. Then you confirm the ${o.side} with your password or passkey. You can close this and come back.</div>
      <div class="btns"><button class="ghost" id="no">Do not open it</button></div>`)
    $('#no').onclick = () => { save(flowKey(), null); perps() }
    const mark = $('#no')
    poll = setInterval(async () => {
      if (!mark.isConnected) return clearInterval(poll)
      let at
      try { at = await engine.perps(keys) } catch { return }
      if (at.usdc >= BigInt(o.collateral) && mark.isConnected) { clearInterval(poll); openPerp(o) }
    }, NET.pause ? 300 : 5000)
  }

  /** The request is on chain: Jupiter's keeper fills or refuses it in a transaction of its own. */
  function keeperScreen(request, what) {
    save(askKey(), { request, what })
    show(`<h1>Waiting for Jupiter</h1><p class="sub">${esc(what)}.</p><div class="bar busy"><i></i></div><div class="note">Jupiter usually fills it within a minute. You can close this.</div>
      <div class="btns"><button class="ghost" id="ok">Refresh</button></div>`)
    const mark = $('#ok'), side = / long/i.test(what) ? 'long' : 'short', opening = /^open/i.test(what), market = (/\b(eth|btc)\b/i.exec(what)?.[1] || 'sol').toLowerCase()
    const check = async () => {
      if (!mark.isConnected) return clearInterval(poll)
      let pending, now
      try { pending = await engine.perpPending(request); if (pending) return; now = await engine.perps(keys, market) } catch { return }
      if (!mark.isConnected) return
      clearInterval(poll); save(askKey(), null)
      const done = opening ? now[side].size > 0n : now[side].size === 0n
      const title = done ? opening ? `Your ${side} is open` : `Your ${side} is closed` : 'Jupiter turned it down'
      note(done ? title : `Jupiter turned down: ${what}`, null)
      show(`<h1>${done ? 'Done' : 'Not filled'}</h1><div class="warn${done ? ' ok' : ''}"><b>${title}</b>${done ? opening ? `${usd(now[side].size)} at ${usd(now[side].price)}` : 'The USDC is back in your Solana vault.' : 'Nothing was opened or closed. Your USDC should be back in your vault.'}</div>
        <div class="btns"><button class="go" id="ok">Back to Perps</button></div>`)
      $('#ok').onclick = () => perps()
    }
    $('#ok').onclick = check
    poll = setInterval(check, NET.pause ? 300 : 3000)
  }

  // ---- Send: what, to whom, how much, check --------------------------------------------------------------------
  function pickSend() {
    show(`<h1>Send what?</h1><div class="pick">${tokenList().map((t, i) => `<button data-i="${i}" ${t.amount > 0n ? '' : 'disabled'}>${badge(t.symbol, t.id)}<span><b>${esc(t.symbol)}</b><small>${esc(t.name)}</small></span><em>${fmt(t.amount, t.decimals)}</em></button>`).join('')}</div>
      <div class="btns"><button class="ghost" id="bk">Back</button></div>`)
    $('.pick').onclick = e => { const b = e.target.closest('button'); if (b) sendTo(tokenList()[b.dataset.i], {}) }
    $('#bk').onclick = openScreen
  }
  function sendTo(t, d) {
    show(`<div class="stepn"><i class="on"></i><i></i><i></i></div><h1>Send ${esc(t.symbol)} to who?</h1>
      <label for="vto">Solana address</label><input id="vto" autocomplete="off" spellcheck="false" placeholder="Paste an address" value="${esc(d.to || '')}">
      <div class="err" id="err"></div><div class="btns"><button class="go" id="nx">Next</button><button class="ghost" id="bk">Back</button></div>`)
    const check = () => {
      d.to = $('#vto').value.trim()
      const why = d.to && !validSol(d.to) ? 'That is not a Solana address.' : d.to === vault.authority ? 'That is your vault itself.' : ''
      $('#err').textContent = why; $('#nx').disabled = !d.to || !!why
    }
    $('#vto').oninput = check; check()
    $('#nx').onclick = () => sendAmount(t, d)
    $('#bk').onclick = pickSend
  }
  /** The most that can go in one order. BBLX keeps 69 back for this order's burn. */
  const mostOf = t => { const m = t.id === 'sol' ? t.amount : t.id === NET.burnMint ? t.amount - held.burnPerOrder : t.amount; return m > 0n ? m : 0n }
  function sendAmount(t, d) {
    const most = mostOf(t)
    show(`<div class="stepn"><i class="on"></i><i class="on"></i><i></i></div><h1>How much ${esc(t.symbol)}?</h1>
      <label for="vam">Amount</label><input id="vam" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(d.amount || '')}">
      <div class="est">You can send up to <b>${fmt(most, t.decimals)} ${esc(t.symbol)}</b>. <button class="maxb" id="max">Use max</button></div>
      <div class="err" id="err"></div><div class="btns"><button class="go" id="nx">Next</button><button class="ghost" id="bk">Back</button></div>`)
    const check = () => {
      d.amount = $('#vam').value
      const a = toUnits(d.amount, t.decimals), left = t.id === 'sol' && a !== null ? t.amount - a : null
      const why = !d.amount ? '' : a === null || a <= 0n ? 'Check the amount.' : a > most ? 'More than you can send.'
        : left !== null && left > 0n && left < RENT_FLOOR ? 'Use max, or leave at least 0.001 SOL in the vault.' : ''
      $('#err').textContent = why; $('#nx').disabled = !(a > 0n) || !!why
    }
    $('#vam').oninput = check
    $('#max').onclick = () => { $('#vam').value = plain(most, t.decimals); check() }
    $('#nx').onclick = () => sendReview(t, d)
    $('#bk').onclick = () => sendTo(t, d)
    check()
  }
  async function sendReview(t, d) {
    const amount = toUnits(d.amount, t.decimals)
    show(`<h1>Checking…</h1>`)
    let rent = 0n
    try { if (t.id !== 'sol') rent = await engine.sendTokenFee(t.mint, d.to, 'self') } catch (e) { return sendAmount(t, d) }
    show(`<div class="stepn"><i class="on"></i><i class="on"></i><i class="on"></i></div><h1>Check and send</h1>
      <div class="review">${review([['Send', `${d.amount} ${t.symbol}`], ['To', d.to], ...(rent ? [['Opens their token account', `${sol(rent)} SOL`]] : []), ['Burns', '69 BBLX']])}</div>
      <div class="btns"><button class="go" id="go">Next</button><button class="ghost" id="bk">Back</button></div>`)
    $('#bk').onclick = () => sendAmount(t, d)
    $('#go').onclick = () => chooseRunner({ what: `send ${d.amount} ${t.symbol} to ${short(d.to)}`, rent, spend: t.id === 'sol' ? amount : 0n,
      run: mode => t.id === 'sol' ? engine.sendSol(keys, d.to, amount, mode) : engine.sendToken(keys, t.mint, d.to, amount, mode), back: () => sendReview(t, d) })
  }

  const ICONS = { sol: '/tokens/sol.png', usdc: '/tokens/usdc.png', FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump: '/tokens/bblx.png' }
  const httpsUrl = x => typeof x === 'string' && /^https:\/\/[^\s"'<>]+$/.test(x) ? x : ''
  let learned = {}
  try { learned = JSON.parse(localStorage.getItem('brainblox-icons') || '{}') } catch {}
  function learnIcon(mint, url) {
    if (!httpsUrl(url) || ICONS[mint]) return
    learned[mint] = url
    try { localStorage.setItem('brainblox-icons', JSON.stringify(Object.fromEntries(Object.entries(learned).slice(-60)))) } catch {}
  }
  const badge = (sym, mint) => {
    const url = ICONS[mint === NET.usdc ? 'usdc' : mint] || httpsUrl(learned[mint])
    return `<i class="tk">${esc(sym.slice(0, 1))}${url ? `<img src="${url}" alt="" referrerpolicy="no-referrer">` : ''}</i>`
  }
  document.addEventListener('error', e => { if (e.target.matches?.('.tk img')) e.target.remove() }, true)
  // DexScreener's view of a token: name, symbol and logo (null when it does not list it or cannot be reached)
  async function dexToken(mint) {
    try {
      const pairs = await (await fetch('https://api.dexscreener.com/tokens/v1/solana/' + mint)).json()
      const mine = (Array.isArray(pairs) ? pairs : []).filter(p => p.baseToken?.address === mint)
      if (!mine.length) return null
      const url = mine.map(p => httpsUrl(p.info?.imageUrl)).find(Boolean)
      if (url) learnIcon(mint, url)
      return { symbol: String(mine[0].baseToken.symbol || '').slice(0, 12), name: String(mine[0].baseToken.name || '').slice(0, 28) }
    } catch { return null }
  }
  // ---- Swap: pick two tokens, type the amount, the price comes by itself. The result stays in the vault. --------
  function swapForm(prev = {}) {
    if (!held || held.bblx < held.burnPerOrder) return openScreen()
    const d = { from: 'sol', to: NET.usdc, amount: '', quote: null, bps: BV.SLIPPAGE_BPS, ...prev }
    if (d.to === d.from) d.to = d.from === 'sol' ? NET.usdc : 'sol'
    let timer = 0, asked = 0
    const meta = id => tokenList().find(t => t.id === id) || { id, mint: id === 'sol' ? BV.WSOL : id, amount: 0n, ...(id === 'sol' ? { symbol: 'SOL' } : id === NET.burnMint ? { symbol: 'BBLX' } : names(id)) }
    show(`<i data-page="swap"></i><section class="sact"><h2>Activity</h2><p class="note">Saved on this device</p><ul class="vhist">${history().map(histItem).join('') || '<li><span>Nothing yet.</span></li>'}</ul></section>
      <div class="smain"><h1>Swap</h1>
      <div class="swapbox">
        <div class="sbox"><div class="shead"><span>You pay</span><span id="have"></span></div>
          <div class="srow"><input id="sa" inputmode="decimal" placeholder="0" autocomplete="off" aria-label="Amount to pay" value="${esc(d.amount)}"><button class="tsel" id="tf"></button></div>
          <button class="maxb" id="max">Use max</button></div>
        <button class="flip" id="flip" aria-label="Swap the two tokens">⇅</button>
        <div class="sbox"><div class="shead"><span>You receive</span><span>into your vault</span></div>
          <div class="srow"><output id="got">0</output><button class="tsel" id="tt"></button></div></div>
      </div>
      <div class="review" id="sq" hidden></div>
      <div class="err" id="err"></div>
      <div class="btns"><button class="go" id="sg" disabled>Enter an amount</button></div>
      <div class="note">Price by Jupiter. Every swap burns 69 BBLX.</div></div>`, on => { if (!on) offline() })
    const button = (text, ready) => { const b = $('#sg'); if (b) { b.textContent = text; b.disabled = !ready } }
    const decimals = async id => id === 'sol' ? 9 : meta(id).decimals ?? (meta(id).decimals = (await engine.tokenInfo(id)).decimals)
    function paint() {
      const a = meta(d.from), b = meta(d.to)
      $('#tf').innerHTML = `${badge(a.symbol, d.from)}${esc(a.symbol)} ▾`
      $('#tt').innerHTML = `${badge(b.symbol, d.to)}${esc(b.symbol)} ▾`
      $('#have').textContent = `In vault: ${a.amount ? fmt(a.amount, a.decimals) : 0}`
      changed()
    }
    function changed() {
      d.quote = null; const mine = ++asked; clearTimeout(timer)
      $('#got').textContent = '0'; $('#sq').hidden = true; $('#err').textContent = ''
      const t = meta(d.from), amount = t.decimals == null ? null : toUnits(d.amount, t.decimals)
      const why = !d.amount ? 'Enter an amount' : !(amount > 0n) ? 'Check the amount' : amount > mostOf(t) ? `Not enough ${t.symbol} in your vault` : ''
      if (why) return button(why, false)
      button('Getting the price…', false)
      timer = setTimeout(() => quote(mine, amount), 500)
    }
    async function quote(mine, amount) {
      try {
        const from = meta(d.from).mint, to = d.to === 'sol' ? BV.WSOL : d.to
        const [q, fee, dec] = await Promise.all([engine.price(keys, from, to, amount, d.bps), engine.swapFee(keys, from, to, 'self'), decimals(d.to)])
        if (mine !== asked || !$('#sg')) return
        const spend = d.from === 'sol' ? amount : 0n, rent = fee.fee, lacking = rent + spend > solHeld()
        d.quote = { ...q, dec, rent, spend }
        $('#got').textContent = fmt(q.out, dec)
        $('#sq').innerHTML = review([['At least', `${fmt(q.min, dec)} ${meta(d.to).symbol}`], ['Max slippage', `${q.slippageBps / 100}%`], ...(rent - fee.back > 0n ? [['New token account', `${sol(rent - fee.back)} SOL`]] : []), ...(fee.back ? [['Held for a moment', `${sol(fee.back)} SOL, comes back`]] : []), ['Burns', '69 BBLX']])
        $('#sq').hidden = false
        if (lacking) { $('#err').textContent = `Leave ${sol(rent)} SOL in the vault for the new token account.`; return button('Not enough SOL', false) }
        button('Swap', true)
      } catch (e) {
        if (mine !== asked || !$('#sg')) return
        $('#err').textContent = String(e.message).split('\n')[0]
        button('Try again', true)
      }
    }
    function choose(side, t) {
      if (side === 'from') { d.from = t.id; if (d.to === d.from) d.to = d.from === 'sol' ? NET.usdc : 'sol' }
      else { d.to = t.id; if (d.from === d.to) d.from = d.to === 'sol' ? NET.burnMint : 'sol'; if (t.id !== 'sol' && !known[t.id]) known[t.id] = { symbol: t.symbol, name: t.name } }
      d.amount = side === 'from' ? '' : d.amount; $('#sa').value = d.amount
      d.bps = BV.SLIPPAGE_BPS
      paint()
    }
    $('#tf').onclick = () => pickToken('from', t => choose('from', t))
    $('#tt').onclick = () => pickToken('to', t => choose('to', t))
    $('#flip').onclick = () => { if (!meta(d.to).amount) return; [d.from, d.to] = [d.to, d.from]; d.amount = ''; $('#sa').value = ''; d.bps = BV.SLIPPAGE_BPS; paint() }
    $('#max').onclick = () => {
      // SOL keeps the fee back, with room for the passing wrapped SOL account.
      const t = meta(d.from), most = d.from === 'sol' ? (t.amount > 6_000_000n ? t.amount - 6_000_000n : 0n) : mostOf(t)
      d.amount = plain(most, t.decimals); $('#sa').value = d.amount; d.bps = BV.SLIPPAGE_BPS; changed()
    }
    $('#sa').oninput = e => { d.amount = e.target.value; d.bps = BV.SLIPPAGE_BPS; changed() }
    $('#sg').onclick = () => {
      if (!d.quote) return changed()
      const q = d.quote, a = meta(d.from).symbol, b = meta(d.to).symbol
      const state = { from: d.from, to: d.to, amount: d.amount, bps: q.slippageBps }
      const again = () => swapForm(state)
      const label = min => `swap ${state.amount} ${a} for at least ${fmt(min, q.dec)} ${b}`
      const run = async mode => {
        let sent = q
        try {
          const r = await engine.swapWithRetry(keys, q, mode, next => {
            sent = next
            const line = $('.sub')
            if (line) line.textContent = `The price moved. Trying once more: at least ${fmt(next.min, q.dec)} ${b}.`
          })
          return { ...r, what: sentence(label(sent.min)), swap: state }
        } catch (e) { if (e.priceMoved) e.swap = state; throw e }
      }
      chooseRunner({ what: label(q.min), rent: q.rent, spend: q.spend, run, back: again })
    }
    paint()
    if (d.to !== 'sol' && d.to !== NET.burnMint && d.to !== NET.usdc) Promise.all([lookUp(d.to), decimals(d.to)]).then(() => { if ($('#tt')) paint() }).catch(() => {})
  }

  // The token list: what the vault holds, a search by symbol or name (Jupiter), or a pasted token address.
  function pickToken(side, done) {
    const mine = tokenList().map(t => ({ ...t, have: fmt(t.amount, t.decimals) })).filter(t => side === 'to' || t.amount > 0n)
    const extra = side === 'to' ? [{ id: NET.usdc, symbol: 'USDC', name: 'USD Coin' }, { id: NET.burnMint, symbol: 'BBLX', name: 'Brainblox' }].filter(x => !mine.some(t => t.id === x.id)) : []
    const list0 = [...mine, ...extra]
    document.querySelector('.picker')?.remove()
    const el = document.createElement('div'); el.className = 'picker'
    el.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="Select a token"><button class="sx" aria-label="Close">✕</button><h1>Select a token</h1>
      ${side === 'to' ? '<input id="tsq" autocomplete="off" spellcheck="false" placeholder="Search symbol or paste address">' : '<p class="sub">From what your vault holds.</p>'}
      <div class="tlist"></div><p class="note" id="tnote"></p></div>`
    document.body.append(el)
    const list = el.querySelector('.tlist'), tnote = el.querySelector('#tnote'), input = el.querySelector('#tsq')
    const fill = items => list.replaceChildren(...items.map(t => {
      const b = document.createElement('button')
      b.innerHTML = `${badge(t.symbol, t.id)}<span><b>${esc(t.symbol)}</b><small>${esc(t.name || '')}${t.id.length > 4 ? ` · ${short(t.id)}` : ''}${t.unverified ? ' · not verified' : ''}</small></span><em>${t.have ?? ''}</em>`
      b.onclick = () => { el.remove(); done(t) }
      return b
    }))
    let timer = 0, at = 0
    input && (input.oninput = () => {
      const q = input.value.trim(), seq = ++at; clearTimeout(timer); tnote.textContent = ''
      if (!q) return fill(list0)
      const local = list0.filter(t => `${t.symbol} ${t.name} ${t.id}`.toLowerCase().includes(q.toLowerCase()))
      fill(local); tnote.textContent = 'Searching…'
      timer = setTimeout(async () => {
        let found = []
        try {
          const j = await (await fetch('https://api.jup.ag/tokens/v2/search?query=' + encodeURIComponent(q))).json()
          found = (Array.isArray(j) ? j : []).slice(0, 8).filter(x => validSol(x.id) && !local.some(t => t.id === x.id) && x.id !== BV.WSOL)
            .map(x => (learnIcon(x.id, x.icon), { id: x.id, symbol: String(x.symbol || short(x.id)).slice(0, 12), name: String(x.name || '').slice(0, 28), unverified: !x.isVerified }))
        } catch {}
        // a pasted address still works when the search does not: the token is read from the chain
        if (!found.length && !local.length && validSol(q)) { try { await engine.tokenInfo(q); const x = await dexToken(q); found = [{ id: q, symbol: x?.symbol || short(q), name: x?.name || 'Token', unverified: true }] } catch {} }
        await Promise.all(found.filter(t => !learned[t.id] && !ICONS[t.id]).slice(0, 3).map(t => dexToken(t.id)))
        if (seq !== at) return
        fill([...local, ...found])
        tnote.textContent = local.length + found.length ? 'Check the address: symbols can be copied by anyone.' : 'Nothing found. Paste the token address.'
      }, 600)
    })
    el.querySelector('.sx').onclick = () => el.remove()
    el.onclick = e => { if (e.target === el) el.remove() }
    fill(list0)
    if (matchMedia('(pointer: fine)').matches) input?.focus()
  }

  // ---- Closing: empty it, close it, take the setup SOL back ------------------------------------------------------
  function closeScreen() {
    // What still has to leave, in the order that works: tokens, then BBLX, then SOL (each send pays SOL and burns 69).
    const spare = held.bblx - held.burnPerOrder * (held.sol > 0n ? 2n : 1n)
    const left = [...held.tokens.map(t => tokenList().find(x => x.id === t.mint)),
      ...(spare > 0n ? [{ ...tokenList().find(x => x.id === NET.burnMint), suggest: spare }] : []),
      ...(held.sol > 0n ? [{ ...tokenList()[0], suggest: held.sol }] : [])]
    if (!left.length && held.bblx < held.burnPerOrder) {
      show(`<h1>Close your vault</h1><p class="sub">It is empty. Its rent comes back to your setup address.</p>
        <div class="warn"><b>Never send to this vault again</b>After closing, anything sent to ${short(vault.authority)} is lost for good.</div>
        <div class="btns"><button class="go" id="go">Close vault</button><button class="ghost" id="bk">Back</button></div>`)
      $('#go').onclick = () => act('close the vault', () => engine.close(keys))
      $('#bk').onclick = detailsScreen
      return
    }
    const stuck = !left.length
    show(`<h1>Empty it first</h1><p class="sub">${stuck ? 'Some BBLX is left. Send it out first.' : `Send these out, from the top. ${held.bblx >= held.burnPerOrder ? 'Under 69 BBLX may stay behind for good.' : ''}`}</p>
      <div class="pick">${left.map((t, i) => `<button data-i="${i}" ${i ? 'disabled' : ''}>${badge(t.symbol, t.id)}<span><b>${esc(t.symbol)}</b><small>${i ? 'after the one above' : 'tap to send'}</small></span><em>${fmt(t.suggest ?? t.amount, t.decimals)}</em></button>`).join('')}</div>
      <div class="btns"><button class="ghost" id="bk">Back</button></div>`)
    $('.pick') && ($('.pick').onclick = e => { const b = e.target.closest('button'); if (b) { const t = left[b.dataset.i]; sendTo(t, { amount: plain(t.suggest ?? t.amount, t.decimals) }) } })
    $('#bk').onclick = detailsScreen
  }
  function sweepScreen() {
    const d = {}
    show(`<h1>Take setup SOL back</h1><p class="sub">All SOL on your setup address goes to the wallet you paste. Sending orders needs about 0.001 SOL here, so you would have to top it up again.</p>
      <label for="vto">Your Solana wallet</label><input id="vto" autocomplete="off" spellcheck="false" placeholder="Paste an address">
      <div class="err" id="err"></div><div class="btns"><button class="go" id="go" disabled>Send it</button><button class="ghost" id="bk">Back</button></div>`)
    $('#vto').oninput = e => { d.to = e.target.value.trim(); const ok = validSol(d.to) && d.to !== keys.vaultKey.address; $('#go').disabled = !ok; $('#err').textContent = d.to && !ok ? 'That is not a wallet address you can use.' : '' }
    $('#go').onclick = async () => {
      if (!await confirmPin(key, 'take the setup SOL back')) return
      show(`<h1>Sending…</h1><div class="bar busy"><i></i></div>`)
      try { const amount = await engine.sweep(keys, d.to); show(`<h1>Done</h1><div class="warn ok"><b>${sol(amount)} SOL sent</b>To ${short(d.to)}.</div><div class="btns"><button class="go" id="ok">OK</button></div>`) }
      catch (e) { show(`<h1>It did not go through</h1><div class="warn"><b>Nothing was taken</b>${esc(String(e.message).split('\n')[0])}</div><div class="btns"><button class="go" id="ok">OK</button></div>`) }
      $('#ok').onclick = () => { vault = null; home() }
    }
    $('#bk').onclick = () => { vault = null; home() }
  }

  // open({ swap: { from, to, mint, amount } }) opens the swap card filled in; before the vault is open it shows
  // the screens that make it.
  return {
    open: opts => {
      const s = opts?.swap
      wantSwap = s ? { from: s.from === 'usdc' ? NET.usdc : 'sol', ...(s.to && { to: s.to === 'usdc' ? NET.usdc : s.to === 'sol' ? 'sol' : s.mint }), ...(s.amount && { amount: s.amount }) } : null
      vault = null; after = null
      return home()
    },
    reset: () => { turn++; vault = null; after = null; clearInterval(poll) },
    solText: () => solText,
    /** The deposit address, asked for from the X Layer side. */
    deposit: async () => { if (!vault) await load(); depositScreen() },
    bridgeOrder,   // a bridge to the other chain, prepared by evm.js
    perps,
    /** What the Launch screens (app-launch.js) use: the vault's engine, its checks and its way of running an order. */
    billboardKit: {
      load: async back => { vault = null; after = back; afterLabel = 'Back to Billboards'; await load(); return { engine, keys, vault, held } },
      net: () => ({ ...NET.billboard, guard: NET.guard }), chain: () => rpc,
      run: ({ what, spend, run, back }) => chooseRunner({ what, spend, run, back, selfOnly: true }),
      show, setupAddress: () => keys.vaultKey.address,
      qr, copyable, burnMint: () => NET.burnMint,
    },
    launchKit: {
      load: async back => { vault = null; after = back; afterLabel = 'Back to Launch'; await load(); return { engine, keys, vault, held } },
      net: () => ({ ...NET.launch, guard: NET.guard }), chain: () => rpc,
      run: ({ what, spend, run, back }) => chooseRunner({ what, spend, run, back, selfOnly: true }),
      show, setupAddress: () => keys.vaultKey.address,
    },
    close: () => { if (after) return after(); if (vault?.status === 'open' && held) openScreen(); else home() },   // leave a sheet
  }
}
