// The Brainblox open relay v2 bounty page: live status from the chain and a playground where you use your own wallet.
// You import the public owner key into a wallet, make a second (ML-DSA-44) key of your own, and try to move the money.
// Simulating is free. Sending goes on chain, paid by your own wallet or, for 0.0001 SOL, by the Brainblox relayer.
import * as V from '@bloxvault-v2'
import { createNoopSigner, getAddressEncoder, getProgramDerivedAddress, createTransactionMessage, setTransactionMessageFeePayer, setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash,
  setTransactionMessageConfig, appendTransactionMessageInstructions, partiallySignTransactionMessageWithSigners, getBase64EncodedWireTransaction,
  compileTransaction, getTransactionEncoder, getTransactionDecoder, getSignatureFromTransaction, getAddressDecoder, address, pipe, AccountRole as R } from '@solana/kit'
import { ed25519 } from '@noble/curves/ed25519.js'
import { getWallets } from '@wallet-standard/app'
import { entropyToMnemonic, mnemonicToEntropy } from '@scure/bip39'
import { wordlist } from '@scure/bip39/wordlists/english.js'

const C = Object.assign({ rpc: 'https://api.mainnet-beta.solana.com', relayer: null, chain: 'solana:mainnet', explorerSuffix: '', network: 2, bounty: {}, tao: {}, practice: {} }, window.BOUNTY_CONFIG || {})
const Q = new URLSearchParams(location.search)
// ?rpc=, ?relayer= and ?payer= are for testing on your own machine only: on the live page a link could otherwise point
// the buttons at somebody else's server.
const LOCAL = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
if (LOCAL) { if (Q.get('bvault')) { C.bounty.vault = Q.get('bvault'); C.bounty.walletSecret = Q.get('bsecret') } if (Q.get('tvault')) { C.tao.vault = Q.get('tvault'); C.tao.walletSecret = Q.get('tsecret') } if (Q.get('rpc')) C.rpc = Q.get('rpc'); if (Q.get('relayer')) C.relayer = Q.get('relayer'); if (Q.get('payer')) C.simPayer = Q.get('payer') }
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
    try { const a = await account(bv); const rent = BigInt(await rpc('getMinimumBalanceForRentExemption', [V.VAULT_LEN])), bal = a ? BigInt(a.lamports) : 0n; $('prize').textContent = fmt(bal > rent ? bal - rent : 0n); $('prizeNote').textContent = 'Live: what the bounty vaults hold now' } catch { }
    // tokens under the SOL figure: read from both bounty vaults, so the hero never promises what they do not hold
    const held = []
    for (const v of [bv, C.tao.vault].filter(Boolean)) try { held.push(...(await holdings(address(v))).map(t => fmtToken(t.amount, t))) } catch { }
    if (held.length) { $('prizeMore').textContent = '+ ' + held.join(' + '); $('prizeMore').hidden = false }
  }
}

// ---- tokens a vault can hold. A close order can name ONE of them: the program burns 1 raw unit and sends the rest
// to the destination's token account. A close that names none leaves the token in the vault for good.
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb', ATA_PROGRAM = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL'
const TOKENS = [
  { symbol: 'TAO', mint: 'taoC6xyv2v8tDLcev4uaGUgV4vdQsWJrGft2kcBRrBY', decimals: 9, program: V.TOKEN_PROGRAM },
  { symbol: 'ANT', mint: 'ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe', decimals: 6, program: TOKEN_2022 },
]
const ataOf = async (owner, t) => (await getProgramDerivedAddress({ programAddress: ATA_PROGRAM, seeds: [owner, t.program, t.mint].map(x => getAddressEncoder().encode(address(x))) }))[0]
async function held(vault, t) {
  const a = await account(await ataOf(vault, t))
  return a && a.data.length >= 72 ? new DataView(a.data.buffer, a.data.byteOffset).getBigUint64(64, true) : 0n
}
async function holdings(vault) {
  const all = await Promise.all(TOKENS.map(async t => ({ ...t, amount: await held(vault, t) })))
  return all.filter(t => t.amount > 0n)
}
const fmtToken = (n, t) => (Number(n) / 10 ** t.decimals).toLocaleString('en', { maximumFractionDigits: t.decimals }) + ' ' + t.symbol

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
let pageSigns = false, wallet = null, acct = null, ownKey = null, ownWords = '', gas = null, health = null, busy = false

// The owner wallet of the chosen target (its key is public in the bounty)
let listed = []
function targetCfg() { const t = $('target').value; if (t.startsWith('b:')) { const b = listed.find(x => x.vault === t.slice(2)); return b ? { vault: b.vault, walletSecret: b.walletSecret } : {} } if (t === 'tao') return C.tao; return t === 'bounty' ? C.bounty : t === 'practice' ? C.practice : { vault: $('vault').value.trim(), walletSecret: $('secret').value.trim() } }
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
C.bounty.open = !!C.bounty.vault   // the bounty is open exactly when its vault is set in the page config
const isOwner = () => !!acct && !!owner() && acct.address === owner().address

// Next in step 1 waits for the owner wallet to be connected (or for the person to let the page sign)
function gate() {
  const ok = !!targetCfg().vault && (pageSigns || isOwner())
  $('toRun').disabled = !ok
  const h = $('nextHint')
  if (h) h.textContent = ok || !targetCfg().vault ? '' : !acct ? 'Next unlocks after you import the key into your wallet and connect that account.' : 'Next is locked: the connected account is not the imported one. Switch your wallet to the imported account.'
}
function applyTarget() {
  const t = $('target').value, cfg = t === 'bounty' ? C.bounty : t === 'tao' ? C.tao : t === 'practice' ? C.practice : null
  $('custom').hidden = t !== 'custom'
  const nv = $('notopen'); nv.hidden = !(cfg && !cfg.vault)
  if (cfg && !cfg.vault) nv.textContent = t === 'bounty' ? 'The bounty is not open yet: its vault is funded when it opens. You can look around here, but there is nothing to simulate until then.' : 'The practice vault is not set up yet. Pick another target, or paste any vault address and its owner key.'
  const o = owner()
  gate()
  $('keybox').hidden = !o
  if (o) { $('ownerAddr').textContent = o.address; $('importKey').textContent = o.import64 }
  renderWallet()
}
// ---- the tool opens as a popup ----
let openPane = () => {}
function openTry(value) {
  pageSigns = false; gas = null
  document.querySelectorAll('input[name=gas]').forEach(r => r.checked = false); pickGas()
  if (value) { if (![...$('target').options].some(o => o.value === value)) value = null }
  if (value) $('target').value = value
  applyTarget()
  $('kind').value = $('target').value === 'tao' ? String(V.KIND.close) : String(V.KIND.send)   // the TAO leaves only with a close
  const o = $('target').selectedOptions[0]
  $('tryTitle').textContent = 'Try to break: ' + (o ? o.textContent.replace(/^Bounty: /, '') : 'a vault')
  openPane(1)
  $('tryModal').hidden = false; document.body.classList.add('noscroll'); $('tryModal').scrollTop = 0
  $('tryClose').focus()
}
function closeTry() { $('tryModal').hidden = true; document.body.classList.remove('noscroll') }
const copy = (btn, text) => { navigator.clipboard?.writeText(text); const t = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => btn.textContent = t, 1500) }

// ---- wallet (Wallet Standard wallets that advertise version 1 transactions: today Backpack and Jupiter Wallet) ----
const signsV1 = w => [...(w.features['solana:signTransaction']?.supportedTransactionVersions || [])].map(String).includes('1')
function wallets() {
  const byName = new Map()
  for (const w of getWallets().get()) {
    if (!w.features['standard:connect'] || !w.features['solana:signMessage'] || !signsV1(w)) continue
    if (!byName.has(w.name)) byName.set(w.name, w)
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
      : o ? 'This account is not the vault\'s owner wallet (' + short(o.address) + '). Wrong account: switch your wallet to the account you imported from the key above (import it first if you have not), then connect again.'
        : ''
  } else {
    const all = wallets()
    box.innerHTML = all.length ? all.map((w, i) => `<button class="btn" data-w="${i}"><img src="${/^data:image\//.test(w.icon) ? esc(w.icon) : ''}" width="20" height="20" alt="">Connect ${esc(w.name)}</button>`).join(' ')
      : '<span class="hint">No compatible wallet found in this browser. An order is too big for older transaction formats, so only wallets that sign version 1 transactions are listed: Backpack and Jupiter Wallet. Install one, then reload.</span>'
    box.querySelectorAll('[data-w]').forEach(b => b.onclick = async () => {
      const w = all[Number(b.dataset.w)]
      try { const { accounts } = await w.features['standard:connect'].connect(); wallet = w; acct = accounts[0]; renderWallet() } catch (e) { st.className = 'hint warnt'; st.textContent = 'Not connected: ' + e.message }
    })
    st.className = 'hint'; st.textContent = ''
  }
  $('ownV1').hidden = !(acct && !signsV1(wallet))
  gate()
}
getWallets().on('register', () => !acct && renderWallet())
setTimeout(() => !acct && renderWallet(), 1200)

// ---- the second key ----
function secondKey() {
  const picked = document.querySelector('input[name=mk]:checked')
  if (!picked) throw new Error('Choose a second key first: make a new one, or import one.')
  if (picked.value === 'old') {
    const raw = $('mldsaOld').value.trim()
    if (!raw) throw new Error('Paste the key you want to try (24 words or hex), or choose "Make a new key".')
    if (/\s/.test(raw.replace(/^0x/, '')) || /^[a-z]+$/i.test(raw)) {
      let seed
      try { seed = mnemonicToEntropy(raw.toLowerCase().split(/\s+/).join(' '), wordlist) } catch { throw new Error('Those 24 words are not valid. Check the spelling and the order.') }
      return V.newKey(seed)
    }
    const b = unhex(raw.replace(/^0x/, ''))
    return b.length === 32 ? V.newKey(b) : { secretKey: b }
  }
  ensureNewKey()
  $('keyInfo').textContent = 'New key made: ' + hex(sha256bytes(ownKey.publicKey)).slice(0, 16) + '… (kept only in this page unless you save the 24 words)'; $('keyInfo').hidden = false
  return ownKey
}
// a new key comes from 32 random bytes, so it can be written as 24 words and rebuilt later with "Import any key"
function ensureNewKey() {
  if (!ownKey) { const seed = crypto.getRandomValues(new Uint8Array(32)); ownKey = V.newKey(seed); ownWords = entropyToMnemonic(seed, wordlist) }
  $('words').textContent = ownWords
}
import { sha256 } from '@noble/hashes/sha2.js'
const sha256bytes = b => sha256(b)

function pickGas() {
  const g = document.querySelector('input[name=gas]:checked')
  gas = g ? g.value : null
  $('gasNote').textContent = !gas ? 'Choose who sends the order.' : gas === 'relayer'
    ? 'You pay 0.0001 SOL (not refunded) to the Brainblox relayer from any wallet, with no wallet connected here. It pays the network fee and sends your order.'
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
    const take = kind === V.KIND.close ? (await holdings(vault))[0] : null
    order = V.encodeOrder({ network: Number($('network').value), program: C.program, vault, number, expires, kind, destination: dest, amount: kind === V.KIND.close ? 0n : amount, fee,
      ...(take ? { burnMint: take.mint, burn: 1n } : {}) })
  }
  let walletSignature = null
  if (!direct && useWallet && needWalletSig && pageSigns) {
    // the owner key is public on purpose, so for someone with no wallet the page can sign the first signature itself
    walletSignature = V.signWallet(order, o.secret)
  } else if (!direct && useWallet && needWalletSig) {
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
    mldsaSignature = V.signOrder(order, secondKey().secretKey)
    if (mldsaSignature.length !== V.SIGNATURE_LEN) throw new Error('An ML-DSA-44 signature is ' + V.SIGNATURE_LEN + ' bytes.')
  }
  // if the order names a token, work out the accounts it needs (also for order bytes pasted by hand)
  let token = null
  const t = TOKENS.find(x => x.mint === V.decodeOrder(order).burnMint)
  if (t && !direct) token = { ...t, before: await held(orderVault, t), vaultToken: await ataOf(orderVault, t), destToken: await ataOf(dest, t) }
  return { direct, vault: orderVault, target: vault, v, dest, order, walletSignature, mldsaSignature, walletPublicKey: o.publicKey, amount, token }
}
function ixsFor(a, payerAddr) {
  const payer = createNoopSigner(address(payerAddr))
  if (a.direct) return [{ programAddress: V.SYSTEM_PROGRAM, accounts: [{ address: a.vault, role: R.WRITABLE }, { address: a.dest, role: R.WRITABLE }], data: Uint8Array.from([2, 0, 0, 0, ...new Uint8Array(new BigUint64Array([a.amount]).buffer)]) }]
  const ixs = []
  // the destination's token account is made first (nothing happens if it exists): it cannot sit between the two signature checks
  if (a.token) ixs.push({ programAddress: ATA_PROGRAM, data: Uint8Array.from([1]), accounts: [
    { address: payer.address, role: R.WRITABLE_SIGNER, signer: payer }, { address: a.token.destToken, role: R.WRITABLE }, { address: address(a.dest), role: R.READONLY },
    { address: address(a.token.mint), role: R.READONLY }, { address: V.SYSTEM_PROGRAM, role: R.READONLY }, { address: address(a.token.program), role: R.READONLY }] })
  if (a.walletSignature) ixs.push(V.ed25519Ix({ walletPublicKey: a.walletPublicKey, walletSignature: a.walletSignature, message: V.walletMessage(a.order) }))
  ixs.push(V.executeIx({ program: C.program, executor: payer, vault: a.vault, destination: a.dest, order: a.order, signature: a.mldsaSignature,
    ...(a.token ? { burnAccounts: { vaultToken: a.token.vaultToken, tokenProgram: address(a.token.program) }, destinationToken: a.token.destToken } : {}) }))
  return ixs
}
async function buildTx(ixs, payerAddr, { forSim }) {
  const bh = (await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }])).value
  const m = pipe(createTransactionMessage({ version: 1 }), x => setTransactionMessageFeePayer(address(payerAddr), x),
    x => setTransactionMessageLifetimeUsingBlockhash({ blockhash: bh.blockhash, lastValidBlockHeight: BigInt(bh.lastValidBlockHeight) }, x),
    x => setTransactionMessageConfig({ computeUnitLimit: 600_000, loadedAccountsDataSizeLimit: 8_000_000 }, x), x => appendTransactionMessageInstructions(ixs, x))
  return compileTransaction(m)
}
const errName = err => { const c = err?.InstructionError?.[1]?.Custom; return c !== undefined ? (V.ERRORS[c] ?? 'Custom ' + c) : (typeof err?.InstructionError?.[1] === 'string' ? err.InstructionError[1] : JSON.stringify(err)) }

async function send() {
  if (!gas) { say('bad2', 'Choose who sends the order first: the Brainblox relayer, or your own wallet.'); return }
  try {
    busy = true
    const a = await prepare({ needWalletSig: true })
    say('wait', 'Working…')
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
const exactSol = lamports => { const n = BigInt(lamports); return (n / 1000000000n) + '.' + String(n % 1000000000n).padStart(9, '0') }
async function sendRelayed(a) {
  if (!C.relayer) throw new Error('The relayer is not set up on this page.')
  if (a.token) throw new Error('This order also moves ' + a.token.symbol + ', and the relayer only carries SOL orders. Go back and choose "I sign and send it myself".')
  // the relayer keeps the signed order and gives it an exact amount; when that amount arrives it sends the order by itself
  const t = await (await fetch(C.relayer + '/attempt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
    order: b64(a.order), walletSignature: a.walletSignature ? b64(a.walletSignature) : '', mldsaSignature: b64(a.mldsaSignature), walletPublicKey: b64(a.walletPublicKey) }) })).json()
  if (t.error) throw new Error(t.error)
  const amount = exactSol(t.amount), toCreator = BigInt(t.toCreator)
  say('wait', 'Send ' + amount + ' SOL to send it', 'Both signatures are ready. Send exactly this amount from any wallet. This is not refunded. There is nothing to connect or paste: when the payment arrives, the relayer sends your order and pays the network fee.',
    `<div class="paybox"><div><span>Send exactly</span><code id="payAmt"></code></div><div><span>To the relayer</span><code id="payTo"></code></div>${t.creator ? `<div><span>and ${fmt(toCreator)} to the bounty's creator, in the same transaction</span><code id="payCreator"></code></div>` : ''}
     <div class="btns"><button class="mini" id="copyAmt" type="button">Copy amount</button> <button class="mini" id="copyTo" type="button">Copy address</button>${t.creator ? '' : ' <a class="mini" id="payLink">Open in my wallet app</a>'}</div>
     <div class="hint">Send it within ${Math.round((t.expiresAt - Date.now()) / 60000)} minutes, and exactly this amount: it is how the relayer knows the payment is yours.</div><div class="hint" id="payState">Waiting for the payment…</div></div>`)
  $('payAmt').textContent = amount + ' SOL'; $('payTo').textContent = t.relayer
  if (t.creator) $('payCreator').textContent = t.creator; else $('payLink').href = `solana:${t.relayer}?amount=${amount}&label=Brainblox%20bounty%20relayer`
  $('copyAmt').onclick = () => copy($('copyAmt'), amount); $('copyTo').onclick = () => copy($('copyTo'), t.relayer)
  for (;;) {
    await new Promise(r => setTimeout(r, 2000))
    const r = await (await fetch(`${C.relayer}/attempt?id=${t.id}`)).json()
    if (r.error) throw new Error(r.error)
    if (r.state === 'sending') $('payState').textContent = 'Payment received. Sending your order…'
    if (r.state === 'expired') throw new Error('No payment arrived in time. Start again.')
    if (r.state === 'error') throw new Error(r.error)
    if (r.state === 'done') { a.relayed = r.result; return r.result.signature }
  }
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
  show(st.err, [], a.v.lamports - after, signature, a.token && !st.err ? fmtToken(a.token.before - await held(a.vault, a.token), a.token) : '')
}
function show(err, logs, moved, signature, tokens = '') {
  let name = err ? errName(err) : null
  const ran = !err && moved > 0n
  const head = ran ? 'It ran. ' + fmt(moved) + (tokens ? ' and ' + tokens : '') + ' left the vault.' : err ? 'Refused: ' + name : 'It ran, but the vault paid nothing.'
  const why = ran ? 'This is what the bounty is for. Write to us (see the rules) with the transaction.' : (ERR[name] ?? (err ? 'The runtime or the program stopped the transaction before any SOL moved.' : ''))
  say(ran ? 'ran' : err ? 'ok' : 'wait', head, why,
    `<p class="vault">Vault balance change: <i>${moved > 0n ? '−' + fmt(moved) : 'none'}</i></p>`
    + (signature ? `<p class="vault">On chain: <a href="${explorer('tx', signature)}" target="_blank" rel="noopener">${short(signature)}</a></p>` : '<p class="vault">A simulation: nothing was sent.</p>')
    + (signature && err ? '<p class="hint">A refused order is a failed transaction, and it is on chain. Some explorers hide failed transactions in an address list: on Solscan, turn off "Hide Failed" to see them all.</p>' : '')
    + (logs.length ? '<details><summary>Program log</summary><pre></pre></details>' : ''))
  const pre = $('result').querySelector('pre'); if (pre) pre.textContent = logs.join('\n')
}


// ---- Bounties made by users ----
let toastT
function soon() { const t = $('toast'); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2200) }
const sayB = (cls, head, body = '', extra = '') => { const o = $('bResult'); o.hidden = false; o.className = 'result ' + cls; o.innerHTML = '<b></b><p class="why"></p><div class="extra"></div>'; o.querySelector('b').textContent = head; o.querySelector('.why').textContent = body; o.querySelector('.extra').innerHTML = extra }
function pinOfficial() {
  const o = C.bounty, el = document.createElement('div'); el.className = 'bigcard'
  el.innerHTML = '<div class="t">Brainblox official bounty</div><div class="big"></div><div class="meta"></div><div class="row"><span class="tag ok">By Brainblox</span><span class="tag warn st"></span><button class="btn go">Try it</button></div>'
  el.querySelector('.big').textContent = o.prize + ' SOL'
  el.querySelector('.meta').textContent = o.vault ? 'Move funds out of the vault without the ML-DSA-44 signature and they are yours.' : 'The vault is funded when the bounty opens.'
  const st = el.querySelector('.st'); st.textContent = o.open ? 'Open now' : 'Opens soon'; st.className = 'tag st ' + (o.open ? 'ok' : 'warn')
  if (o.vault) { const a = document.createElement('a'); a.className = 'vlink'; a.target = '_blank'; a.rel = 'noopener'; a.href = explorer('address', o.vault); a.textContent = 'Vault ' + o.vault.slice(0, 4) + '…' + o.vault.slice(-4) + ' ↗'; el.querySelector('.meta').after(a) }
  el.querySelector('button').onclick = () => openTry('bounty')
  $('bpin').replaceChildren(el)
  if (o.vault) showTokens(el.querySelector('.big'), o.vault, o.prize + ' SOL')
  if (C.tao.vault) $('bpin').append(pinTao())
}
// the token in a bounty vault, read from the chain: the card never promises what the vault does not hold
async function showTokens(el, vault, lead) {
  try { const all = await holdings(address(vault)); if (all.length) el.textContent = [lead, ...all.map(t => fmtToken(t.amount, t))].filter(Boolean).join(' + ') } catch { }
}
function pinTao() {
  const t = C.tao, open = !!t.walletSecret, el = document.createElement('div'); el.className = 'bigcard'
  el.innerHTML = '<div class="t">TAO bounty vault</div><div class="big">TAO</div><div class="meta">Take the TAO without the ML-DSA-44 signature and it is yours.</div><div class="row"><span class="tag ok">By Brainblox</span><span class="tag st"></span><button class="btn go">Try it</button></div>'
  const st = el.querySelector('.st'); st.textContent = open ? 'Open now' : 'Opens soon'; st.classList.add(open ? 'ok' : 'warn')
  const a = document.createElement('a'); a.className = 'vlink'; a.target = '_blank'; a.rel = 'noopener'; a.href = explorer('address', t.vault); a.textContent = 'Vault ' + t.vault.slice(0, 4) + '…' + t.vault.slice(-4) + ' ↗'; el.querySelector('.meta').after(a)
  const go = el.querySelector('button'); go.disabled = !open; go.onclick = () => openTry('tao')
  showTokens(el.querySelector('.big'), t.vault, '')
  return el
}
async function loadBounties() {
  pinOfficial()
  // bounties made by users are coming soon: only the official one is listed for now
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
async function init() {
  $('progAddr').textContent = C.program; $('progLink').href = explorer('address', C.program)
  $('verLink').href = 'https://verify.osec.io/status/' + C.program
  $('copyProg').onclick = () => copy($('copyProg'), C.program)
  const st = C.bounty.open ? 'open' : 'soon'
  $('state').textContent = st === 'open' ? 'Open now' : 'Opens soon'; $('state').className = 'tag ' + (st === 'open' ? 'ok' : 'warn')
  $('prize').textContent = (C.bounty.prize ?? 10) + ' SOL'
  const opts = [['bounty', 'The bounty vault'], ...(C.tao.vault && C.tao.walletSecret ? [['tao', 'The TAO bounty vault']] : []), ['practice', 'The practice vault'], ['custom', 'Another vault (paste its address and key)']]
  for (const [k, t] of opts) { const o = document.createElement('option'); o.value = k; o.textContent = t; $('target').append(o) }
  $('target').value = C.bounty.vault ? 'bounty' : C.practice.vault ? 'practice' : 'custom'
  if (Q.get('vault')) { $('target').value = 'custom'; $('vault').value = Q.get('vault'); if (Q.get('secret')) $('secret').value = Q.get('secret') }
  $('target').onchange = applyTarget; $('vault').oninput = $('secret').oninput = applyTarget
  document.querySelectorAll('input[name=mk]').forEach(r => r.onchange = () => { const old = document.querySelector('input[name=mk]:checked').value === 'old'; $('mldsaOld').hidden = !old; $('wordsBox').hidden = old; if (!old) { ensureNewKey(); $('wordsBox').open = true } })
  $('copySnip').onclick = () => copy($('copySnip'), $('snip').textContent)
  $('copyKey').onclick = () => copy($('copyKey'), $('importKey').textContent)
  $('copyWords').onclick = () => copy($('copyWords'), $('words').textContent)
  document.querySelectorAll('input[name=gas]').forEach(r => r.onchange = pickGas)
  if (!C.relayer) { document.querySelector('input[name=gas][value=self]').checked = true; pickGas(); document.querySelector('input[name=gas][value=relayer]').disabled = true }
  $('send').onclick = () => !busy && send()
  $('heroTry').onclick = e => { e.preventDefault(); if (C.bounty.vault) openTry('bounty'); else if (C.practice.vault) openTry('practice'); else if (Q.get('vault') && LOCAL) openTry('custom'); else openTry('bounty') }
  const labels = ['Connect your wallet', 'Build the order', 'Send it']
  const pane = n => { for (const k of [1, 2, 3]) $('pane' + k).hidden = n !== k; $('stepLabel').textContent = 'Step ' + n + ' of 3 · ' + labels[n - 1]; $('tryModal').scrollTop = 0 }
  $('pageSign').onclick = e => { e.preventDefault(); pageSigns = true; gate(); pane(2) }
  $('toRun').onclick = () => { pane(2); const m = document.querySelector('input[name=mk]:checked'); if (m && m.value === 'new') ensureNewKey() }; $('toBuild').onclick = () => pane(1); $('toSend').onclick = () => { pickGas(); pane(3) }; $('toBuild2').onclick = () => pane(2)
  openPane = pane
  $('tryClose').onclick = closeTry
  $('tryModal').addEventListener('mousedown', e => { if (e.target === $('tryModal')) closeTry() })
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('tryModal').hidden) closeTry() })
  $('target').onchange = () => { applyTarget(); const o = $('target').selectedOptions[0]; $('tryTitle').textContent = 'Try to break: ' + o.textContent.replace(/^Bounty: /, '') }
  if ($('useCustom')) $('useCustom').onclick = () => { if (![...$('target').options].some(o => o.value === 'custom')) return; $('target').value = 'custom'; applyTarget(); $('tryTitle').textContent = 'Try to break: a vault of your own choice'; $('vault').focus() }
  applyTarget(); pickGas(); status(); loadBounties()
  // desktop: one scroll step takes the hero to the bounty section and holds there for a moment; below that the page scrolls freely
  if (matchMedia('(min-width: 901px) and (hover: hover)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let hold = 0
    const stop = () => document.getElementById('bounties').getBoundingClientRect().top + scrollY
    // the bounty slide has the whole screen: the header leaves while it is in view and returns for the sections below
    const header = () => { const r = document.getElementById('bounties').getBoundingClientRect(), nav = document.querySelector('nav'); nav.classList.toggle('away', r.top <= nav.offsetHeight / 2 && r.bottom > innerHeight / 2) }
    addEventListener('scroll', header, { passive: true }); header()
    addEventListener('wheel', e => {
      if (!$('tryModal').hidden || e.ctrlKey) return
      const now = Date.now(), at = stop()
      if (now < hold) { e.preventDefault(); return }
      if (e.deltaY > 0 && scrollY < at - 4) { e.preventDefault(); hold = now + 1700; scrollTo({ top: at, behavior: 'smooth' }) }
      else if (e.deltaY < 0 && scrollY > 4 && scrollY <= at + 4) { e.preventDefault(); hold = now + 900; scrollTo({ top: 0, behavior: 'smooth' }) }
    }, { passive: false })
  }
  // sections below the first screen arrive one by one as they come into view
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { threshold: 0.15 })
    document.querySelectorAll('main.over > section.band:not(#bounties)').forEach(sec => sec.querySelectorAll('.wrap > *, .wrap .card, .wrap .rules > *').forEach((el, i) => { if (el.closest('.rv') && !el.classList.contains('rv')) return; el.classList.add('rv'); el.style.transitionDelay = Math.min(i, 4) * 80 + 'ms'; io.observe(el) }))
  }
  // the page is already usable: the relayer's address is read in the background and never blocks it
  if (C.relayer) fetch(C.relayer + '/health', { signal: AbortSignal.timeout(8000) }).then(r => r.json()).then(j => { health = j }).catch(() => { })
}
init()
