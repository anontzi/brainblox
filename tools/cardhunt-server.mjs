// Local stand-in for the real card-hunt relayer, for testing only. It holds the card positions in memory (never
// shipped to the client) and locks a card the instant someone's claim for it comes in, so two players can never
// both walk away with the same one. The real version would run on Brainblox's own server, the same shape as the
// open relay, and would actually send the NFT on chain once a claim is accepted; this one only logs what it would do.
//
// Run: node tools/cardhunt-server.mjs [port]
import http from 'node:http'

const PORT = Number(process.argv[2] || 7777)
const N = 6
// Secret positions (offsets from wherever the player started, so this stays simple to test): never sent as a
// flat list that would let a client walk straight to one without looking.
// NOTE for the real relayer: these are picked blind, so some can land outside the generated world (the client
// then quietly never shows that marker). The real one should pick from known-good spots in the world, the same
// way the existing "find" missions in xp.js/nav.js point at real chunk centres, not just a random offset.
const CARDS = Array.from({ length: N }, (_, i) => ({ id: `nft-${i + 1}`, name: `Card ${i + 1}`, dx: (Math.random() - .5) * 80, dz: (Math.random() - .5) * 80 }))
const claimed = new Map()   // id -> { address, at }

function send(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*' })
  res.end(JSON.stringify(body))
}

http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' }); return res.end() }
  if (req.url === '/cardhunt/positions' && req.method === 'GET') {
    return send(res, 200, { cards: CARDS.filter(c => !claimed.has(c.id)) })
  }
  if (req.url === '/cardhunt/claim' && req.method === 'POST') {
    let body = ''
    for await (const d of req) { body += d; if (body.length > 20000) return send(res, 413, { ok: false, reason: 'too big' }) }
    let j; try { j = JSON.parse(body) } catch { return send(res, 400, { ok: false, reason: 'bad json' }) }
    const { id, address } = j
    if (!CARDS.some(c => c.id === id)) return send(res, 404, { ok: false, reason: 'no such card' })
    if (claimed.has(id)) {
      const by = claimed.get(id)
      return send(res, 200, { ok: false, reason: by.address === address ? 'You already claimed this one.' : 'Someone else claimed this one first.' })
    }
    // In the real relayer: verify the ML-DSA-44 signature over j.text here before locking anything.
    claimed.set(id, { address, at: Date.now() })
    console.log(`locked ${id} for ${address}`)
    return send(res, 200, { ok: true, reason: 'Locked. (Test server: no real NFT is sent.)' })
  }
  res.writeHead(404); res.end()
}).listen(PORT, '127.0.0.1', () => console.log(`Card hunt test server: http://127.0.0.1:${PORT}  (Ctrl+C to stop)`))
