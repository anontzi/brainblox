// The bunker's terminals. Swap: build an order and sign it with the player's ML-DSA-44 key, offline. Outbox: the signed
// orders; when online, each one is put on Solana Edgenet (a memo with its sha256) and sent to the swap relayer, which
// answers with a NEAR Intents 1Click deposit address. The game waits until 1Click sees the deposit, then lets the player
// turn the internet off again and go back to the game; the swap finishes on 1Click's side either way.
import { CHAINS, ASSETS, PRICES, FEE_BPS, asset, chainOf, validAddress, toUnits, fromUnits, orderText } from './assets.js'
import { signText, sendMemo, balance, airdrop, hex, explorer } from './edgenet.js'
import { sha256 } from './vendor/pq.js'
import qrcode from './vendor/qr.js'
import { rewardsScreen } from './rewards.js'
import { confirmPin } from './auth.js'

let RELAYER = 'https://swap.brainblox.world'
try { RELAYER = localStorage.getItem('brainblox-relayer') || RELAYER } catch {}
const enc = new TextEncoder()
const css = `
#bk{position:fixed;inset:0;z-index:120;background:rgba(30,22,80,.55);display:flex;align-items:center;justify-content:center;padding:14px;font-family:Inter,sans-serif;color:#1E1650}
#bk .card{width:min(640px,100%);max-height:94vh;overflow:auto;background:#fff;border:3px solid #1E1650;border-radius:18px;box-shadow:8px 8px 0 #1E1650;padding:16px 20px}
#bk .card.wide{width:min(880px,100%)}
#bk .two{display:grid;grid-template-columns:1fr 44px 1fr;align-items:stretch}
#bk .two .flip{margin:0;align-items:center}
#bk h2{font:400 34px/1 'Jersey 10',Pixel,monospace;margin:0 0 2px}
#bk .sub{font-size:13px;color:#4b3f75;margin:0 0 10px}
#bk .side{border:2px solid #1E1650;border-radius:14px;padding:10px 12px;background:#F4F1FF}
#bk .side b{font:400 22px 'Jersey 10',Pixel,monospace;letter-spacing:.5px}
#bk .row{display:grid;grid-template-columns:1.2fr 1fr;gap:8px}
#bk label{display:block;font-size:11.5px;font-weight:600;color:#4b3f75;margin:7px 0 3px}
#bk select,#bk input{width:100%;box-sizing:border-box;font:600 15px Inter,sans-serif;color:#1E1650;padding:8px 10px;border:2px solid #1E1650;border-radius:12px;background:#fff;outline:none}
#bk select{appearance:none;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%231E1650' stroke-width='2' fill='none'/%3E%3C/svg%3E") no-repeat right 12px center;padding-right:32px}
#bk input:focus,#bk select:focus{box-shadow:0 0 0 3px #FFE98A}
#bk input.bad{border-color:#E8336F;box-shadow:0 0 0 3px #ffd0de}
#bk .est{font-size:12.5px;color:#4b3f75;margin-top:5px;min-height:1.2em}
#bk .flip{display:flex;justify-content:center;margin:-6px 0}
#bk .flip button{width:42px;height:42px;border-radius:50%;border:2px solid #1E1650;background:#FFE98A;font:700 18px Inter;cursor:pointer;z-index:1}
#bk .btns{display:flex;gap:10px;margin-top:12px;flex-wrap:wrap;align-items:center}
#bk button.go,#bk button.ghost{font:600 15px Inter,sans-serif;padding:10px 18px;border-radius:999px;border:2px solid #1E1650;cursor:pointer}
#bk button.go{background:#3B2FC9;color:#fff;box-shadow:0 3px 0 #1E1650;flex:1}
#bk button.go:disabled{opacity:.45;cursor:default}
#bk button.ghost{background:#fff;color:#1E1650}
#bk .note{font-size:12px;color:#4b3f75;margin-top:10px;line-height:1.45}
#bk .warn.ok{background:#d7ffe5}#bk .warn b{display:block;margin-bottom:2px}
#bk .warn{font-size:13px;background:#FFF4C7;border:2px solid #1E1650;border-radius:12px;padding:10px 12px;margin-top:12px;line-height:1.45}
#bk .err{color:#c4135a;font-size:13px;margin-top:8px;min-height:1em}
#bk .ord{border:2px solid #1E1650;border-radius:14px;padding:10px 12px;margin-top:10px;display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center}
#bk .ord .pair{font-weight:700}#bk .ord small{color:#4b3f75;font-size:12px;grid-column:1/-1;word-break:break-all}
#bk .pill{font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;border:2px solid #1E1650;background:#ECE9FF}
#bk .pill.ok{background:#9dffbe}#bk .pill.bad{background:#ffd0de}#bk .pill.wait{background:#FFE98A}
#bk .dep{display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:center;margin-top:10px}
#bk .dep canvas{width:168px;height:168px;border:2px solid #1E1650;border-radius:12px;image-rendering:pixelated}
#bk .addr{font:600 14px 'JetBrains Mono',monospace;word-break:break-all;background:#F4F1FF;border:2px solid #1E1650;border-radius:10px;padding:8px 10px;margin:6px 0}
#bk .big{font:400 30px 'Jersey 10',Pixel,monospace}
#bk .card.mac{width:min(820px,100%);padding:0;background:#1d1f27;border-color:#1E1650;overflow:hidden;display:flex;flex-direction:column;height:min(560px,90vh)}
#bk .mac .bar{display:flex;align-items:center;gap:8px;padding:10px 14px;background:#2b2e38;border-bottom:1px solid #111}
#bk .mac .bar i{width:12px;height:12px;border-radius:50%;display:inline-block}
#bk .mac .bar i:nth-child(1){background:#ff5f57;cursor:pointer}#bk .mac .bar i:nth-child(2){background:#febc2e}#bk .mac .bar i:nth-child(3){background:#28c840}
#bk .mac .bar span{flex:1;text-align:center;color:#a9adbd;font:600 12.5px Inter,sans-serif;margin-right:52px}
#bk .mac .scr{flex:1;overflow:auto;padding:12px 16px;font:13px/1.5 'JetBrains Mono',monospace;color:#d8dbe6;white-space:pre-wrap;word-break:break-word}
#bk .mac .t-dim{color:#7d8296}#bk .mac .t-ok{color:#7ee2a0}#bk .mac .t-bad{color:#ff7b8f}#bk .mac .t-warn{color:#febc2e}
#bk .mac .t-step{color:#9db4ff}#bk .mac .t-ai{color:#f3e7b3}#bk .mac .t-you{color:#fff}
#bk .mac .in{display:flex;align-items:center;gap:8px;padding:10px 16px;border-top:1px solid #111;background:#1d1f27}
#bk .mac .in b{color:#7ee2a0;font:600 13px 'JetBrains Mono',monospace;white-space:nowrap}
#bk .mac .in.busy b{color:#febc2e}#bk .mac .in.busy input::placeholder{color:#febc2e}
#bk .mac .in input{flex:1;background:transparent;border:0;outline:0;box-shadow:none!important;color:#fff;font:13px 'JetBrains Mono',monospace;padding:2px 0}
@media (max-height:520px){#bk .card.wide>.sub{display:none}#bk .card{padding:10px 14px}#bk h2{font-size:26px}#bk .sub{margin-bottom:6px}#bk label{margin:4px 0 2px;font-size:10.5px}#bk select,#bk input{font-size:13px;padding:6px 8px}#bk .side{padding:7px 9px}#bk .btns{margin-top:8px}#bk button.go,#bk button.ghost{padding:8px 14px;font-size:13px}#bk .note{margin-top:6px;font-size:11px}}
@media (max-width:620px){#bk .two{grid-template-columns:1fr}#bk .two .flip{margin:-4px 0}}
@media (max-width:560px),(max-height:520px){#bk .dep{grid-template-columns:1fr}#bk .dep canvas{width:140px;height:140px;margin:auto}}`

const chainName = id => chainOf(id)?.name || id
const assetsOn = chain => ASSETS.filter(a => a.chain === chain)
const label = a => `${a.symbol} on ${chainName(a.chain)}`
const prices = () => { try { return { ...PRICES, ...JSON.parse(localStorage.getItem('brainblox-prices') || '{}') } } catch { return PRICES } }

export function startBunkerUI({ getKey, offline }) {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st)
  let root = null, locked = false
  const KEY = () => `brainblox-orders-${getKey()?.address}`
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY()) || '[]') } catch { return [] } }
  const store = list => { try { localStorage.setItem(KEY(), JSON.stringify(list)) } catch {} }
  const update = (hash, patch) => { const l = load(), o = l.find(x => x.hash === hash); if (o) Object.assign(o, patch); store(l); return o }

  function show(html, cls = '') {
    if (!root) { root = document.createElement('div'); root.id = 'bk'; document.body.append(root); root.addEventListener('mousedown', e => { if (e.target === root && !locked) close() }) }
    document.exitPointerLock?.(); root.innerHTML = `<div class="card ${cls}">${html}</div>`; return root
  }
  function close() { if (locked) return; root?.remove(); root = null }
  addEventListener('keydown', e => { if (root && e.key === 'Escape') close() })
  const $ = s => root.querySelector(s)

  // ---- Swap terminal ---------------------------------------------------------------------------
  function swap(prefill = {}) {
    if (!getKey()) return show(`<h2>Swap terminal</h2><p class="sub">Start the game first: your ML-DSA key signs every order.</p><div class="btns"><button class="ghost" id="x">Close</button></div>`).querySelector('#x').onclick = close
    const opt = (list, sel) => list.map(c => `<option value="${c.id ?? c.assetId}"${(c.id ?? c.assetId) === sel ? ' selected' : ''}>${c.name ?? c.symbol}</option>`).join('')
    const s = { fromChain: 'sol', from: ASSETS[0].assetId, toChain: 'base', to: assetsOn('base')[1].assetId, amount: '', recipient: '', refundTo: '', ...prefill }
    const draw = () => {
      show(`<h2>Swap terminal</h2><p class="sub">Build the order offline. It is signed with your ML-DSA-44 key and sent when you go online.</p>
        <div class="two">
        <div class="side"><b>FROM</b>
          <div class="row"><div><label>Chain</label><select id="bk-fc">${opt(CHAINS, s.fromChain)}</select></div>
          <div><label>Token</label><select id="bk-fa">${opt(assetsOn(s.fromChain), s.from)}</select></div></div>
          <label>Amount</label><input id="bk-am" inputmode="decimal" placeholder="0.0" value="${s.amount}" autocomplete="off">
          <div class="est" id="bk-usd"></div>
          <label id="bk-fl">Refund address</label><input id="bk-rf" value="${s.refundTo}" autocomplete="off" spellcheck="false"></div>
        <div class="flip"><button id="flip" title="Swap direction">⇄</button></div>
        <div class="side"><b>TO</b>
          <div class="row"><div><label>Chain</label><select id="bk-tc">${opt(CHAINS, s.toChain)}</select></div>
          <div><label>Token</label><select id="bk-ta">${opt(assetsOn(s.toChain), s.to)}</select></div></div>
          <label>You get (estimate)</label><div class="est" id="bk-get" style="font:600 15px Inter;color:#1E1650;padding:8px 0 4px"></div>
          <div class="est"></div>
          <label id="bk-rl">Recipient</label><input id="bk-rc" value="${s.recipient}" autocomplete="off" spellcheck="false"></div>
        </div>
        <div class="note">If the swap cannot be done, coins go back to the refund address. No Brainblox fee, only the 1Click fee. Price is fixed when sent.</div>
        <div class="err" id="err"></div>
        <div class="btns"><button class="ghost" id="x">Close</button><button class="go" id="sign">Sign with ML-DSA</button></div>`, 'wide')
      const f = () => asset(s.from), t = () => asset(s.to)
      const check = () => {
        const a = f(), b = t(), p = prices(), units = toUnits(s.amount, a.decimals)
        $('#bk-usd').textContent = units ? `≈ $${(Number(s.amount) * (p[a.symbol] || 0)).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : `Up to ${a.decimals} decimals`
        $('#bk-get').textContent = units && p[b.symbol] ? `≈ ${(Number(s.amount) * p[a.symbol] / p[b.symbol] * (1 - FEE_BPS / 1e4)).toLocaleString('en-US', { maximumFractionDigits: 6 })} ${b.symbol}` : `— ${b.symbol}`
        $('#bk-rl').textContent = `Recipient (${chainName(b.chain)} address)`; $('#bk-rc').placeholder = chainOf(b.chain).addr === 'evm' ? '0x…' : 'Solana address'
        $('#bk-fl').textContent = `Refund address (${chainName(a.chain)})`; $('#bk-rf').placeholder = chainOf(a.chain).addr === 'evm' ? '0x…' : 'Solana address'
        const okR = validAddress(b.chain, s.recipient), okF = validAddress(a.chain, s.refundTo)
        $('#bk-rc').classList.toggle('bad', !!s.recipient && !okR); $('#bk-rf').classList.toggle('bad', !!s.refundTo && !okF)
        const why = a.assetId === b.assetId ? 'From and to are the same.' : !units && s.amount ? 'Check the amount.' : s.recipient && !okR ? `That is not a ${chainName(b.chain)} address.` : s.refundTo && !okF ? `That is not a ${chainName(a.chain)} address.` : ''
        $('#err').textContent = why
        $('#sign').disabled = !!why || !units || !okR || !okF
      }
      $('#bk-fc').onchange = e => { s.fromChain = e.target.value; s.from = assetsOn(s.fromChain)[0].assetId; s.refundTo = ''; draw() }
      $('#bk-tc').onchange = e => { s.toChain = e.target.value; s.to = assetsOn(s.toChain)[0].assetId; s.recipient = ''; draw() }
      $('#bk-fa').onchange = e => { s.from = e.target.value; check() }
      $('#bk-ta').onchange = e => { s.to = e.target.value; check() }
      $('#bk-am').oninput = e => { s.amount = e.target.value.replace(',', '.'); check() }
      $('#bk-rc').oninput = e => { s.recipient = e.target.value.trim(); check() }
      $('#bk-rf').oninput = e => { s.refundTo = e.target.value.trim(); check() }
      $('#flip').onclick = () => { [s.fromChain, s.toChain, s.from, s.to, s.recipient, s.refundTo] = [s.toChain, s.fromChain, s.to, s.from, s.refundTo, s.recipient]; draw() }
      $('#x').onclick = close
      $('#sign').onclick = async () => {
        const key = getKey(), a = f()
        $('#sign').disabled = true
        const hash = await signNew(s)
        if (!hash) return check()
        signed(hash)
      }
      check()
    }
    draw()
  }

  // ---- Shared steps, used by the Swap terminal and by the Q404 chat in the game ------------------
  // Sign a filled-in order (asks for the PIN first). Returns its hash, or null if the player cancelled.
  async function signNew(s) {
    const key = getKey(), a = asset(s.from)
    if (!key || !await confirmPin(key, 'sign this swap')) return null
    const order = { owner: key.address, from: s.from, to: s.to, amount: toUnits(s.amount, a.decimals), recipient: s.recipient, refundTo: s.refundTo, t: Date.now(), n: hex(crypto.getRandomValues(new Uint8Array(6))) }
    const text = orderText(order), hash = hex(sha256(enc.encode(text))), sig = hex(signText(key, text)).slice(0, 64)
    const l = load(); l.unshift({ hash, order, sig, status: 'signed' }); store(l)
    return hash
  }
  // Online: put the order's memo on Edgenet and get the deposit address. Throws with a readable message.
  async function syncOrder(hash, step = () => {}) {
    const key = getKey(), o = load().find(x => x.hash === hash); if (!o) throw new Error('Order not found.')
    update(hash, { status: 'sending', err: '' })
    try {
      fetch(RELAYER + '/prices').then(r => r.ok && r.json()).then(p => p && localStorage.setItem('brainblox-prices', JSON.stringify(p))).catch(() => {})
      if (!o.tx) {
        if (await balance(key).catch(() => 0) < 1e7) { step('Claiming free test SOL for gas…'); await airdrop(key); for (let n = 0; n < 20 && await balance(key).catch(() => 0) < 1e7; n++) await new Promise(r => setTimeout(r, 1000)) }
        step('Putting the order on Solana Edgenet (ML-DSA-44 signed memo)…')
        const tx = await sendMemo(key, `bbx swap v1 ${hash}`); update(hash, { tx })
      }
      step('Asking for a deposit address…')
      const r = await fetch(RELAYER + '/swap', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ order: o.order, tx: load().find(x => x.hash === hash).tx }) })
      const j = await r.json().catch(() => ({ error: 'The relayer gave no answer.' }))
      if (!r.ok || !j.quote) throw new Error(j.error || `Relayer ${r.status}`)
      return update(hash, { quote: j.quote, status: 'PENDING_DEPOSIT' })
    } catch (e) { const m = e.message === 'Failed to fetch' ? 'Could not reach the network.' : e.message; update(hash, { status: 'error', err: m }); throw new Error(m) }
  }
  // One look at the swap's status at 1Click (through the relayer).
  async function checkStatus(hash) {
    const o = load().find(x => x.hash === hash); if (!o?.quote) return o
    const q = new URLSearchParams({ depositAddress: o.quote.depositAddress }); if (o.quote.depositMemo) q.set('depositMemo', o.quote.depositMemo)
    const r = await fetch(RELAYER + '/swap/status?' + q), j = await r.json()
    return r.ok && j.status ? update(hash, { status: j.status, details: j.details }) : o
  }

  // ---- Signed: now turn the internet on. Sending starts by itself once the game is online. ---------
  function signed(hash) {
    const o = load().find(x => x.hash === hash), a = asset(o.order.from), b = asset(o.order.to)
    show(`<h2>Order signed</h2><p class="sub">${fromUnits(o.order.amount, a.decimals)} ${label(a)} → ${label(b)} · ML-DSA-44 · ${hash.slice(0, 12)}…</p>
      <div class="warn" id="net"></div>
      <div class="btns"><button class="ghost" id="later">Later (keep in Outbox)</button><button class="go" id="now" disabled>Send now</button></div>`)
    const go = () => { removeEventListener('online', net); send(hash) }
    const net = () => {
      if (!root || !$('#net')) return removeEventListener('online', net)
      const on = navigator.onLine
      $('#net').innerHTML = on ? '<b>You are online.</b> Sending the order…' : '<b>Turn your internet on to send it.</b> Wi-Fi on, or airplane mode off. It is put on Solana Edgenet and you get a deposit address.'
      $('#now').disabled = !on
      if (on) setTimeout(() => { if ($('#now')) go() }, 800)
    }
    addEventListener('online', net); net()
    $('#now').onclick = go
    $('#later').onclick = () => { removeEventListener('online', net); outbox('Saved in the Outbox. Send it whenever you are online.') }
  }

  // ---- Outbox ---------------------------------------------------------------------------------
  const PILL = { signed: ['Signed · waiting to send', ''], sending: ['Sending…', 'wait'], PENDING_DEPOSIT: ['Waiting for your deposit', 'wait'], KNOWN_DEPOSIT_TX: ['Deposit seen', 'wait'],
    PROCESSING: ['Swapping', 'wait'], SUCCESS: ['Done', 'ok'], INCOMPLETE_DEPOSIT: ['Deposit too small', 'bad'], REFUNDED: ['Refunded', 'bad'], FAILED: ['Failed', 'bad'], cancelled: ['Cancelled', ''], error: ['Not sent', 'bad'] }
  function outbox(msg = '') {
    if (!getKey()) return swap()
    const list = load(), waiting = list.filter(o => o.status === 'signed' || o.status === 'error')
    show(`<h2>Outbox</h2><p class="sub">${msg || 'Orders signed in the bunker. Sending them needs the internet.'}</p>
      ${list.length ? list.slice(0, 12).map(o => { const a = asset(o.order.from), b = asset(o.order.to), [t, c] = PILL[o.status] || [o.status, '']
        return `<div class="ord"><span class="pair">${fromUnits(o.order.amount, a.decimals)} ${label(a)} → ${label(b)}</span><span class="pill ${c}">${t}</span>
          <small>to ${o.order.recipient}${o.err ? ` · ${o.err}` : ''}</small>
          ${o.status === 'signed' || o.status === 'error' ? `<small><a href="#" data-del="${o.hash}">Remove</a></small>` : ''}
          ${o.quote?.depositAddress && !['SUCCESS', 'REFUNDED', 'FAILED', 'cancelled'].includes(o.status) ? `<small><a href="#" data-open="${o.hash}">Show deposit address</a></small>` : ''}</div>` }).join('')
        : '<div class="note">No orders yet. Use the Swap terminal.</div>'}
      <div class="warn" id="net"></div><div class="err" id="err"></div>
      <div class="btns"><button class="ghost" id="x">Close</button><button class="ghost" id="rw">Rewards wallet</button><button class="ghost" id="new">New order</button><button class="go" id="send"${waiting.length ? '' : ' disabled'}>Send ${waiting.length || ''} order${waiting.length === 1 ? '' : 's'}</button></div>`)
    const net = () => { const n = $('#net'); if (!n) return; n.textContent = navigator.onLine ? 'You are online. Sending puts each order on Solana Edgenet and gets a deposit address.' : 'You are offline. Turn your internet on to send. Your orders stay signed and saved here.'; $('#send').disabled = !navigator.onLine || !waiting.length }
    net(); addEventListener('online', net); addEventListener('offline', net)
    $('#x').onclick = close; $('#new').onclick = () => swap()
    $('#rw').onclick = () => rewardsScreen(show('').querySelector('.card'), getKey(), { back: () => outbox(), title: 'h2' })
    root.querySelectorAll('[data-del]').forEach(a => a.onclick = e => { e.preventDefault(); store(load().filter(o => o.hash !== a.dataset.del)); outbox() })
    root.querySelectorAll('[data-open]').forEach(a => a.onclick = e => { e.preventDefault(); deposit(a.dataset.open) })
    $('#send').onclick = () => send(waiting[waiting.length - 1].hash)        // oldest first
  }

  async function send(hash) {
    if (!load().find(x => x.hash === hash)) return outbox()
    locked = true
    show(`<h2>Sending order</h2><p class="sub" id="step">Checking gas on Edgenet…</p><div class="note">Order ${hash.slice(0, 16)}…</div>`)
    try { await syncOrder(hash, t => { const e = $('#step'); if (e) e.textContent = t }); deposit(hash) }
    catch (e) { locked = false; outbox(`Could not send: ${e.message}`) }
  }

  // ---- Deposit and wait (the game stays here until the swap is done) ----------------------------
  function deposit(hash) {
    const o = load().find(x => x.hash === hash), q = o.quote, a = asset(o.order.from), b = asset(o.order.to)
    locked = true
    show(`<h2>Send your ${a.symbol}</h2><p class="sub">Send from any wallet or exchange. 1Click swaps it and delivers to your recipient.</p>
      <div class="dep"><canvas id="qr" width="1" height="1"></canvas><div>
        <div class="big">${q.amountInFormatted || fromUnits(o.order.amount, a.decimals)} ${a.symbol}</div>
        <div class="note" style="margin:0">on <b>${chainName(a.chain)}</b>, exactly this coin, in one transfer</div>
        <div class="addr" id="addr">${q.depositAddress}</div>${q.depositMemo ? `<div class="note">Memo: <b>${q.depositMemo}</b></div>` : ''}
        <button class="ghost" id="copy">Copy address</button></div></div>
      <div class="note">You get about <b>${q.amountOutFormatted} ${b.symbol}</b> on ${chainName(b.chain)} (at least ${fromUnits(q.minAmountOut || q.amountOut, b.decimals)}), sent to ${o.order.recipient}.
        Send before ${new Date(q.deadline).toLocaleTimeString()}; after that the deposit is refunded to ${o.order.refundTo}.</div>
      <div class="warn">Only ${a.symbol} on ${chainName(a.chain)}. Another coin or chain may be lost. From an exchange, try a small amount first.</div>
      <p class="sub" style="margin-top:12px">Status: <span class="pill wait" id="st">${(PILL[o.status] || [o.status])[0]}</span> <span id="tx"></span></p>
      <div id="after"></div>
      <div class="btns"><button class="ghost" id="cancel">I did not send anything, cancel</button></div>`)
    const qr = qrcode(0, 'M'); qr.addData(q.depositAddress); qr.make()
    const n = qr.getModuleCount(), c = $('#qr'), sc = 6; c.width = c.height = (n + 8) * sc; const g = c.getContext('2d')
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#1E1650'
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) g.fillRect((x + 4) * sc, (y + 4) * sc, sc, sc)
    $('#copy').onclick = () => navigator.clipboard?.writeText(q.depositAddress).then(() => $('#copy').textContent = 'Copied')
    $('#cancel').onclick = () => { if (confirm('Cancel this order? Only if you have not sent anything to the deposit address.')) { update(hash, { status: 'cancelled' }); finish(hash) } }
    poll(hash)
  }
  let timer = null
  async function poll(hash) {
    clearTimeout(timer)
    const o = load().find(x => x.hash === hash); if (!o || !root) return
    try {
      const j = await checkStatus(hash)
      if (j?.status && j.quote) {
        const s = $('#st'); if (s) { const [t, c] = PILL[j.status] || [j.status, 'wait']; s.textContent = t; s.className = 'pill ' + c }
        if (['SUCCESS', 'REFUNDED', 'FAILED'].includes(j.status)) return done(hash)
        // Once 1Click has the deposit, the swap finishes on its side whether the game is online or not.
        if (['KNOWN_DEPOSIT_TX', 'PROCESSING'].includes(j.status)) seen(hash)
      }
    } catch {}
    timer = setTimeout(() => poll(hash), 8000)
  }
  function seen(hash) {
    const el = $('#after'); if (!el || el.dataset.on) return
    el.dataset.on = 1; locked = false
    el.innerHTML = `<div class="warn ok" style="margin-top:12px"><b>Deposit seen. Turn your internet off now.</b>
      1Click has your deposit and finishes the swap by itself; the coins land in your wallet even while you are offline.
      The Outbox shows Done the next time you are online.</div>
      <div class="btns"><button class="go" id="offnow">Turn internet off and play</button></div>`
    const c = $('#cancel'); if (c) c.parentElement.remove()
    $('#offnow').onclick = () => { clearTimeout(timer); finish(hash, 'Your deposit is in. The swap lands in your wallet by itself.') }
  }
  function done(hash) {
    const o = load().find(x => x.hash === hash), b = asset(o.order.to), ok = o.status === 'SUCCESS'
    const txs = (o.details?.destinationChainTxHashes || []).map(t => t.hash || t).filter(Boolean)
    show(`<h2>${ok ? 'Swap done' : o.status === 'REFUNDED' ? 'Refunded' : 'Swap failed'}</h2>
      <p class="sub">${ok ? `${o.details?.amountOutFormatted || o.quote.amountOutFormatted} ${b.symbol} sent to ${o.order.recipient}.` : o.status === 'REFUNDED' ? `Your deposit went back to ${o.order.refundTo}.` : 'Nothing was swapped. Check the refund address, or try again.'}</p>
      ${txs.length ? `<label>Transaction</label><div class="addr">${txs[0]}</div>` : ''}
      <div class="btns"><button class="go" id="ok">Back to the bunker</button></div>`)
    $('#ok').onclick = () => finish(hash)
  }
  // Done with the internet: like at the start, the game asks for it to be turned off again before play goes on.
  async function finish(_, msg = 'Your order is finished.') {
    locked = false; close()
    if (navigator.onLine) await offline(msg)
  }

  // ---- CHECK terminal: give a GitHub link, the computer running serve.mjs clones it and checks its Lean / Rust projects
  // (codecheck.mjs, from github.com/anontzi/brainblox-lean), then the local model explains the first errors.
  // Only in the version you run yourself: a web page cannot run lake or cargo on your computer.
  const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname)
  const escH = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
  let termLog = null
  function check() {
    show(`<div class="bar"><i id="tx" title="Close"></i><i></i><i></i><span>brainblox — check</span></div><div class="scr" id="scr"></div>
      <div class="in"><b>brainblox ~ %</b><input id="cmd" autocomplete="off" spellcheck="false" placeholder="check https://github.com/owner/repo"></div>`, 'mac')
    const scr = $('#scr'), cmd = $('#cmd')
    const say = (t, c = '') => { const d = document.createElement('div'); if (c) d.className = c; d.innerHTML = escH(t); scr.append(d); scr.scrollTop = 1e9; return d }
    $('#tx').onclick = () => { if (!locked) close() }
    if (termLog) scr.innerHTML = termLog
    else {
      say('Brainblox code check', 't-ok')
      say('Give a GitHub link. This computer clones the repo and checks every Lean and Rust project in it:\n  Lean: lake build, so Lean itself checks every proof\n  Rust: cargo check\nThen the AI on this computer explains the errors in plain words. Only the clone needs the internet.', 't-dim')
      say(LOCAL ? '\nType: check https://github.com/owner/repo   (help for more)' : '\nThis needs the version you run yourself, since a web page cannot run Lean or cargo on your computer:\n  curl -fsSL https://brainblox.world/play.sh | bash\nIt also needs Lean (https://lean-lang.org/install) or Rust (https://rustup.rs).', LOCAL ? '' : 't-warn')
    }
    const keep = () => { termLog = scr.innerHTML }
    let confirm = null
    setTimeout(() => cmd.focus(), 30)
    cmd.addEventListener('keydown', async e => {
      e.stopPropagation()
      if (e.key === 'Escape' && !locked) return close()
      if (e.key !== 'Enter') return
      const line = cmd.value.trim(); cmd.value = ''
      say(`brainblox ~ % ${line}`, 't-you')
      if (confirm) {
        const go = /^y(es)?$/i.test(line), c = confirm; confirm = null
        if (c.install) { if (go) await runInstall(c.install, c.url); else say('Not installed. Install Lean from https://lean-lang.org/install or Rust from https://rustup.rs, then run check again.', 't-dim'); return keep() }
        if (go) await runCheck(c.url); else say('Not checked.', 't-dim'); return keep()
      }
      const [word, arg] = line.split(/\s+/)
      if (!line) return keep()
      if (word === 'clear') { scr.innerHTML = ''; return keep() }
      if (word === 'exit') { keep(); return close() }
      if (word === 'help') { say('check <github link>   clone and check a repo, e.g. check https://github.com/anontzi/brainblox-lean\nclear                 empty the screen\nexit                  close (or Esc)', 't-dim'); return keep() }
      if (word !== 'check') { say(`Unknown command: ${word}. Type help.`, 't-bad'); return keep() }
      if (!LOCAL) { say('Only in the version you run yourself: curl -fsSL https://brainblox.world/play.sh | bash', 't-warn'); return keep() }
      if (!arg || !/^(https?:\/\/)?(www\.)?github\.com\/[^/\s]+\/[^/\s]+/.test(arg)) { say('Give a GitHub link: check https://github.com/owner/repo', 't-bad'); return keep() }
      confirm = { url: arg }
      say('Building a project runs its build steps (lakefile, build.rs) on this computer. Only check repos you trust.\nCheck it? [y/N]', 't-warn'); keep()
    })
    // Reads one of the server's streams (one JSON object per line) and hands each event to onEv.
    async function stream(path, body, onEv) {
      const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      if (r.status === 409) { say('A check is already running.', 't-bad'); return false }
      if (!r.ok || !r.body) { say('The local server did not answer. Is serve.mjs running?', 't-bad'); return false }
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = ''
      for (;;) {
        const { done, value } = await rd.read(); if (done) break
        buf += dec.decode(value, { stream: true }); const parts = buf.split('\n'); buf = parts.pop()
        for (const p of parts) if (p) onEv(JSON.parse(p))
      }
      return true
    }
    // Build output: one live line, and a progress bar when lake prints [done/total].
    let lastOut = null
    function out(line) {
      if (!lastOut) lastOut = say('', 't-dim')
      // lake prints [done/total]; download bars print a percentage
      const m = line.match(/\[(\d+)\/(\d+)\]/), p2 = line.match(/(\d{1,3}(?:\.\d)?)\s?%/)
      const pct = m ? Math.min(100, Math.floor(+m[1] / +m[2] * 100)) : p2 ? Math.min(100, Math.floor(+p2[1])) : null
      lastLine = Date.now()
      lastOut.textContent = (pct !== null ? `[${'█'.repeat(Math.round(pct / 5))}${'░'.repeat(20 - Math.round(pct / 5))}] ${pct}%  ` : '') + line.trim().slice(0, 140)
      scr.scrollTop = 1e9
    }
    const step = text => { lastOut = null; say('→ ' + text, 't-step') }
    // While a check or install runs, a line under the output shows it is still working and for how long,
    // so a long download or a slow build step never looks frozen.
    let beat = null, beatEl = null, lastLine = 0
    function startBeat() {
      const t0 = Date.now(); lastLine = Date.now()
      // the prompt says it is busy, so nobody types a new command into a running check
      cmd.placeholder = 'Working… wait until it says Done'; root.querySelector('.in')?.classList.add('busy')
      beat = setInterval(() => {
        const quiet = Date.now() - lastLine, sec = Math.round((Date.now() - t0) / 1000), tm = `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s`
        if (quiet < 4000) { beatEl?.remove(); beatEl = null; return }
        if (!beatEl) { beatEl = say('', 't-dim'); }
        beatEl.textContent = `${'⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'[Math.floor(Date.now() / 200) % 10]} still working · ${tm}`
        scr.append(beatEl); scr.scrollTop = 1e9
      }, 200)
    }
    function stopBeat() { clearInterval(beat); beat = null; beatEl?.remove(); beatEl = null; cmd.placeholder = 'check https://github.com/owner/repo'; root?.querySelector('.in')?.classList.remove('busy') }
    async function runCheck(url, skipMissing = false) {
      locked = true; cmd.disabled = true; startBeat()
      const t0 = Date.now(); let ai = null, missing = null
      try {
        const ok = await stream('/check', { url, skipMissing }, ev => {
          lastLine = Date.now()
          if (ev.t === 'step') step(ev.text)
          else if (ev.t === 'project') { lastOut = null; say(`\n# ${ev.kind === 'lean' ? 'Lean' : 'Rust'} project: ${ev.path}`, 't-ok') }
          else if (ev.t === 'out') out(ev.line)
          else if (ev.t === 'done') {
            lastOut = null; say('\u00a0')
            if (ev.result.missing) { missing = ev.result.missing; say(ev.result.reason, 't-warn'); return }
            for (const l of ev.summary.split('\n')) say(l, l.startsWith('✓') ? 't-ok' : l.startsWith('⚠') || l.startsWith('–') ? 't-warn' : 't-bad')
            for (const p of ev.result.projects || []) for (const er of p.errors.slice(0, 3)) say(`\n${p.path}/${er.file}:${er.line}\n${er.msg}`, 't-bad')
          }
          else if (ev.t === 'ai') { if (!ai) { say('\nAI on this computer:', 't-step'); ai = say('', 't-ai') } ai.textContent += ev.text; scr.scrollTop = 1e9 }
        })
        if (ok && missing) {
          const names = missing.map(k => k === 'lean' ? 'Lean' : 'Rust').join(' and ')
          say(`Install ${names} now? It uses the official installer${missing.length > 1 ? 's' : ''} (${missing.map(k => k === 'lean' ? 'elan' : 'rustup').join(', ')}), goes into your home folder, needs no password and takes about a minute. [y/N]`, 't-warn')
          confirm = { install: missing, url }
          return
        }
        if (ok) { const sec = Math.round((Date.now() - t0) / 1000); say(`\nDone in ${sec >= 60 ? `${Math.floor(sec / 60)} min ${sec % 60} s` : `${sec} s`}.`, 't-dim') }
      } catch { say('Lost the local server. Is serve.mjs still running?', 't-bad') }
      finally { stopBeat(); locked = false; cmd.disabled = false; cmd.focus(); keep() }
    }
    async function runInstall(tools, url) {
      locked = true; cmd.disabled = true; let fine = false; startBeat()
      try { await stream('/install', { tools }, ev => { lastLine = Date.now(); if (ev.t === 'step') step(ev.text); else if (ev.t === 'out') out(ev.line); else if (ev.t === 'installed') fine = ev.ok }) }
      catch { say('Lost the local server. Is serve.mjs still running?', 't-bad') }
      finally { stopBeat(); locked = false; cmd.disabled = false }
      if (!fine) say('Checking what can be checked with the tools that are here.', 't-dim')
      await runCheck(url, true)
    }
  }

  return { swap, outbox, check, signNew, syncOrder, checkStatus, order: hash => load().find(x => x.hash === hash), get open() { return !!root } }
}
