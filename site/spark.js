// Q404 Spark in the browser: a 10M-parameter Llama-architecture model of our own, read from one GGUF file.
// Plain JavaScript, no dependencies, no network after the file is loaded. It only writes text: it cannot sign or send.
const EPS = 1e-5

function readGguf(buf) {
  const v = new DataView(buf), dec = new TextDecoder()
  let at = 0
  const u32 = () => (at += 4, v.getUint32(at - 4, true))
  const u64 = () => (at += 8, Number(v.getBigUint64(at - 8, true)))
  const str = () => { const n = u64(); at += n; return dec.decode(new Uint8Array(buf, at - n, n)) }
  const fixed = { 0: ['getUint8', 1], 1: ['getInt8', 1], 2: ['getUint16', 2], 3: ['getInt16', 2], 4: ['getUint32', 4], 5: ['getInt32', 4], 6: ['getFloat32', 4], 7: ['getUint8', 1], 10: ['getBigUint64', 8], 11: ['getBigInt64', 8], 12: ['getFloat64', 8] }
  const value = type => {
    if (type === 8) return str()
    if (type === 9) { const t = u32(), n = u64(); return Array.from({ length: n }, () => value(t)) }
    const [get, size] = fixed[type]; at += size
    return Number(v[get](at - size, true))
  }
  if (u32() !== 0x46554747) throw new Error('not a GGUF file')
  u32()
  const nTensors = u64(), nMeta = u64(), meta = {}
  for (let i = 0; i < nMeta; i++) { const k = str(); meta[k] = value(u32()) }
  const infos = Array.from({ length: nTensors }, () => {
    const name = str(), dims = Array.from({ length: u32() }, u64), type = u32(), offset = u64()
    return { name, dims, type, offset }
  })
  const start = Math.ceil(at / 32) * 32, tensors = {}
  for (const t of infos) {
    const n = t.dims.reduce((a, b) => a * b, 1), off = start + t.offset, out = new Float32Array(n)
    if (t.type === 0) for (let i = 0; i < n; i++) out[i] = v.getFloat32(off + i * 4, true)
    else if (t.type === 1) for (let i = 0; i < n; i++) {   // half precision
      const h = v.getUint16(off + i * 2, true), e = (h >> 10) & 31, f = h & 1023
      out[i] = (h & 0x8000 ? -1 : 1) * (e ? Math.pow(2, e - 15) * (1 + f / 1024) : f * Math.pow(2, -24))
    } else throw new Error(`tensor type ${t.type} is not supported`)
    tensors[t.name] = out
  }
  return { meta, tensors }
}

// GPT-2 style byte-level BPE, the same as the tokenizer the model was trained with.
function tokenizer(meta) {
  const vocab = meta['tokenizer.ggml.tokens'], ids = new Map(vocab.map((t, i) => [t, i]))
  const ranks = new Map(meta['tokenizer.ggml.merges'].map((m, i) => [m, i]))
  const printable = b => (b >= 33 && b <= 126) || (b >= 161 && b <= 172) || (b >= 174 && b <= 255)
  const toChar = [], toByte = new Map()
  for (let b = 0, extra = 0; b < 256; b++) { const c = String.fromCharCode(printable(b) ? b : 256 + extra++); toChar[b] = c; toByte.set(c, b) }
  const split = /'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu
  const enc = new TextEncoder(), dec = new TextDecoder()
  const bpe = word => {
    const parts = [...word]
    while (parts.length > 1) {
      let best = Infinity, at = -1
      for (let i = 0; i < parts.length - 1; i++) { const r = ranks.get(parts[i] + ' ' + parts[i + 1]); if (r !== undefined && r < best) { best = r; at = i } }
      if (at < 0) break
      parts.splice(at, 2, parts[at] + parts[at + 1])
    }
    return parts.map(p => ids.get(p)).filter(i => i !== undefined)
  }
  return {
    encode: text => (text.match(split) || []).flatMap(w => bpe([...enc.encode(w)].map(b => toChar[b]).join(''))),
    decode: list => dec.decode(new Uint8Array([...list.map(i => vocab[i]).join('')].map(c => toByte.get(c)))),
  }
}

export function createSpark(buf) {
  const { meta, tensors } = readGguf(buf), tok = tokenizer(meta)
  const get = k => meta['llama.' + k]
  const DIM = get('embedding_length'), LAYERS = get('block_count'), HEADS = get('attention.head_count'), FFN = get('feed_forward_length')
  const CTX = get('context_length'), HD = DIM / HEADS, VOCAB = meta['tokenizer.ggml.tokens'].length
  const bos = meta['tokenizer.ggml.bos_token_id'], eos = meta['tokenizer.ggml.eos_token_id']
  const T = name => { const t = tensors[name]; if (!t) throw new Error(`missing tensor ${name}`); return t }
  const emb = T('token_embd.weight'), last = T('output_norm.weight')
  const blocks = Array.from({ length: LAYERS }, (_, i) => Object.fromEntries(
    ['attn_norm', 'attn_q', 'attn_k', 'attn_v', 'attn_output', 'ffn_norm', 'ffn_gate', 'ffn_up', 'ffn_down'].map(n => [n, T(`blk.${i}.${n}.weight`)])))

  const norm = (x, w) => { let s = 0; for (let i = 0; i < DIM; i++) s += x[i] * x[i]; const k = 1 / Math.sqrt(s / DIM + EPS); return x.map((a, i) => a * k * w[i]) }
  const mul = (w, x, rows) => {   // w is rows x x.length
    const n = x.length, out = new Float32Array(rows)
    for (let r = 0; r < rows; r++) {
      let s = 0, o = r * n, i = 0
      for (; i + 3 < n; i += 4) s += w[o + i] * x[i] + w[o + i + 1] * x[i + 1] + w[o + i + 2] * x[i + 2] + w[o + i + 3] * x[i + 3]
      for (; i < n; i++) s += w[o + i] * x[i]
      out[r] = s
    }
    return out
  }
  const rope = (x, pos) => {
    for (let h = 0; h < HEADS; h++) for (let i = 0; i < HD; i += 2) {
      const a = pos / Math.pow(10000, i / HD), c = Math.cos(a), s = Math.sin(a), j = h * HD + i, u = x[j], w = x[j + 1]
      x[j] = u * c - w * s; x[j + 1] = u * s + w * c
    }
    return x
  }
  // One token in, the last hidden state out; keys and values of earlier tokens are kept in `cache`.
  function step(id, pos, cache) {
    const h = emb.slice(id * DIM, (id + 1) * DIM)
    for (let l = 0; l < LAYERS; l++) {
      const b = blocks[l], x = norm(h, b.attn_norm), q = rope(mul(b.attn_q, x, DIM), pos)
      cache[l].k.push(rope(mul(b.attn_k, x, DIM), pos)); cache[l].v.push(mul(b.attn_v, x, DIM))
      const { k, v } = cache[l], out = new Float32Array(DIM)
      for (let head = 0; head < HEADS; head++) {
        const o = head * HD, score = k.map(key => { let s = 0; for (let i = 0; i < HD; i++) s += q[o + i] * key[o + i]; return s / Math.sqrt(HD) })
        const max = Math.max(...score), p = score.map(s => Math.exp(s - max)), sum = p.reduce((a, c) => a + c, 0)
        for (let t = 0; t < v.length; t++) for (let i = 0; i < HD; i++) out[o + i] += p[t] / sum * v[t][o + i]
      }
      const a = mul(b.attn_output, out, DIM); for (let i = 0; i < DIM; i++) h[i] += a[i]
      const y = norm(h, b.ffn_norm), gate = mul(b.ffn_gate, y, FFN), up = mul(b.ffn_up, y, FFN)
      for (let i = 0; i < FFN; i++) up[i] *= gate[i] / (1 + Math.exp(-gate[i]))
      const down = mul(b.ffn_down, up, DIM); for (let i = 0; i < DIM; i++) h[i] += down[i]
    }
    return h
  }

  // The answer to one question, greedy (the same words every time). Gives the page a turn now and then, so it stays alive.
  async function ask(question, limit = 80) {
    const ids = [bos, ...tok.encode(`Q: ${question}\nA:`)]
    if (ids.length >= CTX - limit) return ''
    const cache = Array.from({ length: LAYERS }, () => ({ k: [], v: [] })), out = []
    let h
    for (let i = 0; i < ids.length; i++) { h = step(ids[i], i, cache); if (i % 4 === 3) await new Promise(r => setTimeout(r)) }
    while (out.length < limit) {
      const logits = mul(emb, norm(h, last), VOCAB)
      let best = 0; for (let i = 1; i < VOCAB; i++) if (logits[i] > logits[best]) best = i
      if (best === eos) break
      out.push(best)
      h = step(best, ids.length + out.length - 1, cache)
      await new Promise(r => setTimeout(r))
    }
    return tok.decode(out).trim()
  }
  return { ask }
}

// Load from a URL (browser).
export async function loadSpark(url = 'q404-spark.gguf') {
  const r = await fetch(url); if (!r.ok) throw new Error(`Q404 Spark: ${r.status}`)
  return createSpark(await r.arrayBuffer())
}
