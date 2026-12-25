// Uploads Brainblox Q404-0.1 (q404.bin, 3.8 MB) to Solana mainnet as memo transactions, so anyone can
// rebuild it from the chain. Mainnet transactions are at most 1,232 bytes and take only ed25519 signatures, so:
//  - the model goes up in pieces of base64 text, one memo per transaction, paid and signed by your own wallet;
//  - authenticity comes from ML-DSA-44: a manifest (sha256, size, piece count) is signed with the same ML-DSA-44 key
//    that signed the Edgenet uploads, and the public key and signature are published in memos too.
// Your wallet file never leaves your computer and is only used to sign here. Nothing is sent before you type "yes".
//
// Usage: node tools/upload-q404-mainnet.mjs --key <wallet.json> [--rpc https://api.mainnet-beta.solana.com]
//          [--file q404.bin] [--name Q404-0.1] [--note "<text for the manifest>"] [--rate 4] [--priority <micro-lamports per CU>] [--dry]
// The same script puts a training dataset on chain (see tools/build-dataset.mjs):
//   node tools/upload-q404-mainnet.mjs --key <wallet.json> --file dataset/q404-data-0.2.jsonl --name q404-data-0.2 --note "merkle <root> | <n> examples"
// Resumable: finished pieces are kept in ~/.brainblox/q404-mainnet-<sha>.jsonl. At the end it writes
// q404-txs.json (every transaction id in order) next to the model.
import { createHash, createPrivateKey, createPublicKey, sign, randomBytes } from 'node:crypto'
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js'
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'

const args = process.argv.slice(2)
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args.splice(i, 2)[1] }
const flag = n => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true }
const RPC = opt('rpc', 'https://api.mainnet-beta.solana.com'), FILE = opt('file', 'q404.bin'), RATE = Number(opt('rate', 4))
const NAME = opt('name', 'Q404-0.1'), NOTE = opt('note', ''), SLUG = NAME === 'Q404-0.1' ? 'q404' : NAME.toLowerCase()
const PRIORITY = Number(opt('priority', 0)), KEY = opt('key', '')?.replace(/^~/, homedir()), DRY = flag('dry')
if (!DRY && !KEY) { console.error('Usage: node tools/upload-q404-mainnet.mjs --key <wallet.json> [--rpc …] [--priority N] [--dry]'); process.exit(1) }

const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const b58 = buf => { let n = BigInt('0x0' + Buffer.from(buf).toString('hex')), s = ''; while (n) { s = A[Number(n % 58n)] + s; n /= 58n } for (const b of buf) { if (b) break; s = '1' + s } return s }
const unb58 = s => { let n = 0n; for (const c of s) n = n * 58n + BigInt(A.indexOf(c)); return Buffer.from(n.toString(16).padStart(64, '0'), 'hex') }
const CU_LIMIT = 1_000_000
const MEMO = unb58('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'), BUDGET = unb58('ComputeBudget111111111111111111111111111111')
const sleep = ms => new Promise(r => setTimeout(r, ms))
async function rpc(method, params, tries = 6) {
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(20000) })
      if (r.status === 429) throw new Error('rate limited'); if (!r.ok) throw new Error('HTTP ' + r.status)
      const j = await r.json(); if (j.error) throw Object.assign(new Error(j.error.message), { final: true }); return j.result
    } catch (e) { if (e.final || t >= tries) throw e; await sleep(500 * 2 ** t) }
  }
}
function loadWallet(file) {
  const raw = Buffer.from(JSON.parse(readFileSync(file, 'utf8'))); if (raw.length !== 64) throw new Error('Wallet file must hold 64 bytes: ' + file)
  const secret = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), raw.subarray(0, 32)]), format: 'der', type: 'pkcs8' })
  const pub = createPublicKey(secret).export({ format: 'der', type: 'spki' }).subarray(-32)
  if (!pub.equals(raw.subarray(32))) throw new Error('Wallet file is damaged: ' + file)
  return { pub, secret }
}
const cu16 = n => n < 0x80 ? Buffer.from([n]) : Buffer.from([(n & 0x7f) | 0x80, n >> 7])   // compact-u16 (values < 16384)
// A legacy transaction: the payer signs; instructions are memos (and compute-budget ones when a priority fee is set).
function tx(payer, memos, blockhash) {
  // A long memo needs more than the default 200,000 compute units, so every transaction sets its own limit.
  const keys = [payer.pub, MEMO, BUDGET]
  const ixs = [[2, Buffer.concat([Buffer.from([2]), u32(CU_LIMIT * memos.length)])], ...(PRIORITY ? [[2, Buffer.concat([Buffer.from([3]), u64(PRIORITY)])]] : []),
    ...memos.map(m => [1, Buffer.from(m, 'utf8')])]
  const msg = Buffer.concat([Buffer.from([1, 0, keys.length - 1]), cu16(keys.length), ...keys, blockhash, cu16(ixs.length),
    ...ixs.map(([p, d]) => Buffer.concat([Buffer.from([p]), cu16(0), cu16(d.length), d]))])
  const out = Buffer.concat([cu16(1), sign(null, msg, payer.secret), msg])
  if (out.length > 1232) throw new Error(`transaction is ${out.length} bytes`)
  return out.toString('base64')
}
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b }, u64 = n => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b }

const data = readFileSync(FILE), sha = createHash('sha256').update(data).digest('hex')
const overhead = 1 + 64 + 3 + 1 + 32 * 3 + 32 + 1 + 8 + (PRIORITY ? 12 : 0) + 5 + 56
const B64 = Math.floor((1232 - overhead) / 4) * 4, CHUNK = B64 / 4 * 3
const pieces = []; for (let at = 0; at < data.length; at += CHUNK) pieces.push(data.subarray(at, at + CHUNK))
const total = pieces.length
const dir = join(homedir(), '.brainblox'); mkdirSync(dir, { recursive: true })
const seedFile = join(dir, 'edgenet-mldsa-test-seed')   // the ML-DSA-44 key that signed the Edgenet uploads
if (!existsSync(seedFile) && !DRY) writeFileSync(seedFile, randomBytes(32), { mode: 0o600 })
const mldsa = ml_dsa44.keygen(new Uint8Array(existsSync(seedFile) ? readFileSync(seedFile) : randomBytes(32)))   // a dry run with no key uses a throwaway one
const manifest = `brainblox ${NAME} | sha256 ${sha} | ${data.length} bytes | ${total} pieces | ${NOTE ? NOTE + ' | ' : ''}github.com/anontzi/brainblox`
const extra = []                                          // manifest, ML-DSA public key, ML-DSA signature
if (mldsa) {
  const sig = Buffer.from(ml_dsa44.sign(new TextEncoder().encode(manifest), mldsa.secretKey))
  const split = (tag, b) => { const s = b.toString('base64'), out = []; for (let i = 0; i < s.length; i += B64 - 40) out.push(s.slice(i, i + B64 - 40)); return out.map((p, i, a) => `brainblox ${NAME}|${tag}|${i + 1}/${a.length}|${p}`) }
  extra.push(`brainblox ${NAME}|manifest|${manifest}`, ...split('mldsa-pubkey', Buffer.from(mldsa.publicKey)), ...split('mldsa-sig', sig))
}
const memoOf = i => i < total ? `brainblox ${NAME}|${sha.slice(0, 16)}|${i}|${total}|${pieces[i].toString('base64')}` : extra[i - total]
const N = total + extra.length
const fee = N * (5000 + (PRIORITY ? Math.ceil(PRIORITY * CU_LIMIT / 1e6) : 0))
console.log(`${NAME}: ${FILE}, ${data.length.toLocaleString('en-US')} bytes, sha256 ${sha}`)
console.log(`Transactions: ${N.toLocaleString('en-US')} (${total} pieces of ${CHUNK} bytes + ${extra.length} for the ML-DSA manifest)`)
console.log(`Estimated fees: ${(fee / 1e9).toFixed(5)} SOL${PRIORITY ? ` (priority ${PRIORITY} µlamports/CU)` : ' (no priority fee)'}   Network: ${RPC.replace(/\?.*/, '?…')}`)
if (mldsa) console.log(`ML-DSA-44 key: sha256 ${createHash('sha256').update(mldsa.publicKey).digest('hex').slice(0, 16)}…`)
if (DRY) {   // build every transaction with a throwaway key to prove each one fits in 1,232 bytes
  const { generateKeyPairSync } = await import('node:crypto'), k = generateKeyPairSync('ed25519')
  const t = { pub: k.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32), secret: k.privateKey }
  let max = 0; for (let i = 0; i < N; i++) max = Math.max(max, Buffer.from(tx(t, [memoOf(i)], Buffer.alloc(32)), 'base64').length)
  if (process.env.DUMP_MEMOS) writeFileSync(process.env.DUMP_MEMOS, JSON.stringify([...Array(N).keys()].map(memoOf)))
  console.log(`Dry run: all ${N} transactions built, largest ${max} bytes (limit 1232). Nothing was sent.`); process.exit(0)
}

const payer = loadWallet(KEY)
const bal = await rpc('getBalance', [b58(payer.pub), { commitment: 'confirmed' }])
console.log(`Wallet: ${b58(payer.pub)}, balance ${(bal.value / 1e9).toFixed(4)} SOL`)
if (bal.value < fee * 1.2) { console.error('Not enough SOL for the fees (with a 20% margin).'); process.exit(1) }
const rl = createInterface({ input: process.stdin, output: process.stdout })
if ((await rl.question('This sends real mainnet transactions from that wallet. Type "yes" to start: ')).trim() !== 'yes') { console.log('Stopped. Nothing was sent.'); process.exit(0) }
rl.close()

const log = join(dir, `${SLUG}-mainnet-${sha.slice(0, 16)}.jsonl`), done = new Map()
if (existsSync(log)) for (const l of readFileSync(log, 'utf8').split('\n').filter(Boolean)) { const [i, id] = JSON.parse(l); done.set(i, id) }
let blockhash = null, bhAt = 0, lastErr = ''
const fresh = async () => { if (!blockhash || Date.now() - bhAt > 30000) { blockhash = unb58((await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }])).value.blockhash); bhAt = Date.now() } return blockhash }
const todo = [...Array(N).keys()].filter(i => !done.has(i))
console.log(`${done.size} already on chain, ${todo.length} to send.`)
while (todo.length) {
  const batch = todo.splice(0, 20), sent = []
  for (const i of batch) {
    const id = await rpc('sendTransaction', [tx(payer, [memoOf(i)], await fresh()), { encoding: 'base64', skipPreflight: true, maxRetries: 3 }], 3).catch(e => { lastErr = e.message; return null })
    if (id) sent.push([i, id]); else todo.push(i)
    await sleep(1000 / RATE)
  }
  await sleep(4000)
  const st = sent.length ? (await rpc('getSignatureStatuses', [sent.map(s => s[1]), { searchTransactionHistory: true }])).value : []
  sent.forEach(([i, id], k) => { const s = st[k]; if (s && !s.err && s.confirmationStatus !== 'processed') { done.set(i, id); appendFileSync(log, JSON.stringify([i, id]) + '\n') } else { if (s?.err) lastErr = JSON.stringify(s.err); todo.push(i) } })
  process.stdout.write(`\r${done.size}/${N} on chain${lastErr ? `  (last error: ${lastErr.slice(0, 120)})` : ''}`); lastErr = ''
}
const ids = [...Array(N).keys()].map(i => done.get(i))
writeFileSync(FILE.replace(/\.[^./]+$/, '') + '-txs.json', JSON.stringify({ sha256: sha, size: data.length, pieces: total, manifest, txs: ids }, null, 1) + '\n')
console.log(`\nDone. Every transaction id is in ${FILE.replace(/\.[^./]+$/, '')}-txs.json; the manifest is tx ${ids[total]}`)
