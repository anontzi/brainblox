// The EVM side of the app: one vault per wallet on X Layer, moved only by the EVM wallet and the 24 words' ML-DSA key,
// and the USDC bridge between it and the Solana vault (Circle CCTP V2). The page holds no funds and no EVM key.
import * as E from './vendor/bloxvault-evm.js'
import * as BV from './vendor/bloxvault3.js'
import qrcode from './vendor/qr.js'
import { solanaSide, vaultCards, chainName } from './app-vault.js'

// The contracts on X Layer mainnet (bloxvault-gate, evm/). With no factory the app says the EVM vault is not live.
const MAINNET = { chainId: 196, name: 'X Layer', coin: 'OKB', rpc: 'https://rpc.xlayer.tech', explorer: 'https://www.oklink.com/xlayer', factory: '0x9aCE96C187bE1d4146fEd83047168b57339dd0ba', iris: 'https://iris-api.circle.com', yardRunner: true }   // the relayer runs X Layer orders posted to the yard
// For testing on this computer only: localStorage['brainblox-evm-test'] (JSON) replaces fields.
let NET = MAINNET
try { if (['localhost', '127.0.0.1'].includes(location.hostname)) NET = { ...MAINNET, ...JSON.parse(localStorage.getItem('brainblox-evm-test') || '{}') } } catch {}
export const evmLive = () => !!NET.factory
export const EVM_NAME = NET.name

// X Layer gas is about 0.02 gwei: creating a vault is about 188k gas and one order about 2.1M. The user sends GAS_SEND
// once; after the creation the vault gets all but GAS_KEEP, and pays the relayer for each order from there. What stays on
// the gas account is enough to self-sign if the relayer is away.
const GAS_SEND = 10n ** 15n   // 0.001 OKB
const GAS_KEEP = 10n ** 14n   // 0.0001 OKB
const SOLANA_DOMAIN = 5, XLAYER_DOMAIN = 37
// the coin's own logo, with its first letter underneath in case the picture does not load
const coinIcon = s => `<i class="tk">${s[0]}<img src="vendor/coins/${s.toLowerCase()}.png" alt=""></i>`
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const short = a => a.slice(0, 6) + '…' + a.slice(-4)
const toUnits = (s, dec) => { const m = String(s).trim().replace(',', '.').match(new RegExp(`^(\\d+)(?:\\.(\\d{0,${dec}}))?$`)); return m ? BigInt(m[1]) * 10n ** BigInt(dec) + BigInt((m[2] || '').padEnd(dec, '0') || 0) : null }
const fmt = (raw, dec) => (Number(raw) / 10 ** dec).toLocaleString('en-US', { maximumFractionDigits: 6 })
const plain = (raw, dec) => { const s = raw.toString().padStart(dec + 1, '0'); return (s.slice(0, -dec) + '.' + s.slice(-dec)).replace(/\.?0+$/, '') }
const hex = bytes => '0x' + [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
const bytes32 = a => hex(BV.solAddressEncoder().encode(BV.solAddress(a)))
const svg = d => `<svg class="i" viewBox="0 0 24 24"><path d="${d}"/></svg>`
const ICON = { down: svg('M12 4v14M6 12l6 6 6-6'), up: svg('M12 20V6M6 12l6-6 6 6'), bridge: svg('M3 7v12M21 7v12M3 14h18M3 9c4 6 14 6 18 0') }

let engine = null   // connected wallet, kept while the page is open

export function createEvm({ app, key, screen, confirmPin, toBridge, bridgeOut, solana }) {
  const $ = s => app.querySelector(s)
  let poll = 0, state = null, onBridge = false, next = null, exit = null   // exit: set while an order elsewhere is being funded
  // where a result screen returns to: the page the order was started from
  const leave = () => exit ? exit() : onBridge ? bridge() : open()
  const leaveLabel = () => exit ? 'Back to Perps' : onBridge ? 'Back to the bridge' : 'Back to my vault'
  const sentence = what => what.charAt(0).toUpperCase() + what.slice(1)
  const show = (html, watch) => { clearInterval(poll); screen(html, watch) }
  const cards = (value, below = '') => vaultCards('evm', `<div class="hero"><span>${chainName('okb', NET.name)}</span><b>${value}</b>${below}</div>`, { label: chainName('sol', 'Solana'), value: solana.balance() || 'Open' })
  // What this device knows of the X Layer vault: enough to show it as active before it is read again, and its activity.
  const SEEN = `brainblox-evm-${key.address}`
  const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN)) } catch { return null } }
  const remember = () => { try { localStorage.setItem(SEEN, JSON.stringify({ via: engine.via, vault: engine.vault, created: !!state?.created })) } catch {} }
  const histKey = () => `brainblox-evm-activity-${engine.vault}`
  const history = () => { try { return JSON.parse(localStorage.getItem(histKey())) || [] } catch { return [] } }
  const note = (text, tx) => { try { localStorage.setItem(histKey(), JSON.stringify([{ text, tx }, ...history()].slice(0, 100))) } catch {} }
  const both = () => `${fmt(state.usdc, 6)} USDC · ${fmt(state.coin, 18)} ${NET.coin}`
  /** The X Layer card on the Solana side, from what is known right now. */
  const card = () => state ? { value: both(), note: state.created ? `Active · ${short(engine.vault)}` : 'Not created yet ›' }
    : seen()?.created ? { value: 'Active', note: `${short(seen().vault)} · Open ›` }
    : seen()?.via === 'wallet' ? { value: 'Set up', note: 'Connect your wallet ›' }
    : engine ? { value: 'Loading…', note: `${short(engine.vault)} · Open ›` } : { value: 'Loading…', note: 'X Layer ›' }
  /** The vault made from the 24 words needs no wallet and no question: open it together with the Solana one.
   *  Whoever last used an EVM wallet is asked instead. */
  async function auto() {
    if (engine || seen()?.via === 'wallet') return !!engine
    try {
      const next = E.createEvmEngine({ config: NET, seed: key.seed, mldsa: (await BV.keysFromSeed(key.seed)).mldsa, yard: BV.edgenetYard(NET.yardUrl ? { url: NET.yardUrl, pause: 30 } : {}) })
      await next.connect(); engine ||= next
    } catch {}
    return !!engine
  }
  const unread = { value: 'Not loaded', note: 'Tap to retry ›' }
  async function refresh() {
    if (!await auto()) return seen()?.via === 'wallet' ? null : unread
    try { state = await engine.state() } catch { return { ...unread, note: engine ? `${short(engine.vault)} · tap to retry` : unread.note } }
    remember()
    return card()
  }
  const otherCard = () => $('#oth') && ($('#oth').onclick = solana.open)
  const review = rows => rows.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')
  const txLink = h => `<a href="${NET.explorer}/tx/${h}" target="_blank" rel="noopener">See the transaction ↗</a>`
  const busy = title => show(`<h1>${title}</h1><p class="sub">Keep this page open.</p><div class="bar busy"><i></i></div>`)
  const why = e => String(e.shortMessage || e.details || e.message).split('\n')[0]
  const copyable = (b, text) => b && (b.onclick = () => navigator.clipboard?.writeText(text).then(() => { b.textContent = 'Copied' }))
  function qr(canvas, text) {
    const q = qrcode(0, 'M'); q.addData(text); q.make()
    const n = q.getModuleCount(), sc = 5; canvas.width = canvas.height = (n + 8) * sc; const g = canvas.getContext('2d')
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.fillStyle = '#1E1650'
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * sc, (y + 4) * sc, sc, sc)
  }

  // ---- Connect --------------------------------------------------------------------------------------------------
  /** Ask the wallet and work out its vault. `then` runs when that is done. */
  function connectScreen(then, problem = '', popup = false) {
    const has = !!window.ethereum
    show(`${popup ? '' : '<i data-home="connect"></i>'}${!popup && then === open ? cards('Set up') : ''}<h1>${NET.name} vault</h1><p class="sub">Use an EVM wallet with your 24 words, or your 24 words on their own. Every order needs two signatures.</p>
      <div class="review">${review([['Signature 1', 'EVM wallet, or a key from your 24 words'], ['Signature 2', 'Your 24 words (ML-DSA)'], ['Address', 'Ends in 1111']])}</div>
      <div class="err">${esc(problem)}</div>
      <div class="btns">${has ? '<button class="go" id="co">Connect wallet</button>' : ''}<button class="${has ? 'ghost' : 'go'}" id="words">Use my 24 words only</button></div>
      <div class="note">24 words only: no EVM wallet needed, and it is a different vault from the wallet one.</div>`)
    otherCard()
    const start = async provider => {
      busy(provider ? 'Check your wallet' : 'Loading…')
      try {
        const next = E.createEvmEngine({ config: NET, provider, seed: key.seed, mldsa: (await BV.keysFromSeed(key.seed)).mldsa, yard: BV.edgenetYard(NET.yardUrl ? { url: NET.yardUrl, pause: 30 } : {}) })
        await next.connect(); engine = next
        then()
      } catch (e) { connectScreen(then, why(e), popup) }
    }
    $('#co') && ($('#co').onclick = () => start(window.ethereum))
    $('#words').onclick = () => start()
  }
  // Where the gas money for self-signing has to be, when it is not the wallet's own balance.
  const gasName = () => engine.via === 'wallet' ? 'Your wallet' : 'Your gas address'
  window.ethereum?.on?.('accountsChanged', () => { engine = null })

  // ---- The vault ------------------------------------------------------------------------------------------------
  async function open() {
    onBridge = false; exit = null
    if (!await auto()) return connectScreen(open)
    try { state = await engine.state() } catch (e) { return solana.shown() && connectScreen(open, why(e)) }
    if (!solana.shown()) return
    const v = engine.vault
    remember()
    const assets = [['USDC', 'USD Coin', fmt(state.usdc, 6)], [NET.coin, `${NET.name} coin`, fmt(state.coin, 18)]]
    const notice = !state.created ? '<div class="warn"><b>Create it before you send</b>Receiving works already. Creating costs a little gas, once.<div class="btns"><button class="go" id="mk">Create vault</button></div></div>'
      : spare() ? `<div class="warn"><b>Your gas address holds ${fmt(state.gas, 18)} ${NET.coin}</b>It can go into your vault.<div class="btns"><button class="go" id="sw">Move the extra to my vault</button></div></div>` : ''
    const items = history().map(h => `<li><span>${esc(h.text)}</span><span>${h.tx ? `<a href="${NET.explorer}/tx/${h.tx}" target="_blank" rel="noopener">tx ↗</a>` : ''}</span></li>`).join('')
    const details = [['Self-sign', engine.via === 'wallet' ? 'your wallet pays gas' : 'gas address pays'], ['Run from the yard', `about 0.00009 ${NET.coin}`],
      ...(engine.via === 'wallet' ? [] : [['Gas address holds', `${fmt(state.gas, 18)} ${NET.coin}`]]), ['Audit', 'Not audited yet'], ['Contracts', state.upgradeable ? 'Upgradeable by the team' : 'Fixed']]
    show(`<i data-home="open"></i><h1>${NET.name} vault</h1><p class="sub">${engine.via === 'words' ? 'Made from your 24 words' : `Wallet ${short(engine.wallet)} + your 24 words`}</p>
      ${cards(both(), `<button id="copya">${short(v)} · Copy</button>`)}
      <div class="acts"><button id="dep"><i>${ICON.down}</i>Deposit</button><button id="send" ${state.created ? '' : 'disabled'}><i>${ICON.up}</i>Send</button><button id="br"><i>${ICON.bridge}</i>Bridge</button></div>
      ${notice}
      <ul class="assets" data-title="Assets on ${NET.name}">${assets.map(([s, n, a]) => `<li>${coinIcon(s)}<span><b>${s}</b><small>${n}</small></span><em>${a}</em></li>`).join('')}</ul>
      <div class="links"><button id="hist">Activity</button><button id="det">Details</button>${engine.via === 'words' && window.ethereum ? '<button id="wal">Use an EVM wallet instead</button>' : ''}<button id="rf">Refresh</button></div>
      <div class="dash"><section><h2>Activity</h2><p class="note">On ${NET.name} · saved on this device</p><ul class="vhist">${items || '<li><span>Nothing yet.</span></li>'}</ul></section>
      <section><h2>Details</h2><p class="note">Keep amounts small</p><div class="review">${review(details)}</div></section></div>`)
    // on a phone the two side panels open as their own screens
    const panel = (title, body) => { show(`<h1>${title}</h1><p class="sub">${NET.name}</p>${body}<button class="link" id="x">Back</button>`); $('#x').onclick = open }
    $('#hist').onclick = () => panel('Activity', `<ul class="vhist">${items || '<li><span>Nothing yet.</span></li>'}</ul>`)
    $('#det').onclick = () => panel('Details', `<div class="review">${review(details)}</div>`)
    $('#wal') && ($('#wal').onclick = () => { engine = null; connectScreen(open) })
    copyable($('#copya'), v)
    $('#dep').onclick = receiveScreen
    otherCard()
    $('#br').onclick = toBridge
    $('#mk') && ($('#mk').onclick = createScreen)
    $('#send').onclick = pickSend
    $('#sw') && ($('#sw').onclick = async () => { busy('Moving to your vault…'); try { await engine.sweep(GAS_KEEP); open() } catch (e) { failed(e) } })
    $('#rf').onclick = open
  }
  // worth its own transaction only when clearly more than what the gas address keeps
  const spare = () => engine.via !== 'wallet' && state.created && state.gas > GAS_KEEP + GAS_KEEP / 5n
  /** Deposit to the X Layer vault, asked for from the Solana side. */
  async function deposit() {
    if (!await auto()) return connectScreen(deposit, '', true)
    busy('Reading your vault…')
    try { state = await engine.state() } catch (e) { return connectScreen(deposit, why(e), true) }
    receiveScreen()
  }
  function receiveScreen() {
    show(`<h1>Deposit on ${NET.name}</h1><p class="sub">Send on <b>${NET.name}</b> only, to your vault address.</p>
      <div class="qrbox"><canvas id="eqr" aria-label="QR code of your vault address"></canvas></div>
      <div class="addr" id="eaddr">${engine.vault}</div>
      <div class="btns"><button class="go" id="cp">Copy address</button></div>`)
    qr($('#eqr'), engine.vault); copyable($('#cp'), engine.vault)
  }
  function createScreen(problem = '') {
    show(`<h1>Create your vault</h1><p class="sub">One transaction, self-signed. The address stays the same.</p>
      <div class="review">${review([['Address', short(engine.vault)], ['You pay', `Gas in ${NET.coin}`], [`${gasName()} holds`, `${fmt(state.gas, 18)} ${NET.coin}`]])}</div>
      ${engine.via === 'wallet' ? '' : `<div class="warn"><b>Send ${fmt(GAS_SEND, 18)} ${NET.coin} to your gas address</b>Creating costs about 0.000004 ${NET.coin}. Then the rest moves into your vault and pays the relayer, about 0.00009 ${NET.coin} per order.</div><div class="addr">${engine.sender}</div>`}
      <div class="err">${esc(typeof problem === 'string' ? problem : '')}</div>
      <div class="btns"><button class="go" id="do" ${state.gas > 0n ? '' : 'disabled'}>${state.gas > 0n ? 'Create' : `${gasName()} needs ${NET.coin}`}</button>${engine.via !== 'wallet' ? '<button class="ghost" id="cg">Copy gas address</button><button class="ghost" id="again">Check again</button>' : ''}</div>`)
    copyable($('#cg'), engine.sender)
    $('#again') && ($('#again').onclick = async () => { busy('Checking…'); try { state = await engine.state(); createScreen() } catch (e) { createScreen(why(e)) } })
    $('#do').onclick = async () => {
      busy('Creating…')
      try { await engine.create() } catch (e) { return createScreen(why(e)) }
      // The vault exists now. If moving the extra fails, it stays on the gas address and the button on the vault page moves it.
      try { busy('Moving the extra into your vault…'); await engine.sweep(GAS_KEEP) } catch {}
      open()
    }
  }

  // ---- One order: who runs it, PIN, result -----------------------------------------------------------------------
  /** `spend` = the native coin the calls themselves take out of the vault. */
  async function chooseRunner({ what, calls, spend = 0n, back }) {
    show(`<h1>Checking…</h1>`)
    let fee
    try { [fee, state] = await Promise.all([NET.yardRunner ? engine.feeFor('yard') : 0n, engine.state()]) } catch (e) { return failed(e) }
    const noYard = state.coin < fee + spend, noSelf = state.gas === 0n
    const option = (id, title, text, off) => `<button id="${id}" ${off ? 'disabled' : ''}><span><b>${title}</b><small>${text}</small></span></button>`
    show(`<h1>${NET.yardRunner ? 'Who runs it?' : 'Sign and send'}</h1><div class="pick">
      ${NET.yardRunner ? option('yard', 'Post to the yard', noYard ? `Needs ${fmt(fee + spend, 18)} ${NET.coin} in the vault` : `Anyone can run it and is paid ${fmt(fee, 18)} ${NET.coin} from the vault.`, noYard) : ''}
      ${option('self', 'Self-sign', noSelf ? `${gasName()} needs ${NET.coin} for gas` : { wallet: 'Now, from your wallet. You pay the gas.', gas: 'Now. Your wallet signs, your gas address pays the gas.', words: 'Now. Your gas address pays the gas.' }[engine.via], noSelf)}</div>
      ${noSelf && engine.via !== 'wallet' ? `<div class="note">Your gas address:</div><div class="addr">${engine.sender}</div>` : ''}
      <div class="btns">${noSelf && engine.via !== 'wallet' ? '<button class="ghost" id="cg">Copy gas address</button>' : ''}<button class="ghost" id="bk">Back</button></div>`)
    copyable($('#cg'), engine.sender)
    $('#yard') && ($('#yard').onclick = () => act(what, calls, 'yard', fee, back))
    $('#self').onclick = () => act(what, calls, 'self', 0n, back)
    $('#bk').onclick = back
  }
  async function act(what, calls, mode, fee, back) {
    if (!await confirmPin(key, what)) return
    busy(engine.via === 'words' ? 'Sending…' : mode === 'self' && engine.via === 'wallet' ? 'Sign, then send in your wallet' : 'Sign in your wallet')
    try {
      const r = await engine.order(calls, { mode, fee })
      if (r.pending) return waiting(what, calls, r.pending, back)
      finished(what, r.hash)
    } catch (e) { failed(e, back) }
  }
  function waiting(what, calls, pending, back) {
    show(`<h1>In the yard</h1><p class="sub">${esc(sentence(what))}.</p><div class="bar busy"><i></i></div>
      <div class="note" id="wn">Waiting for someone to run it. It stays good for 30 minutes.</div>
      <div class="btns"><button class="go" id="mine">Self-sign</button><button class="ghost" id="ok">Close</button></div>`)
    $('#ok').onclick = leave
    $('#mine').onclick = () => act(what, calls, 'self', 0n, back)
    const mark = $('#mine')
    poll = setInterval(async () => {
      if (!mark.isConnected) return clearInterval(poll)
      let at
      try { at = await engine.status(pending) } catch { return }
      if (at === 'waiting' || !mark.isConnected) return
      clearInterval(poll)
      if (at === 'done') finished(what); else failed(new Error('Nobody ran it in time, so nothing moved.'), back)
    }, NET.pollMs || 4000)
  }
  function finished(what, hash) {
    note(sentence(what), hash)
    if (next) { const go = next; next = null; return go() }
    show(`<h1>Done</h1><div class="warn ok"><b>${esc(sentence(what).replace(/^Send /, 'Sent ').replace(/^Bridge /, 'Sent '))}</b>${hash ? txLink(hash) : ''}</div>
      ${what.startsWith('bridge') ? '<div class="note">Circle now mints it on Solana. It usually takes under a minute.</div>' : ''}
      <div class="btns"><button class="go" id="ok">${leaveLabel()}</button></div>`)
    $('#ok').onclick = leave
  }
  function failed(e, again) {
    show(`<h1>It did not go through</h1><div class="warn"><b>Check your balance before trying again</b>${esc(why(e))}</div>
      <div class="btns"><button class="go" id="ok">${leaveLabel()}</button>${again ? '<button class="ghost" id="re">Try again</button>' : ''}</div>`)
    $('#ok').onclick = leave
    $('#re') && ($('#re').onclick = again)
  }

  // ---- Send -----------------------------------------------------------------------------------------------------
  const coins = () => [{ id: 'usdc', symbol: 'USDC', decimals: 6, amount: state.usdc }, { id: 'coin', symbol: NET.coin, decimals: 18, amount: state.coin }]
  function pickSend() {
    show(`<h1>Send what?</h1><div class="pick">${coins().map((t, i) => `<button data-i="${i}" ${t.amount > 0n ? '' : 'disabled'}>${coinIcon(t.symbol)}<span><b>${t.symbol}</b></span><em>${fmt(t.amount, t.decimals)}</em></button>`).join('')}</div>
      <div class="btns"><button class="ghost" id="bk">Back</button></div>`)
    $('.pick').onclick = e => { const b = e.target.closest('button'); if (b) sendTo(coins()[b.dataset.i], {}) }
    $('#bk').onclick = open
  }
  function sendTo(t, d) {
    show(`<div class="stepn"><i class="on"></i><i></i><i></i></div><h1>Send ${t.symbol} to who?</h1>
      <label for="eto">${NET.name} address</label><input id="eto" autocomplete="off" spellcheck="false" placeholder="0x…" value="${esc(d.to || '')}">
      <div class="err" id="err"></div><div class="btns"><button class="go" id="nx">Next</button><button class="ghost" id="bk">Back</button></div>`)
    const check = () => {
      d.to = $('#eto').value.trim()
      const bad = d.to && !/^0x[0-9a-fA-F]{40}$/.test(d.to) ? 'That is not an EVM address.' : d.to.toLowerCase() === engine.vault.toLowerCase() ? 'That is your vault itself.' : ''
      $('#err').textContent = bad; $('#nx').disabled = !d.to || !!bad
    }
    $('#eto').oninput = check; check()
    $('#nx').onclick = () => sendAmount(t, d)
    $('#bk').onclick = pickSend
  }
  function sendAmount(t, d) {
    show(`<div class="stepn"><i class="on"></i><i class="on"></i><i></i></div><h1>How much ${t.symbol}?</h1>
      <label for="eam">Amount</label><input id="eam" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(d.amount || '')}">
      <div class="est">You can send up to <b>${fmt(t.amount, t.decimals)} ${t.symbol}</b>. <button class="maxb" id="max">Use max</button></div>
      <div class="err" id="err"></div><div class="btns"><button class="go" id="nx">Next</button><button class="ghost" id="bk">Back</button></div>`)
    const check = () => {
      d.amount = $('#eam').value
      const a = toUnits(d.amount, t.decimals)
      const bad = !d.amount ? '' : a === null || a <= 0n ? 'Check the amount.' : a > t.amount ? 'More than the vault holds.' : ''
      $('#err').textContent = bad; $('#nx').disabled = !(a > 0n) || !!bad
    }
    $('#eam').oninput = check
    $('#max').onclick = () => { $('#eam').value = plain(t.amount, t.decimals); check() }
    $('#bk').onclick = () => sendTo(t, d)
    $('#nx').onclick = () => sendReview(t, d)
    check()
  }
  function sendReview(t, d) {
    const amount = toUnits(d.amount, t.decimals)
    show(`<div class="stepn"><i class="on"></i><i class="on"></i><i class="on"></i></div><h1>Check and send</h1>
      <div class="review">${review([['Send', `${d.amount} ${t.symbol}`], ['To', d.to], ['Chain', NET.name]])}</div>
      <div class="btns"><button class="go" id="go">Next</button><button class="ghost" id="bk">Back</button></div>`)
    $('#bk').onclick = () => sendAmount(t, d)
    $('#go').onclick = () => chooseRunner({ what: `send ${d.amount} ${t.symbol} to ${short(d.to)}`, spend: t.id === 'coin' ? amount : 0n,
      calls: t.id === 'coin' ? E.sendNative(d.to, amount) : E.sendToken(E.USDC[NET.chainId], d.to, amount), back: () => sendReview(t, d) })
  }

  // ---- Bridge: USDC, between the two vaults ----------------------------------------------------------------------
  /** Circle's ceiling for one transfer. */
  async function quote(from, to, amount, setup) {
    const r = await (await fetch(`${NET.iris}/v2/burn/USDC/fees/${from}/${to}?forward=true${setup ? '&includeRecipientSetup=true' : ''}`)).json()
    const fast = Array.isArray(r) && r.find(f => f.finalityThreshold === 1000)
    if (!fast?.forwardFee) throw new Error('Circle did not give a price. Try again in a moment.')
    return E.maxBridgeFee(amount, fast)
  }
  async function bridge(d = { out: true, amount: '' }) {
    onBridge = true; exit = null
    if (!await auto()) return connectScreen(() => bridge(d))
    show(`<i data-page="bridge"></i><h1>Bridge</h1><p class="sub">Loading your two vaults…</p><div class="bar busy"><i></i></div>`)
    let side
    try { [side, state] = await Promise.all([solanaSide(key), engine.state()]) } catch (e) { return show(`<i data-page="bridge"></i><h1>Bridge</h1><div class="warn"><b>Could not read your vaults</b>${esc(why(e))}</div><div class="btns"><button class="go" id="re">Try again</button></div>`), void ($('#re').onclick = () => bridge(d)) }
    if (side.vault.status !== 'open') return show(`<i data-page="bridge"></i><h1>Bridge</h1><p class="sub">Make your Solana vault first. It is one end of the bridge.</p><div class="btns"><button class="go" data-go="vault">Make my Solana vault</button></div>`)
    const have = () => d.out ? side.usdc : state.usdc
    const names = () => d.out ? ['Solana vault', `${NET.name} vault`] : [`${NET.name} vault`, 'Solana vault']
    show(`<i data-page="bridge"></i><h1>Bridge</h1><p class="sub">USDC between your own two vaults, with Circle’s CCTP.</p>
      <div class="seg" role="tablist"><button data-d="out">Solana → ${NET.name}</button><button data-d="in">${NET.name} → Solana</button></div>
      <div class="sbox"><div class="shead"><span>From your ${names()[0]}</span><span>Holds ${fmt(have(), 6)}</span></div>
        <div class="srow"><input id="ba" inputmode="decimal" placeholder="0" autocomplete="off" aria-label="USDC to bridge" value="${esc(d.amount)}"><span class="tsel">USDC</span></div>
        <button class="maxb" id="max">Use max</button></div>
      <div class="review">${review([['To', `Your ${names()[1]}`], ['Address', d.out ? short(engine.vault) : short(side.vault.authority)]])}</div>
      <div class="err" id="err"></div>
      <div class="btns"><button class="go" id="bg" disabled>Enter an amount</button></div>
      <div class="note">${d.out ? 'Burns 69 BBLX and uses a little SOL from your vault.' : `Runs from your ${NET.name} vault.`}</div>`)
    app.querySelector(`.seg [data-d=${d.out ? 'out' : 'in'}]`).classList.add('on')
    app.querySelector('.seg').onclick = e => { const b = e.target.closest('button'); if (b) bridge({ out: b.dataset.d === 'out', amount: d.amount }) }
    const check = () => {
      d.amount = $('#ba').value
      const a = toUnits(d.amount, 6)
      const bad = !d.amount ? 'Enter an amount' : !(a > 0n) ? 'Check the amount' : a > have() ? 'Not enough USDC in this vault' : !d.out && !state.created ? `Create your ${NET.name} vault first` : ''
      $('#bg').textContent = bad || 'Next'; $('#bg').disabled = !!bad
    }
    $('#ba').oninput = check
    $('#max').onclick = () => { $('#ba').value = plain(have(), 6); check() }
    $('#bg').onclick = () => bridgeReview(d, side)
    check()
  }
  async function bridgeReview(d, side) {
    const amount = toUnits(d.amount, 6), back = () => bridge(d)
    show(`<h1>Getting Circle’s price…</h1>`)
    let maxFee, cost
    try {
      maxFee = await quote(d.out ? SOLANA_DOMAIN : XLAYER_DOMAIN, d.out ? XLAYER_DOMAIN : SOLANA_DOMAIN, amount, !d.out && !side.hasUsdcAccount)
      if (d.out) cost = await side.engine.bridgeCost('self')
    } catch (e) { return failed(e, back) }
    if (maxFee >= amount) return failed(new Error(`Circle's fee can be up to ${fmt(maxFee, 6)} USDC. Send more than that.`), back)
    const rows = [['Send', `${d.amount} USDC`], ['Arrives, at least', `${fmt(amount - maxFee, 6)} USDC`], ['To', d.out ? `${NET.name} vault ${short(engine.vault)}` : `Solana vault ${short(side.vault.authority)}`],
      ...(d.out ? [['SOL from vault', fmt(cost.rent, 9)], ['Burns', '69 BBLX']] : [])]
    show(`<h1>Check the bridge</h1><div class="review">${review(rows)}</div>
      <div class="btns"><button class="go" id="go">Next</button><button class="ghost" id="bk">Back</button></div>`)
    $('#bk').onclick = back
    $('#go').onclick = () => {
      if (d.out) return bridgeOut({ what: `bridge ${d.amount} USDC to ${NET.name}`, domain: XLAYER_DOMAIN, evm: engine.vault, amount, maxFee, rent: cost.rent, back })
      const calls = E.bridgeUsdc(NET.chainId, bytes32(side.usdcAccount), amount, maxFee, side.hasUsdcAccount ? undefined : bytes32(side.vault.authority))
      chooseRunner({ what: `bridge ${d.amount} USDC to Solana`, calls, back })
    }
  }

  /** Bring at least `need` USDC to the Solana vault for an order waiting there, then call `sent`. */
  async function fund({ need, back, sent }) {
    next = null; onBridge = false; exit = back
    if (!await auto()) return connectScreen(() => fund({ need, back, sent }), '', true)
    show(`<h1>Getting Circle’s price…</h1>`)
    const stop = (title, text) => { show(`<h1>${title}</h1><p class="sub">${text}</p><div class="btns"><button class="go" id="ok">Back</button></div>`); $('#ok').onclick = back }
    let side, maxFee, amount
    try {
      ;[side, state] = await Promise.all([solanaSide(key), engine.state()])
      const price = a => quote(XLAYER_DOMAIN, SOLANA_DOMAIN, a, !side.hasUsdcAccount)
      // The fee grows with the amount: price the amount that leaves `need` after it.
      amount = need + await price(need)
      maxFee = await price(amount); amount = need + maxFee
    } catch (e) { return stop('No price', esc(why(e))) }
    if (!state.created) return stop(`Create your ${NET.name} vault first`, `Open your ${NET.name} vault and create it, then try again.`)
    if (state.usdc < amount) return stop('Not enough USDC', `This needs ${fmt(amount, 6)} USDC in your ${NET.name} vault. It holds ${fmt(state.usdc, 6)}.`)
    const calls = E.bridgeUsdc(NET.chainId, bytes32(side.usdcAccount), amount, maxFee, side.hasUsdcAccount ? undefined : bytes32(side.vault.authority))
    next = sent
    chooseRunner({ what: `bridge ${fmt(amount, 6).replace(/,/g, '')} USDC to Solana`, calls, back: () => { next = null; back() } })
  }

  return { open, bridge, fund, deposit, card, refresh, usdcText: () => engine && state ? `${fmt(state.usdc, 6)} USDC` : null }
}
