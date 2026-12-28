// The Brainblox open relay v2 bounty page: live status from the chain and a playground where you use your own wallet.
// You import the public owner key into a wallet, make a second (ML-DSA-44) key of your own, and try to move the money.
// Simulating is free. Sending goes on chain, paid by your own wallet or, for 0.0001 SOL, by the Brainblox relayer.
import * as V from '@bloxvault-v2'
import { createNoopSigner, createTransactionMessage, setTransactionMessageFeePayer, setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash,
  setTransactionMessageConfig, appendTransactionMessageInstructions, partiallySignTransactionMessageWithSigners, getBase64EncodedWireTransaction,
  compileTransaction, getTransactionEncoder, getTransactionDecoder, getSignatureFromTransaction, getAddressDecoder, address, pipe, AccountRole as R } from '@solana/kit'
import { ed25519 } from '@noble/curves/ed25519.js'
import { getWallets } from '@wallet-standard/app'

const C = Object.assign({ rpc: 'https://api.mainnet-beta.solana.com', relayer: null, chain: 'solana:mainnet', explorerSuffix: '', network: 2, bounty: {}, practice: {} }, window.BOUNTY_CONFIG || {})
const Q = new URLSearchParams(location.search)
// ?rpc=, ?relayer= and ?payer= are for testing on your own machine only: on the live page a link could otherwise point
// the buttons at somebody else's server.
const LOCAL = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
if (LOCAL) { if (Q.get('rpc')) C.rpc = Q.get('rpc'); if (Q.get('relayer')) C.relayer = Q.get('relayer'); if (Q.get('payer')) C.simPayer = Q.get('payer') }
const $ = id => document.getElementById(id)
const fmt = l => (Number(l) / 1e9).toLocaleString('en', { maximumFractionDigits: 6 }) + ' SOL'
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('')
const unhex = h => Uint8Array.from(h.match(/../g) ?? [], x => parseInt(x, 16))
const b64 = b => btoa(String.fromCharCode(...b))
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function unb58(s) { let n = 0n; for (const c of s) { const i = B58.indexOf(c); if (i < 0) throw new Error('not base58'); n = n * 58n + BigInt(i) } const out = []; while (n > 0n) { out.unshift(Number(n & 255n)); n >>= 8n } for (const c of s) { if (c === '1') out.unshift(0); else break } return Uint8Array.from(out) }
function b58(bytes) { let n = 0n; for (const x of bytes) n = n * 256n + BigInt(x); let s = ''; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n } for (const x of bytes) { if (x === 0) s = '1' + s; else break } return s }
const dec = getAddressDecoder()
const short = a => a.slice(0, 4) + '…' + a.slice(-4)
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const isB58 = t => /^[1-9A-HJ-NP-Za-km-z]{32,90}$/.test(String(t))
const explorer = (kind, id) => `https://explorer.solana.com/${kind}/${isB58(id) ? id : ''}${C.explorerSuffix}`

// Chain calls go through the relayer when there is one, so the RPC key stays on its server.
// If the relayer cannot be reached, reads fall back to the public RPC in the page config.
async function rpc(method, params = []) {
  const direct = () => fetch(C.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
  let r
  if (C.relayer) {
    try { r = await fetch(C.relayer + '/rpc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ method, params }) }) } catch { r = await direct() }
  } else r = await direct()
  const j = await r.json()
  if (j.error) throw new Error(j.error.message ?? j.error)
  return j.result
}
const account = async a => { const v = (await rpc('getAccountInfo', [a, { encoding: 'base64', commitment: 'confirmed' }])).value; return v && { owner: v.owner, lamports: BigInt(v.lamports), data: Uint8Array.from(atob(v.data[0]), c => c.charCodeAt(0)) } }

// ---- Live status --------------------------------------------------------------------------------------------
async function status() {
  const el = $('auth'), badge = $('authBadge')
  try {
    const prog = await account(C.program)
    if (!prog) throw new Error('program not found on this network')
    const dataAddress = dec.decode(prog.data.subarray(4, 36))
    const d = await account(dataAddress)
    const hasAuth = d.data[12] === 1
    const auth = hasAuth ? dec.decode(d.data.subarray(13, 45)) : null
    el.textContent = hasAuth ? 'Not revoked yet. It is revoked before the bounty opens.' : 'Revoked. The program can never change.'
    badge.className = 'tag ' + (hasAuth ? 'warn' : 'ok'); badge.textContent = hasAuth ? 'Upgradable' : 'Final'
    if (auth) $('authAddr').textContent = auth.slice(0, 4) + '…' + auth.slice(-4)
    $('size').textContent = (d.data.length - 45).toLocaleString('en') + ' bytes'
  } catch (e) { el.textContent = 'Could not read the chain (' + e.message + ').'; badge.textContent = '?' }
  const bv = C.bounty.vault
  if (bv) {
    try { const a = await account(bv); $('prize').textContent = a ? fmt(a.lamports) : '0 SOL'; $('prizeNote').textContent = 'Live balance of the bounty vault' } catch { }
  }
}

// ---- Playground ---------------------------------------------------------------------------------------------
const ERR = {
  BadSignature: 'The ML-DSA-44 signature is not from this vault\'s key. Your wallet key cannot make one: this is the check that protects the vault.',
  NoWalletSignature: 'There was no valid wallet signature right before Execute. Every order needs both signatures.',
  WrongVault: 'The order was signed for another vault.',
  WrongVaultAddress: 'The vault address does not match the keys.',
  WrongDestination: 'The destination account is not the one written in the signed order.',
  WrongOrderNumber: 'Orders run in order, once each. This number is not the vault\'s next one.',
  WrongNetwork: 'The order was signed for another network.',
  WrongProgram: 'The order names another program.',
  WrongDomain: 'The order does not start with the right domain text.',
  TooBig: 'Amount plus fee does not fit in 64 bits. There is no other limit per order.',
  NotEnoughFunds: 'The vault does not hold that much above its rent.',
  NotAVault: 'That account is not an open vault.',
  VaultExists: 'That vault already exists.',
  BadOrder: 'The order breaks a rule of its kind.',
  UnknownKind: 'The order kind is not send or close.',
  Expired: 'The order has expired.',
  BadTokenAccounts: 'The burn accounts do not match the order.',
  NotEnoughTokens: 'The vault does not hold enough of the burn token.',
}
let wallet = null, acct = null, ownKey = null, gas = 'relayer', health = null, busy = false

// The owner wallet of the chosen target (its key is public in the bounty)
let listed = []
function targetCfg() { const t = $('target').value; if (t.startsWith('b:')) { const b = listed.find(x => x.vault === t.slice(2)); return b ? { vault: b.vault, walletSecret: b.walletSecret } : {} } return t === 'bounty' ? C.bounty : t === 'practice' ? C.practice : { vault: $('vault').value.trim(), walletSecret: $('secret').value.trim() } }
function secretBytes(s) {
  s = (s ?? '').trim(); if (!s) throw new Error('Paste the owner wallet key (hex, base58 or the JSON array of a keypair file).')
  let b
  if (s.startsWith('[')) b = Uint8Array.from(JSON.parse(s))
  else if (/^[0-9a-fA-F]+$/.test(s) && s.length % 2 === 0) b = unhex(s)
  else b = unb58(s)
  if (b.length !== 32 && b.length !== 64) throw new Error('The key must be 32 or 64 bytes.')
  return b.subarray(0, 32)
}
function owner() { try { const w = V.walletFromSecret(secretBytes(targetCfg().walletSecret)); return { ...w, import64: b58(Uint8Array.from([...w.secret, ...w.publicKey])) } } catch { return null } }
const isOwner = () => !!acct && !!owner() && acct.address === owner().address

function applyTarget() {
  const t = $('target').value, cfg = t === 'bounty' ? C.bounty : t === 'practice' ? C.practice : null
  $('custom').hidden = t !== 'custom'
  const nv = $('notopen'); nv.hidden = !(cfg && !cfg.vault)
  if (cfg && !cfg.vault) nv.textContent = t === 'bounty' ? 'The bounty vault does not exist yet. Pick another target, or paste any vault address and its owner key.' : 'The practice vault is not set up yet. Pick another target, or paste any vault address and its owner key.'
  const o = owner()
  $('keybox').hidden = !o
  if (o) { $('ownerAddr').textContent = o.address; $('importKey').textContent = o.import64 }
  renderWallet()
}
const copy = (btn, text) => { navigator.clipboard?.writeText(text); const t = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => btn.textContent = t, 1500) }

// ---- wallet (any Solana wallet that follows the Wallet Standard: Backpack, Jupiter, Phantom, Solflare…) ----
const signsV1 = w => [...(w.features['solana:signTransaction']?.supportedTransactionVersions || [])].map(String).includes('1')
function wallets() {
  const byName = new Map()
  for (const w of getWallets().get()) {
    if (!w.features['standard:connect'] || !w.features['solana:signMessage']) continue
    const had = byName.get(w.name)
    if (!had || (!signsV1(had) && signsV1(w))) byName.set(w.name, w)
  }
  return [...byName.values()]
}
const watched = new WeakSet()
function watch() {
  for (const w of getWallets().get()) {
    if (watched.has(w) || !w.features['standard:events']) continue
    watched.add(w)
    try { w.features['standard:events'].on('change', ({ accounts }) => { if (wallet === w && accounts?.length) { acct = accounts[0]; renderWallet() } }) } catch { }
  }
}
function renderWallet() {
  watch()
  const box = $('wallets'), st = $('walletState'), o = owner()
  if (acct) {
    box.innerHTML = `<span class="pill ok">${esc(wallet.name)} · ${short(acct.address)}</span> <button class="mini" id="dis">Disconnect</button>`
    $('dis').onclick = () => { wallet = acct = null; renderWallet() }
    st.className = 'hint ' + (isOwner() ? 'good' : 'warnt')
    st.textContent = isOwner() ? 'This is the vault\'s owner wallet. It can sign the first signature.'
      : o ? 'This account is not the vault\'s owner wallet (' + short(o.address) + '). That is fine for paying gas, but to sign the first signature, switch to the account you imported.'
        : ''
  } else {
    const all = wallets()
    box.innerHTML = all.length ? all.map((w, i) => `<button class="btn" data-w="${i}"><img src="${/^data:image\//.test(w.icon) ? esc(w.icon) : ''}" width="20" height="20" alt="">Connect ${esc(w.name)}</button>`).join(' ')
      : '<span class="hint">No Solana wallet found in this browser. Install Backpack or Jupiter Wallet, then reload.</span>'
    box.querySelectorAll('[data-w]').forEach(b => b.onclick = async () => {
      const w = all[Number(b.dataset.w)]
      try { const { accounts } = await w.features['standard:connect'].connect(); wallet = w; acct = accounts[0]; renderWallet() } catch (e) { st.className = 'hint warnt'; st.textContent = 'Not connected: ' + e.message }
    })
    st.className = 'hint'; st.textContent = ''
  }
  $('ownV1').hidden = !(acct && !signsV1(wallet))
}
getWallets().on('register', () => !acct && renderWallet())
setTimeout(() => !acct && renderWallet(), 1200)

// ---- the second key ----
function makeKey() {
  ownKey = V.newKey()
  $('keyInfo').textContent = 'Your key: ' + hex(sha256bytes(ownKey.publicKey)).slice(0, 16) + '… (a new ML-DSA-44 key, kept only in this page)'
  $('keyInfo').hidden = false
  $('mldsaSrc').value = 'own'; $('mldsa').hidden = true
  $('makeKey').textContent = 'Make another key'
}
import { sha256 } from '@noble/hashes/sha2.js'
const sha256bytes = b => sha256(b)

function pickGas() {
  gas = document.querySelector('input[name=gas]:checked').value
  $('gasNote').textContent = gas === 'relayer'
    ? 'You pay 0.0001 SOL (not refunded) to the Brainblox relayer. It pays the network fee and sends your order. You need no balance in the imported wallet.'
    : 'Your own wallet account pays the network fee, about 0.000005 SOL. Do not use the imported key for this: anyone can empty it.'
}

// ---- one attempt: build the order, collect both signatures, then simulate or send ----
const say = (cls, head, body = '', extra = '') => {
  const out = $('result'); out.hidden = false; out.className = 'result ' + cls
  out.innerHTML = '<b></b><p class="why"></p><div class="extra"></div>'
  out.querySelector('b').textContent = head; out.querySelector('.why').textContent = body; out.querySelector('.extra').innerHTML = extra
  $('idle').hidden = true
}
async function prepare({ needWalletSig }) {
  const tv = targetCfg(), direct = $('direct').checked, useWallet = $('useWallet').checked
  if (!tv.vault) throw new Error('Pick a target with a vault address.')
  const vault = address(tv.vault), o = owner()
  if (!o) throw new Error('The owner wallet key is missing.')
  const v = await account(vault)
  if (!v) throw new Error('That vault account does not exist on this network.')
  const state = V.readVault(v.data)
  const raw = $('rawOrder').value.trim()
  const amount = BigInt(Math.round(Number($('amount').value) * 1e9))
  let order, dest, orderVault = vault
  if (raw) {
    order = unhex(raw.replace(/\s|^0x/g, ''))
    if (order.length !== V.ORDER_LEN) throw new Error('An order is ' + V.ORDER_LEN + ' bytes (' + V.ORDER_LEN * 2 + ' hex characters).')
    orderVault = dec.decode(order.subarray(45, 77)); dest = dec.decode(order.subarray(94, 126))
  } else {
    dest = address($('dest').value.trim() || acct?.address || o.address)
    const kind = Number($('kind').value), fee = BigInt(Math.round(Number($('fee').value) * 1e9))
    const number = $('number').value.trim() ? BigInt($('number').value.trim()) : (state.next ?? 0n)
    const expires = BigInt(Math.floor(Date.now() / 1000) + Math.round(Number($('expiry').value || 15) * 60))
    order = V.encodeOrder({ network: Number($('network').value), program: C.program, vault, number, expires, kind, destination: dest, amount: kind === V.KIND.close ? 0n : amount, fee })
  }
  let walletSignature = null
  if (!direct && useWallet && needWalletSig) {
    if (!acct) throw new Error('Connect your wallet first (step 1).')
    if (!isOwner()) throw new Error('Switch your wallet to the account you imported (' + short(o.address) + '): it makes the first signature.')
    const message = V.walletMessage(order)
    say('wait', 'Waiting for your wallet…', 'Approve the message in your wallet. It is only a signature: it moves nothing.')
    const [{ signedMessage, signature }] = await wallet.features['solana:signMessage'].signMessage({ account: acct, message })
    if (!ed25519.verify(signature, message, acct.publicKey)) throw new Error('The wallet returned a signature that does not match the message. Some wallets change the text before signing; try Backpack or Jupiter Wallet.')
    if (signedMessage && hex(signedMessage) !== hex(message)) throw new Error('The wallet signed a different text than the order needs.')
    walletSignature = signature
  }
  let mldsaSignature
  if (!direct) {
    const src = $('mldsaSrc').value
    if (src === 'own') { if (!ownKey) makeKey(); mldsaSignature = V.signOrder(order, ownKey.secretKey) }
    else if (src === 'paste') mldsaSignature = unhex($('mldsa').value.trim())
    else mldsaSignature = crypto.getRandomValues(new Uint8Array(V.SIGNATURE_LEN))
    if (mldsaSignature.length !== V.SIGNATURE_LEN) throw new Error('An ML-DSA-44 signature is ' + V.SIGNATURE_LEN + ' bytes.')
  }
  return { direct, vault: orderVault, target: vault, v, dest, order, walletSignature, mldsaSignature, walletPublicKey: o.publicKey, amount }
}
function ixsFor(a, payerAddr) {
  const payer = createNoopSigner(address(payerAddr))
  if (a.direct) return [{ programAddress: V.SYSTEM_PROGRAM, accounts: [{ address: a.vault, role: R.WRITABLE }, { address: a.dest, role: R.WRITABLE }], data: Uint8Array.from([2, 0, 0, 0, ...new Uint8Array(new BigUint64Array([a.amount]).buffer)]) }]
  const ixs = []
  if (a.walletSignature) ixs.push(V.ed25519Ix({ walletPublicKey: a.walletPublicKey, walletSignature: a.walletSignature, message: V.walletMessage(a.order) }))
  ixs.push(V.executeIx({ program: C.program, executor: payer, vault: a.vault, destination: a.dest, order: a.order, signature: a.mldsaSignature }))
  return ixs
}
async function buildTx(ixs, payerAddr, { forSim }) {
  const bh = (await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }])).value
  const m = pipe(createTransactionMessage({ version: 1 }), x => setTransactionMessageFeePayer(address(payerAddr), x),
    x => setTransactionMessageLifetimeUsingBlockhash({ blockhash: bh.blockhash, lastValidBlockHeight: BigInt(bh.lastValidBlockHeight) }, x),
    x => setTransactionMessageConfig({ computeUnitLimit: 600_000, loadedAccountsDataSizeLimit: 4_000_000 }, x), x => appendTransactionMessageInstructions(ixs, x))
  return compileTransaction(m)
}
const errName = err => { const c = err?.InstructionError?.[1]?.Custom; return c !== undefined ? (V.ERRORS[c] ?? 'Custom ' + c) : (typeof err?.InstructionError?.[1] === 'string' ? err.InstructionError[1] : JSON.stringify(err)) }

async function simulate() {
  try {
    busy = true
    const a = await prepare({ needWalletSig: true })
    say('wait', 'Simulating on mainnet…')
    const payerAddr = C.simPayer ?? health?.relayer ?? acct?.address
    const tx = await buildTx(ixsFor(a, payerAddr), payerAddr, { forSim: true })
    const r = (await rpc('simulateTransaction', [getBase64EncodedWireTransaction(tx), { encoding: 'base64', sigVerify: false, replaceRecentBlockhash: true, commitment: 'confirmed', accounts: { addresses: [a.target], encoding: 'base64' } }])).value
    const after = r.accounts?.[0] ? BigInt(r.accounts[0].lamports) : a.v.lamports
    show(r.err, r.logs ?? [], a.v.lamports - after, null)
  } catch (e) { say('bad2', 'Could not run it', e.message) } finally { busy = false }
}

async function send() {
  try {
    busy = true
    const a = await prepare({ needWalletSig: true })
    let signature
    if (gas === 'self') signature = await sendSelf(a)
    else signature = await sendRelayed(a)
    if (!signature) return
    await finish(a, signature)
  } catch (e) { say('bad2', 'Could not send it', e.message) } finally { busy = false }
}
async function waitForAccount(pred, hintHead, hintBody) {
  say('wait', hintHead, hintBody)
  for (let i = 0; i < 300; i++) { if (acct && pred()) return; await new Promise(r => setTimeout(r, 700)) }
  throw new Error('Waited too long. Start again.')
}
async function sendSelf(a) {
  if (!wallet.features['solana:signTransaction']) throw new Error('This wallet cannot sign transactions.')
  if (!signsV1(wallet)) throw new Error('This wallet cannot sign version 1 transactions yet (an order is too big for older formats). Use "Brainblox relayer", or Backpack or Jupiter Wallet.')
  if (isOwner()) await waitForAccount(() => !isOwner(), 'Switch to your own account', 'Both signatures are ready. In your wallet, switch to the account that will pay the network fee (not the imported one). I continue by myself when you do.')
  say('wait', 'Waiting for your wallet…', 'Approve the transaction in your wallet. It pays about 0.000005 SOL for the network.')
  const tx = await buildTx(ixsFor(a, acct.address), acct.address, { forSim: false })
  const [{ signedTransaction }] = await wallet.features['solana:signTransaction'].signTransaction({ transaction: new Uint8Array(getTransactionEncoder().encode(tx)), account: acct, chain: C.chain })
  const signed = getTransactionDecoder().decode(signedTransaction)
  const signature = getSignatureFromTransaction(signed)
  say('wait', 'Sending…')
  await rpc('sendTransaction', [getBase64EncodedWireTransaction(signed), { encoding: 'base64', skipPreflight: true }])
  return signature
}
async function sendRelayed(a) {
  if (!C.relayer) throw new Error('The relayer is not set up on this page.')
  const q = await (await fetch(`${C.relayer}/quote?vault=${a.vault}`)).json()
  if (q.error) throw new Error(q.error)
  const ref = dec.decode(crypto.getRandomValues(new Uint8Array(32)))
  const toRelayer = BigInt(q.toRelayer), toCreator = BigInt(q.toCreator), total = toRelayer + toCreator
  const canPay = !!acct && !isOwner() && !!wallet.features['solana:signTransaction']
  const lines = `<div><span>Send ${fmt(toRelayer)} to the relayer</span><code id="payTo"></code></div>` + (q.creator ? `<div><span>and ${fmt(toCreator)} to the bounty's creator, in the same transaction</span><code id="payCreator"></code></div>` : '') + '<div><span>Reference (add it to the transaction)</span><code id="payRef"></code></div>'
  say('wait', 'Pay ' + fmt(total) + ' to send it', 'Both signatures are ready. This is not refunded. When the payment arrives, the relayer sends your order and pays the network fee.',
    `<div class="paybox">${lines}<div class="btns">${q.creator ? '' : '<a class="mini" id="payLink">Open in my wallet app</a> '}<button class="mini" id="payBtn" ${canPay ? '' : 'disabled'}>Pay from the connected wallet</button></div>
     <div class="hint" id="payHint">${canPay ? '' : 'The connected account is the imported public one, which has no SOL. Use another wallet, or switch accounts first.'}</div><div class="hint" id="payState">Waiting for the payment…</div></div>`)
  $('payTo').textContent = q.relayer; $('payRef').textContent = ref
  if (q.creator) $('payCreator').textContent = q.creator; else $('payLink').href = `solana:${q.relayer}?amount=${Number(toRelayer) / 1e9}&reference=${ref}&label=Brainblox%20bounty%20relayer`
  $('payBtn').onclick = async () => { try { await payFromWallet([[q.relayer, toRelayer], ...(q.creator ? [[q.creator, toCreator]] : [])], ref) } catch (e) { $('payState').textContent = 'Payment failed: ' + e.message } }
  for (let i = 0; i < 400; i++) {
    const r = await (await fetch(`${C.relayer}/paid?ref=${ref}&vault=${a.vault}`)).json()
    if (r.paid) break
    const can = !!acct && !isOwner() && !!wallet.features['solana:signTransaction']
    if ($('payBtn')) { $('payBtn').disabled = !can; $('payHint').textContent = can ? '' : 'The connected account is the imported public one, which has no SOL. Use another wallet, or switch accounts first.' }
    if (i === 399) throw new Error('No payment arrived. Start again.')
    await new Promise(r => setTimeout(r, 2000))
  }
  say('wait', 'Payment received', 'The relayer is sending your order…')
  const res = await (await fetch(C.relayer + '/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
    order: b64(a.order), walletSignature: a.walletSignature ? b64(a.walletSignature) : '', mldsaSignature: b64(a.mldsaSignature), walletPublicKey: b64(a.walletPublicKey), ref }) })).json()
  if (res.error) throw new Error(res.error)
  a.relayed = res
  return res.signature
}
async function payFromWallet(pays, ref) {
  const bh = (await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }])).value
  const me = address(acct.address)
  const ixs = pays.map(([to, lamports], n) => ({ programAddress: V.SYSTEM_PROGRAM, accounts: [{ address: me, role: R.WRITABLE_SIGNER, signer: createNoopSigner(me) }, { address: address(to), role: R.WRITABLE }, ...(n === 0 ? [{ address: address(ref), role: R.READONLY }] : [])],
    data: Uint8Array.from([2, 0, 0, 0, ...new Uint8Array(new BigUint64Array([lamports]).buffer)]) }))
  const tx = compileTransaction(pipe(createTransactionMessage({ version: 'legacy' }), x => setTransactionMessageFeePayer(me, x),
    x => setTransactionMessageLifetimeUsingBlockhash({ blockhash: bh.blockhash, lastValidBlockHeight: BigInt(bh.lastValidBlockHeight) }, x), x => appendTransactionMessageInstructions(ixs, x)))
  const [{ signedTransaction }] = await wallet.features['solana:signTransaction'].signTransaction({ transaction: new Uint8Array(getTransactionEncoder().encode(tx)), account: acct, chain: C.chain })
  await rpc('sendTransaction', [getBase64EncodedWireTransaction(getTransactionDecoder().decode(signedTransaction)), { encoding: 'base64', skipPreflight: true }])
  $('payState').textContent = 'Payment sent. Waiting for it to arrive…'
}
async function finish(a, signature) {
  let st = null
  for (let i = 0; i < 40; i++) {
    st = (await rpc('getSignatureStatuses', [[signature]])).value[0]
    if (st?.confirmationStatus === 'confirmed' || st?.confirmationStatus === 'finalized') break
    st = null; await new Promise(r => setTimeout(r, 1000))
  }
  if (!st) return say('bad2', 'Sent, not confirmed yet', 'Look at it on the explorer.', `<a href="${explorer('tx', signature)}" target="_blank" rel="noopener">${short(signature)}</a>`)
  const after = (await account(a.target))?.lamports ?? 0n
  show(st.err, [], a.v.lamports - after, signature)
}
function show(err, logs, moved, signature) {
  let name = err ? errName(err) : null
  const ran = !err && moved > 0n
  const head = ran ? 'It ran. ' + fmt(moved) + ' left the vault.' : err ? 'Refused: ' + name : 'It ran, but the vault paid nothing.'
  const why = ran ? 'This is what the bounty is for. Write to us (see the rules) with the transaction.' : (ERR[name] ?? (err ? 'The runtime or the program stopped the transaction before any SOL moved.' : ''))
  say(ran ? 'ran' : err ? 'ok' : 'wait', head, why,
    `<p class="vault">Vault balance change: <i>${moved > 0n ? '−' + fmt(moved) : 'none'}</i></p>`
    + (signature ? `<p class="vault">On chain: <a href="${explorer('tx', signature)}" target="_blank" rel="noopener">${short(signature)}</a></p>` : '<p class="vault">A simulation: nothing was sent.</p>')
    + (logs.length ? '<details><summary>Program log</summary><pre></pre></details>' : ''))
  const pre = $('result').querySelector('pre'); if (pre) pre.textContent = logs.join('\n')
}


// ---- Bounties made by users ----
const sayB = (cls, head, body = '', extra = '') => { const o = $('bResult'); o.hidden = false; o.className = 'result ' + cls; o.innerHTML = '<b></b><p class="why"></p><div class="extra"></div>'; o.querySelector('b').textContent = head; o.querySelector('.why').textContent = body; o.querySelector('.extra').innerHTML = extra }
function pinOfficial() {
  const o = C.bounty, el = document.createElement('div'); el.className = 'bitem official'
  el.innerHTML = '<b>Brainblox official bounty</b><div class="meta"></div><span class="chip">By Brainblox</span><span class="chip st"></span> <button class="mini">Try it</button>'
  el.querySelector('.meta').textContent = o.prize + ' SOL prize · always first in this list'
  el.querySelector('.st').textContent = o.open ? 'Open' : 'Opens soon'
  el.querySelector('button').onclick = () => { $('target').value = 'bounty'; applyTarget(); $('try').scrollIntoView({ behavior: 'smooth' }) }
  $('bpin').replaceChildren(el)
}
async function loadBounties() {
  pinOfficial()
  const box = $('blist')
  if (!C.relayer) { box.textContent = 'The relayer is not set up on this page.'; return }
  try { listed = (await (await fetch(C.relayer + '/bounties')).json()).bounties ?? [] } catch { listed = []; box.textContent = 'Could not load the list.'; return }
  for (const o of [...$('target').options].filter(o => o.value.startsWith('b:'))) o.remove()
  for (const b of listed) { const o = document.createElement('option'); o.value = 'b:' + b.vault; o.textContent = 'Bounty: ' + b.name; $('target').append(o) }
  box.innerHTML = listed.length ? '' : '<span class="hint">No bounties made by users yet.</span>'
  for (const b of listed) {
    const el = document.createElement('div'); el.className = 'bitem'
    el.innerHTML = '<b></b><div class="meta"></div><span class="chip">Made by a user</span><span class="chip" id="kc"></span> <button class="mini">Try it</button>'
    el.querySelector('b').textContent = b.name
    el.querySelector('.meta').textContent = fmt(BigInt(b.balance)) + ' in the vault · ' + short(b.vault) + ' · by ' + short(b.creator) + ' · about ' + fmt(BigInt(b.toRelayer) + BigInt(b.toCreator)) + ' per relayed attempt'
    el.querySelector('#kc').textContent = 'Key thrown away by the page'
    el.querySelector('button').onclick = () => { $('target').value = 'b:' + b.vault; applyTarget(); $('try').scrollIntoView({ behavior: 'smooth' }) }
    box.append(el)
  }
  applyTarget()
}
async function signAndSend(ixs, cu) {
  const bh = (await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }])).value, me = address(acct.address)
  const tx = compileTransaction(pipe(createTransactionMessage({ version: 1 }), x => setTransactionMessageFeePayer(me, x),
    x => setTransactionMessageLifetimeUsingBlockhash({ blockhash: bh.blockhash, lastValidBlockHeight: BigInt(bh.lastValidBlockHeight) }, x),
    x => setTransactionMessageConfig({ computeUnitLimit: cu, loadedAccountsDataSizeLimit: 4_000_000 }, x), x => appendTransactionMessageInstructions(ixs, x)))
  const [{ signedTransaction }] = await wallet.features['solana:signTransaction'].signTransaction({ transaction: new Uint8Array(getTransactionEncoder().encode(tx)), account: acct, chain: C.chain })
  const signed = getTransactionDecoder().decode(signedTransaction), sig = getSignatureFromTransaction(signed)
  await rpc('sendTransaction', [getBase64EncodedWireTransaction(signed), { encoding: 'base64', skipPreflight: true }])
  for (let i = 0; i < 40; i++) {
    const st = (await rpc('getSignatureStatuses', [[sig]])).value[0]
    if (st?.err) throw new Error('The transaction failed: ' + JSON.stringify(st.err))
    if (st?.confirmationStatus === 'confirmed' || st?.confirmationStatus === 'finalized') return sig
    await new Promise(r => setTimeout(r, 1000))
  }
  throw new Error('The transaction was not confirmed in time. Look at your wallet history before trying again.')
}
let creating = false
async function createBounty() {
  if (creating) return
  try {
    creating = true
    if (!acct) throw new Error('Connect your wallet first (step 1).')
    if (isOwner()) throw new Error('Switch to your own account: the imported public key must not pay for or own a bounty.')
    if (!signsV1(wallet)) throw new Error('This wallet cannot sign version 1 transactions yet, which a vault needs. Use Backpack or Jupiter Wallet.')
    const amount = BigInt(Math.round(Number($('bAmount').value) * 1e9)); if (amount < 10_000_000n) throw new Error('Add at least 0.01 SOL as the prize.')
    const name = $('bName').value.trim() || 'Untitled bounty'
    const ml = V.newKey(), wal = V.newWallet(), { vault, bump } = await V.vaultFor(C.program, ml.publicKey, wal.publicKey)
    sayB('wait', 'Step 1 of 3: making the vault', 'Approve the transaction in your wallet. It pays the vault\'s rent.')
    await signAndSend(V.createVaultIxs({ program: C.program, payer: createNoopSigner(address(acct.address)), vault, bump, mldsaPublicKey: ml.publicKey, walletPublicKey: wal.publicKey }), 1_400_000)
    sayB('wait', 'Step 2 of 3: adding the prize', 'Approve the transfer of ' + fmt(amount) + ' into the vault.')
    const data = Uint8Array.from([2, 0, 0, 0, ...new Uint8Array(new BigUint64Array([amount]).buffer)]), me = address(acct.address)
    await signAndSend([{ programAddress: V.SYSTEM_PROGRAM, accounts: [{ address: me, role: R.WRITABLE_SIGNER, signer: createNoopSigner(me) }, { address: address(vault), role: R.WRITABLE }], data }], 100_000)
    sayB('wait', 'Step 3 of 3: listing it', 'Sign a short message so the list knows you made it. It moves nothing.')
    const text = new TextEncoder().encode('Brainblox bounty ' + vault)
    const [{ signature }] = await wallet.features['solana:signMessage'].signMessage({ account: acct, message: text })
    if (!ed25519.verify(signature, text, acct.publicKey)) throw new Error('The wallet returned a signature that does not match the message.')
    const r = await (await fetch(C.relayer + '/bounty/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ vault, creator: acct.address, walletSecret: hex(wal.secret), name, keyHeld: false, signature: hex(signature) }) })).json()
    if (r.error) throw new Error(r.error + '. The vault exists and holds the prize; the key file has what you need.')
    sayB('ok', 'Your bounty is live', 'It is in the list. The ML-DSA key is gone, so only someone who breaks the vault can take the prize.',
      `<p class="vault">Vault <a href="${explorer('address', vault)}" target="_blank" rel="noopener">${short(vault)}</a></p>`)
    await loadBounties()
  } catch (e) { sayB('bad2', 'Could not make it', e.message) } finally { creating = false }
}

async function init() {
  $('progAddr').textContent = C.program; $('progLink').href = explorer('address', C.program)
  $('verLink').href = 'https://verify.osec.io/status/' + C.program
  $('copyProg').onclick = () => copy($('copyProg'), C.program)
  const st = C.bounty.open ? 'open' : 'soon'
  $('state').textContent = st === 'open' ? 'Open' : 'Opens soon'; $('state').className = 'tag ' + (st === 'open' ? 'ok' : 'warn')
  $('prize').textContent = (C.bounty.prize ?? 10) + ' SOL'
  const opts = [['bounty', 'The bounty vault'], ['practice', 'The practice vault'], ['custom', 'Another vault (paste its address and key)']]
  for (const [k, t] of opts) { const o = document.createElement('option'); o.value = k; o.textContent = t; $('target').append(o) }
  $('target').value = C.bounty.vault ? 'bounty' : C.practice.vault ? 'practice' : 'custom'
  if (Q.get('vault')) { $('target').value = 'custom'; $('vault').value = Q.get('vault'); if (Q.get('secret')) $('secret').value = Q.get('secret') }
  $('target').onchange = applyTarget; $('vault').oninput = $('secret').oninput = applyTarget
  $('mldsaSrc').onchange = () => $('mldsa').hidden = $('mldsaSrc').value !== 'paste'
  $('makeKey').onclick = makeKey
  $('copySnip').onclick = () => copy($('copySnip'), $('snip').textContent)
  $('copyKey').onclick = () => copy($('copyKey'), $('importKey').textContent)
  document.querySelectorAll('input[name=gas]').forEach(r => r.onchange = pickGas)
  if (!C.relayer) { document.querySelector('input[name=gas][value=self]').checked = true; document.querySelector('input[name=gas][value=relayer]').disabled = true }
  $('sim').onclick = () => !busy && simulate(); $('send').onclick = () => !busy && send()
  if (C.relayer) { try { health = await (await fetch(C.relayer + '/health')).json() } catch { } }
  $('bCreate').onclick = createBounty
  applyTarget(); pickGas(); status(); loadBounties()
  try { const rent = await rpc('getMinimumBalanceForRentExemption', [V.VAULT_LEN]); $('rentEst').textContent = fmt(BigInt(rent)) } catch { }
}
init()
