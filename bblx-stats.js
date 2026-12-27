// $BBLX live numbers on the landing page. Our relayer reads Solana mainnet every 5 minutes (only the new transactions
// of the buyback wallet and of the BloxVault program) and serves the totals at /mainnet/stats, so the page asks once.
// Burned by Brainblox = what the team (buyback) wallet burned plus the 69 $BBLX every BloxVault order burns; burns by anyone
// else are not counted. Bought back = what the buyback wallet bought with SOL or USDC, launch transaction excluded.
(() => {
  const STATS = 'https://relay.brainblox.world/mainnet/stats'
  const $ = id => document.getElementById(id)
  if (!$('tkBurn')) return

  const num = (n, d) => n.toLocaleString('en', { maximumFractionDigits: d })
  const fmt = n => n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : num(n, 2)
  const set = (id, big, small) => { $(id).querySelector('b').textContent = big; $(id).querySelector('i').textContent = small }

  async function run () {
    try {
      const s = await (await fetch(STATS, { cache: 'no-store' })).json()
      if (!s.ready) { $('tkUp').textContent = 'Counting on Solana mainnet, back in a few minutes.'; return }
      set('tkBurn', fmt(s.burned.total), `${fmt(s.burned.wallet)} by the team wallet · ${fmt(s.burned.orders)} from vault orders`)
      set('tkBuy', fmt(s.bought.total), s.bought.buys + (s.bought.buys === 1 ? ' buyback' : ' buybacks'))
      set('tkSpent', num(s.bought.sol, 2) + ' SOL', s.bought.usdc > 0 ? '+ ' + num(s.bought.usdc, 2) + ' USDC' : 'from token fees')
      const t = new Date(s.updated)
      $('tkUp').textContent = 'Live from Solana mainnet · updated ' + t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    } catch {
      $('tkUp').textContent = 'Could not reach Solana right now. Tap a number to see it on Solscan.'
    }
  }
  let started = false
  const go = () => { if (started) return; started = true; run(); setInterval(run, 120000) }
  if ('IntersectionObserver' in window) new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); go() } }, { rootMargin: '600px' }).observe($('bblx'))
  else go()
})()
