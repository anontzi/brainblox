// Uploads a whole model file to Solana devnet, one piece per v1 transaction (SIMD-0385, up to 4096 bytes).
// Every piece carries an ML-DSA-44 (FIPS 204) signature, and the Brainblox program checks it on chain:
// a piece whose signature does not verify is refused, so nothing unsigned is ever kept.
// Devnet does not take ML-DSA fee payers yet, so an ordinary ed25519 wallet pays the fees.
// Usage: node upload-pq-devnet.mjs <model.gguf> --program <program id> [--key ~/brainblox-devnet.json] [--rate 8] [--rpc https://api.devnet.solana.com]
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto'
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js'
import { openSync, readSync, closeSync, fstatSync, readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const args = process.argv.slice(2)
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args.splice(i, 2)[1] }
const RPC = opt('rpc', 'https://api.devnet.solana.com'), RATE = Number(opt('rate', 8)), PROGRAM = opt('program')
const KEY = opt('key', join(homedir(), 'brainblox-devnet.json')).replace(/^~/, homedir()), model = args[0]
if (!model || !PROGRAM || !(RATE > 0)) { console.error('Usage: node upload-pq-devnet.mjs <model.gguf> --program <program id> [--key ~/brainblox-devnet.json] [--rate 8]'); process.exit(1) }

const LABEL = Buffer.from('brainblox'), CHUNK = 1400, MAX_TX = 4096   // a piece, its ML-DSA signature (2,420 bytes) and the envelope fit in 4096
const SIG_LEN = 2420, KEY_ACCOUNT_LEN = 20544 + 8                       // prepared ML-DSA key, then a "set" byte (see program/src/lib.rs)
const SYSTEM = Buffer.alloc(32), SOURCE = 'github.com/anontzi/brainblox'
const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function b58(buf) {
  let n = BigInt('0x0' + buf.toString('hex')), s = ''
  while (n) { s = A[Number(n % 58n)] + s; n /= 58n }
  for (const b of buf) { if (b) break; s = '1' + s }
  return s
}
function unb58(s) {
  let n = 0n
  for (const c of s) n = n * 58n + BigInt(A.indexOf(c))
  return Buffer.from(n.toString(16).padStart(64, '0'), 'hex')
}
const sleep = ms => new Promise(r => setTimeout(r, ms))
async function rpc(method, params, tries = 6) {
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(20000) })
      if (r.status === 429) throw new Error('rate limited')
      if (!r.ok) throw new Error('HTTP ' + r.status)
      const j = await r.json()
      if (j.error) throw Object.assign(new Error(j.error.message + (j.error.data?.logs ? '\n' + j.error.data.logs.join('\n') : '')), { final: true })
      return j.result
    } catch (e) { if (e.final || t >= tries) throw e; await sleep(500 * 2 ** t) }
  }
}

// ed25519 keys in solana-keygen's file format: 64 numbers, a 32 byte seed followed by the 32 byte public key
function loadWallet(file) {
  const raw = Buffer.from(JSON.parse(readFileSync(file, 'utf8')))
  if (raw.length !== 64) throw new Error('Wallet file must hold 64 bytes: ' + file)
  const secret = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), raw.subarray(0, 32)]), format: 'der', type: 'pkcs8' })
  const pub = createPublicKey(secret).export({ format: 'der', type: 'spki' }).subarray(-32)
  if (!pub.equals(raw.subarray(32))) throw new Error('Wallet file is damaged: its public key does not match its seed: ' + file)
  return { pub, secret }
}
function newWallet(file) {
  const k = generateKeyPairSync('ed25519')
  const seed = k.privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32), pub = k.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32)
  writeFileSync(file, JSON.stringify([...seed, ...pub]), { mode: 0o600 })
}

const payer = loadWallet(KEY), program = unb58(PROGRAM)
const dir = join(homedir(), '.brainblox'); mkdirSync(dir, { recursive: true })
// the same ML-DSA-44 key that signed the Edgenet upload
const seedFile = join(dir, 'edgenet-mldsa-test-seed')
if (!existsSync(seedFile)) writeFileSync(seedFile, (await import('node:crypto')).randomBytes(32), { mode: 0o600 })
const mldsa = ml_dsa44.keygen(new Uint8Array(readFileSync(seedFile)))
// the account the program keeps the prepared ML-DSA key in
const keyFile = join(dir, `devnet-mldsa-key-account-${PROGRAM.slice(0, 8)}.json`)
if (!existsSync(keyFile)) newWallet(keyFile)
const keyAccount = loadWallet(keyFile)

const fd = openSync(model, 'r'), size = fstatSync(fd).size, total = Math.ceil(size / CHUNK)
const hash = createHash('sha256'), buf = Buffer.alloc(1 << 20)
for (let at = 0, n; (n = readSync(fd, buf, 0, buf.length, at)) > 0; at += n) hash.update(buf.subarray(0, n))
const sha = hash.digest('hex')
const piece = i => { const b = Buffer.alloc(Math.min(CHUNK, size - i * CHUNK)); readSync(fd, b, 0, b.length, i * CHUNK); return b }

const u8 = n => Buffer.from([n]), u16 = n => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b }
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b }, u64 = n => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b }
// v1 transaction (SIMD-0385). addresses must be ordered: writable signers, readonly signers, writable others, readonly others.
function v1({ signers, readonly, addresses, instructions, blockhash, cu, loaded = 1048576 }) {
  const msg = Buffer.concat([u8(129), u8(signers.length), u8(0), u8(readonly), u32(0b1100), blockhash,
    u8(instructions.length), u8(addresses.length), ...addresses, u32(cu), u32(loaded),
    ...instructions.map(ix => Buffer.concat([u8(ix.program), u8(ix.accounts.length), u16(ix.data.length)])),
    ...instructions.flatMap(ix => [Buffer.from(ix.accounts), ix.data])])
  const tx = Buffer.concat([msg, ...signers.map(s => sign(null, msg, s.secret))])
  if (tx.length > MAX_TX) throw new Error(`Transaction is ${tx.length} bytes (limit ${MAX_TX})`)
  return tx.toString('base64')
}
export function build(i, blockhash) {
  const p = piece(i), numbers = Buffer.concat([u32(i), u32(total)])
  const signed = Buffer.concat([LABEL, numbers, createHash('sha256').update(p).digest()])
  const sig = Buffer.from(ml_dsa44.sign(signed, mldsa.secretKey, { extraEntropy: false }))
  return v1({ signers: [payer], readonly: 2, addresses: [payer.pub, keyAccount.pub, program], blockhash, cu: 320000,
    instructions: [{ program: 2, accounts: [1], data: Buffer.concat([u8(1), LABEL, numbers, sig, p]) }] })
}

const newBlockhash = async () => unb58((await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }])).value.blockhash)
const send = tx => rpc('sendTransaction', [tx, { encoding: 'base64', skipPreflight: true, maxRetries: 3 }], 3)
const statuses = ids => rpc('getSignatureStatuses', [ids, { searchTransactionHistory: true }]).then(r => r.value)
const landed = s => s && !s.err && s.confirmationStatus !== 'processed'
async function confirm(id, what) {
  let s
  for (let n = 0; n < 60 && !landed(s); n++) { await sleep(1000); [s] = await statuses([id]); if (s?.err) throw new Error(what + ' was rejected: ' + JSON.stringify(s.err)) }
  if (!landed(s)) throw new Error(what + ' was not confirmed. tx ' + id)
}
async function readBack(id, i) {
  const r = await rpc('getTransaction', [id, { encoding: 'base64', commitment: 'confirmed', maxSupportedTransactionVersion: 1 }])
  return !!r && !r.meta?.err && Buffer.from(r.transaction[0], 'base64').includes(piece(i))
}

console.log(`File: ${(size / 1e6).toFixed(1)} MB, ${total} pieces of ${CHUNK} bytes, sha256 ${sha}`)
console.log(`Wallet: ${b58(payer.pub)}   Program: ${PROGRAM}   Network: ${RPC.replace(/\?.*/, "?…")}`)
console.log(`ML-DSA-44 key: sha256 ${createHash('sha256').update(mldsa.publicKey).digest('hex').slice(0, 16)}…   key account: ${b58(keyAccount.pub)}`)

const prog = (await rpc('getAccountInfo', [PROGRAM, { encoding: 'base64', commitment: 'confirmed' }])).value
if (!prog?.executable) throw new Error('Program ' + PROGRAM + ' is not deployed on this network yet.')

// one time: create the key account and register the ML-DSA key into it
let acct = (await rpc('getAccountInfo', [b58(keyAccount.pub), { encoding: 'base64', commitment: 'confirmed' }])).value
const isSet = a => a && Buffer.from(a.data[0], 'base64')[KEY_ACCOUNT_LEN - 8] === 1
if (!isSet(acct)) {
  const register = { program: 3, accounts: [1], data: Buffer.concat([u8(0), Buffer.from(mldsa.publicKey)]) }
  let tx
  if (!acct) {
    const rent = await rpc('getMinimumBalanceForRentExemption', [KEY_ACCOUNT_LEN])
    console.log(`Registering the ML-DSA key (key account rent ${(rent / 1e9).toFixed(4)} SOL)...`)
    const create = { program: 2, accounts: [0, 1], data: Buffer.concat([u32(0), u64(rent), u64(KEY_ACCOUNT_LEN), program]) }
    tx = v1({ signers: [payer, keyAccount], readonly: 2, addresses: [payer.pub, keyAccount.pub, SYSTEM, program], blockhash: await newBlockhash(), cu: 1400000, instructions: [create, register] })
  } else {
    console.log('Registering the ML-DSA key...')
    tx = v1({ signers: [payer], readonly: 1, addresses: [payer.pub, keyAccount.pub, program], blockhash: await newBlockhash(), cu: 1400000, instructions: [{ ...register, program: 2 }] })
  }
  const id = await rpc('sendTransaction', [tx, { encoding: 'base64', preflightCommitment: 'confirmed' }])
  await confirm(id, 'Key registration')
  if (!isSet((await rpc('getAccountInfo', [b58(keyAccount.pub), { encoding: 'base64', commitment: 'confirmed' }])).value)) throw new Error('Key registration landed but the key is not set. tx ' + id)
  console.log('ML-DSA key registered. tx ' + id)
}

const log = join(dir, `devnet-pq-upload-${sha.slice(0, 16)}-${PROGRAM.slice(0, 8)}.jsonl`), done = new Map()
if (existsSync(log)) for (const line of readFileSync(log, 'utf8').split('\n').filter(Boolean)) { const [i, id] = JSON.parse(line); done.set(i, id) }
const save = (i, id) => { done.set(i, id); appendFileSync(log, JSON.stringify([i, id]) + '\n') }

const need = (total - done.size) * 5000 + 2e7, have = (await rpc('getBalance', [b58(payer.pub), { commitment: 'confirmed' }])).value
console.log(`Balance ${(have / 1e9).toFixed(3)} SOL, needs about ${(need / 1e9).toFixed(3)} SOL`)
if (have < need) { console.error('Not enough devnet SOL. Get more at https://faucet.solana.com for the wallet above, then run again.'); process.exit(1) }

// one piece first: preflight shows the program's answer; then read it back
if (!done.has(0)) {
  console.log('Test: sending piece 1 (the program checks its ML-DSA signature) and reading it back...')
  const id = await rpc('sendTransaction', [build(0, await newBlockhash()), { encoding: 'base64', preflightCommitment: 'confirmed' }])
  await confirm(id, 'Piece 1')
  let ok = false
  for (let n = 0; n < 15 && !ok; n++) { await sleep(1000); ok = await readBack(id, 0).catch(e => { console.log('Read back: ' + e.message); return false }) }
  if (!ok) throw new Error('Piece 1 was confirmed but could not be read back. Nothing else was sent. tx ' + id)
  save(0, id); console.log('Test passed. tx ' + id)
  console.log('Explorer: https://explorer.solana.com/tx/' + id + '?cluster=devnet')
}

const queue = []
for (let i = 0; i < total; i++) if (!done.has(i)) queue.push(i)
let failedRounds = 0
const started = Date.now(), startCount = done.size
while (queue.length) {
  const batch = queue.splice(0, 100), blockhash = await newBlockhash(), sent = []
  for (const i of batch) {
    const at = Date.now()
    sent.push(send(build(i, blockhash)).then(id => [i, id], () => [i, null]))
    await sleep(Math.max(0, 1000 / RATE - (Date.now() - at)))
  }
  const answers = await Promise.all(sent)
  queue.push(...answers.filter(a => !a[1]).map(a => a[0]))
  let waiting = answers.filter(a => a[1]), confirmed = 0
  for (let n = 0; n < 30 && waiting.length; n++) {
    await sleep(1500)
    const st = await statuses(waiting.map(w => w[1]))
    waiting = waiting.filter(([i, id], k) => {
      if (st[k]?.err) throw new Error(`Piece ${i + 1} was rejected by the program: ${JSON.stringify(st[k].err)}. tx ${id}`)
      if (!landed(st[k])) return true
      save(i, id); confirmed++; return false
    })
  }
  queue.push(...waiting.map(w => w[0]))                     // not confirmed: send again with a fresh blockhash
  failedRounds = confirmed ? 0 : failedRounds + 1
  if (failedRounds >= 5) throw new Error('Nothing is confirming. The RPC may be limiting you; wait a bit or use --rpc with your own devnet RPC, then run again to resume.')
  const rate = (done.size - startCount) / ((Date.now() - started) / 1000)
  console.log(`${done.size}/${total} (${(100 * done.size / total).toFixed(1)}%)  about ${rate ? Math.ceil((total - done.size) / rate / 60) : '?'} min left`)
}

let good = 0
const sample = [...new Set([0, total - 1, ...Array.from({ length: 18 }, () => Math.floor(Math.random() * total))])]
for (const i of sample) { if (await readBack(done.get(i), i).catch(() => false)) good++; await sleep(300) }
closeSync(fd)
const manifest = 'txs-pq-devnet.json'                   // the website reads this file to rebuild the model from devnet
writeFileSync(manifest, JSON.stringify({ label: 'brainblox', network: 'https://api.devnet.solana.com', program: PROGRAM, keyAccount: b58(keyAccount.pub),
  mldsa44PublicKey: Buffer.from(mldsa.publicKey).toString('base64'), signed: 'brainblox | index u32 | total u32 | sha256(piece)',
  sha256: sha, size, pieceSize: CHUNK, signatureSize: SIG_LEN, pieces: Array.from({ length: total }, (_, i) => done.get(i)) }))
console.log(`Done. ${total} pieces, each ML-DSA-44 verified on chain. Spot check: ${good}/${sample.length} read back identical. Saved ${manifest}`)
