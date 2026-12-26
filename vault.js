// The Vault of the bunker: the user's open relay vault (brainblox-openrelay), on mainnet or devnet, picked in the Network menu.
// One ML-DSA-44 key, one vault: the same key and PIN as the game. Orders are signed offline with the PIN, then sent
// online to the open relay yard on Edgenet, where anyone can execute them; the official relayer runs any left after 120 seconds.
// The program checks every field; nobody else can move the vault. Not audited: one order takes at most 1 SOL.
import * as OR from './vendor/openrelay.js'
import { explorer as edgeExplorer, balance as edgeBalance, airdrop as edgeAirdrop } from './edgenet.js'
import qrcode from './vendor/qr.js'

// Two networks, one page: brainblox.world/bunker runs the Vault on Solana mainnet by default, and the Network pill
// next to the Vault switches to Solana devnet (test SOL) on the same page, so the key stays the same.
// The choice is kept in localStorage['brainblox-vault-net']; a link with ?net=devnet or ?net=mainnet picks it too.
const NETS = {
  devnet: {
    name: 'devnet', label: 'Solana devnet', program: 'eyr2uY8wPpvnEhGXC8knQF67HUWJgN1jJwNhM1s7kdm',
    burnMint: null, token: null,   // devnet burns no token: only mainnet orders burn $BBLX
    version: 1, fee: () => 10_000n,   // the first program: version 1 orders and a flat 0.00001 SOL fee, as before
    relayer: 'https://relay.brainblox.world/devnet', page: 'https://brainblox.world/openrelay/',
    sol: 'devnet SOL', fund: ' This is devnet SOL: get some at <a href="https://faucet.solana.com" target="_blank" rel="noopener">faucet.solana.com</a>.',
    tx: s => `https://explorer.solana.com/tx/${s}?cluster=devnet`, addr: a => `https://explorer.solana.com/address/${a}?cluster=devnet`,
  },
  mainnet: {
    name: 'mainnet', label: 'Solana mainnet', program: '3Uf6QVa2hbpDzVLyTTcvVvw7HiXgga1PGhz1owVCa743',
    open: false,   // the program is live; the Vault opens with its guide
    burnMint: 'FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump', token: 'BBLX',
    version: 2, fee: l => 1_000_000n + l * 10n / 10_000n,   // 0.001 SOL plus 0.1% of what the order sends, all to the executor
    relayer: 'https://relay.brainblox.world/mainnet', page: 'https://brainblox.world/openrelay/',
    sol: 'SOL', fund: '',
    tx: s => `https://explorer.solana.com/tx/${s}`, addr: a => `https://explorer.solana.com/address/${a}`,
  },
}
let netName = 'mainnet'
try {
  const q = new URLSearchParams(location.search).get('net')
  if (q === 'devnet' || q === 'mainnet') {
    localStorage.setItem('brainblox-vault-net', q)
    const u = new URL(location.href); u.searchParams.delete('net'); history.replaceState(null, '', u.pathname + u.search + u.hash)
  }
  netName = localStorage.getItem('brainblox-vault-net') === 'devnet' ? 'devnet' : 'mainnet'
} catch {}
let NET = NETS[netName] || NETS.mainnet
export let NETWORK_NAME = NET.name
/** Switch the Vault's network on this page: the key stays the same, the page reloads. */
/** Switch the Vault's network on this page, no reload: the same key signs both. */
export function setNetwork(name) {
  if (!NETS[name]) return
  NET = { ...NETS[name] }; NETWORK_NAME = NET.name
  try { localStorage.setItem('brainblox-vault-net', name); NET.relayer = relayerOverride(name) || NET.relayer } catch {}
}
// For testing: localStorage['brainblox-openrelay-relayer'] points both networks at another relayer (its /devnet or /mainnet path).
function relayerOverride(name) { const r = localStorage.getItem('brainblox-openrelay-relayer'); return r ? r.replace(/\/(devnet|mainnet)$/, '') + '/' + name : null }
try { NET.relayer = relayerOverride(NET.name) || NET.relayer } catch {}
// Coming soon: until the program is on mainnet, the mainnet Vault can be looked at but not used.
// The devnet Vault works with test SOL: pick Devnet in the Network menu.
const isPreview = () => !NET.program || NET.open === false
const SOON = '<div class="warn soon"><b>Coming soon on mainnet</b>The BloxVault program is live on Solana mainnet and verified. The Vault opens here soon, together with a full guide. Look around all you like; nothing here can be used yet. Try it with test SOL: pick <b>Devnet</b> in the Network menu at the top.</div>'
const DEVNET_NOTE = '<div class="warn soon"><b>Devnet</b>This vault uses test SOL on Solana devnet, not real money. Devnet can be reset.</div>'
// Every order pays whoever executes it 0.001 SOL plus 0.1% of what it sends, and burns 69 $BBLX from the vault.
const feeFor = l => NET.fee(l)
const feeText = () => NET.name === 'mainnet' ? '0.001 SOL + 0.1%' : '0.00001 SOL'
const LAMPORTS = 1_000_000_000n
const UNIT = 1_000_000n            // $BBLX has 6 decimals
const BURN = 69n * UNIT            // burned by every order
const MIN_TOKENS = 690n * UNIT     // the first deposit: enough for 10 orders
const LOW_TOKENS = 3n * BURN       // at or below this, ask for a top up
const bblx = t => (Number(t) / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })
// The most an order can send so that amount + fee fits in `cap`.
const burning = () => !!NET.burnMint
const maxSend = cap => { let lo = 0n, hi = cap; while (lo < hi) { const m = (lo + hi + 1n) / 2n; if (m + feeFor(m) <= cap) lo = m; else hi = m - 1n } return lo }   // the most that fits in `cap` with its fee
const enc = s => btoa(String.fromCharCode(...s))
const sol = l => (Number(l) / 1e9).toLocaleString('en-US', { maximumFractionDigits: 6 })
const toLamports = s => { const m = String(s).trim().replace(',', '.').match(/^(\d+)(?:\.(\d{0,9}))?$/); return m ? BigInt(m[1]) * LAMPORTS + BigInt((m[2] || '').padEnd(9, '0')) : null }
const short = a => a.slice(0, 4) + '…' + a.slice(-4)
const validSol = a => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a || '')
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

async function relayer(path, body) {
  const r = await fetch(NET.relayer + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {})
  const j = await r.json().catch(() => ({ error: 'the relayer did not answer' }))
  if (!r.ok || j.error) throw new Error(j.error || 'HTTP ' + r.status)
  return j
}

export function createVault({ app, key, screen: screen0, gateScreen, confirmPin, setBusy }) {
  const screen = (h, ...a) => screen0((isPreview() ? SOON : NET.name === 'devnet' ? DEVNET_NOTE : '') + h, ...a)
  const $ = s => app.querySelector(s)
  // History and pending orders are kept per network (devnet kept the original name).
  const store = () => NET.name === 'devnet' ? `brainblox-vault-${key.address}` : `brainblox-vault-${NET.name}-${key.address}`
  const load = () => { try { return JSON.parse(localStorage.getItem(store())) || { history: [] } } catch { return { history: [] } } }
  const save = s => { try { localStorage.setItem(store(), JSON.stringify(s)) } catch {} }
  const pk = enc(key.keys.publicKey)
  let info = null

  async function home() {
    if (isPreview()) return preview()
    const st = load()
    if (st.pending) return st.pending.signature ? sendScreen(st.pending) : home2()
    return home2()
  }

  // Preview: the screens with a made-up empty vault at the key's real address, every action locked. No relayer needed.
  async function preview(open = false) {
    const { vault } = await OR.vaultFor(NET.program || NETS.devnet.program, key.keys.publicKey)   // blurred: only the layout matters
    info = { vault, state: open ? 'open' : 'none', rent: '53272000', balance: open ? '53272000' : '0', next: '0' }
    open ? openScreen() : makeScreen()
    for (const id of ['#act', '#cp', '#send', '#close', '#rf']) { const b = $(id); if (b) b.disabled = true }
    app.querySelectorAll('.addr, #vqr').forEach(e => e.classList.add('blur'))
    app.querySelectorAll('a.ghost').forEach(a => a.remove())
    const t = document.createElement('div'); t.className = 'btns'
    t.innerHTML = `<button class="ghost" id="vpv">${open ? 'Back to making a vault' : 'See an open vault'}</button>`
    t.style.marginBottom = '16px'
    app.querySelector('.soon').after(t); $('#vpv').onclick = () => preview(!open)
    const w = app.querySelector('.warn:not(.soon)')
    if (w && !open) { w.classList.remove('ok'); w.innerHTML = '<b>When it opens</b>You send at least 0.069 SOL to your vault address and press Activate, then 690 $BBLX to your vault\'s $BBLX account (enough for 10 orders: each order burns 69 $BBLX). Part of the SOL is a rent deposit, given back when you close the vault. Do not send anything yet.' }
  }

  async function home2() {
    if (isPreview()) return preview()
    screen(`<h1>Vault</h1><p class="sub">Your open relay vault on ${NET.label}. Only your ML-DSA key can move it.</p><div class="note" id="vs">Reading your vault…</div>`, on => { if (on && !info) refresh() })
    if (navigator.onLine) refresh()
    else $('#vs').innerHTML = '<b>Turn your internet on</b> to read your vault. Orders are still signed offline.'
  }

  async function refresh() {
    try { info = await relayer('/vault/' + encodeURIComponent(pk)) } catch (e) { $('#vs') && ($('#vs').innerHTML = `Could not reach the relayer${/fetch/i.test(e.message) ? "" : ": " + esc(e.message)}. Check your internet and try again in a moment. <button class="ghost" id="vretry">Try again</button>`); $('#vretry') && ($('#vretry').onclick = () => { info = null; home2() }); return }
    info.state === 'open' ? openScreen() : makeScreen()
  }

  function qr(canvas, text) {
    const q = qrcode(0, 'M'); q.addData(text); q.make()
    const n = q.getModuleCount(), sc = 5; canvas.width = canvas.height = (n + 8) * sc; const g = canvas.getContext('2d')
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.fillStyle = '#1E1650'
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * sc, (y + 4) * sc, sc, sc)
  }

  // ---- No vault yet (or closed): send SOL to its address, then activate ----
  function makeScreen() {
    const rent = BigInt(info.rent), bal = BigInt(info.balance), enough = bal >= rent
    const min = rent + 10_000_000n > 69_000_000n ? rent + 10_000_000n : 69_000_000n   // 0.069 SOL: the rent plus a little to send
    const up3 = l => ((l + 999_999n) / 1_000_000n * 1_000_000n)   // rounded up to 0.001 SOL
    screen(`<h1>Make your vault</h1><p class="sub">${info.state === 'closed' ? 'Your vault is closed. Send SOL to the same address to open it again.' : 'One vault per key, the same in the game, the bunker and the open relay page.'}</p>
      <div class="vgrid"><canvas id="vqr" aria-label="QR code of your vault address"></canvas><div>
        <label>Vault address (${NET.label})</label><div class="addr" id="va">${info.vault}</div>
        <div class="btns"><button class="ghost" id="cp">Copy address</button><a class="ghost" href="${NET.addr(info.vault)}" target="_blank" rel="noopener">Explorer ↗</a></div>
        <div class="warn${enough ? ' ok' : ''}"><b>${enough ? 'Ready to activate' : `1. Send at least ${sol(up3(min))} SOL`}</b>${enough ? `It holds ${sol(bal)} SOL.` : `About ${(Number(rent) / 1e9).toFixed(3)} SOL becomes the vault's rent deposit, given back when you close it. It holds ${sol(bal)} SOL now.`}${NET.fund}</div>
        ${burning() ? `<div class="warn"><b>2. Then 690 ${NET.token}</b>Right after you activate, you get your vault's ${NET.token} address. Send at least 690 ${NET.token} there: enough for 10 orders, since every order burns 69 ${NET.token}.</div>` : ''}
      </div></div>
      <div class="err" id="err"></div>
      <div class="btns"><button class="go" id="act" ${enough ? '' : 'disabled'}>Activate my vault</button><button class="ghost" id="rf">Check again</button></div>
      <div class="note">Activating locks your ML-DSA public key into the vault, forever. Our relayer pays the transaction fee. Not audited yet: keep at most 1 SOL in your vault.</div>`)
    qr($('#vqr'), info.vault)
    $('#cp').onclick = () => navigator.clipboard?.writeText(info.vault).then(() => { $('#cp').textContent = 'Copied' })
    $('#rf').onclick = () => { info = null; home2() }
    $('#act').onclick = async () => {
      $('#act').disabled = true; $('#act').textContent = 'Activating…'; $('#err').textContent = ''
      try { const r = await relayer('/vault', { publicKey: pk }); const st = load(); st.history.unshift({ kind: 'activate', tx: r.signature, at: Date.now() }); save(st); info = null; home2() }
      catch (e) { $('#err').textContent = e.message; $('#act').disabled = false; $('#act').textContent = 'Activate my vault' }
    }
  }

  // Orders posted to the yard that have not run yet: their numbers are taken, so the next order comes after them.
  const waiting = () => load().history.filter(h => (h.via === 'yard' || h.via === 'board') && h.number != null && BigInt(h.number) >= BigInt(info.next))
  const nextToSign = () => waiting().reduce((n, h) => (BigInt(h.number) + 1n > n ? BigInt(h.number) + 1n : n), BigInt(info.next))

  // ---- Open vault: balance, send, close, history ----
  function openScreen() {
    const rent = BigInt(info.rent), bal = BigInt(info.balance), free = bal > rent ? bal - rent : 0n, st = load()
    const held = BigInt(info.tokens || 0), orders = held / BURN, noAccount = burning() && info.tokens == null, needs = burning() && held < BURN
    const hist = st.history.slice(0, 12).map(h => `<li><span>${h.kind === 'activate' ? 'Vault activated' : h.kind === 'close' ? `Closed to ${short(h.to)}` : `Sent ${sol(h.amount)} SOL to ${short(h.to)}`}</span><span>${h.via === 'yard' || h.via === 'board' ? `${h.number != null && BigInt(h.number) >= BigInt(info.next) ? 'waiting in the yard · ' : ''}<a href="${edgeExplorer('tx', h.tx)}" target="_blank" rel="noopener">yard ↗</a>` : h.tx ? `<a href="${NET.tx(h.tx)}" target="_blank" rel="noopener">tx ↗</a>` : ''}</span></li>`).join('')
    screen(`<h1>Your vault</h1><p class="sub">On ${NET.label}. Only your ML-DSA key can move it.</p>
      <div class="vstats"><div><label>Can send</label><b>${sol(free)} SOL</b></div>${burning() ? `<div><label>${NET.token} for orders</label><b>${bblx(held)}</b><small>${orders} order${orders === 1n ? '' : 's'} left</small></div>` : `<div><label>Rent deposit</label><b>${sol(rent)} SOL</b></div>`}<div><label>Next order</label><b>#${info.next}</b></div></div>
      ${noAccount ? `<div class="warn"><b>Your vault's ${NET.token} account is not made yet</b><button class="ghost" id="mkta">Make it</button> Our relayer pays for it.</div>`
        : !burning() ? '' : held < BURN ? `<div class="warn"><b>Send at least ${held ? bblx(MIN_TOKENS - held > BURN ? MIN_TOKENS - held : BURN) : '690'} ${NET.token} to start</b>Every order burns 69 ${NET.token} from your vault. 690 is enough for 10 orders. Send it to your vault's ${NET.token} address below.</div>`
        : held <= LOW_TOKENS ? `<div class="warn"><b>Only ${orders} order${orders === 1n ? '' : 's'} left</b>Your vault holds ${bblx(held)} ${NET.token}, and every order burns 69. Top it up: send more ${NET.token} to the address below.</div>` : ''}
      ${noAccount || !burning() ? '' : `<label>Vault ${NET.token} address (send ${NET.token} here, not SOL)</label><div class="addr" id="vta">${info.tokenAccount}</div><div class="btns"><button class="ghost" id="cpt">Copy ${NET.token} address</button></div>`}
      ${bal > LAMPORTS ? '<div class="warn"><b>More than 1 SOL</b>Not audited yet: keep at most 1 SOL in your vault.</div>' : ''}
      ${waiting().length ? `<div class="warn"><b>${waiting().length === 1 ? 'An order is waiting in the yard' : waiting().length + ' orders are waiting in the yard'}</b>Orders run in order: a new one runs only after ${waiting().map(h => '#' + h.number).join(', ')}. Anyone can execute it on the <a href="${NET.page}" target="_blank" rel="noopener">open relay page</a>.</div>` : ''}
      <label>Vault address</label><div class="addr">${info.vault}</div>
      <div class="btns"><button class="go" id="send" ${needs ? 'disabled' : ''}>Send SOL</button><button class="ghost" id="close">Close vault</button><button class="ghost" id="rf">Refresh</button></div>
      <h2 class="vh">History on this device</h2><ul class="vhist">${hist || '<li><span>Nothing yet.</span></li>'}</ul>
      <div class="note">${burning() ? `Top up from any wallet: ${NET.sol} to the vault address, ${NET.token} to the vault ${NET.token} address.` : `Top up from any wallet by sending ${NET.sol} to the vault address.`} One order takes at most 1 SOL, fee included. Each order pays its executor ${NET.name === 'mainnet' ? '0.001 SOL plus 0.1% of what it sends' : '0.00001 SOL'}${burning() ? `, and burns 69 ${NET.token}` : ''}.</div>`)
    $('#cpt') && ($('#cpt').onclick = () => navigator.clipboard?.writeText(info.tokenAccount).then(() => { $('#cpt').textContent = 'Copied' }))
    $('#mkta') && ($('#mkta').onclick = async () => { $('#mkta').disabled = true; try { await relayer('/vault', { publicKey: pk }) } catch {} info = null; home2() })
    $('#send').onclick = () => form('send', free)
    $('#close').onclick = () => form('close', bal)
    $('#rf').onclick = () => { info = null; home2() }
  }

  // ---- Fill in and sign, offline ----
  function form(kind, max) {
    const closing = kind === 'close', d = { to: '', amount: '' }
    const held = BigInt(info.tokens || 0), burns = burning() && held >= BURN
    const cap = max < LAMPORTS ? max : LAMPORTS, most = maxSend(cap)
    // A close takes at most 1 SOL plus the rent. A fuller vault is emptied with send orders first, all signed
    // together with the close and run in order, so nothing is ever left behind.
    const pre = []
    let left = BigInt(info.balance)
    if (closing) {
      const limit = LAMPORTS + BigInt(info.rent) - 20_000_000n   // a little under what a close may take
      while (left > limit) {
        const chunk = maxSend(LAMPORTS)
        const a = left - limit < chunk ? left - limit + 1_000_000n : chunk
        pre.push(a); left -= a + feeFor(a)
      }
    }
    const closeFee = feeFor(left > BigInt(info.rent) ? left - BigInt(info.rent) : 0n)
    const needTokens = BigInt(pre.length + 1) * BURN
    gateScreen(`<h1>${closing ? 'Close your vault' : 'Send from your vault'}</h1><p class="sub">${closing ? `Everything in the vault, the rent deposit included, goes to the address you pick, minus the executor fee (${sol(closeFee)} SOL).${pre.length ? ` Your vault holds more than one order may take (1 SOL), so ${pre.length === 1 ? 'one send order goes' : pre.length + ' send orders go'} out first to the same address, signed together with the close and run in order.` : ''} ${!burning() ? '' : burns ? `69 ${NET.token} are burned and the rest of your ${NET.token} goes to the same address.` : `Your vault holds less than 69 ${NET.token}, so this close burns none.`}` : 'Fill in the order and sign it with the internet off.'}</p>
      <label for="vto">To (Solana address)</label><input id="vto" autocomplete="off" spellcheck="false" placeholder="Solana address">
      ${closing ? '' : `<label for="vam">Amount (SOL)</label><input id="vam" inputmode="decimal" placeholder="0.0" autocomplete="off"><div class="est" id="vest">Up to ${sol(most)} SOL in one order. Executor fee: ${feeText()}.${burning() ? ` Burns 69 ${NET.token}.` : ''}</div>`}
      <div class="err" id="err"></div>
      <div class="btns"><button class="go" id="sg" disabled>Sign with ML-DSA</button><button class="ghost" id="bk">Back</button></div>
      <div class="note">The order expires in one hour. Whoever sends it cannot change the address, the amount or the fee.</div>`, 'offline',
      'Turn off your internet', 'Wi-Fi off, or airplane mode. Vault orders are signed offline, like swaps.', () => check())
    function check() {
      if (!$('#sg')) return
      const a = closing ? 0n : toLamports(d.amount)
      const fee = feeFor(a || 0n)
      const bt = burning() ? ` Burns 69 ${NET.token}.` : ''
      if (!closing && $('#vest')) $('#vest').textContent = a > 0n ? `Executor fee: ${sol(fee)} SOL.${bt} Up to ${sol(most)} SOL in one order.` : `Up to ${sol(most)} SOL in one order. Executor fee: ${feeText()}.${bt}`
      const why = d.to && !validSol(d.to) ? 'That is not a Solana address.' : !closing && d.amount && a === null ? 'Check the amount.'
        : !closing && burning() && !burns ? `Your vault needs at least 69 ${NET.token} for this order's burn.`
        : !closing && a !== null && a + fee > OR.MAX_PER_ORDER ? 'One order takes at most 1 SOL, fee included.'
        : !closing && a !== null && a + fee > max ? 'More than the vault can send.'
        : closing && pre.length && burning() && held < needTokens ? `Closing a vault this full takes ${pre.length + 1} orders, so it needs ${bblx(needTokens)} ${NET.token}. Top up first.` : ''
      $('#err').textContent = why
      $('#sg').disabled = navigator.onLine || !!why || !validSol(d.to) || (!closing && !(a > 0n))
    }
    $('#vto').oninput = e => { d.to = e.target.value.trim(); check() }
    if (!closing) $('#vam').oninput = e => { d.amount = e.target.value; check() }
    $('#bk').onclick = () => openScreen()
    $('#sg').onclick = async () => {
      $('#sg').disabled = true
      if (!await confirmPin(key, closing ? 'close your vault' : 'send from your vault')) return check()
      const amount = closing ? 0n : toLamports(d.amount)
      let number = nextToSign()
      const expires = BigInt(Math.floor(Date.now() / 1000) + 3600)
      const sign = (k, a, fee) => {
        const order = OR.encodeOrder({ version: NET.version, network: OR.NETWORK[NET.name], program: NET.program, vault: info.vault, number: number++,
          expires, kind: k, destination: d.to, amount: a, fee, ...(burns && { burnMint: NET.burnMint, burn: BURN }) })
        return { order: enc(order), signature: enc(OR.signOrder(order, key.keys.secretKey)), number: String(number - 1n), amount: a.toString(), kind: k === OR.KIND.closeVault ? 'close' : 'send' }
      }
      const before = closing ? pre.map(a => sign(OR.KIND.sendSol, a, feeFor(a))) : []
      const last = sign(closing ? OR.KIND.closeVault : OR.KIND.sendSol, amount, closing ? closeFee : feeFor(amount))
      const pending = { kind, to: d.to, amount: amount.toString(), number: last.number, fee: (closing ? closeFee : feeFor(amount)).toString(), burn: burns, order: last.order, signature: last.signature, before, at: Date.now() }
      const st = load(); st.pending = pending; save(st)
      sendScreen(pending)
    }
    check()
  }

  // ---- Send it, online: to the open relay yard ----
  function sendScreen(p) {
    const dec = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
    const what = p.kind === 'close' ? `Close the vault to ${short(p.to)}` : `Send ${sol(p.amount)} SOL to ${short(p.to)}`
    const all = [...(p.before || []), { order: p.order, signature: p.signature, number: p.number, amount: p.amount, kind: p.kind }]
    gateScreen(`<h1>Signed</h1><p class="sub">${what} · order${all.length > 1 ? `s #${all[0].number}–#${p.number}` : ` #${p.number}`}. Now send ${all.length > 1 ? 'them' : 'it'}.</p>
      <div class="warn"><b>It goes in the open relay yard</b>Posted on Solana Edgenet with your own ML-DSA key. Anyone can execute it on the open relay page and earn the ${sol(p.fee || 10000)} SOL fee${p.burn ? `; it burns 69 ${NET.token} from your vault` : ''}. If nobody executes it within 120 seconds, our official relayer does.</div>
      <div class="err" id="err"></div><div class="note" id="res"></div>
      <div class="btns"><button class="go" id="viaB">Post to the yard</button><button class="ghost" id="drop">Throw this order away</button></div>`, 'online',
      'Turn your internet on', 'The order is signed. Go online to send it.')
    const done = (via, tx) => {
      const st = load(); st.pending = null
      for (const o of all) st.history.unshift({ kind: o.kind, to: p.to, amount: o.amount, number: o.number, via, tx: o.tx || tx, at: Date.now() })
      save(st)
      info = null
      screen(`<h1>${via === 'yard' ? 'Posted' : 'Sent'}</h1><p class="sub">${what}.</p>
        <div class="warn ok"><b>${via === 'yard' ? 'In the open relay yard' : 'Done'}</b>${via === 'yard' ? 'Anyone can execute it now on the open relay page. If nobody does within 120 seconds, our official relayer does. Your vault pays once it runs.' : 'The relayer brought it on chain.'} <a href="${via === 'yard' ? edgeExplorer('tx', tx) : NET.tx(tx)}" target="_blank" rel="noopener">See the transaction ↗</a></div>
        <div class="btns"><button class="go" id="bk">Back to my vault</button></div>`)
      $('#bk').onclick = () => home2()
    }
    $('#viaB').onclick = async () => {
      $('#viaB').disabled = true; $('#err').textContent = ''
      try {
        if (await edgeBalance(key) < 100_000) { $('#res').textContent = 'Getting Edgenet gas from the faucet…'; await edgeAirdrop(key); for (let i = 0; i < 20 && await edgeBalance(key) < 100_000; i++) await new Promise(r => setTimeout(r, 1500)) }
        let tx
        for (const [i, o] of all.entries()) {
          if (o.tx) { tx = o.tx; continue }   // posted already, before a retry
          $('#res').textContent = all.length > 1 ? `Posting order ${i + 1} of ${all.length} to the yard…` : 'Posting to the yard…'
          o.tx = tx = await OR.postToYard(key, dec(o.order), dec(o.signature))
        }
        done('yard', tx)
      } catch (e) { $('#err').textContent = e.message; $('#res').textContent = ''; $('#viaB').disabled = false }
    }
    $('#drop').onclick = () => { const st = load(); st.pending = null; save(st); info = null; home2() }
  }

  return { open: home, reset: () => { info = null } }
}
