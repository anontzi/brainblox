// The Vault of the app: a BloxVault Gate (v3) vault on Solana mainnet, made and used from the same 24 words.
// Two keys come from the words: ML-DSA-44 approves every order, and an Ed25519 "vault key" signs the transaction.
// The vault key's address is the setup address: the user sends SOL there once, and the vault is made with it.
// Orders go through a relayer that pays Solana's fee and is paid the fee signed in the order. Because the vault key
// signs, signing happens online. The programs are not audited and the deployer can still upgrade them.
// The old open relay vault (v1) has no screen here any more: tools/exit-v1.mjs in brainblox-openrelay moves it out.
import * as BV from './vendor/bloxvault3.js'
import qrcode from './vendor/qr.js'

const MAINNET = {
  network: 'mainnet',
  lean: 'TSzJMe5ayZsTfEDk43USkwuQXseC4NbrneZrkot8krH',
  executor: '9i9q7tvUqJ1gCASrXMGA9EGdweBS8AQpn6cwHYC2Fb4C',
  guard: '9SMFvPQ4fYW5f2iutEcHsFjXPguyzqPQALKn4JQk4foa',
  scratch: '9j69TeTCmgJDoHj8zSFAt7zGf2RczMaTEJRtTMfHKqkZ',
  burnMint: 'FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump',
  pool: { address: 'Ek2LqUWXzBt3rLu7W8qZo5GBq8Piz2KKPv8qhrLesTKX', base: 'GMos6VveSZsqH51HcFTCScLDzA3wVB1xcJT3AfuFj4jE', quote: '7gxKf98yiPLqVYhfXRV6J9zJ6UNTXQGKvpP5t4ca3WyE' },
  relayerUrl: 'https://relay.brainblox.world/v3',
  usdc: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
}
// For testing on this computer only: localStorage['brainblox-vault3-test'] (JSON) replaces fields.
let NET = MAINNET
try { if (['localhost', '127.0.0.1'].includes(location.hostname)) NET = { ...MAINNET, ...JSON.parse(localStorage.getItem('brainblox-vault3-test') || '{}') } } catch {}

const BURN = 69n * 1_000_000n          // BBLX burned by every order (6 decimals)
const RENT_FLOOR = 890_880n            // an account with SOL in it keeps at least this, or nothing
const EXPLORER = 'https://solscan.io'
const EXIT_DOCS = 'https://docs.brainblox.world/openrelay/exit'
const svg = d => `<svg class="i" viewBox="0 0 24 24"><path d="${d}"/></svg>`
const ICON = { down: svg('M12 4v14M6 12l6 6 6-6'), up: svg('M12 20V6M6 12l6-6 6 6'), swap: svg('M7 7h13l-4-4M17 17H4l4 4') }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const short = a => a.slice(0, 4) + '…' + a.slice(-4)
const validSol = a => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a || '')
const toUnits = (s, dec) => { const m = String(s).trim().replace(',', '.').match(new RegExp(`^(\\d+)(?:\\.(\\d{0,${dec}}))?$`)); return m ? BigInt(m[1]) * 10n ** BigInt(dec) + BigInt((m[2] || '').padEnd(dec, '0') || 0) : null }
const fmt = (raw, dec) => (Number(raw) / 10 ** dec).toLocaleString('en-US', { maximumFractionDigits: Math.min(dec, 6) })
/** The exact number, for putting into an input. */
const plain = (raw, dec) => { const s = raw.toString().padStart(dec + 1, '0'); return (s.slice(0, -dec || undefined) + (dec ? '.' + s.slice(-dec) : '')).replace(/\.?0+$/, '') }
const sol = l => fmt(l, 9)
const up3 = l => (l + 999_999n) / 1_000_000n * 1_000_000n   // rounded up to 0.001 SOL

// The relayer's address and the vault engine, asked for once.
let ready = null
function connect() {
  return ready ||= (async () => {
    const r = await fetch(NET.relayerUrl + '/health'), health = await r.json()
    if (!health.relayer) throw new Error('the relayer did not answer')
    const post = async (path, body) => {
      const x = await fetch(NET.relayerUrl + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      const j = await x.json().catch(() => ({ error: 'the relayer did not answer' }))
      if (j.error) throw new Error(j.error.message || j.error)
      return j
    }
    const quote = async q => {
      const x = await fetch(NET.relayerUrl + '/quote?' + new URLSearchParams(q)), j = await x.json()
      if (j.error) throw new Error(j.error)
      return j
    }
    return BV.createVaultEngine({
      config: { ...NET, relayer: health.relayer }, chain: BV.rpcChain(NET.relayerUrl + '/rpc', NET.pause ? { pause: NET.pause } : {}),
      relay: tx => post('/tx', { tx }), quote, wait: () => new Promise(res => setTimeout(res, 1500)),
    })
  })().catch(e => { ready = null; throw e })
}

export const NETWORK_NAME = NET.network
let making = null   // a vault being made goes on even if the user looks at another screen

export function createVault({ app, key, screen, confirmPin }) {
  const $ = s => app.querySelector(s)
  let engine = null, keys = null, vault = null, held = null, wantSwap = null, turn = 0, poll = 0

  const store = () => `brainblox-vault3-${vault.authority}`
  const history = () => { try { return JSON.parse(localStorage.getItem(store())) || [] } catch { return [] } }
  const note = (text, tx) => { try { localStorage.setItem(store(), JSON.stringify([{ text, tx, at: Date.now() }, ...history()].slice(0, 100))) } catch {} }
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
    // the EVM tab opens only for someone who has made a Solana vault
    try { vault.status === 'open' ? localStorage.setItem('brainblox-has-vault', key.address) : localStorage.removeItem('brainblox-has-vault') } catch {}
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
    try { await load() } catch (e) {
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
    const [cost, have] = await Promise.all([engine.openCost(), engine.setupBalance(keys)])
    if (mine !== turn) return
    const need = up3(cost), partial = vault.status === 'opening', setup = keys.vaultKey.address
    if (partial || have >= need) return readyScreen(partial, have)
    const back = have > 0n ? `<button class="ghost" id="sweep">Take ${sol(have)} SOL back</button>` : ''
    show(`<i data-home="make"></i><div class="stepn"><i class="on"></i><i></i><i></i></div>
      <h1>Make your vault</h1><p class="sub">Three steps, about two minutes.</p>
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
      <div class="note">Part of it stays as rent and comes back when you close the vault. 0.02 SOL buys BBLX into your vault.</div>`)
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
      <div class="warn ok"><b>Keep this page open</b>It sends about 25 transactions by itself. You confirm once with your PIN.</div>
      <div class="err" id="err"></div><div class="btns"><button class="go" id="mk">${partial ? 'Continue' : 'Make my vault'}</button></div>`)
    $('#mk').onclick = async () => {
      if (!await confirmPin(key, 'make your vault')) return
      build()
    }
  }
  function build() {
    const total = BV.PREPARE_STEPS + 2
    making = { done: 0, total, error: '' }
    progressScreen()
    const mine = making
    engine.open(keys, (stage, i) => { mine.done = stage === 'create' ? 0 : stage === 'prepare' ? i + 1 : total - 1; mine.paint?.() })
      .then(async v => { making = null; vault = v; held = await engine.holdings(v); try { localStorage.setItem('brainblox-has-vault', key.address) } catch {}; note('Vault made'); madeScreen() })
      .catch(e => { mine.error = e.need ? `Not enough SOL: send ${sol(up3(e.need - e.have))} more to the setup address.` : e.message; mine.paint?.() })
  }
  function progressScreen() {
    show(`<i data-home="loading"></i><div class="stepn"><i class="on"></i><i class="on"></i><i></i></div><h1>Building your vault</h1>
      <p class="sub">Keep this page open. It takes about a minute or two.</p>
      <div class="bar"><i id="fill"></i></div><div class="note" id="stage"></div><div class="err" id="err"></div><div class="btns" id="rt" hidden><button class="go" id="retry">Try again</button></div>`)
    const m = making
    m.paint = () => {
      if (making !== m || !$('#fill')) return
      $('#fill').style.width = Math.round(100 * m.done / m.total) + '%'
      $('#stage').textContent = m.done === 0 ? 'Creating the vault account…' : m.done < m.total - 1 ? `Writing your ML-DSA key: ${m.done} of ${m.total - 2}` : 'Buying your first BBLX…'
      $('#err').textContent = m.error; $('#rt').hidden = !m.error
      $('#retry').onclick = () => { making = null; vault = null; home() }
    }
    m.paint()
  }
  function madeScreen() {
    show(`<div class="stepn"><i class="on"></i><i class="on"></i><i class="on"></i></div><h1>Your vault is ready</h1>
      <p class="sub">It holds ${fmt(held.bblx, 6)} BBLX, enough for ${orders()} orders.</p>
      <div class="warn ok"><b>Next: deposit</b>Send SOL or any token to your vault address. That is a different address from the setup address.</div>
      <div class="btns"><button class="go" id="dep">Show my vault address</button><button class="ghost" id="bk">Later</button></div>`)
    $('#dep').onclick = depositScreen
    $('#bk').onclick = home
  }

  // ---- The open vault -------------------------------------------------------------------------------------------
  const histItem = h => `<li><span>${esc(h.text)}</span><span>${h.tx ? link('tx', h.tx, 'tx') : ''}</span></li>`
  const feeNeeded = 1_000_000n
  function openScreen() {
    const bblxShort = held.bblx < held.burnPerOrder, solShort = solHeld() < feeNeeded
    const notice = bblxShort ? `<div class="warn"><b>Add BBLX to use your vault</b>Every order burns 69 BBLX. Deposit 690 for 10 orders.</div>`
      : solShort ? `<div class="warn"><b>Add a little SOL</b>Each order costs a 0.001 SOL fee, paid from the vault. Deposit 0.01 SOL for several orders.</div>`
      : orders() <= 3n ? `<div class="warn"><b>Only ${orders()} order${orders() === 1n ? '' : 's'} left</b>Deposit more BBLX.</div>` : ''
    const off = bblxShort || solShort ? 'disabled' : ''
    show(`<i data-home="open"></i><h1>Your vault</h1><p class="sub">Solana · only your 24 words can move it</p>
      <div class="hero"><span>SOL in vault</span><b>${sol(solHeld())} SOL</b><button id="copya">${short(vault.authority)} · Copy</button></div>
      <div class="acts"><button id="dep"><i>${ICON.down}</i>Deposit</button><button id="send" ${off}><i>${ICON.up}</i>Send</button><button id="swap" ${off}><i>${ICON.swap}</i>Swap</button></div>
      ${notice}
      <ul class="assets">${tokenList().map(t => `<li>${badge(t.symbol, t.id)}<span><b>${esc(t.symbol)}</b><small>${esc(t.name)}${t.id === 'sol' ? '' : ` · ${short(t.id)}`}</small></span><em>${fmt(t.amount, t.decimals)}</em></li>`).join('')}</ul>
      <div class="links"><button id="hist">Activity</button><button id="det">Details</button><button id="rf">Refresh</button></div>
      <div class="dash"><section><h2>Activity</h2><p class="note">Saved on this device</p><ul class="vhist">${history().map(histItem).join('') || '<li><span>Nothing yet.</span></li>'}</ul></section>
      <section><h2>Details</h2><p class="note">${orders()} orders left</p><div class="review">${review(detailRows())}</div>
      <div class="btns"><button class="ghost" id="det2">Manage vault</button></div></section></div>`, on => { if (!on) offline() })
    copyable($('#copya'), vault.authority)
    $('#dep').onclick = depositScreen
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
  const detailRows = () => [['Fee per order', '0.001 SOL'], ['New token account', 'its rent, added to the fee'], ['Burn per order', '69 BBLX'], ['Audit', 'Not audited yet'], ['Programs', 'Upgradeable by the deployer']]
  async function detailsScreen() {
    const setup = await engine.setupBalance(keys).catch(() => 0n)
    show(`<h1>Manage vault</h1><p class="sub">${link('account', vault.authority, 'See it on Solscan')}</p>
      <div class="review">${review([...detailRows(), ['Setup address holds', `${sol(setup)} SOL`]])}</div>
      <div class="btns">${setup > 5_000n ? '<button class="ghost" id="sweep">Take setup SOL back</button>' : ''}<button class="ghost" id="close">Close vault</button></div>`)
    $('#sweep') && ($('#sweep').onclick = sweepScreen)
    $('#close').onclick = closeScreen
  }

  // ---- One action: PIN, send, result ---------------------------------------------------------------------------
  async function act(what, work, again) {
    if (!await confirmPin(key, what)) return
    show(`<h1>Sending…</h1><p class="sub">Keep this page open.</p><div class="bar busy"><i></i></div>`)
    try {
      const r = await work(), tx = solscanSig(r)
      note(what.charAt(0).toUpperCase() + what.slice(1), tx)
      const closed = what === 'close the vault'
      const title = r?.pending ? 'Sent, not confirmed yet' : closed ? 'Vault closed' : what.startsWith('swap') ? 'Swapped' : 'Sent'
      const said = closed ? 'Its rent is back on your setup address.' : what.replace(/^swap /, 'Swapped ').replace(/^send /, 'Sent ')
      show(`<h1>${title}</h1><div class="warn ok"><b>${esc(said)}</b>${tx ? link('tx', tx, 'See the transaction') : ''}</div>
        <div class="btns"><button class="go" id="ok">${closed ? 'OK' : 'Back to my vault'}</button></div>`)
    } catch (e) {
      show(`<h1>It did not go through</h1><div class="warn"><b>Check your balance before trying again</b>${esc(String(e.message).split('\n')[0])}</div>
        <div class="btns"><button class="go" id="ok">Back to my vault</button>${again ? '<button class="ghost" id="re">Try again</button>' : ''}</div>`)
      $('#re') && ($('#re').onclick = again)
    }
    $('#ok').onclick = () => { vault = null; home() }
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
  const mostOf = t => { const m = t.id === 'sol' ? t.amount - feeNeeded : t.id === NET.burnMint ? t.amount - held.burnPerOrder : t.amount; return m > 0n ? m : 0n }
  function sendAmount(t, d) {
    const most = mostOf(t)
    show(`<div class="stepn"><i class="on"></i><i class="on"></i><i></i></div><h1>How much ${esc(t.symbol)}?</h1>
      <label for="vam">Amount</label><input id="vam" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(d.amount || '')}">
      <div class="est">You can send up to <b>${fmt(most, t.decimals)} ${esc(t.symbol)}</b>. <button class="maxb" id="max">Use max</button></div>
      <div class="err" id="err"></div><div class="btns"><button class="go" id="nx">Next</button><button class="ghost" id="bk">Back</button></div>`)
    const check = () => {
      d.amount = $('#vam').value
      const a = toUnits(d.amount, t.decimals), left = t.id === 'sol' && a !== null ? t.amount - a - feeNeeded : null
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
    let fee
    try { fee = t.id === 'sol' ? feeNeeded : await engine.sendTokenFee(t.mint, d.to) } catch (e) { return sendAmount(t, d) }
    const lacking = fee > solHeld()
    show(`<div class="stepn"><i class="on"></i><i class="on"></i><i class="on"></i></div><h1>Check and send</h1>
      <div class="review">${review([['Send', `${d.amount} ${t.symbol}`], ['To', d.to], ['Fee', `${sol(fee)} SOL${fee > feeNeeded ? ' (includes opening their token account)' : ''}`], ['Burns', '69 BBLX']])}</div>
      <div class="err">${lacking ? `Your vault needs ${sol(fee)} SOL for this fee. Deposit a little SOL first.` : ''}</div>
      <div class="btns"><button class="go" id="go" ${lacking ? 'disabled' : ''}>Send</button><button class="ghost" id="bk">Back</button></div>`)
    $('#bk').onclick = () => sendAmount(t, d)
    $('#go').onclick = () => act(`send ${d.amount} ${t.symbol} to ${short(d.to)}`, () => t.id === 'sol' ? engine.sendSol(keys, d.to, amount) : engine.sendToken(keys, t.mint, d.to, amount))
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
    if (!held || held.bblx < held.burnPerOrder || solHeld() < feeNeeded) return openScreen()
    const d = { from: 'sol', to: NET.usdc, amount: '', quote: null, ...prev }
    if (d.to === d.from) d.to = d.from === 'sol' ? NET.usdc : 'sol'
    let timer = 0, asked = 0
    const meta = id => tokenList().find(t => t.id === id) || { id, mint: id === 'sol' ? BV.WSOL : id, amount: 0n, ...(id === 'sol' ? { symbol: 'SOL' } : id === NET.burnMint ? { symbol: 'BBLX' } : names(id)) }
    show(`<i data-page="swap"></i><h1>Swap</h1>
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
      <div class="note">Price by Jupiter. Every swap burns 69 BBLX.</div>`, on => { if (!on) offline() })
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
        const [q, fee, dec] = await Promise.all([engine.price(keys, from, to, amount), engine.swapFee(keys, from, to), decimals(d.to)])
        if (mine !== asked || !$('#sg')) return
        const lacking = fee.fee + (d.from === 'sol' ? amount : 0n) > solHeld()
        d.quote = { ...q, dec, fee }
        $('#got').textContent = fmt(q.out, dec)
        $('#sq').innerHTML = review([['At least', `${fmt(q.min, dec)} ${meta(d.to).symbol}`], ['Fee', `${sol(fee.fee - fee.back)} SOL`], ...(fee.back ? [['Held for a moment', `${sol(fee.back)} SOL, comes back`]] : []), ['Burns', '69 BBLX']])
        $('#sq').hidden = false
        if (lacking) { $('#err').textContent = `Leave ${sol(fee.fee)} SOL in the vault for this swap's fee.`; return button('Not enough SOL for the fee', false) }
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
      paint()
    }
    $('#tf').onclick = () => pickToken('from', t => choose('from', t))
    $('#tt').onclick = () => pickToken('to', t => choose('to', t))
    $('#flip').onclick = () => { if (!meta(d.to).amount) return; [d.from, d.to] = [d.to, d.from]; d.amount = ''; $('#sa').value = ''; paint() }
    $('#max').onclick = () => {
      // SOL keeps the fee back, with room for the passing wrapped SOL account.
      const t = meta(d.from), most = d.from === 'sol' ? (t.amount > 6_000_000n ? t.amount - 6_000_000n : 0n) : mostOf(t)
      d.amount = plain(most, t.decimals); $('#sa').value = d.amount; changed()
    }
    $('#sa').oninput = e => { d.amount = e.target.value; changed() }
    $('#sg').onclick = () => {
      if (!d.quote) return changed()
      const q = d.quote, a = meta(d.from).symbol, b = meta(d.to).symbol
      act(`swap ${d.amount} ${a} for at least ${fmt(q.min, q.dec)} ${b}`, () => engine.swap(keys, q), () => swapForm({ from: d.from, to: d.to, amount: d.amount }))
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
      ...(held.sol > 0n ? [{ ...tokenList()[0], suggest: held.sol - feeNeeded }] : [])]
    if (!left.length && held.bblx < held.burnPerOrder) {
      show(`<h1>Close your vault</h1><p class="sub">It is empty. Its rent comes back to your setup address.</p>
        <div class="warn"><b>Never send to this vault again</b>After closing, anything sent to ${short(vault.authority)} is lost for good.</div>
        <div class="btns"><button class="go" id="go">Close vault</button><button class="ghost" id="bk">Back</button></div>`)
      $('#go').onclick = () => act('close the vault', () => engine.close(keys))
      $('#bk').onclick = detailsScreen
      return
    }
    const stuck = !left.length
    show(`<h1>Empty it first</h1><p class="sub">${stuck ? 'Some BBLX is left, but sending it needs a little SOL for the fee. Deposit 0.002 SOL, then come back.' : `Send these out, from the top. ${held.bblx >= held.burnPerOrder ? 'Under 69 BBLX may stay behind for good.' : ''}`}</p>
      <div class="pick">${left.map((t, i) => `<button data-i="${i}" ${i ? 'disabled' : ''}>${badge(t.symbol, t.id)}<span><b>${esc(t.symbol)}</b><small>${i ? 'after the one above' : 'tap to send'}</small></span><em>${fmt(t.suggest ?? t.amount, t.decimals)}</em></button>`).join('')}</div>
      <div class="btns"><button class="ghost" id="bk">Back</button></div>`)
    $('.pick') && ($('.pick').onclick = e => { const b = e.target.closest('button'); if (b) { const t = left[b.dataset.i]; sendTo(t, { amount: plain(t.suggest ?? t.amount, t.decimals) }) } })
    $('#bk').onclick = detailsScreen
  }
  function sweepScreen() {
    const d = {}
    show(`<h1>Take setup SOL back</h1><p class="sub">All SOL on your setup address goes to the wallet you paste.</p>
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
      vault = null
      return home()
    },
    reset: () => { turn++; vault = null; clearInterval(poll) },
    close: () => { if (vault?.status === 'open' && held) openScreen(); else home() },   // leave a sheet
  }
}
