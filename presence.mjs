// Who is where in Online City: a small WebSocket relay with no dependencies. Nothing is stored.
// Players share a room of up to 30; ?room=CODE joins friends. The server only passes on positions and emotes.
import { createHash, randomInt } from 'node:crypto'
import { cleanNick, nickProblem } from './names.js'

const ROOM_SIZE = 30, MAX_FRAME = 512, MAX_PER_SECOND = 20
const NAMES = ['Rizz', 'Aura', 'Sigma', 'Delulu', 'Yapper', 'Glitch', 'Nocap', 'Mochi', 'Bean', 'Boba']
export const EMOTES = ['wave', 'jump', 'gg', 'heart']

const frame = (data, op = 1) => {
  const body = Buffer.from(data)
  const head = body.length < 126 ? Buffer.from([0x80 | op, body.length]) : Buffer.from([0x80 | op, 126, body.length >> 8, body.length & 255])
  return Buffer.concat([head, body])
}
const num = v => Number.isFinite(v) && Math.abs(v) < 5000 ? Math.round(v * 100) / 100 : null

export function attachPresence(server, { path = '/live', allow = () => true, maxTotal = 500, maxPerIp = 8, ip = req => req.socket.remoteAddress } = {}) {
  const rooms = new Map()   // code -> Set of players
  const perIp = new Map()
  let nextId = 1, total = 0

  const send = (p, msg) => { if (!p.sock.destroyed && p.sock.writableLength < 65536) p.sock.write(frame(JSON.stringify(msg))) }
  const tell = (p, msg) => { for (const o of rooms.get(p.room) || []) if (o !== p) send(o, msg) }
  const card = p => ({ id: p.id, name: p.name, nick: p.nick, tag: p.tag, pos: p.pos })

  function join(p, wanted) {
    let code = /^[a-z0-9-]{1,16}$/.test(wanted || '') ? wanted : null
    // a full room sends the newcomer on to the first public room with space
    if (code && (rooms.get(code)?.size || 0) >= ROOM_SIZE) code = null
    for (let n = 1; !code; n++) if ((rooms.get('city-' + n)?.size || 0) < ROOM_SIZE) code = 'city-' + n
    if (!rooms.has(code)) rooms.set(code, new Set())
    p.room = code; rooms.get(code).add(p)
    send(p, { t: 'welcome', id: p.id, room: code, tag: p.tag, players: [...rooms.get(code)].filter(o => o !== p && o.name).map(card) })
  }

  function leave(p) {
    if (p.gone) return
    p.gone = true
    const set = rooms.get(p.room); if (!set) return
    set.delete(p); tell(p, { t: 'left', id: p.id })
    if (!set.size) rooms.delete(p.room)
  }

  function message(p, text) {
    const now = Date.now()
    if (now - p.window > 1000) { p.window = now; p.count = 0 }
    if (++p.count > MAX_PER_SECOND) return
    let m; try { m = JSON.parse(text) } catch { return }
    if (m?.t === 'hello' && !p.room) {
      if (!NAMES.includes(m.name)) return
      p.name = m.name; p.nick = nickProblem(m.nick) ? '' : cleanNick(m.nick); join(p, m.room); tell(p, { t: 'player', ...card(p) })
    } else if (!p.room) return
    else if (m?.t === 'look' && NAMES.includes(m.name)) { p.name = m.name; tell(p, { t: 'player', ...card(p) }) }
    else if (m?.t === 'move' && Array.isArray(m.pos)) {
      const pos = m.pos.slice(0, 4).map(num); if (pos.length !== 4 || pos.includes(null)) return
      p.pos = pos; tell(p, { t: 'move', id: p.id, pos })
    } else if (m?.t === 'emote' && EMOTES.includes(m.e) && now - p.emoted > 1200) { p.emoted = now; tell(p, { t: 'emote', id: p.id, e: m.e }) }
  }

  server.on('upgrade', (req, sock) => {
    const key = req.headers['sec-websocket-key']
    const from = String(ip(req) || '')
    if (req.url.split('?')[0] !== path || !key || !allow(req) || total >= maxTotal || (perIp.get(from) || 0) >= maxPerIp) return sock.destroy()
    total++; perIp.set(from, (perIp.get(from) || 0) + 1)
    let closed = false
    const accept = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
    sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
    const p = { sock, id: nextId++, tag: String(randomInt(1000, 10000)), pos: null, window: 0, count: 0, emoted: 0, seen: Date.now() }
    let buf = Buffer.alloc(0)
    const end = () => {
      if (closed) return
      closed = true; total--; perIp.get(from) > 1 ? perIp.set(from, perIp.get(from) - 1) : perIp.delete(from)
      leave(p); clearInterval(beat); sock.destroy()
    }
    const beat = setInterval(() => { if (Date.now() - p.seen > 60_000) end(); else sock.write(frame('', 9)) }, 20_000)
    sock.on('data', d => {
      buf = Buffer.concat([buf, d])
      while (buf.length >= 2) {
        const op = buf[0] & 15, masked = buf[1] & 128
        let len = buf[1] & 127, at = 2
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); at = 4 }
        // browsers always mask, and nothing here is long or split into pieces
        if (!masked || len === 127 || len > MAX_FRAME || !(buf[0] & 128)) return end()
        if (buf.length < at + 4 + len) return
        const mask = buf.subarray(at, at + 4), body = Buffer.from(buf.subarray(at + 4, at + 4 + len))
        for (let i = 0; i < body.length; i++) body[i] ^= mask[i % 4]
        buf = buf.subarray(at + 4 + len)
        p.seen = Date.now()
        if (op === 8) return end()
        if (op === 1) message(p, body.toString())
      }
    })
    sock.on('close', end); sock.on('error', end)
  })
  return rooms
}
