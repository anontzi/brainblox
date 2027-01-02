// Price charts for the Perps markets: real candles from Binance's public market data, Coinbase if that cannot be
// reached. Orders are not filled at these prices: Jupiter fills them at its own.
const PAIR = { sol: 'SOL', eth: 'ETH', btc: 'BTC' }
export const RANGES = { '1D': ['15m', 96, 900], '1W': ['1h', 168, 3600], '1M': ['4h', 180, 21600] }
const get = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); return r.json() }

/** Oldest first: [time ms, open, high, low, close]. */
export async function candles(market, range) {
  const [interval, limit, seconds] = RANGES[range]
  try {
    const k = await get(`https://data-api.binance.vision/api/v3/klines?symbol=${PAIR[market]}USDT&interval=${interval}&limit=${limit}`)
    return { from: 'Binance', list: k.map(c => [c[0], +c[1], +c[2], +c[3], +c[4]]) }
  } catch {
    const k = await get(`https://api.exchange.coinbase.com/products/${PAIR[market]}-USD/candles?granularity=${seconds}`)
    const keep = Math.min(k.length, range === '1M' ? 120 : limit)
    return { from: 'Coinbase', list: k.slice(0, keep).reverse().map(c => [c[0] * 1000, c[3], c[2], c[1], c[4]]) }
  }
}

const money = v => '$' + v.toLocaleString('en-US', { maximumFractionDigits: v >= 1000 ? 0 : 2 })

/** Draw `market` into `box`. `entries` are the prices of open positions, drawn as dashed lines. */
export async function draw(box, market, range, entries = []) {
  let data
  const mine = box.dataset.req = `${market} ${range} ${Math.random()}`   // a later pick wins over a slower earlier one
  try { data = await candles(market, range) } catch {
    if (box.isConnected && box.dataset.req === mine) box.innerHTML = '<div class="pempty">The chart could not load.</div>'
    return
  }
  if (!box.isConnected || box.dataset.req !== mine || !data.list.length) return
  box.innerHTML = '<div class="chead"><b></b><span></span></div><canvas></canvas><div class="note"></div>'
  const list = data.list, first = list[0][1], last = list.at(-1)[4], change = (last - first) / first * 100
  box.querySelector('b').textContent = money(last)
  const tag = box.querySelector('.chead span')
  tag.textContent = `${change >= 0 ? '+' : ''}${change.toFixed(2)}% · ${range}`; tag.className = change >= 0 ? 'up' : 'down'
  box.querySelector('.note').textContent = `Chart: ${data.from} spot price. Jupiter fills orders at its own price.`
  const canvas = box.querySelector('canvas'), r = Math.min(devicePixelRatio, 2), W = canvas.clientWidth || 320, H = canvas.clientHeight || 220
  canvas.width = W * r; canvas.height = H * r
  const g = canvas.getContext('2d'); g.scale(r, r)
  const lo = Math.min(...list.map(c => c[3]), ...entries.map(e => e.price)), hi = Math.max(...list.map(c => c[2]), ...entries.map(e => e.price))
  const pad = 8, side = 54, y = v => pad + (hi - v) / (hi - lo || 1) * (H - pad * 2), step = (W - side) / list.length
  const ink = getComputedStyle(box).color
  g.font = '11px Inter, sans-serif'; g.textBaseline = 'middle'
  for (let i = 0; i <= 3; i++) {
    const v = lo + (hi - lo) * i / 3
    g.fillStyle = ink; g.globalAlpha = .12; g.fillRect(0, y(v), W - side, 1); g.globalAlpha = .7; g.fillText(money(v), W - side + 4, y(v)); g.globalAlpha = 1
  }
  list.forEach(([, o, h, l, c], i) => {
    const x = i * step + step / 2
    g.fillStyle = c >= o ? '#1f9d55' : '#d6455d'
    g.fillRect(x - .5, y(h), 1, Math.max(y(l) - y(h), 1))
    g.fillRect(x - Math.max(step * .33, .8), y(Math.max(o, c)), Math.max(step * .66, 1.6), Math.max(Math.abs(y(o) - y(c)), 1))
  })
  g.setLineDash([5, 4]); g.strokeStyle = ink
  for (const e of entries) { g.beginPath(); g.moveTo(0, y(e.price)); g.lineTo(W - side, y(e.price)); g.stroke(); g.fillStyle = ink; g.fillText(e.label, 4, y(e.price) - 8) }
}
