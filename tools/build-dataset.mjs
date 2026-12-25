// Builds the training dataset for the next Brainblox Q404 from the examples players sent with Teach Q404 (teach.js).
// It reads every "brainblox teach v1" memo on the Teach board on Solana Edgenet (TEACH_BOARD in edgenet.js), finds who signed each one (their ML-DSA-44
// address), and keeps the examples that pass the rules:
//  - check() from teach.js: a real sentence, known tokens and chains, no amount (players teach language, not numbers), addresses removed;
//  - the same sentence once (the first one sent counts, case does not matter);
//  - at most 30 examples per player per day (UTC), the same limit as the game.
// Output, in dataset/:
//  q404-data-<version>.jsonl   one example per line, in the order they were sent
//  q404-data-<version>.json    manifest: count, sha256 of the .jsonl, merkle root of its lines, rules, sources
// The merkle root lets any player prove their example is in the dataset (node tools/build-dataset.mjs --proof <tx>).
// Then put it on Solana mainnet with tools/upload-q404-mainnet.mjs (the command is printed at the end).
//
// Usage: node tools/build-dataset.mjs --version 0.2 [--rpc <edgenet rpc>] [--from examples.jsonl] [--proof <tx id>]
//   --from reads examples from a local file instead of the chain (lines of { player, tx, t, ex }), for tests.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { parseTeach, check, clean, DAILY } from '../teach.js'
import { readBoard, signerOf } from '../rewards.js'
import { TEACH_BOARD } from '../edgenet.js'

const args = process.argv.slice(2)
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args.splice(i, 2)[1] }
const VERSION = opt('version', ''), RPC = opt('rpc', undefined), FROM = opt('from', ''), PROOF = opt('proof', ''), OUT = opt('out', 'dataset')
if (!VERSION) { console.error('Usage: node tools/build-dataset.mjs --version 0.2 [--rpc …] [--from examples.jsonl] [--proof <tx>]'); process.exit(1) }
const sha = b => createHash('sha256').update(b).digest()

// A merkle tree over the dataset lines: leaf = sha256(line), parent = sha256(left || right), an odd node goes up as is.
export function merkle(lines) {
  let level = lines.map(l => sha(Buffer.from(l, 'utf8'))); const levels = [level]
  while (level.length > 1) {
    const up = []; for (let i = 0; i < level.length; i += 2) up.push(i + 1 < level.length ? sha(Buffer.concat([level[i], level[i + 1]])) : level[i])
    levels.push(level = up)
  }
  return { root: (level[0] || sha(Buffer.alloc(0))).toString('hex'), levels }
}
export function proof(levels, i) {
  const out = []
  for (const lv of levels.slice(0, -1)) { const j = i ^ 1; if (j < lv.length) out.push({ side: j < i ? 'left' : 'right', hash: lv[j].toString('hex') }); i >>= 1 }
  return out
}

// Every example sent, oldest first: [{ player, tx, t, ex }]
async function sent() {
  if (FROM) return readFileSync(FROM, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
  const out = [], board = await readBoard(RPC, TEACH_BOARD)
  for (const e of board) {
    const ex = parseTeach(e.memo); if (!ex) continue
    const player = await signerOf(e.sig, RPC); if (player) out.push({ player, tx: e.sig, t: e.t, ex })
    process.stdout.write(`\r${out.length} examples read`)
  }
  process.stdout.write('\n'); return out
}

const all = await sent(), seen = new Set(), perDay = new Map(), dropped = {}, kept = []
const drop = why => { dropped[why] = (dropped[why] || 0) + 1 }
for (const { player, tx, t, ex } of all) {
  const bad = check(ex); if (bad) { drop(bad); continue }
  const k = ex.t.toLowerCase(); if (seen.has(k)) { drop('Same sentence sent before.'); continue }
  const day = `${player}|${new Date(t).toISOString().slice(0, 10)}`, n = perDay.get(day) || 0
  if (n >= DAILY) { drop(`More than ${DAILY} from one player in a day.`); continue }
  seen.add(k); perDay.set(day, n + 1)
  const row = { t: ex.t, i: ex.i }
  if (ex.i === 'swap') Object.assign(row, { f: ex.f, ...(ex.fc ? { fc: ex.fc } : {}), to: ex.to, ...(ex.tc ? { tc: ex.tc } : {}) })
  Object.assign(row, { ok: !!ex.ok, player, tx })
  kept.push(JSON.stringify(row))
}
const lines = kept, body = lines.join('\n') + (lines.length ? '\n' : ''), { root, levels } = merkle(lines)

if (PROOF) {
  const i = lines.findIndex(l => JSON.parse(l).tx === PROOF)
  if (i < 0) { console.error('That transaction is not in the dataset.'); process.exit(1) }
  console.log(JSON.stringify({ line: lines[i], index: i, root, proof: proof(levels, i) }, null, 1)); process.exit(0)
}
mkdirSync(OUT, { recursive: true })
const file = join(OUT, `q404-data-${VERSION}.jsonl`), digest = sha(Buffer.from(body, 'utf8')).toString('hex')
writeFileSync(file, body)
const players = new Set(lines.map(l => JSON.parse(l).player)).size
const manifest = {
  name: `q404-data-${VERSION}`, model: `Brainblox Q404-${VERSION}`, examples: lines.length, players,
  swaps: lines.filter(l => JSON.parse(l).i === 'swap').length, fixed: lines.filter(l => !JSON.parse(l).ok).length,
  sha256: digest, merkleRoot: root, merkle: 'leaf = sha256(line without newline); parent = sha256(left || right); an odd node goes up as is',
  rules: ['check() in teach.js', 'one copy of each sentence (first sent wins, case-insensitive)', `at most ${DAILY} per player per UTC day`],
  sent: all.length, dropped, source: FROM ? `local file ${FROM}` : 'Solana Edgenet, memos "brainblox teach v1" on the Brainblox Teach board', built: new Date().toISOString(),
}
writeFileSync(join(OUT, `q404-data-${VERSION}.json`), JSON.stringify(manifest, null, 1) + '\n')
console.log(`${lines.length} examples from ${players} players kept (${all.length} sent). sha256 ${digest}`)
console.log(`merkle root ${root}`)
if (Object.keys(dropped).length) console.log('dropped:', dropped)
console.log(`\nTo put it on Solana mainnet:\n  node tools/upload-q404-mainnet.mjs --key <wallet.json> --file ${file} --name q404-data-${VERSION} --note "merkle ${root} | ${lines.length} examples"`)
