// Keeps a copy of the Brainblox boards on Solana Edgenet, because Solana resets Edgenet now and then and wipes them.
// Two boards: "xp" (XP syncs and rewards-wallet bindings) and "teach" (Teach Q404 examples). Every memo is kept once, with
// who signed it (their ML-DSA-44 address), in archive/board.jsonl:
//   { "sig": "<tx id>", "board": "xp" | "teach", "player": "<address>", "memo": "<text>", "t": <ms> }
// Run it often (every few hours, and always before a known reset) and commit archive/board.jsonl, so anyone can check it
// and nothing is lost. rewards.mjs runs it too and reads its history from the archive, so a reset cannot change who bound
// a wallet first or make old XP count again as new XP.
//
// Usage: node tools/archive-board.mjs [--rpc <edgenet rpc>]
import { readFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readBoard, signerOf } from '../rewards.js'
import { BOARD, TEACH_BOARD } from '../edgenet.js'

export const ARCHIVE = join(dirname(fileURLToPath(import.meta.url)), '..', 'archive', 'board.jsonl')
const BOARDS = { xp: BOARD, teach: TEACH_BOARD }

// Everything in the archive, oldest first, optionally for one board.
export function entries(board) {
  if (!existsSync(ARCHIVE)) return []
  return readFileSync(ARCHIVE, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
    .filter(e => !board || e.board === board).sort((a, b) => a.t - b.t)
}
// Adds every memo on the boards that is not in the archive yet. Returns { added, onChain, gone }:
// gone counts archived memos of a board that are no longer on chain (a reset).
export async function update(url, log = () => {}) {
  mkdirSync(dirname(ARCHIVE), { recursive: true })
  const have = new Set(entries().map(e => e.sig)), res = { added: 0, onChain: 0, gone: 0 }
  for (const [name, account] of Object.entries(BOARDS)) {
    const chain = await readBoard(url, account), seen = new Set(chain.map(e => e.sig))
    res.onChain += chain.length
    res.gone += entries(name).filter(e => !seen.has(e.sig)).length
    for (const e of chain) {
      if (have.has(e.sig)) continue
      const player = await signerOf(e.sig, url); if (!player) continue
      appendFileSync(ARCHIVE, JSON.stringify({ sig: e.sig, board: name, player, memo: e.memo, t: e.t }) + '\n')
      have.add(e.sig); res.added++; log(`\r${name}: ${res.added} new`)
    }
  }
  return res
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = process.argv.indexOf('--rpc'), url = i > 0 ? process.argv[i + 1] : undefined
  const r = await update(url, s => process.stdout.write(s))
  console.log(`\n${r.added} new memos archived, ${r.onChain} on chain now, ${entries().length} in ${ARCHIVE}.`)
  if (r.gone) console.log(`${r.gone} archived memos are no longer on Edgenet (it was reset). They stay in the archive.`)
}
