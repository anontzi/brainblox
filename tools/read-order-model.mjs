// Rebuilds the Brainblox order model from Solana mainnet and checks it: every piece, the sha256 in the manifest, and the
// ML-DSA-44 signature over the manifest. Needs order-model-txs.json (written by upload-order-model-mainnet.mjs).
// Usage: node tools/read-order-model.mjs [order-model-txs.json] [--rpc https://api.mainnet-beta.solana.com] [--out order-model.bin]
import { createHash } from 'node:crypto'
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js'
import { readFileSync, writeFileSync } from 'node:fs'

const args = process.argv.slice(2)
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args.splice(i, 2)[1] }
const RPC = opt('rpc', 'https://api.mainnet-beta.solana.com'), OUT = opt('out', 'order-model-from-chain.bin')
const sleep = ms => new Promise(r => setTimeout(r, ms))
async function rpc(method, params, tries = 6) {
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
      const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result
    } catch (e) { if (t >= tries) throw e; await sleep(400 * 2 ** t) }
  }
}
// The memo text of a transaction, from its log ("Program log: Memo (len N): "...")
export function memoOf(txResult) {
  const line = (txResult?.meta?.logMessages || []).find(l => l.startsWith('Program log: Memo'))
  return line ? JSON.parse(line.slice(line.indexOf(': "') + 2)) : null
}
export function assemble(memos, expect) {
  const pieces = [], parts = { 'mldsa-pubkey': [], 'mldsa-sig': [] }; let manifest = null
  for (const m of memos) {
    const f = m.split('|')
    if (f[1] === 'manifest') manifest = f.slice(2).join('|')
    else if (parts[f[1]]) { const [k] = f[2].split('/'); parts[f[1]][k - 1] = f[3] }
    else pieces[Number(f[2])] = Buffer.from(f[4], 'base64')
  }
  const data = Buffer.concat(pieces.slice(0, expect.pieces)), sha = createHash('sha256').update(data).digest('hex')
  const pub = Buffer.from(parts['mldsa-pubkey'].join(''), 'base64'), sig = Buffer.from(parts['mldsa-sig'].join(''), 'base64')
  const signed = !!manifest && ml_dsa44.verify(sig, new TextEncoder().encode(manifest), pub)
  return { data, sha, manifest, signed, shaOk: sha === expect.sha256 && manifest?.includes(sha), pubSha: createHash('sha256').update(pub).digest('hex') }
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const list = JSON.parse(readFileSync(args[0] || 'order-model-txs.json', 'utf8'))
  const memos = []
  for (const [i, id] of list.txs.entries()) {
    memos.push(memoOf(await rpc('getTransaction', [id, { encoding: 'json', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }])))
    process.stdout.write(`\r${i + 1}/${list.txs.length} read`)
  }
  const r = assemble(memos, list)
  console.log(`\nsha256 ${r.sha} ${r.shaOk ? 'matches the manifest ✓' : 'DOES NOT match ✗'}`)
  console.log(`ML-DSA-44 signature over the manifest: ${r.signed ? 'verified ✓' : 'FAILED ✗'} (key sha256 ${r.pubSha.slice(0, 16)}…)`)
  if (r.shaOk && r.signed) { writeFileSync(OUT, r.data); console.log('Written to ' + OUT) } else process.exit(1)
}
