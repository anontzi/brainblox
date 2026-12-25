// Rewards for players who bound a wallet (rewards.js). Run by the Brainblox team; anyone can run it to check the numbers.
//
//   node rewards.mjs snapshot [--rpc <mainnet rpc>]          keep running: one snapshot at a random moment in every 4 hours
//   node rewards.mjs snapshot --once [--rpc …]             for a scheduled job that runs every hour (GitHub Actions):
//                                                          it takes this slot's snapshot at one of its hours, drawn at random
//                                                          (--force: take it now, when run by hand; still one per slot)
//   node rewards.mjs compute --pool <SOL> [--dry] [--rpc …]  when the pool is filled: who gets what, written to rewards/
//   node rewards.mjs paid <n>                                after sending: clears what was paid from the pending ledger
//
// There are no fixed periods. Snapshots of the $BBLX held by every bound wallet run all the time, and each time the team
// fills the pool, compute splits it over everything since the last time:
//   score = √(XP synced since the last fill) × √(average $BBLX held over the snapshots since the last fill)
// Each player's share of the pool is their score over the sum of all scores. A wallet counts 0 at snapshots taken
// before its binding, and 0 once it holds nothing, so selling stops what comes next but keeps what was already earned:
// the snapshots taken while it held still count at the next fill. Amounts under 0.01 SOL wait in the ledger and are
// added to the next fill; nothing expires. Rewards are sent to the bound wallets; there is nothing to claim.
// The snapshot times are drawn at random and written only as each one is taken, and fills are not announced, so neither
// can be known in advance.
// Every run first copies new board memos into archive/board.jsonl (tools/archive-board.mjs) and then reads the archive:
// after an Edgenet reset the first binding of a wallet still wins, and XP synced again is not counted twice.
import { settle, parseBind } from './rewards.js'
import { update, entries } from './tools/archive-board.mjs'   // history comes from the board archive, so an Edgenet reset changes nothing
import { mkdirSync, appendFileSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const MINT = 'FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump'          // $BBLX
const START = Date.UTC(2026, 11, 25), SLOT = 4 * 3600e3, MIN_PAY = 0.01   // START: the first fill counts from here
const args = process.argv.slice(2)
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args.splice(i, 2)[1] }
const MAINNET = opt('rpc', 'https://api.mainnet-beta.solana.com'), POOL = Number(opt('pool', NaN)), DRY = args.includes('--dry'), ONCE = args.includes('--once'), FORCE = args.includes('--force'), cmd = args[0]
const DIR = 'rewards'; mkdirSync(DIR, { recursive: true })
const SNAPS_FILE = join(DIR, 'snapshots.jsonl'), FILLS = join(DIR, 'fills.json'), LEDGER = join(DIR, 'pending.json')
const lines = f => existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []
const json = (f, d) => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : d
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function mainnet(method, params) {
  for (let i = 0; ; i++) {
    try {
      const j = await (await fetch(MAINNET, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()
      if (j.error) throw new Error(j.error.message); return j.result
    } catch (e) { if (i >= 4) throw e; await sleep(1000 * 2 ** i) }
  }
}
const held = async wallet => (await mainnet('getTokenAccountsByOwner', [wallet, { mint: MINT }, { encoding: 'jsonParsed' }])).value
  .reduce((a, x) => a + Number(x.account.data.parsed.info.tokenAmount.uiAmountString || 0), 0)

// Bound wallets as of now: player -> { wallet, t } (rules in rewards.js). A wallet can also be claimed from itself on
// mainnet: a transaction signed by the wallet with the memo "brainblox bind <ML-DSA address>" gives it to that player,
// over any binding on Edgenet (for when someone else bound your wallet first).
async function claimOf(wallet) {
  const sigs = await mainnet('getSignaturesForAddress', [wallet, { limit: 100 }]).catch(() => [])
  for (const s of sigs.reverse()) {
    const player = (String(s.memo || '').match(/brainblox bind ([1-9A-HJ-NP-Za-km-z]{32,44})\b/) || [])[1]
    if (!player || s.err) continue
    const tx = await mainnet('getTransaction', [s.signature, { encoding: 'json', maxSupportedTransactionVersion: 0 }]).catch(() => null)
    if (tx?.transaction?.message?.accountKeys?.[0] === wallet) return { player, t: (s.blockTime || 0) * 1000, tx: s.signature }
  }
  return null
}
async function bound() {
  const binds = []
  await update()
  for (const e of entries('xp')) { const wallet = parseBind(e.memo); if (wallet) binds.push({ player: e.player, wallet, tx: e.sig, t: e.t }) }
  const out = settle(binds)
  for (const wallet of new Set(binds.map(b => b.wallet))) {
    const c = await claimOf(wallet); if (!c) continue
    for (const [p, b] of out) if (b.wallet === wallet || p === c.player) out.delete(p)
    out.set(c.player, { player: c.player, wallet, tx: c.tx, t: c.t })
  }
  return out
}

async function take() {
  const b = await bound(), balances = {}
  for (const [player, { wallet, t }] of b) balances[player] = { wallet, bound: t, held: await held(wallet) }
  appendFileSync(SNAPS_FILE, JSON.stringify({ t: Date.now(), balances }) + '\n')
  console.log(`snapshot ${new Date().toISOString()}: ${b.size} bound wallet${b.size === 1 ? '' : 's'}`)
}
// One hourly run of a scheduled job. Each 4-hour slot gets exactly one snapshot: a run takes it with chance 1 in (runs
// left in the slot), so each hour is equally likely, and then waits a random 0-40 minutes, so the minute is random too.
// Nothing is written ahead, so nobody can know the moment before it happens. Exported for the tests.
export async function snapshotOnce(now = Date.now(), rnd = Math.random, wait = sleep) {
  const slot = Math.floor((now - START) / SLOT), end = START + (slot + 1) * SLOT
  const last = lines(SNAPS_FILE).at(-1)
  if (last && last.t >= START + slot * SLOT) { console.log('This slot already has its snapshot.'); return 'done' }
  const left = Math.max(1, Math.ceil((end - now) / 3600e3))
  if (FORCE) { await take(); return 'taken' }   // run by hand from the Actions tab: this slot's snapshot now, still one per slot
  if (rnd() * left >= 1) { console.log(`Not this hour (${left} runs left in the slot).`); return 'skip' }
  await wait(Math.floor(rnd() * 40 * 60e3))
  await take(); return 'taken'
}
async function snapshot() {
  for (;;) {
    const slot = Math.floor((Date.now() - START) / SLOT), at = START + (slot + Math.random()) * SLOT   // one random moment in this 4-hour slot
    const last = lines(SNAPS_FILE).at(-1)
    if (last && last.t >= START + slot * SLOT) { await sleep(START + (slot + 1) * SLOT - Date.now() + 1000); continue }   // this slot is done
    if (at > Date.now()) await sleep(at - Date.now())
    try { await take() } catch (e) { console.log('snapshot failed, trying again in a minute:', e.message); await sleep(60e3) }
  }
}

// Splits a pool over everything since the last fill. Exported for the tests.
export async function compute(pool = POOL, now = Date.now()) {
  if (!(pool >= 0)) throw new Error('Give the SOL you put in the pool: --pool <SOL>')
  const fills = json(FILLS, []), from = fills.at(-1)?.to ?? START, n = fills.length
  const snaps = lines(SNAPS_FILE).filter(x => x.t > from && x.t <= now)
  if (!snaps.length) throw new Error(`No snapshots since the last fill (${new Date(from).toISOString()})`)
  // XP synced since the last fill: the player's highest total synced before now, minus the highest before the last fill.
  await update()
  const before = new Map(), atEnd = new Map()
  for (const x of entries('xp')) {
    const xp = Number(x.memo.match(/brainblox xp \| total (\d+)/)?.[1]); if (!Number.isFinite(xp) || x.t >= now) continue
    if (x.t < from) before.set(x.player, Math.max(before.get(x.player) || 0, xp))
    atEnd.set(x.player, Math.max(atEnd.get(x.player) || 0, xp))
  }
  const players = new Set(snaps.flatMap(x => Object.keys(x.balances))), rows = []
  for (const player of players) {
    const last = snaps.map(x => x.balances[player]).filter(Boolean).at(-1)
    const hold = snaps.reduce((a, x) => { const b = x.balances[player]; return a + (b && b.bound <= x.t ? b.held : 0) }, 0) / snaps.length
    const xp = Math.max(0, (atEnd.get(player) || 0) - (before.get(player) || 0))
    rows.push({ player, wallet: last.wallet, xp, hold: +hold.toFixed(6), score: Math.sqrt(xp) * Math.sqrt(hold) })
  }
  const total = rows.reduce((a, r) => a + r.score, 0), ledger = json(LEDGER, {})
  const poolLamports = Math.round(pool * 1e9)
  for (const r of rows) {
    r.share = total ? r.score / total : 0
    r.reward = Math.floor(poolLamports * r.share) / 1e9   // rounded down to whole lamports, so a fill never pays more than the pool
    r.due = +((ledger[r.wallet] || 0) + r.reward).toFixed(9)
    r.payNow = r.due >= MIN_PAY
    ledger[r.wallet] = r.due
  }
  rows.sort((a, b) => b.score - a.score)
  const out = { fill: n, from: new Date(from).toISOString(), to: new Date(now).toISOString(), pool, snapshots: snaps.map(x => new Date(x.t).toISOString()), rows }
  console.log(`Fill ${n}: ${pool} SOL over ${new Date(from).toISOString()} to ${new Date(now).toISOString()}, ${snaps.length} snapshots, ${rows.length} player${rows.length === 1 ? '' : 's'}${DRY ? ' (dry run, nothing saved)' : ''}`)
  for (const r of rows) console.log(`  ${r.wallet}  xp ${r.xp}  hold ${r.hold}  share ${(r.share * 100).toFixed(2)}%  due ${r.due} SOL${r.payNow ? '  PAY' : '  (waits)'}`)
  if (DRY) return out
  writeFileSync(join(DIR, `fill-${n}.json`), JSON.stringify(out, null, 1))
  writeFileSync(join(DIR, `fill-${n}.csv`), 'wallet,player,xp,avg_bblx,score,share,reward_sol,due_sol,pay_now\n' + rows.map(r => [r.wallet, r.player, r.xp, r.hold, r.score.toFixed(4), (r.share * 100).toFixed(4) + '%', r.reward, r.due, r.payNow].join(',')).join('\n') + '\n')
  writeFileSync(LEDGER, JSON.stringify(ledger, null, 1))
  writeFileSync(FILLS, JSON.stringify([...fills, { n, from, to: now, pool }], null, 1))
  console.log(`Written: ${DIR}/fill-${n}.json and .csv. Publish them, send the PAY lines to their wallets, then run: node rewards.mjs paid ${n}`)
  return out
}

function paid(n) {
  const out = JSON.parse(readFileSync(join(DIR, `fill-${n}.json`), 'utf8')), ledger = json(LEDGER, {})
  for (const r of out.rows) if (r.payNow) ledger[r.wallet] = 0
  writeFileSync(LEDGER, JSON.stringify(ledger, null, 1)); console.log('Ledger updated: paid wallets are back to 0.')
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (cmd === 'snapshot') ONCE ? await snapshotOnce() : await snapshot()
  else if (cmd === 'compute') await compute()
  else if (cmd === 'paid') paid(Number(args[1]))
  else console.log('Usage: node rewards.mjs snapshot [--once] | compute --pool <SOL> [--dry] | paid <n>')
}
