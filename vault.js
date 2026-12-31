// The Vault of the bunker: the user's open relay vault (brainblox-openrelay), on mainnet or devnet, picked in the Network menu.
// One ML-DSA-44 key, one vault: the same key and PIN as the game. Orders are signed offline with the PIN, then sent
// online to the open relay yard on Edgenet, where anyone can execute them; the official relayer runs any left after 120 seconds.
// The program checks every field; nobody else can move the vault. Not audited: one order takes at most 1 SOL or 100 USDC.
// On mainnet the vault also holds USDC and swaps through Jupiter (version 3 orders): SOL <-> USDC inside the vault, or
// SOL/USDC -> any token straight to an address. A swap is priced online first, then signed offline like any order.
import * as OR from './vendor/openrelay.js'
import { explorer as edgeExplorer, balance as edgeBalance, airdrop as edgeAirdrop } from './edgenet.js'
import qrcode from './vendor/qr.js'

// Two networks, one page: brainblox.world/bunker runs the Vault on Solana mainnet by default, and the Network pill
// next to the Vault switches to Solana devnet (test SOL) on the same page, so the key stays the same.
// The choice is kept in localStorage['brainblox-vault-net2']; a link with ?net=devnet or ?net=mainnet picks it too.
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
    burnMint: 'FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump', token: 'BBLX',
    version: 3, fee: l => 1_000_000n + l * 10n / 10_000n,   // 0.001 SOL plus 0.1% of what the order sends, all to the executor
    swaps: true, usdc: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', rpc: 'https://relay.brainblox.world/mainnet/rpc',   // the public mainnet RPC refuses browsers; the relayer passes reads through
    relayer: 'https://relay.brainblox.world/mainnet', page: 'https://brainblox.world/openrelay/',
    sol: 'SOL', fund: '',
    tx: s => `https://explorer.solana.com/tx/${s}`, addr: a => `https://explorer.solana.com/address/${a}`,
  },
}
let netName = 'mainnet'
try {
  const q = new URLSearchParams(location.search).get('net')
  if (q === 'devnet' || q === 'mainnet') {
    localStorage.setItem('brainblox-vault-net2', q)
    const u = new URL(location.href); u.searchParams.delete('net'); history.replaceState(null, '', u.pathname + u.search + u.hash)
  }
  netName = localStorage.getItem('brainblox-vault-net2') === 'devnet' ? 'devnet' : 'mainnet'
} catch {}
let NET = NETS[netName] || NETS.mainnet
export let NETWORK_NAME = NET.name
/** Switch the Vault's network on this page: the key stays the same, the page reloads. */
/** Switch the Vault's network on this page, no reload: the same key signs both. */
export function setNetwork(name) {
  if (!NETS[name]) return
  NET = { ...NETS[name] }; NETWORK_NAME = NET.name
  try { localStorage.setItem('brainblox-vault-net2', name); NET.relayer = relayerOverride(name) || NET.relayer; Object.assign(NET, testNet() || {}) } catch {}
}
// For testing: localStorage['brainblox-openrelay-relayer'] points both networks at another relayer (its /devnet or /mainnet path).
function relayerOverride(name) { const r = localStorage.getItem('brainblox-openrelay-relayer'); return r ? r.replace(/\/(devnet|mainnet)$/, '') + '/' + name : null }
try { NET.relayer = relayerOverride(NET.name) || NET.relayer } catch {}
// For testing only: localStorage['brainblox-vault-test'] (JSON) replaces fields of the network in use, e.g. a local
// validator with the devnet build of the program: { "program": "...", "rpc": "http://127.0.0.1:8899", "version": 3, ... }
const testNet = () => { try { return JSON.parse(localStorage.getItem('brainblox-vault-test') || 'null') } catch { return null } }
try { Object.assign(NET, testNet() || {}) } catch {}
// Coming soon: until the program is on mainnet, the mainnet Vault can be looked at but not used.
// The devnet Vault works with test SOL: pick Devnet in the Network menu.
const isPreview = () => !NET.program || NET.open === false
const SOON = '<div class="warn soon"><b>Coming soon on mainnet</b>The BloxVault program is live on Solana mainnet and verified. The Vault opens here soon, together with a full guide. Look around all you like; nothing here can be used yet. Try it with test SOL: pick <b>Devnet</b> in the Network menu at the top.</div>'
// Every order has three stages, and each needs the internet in a set state. The strip says where the user is.
const phases = n => `<div class="phase">${[['Fill in', 'internet on'], ['Sign', 'internet OFF'], ['Send', 'internet on']].map(([t, s], i) => `<span class="${i < n ? 'done' : i === n ? 'now' : ''}">${i < n ? '✓' : i + 1} ${t}<small>${s}</small></span>`).join('')}</div>`
const GATE_SIGN = ['offline', 'Turn your internet off', 'Use airplane mode, or switch off Wi-Fi and mobile data. Then sign with your PIN. This screen unlocks by itself.']
const GATE_SEND = ['online', 'Turn your internet back on', 'Your order is signed and saved. Switch airplane mode off, then send it.']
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
const usdc = t => (Number(t) / 1e6).toLocaleString('en-US', { maximumFractionDigits: 6 })
const swaps = () => !!NET.swaps
const MAX_USDC = 100_000_000n      // 100 USDC per order, for now
const tokenFeeFor = u => u * 10n / 10_000n   // 0.1% of the USDC an order sends, paid in USDC to the executor
// A new token account for the destination, made by the executor, is added to its fee. Its rent is worked out from the
// vault rent the relayer reports (Solana's rent is linear in bytes + 128), so it follows the network's current rate;
// 2,039,280 lamports (the old rate for 165 bytes) is the fallback when that is not known yet.
const ATA_RENT_FALLBACK = 2_039_280n
const toUnits = (s, dec) => { const m = String(s).trim().replace(',', '.').match(new RegExp(`^(\\d+)(?:\\.(\\d{0,${dec}}))?$`)); return m ? BigInt(m[1]) * 10n ** BigInt(dec) + BigInt((m[2] || '').padEnd(dec, '0') || 0) : null }
const fmt = (raw, dec) => (Number(raw) / 10 ** dec).toLocaleString('en-US', { maximumFractionDigits: Math.min(dec, 6) })
async function rpcCall(method, params) {
  const r = await fetch(NET.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
  const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result
}
/** A token's decimals, token program and (when Jupiter knows it) symbol. */
const tokenInfo = {}
async function tokenOf(mint) {
  if (mint === NET.usdc) return { symbol: 'USDC', decimals: 6, program: OR.TOKEN_PROGRAM }
  if (tokenInfo[mint]) return tokenInfo[mint]
  const a = await getAccount(mint)
  if (!a?.value || (a.value.owner !== OR.TOKEN_PROGRAM && a.value.owner !== OR.TOKEN_2022_PROGRAM)) throw new Error('That is not a token on ' + NET.label + '.')
  const d = Uint8Array.from(atob(a.value.data[0]), c => c.charCodeAt(0))
  const t = { symbol: short(mint), decimals: d[44], program: a.value.owner }
  try { const j = await (await fetch('https://api.jup.ag/tokens/v2/search?query=' + mint)).json(); const f = (Array.isArray(j) ? j : []).find(x => x.id === mint); if (f?.symbol) t.symbol = f.symbol } catch {}
  return tokenInfo[mint] = t
}
const getAccount = a => rpcCall('getAccountInfo', [a, { encoding: 'base64' }])
const accountExists = async a => !!(await getAccount(a))?.value
// The most an order can send so that amount + fee fits in `cap`.
const burning = () => !!NET.burnMint
const maxSend = cap => { let lo = 0n, hi = cap; while (lo < hi) { const m = (lo + hi + 1n) / 2n; if (m + feeFor(m) <= cap) lo = m; else hi = m - 1n } return lo }   // the most that fits in `cap` with its fee
const enc = s => btoa(String.fromCharCode(...s))
const sol = l => (Number(l) / 1e9).toLocaleString('en-US', { maximumFractionDigits: 6 })
const toLamports = s => { const m = String(s).trim().replace(',', '.').match(/^(\d+)(?:\.(\d{0,9}))?$/); return m ? BigInt(m[1]) * LAMPORTS + BigInt((m[2] || '').padEnd(9, '0')) : null }
const short = a => a.slice(0, 4) + '…' + a.slice(-4)
const validSol = a => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a || '')
const svg = d => `<svg class="i" viewBox="0 0 24 24"><path d="${d}"/></svg>`
const ICON = { down: svg('M12 4v14M6 12l6 6 6-6'), up: svg('M12 20V6M6 12l6-6 6 6'), swap: svg('M7 7h13l-4-4M17 17H4l4 4') }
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
  let info = null, wantSwap = null
  // Token accounts are 165 bytes; a Token-2022 associated account carries ImmutableOwner and maybe a small extension.
  const ataRent = program => {
    try {
      const size = BigInt(program === OR.TOKEN_2022_PROGRAM ? 182 : 165), vaultSize = BigInt(info?.size || OR.VAULT_LEN)
      const rent = BigInt(info?.rent || 0)
      return rent > 0n ? (rent * (size + 128n) + vaultSize + 127n) / (vaultSize + 128n) : ATA_RENT_FALLBACK
    } catch { return ATA_RENT_FALLBACK }
  }

  // One step on screen at a time: each entry shows its own fields under its own title, Next moves on, Back goes back.
  function stepper(list, start = 0) {
    let i = start
    const h1 = $('h1'), btns = app.querySelector('.btns'), bk = $('#bk'), back = bk.onclick
    const finals = [...btns.querySelectorAll('button:not(#bk)')]
    const next = Object.assign(document.createElement('button'), { className: 'go', textContent: 'Next' })
    btns.prepend(next)
    const dots = Object.assign(document.createElement('div'), { className: 'stepn' })
    h1.before(dots)
    const paint = () => {
      const last = i === list.length - 1
      list.forEach((s, n) => s.els.forEach(q => app.querySelectorAll(q).forEach(e => e.classList.toggle('later', n !== i))))
      h1.textContent = list[i].title
      dots.innerHTML = list.map((_, n) => `<i class="${n <= i ? 'on' : ''}"></i>`).join('')
      next.classList.toggle('later', last); next.disabled = !list[i].ok?.()
      finals.forEach(b => b.classList.toggle('later', !last))
    }
    next.onclick = () => { if (list[i].ok?.() === false) return; i++; paint(); list[i].enter?.() }
    bk.onclick = () => { if (i > 0) { i--; paint() } else back() }
    paint(); list[i].enter?.()
    return { paint }
  }
  const review = rows => rows.map(([k, val]) => `<div><span>${k}</span><b>${esc(val)}</b></div>`).join('')

  async function home() {
    if (isPreview()) return preview()
    const st = load()
    if (st.pending) { wantSwap = null; return st.pending.signature ? sendScreen(st.pending) : home2() }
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
    if (w && !open) { w.classList.remove('ok'); w.innerHTML = '<b>When it opens</b>You send at least 0.069 SOL to your vault address and press Activate, then 690 $BBLX to the same address (enough for 10 orders: each order burns 69 $BBLX). Part of the SOL is a rent deposit, given back when you close the vault. Do not send anything yet.' }
  }

  async function home2() {
    if (isPreview()) return preview()
    screen(`<i data-home="loading"></i><h1>Vault</h1><p class="sub">Your open relay vault on ${NET.label}. Only your ML-DSA key can move it.</p><div class="note" id="vs">Reading your vault…</div>`, on => { if (on && !info) refresh() })
    if (navigator.onLine) refresh()
    else $('#vs').innerHTML = '<b>You are offline.</b> Turn your internet on to see your balance.'
  }

  let refreshing = 0
  async function refresh() {
    const mine = ++refreshing   // two reads can start together (the page and its online/offline watcher): only the latest draws
    let got
    try { got = await relayer('/vault/' + encodeURIComponent(pk)); if (mine !== refreshing) return; info = got } catch (e) { if (mine !== refreshing) return; $('#vs') && ($('#vs').innerHTML = `Could not reach the relayer${/fetch/i.test(e.message) ? "" : ": " + esc(e.message)}. Check your internet and try again in a moment. <button class="ghost" id="vretry">Try again</button>`); $('#vretry') && ($('#vretry').onclick = () => { info = null; home2() }); return }
    // A deep link (the Swap tab, the game's swap terminal, the assistant) wants the swap form of an open vault.
    if (info.state === 'open' && wantSwap) { const w = wantSwap; wantSwap = null; return swapForm(w) }
    wantSwap = null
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
    const need = sol(up3(min))
    screen(`<i data-home="make"></i><div class="stepn"><i class="on"></i><i class="${enough ? 'on' : ''}"></i></div>
      <h1>${enough ? 'Activate your vault' : info.state === 'closed' ? 'Open your vault again' : 'Fund your vault'}</h1>
      <p class="sub">${enough ? `It holds ${sol(bal)} SOL. Activating locks your ML-DSA key into it, forever.` : `Send at least <b>${need} SOL</b> to your vault address.${NET.fund}`}</p>
      <div class="qrbox"${enough ? ' hidden' : ''}><canvas id="vqr" aria-label="QR code of your vault address"></canvas></div>
      <div class="addr" id="va">${info.vault}</div>
      <div class="err" id="err"></div>
      <div class="btns">${enough ? '<button class="go" id="act">Activate my vault</button>' : '<button class="go" id="cp">Copy address</button><button class="ghost" id="rf">I sent it</button>'}</div>
      <div class="note">${enough ? 'Our relayer pays the transaction fee.' : `About ${(Number(rent) / 1e9).toFixed(3)} SOL is a rent deposit, returned when you close the vault.`} Not audited yet: keep at most 1 SOL.</div>`)
    qr($('#vqr'), info.vault)
    $('#cp') && ($('#cp').onclick = () => navigator.clipboard?.writeText(info.vault).then(() => { $('#cp').textContent = 'Copied' }))
    $('#rf') && ($('#rf').onclick = () => { info = null; home2() })
    $('#act') && ($('#act').onclick = async () => {
      $('#act').disabled = true; $('#act').textContent = 'Activating…'; $('#err').textContent = ''
      try { const r = await relayer('/vault', { publicKey: pk }); const st = load(); st.history.unshift({ kind: 'activate', tx: r.signature, at: Date.now() }); save(st); info = null; home2() }
      catch (e) { $('#err').textContent = e.message; $('#act').disabled = false; $('#act').textContent = 'Activate my vault' }
    })
  }

  // Orders posted to the yard that have not run yet: their numbers are taken, so the next order comes after them.
  const waiting = () => load().history.filter(h => (h.via === 'yard' || h.via === 'board') && h.number != null && BigInt(h.number) >= BigInt(info.next))
  const nextToSign = () => waiting().reduce((n, h) => (BigInt(h.number) + 1n > n ? BigInt(h.number) + 1n : n), BigInt(info.next))

  // ---- Open vault: balance, send, swap, close, history ----
  const histText = h => h.kind === 'activate' ? 'Vault activated' : h.kind === 'close' ? `Closed to ${short(h.to)}`
    : h.kind === 'usdc' ? `Sent ${usdc(h.amount)} USDC to ${short(h.to)}`
    : h.kind === 'swap' ? `Swapped ${h.what}${h.to === info?.vault ? ' into the vault' : ` to ${short(h.to)}`}` : `Sent ${sol(h.amount)} SOL to ${short(h.to)}`
  const freeSol = () => { const rent = BigInt(info.rent), bal = BigInt(info.balance); return bal > rent ? bal - rent : 0n }
  const histItem = h => `<li><span>${histText(h)}</span><span>${h.via === 'yard' || h.via === 'board' ? `${h.number != null && BigInt(h.number) >= BigInt(info.next) ? 'waiting · ' : ''}<a href="${edgeExplorer('tx', h.tx)}" target="_blank" rel="noopener">yard ↗</a>` : h.tx ? `<a href="${NET.tx(h.tx)}" target="_blank" rel="noopener">tx ↗</a>` : ''}</span></li>`
  function openScreen() {
    const bal = BigInt(info.balance), st = load()
    const held = BigInt(info.tokens || 0), orders = held / BURN, noAccount = (burning() && info.tokens == null) || (swaps() && info.usdc == null), needs = burning() && held < BURN
    const stats = [['SOL', sol(freeSol())]]
    if (swaps()) stats.push(['USDC', usdc(info.usdc || 0)])
    if (burning()) stats.push([NET.token, bblx(held)])
    // one notice at a time, the most urgent first
    const notice = st.pending?.signature ? '<div class="warn"><b>A signed order is waiting</b><button class="ghost small" id="resume">Send it now</button></div>'
      : noAccount ? '<div class="warn"><b>Token accounts missing</b><button class="ghost small" id="mkta">Make them (free)</button></div>'
      : needs ? `<div class="warn"><b>Add ${NET.token} to start</b>Each order burns 69. Deposit 690 for 10 orders.</div>`
      : waiting().length ? `<div class="warn"><b>${waiting().length} order${waiting().length === 1 ? '' : 's'} waiting</b><a href="${NET.page}" target="_blank" rel="noopener">Open relay page ↗</a></div>`
      : bal > LAMPORTS ? '<div class="warn"><b>More than 1 SOL</b>Not audited yet: keep at most 1 SOL here.</div>'
      : burning() && held <= LOW_TOKENS ? `<div class="warn"><b>Only ${orders} order${orders === 1n ? '' : 's'} left</b>Deposit more ${NET.token}.</div>` : ''
    screen(`<i data-home="open"></i><h1>Your vault</h1><p class="sub">${NET.label} · only your ML-DSA key can move it</p>
      <div class="hero"><span>Vault balance</span><b>${sol(freeSol())} SOL</b><button id="copya">${short(info.vault)} · Copy</button></div>
      <div class="acts"><button id="dep"><i>${ICON.down}</i>Deposit</button><button id="send" ${needs ? 'disabled' : ''}><i>${ICON.up}</i>Send</button>${swaps() ? `<button id="swap" ${needs ? 'disabled' : ''}><i>${ICON.swap}</i>Swap</button>` : ''}</div>
      ${notice}
      <ul class="assets">${stats.map(([l, x]) => `<li>${badge(l)}<span><b>${l}</b><small>${l === 'SOL' ? 'Solana' : l === 'USDC' ? 'USD Coin' : `Brainblox · ${short(NET.burnMint)}`}</small></span><em>${x}</em></li>`).join('')}</ul>
      <div class="links"><button id="hist">Activity</button><button id="det">Details</button><button id="rf">Refresh</button></div>
      <div class="dash"><section><h2>Activity</h2><p class="note">Saved on this device</p><ul class="vhist">${st.history.map(histItem).join('') || '<li><span>Nothing yet.</span></li>'}</ul></section>
      <section><h2>Details</h2><p class="note">Next order #${info.next}</p><div class="review">${review(detailRows())}</div>
      <div class="btns"><a class="ghost" href="${NET.addr(info.vault)}" target="_blank" rel="noopener">Explorer ↗</a><button class="ghost" id="close">Close vault</button></div></section></div>`)
    $('#close') && ($('#close').onclick = () => form('close', BigInt(info.balance)))
    $('#mkta') && ($('#mkta').onclick = async () => { $('#mkta').disabled = true; try { await relayer('/vault', { publicKey: pk }) } catch {} info = null; home2() })
    $('#resume') && ($('#resume').onclick = () => sendScreen(load().pending))
    $('#copya').onclick = () => navigator.clipboard?.writeText(info.vault).then(() => { $('#copya').textContent = 'Copied' })
    $('#dep').onclick = () => depositScreen()
    $('#send').onclick = () => swaps() ? pickAsset() : form('send', freeSol())
    $('#swap') && ($('#swap').onclick = () => app.id === 'app' ? (location.hash = 'swap') : swapForm())
    $('#hist').onclick = () => historyScreen()
    $('#det').onclick = () => detailsScreen()
    $('#rf').onclick = () => { info = null; home2() }
  }

  function depositScreen() {
    const names = [NET.sol, swaps() ? 'USDC' : null, burning() ? NET.token : null].filter(Boolean)
    screen(`<h1>Deposit</h1><p class="sub">Send ${names.join(', ').replace(/, ([^,]*)$/, ' or $1')} from a wallet to this address.</p>
      <div class="qrbox"><canvas id="vqr" aria-label="QR code of your vault address"></canvas></div>
      <div class="addr" id="vaddr">${info.vault}</div>
      <div class="btns"><button class="go" id="cpv">Copy address</button></div>
      <div class="note">Some exchanges cannot send to this kind of address.</div>`)
    qr($('#vqr'), info.vault)
    $('#cpv').onclick = () => navigator.clipboard?.writeText(info.vault).then(() => { $('#cpv').textContent = 'Copied' })
  }

  // one box of a fixed height: the list scrolls inside it, the screen never grows
  function historyScreen() {
    const all = load().history
    screen(`<h1>Activity</h1><p class="sub">Saved on this device${all.length ? ` · ${all.length} in total` : ''}</p>
      <ul class="vhist">${all.map(histItem).join('') || '<li><span>Nothing yet.</span></li>'}</ul>`)
  }

  const detailRows = () => [['Per order, at most', `1 SOL${swaps() ? ' or 100 USDC' : ''}`], ['Executor fee', NET.name === 'mainnet' ? '0.001 SOL + 0.1%' : '0.00001 SOL'], ...(burning() ? [['Burn per order', `69 ${NET.token}`]] : []), ['Rent deposit', `${sol(BigInt(info.rent))} SOL`], ['Audit', 'Not audited yet']]

  function detailsScreen() {
    screen(`<h1>Details</h1><p class="sub">Next order #${info.next}</p>
      <div class="review">${review(detailRows())}</div>
      <div class="btns"><a class="ghost" href="${NET.addr(info.vault)}" target="_blank" rel="noopener">Explorer ↗</a><button class="ghost" id="close">Close vault</button></div>`)
    $('#close').onclick = () => form('close', BigInt(info.balance))
  }

  // Send what: SOL or USDC.
  function pickAsset() {
    const rent = BigInt(info.rent), bal = BigInt(info.balance), free = bal > rent ? bal - rent : 0n
    screen(`<h1>Send from your vault</h1><p class="sub">What do you want to send?</p>
      <div class="btns"><button class="go" id="ps">SOL · ${sol(free)}</button><button class="go" id="pu" ${BigInt(info.usdc || 0) > 0n ? '' : 'disabled'}>USDC · ${usdc(info.usdc || 0)}</button></div>
      <div class="btns"><button class="ghost" id="bk">Back</button></div>`)
    $('#ps').onclick = () => form('send', free)
    $('#pu').onclick = () => usdcForm()
    $('#bk').onclick = () => openScreen()
  }

  // The fields every order shares; the version and the burn come from the network.
  const base = number => ({ version: NET.version, network: OR.NETWORK[NET.name], program: NET.program, vault: info.vault, number })
  const burnFields = burns => burns ? { burnMint: NET.burnMint, burn: BURN } : {}
  const signed = (order, number, extra) => ({ order: enc(order), signature: enc(OR.signOrder(order, key.keys.secretKey)), number: String(number), ...extra })

  // ---- Fill in and sign, offline ----
  function form(kind, max, prev) {
    let steps = null
    const closing = kind === 'close', d = { to: '', amount: '', ...prev }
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
    const u = BigInt(info.usdc || 0)
    screen(`${phases(0)}<h1>${closing ? 'Close your vault' : 'Send SOL from your vault'}</h1><p class="sub">${closing ? `Everything in the vault, the rent deposit included, goes to the address you pick, minus the executor fee (${sol(closeFee)} SOL).${swaps() && u > 0n ? ` Your ${usdc(u)} USDC goes there too.` : ''}${pre.length ? ` Your vault holds more than one order may take (1 SOL), so ${pre.length === 1 ? 'one send order goes' : pre.length + ' send orders go'} out first to the same address, signed together with the close and run in order.` : ''} ${!burning() ? '' : burns ? `69 ${NET.token} are burned and the rest of your ${NET.token} goes to the same address.` : `Your vault holds less than 69 ${NET.token}, so this close burns none.`}` : 'Check it, then sign with the internet off.'}</p>
      <label for="vto">To (Solana address)</label><input id="vto" autocomplete="off" spellcheck="false" placeholder="Solana address">
      ${closing ? '' : `<label for="vam">Amount (SOL)</label><input id="vam" inputmode="decimal" placeholder="0.0" autocomplete="off"><div class="est" id="vest">Up to ${sol(most)} SOL in one order. Executor fee: ${feeText()}.${burning() ? ` Burns 69 ${NET.token}.` : ''}</div>`}
      <div class="review" id="rev"></div>
      <div class="err" id="err"></div>
      <div class="btns"><button class="go" id="sg" disabled>Next: sign offline</button><button class="ghost" id="bk">Back</button></div>
      <div class="note" id="exp">The order expires in one hour. Nobody can change the address, the amount or the fee.</div>`, () => check())
    function check() {
      if (!$('#sg')) return
      const a = closing ? 0n : toLamports(d.amount)
      const fee = feeFor(a || 0n)
      const bt = burning() ? ` Burns 69 ${NET.token}.` : ''
      if (!closing && $('#vest')) $('#vest').textContent = a > 0n ? `Executor fee: ${sol(fee)} SOL.${bt} Up to ${sol(most)} SOL in one order.` : `Up to ${sol(most)} SOL in one order. Executor fee: ${feeText()}.${bt}`
      const why = d.to && !validSol(d.to) ? 'That is not a Solana address.' : d.to && d.to === info.vault ? 'That is your vault itself.' : !closing && d.amount && a === null ? 'Check the amount.'
        : !closing && burning() && !burns ? `Your vault needs at least 69 ${NET.token} for this order's burn.`
        : !closing && a !== null && a + fee > OR.MAX_PER_ORDER ? 'One order takes at most 1 SOL, fee included.'
        : !closing && a !== null && a + fee > max ? 'More than the vault can send.'
        : closing && pre.length && burning() && held < needTokens ? `Closing a vault this full takes ${pre.length + 1} orders, so it needs ${bblx(needTokens)} ${NET.token}. Top up first.` : ''
      $('#err').textContent = why
      $('#sg').disabled = !!why || !validSol(d.to) || (!closing && !(a > 0n))
      $('#rev').innerHTML = review([['To', d.to], ...(closing ? [['You get', 'Everything in the vault']] : [['Amount', `${d.amount || 0} SOL`]]), ['Fee', `${sol(closing ? closeFee : fee)} SOL`], ...(burning() ? [['Burns', `${closing ? bblx(needTokens) : '69'} ${NET.token}`]] : [])])
      steps?.paint()
    }
    $('#vto').value = d.to
    if (!closing) $('#vam').value = d.amount
    $('#vto').oninput = e => { d.to = e.target.value.trim(); check() }
    if (!closing) $('#vam').oninput = e => { d.amount = e.target.value; check() }
    $('#bk').onclick = () => openScreen()
    $('#sg').onclick = () => signOffline()
    function signOffline() {
      gateScreen(`${phases(1)}<h1>${closing ? 'Sign: close vault' : 'Sign: send SOL'}</h1><div class="review">${$('#rev').innerHTML}</div>
        <div class="err" id="err"></div><div class="btns"><button class="go" id="sg2" disabled>Sign with ML-DSA</button><button class="ghost" id="bk">Back</button></div>`,
        ...GATE_SIGN, on => { if ($('#sg2')) $('#sg2').disabled = on })
      $('#bk').onclick = () => form(kind, max, d)
      $('#sg2').onclick = sign2
    }
    async function sign2() {
      $('#sg2').disabled = true
      if (!await confirmPin(key, closing ? 'close your vault' : 'send from your vault')) { $('#sg2').disabled = false; return }
      const amount = closing ? 0n : toLamports(d.amount)
      let number = nextToSign()
      const expires = BigInt(Math.floor(Date.now() / 1000) + 3600)
      const sign = (k, a, fee) => {
        const n = number++
        const order = OR.encodeOrder({ ...base(n), expires, kind: k, destination: d.to, amount: a, fee, ...burnFields(burns) })
        return signed(order, n, { amount: a.toString(), kind: k === OR.KIND.closeVault ? 'close' : 'send' })
      }
      const before = closing ? pre.map(a => sign(OR.KIND.sendSol, a, feeFor(a))) : []
      const last = sign(closing ? OR.KIND.closeVault : OR.KIND.sendSol, amount, closing ? closeFee : feeFor(amount))
      const pending = { kind, to: d.to, amount: amount.toString(), number: last.number, fee: (closing ? closeFee : feeFor(amount)).toString(), burn: burns, order: last.order, signature: last.signature, before, at: Date.now() }
      const st = load(); st.pending = pending; save(st)
      sendScreen(pending)
    }
    const toOk = () => validSol(d.to) && d.to !== info.vault
    steps = stepper([
      { title: closing ? 'Close to which address?' : 'Send to who?', els: ['label[for=vto]', '#vto'], ok: toOk },
      ...(closing ? [] : [{ title: 'How much?', els: ['label[for=vam]', '#vam', '#vest'], ok: () => { const a = toLamports(d.amount); return a > 0n && a + feeFor(a) <= max && a + feeFor(a) <= OR.MAX_PER_ORDER && (!burning() || burns) } }]),
      { title: closing ? 'Check and close' : 'Check the order', els: ['#rev', '#exp', '.sub'] },
    ], prev ? (closing ? 1 : 2) : 0)
    check()
  }

  // ---- Send USDC: checked online (does the destination have a USDC account yet?), then signed offline ----
  function usdcForm(prev) {
    let steps = null
    const u = BigInt(info.usdc || 0), held = BigInt(info.tokens || 0), burns = burning() && held >= BURN
    const d = { to: '', amount: '', ...prev, newAccount: null }
    // function declarations: the gate below calls check() right away
    function amountOf() { return toUnits(d.amount, 6) }
    function fees(a) { return { tokenFee: tokenFeeFor(a), sol: 1_000_000n + (d.newAccount ? ataRent(OR.TOKEN_PROGRAM) : 0n) } }
    gateScreen(`${phases(0)}<h1>Send USDC from your vault</h1><p class="sub">Your vault holds ${usdc(u)} USDC. Check it, then sign with the internet off.</p>
      <label for="vto">To (Solana address)</label><input id="vto" autocomplete="off" spellcheck="false" placeholder="Solana address"><div class="est" id="vacc"></div>
      <label for="vam">Amount (USDC)</label><input id="vam" inputmode="decimal" placeholder="0.0" autocomplete="off"><div class="est" id="vest">Up to 100 USDC in one order, fee included.</div>
      <div class="review" id="rev"></div>
      <div class="err" id="err"></div>
      <div class="btns"><button class="go" id="sg" disabled>Next: sign offline</button><button class="ghost" id="bk">Back</button></div>
      <div class="note" id="exp">The executor fee is 0.001 SOL plus 0.1% in USDC${burning() ? `, and the order burns 69 ${NET.token}` : ''}. If the address has no USDC account yet, the executor makes one and the fee covers it (about 0.002 SOL).</div>`, 'online',
      'Turn your internet on', 'Needed to check the address. You only go offline to sign.', () => check())
    async function lookup() {
      d.newAccount = null; check()
      if (!validSol(d.to) || d.to === info.vault) return
      $('#vacc').textContent = 'Checking the address…'
      try { d.newAccount = !await accountExists(await OR.tokenAccountFor(d.to, NET.usdc, OR.TOKEN_PROGRAM)); $('#vacc').textContent = d.newAccount ? `No USDC account at this address yet: the executor makes it (about ${sol(ataRent(OR.TOKEN_PROGRAM))} SOL more).` : 'This address has a USDC account.' }
      catch { $('#vacc').textContent = 'Could not check the address. Try again.' }
      check()
    }
    function check() {
      if (!$('#sg')) return
      const a = amountOf(), f = fees(a || 0n)
      if ($('#vest')) $('#vest').textContent = a > 0n ? `Fee: ${usdc(f.tokenFee)} USDC and ${sol(f.sol)} SOL. Up to 100 USDC in one order.` : 'Up to 100 USDC in one order, fee included.'
      const why = d.to && !validSol(d.to) ? 'That is not a Solana address.' : d.to && d.to === info.vault ? 'That is your vault itself.' : d.amount && a === null ? 'Check the amount.'
        : burning() && !burns ? `Your vault needs at least 69 ${NET.token} for this order's burn.`
        : a !== null && a + f.tokenFee > MAX_USDC ? 'One order sends at most 100 USDC, fee included.'
        : a !== null && a + f.tokenFee > u ? 'More USDC than the vault holds.' : ''
      $('#err').textContent = why
      $('#sg').disabled = !!why || d.newAccount === null || !(a > 0n)
      $('#rev').innerHTML = review([['To', d.to], ['Amount', `${d.amount || 0} USDC`], ['Fee', `${usdc(f.tokenFee)} USDC + ${sol(f.sol)} SOL`], ...(burning() ? [['Burns', `69 ${NET.token}`]] : [])])
      steps?.paint()
    }
    $('#vto').oninput = e => { d.to = e.target.value.trim(); lookup() }
    $('#vam').oninput = e => { d.amount = e.target.value; check() }
    $('#bk').onclick = () => openScreen()
    $('#sg').onclick = () => signOffline()
    // the same order, now signed offline
    function signOffline() {
      const a = amountOf(), f = fees(a)
      gateScreen(`${phases(1)}<h1>Sign: send ${usdc(a)} USDC</h1><p class="sub">To ${short(d.to)}. Fee ${usdc(f.tokenFee)} USDC and ${sol(f.sol)} SOL${burning() ? `, burns 69 ${NET.token}` : ''}.</p>
        <div class="err" id="err"></div><div class="btns"><button class="go" id="sg2" disabled>Sign with ML-DSA</button><button class="ghost" id="bk">Back</button></div>
        <div class="note">The order expires in one hour. Whoever sends it cannot change the address, the amount or the fee.</div>`,
        ...GATE_SIGN, on => { if ($('#sg2')) $('#sg2').disabled = on })
      $('#bk').onclick = () => usdcForm(d)
      $('#sg2').onclick = async () => {
        $('#sg2').disabled = true
        if (!await confirmPin(key, 'send USDC from your vault')) { $('#sg2').disabled = false; return }
        const n = nextToSign()
        const order = OR.encodeOrder({ ...base(n), expires: BigInt(Math.floor(Date.now() / 1000) + 3600), kind: OR.KIND.sendUsdc, input: OR.INPUT.usdc, destination: d.to, amount: a, fee: f.sol, tokenFee: f.tokenFee, ...burnFields(burns) })
        const s = signed(order, n, { amount: a.toString(), kind: 'usdc' })
        const pending = { kind: 'usdc', to: d.to, amount: a.toString(), number: s.number, fee: f.sol.toString(), burn: burns, order: s.order, signature: s.signature, before: [], at: Date.now() }
        const st = load(); st.pending = pending; save(st)
        sendScreen(pending)
      }
    }
    $('#vto').value = d.to; $('#vam').value = d.amount
    steps = stepper([
      { title: 'Send USDC to who?', els: ['label[for=vto]', '#vto', '#vacc'], ok: () => validSol(d.to) && d.to !== info.vault && d.newAccount !== null },
      { title: 'How much USDC?', els: ['label[for=vam]', '#vam', '#vest'], ok: () => { const a = amountOf(); return a > 0n && a + tokenFeeFor(a) <= u && a + tokenFeeFor(a) <= MAX_USDC && (!burning() || burns) } },
      { title: 'Check the order', els: ['#rev', '#exp', '.sub'] },
    ], prev ? 2 : 0)
    if (prev) lookup()
    check()
  }

  const MAX_SLIPPAGE_BPS = 300n
  // ---- Swap: one card. Pick the two tokens, type the amount, the price comes by itself, one button to sign. ----
  // The vault pays with SOL or USDC (what the program allows). It can buy any token; anything but SOL and USDC goes
  // straight to a wallet address. Prices come from Jupiter while online; signing is offline, like every order.
  // Token logos: SOL, USDC and BBLX ship with the app (they show offline too), others come from Jupiter's token list, and
  // DexScreener when Jupiter has none. A logo that does not load leaves the letter underneath.
  const ICONS = { sol: '/tokens/sol.png', usdc: '/tokens/usdc.png', FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump: '/tokens/bblx.png' }
  const httpsUrl = x => typeof x === 'string' && /^https:\/\/[^\s"'<>]+$/.test(x) ? x : ''
  let learned = {}
  try { learned = JSON.parse(localStorage.getItem('brainblox-icons') || '{}') } catch {}
  function learnIcon(mint, url) {
    if (!httpsUrl(url) || ICONS[mint]) return
    learned[mint] = url
    try { localStorage.setItem('brainblox-icons', JSON.stringify(Object.fromEntries(Object.entries(learned).slice(-60)))) } catch {}
  }
  const badge = (sym, mint = sym === 'SOL' ? 'sol' : sym === 'USDC' ? 'usdc' : sym === NET.token ? NET.burnMint : '') => {
    const url = ICONS[mint] || httpsUrl(learned[mint])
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
  function swapForm(prev = {}) {
    const rent = BigInt(info.rent), bal = BigInt(info.balance), free = bal > rent ? bal - rent : 0n
    const u = BigInt(info.usdc || 0), held = BigInt(info.tokens || 0), burns = burning() && held >= BURN
    const d = { from: 'sol', to: 'usdc', mint: '', amount: '', where: 'vault', dest: '', ...prev, quote: null, auto: false }
    if (d.to === d.from) d.to = d.from === 'sol' ? 'usdc' : 'sol'
    let name = d.mint ? (d.mint === NET.burnMint ? NET.token : short(d.mint)) : '', timer = 0, asked = 0
    const symOf = side => side === 'from' ? d.from.toUpperCase() : d.to === 'other' ? name || 'Token' : d.to.toUpperCase()
    const owned = sym => sym === 'SOL' ? sol(free) : sym === 'USDC' ? usdc(u) : sym === NET.token ? bblx(held) : ''
    const mostIn = () => {
      if (d.from === 'sol') return maxSend(free < LAMPORTS ? free : LAMPORTS)
      let lo = 0n, hi = u < MAX_USDC ? u : MAX_USDC
      while (lo < hi) { const m = (lo + hi + 1n) / 2n; if (m + tokenFeeFor(m) <= (u < MAX_USDC ? u : MAX_USDC)) lo = m; else hi = m - 1n }
      return lo
    }
    gateScreen(`<i data-page="swap"></i>${phases(0)}<h1>Swap</h1>
      <div class="swapbox">
        <div class="sbox"><div class="shead"><span>You pay</span><span id="have"></span></div>
          <div class="srow"><input id="sa" inputmode="decimal" placeholder="0" autocomplete="off" aria-label="Amount to pay" value="${esc(d.amount)}"><button class="tsel" id="tf"></button></div>
          <button class="maxb" id="max">Use max</button></div>
        <button class="flip" id="flip" aria-label="Swap the two tokens">⇅</button>
        <div class="sbox"><div class="shead"><span>You receive</span><span>estimate</span></div>
          <div class="srow"><output id="got">0</output><button class="tsel" id="tt"></button></div></div>
      </div>
      <div class="sdest" id="destbox"><div class="seg" id="seg"><button data-w="vault">Keep in my vault</button><button data-w="address">Send to a wallet</button></div>
        <input id="sd" autocomplete="off" spellcheck="false" placeholder="Paste the Solana address that gets it" aria-label="Address that receives the tokens" value="${esc(d.dest)}"></div>
      <div class="review" id="sq" hidden></div>
      <div class="err" id="err"></div>
      <div class="btns"><button class="go" id="sg" disabled>Enter an amount</button></div>
      <div class="note">Price by Jupiter. One swap: up to 1 SOL or 100 USDC.</div>`, 'online',
      'Turn your internet on', 'Needed to get a price from Jupiter. You only go offline to sign.')
    const button = (text, ready) => { const b = $('#sg'); if (b) { b.textContent = text; b.disabled = !ready } }
    function paint() {
      $('#tf').innerHTML = `${badge(symOf('from'))}${esc(symOf('from'))} ▾`
      $('#tt').innerHTML = `${badge(symOf('to'), d.to === 'other' ? d.mint : undefined)}${esc(symOf('to'))} ▾`
      $('#have').textContent = `In vault: ${owned(symOf('from'))}`
      $('#flip').disabled = d.to === 'other'
      if (d.to === 'other') d.where = 'address'
      $('#seg').hidden = d.to === 'other'
      $('#seg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.w === d.where))
      $('#sd').hidden = d.where !== 'address'
      changed()
    }
    // what is still missing, or wrong; '' when a price can be asked
    function problem() {
      const amount = toUnits(d.amount, d.from === 'sol' ? 9 : 6)
      if (!d.amount) return 'Enter an amount'
      if (!(amount > 0n)) return 'Check the amount'
      if (d.where === 'address' && !d.dest) return 'Paste the receiving address'
      if (d.where === 'address' && !validSol(d.dest)) return 'That is not a Solana address'
      if (d.where === 'address' && d.dest === info.vault) return 'That is your vault: pick “Keep in my vault”'
      if (burning() && !burns) return `Deposit at least 69 ${NET.token} first`
      if (d.from === 'sol' && amount + feeFor(amount) > OR.MAX_PER_ORDER) return 'At most 1 SOL per swap, fee included'
      if (d.from === 'sol' && amount + feeFor(amount) > free) return 'Not enough SOL in your vault'
      if (d.from === 'usdc' && amount + tokenFeeFor(amount) > MAX_USDC) return 'At most 100 USDC per swap, fee included'
      if (d.from === 'usdc' && amount + tokenFeeFor(amount) > u) return 'Not enough USDC in your vault'
      return ''
    }
    function changed() {
      d.quote = null; asked++; clearTimeout(timer)
      $('#got').textContent = '0'; $('#sq').hidden = true; $('#err').textContent = ''
      const why = problem()
      if (why) return button(why, false)
      button('Getting the price…', false)
      timer = setTimeout(quote, 600)
    }
    async function quote() {
      if (!$('#sg') || !navigator.onLine) return
      const mine = ++asked, amount = toUnits(d.amount, d.from === 'sol' ? 9 : 6), toVault = d.where === 'vault', dest = toVault ? info.vault : d.dest
      try {
        const outMint = d.to === 'usdc' ? NET.usdc : d.to === 'sol' ? null : d.mint
        const out = outMint ? await tokenOf(outMint) : { symbol: 'SOL', decimals: 9, program: OR.TOKEN_PROGRAM }
        // where Jupiter delivers: the vault's USDC or wrapped SOL account, or the destination's own token account
        const outAccount = !outMint ? await OR.tokenAccountFor(info.vault, OR.WSOL, OR.TOKEN_PROGRAM)
          : toVault ? await OR.tokenAccountFor(info.vault, NET.usdc, OR.TOKEN_PROGRAM) : await OR.tokenAccountFor(dest, outMint, out.program)
        const newAccount = outMint && !toVault ? !await accountExists(outAccount) : false
        let outAmount, bps
        if (NET.name === 'mainnet' && !NET.testRate) {
          const q = new URLSearchParams({ inputMint: d.from === 'sol' ? OR.WSOL : NET.usdc, outputMint: outMint || OR.WSOL, amount: String(amount), taker: info.vault, slippageBps: 'rtse', maxAccounts: '24', wrapAndUnwrapSol: 'false', transactionVersion: '1', destinationTokenAccount: outAccount })
          const j = await relayer('/quote?' + q)   // Jupiter, asked by the relayer (it holds the API key)
          outAmount = BigInt(j.outAmount)
          bps = BigInt(Math.round(Number(j.slippageBps) || 50))
        } else {
          outAmount = OR.devnetQuote({ input: d.from === 'usdc' ? OR.INPUT.usdc : OR.INPUT.sol, amount })
          bps = 50n
        }
        if (bps < 30n) bps = 30n
        if (bps > MAX_SLIPPAGE_BPS) bps = MAX_SLIPPAGE_BPS
        const minOut = outAmount * (10_000n - bps) / 10_000n
        // fees: SOL out pays 0.1% of the SOL; USDC out pays 0.1% in USDC, or (to SOL) 0.1% of the SOL it gets
        const tokenFee = d.from === 'usdc' && outMint ? tokenFeeFor(amount) : 0n
        const solFee = (d.from === 'sol' ? feeFor(amount) : !outMint ? feeFor(minOut) : 1_000_000n) + (newAccount ? ataRent(out.program) : 0n)
        if (mine !== asked || !$('#sg')) return
        if (!(minOut > 0n)) throw new Error('That amount is too small to swap.')
        d.quote = { amount, outMint, out, outAmount, minOut, bps, tokenFee, solFee, dest, newAccount, at: Date.now() }
        $('#got').textContent = fmt(outAmount, out.decimals)
        $('#sq').innerHTML = review([['At least', `${fmt(minOut, out.decimals)} ${out.symbol}`], ['Slippage', `${(Number(bps) / 100).toFixed(2)}%`], ['Fee', `${sol(solFee)} SOL${tokenFee ? ` + ${usdc(tokenFee)} USDC` : ''}`], ...(burning() ? [['Burns', `69 ${NET.token}`]] : []), ...(newAccount ? [['New account', 'Included in the fee']] : [])])
        $('#sq').hidden = false
        button('Swap', true)
        if ($('#sg').closest('.flow')) $('#sg').scrollIntoView({ block: 'nearest' })
      } catch (e) {
        if (mine !== asked || !$('#sg')) return
        // USDC -> another token often has no route that fits one order (e.g. $BBLX trades only against SOL): say how to get there
        const noRoute = /no route/i.test(e.message) && d.from === 'usdc' && d.to === 'other'
        $('#err').textContent = noRoute ? `Jupiter has no route from USDC to ${name}. Swap USDC → SOL first, then SOL → ${name}.` : e.message
        button('Try again', true)
      }
    }
    function choose(side, t) {
      if (side === 'from') { d.from = t.id; if (d.to === d.from) d.to = d.from === 'sol' ? 'usdc' : 'sol' }
      else if (t.id === 'sol' || t.id === 'usdc') { if (t.id === d.from) d.from = t.id === 'sol' ? 'usdc' : 'sol'; d.to = t.id }
      else { d.to = 'other'; d.mint = t.id; name = t.symbol }
      paint()
    }
    $('#tf').onclick = () => pickToken('from', t => choose('from', t))
    $('#tt').onclick = () => pickToken('to', t => choose('to', t))
    $('#flip').onclick = () => { [d.from, d.to] = [d.to, d.from]; paint() }
    $('#max').onclick = () => { const m = mostIn(), dec = d.from === 'sol' ? 9 : 6; d.amount = String(Number(m) / 10 ** dec); $('#sa').value = d.amount; changed() }
    $('#sa').oninput = e => { d.amount = e.target.value; changed() }
    $('#sd').oninput = e => { d.dest = e.target.value.trim(); changed() }
    $('#seg').onclick = e => { const w = e.target.closest('button')?.dataset.w; if (w) { d.where = w; paint() } }
    $('#sg').onclick = () => d.quote ? swapSign(d) : changed()
    paint()
    if (d.mint && d.to === 'other') tokenOf(d.mint).then(async t => { const x = learned[d.mint] || ICONS[d.mint] ? null : await dexToken(d.mint); name = x?.symbol || t.symbol; if ($('#tt')) paint() }).catch(() => {})
  }

  // The token list: what the vault knows, a search by symbol or name (Jupiter), or a pasted token address.
  function pickToken(side, done) {
    const known = [{ id: 'sol', symbol: 'SOL', name: 'Solana', have: sol(BigInt(info.balance) > BigInt(info.rent) ? BigInt(info.balance) - BigInt(info.rent) : 0n) },
      { id: 'usdc', symbol: 'USDC', name: 'USD Coin', have: usdc(info.usdc || 0) },
      ...(side === 'to' && NET.burnMint ? [{ id: NET.burnMint, symbol: NET.token, name: 'Brainblox', have: bblx(BigInt(info.tokens || 0)) }] : [])]
    document.querySelector('.picker')?.remove()
    const el = document.createElement('div'); el.className = 'picker'
    el.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="Select a token"><button class="sx" aria-label="Close">✕</button><h1>Select a token</h1>
      ${side === 'to' ? '<input id="tsq" autocomplete="off" spellcheck="false" placeholder="Search symbol or paste address">' : '<p class="sub">Your vault pays with SOL or USDC.</p>'}
      <div class="tlist"></div><p class="note" id="tnote"></p></div>`
    document.body.append(el)
    const list = el.querySelector('.tlist'), note = el.querySelector('#tnote'), input = el.querySelector('#tsq')
    const show = items => {
      list.replaceChildren(...items.map(t => {
        const b = document.createElement('button')
        b.innerHTML = `${badge(t.symbol, t.id)}<span><b>${esc(t.symbol)}</b><small>${esc(t.name || '')}${t.id.length > 4 ? ` · ${short(t.id)}` : ''}${t.unverified ? ' · not verified' : ''}</small></span><em>${t.have ?? ''}</em>`
        b.onclick = () => { el.remove(); done(t) }
        return b
      }))
    }
    let timer = 0, turn = 0
    input && (input.oninput = () => {
      const q = input.value.trim(), mine = ++turn; clearTimeout(timer); note.textContent = ''
      if (!q) return show(known)
      const local = known.filter(t => `${t.symbol} ${t.name} ${t.id}`.toLowerCase().includes(q.toLowerCase()))
      show(local); note.textContent = 'Searching…'
      timer = setTimeout(async () => {
        let found = []
        try {
          const j = await (await fetch('https://api.jup.ag/tokens/v2/search?query=' + encodeURIComponent(q))).json()
          found = (Array.isArray(j) ? j : []).slice(0, 8).filter(x => validSol(x.id) && !local.some(t => t.id === x.id) && x.id !== OR.WSOL && x.id !== NET.usdc)
            .map(x => (learnIcon(x.id, x.icon), { id: x.id, symbol: String(x.symbol || short(x.id)).slice(0, 12), name: String(x.name || '').slice(0, 28), unverified: !x.isVerified }))
        } catch {}
        // a pasted address still works when the search does not: the token is read from the chain
        if (!found.length && !local.length && validSol(q)) { try { const t = await tokenOf(q), x = await dexToken(q); found = [{ id: q, symbol: x?.symbol || t.symbol, name: x?.name || 'Token', unverified: true }] } catch {} }
        // Jupiter had no logo for some of them: ask DexScreener for the first few
        await Promise.all(found.filter(t => !learned[t.id] && !ICONS[t.id]).slice(0, 3).map(t => dexToken(t.id)))
        if (mine !== turn) return
        show([...local, ...found])
        note.textContent = local.length + found.length ? 'Check the address: symbols can be copied by anyone.' : 'Nothing found. Paste the token address.'
      }, 700)
    })
    el.querySelector('.sx').onclick = () => el.remove()
    el.onclick = e => { if (e.target === el) el.remove() }
    show(known)
    if (matchMedia('(pointer: fine)').matches) input?.focus()
  }

  function swapSign(d) {
    const q = d.quote, held = BigInt(info.tokens || 0), burns = burning() && held >= BURN
    const inText = d.from === 'sol' ? `${sol(q.amount)} SOL` : `${usdc(q.amount)} USDC`
    const what = `${inText} for at least ${fmt(q.minOut, q.out.decimals)} ${q.out.symbol}`
    gateScreen(`${phases(1)}<h1>Sign the swap</h1><p class="sub">${esc(what)}${q.dest === info.vault ? ', into your vault' : ` to ${short(q.dest)}`}.</p>
      <div class="warn"><b>Runs only at your price</b>The order says the least you get. If the price moves past it before an executor runs the order, it does not run and nothing leaves your vault. It expires in 10 minutes.</div>
      <div class="err" id="err"></div><div class="btns"><button class="go" id="sg2" disabled>Sign with ML-DSA</button><button class="ghost" id="bk">Back</button></div>`,
      ...GATE_SIGN, on => { if ($('#sg2')) $('#sg2').disabled = on })
    $('#bk').onclick = () => swapForm({ from: d.from, to: d.to, mint: d.mint, amount: d.amount, where: d.where, dest: d.dest })
    $('#sg2').onclick = async () => {
      $('#sg2').disabled = true
      if (!await confirmPin(key, 'swap from your vault')) { $('#sg2').disabled = false; return }
      const n = nextToSign()
      const order = OR.encodeOrder({ ...base(n), expires: BigInt(Math.floor(Date.now() / 1000) + 600), kind: OR.KIND.swap, input: d.from === 'usdc' ? OR.INPUT.usdc : OR.INPUT.sol, outMint: q.outMint, destination: q.dest, amount: q.amount, minOut: q.minOut, fee: q.solFee, tokenFee: q.tokenFee, ...burnFields(burns) })
      const s = signed(order, n, { amount: q.amount.toString(), kind: 'swap' })
      const pending = { kind: 'swap', what, to: q.dest, amount: q.amount.toString(), number: s.number, fee: q.solFee.toString(), burn: burns, order: s.order, signature: s.signature, before: [], at: Date.now() }
      const st = load(); st.pending = pending; save(st)
      sendScreen(pending)
    }
  }

  // ---- Send it, online: to the open relay yard ----
  function sendScreen(p) {
    const dec = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
    const what = p.kind === 'close' ? `Close the vault to ${short(p.to)}` : p.kind === 'usdc' ? `Send ${usdc(p.amount)} USDC to ${short(p.to)}`
      : p.kind === 'swap' ? `Swap ${p.what}${p.to === info?.vault ? ' into your vault' : ` to ${short(p.to)}`}` : `Send ${sol(p.amount)} SOL to ${short(p.to)}`
    const all = [...(p.before || []), { order: p.order, signature: p.signature, number: p.number, amount: p.amount, kind: p.kind === 'close' || p.kind === 'send' ? p.kind : p.kind }]
    gateScreen(`${phases(2)}<h1>Signed</h1><p class="sub">${what} · order${all.length > 1 ? `s #${all[0].number}–#${p.number}` : ` #${p.number}`}. Now send ${all.length > 1 ? 'them' : 'it'}.</p>
      <div class="warn"><b>It goes in the open relay yard</b>Posted on Solana Edgenet with your own ML-DSA key. Anyone can execute it on the open relay page and earn the ${sol(p.fee || 10000)} SOL fee${p.burn ? `; it burns 69 ${NET.token} from your vault` : ''}. If nobody executes it within 120 seconds, our official relayer does.</div>
      <div class="err" id="err"></div><div class="note" id="res"></div>
      <div class="btns"><button class="go" id="viaB">Post to the yard</button><button class="ghost" id="drop">Throw this order away</button></div>`, ...GATE_SEND)
    const done = (via, tx) => {
      const st = load(); st.pending = null
      for (const o of all) st.history.unshift({ kind: o.kind, to: p.to, amount: o.amount, number: o.number, via, tx: o.tx || tx, at: Date.now(), ...(o.kind === 'swap' && { what: p.what }) })
      save(st)
      info = null
      screen(`${phases(3)}<h1>${via === 'yard' ? 'Posted' : 'Sent'}</h1><p class="sub">${what}.</p>
        <div class="warn ok"><b>${via === 'yard' ? 'In the open relay yard' : 'Done'}</b>${via === 'yard' ? 'Anyone can execute it now on the open relay page. If nobody does within 120 seconds, our official relayer does. Your vault pays once it runs.' : 'The relayer brought it on chain.'} <a href="${via === 'yard' ? edgeExplorer('tx', tx) : NET.tx(tx)}" target="_blank" rel="noopener">See the transaction ↗</a></div>
        <div class="btns"><button class="go" id="bk">Back to my vault</button></div>`)
      $('#bk').onclick = () => home2()
    }
    // Edgenet (a test network) and its faucet sometimes refuse or time out for a moment, so every step is tried again a
    // few times by itself before the user sees anything. A repeat post is harmless: the yard and the relayer run each
    // order number once.
    const retry = async (what, fn) => {
      for (let i = 0; ; i++) {
        try { return await fn() } catch (e) {
          if (i >= 3) throw e
          $('#res').textContent = `${what} Edgenet is busy, trying again in ${2 ** (i + 1)} s…`
          await new Promise(r => setTimeout(r, 2000 * 2 ** i))
        }
      }
    }
    $('#viaB').onclick = async () => {
      $('#viaB').disabled = true; $('#err').textContent = ''
      try {
        if (await retry('Checking Edgenet gas.', () => edgeBalance(key)) < 100_000) {
          $('#res').textContent = 'Getting Edgenet gas from the faucet…'
          await retry('Getting Edgenet gas.', () => edgeAirdrop(key))
          for (let i = 0; i < 20 && await edgeBalance(key).catch(() => 0) < 100_000; i++) await new Promise(r => setTimeout(r, 1500))
        }
        let tx
        for (const [i, o] of all.entries()) {
          if (o.tx) { tx = o.tx; continue }   // posted already, before a retry
          const label = all.length > 1 ? `Posting order ${i + 1} of ${all.length} to the yard…` : 'Posting to the yard…'
          $('#res').textContent = label
          o.tx = tx = await retry(label, () => OR.postToYard(key, dec(o.order), dec(o.signature)))
        }
        done('yard', tx)
      } catch (e) {
        $('#err').innerHTML = `<b>Edgenet did not take it right now.</b> Your order is safe and still signed: press <b>Post to the yard</b> again in a moment.<br><small>${esc(e.message)}</small>`
        $('#res').textContent = ''; $('#viaB').disabled = false; $('#viaB').textContent = 'Try again'
      }
    }
    $('#drop').onclick = () => { const st = load(); st.pending = null; save(st); info = null; home2() }
  }

  // open({ swap: { from, to, mint, amount, where, dest } }) opens the swap form of the vault, filled in; on devnet and
  // before the vault is open it opens the normal Vault screen instead, which says what to do first.
  return {
    open: opts => { wantSwap = NET.swaps && opts?.swap ? opts.swap : null; info = null; return home() },
    reset: () => { info = null; refreshing++ },
    close: () => info?.state === 'open' ? openScreen() : home2(),   // leave a sheet: back to the vault, a signed order stays saved
  }
}
