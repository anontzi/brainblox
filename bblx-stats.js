// $BBLX live numbers on the landing page, read from Solana mainnet in the browser.
// Burned = 1,000,000,000 minus the supply now (burns lower the supply).
// Bought back = what the buyback wallet bought with SOL or USDC, launch transaction excluded.
(() => {
  const RPC = 'https://relay.brainblox.world/mainnet/rpc'   // the public mainnet RPC refuses browsers
  const MINT = 'FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump'
  const WALLET = 'AvXkkxsFTniRzcDkRGi7jbmyqncrwbFuY3LdDSCb6n6n'
  const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
  const WSOL = 'So11111111111111111111111111111111111111112'
  const START = 1e9, CACHE = 'brainblox-bblx-tx-v1'
  const $ = id => document.getElementById(id)
  if (!$('tkBurn')) return

  async function rpc (method, params) {
    for (let i = 0; i < 4; i++) {
      const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
      if (r.status === 429) { await new Promise(t => setTimeout(t, 1200 * (i + 1))); continue }
      const j = await r.json()
      if (j.error) throw new Error(j.error.message)
      return j.result
    }
    throw new Error('busy')
  }
  const fmt = n => n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : n.toFixed(2)
  const num = (n, d) => n.toLocaleString('en', { maximumFractionDigits: d })
  const set = (id, big, small) => { $(id).querySelector('b').textContent = big; $(id).querySelector('i').textContent = small }

  // One transaction: how much $BBLX the wallet got, and how much SOL and USDC it paid. 0 when it is not a buy.
  function read (tx) {
    if (!tx || tx.meta?.err) return 0
    const keys = tx.transaction.message.accountKeys.map(k => k.pubkey ? k : { pubkey: k })
    if (keys.some(k => k.pubkey === MINT && k.signer)) return 0 // the launch itself
    const m = tx.meta
    const bal = (list, mint) => (list || []).filter(b => b.owner === WALLET && b.mint === mint).reduce((a, b) => a + Number(b.uiTokenAmount.uiAmountString || 0), 0)
    let got = bal(m.postTokenBalances, MINT) - bal(m.preTokenBalances, MINT)
    const ins = [...tx.transaction.message.instructions, ...(m.innerInstructions || []).flatMap(x => x.instructions)]
    for (const x of ins) {
      const p = x.parsed
      if (p && /^burn(Checked)?$/.test(p.type) && p.info?.mint === MINT && p.info?.authority === WALLET) got += Number(p.info.tokenAmount?.uiAmountString ?? p.info.amount / 1e6)
    }
    const i = keys.findIndex(k => k.pubkey === WALLET)
    const sol = (i < 0 ? 0 : (m.preBalances[i] - m.postBalances[i] - (i === 0 ? m.fee : 0)) / 1e9) + bal(m.preTokenBalances, WSOL) - bal(m.postTokenBalances, WSOL)
    const usdc = bal(m.preTokenBalances, USDC) - bal(m.postTokenBalances, USDC)
    if (got <= 0 || (sol < 0.002 && usdc < 0.01)) return 0
    return { b: got, s: Math.max(0, sol), u: Math.max(0, usdc) }
  }

  async function supply () {
    const v = (await rpc('getTokenSupply', [MINT])).value
    const now = Number(v.uiAmountString), burned = START - now
    set('tkBurn', fmt(burned), num(burned / START * 100, 2) + '% of 1B supply')
    set('tkSupply', fmt(now), num(now, 0) + ' $BBLX')
  }

  async function buybacks () {
    let seen = {}
    try { seen = JSON.parse(localStorage.getItem(CACHE) || '{}') } catch {}
    const sigs = (await rpc('getSignaturesForAddress', [WALLET, { limit: 1000 }])).filter(s => !s.err).map(s => s.signature)
    const todo = sigs.filter(s => !(s in seen))
    for (let k = 0; k < todo.length; k += 4) {
      await Promise.all(todo.slice(k, k + 4).map(async s => {
        const tx = await rpc('getTransaction', [s, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }])
        if (tx) seen[s] = read(tx)
      }))
    }
    try { localStorage.setItem(CACHE, JSON.stringify(seen)) } catch {}
    let b = 0, s = 0, u = 0, n = 0
    for (const sig of sigs) { const x = seen[sig]; if (x) { b += x.b; s += x.s; u += x.u; n++ } }
    set('tkBuy', fmt(b), n + (n === 1 ? ' buyback' : ' buybacks'))
    set('tkSpent', num(s, 2) + ' SOL', u > 0 ? '+ ' + num(u, 2) + ' USDC' : 'from token fees')
  }

  const stamp = () => { $('tkUp').textContent = 'Live from Solana mainnet · updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
  async function run () {
    const r = await Promise.allSettled([supply(), buybacks()])
    if (r.every(x => x.status === 'rejected')) $('tkUp').textContent = 'Could not reach Solana right now. Tap a number to see it on Solscan.'
    else stamp()
  }
  let started = false
  const go = () => { if (started) return; started = true; run(); setInterval(run, 120000) }
  if ('IntersectionObserver' in window) new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); go() } }, { rootMargin: '600px' }).observe($('bblx'))
  else go()
})()
