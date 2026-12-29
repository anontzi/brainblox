// The bunker's order assistant: a chat that turns a message like "swap 0.2 SOL to USDC" into a swap order draft.
// Typed commands are read by the strict parser below. Anything else goes to Brainblox Q404-0.1 (q404.js),
// which rewrites free wording ("turn half a sol into usdc pls") into a command, and that command goes through the same
// parser. It runs entirely in the page, works offline, and never signs anything: the draft opens the Vault's swap form
// (Jupiter, from your vault), which checks every field again, and the player signs there with their ML-DSA key.
// The Vault swaps on Solana: from SOL or USDC, to SOL, USDC or any Solana token.
import { CHAINS, ASSETS, asset, chainOf, validAddress, toUnits, fromUnits } from './assets.js'

const CHAIN_WORDS = { sol: ['sol', 'solana'], eth: ['eth', 'ethereum', 'mainnet'], base: ['base'], bsc: ['bsc', 'bnb', 'bnbchain', 'binance'], hood: ['hood', 'robinhood'] }
const chainFrom = w => Object.keys(CHAIN_WORDS).find(id => CHAIN_WORDS[id].includes(w.toLowerCase().replace(/[^a-z]/g, '')))
const chainName = id => chainOf(id)?.name || id
const SYMBOLS = [...new Set(ASSETS.map(a => a.symbol))]
const symbolOf = w => SYMBOLS.find(s => s.toLowerCase() === w.toLowerCase())
const ADDR = /\b(0x[0-9a-fA-F]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})\b/g
const addrChainOk = (chain, s) => validAddress(chain, s)

export const EXAMPLES = ['swap 0.2 SOL to USDC', 'swap 5 USDC to SOL', 'swap 0.1 SOL to USDT to <Solana address>']

export const HELP = [
  ['(your own words)', 'Say it any way, like: swp 1k usdc 2 sol pls. Brainblox Q404-0.1 reads it, typos and all, and shows what it understood'],
  ['swap <amount> <token> to <token>', 'Start an order. Example: swap 0.2 SOL to USDC'],
  ['… to <address>', 'Send the result to a Solana address instead of your vault. Example: swap 1 SOL to USDT to 7xKX…'],
  ['recipient <address>', 'Change where it goes'],
  ['amount <number>', 'Change the amount'],
  ['flip', 'Swap the direction'],
  ['show', 'Show the order so far'],
  ['review', 'Open the order in the Vault swap form to check and sign'],
  ['clear', 'Start over'],
  ['tokens', 'What the Vault can swap'],
  ['help', 'This list'],
]

// Picks the asset for a symbol: on the chain the player named, else on the hint chain (the other side's chain,
// so "SOL to USDC" stays on Solana), else the first chain that lists it.
function pick(sym, chain, hint) {
  const all = ASSETS.filter(a => a.symbol === sym)
  if (chain) return all.find(a => a.chain === chain) || null
  return all.find(a => a.chain === hint) || all[0] || null
}

const blank = () => ({ from: null, to: null, amount: '', recipient: '' })

// What the Vault's swap form can do: from SOL or USDC in the vault, to SOL, USDC or any Solana token (by its mint).
// Returns the fields to fill in, or why this order cannot be done there.
export function vaultSwap(d) {
  if (!d.from || !d.to) return { ok: false, why: 'Say which tokens first.' }
  const a = asset(d.from), b = asset(d.to)
  if (a.chain !== 'sol' || !['SOL', 'USDC'].includes(a.symbol)) return { ok: false, why: `The Vault holds SOL and USDC, so a swap starts from one of them (not ${a.symbol} on ${chainName(a.chain)}).` }
  if (b.chain !== 'sol') return { ok: false, why: `The Vault swaps on Solana only, so ${b.symbol} on ${chainName(b.chain)} is not available. Pick a Solana token.` }
  if (a.assetId === b.assetId) return { ok: false, why: 'From and to are the same.' }
  const from = a.symbol === 'SOL' ? 'sol' : 'usdc'
  const to = b.symbol === 'SOL' ? 'sol' : b.symbol === 'USDC' ? 'usdc' : 'other'
  if (to === 'other' && !b.contract) return { ok: false, why: `I have no address for ${b.symbol}. Open the Swap tab and paste its token address.` }
  const where = to === 'other' || d.recipient ? 'address' : 'vault'
  return { ok: true, swap: { from, to, mint: to === 'other' ? b.contract : '', amount: d.amount, where, dest: where === 'address' ? d.recipient || '' : '' } }
}

// Q404 Spark (spark.js) is a small chat model, so its swap lines are only taken when everything in them is really in the
// message: the amount, and both token names in the same order. It may not guess a number or a token.
const NAMES = { SOL: ['sol', 'solana'], USDC: ['usdc'], USDT: ['usdt', 'tether'], ETH: ['eth', 'ether'], BNB: ['bnb'], USDG: ['usdg'], USDE: ['usde'] }
export function grounded(input, out) {
  const m = out.match(/^swap ([\d.]+) ([A-Z]+) to ([A-Z]+)(?: on [A-Za-z]+)?$/)
  if (!m) return false
  const [, amount, from, to] = m, text = input.toLowerCase().replace(/(\d),(\d{3})\b/g, '$1$2').replace(/(\d),(\d)/g, '$1.$2')
  const at = sym => { const hit = (NAMES[sym] || []).map(n => text.search(new RegExp(`(^|[^a-z])${n}($|[^a-z])`))).filter(i => i >= 0); return hit.length ? Math.min(...hit) : -1 }
  const numbers = text.match(/\d*\.?\d+/g) || [], a = at(from), b = at(to)
  return numbers.length === 1 && Number(numbers[0]) === Number(amount) && a >= 0 && b > a
}

const HOWTO = 'To swap: type it like "swap 0.2 SOL to USDC", open it in the Vault swap, press Get the price, turn your internet off, sign with your PIN, then turn it on and post the order.'

export function createAssistant(model = null, spark = null) {
  let d = blank()
  const missing = () => {
    const m = []
    if (!d.from || !d.to) m.push('the tokens')
    if (!d.amount) m.push('the amount')
    return m
  }
  const line = () => {
    if (!d.from || !d.to) return 'No order yet.'
    const a = asset(d.from), b = asset(d.to)
    return `${d.amount || '?'} ${a.symbol} on ${chainName(a.chain)} → ${b.symbol} on ${chainName(b.chain)}` +
      `\nGoes to: ${d.recipient || 'your vault'}`
  }
  const next = () => {
    const m = missing()
    if (!m.length) {
      const v = vaultSwap(d)
      return v.ok ? { text: `Order ready:\n${line()}\n\nOpen it in the Vault swap: Jupiter prices it, you sign it offline with your ML-DSA key.`, ready: true, vault: v.swap }
        : { text: `${line()}\n\n${v.why}` }
    }
    return { text: `${line()}\n\nStill needed: ${m.join(', ')}.` }
  }
  // An address with no keyword: fill whichever side still needs one and fits.
  const placeAddress = s => {
    const b = d.to && asset(d.to)
    if (b && !d.recipient && addrChainOk(b.chain, s)) { d.recipient = s; return true }
    return false
  }

  function reply(input) {
    const raw = input.trim(), low = raw.toLowerCase()
    if (!raw) return { text: '' }
    const words = low.split(/\s+/)
    const cmd = words[0]

    if (['help', 'commands', 'command', '?', '/help'].includes(cmd)) return { help: true, text: 'Here is everything I understand:' }
    if (['tokens', 'assets', 'coins', 'chains'].includes(cmd))
      return { text: `Your Vault swaps on Solana (${ASSETS.filter(a => a.chain === 'sol').map(a => a.symbol).join(', ')}), from SOL or USDC. For any other Solana token, open the Swap tab and paste its address.` }
    if (['clear', 'reset', 'cancel', 'new'].includes(cmd)) { d = blank(); return { text: 'Cleared. Start with something like: swap 0.2 SOL to USDC' } }
    if (['show', 'order', 'status'].includes(cmd)) return next()
    if (['review', 'sign', 'confirm', 'done', 'ok'].includes(cmd)) {
      const m = missing()
      if (m.length) return { text: `Not yet. Still needed: ${m.join(', ')}.` }
      const v = vaultSwap(d)
      return v.ok ? { text: 'Opening it in the Vault swap. Check every field, then sign with ML-DSA.', review: { ...d }, vault: v.swap } : { text: v.why }
    }
    if (cmd === 'flip' && words.length === 1) {
      if (!d.from || !d.to) return { text: 'There is no order to flip yet. Try: swap 0.2 SOL to USDC' }
      ;[d.from, d.to] = [d.to, d.from]
      d.recipient = ''; d.amount = ''
      return { text: `Flipped. Set the new amount with: amount <number>\n\n${next().text}` }
    }
    if (['recipient', 'receiver', 'send', 'to'].includes(cmd) && words.length >= 2 && !/^[\d.,]+$/.test(words[1])) {
      const s = raw.split(/\s+/)[1]
      if (!d.to) return { text: 'Start the order first, then add an address. Try: swap 0.2 SOL to USDC' }
      const chain = asset(d.to).chain
      if (!addrChainOk(chain, s)) return { text: `That is not a ${chainName(chain)} address. ${chainOf(chain).addr === 'evm' ? 'It should start with 0x and have 40 hex characters.' : 'A Solana address is 32 to 44 letters and numbers.'}` }
      d.recipient = s
      return next()
    }
    if (cmd === 'amount') {
      if (!d.from) return { text: 'Start the order first. Try: swap 0.2 SOL to USDC' }
      const n = (words[1] || '').replace(',', '.'), a = asset(d.from)
      if (!toUnits(n, a.decimals)) return { text: `That amount does not work for ${a.symbol}. Use a positive number with at most ${a.decimals} decimals, like 0.25.` }
      d.amount = n; return next()
    }

    if (['swap', 'convert', 'exchange', 'trade'].includes(cmd)) {
      // swap <amount> <TOKEN> [on <chain>] to <TOKEN> [on <chain>] [to <address>]   (a refund address is read and dropped: a vault swap needs none)
      const addrs = [...raw.matchAll(ADDR)].map(m => m[1])
      let rest = raw.replace(ADDR, ' ').split(/\s+/).slice(1).filter(Boolean)
      const refundIdx = rest.findIndex(w => w.toLowerCase() === 'refund')
      let refundAddr = null   // read only so it is not taken for the recipient
      if (refundIdx >= 0 && addrs.length) { refundAddr = addrs.pop(); rest = rest.slice(0, refundIdx) }
      const m = rest.join(' ').match(/^([\d.,]+)?\s*([a-z]+)(?:\s+(?:on|from)\s+([a-z ]+?))?\s+(?:to|into|for|->|→)\s+([a-z]+)(?:\s+on\s+([a-z ]+?))?(?:\s+to)?\s*$/i)
      if (!m) return { unknown: true, text: 'I could not read that order. Write it like: swap 0.2 SOL to USDC' }
      const [, amt, s1, c1, s2, c2] = m
      const sym1 = symbolOf(s1), sym2 = symbolOf(s2)
      if (!sym1 || !sym2) return { soft: true, text: `I do not know ${!sym1 ? s1.toUpperCase() : s2.toUpperCase()}. Type "tokens" to see what you can swap.` }
      const ch1 = c1 ? chainFrom(c1) : null, ch2 = c2 ? chainFrom(c2) : null
      if ((c1 && !ch1) || (c2 && !ch2)) return { soft: true, text: `I do not know the chain "${c1 && !ch1 ? c1 : c2}". Chains: ${CHAINS.map(c => c.name).join(', ')}.` }
      const native = sym => ASSETS.find(a => a.symbol === sym && ['SOL', 'ETH', 'BNB'].includes(sym))
      const hint1 = ch1 || (ch2 && ASSETS.some(a => a.symbol === sym1 && a.chain === ch2) ? ch2 : null) || native(sym1)?.chain || (sym1 === 'USDC' || sym1 === 'USDT' ? 'sol' : null)
      const a = pick(sym1, ch1, hint1)
      const b = a && pick(sym2, ch2, a.chain)
      if (!a) return { text: `${sym1} is not on ${chainName(ch1)} here. Type "tokens" to see what is on each chain.` }
      if (!b) return { text: `${sym2} is not on ${chainName(ch2)} here. Type "tokens" to see what is on each chain.` }
      if (a.assetId === b.assetId) return { text: `From and to are the same (${a.symbol} on ${chainName(a.chain)}). Pick another token, or add "on <chain>".` }
      d = { ...blank(), from: a.assetId, to: b.assetId }
      if (amt) {
        const n = /^\d{1,3}(,\d{3})+$/.test(amt) ? amt.replace(/,/g, '') : amt.replace(',', '.')
        if (!toUnits(n, a.decimals)) return { soft: true, text: `That amount does not work for ${a.symbol}. Use a positive number with at most ${a.decimals} decimals.` }
        d.amount = n
      }
      for (const s of addrs) placeAddress(s)
      return next()
    }

    // A bare address or number while an order is open.
    const lone = raw.match(/^\S+$/) && raw
    if (lone && d.from) {
      if (ADDR.test(lone)) { ADDR.lastIndex = 0; if (placeAddress(lone)) return next(); return { text: 'That address does not fit this order. Use "recipient <address>".' } }
      if (/^[\d.,]+$/.test(lone)) return reply('amount ' + lone)
    }
    ADDR.lastIndex = 0
    return { unknown: true, text: 'I only handle swap orders, so I did not get that. Try one of these, or type "help" for every command:' }
  }

  // Free wording: when the parser does not understand, Brainblox Q404-0.1 says what the message is for and, for a swap,
  // rewrites it as a command. Whatever it returns goes through the same parser as typed text.
  function answer(input) {
    const r = reply(input)
    if (!(r.unknown || r.soft) || !model) return r
    let t = null; try { t = model.translate(input) } catch {}
    if (!t) return r
    if (t.intent !== 'swap') return t.cmd && t.sure > 0.6 && r.unknown ? reply(t.cmd) : r
    if (!t.cmd) return r.soft ? r : { unknown: true, text: `Sounds like a swap, but I did not catch which token to swap ${t.missing === 'from' ? 'from' : 'to'}. Say it like: swap 0.2 SOL to USDC` }
    const r2 = reply(t.cmd)
    if (r2.unknown || r2.soft) return r
    const usd = t.usd ? `\nYou gave a dollar amount ($${t.usd}). I need the amount in ${t.from}: type amount <number>.` : ''
    const unsure = t.sure < 0.6 ? '\n(Not fully sure. Check it, or type "clear" and say it another way.)' : ''
    return { ...r2, read: t.cmd, text: `I read that as: ${t.cmd}${usd}${unsure}\n\n${r2.text}` }
  }
  // With Q404 Spark: typed commands first, then Spark reads free wording, then Q404-0.1 as the backup for orders.
  // When neither finds an order, Spark's own words are the reply. Spark only writes text: it never fills anything by itself.
  async function ask(input) {
    const first = reply(input)
    if (!(first.unknown || first.soft)) return first
    if (/\bhow\b.*\b(swap|trade|exchange)\b/i.test(input)) return { text: HOWTO }
    let s = ''; try { s = spark ? await spark.ask(input) : '' } catch {}
    if (grounded(input, s)) {
      const r = reply(s)
      if (!(r.unknown || r.soft)) return { ...r, read: s, text: `I read that as: ${s}\n\n${r.text}` }
    }
    const q = answer(input)
    // an order line Spark made up is never shown
    return q.unknown && s && !/^swap /i.test(s) ? { text: s } : q
  }
  return { reply: answer, ask, get draft() { return { ...d } }, get active() { return !!(d.from || d.to) } }
}

export { fromUnits }
