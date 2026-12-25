// Rewards for players who bound a wallet (rewards.js). Run by the Brainblox team; anyone can run it to check the numbers.
//
//   node rewards.mjs snapshot [--rpc <mainnet rpc>]          keep running: takes the 12 random snapshots of each period
//   node rewards.mjs compute <period> --pool <SOL> [--rpc …]  after a period ends: who gets what, written to rewards/
//   node rewards.mjs paid <period>                            after sending: clears what was paid from the pending ledger
//
// A period is 48 hours, starting at 00:00 UTC (07:00 in Jakarta). Period 0 starts on 2026-12-25.
// Score for a period = √(XP synced in the period) × √(average $BBLX held at its snapshots). Each player's share of the
// pool is their score over the sum of all scores. A wallet bound during a period counts 0 at the snapshots before its
// binding, so it gets part of that period and all of the next ones. Amounts under 0.01 SOL wait in the ledger and are
// added to the next period. The snapshot times are drawn at random when a period starts and written to its file only
// as each snapshot is taken, so they cannot be known in advance.
// Every run first copies new board memos into archive/board.jsonl (tools/archive-board.mjs) and then reads the archive:
// after an Edgenet reset the first binding of a wallet still wins, and XP synced again is not counted twice.
import { settle, parseBind } from './rewards.js'
import { update, entries } from './tools/archive-board.mjs'   // history comes from the board archive, so an Edgenet reset changes nothing
import { mkdirSync, appendFileSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const MINT = 'FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump'          // $BBLX
const START = Date.UTC(2026, 11, 25), PERIOD = 48 * 3600e3, SNAPS = 12, MIN_PAY = 0.01
const args = process.argv.slice(2)
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args.splice(i, 2)[1] }
const MAINNET = opt('rpc', 'https://api.mainnet-beta.solana.com'), POOL = Number(opt('pool', NaN)), cmd = args[0]
const DIR = 'rewards'; mkdirSync(DIR, { recursive: true })
const periodOf = t => Math.floor((t - START) / PERIOD), startOf = p => START + p * PERIOD
const file = p => join(DIR, `period-${p}-snapshots.jsonl`), lines = f => existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []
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

async function snapshot() {
  for (;;) {
    const p = periodOf(Date.now()), s = startOf(p)
    const plan = Array.from({ length: SNAPS }, (_, i) => s + (i + Math.random()) * PERIOD / SNAPS)   // one random moment in each 4-hour slot
    const done = lines(file(p)).length
    console.log(`Period ${p} (${new Date(s).toISOString()} to ${new Date(s + PERIOD).toISOString()}): ${done} of ${SNAPS} snapshots taken`)
    for (const at of plan.slice(done)) {
      if (at > Date.now()) await sleep(at - Date.now())
      try {
        const b = await bound(), balances = {}
        for (const [player, { wallet, t }] of b) balances[player] = { wallet, bound: t, held: await held(wallet) }
        appendFileSync(file(p), JSON.stringify({ t: Date.now(), balances }) + '\n')
        console.log(`  snapshot ${new Date().toISOString()}: ${b.size} bound wallet${b.size === 1 ? '' : 's'}`)
      } catch (e) { console.log('  snapshot failed, trying again in a minute:', e.message); await sleep(60e3); plan.push(Date.now()) }
    }
    await sleep(Math.max(0, startOf(p + 1) - Date.now()) + 1000)
  }
}

async function compute(p) {
  if (!(POOL >= 0)) throw new Error('Give the pool for this period: --pool <SOL>')
  const s = startOf(p), e = s + PERIOD, snaps = lines(file(p))
  if (Date.now() < e) throw new Error(`Period ${p} ends at ${new Date(e).toISOString()}`)
  if (!snaps.length) throw new Error(`No snapshots for period ${p} in ${file(p)}`)
  // XP synced in the period: the player's highest total synced before its end, minus the highest before its start.
  const before = new Map(), atEnd = new Map()
  await update()
  for (const x of entries('xp')) {
    const xp = Number(x.memo.match(/brainblox xp \| total (\d+)/)?.[1]); if (!Number.isFinite(xp) || x.t >= e) continue
    const player = x.player
    const m = x.t < s ? before : atEnd; m.set(player, Math.max(m.get(player) || 0, xp))
    if (x.t < s) atEnd.set(player, Math.max(atEnd.get(player) || 0, xp))
  }
  const players = new Set(snaps.flatMap(x => Object.keys(x.balances))), rows = []
  for (const player of players) {
    const last = snaps.map(x => x.balances[player]).filter(Boolean).at(-1)
    const hold = snaps.reduce((a, x) => { const b = x.balances[player]; return a + (b && b.bound <= x.t ? b.held : 0) }, 0) / SNAPS
    const xp = Math.max(0, (atEnd.get(player) || 0) - (before.get(player) || 0))
    rows.push({ player, wallet: last.wallet, xp, hold: +hold.toFixed(6), score: Math.sqrt(xp) * Math.sqrt(hold) })
  }
  const total = rows.reduce((a, r) => a + r.score, 0)
  const ledgerFile = join(DIR, 'pending.json'), ledger = existsSync(ledgerFile) ? JSON.parse(readFileSync(ledgerFile, 'utf8')) : {}
  for (const r of rows) {
    r.share = total ? r.score / total : 0
    r.reward = +(POOL * r.share).toFixed(9)
    r.due = +((ledger[r.wallet] || 0) + r.reward).toFixed(9)
    r.payNow = r.due >= MIN_PAY
    ledger[r.wallet] = r.due
  }
  rows.sort((a, b) => b.score - a.score)
  const out = { period: p, from: new Date(s).toISOString(), to: new Date(e).toISOString(), pool: POOL, snapshots: snaps.map(x => new Date(x.t).toISOString()), rows }
  writeFileSync(join(DIR, `period-${p}.json`), JSON.stringify(out, null, 1))
  writeFileSync(join(DIR, `period-${p}.csv`), 'wallet,player,xp,avg_bblx,score,share,reward_sol,due_sol,pay_now\n' + rows.map(r => [r.wallet, r.player, r.xp, r.hold, r.score.toFixed(4), (r.share * 100).toFixed(4) + '%', r.reward, r.due, r.payNow].join(',')).join('\n') + '\n')
  writeFileSync(ledgerFile, JSON.stringify(ledger, null, 1))
  console.log(`Period ${p}: ${rows.length} player${rows.length === 1 ? '' : 's'}, pool ${POOL} SOL, ${snaps.length} snapshots`)
  for (const r of rows) console.log(`  ${r.wallet}  xp ${r.xp}  hold ${r.hold}  share ${(r.share * 100).toFixed(2)}%  due ${r.due} SOL${r.payNow ? '  PAY' : '  (waits)'}`)
  console.log(`Written: ${DIR}/period-${p}.json and .csv. Publish them, send the PAY lines, then run: node rewards.mjs paid ${p}`)
}

function paid(p) {
  const out = JSON.parse(readFileSync(join(DIR, `period-${p}.json`), 'utf8')), ledgerFile = join(DIR, 'pending.json'), ledger = JSON.parse(readFileSync(ledgerFile, 'utf8'))
  for (const r of out.rows) if (r.payNow) ledger[r.wallet] = 0
  writeFileSync(ledgerFile, JSON.stringify(ledger, null, 1)); console.log('Ledger updated: paid wallets are back to 0.')
}

if (cmd === 'snapshot') await snapshot()
else if (cmd === 'compute') await compute(Number(args[1] ?? periodOf(Date.now()) - 1))
else if (cmd === 'paid') paid(Number(args[1]))
else console.log('Usage: node rewards.mjs snapshot | compute <period> --pool <SOL> | paid <period>')
