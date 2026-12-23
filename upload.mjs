// Uploads a whole model file to Solana Edgenet (a temporary test cluster), one piece per post-quantum transaction:
// v2 format (SIMD-0759), signed only with ML-DSA-44 (FIPS 204).
// Every piece is labelled "brainblox" + its number; dropping the label gives the original bytes back.
// Usage: node upload.mjs <model.gguf> [--rate 30] [--rpc https://edgenet.solana.com] [--name Qwen3.5-0.8B] [--out txs.json]
// The Lite model for phones: node upload.mjs SmolLM2-135M-Instruct-Q4_K_M.gguf --name SmolLM2-135M --out txs-lite.json
import { createHash, randomBytes } from 'node:crypto'
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js'
import { openSync, readSync, closeSync, fstatSync, readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const args = process.argv.slice(2)
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args.splice(i, 2)[1] }
const RPC = opt('rpc', 'https://edgenet.solana.com'), RATE = Number(opt('rate', 30)), NAME = opt('name', 'Qwen3.5-0.8B'), OUT = opt('out', 'txs.json'), model = args[0]
if (!model || !(RATE > 0)) { console.error('Usage: node upload.mjs <model.gguf> [--rate 30]'); process.exit(1) }

const LABEL = Buffer.from('brainblox'), CHUNK = 4096          // with the memo and a 3,734 byte signature entry the transaction stays under 8192 bytes
const MEMO_PROGRAM = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', SOURCE = 'github.com/anontzi/brainblox'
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
      if (!r.ok) throw new Error('HTTP ' + r.status)
      const j = await r.json()
      if (j.error) throw Object.assign(new Error(j.error.message), { final: true })
      return j.result
    } catch (e) { if (e.final || t >= tries) throw e; await sleep(500 * 2 ** t) }
  }
}

// a throwaway key for test SOL only, never a real wallet
const dir = join(homedir(), '.brainblox'); mkdirSync(dir, { recursive: true })
const seedFile = join(dir, 'edgenet-mldsa-test-seed')
if (!existsSync(seedFile)) writeFileSync(seedFile, randomBytes(32), { mode: 0o600 })
const keys = ml_dsa44.keygen(new Uint8Array(readFileSync(seedFile)))

// The signer's address is a System Program derived address of the public key; it must not be an ed25519 point.
const P = 2n ** 255n - 19n
const mod = n => ((n % P) + P) % P
const pow = (x, e) => { let r = 1n; for (x = mod(x); e; e >>= 1n, x = x * x % P) if (e & 1n) r = r * x % P; return r }
const D = mod(-121665n * pow(121666n, P - 2n))
function onCurve(bytes) {
  let y = BigInt('0x' + Buffer.from(bytes).reverse().toString('hex')) & ((1n << 255n) - 1n)
  const u = mod(y * y - 1n), v = mod(D * y * y + 1n), x2 = u * pow(v, P - 2n) % P
  return x2 === 0n || pow(x2, (P - 1n) / 2n) === 1n
}
function address(publicKey) {
  const keyHash = createHash('sha256').update(publicKey).digest()
  for (let bump = 255; bump >= 0; bump--) {
    const a = createHash('sha256').update('typed-signer').update(Buffer.from([1])).update(keyHash)
      .update(Buffer.from([bump])).update(Buffer.alloc(32)).update('ProgramDerivedAddress').digest()
    if (!onCurve(a)) return { pub: a, bump }
  }
}
const { pub, bump } = address(keys.publicKey)

const fd = openSync(model, 'r'), size = fstatSync(fd).size, total = Math.ceil(size / CHUNK)
const hash = createHash('sha256'), buf = Buffer.alloc(1 << 20)
for (let at = 0, n; (n = readSync(fd, buf, 0, buf.length, at)) > 0; at += n) hash.update(buf.subarray(0, n))
const sha = hash.digest('hex')
const piece = i => { const b = Buffer.alloc(Math.min(CHUNK, size - i * CHUNK)); readSync(fd, b, 0, b.length, i * CHUNK); return b }

function build(i, blockhash) {
  const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b }
  const transferZero = Buffer.alloc(12); transferZero.writeUInt32LE(2)       // System Program: send 0 lamports to myself
  const data = Buffer.concat([transferZero, LABEL, u32(i), u32(total), piece(i)])
  // a readable memo next to the data, so the explorer shows what this transaction is
  const memo = Buffer.from(`brainblox | ${NAME} piece ${i + 1}/${total} | ML-DSA-44 | ${SOURCE}`)
  const u16 = n => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b }
  const msg = Buffer.concat([Buffer.from([130, 1, 0, 2]), u32(0b1100), blockhash, Buffer.from([2, 3]), pub, Buffer.alloc(32), unb58(MEMO_PROGRAM),
    u32(50000), u32(1048576), Buffer.from([1, 2]), u16(data.length), Buffer.from([2, 0]), u16(memo.length), Buffer.from([0, 0]), data, memo])
  const sig = ml_dsa44.sign(msg, keys.secretKey, { context: pub, extraEntropy: false })
  return Buffer.concat([msg, Buffer.from([1, bump]), keys.publicKey, sig]).toString('base64')
}
const newBlockhash = async () => unb58((await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }])).value.blockhash)
const send = tx => rpc('sendTransaction', [tx, { encoding: 'base64', skipPreflight: true, maxRetries: 3 }])
const statuses = ids => rpc('getSignatureStatuses', [ids, { searchTransactionHistory: true }]).then(r => r.value)
const landed = s => s && !s.err && s.confirmationStatus !== 'processed'
async function readBack(id, i) {
  const r = await rpc('getTransaction', [id, { encoding: 'base64', commitment: 'confirmed', maxSupportedTransactionVersion: 2 }])
  return !!r && Buffer.from(r.transaction[0], 'base64').includes(piece(i))
}

const log = join(dir, `upload-memo-${sha.slice(0, 16)}.jsonl`), done = new Map()
if (existsSync(log)) for (const line of readFileSync(log, 'utf8').split('\n').filter(Boolean)) { const [i, id] = JSON.parse(line); done.set(i, id) }
const save = (i, id) => { done.set(i, id); appendFileSync(log, JSON.stringify([i, id]) + '\n') }

console.log(`File: ${(size / 1e6).toFixed(1)} MB, ${total} pieces, sha256 ${sha}`)
console.log(`Test key: ${b58(pub)}   Network: ${RPC}`)
const need = (total - done.size) * 10000 + 1e9
if ((await rpc('getBalance', [b58(pub)])).value < need) {
  console.log('Asking the faucet for free test SOL...')
  await rpc('requestAirdrop', [b58(pub), Math.ceil(need / 1e9) * 1e9])
  for (let t = 0; (await rpc('getBalance', [b58(pub)])).value < need; t++) {
    if (t > 60) throw new Error('Faucet did not pay. Get SOL at ' + RPC + ' for the test key above, then run again.')
    await sleep(1000)
  }
}

// one piece first: if the network does not keep it exactly, stop before sending the rest
if (!done.has(0)) {
  console.log('Test: sending piece 1 and reading it back...')
  const id = await send(build(0, await newBlockhash()))
  let s
  for (let n = 0; n < 40 && !landed(s); n++) { await sleep(1000); [s] = await statuses([id]); if (s?.err) throw new Error('Rejected: ' + JSON.stringify(s.err)) }
  if (!landed(s)) throw new Error('Piece 1 was not confirmed. Nothing else was sent.')
  let ok = false
  for (let n = 0; n < 15 && !ok; n++) { await sleep(1000); ok = await readBack(id, 0) }
  if (!ok) throw new Error('Piece 1 was confirmed but could not be read back. Nothing else was sent.')
  save(0, id); console.log('Test passed. tx ' + id)
}

const queue = []
for (let i = 0; i < total; i++) if (!done.has(i)) queue.push(i)
let failedRounds = 0
const started = Date.now(), startCount = done.size
while (queue.length) {
  const batch = queue.splice(0, 200), blockhash = await newBlockhash(), sent = []
  for (const i of batch) {
    const at = Date.now()
    sent.push(send(build(i, blockhash)).then(id => [i, id], () => [i, null]))
    await sleep(Math.max(0, 1000 / RATE - (Date.now() - at)))
  }
  const answers = await Promise.all(sent)
  queue.push(...answers.filter(a => !a[1]).map(a => a[0]))
  let waiting = answers.filter(a => a[1]), confirmed = 0
  for (let n = 0; n < 30 && waiting.length; n++) {
    await sleep(1000)
    const st = await statuses(waiting.map(w => w[1]))
    waiting = waiting.filter(([i, id], k) => { if (!landed(st[k])) return true; save(i, id); confirmed++; return false })
  }
  queue.push(...waiting.map(w => w[0]))                     // not confirmed: send again with a fresh blockhash
  failedRounds = confirmed ? 0 : failedRounds + 1
  if (failedRounds >= 5) throw new Error('Nothing is confirming. The cluster may be down or closed. Run again to resume.')
  const rate = (done.size - startCount) / ((Date.now() - started) / 1000)
  console.log(`${done.size}/${total} (${(100 * done.size / total).toFixed(1)}%)  about ${rate ? Math.ceil((total - done.size) / rate / 60) : '?'} min left`)
}

let good = 0
const sample = [...new Set([0, total - 1, ...Array.from({ length: 18 }, () => Math.floor(Math.random() * total))])]
for (const i of sample) { if (await readBack(done.get(i), i)) good++; await sleep(200) }
closeSync(fd)
const manifest = OUT                                 // the website reads this file to rebuild the model
writeFileSync(manifest, JSON.stringify({ label: 'brainblox', model: NAME, network: RPC, sha256: sha, size, pieceSize: CHUNK, pieces: Array.from({ length: total }, (_, i) => done.get(i)) }))
console.log(`Done. ${total} pieces confirmed. Spot check: ${good}/${sample.length} read back identical. Signatures saved in ${manifest}`)
