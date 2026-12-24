# Trains the Brainblox order model (v2): a two-layer bidirectional GRU that tags each word of a message and says what
# the message is for (swap, help, show, clear, review, tokens, other).
# Run: python3 data.py && python3 train.py   (CPU is enough; about an hour on two cores)
import json, random, struct, os, time, torch, torch.nn as nn
from features import feats, B
torch.set_num_threads(os.cpu_count() or 2)
D = json.load(open('/tmp/order-data.json')); TAGS, INTENTS = D['tags'], D['intents']
T2I = {t: i for i, t in enumerate(TAGS)}; I2I = {t: i for i, t in enumerate(INTENTS)}
E, H, MAXF, LAYERS = 96, 128, 24, 2

class Tagger(nn.Module):
    def __init__(s):
        super().__init__(); s.emb = nn.Embedding(B, E, padding_idx=0); s.shp = nn.Embedding(9, E)
        s.gru = nn.GRU(E, H, num_layers=LAYERS, batch_first=True, bidirectional=True)
        s.out = nn.Linear(2 * H, len(TAGS)); s.intent = nn.Linear(4 * H, len(INTENTS))
    def forward(s, f, sh, mask):
        x = torch.tanh(s.emb(f).sum(2) + s.shp(sh)); y, _ = s.gru(x)
        m = mask.unsqueeze(-1).float()
        mean = (y * m).sum(1) / m.sum(1).clamp(min=1); mx = (y - (1 - m) * 1e4).max(1).values
        return s.out(y), s.intent(torch.cat([mean, mx], -1))

cache = {}
def tok(w):
    if w not in cache: cache[w] = feats(w)
    return cache[w]
def encode(batch):
    L = max(len(s) for s, _ in batch)
    f = torch.zeros(len(batch), L, MAXF, dtype=torch.long); sh = torch.zeros(len(batch), L, dtype=torch.long)
    y = torch.full((len(batch), L), -100); it = torch.tensor([I2I[i] for _, i in batch]); mask = torch.zeros(len(batch), L, dtype=torch.bool)
    for i, (s, _) in enumerate(batch):
        for j, (w, t) in enumerate(s):
            k, ix = tok(w); sh[i, j] = k; mask[i, j] = True; y[i, j] = T2I[t]
            if ix: f[i, j, :len(ix)] = torch.tensor(ix)
    return f, sh, y, it, mask
def evaluate(m, data):
    m.eval(); ok = tok_ok = tok_n = int_ok = 0
    with torch.no_grad():
        for i in range(0, len(data), 512):
            b = data[i:i + 512]; f, sh, y, it, mask = encode(b); lt, li = m(f, sh, mask); p = lt.argmax(-1)
            good = (p == y) | ~mask; tok_n += mask.sum().item(); tok_ok += ((p == y) & mask).sum().item()
            ip = li.argmax(-1); int_ok += (ip == it).sum().item()
            ok += sum(bool(good[k].all()) and ip[k] == it[k] for k in range(len(b)))
    m.train(); return ok / len(data), tok_ok / tok_n, int_ok / len(data)

if __name__ == '__main__':
    torch.manual_seed(0); random.seed(0)
    m = Tagger(); opt = torch.optim.Adam(m.parameters(), 2e-3); lt_f = nn.CrossEntropyLoss(ignore_index=-100); li_f = nn.CrossEntropyLoss()
    tr = D['train']; EPOCHS = int(os.environ.get('EPOCHS', 4)); BS = 256
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, 3e-3, total_steps=EPOCHS * ((len(tr) + BS - 1) // BS))
    print(f'{sum(p.numel() for p in m.parameters()):,} parameters, {len(tr):,} training examples', flush=True)
    for ep in range(EPOCHS):
        random.shuffle(tr); t0 = time.time()
        for n, i in enumerate(range(0, len(tr), BS)):
            f, sh, y, it, mask = encode(tr[i:i + BS]); lt, li = m(f, sh, mask)
            loss = lt_f(lt.reshape(-1, len(TAGS)), y.reshape(-1)) + .5 * li_f(li, it)
            opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(m.parameters(), 1.0); opt.step(); sched.step()
            if n % 200 == 0: print(f'  epoch {ep + 1} step {n} loss {loss.item():.4f} ({time.time() - t0:.0f}s)', flush=True)
        a, t, ia = evaluate(m, D['test'])
        print(f'epoch {ep + 1}: held-out exactly right {a:.1%}, words {t:.1%}, intent {ia:.1%}', flush=True)
        torch.save(m.state_dict(), '/tmp/order-model-v2.pt')
    # Export: "BBXM", header length, JSON header, then each tensor as float32 row scales + int8 values.
    sd = {k: v.detach().float() for k, v in m.state_dict().items()}
    names = ['emb.weight', 'shp.weight'] + [f'gru.{w}_l{l}{r}' for l in range(LAYERS) for r in ('', '_reverse') for w in ('weight_ih', 'weight_hh', 'bias_ih', 'bias_hh')] + ['out.weight', 'out.bias', 'intent.weight', 'intent.bias']
    blobs, meta = [], []
    for n in names:
        t = sd[n]; t2 = t if t.dim() == 2 else t.unsqueeze(0)
        sc = t2.abs().amax(1).clamp(min=1e-8) / 127; q = torch.round(t2 / sc[:, None]).clamp(-127, 127).to(torch.int8)
        meta.append({'name': n, 'shape': list(t.shape)}); blobs.append(sc.numpy().astype('<f4').tobytes() + q.numpy().tobytes())
    head = json.dumps({'v': 2, 'tags': TAGS, 'intents': INTENTS, 'B': B, 'E': E, 'H': H, 'layers': LAYERS, 'tensors': meta}).encode()
    with open('/tmp/order-model.bin', 'wb') as fo:
        fo.write(b'BBXM'); fo.write(struct.pack('<I', len(head))); fo.write(head)
        for bl in blobs: fo.write(bl)
    print('order-model.bin', os.path.getsize('/tmp/order-model.bin'), 'bytes')
