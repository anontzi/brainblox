# Trains the Brainblox order model: a small bidirectional GRU that tags each word of a swap request.
# Run: python3 data.py && python3 train.py   (CPU is enough; a few minutes)
import json, random, struct, torch, torch.nn as nn
from features import feats, B
D = json.load(open('/tmp/order-data.json')); TAGS = D['tags']; T2I = {t: i for i, t in enumerate(TAGS)}
E, H, MAXF = 48, 64, 16
class Tagger(nn.Module):
    def __init__(s):
        super().__init__(); s.emb = nn.Embedding(B, E, padding_idx=0); s.shp = nn.Embedding(8, E)
        s.gru = nn.GRU(E, H, batch_first=True, bidirectional=True); s.out = nn.Linear(2 * H, len(TAGS))
    def forward(s, f, sh):
        x = s.emb(f).sum(2) + s.shp(sh)
        y, _ = s.gru(torch.tanh(x)); return s.out(y)
def encode(batch):
    L = max(len(x) for x in batch)
    f = torch.zeros(len(batch), L, MAXF, dtype=torch.long); sh = torch.zeros(len(batch), L, dtype=torch.long); y = torch.full((len(batch), L), -100)
    for i, s in enumerate(batch):
        for j, (w, t) in enumerate(s):
            k, ix = feats(w); sh[i, j] = k; f[i, j, :len(ix)] = torch.tensor(ix, dtype=torch.long) if ix else f[i, j, :0]; y[i, j] = T2I[t]
    return f, sh, y
def accuracy(m, data):
    m.eval(); ok = tok = tokok = 0
    with torch.no_grad():
        for i in range(0, len(data), 256):
            b = data[i:i + 256]; f, sh, y = encode(b); p = m(f, sh).argmax(-1)
            mask = y != -100; tok += mask.sum().item(); tokok += ((p == y) & mask).sum().item()
            ok += sum(bool(((p[k] == y[k]) | ~mask[k]).all()) for k in range(len(b)))
    m.train(); return ok / len(data), tokok / tok
torch.manual_seed(0); random.seed(0)
m = Tagger(); opt = torch.optim.Adam(m.parameters(), 3e-3); lossf = nn.CrossEntropyLoss(ignore_index=-100)
tr = D['train']
sched = torch.optim.lr_scheduler.StepLR(opt, 3, 0.5)
for ep in range(8):
    random.shuffle(tr)
    for i in range(0, len(tr), 128):
        f, sh, y = encode(tr[i:i + 128]); loss = lossf(m(f, sh).reshape(-1, len(TAGS)), y.reshape(-1))
        opt.zero_grad(); loss.backward(); opt.step()
    sched.step(); a, t = accuracy(m, D['test']); print(f'epoch {ep + 1}: held-out sentences exactly right {a:.1%}, words {t:.1%}', flush=True)
torch.save(m.state_dict(), '/tmp/order-model.pt')
# Export: JSON header, then each tensor as int8 with one float32 scale per row.
sd = {k: v.detach().float() for k, v in m.state_dict().items()}
names = ['emb.weight', 'shp.weight', 'gru.weight_ih_l0', 'gru.weight_hh_l0', 'gru.bias_ih_l0', 'gru.bias_hh_l0',
         'gru.weight_ih_l0_reverse', 'gru.weight_hh_l0_reverse', 'gru.bias_ih_l0_reverse', 'gru.bias_hh_l0_reverse', 'out.weight', 'out.bias']
blobs, meta = [], []
for n in names:
    t = sd[n]; t2 = t if t.dim() == 2 else t.unsqueeze(0)
    sc = t2.abs().amax(1).clamp(min=1e-8) / 127; q = torch.round(t2 / sc[:, None]).clamp(-127, 127).to(torch.int8)
    meta.append({'name': n, 'shape': list(t.shape)}); blobs.append(sc.numpy().astype('<f4').tobytes() + q.numpy().tobytes())
head = json.dumps({'v': 1, 'tags': TAGS, 'B': B, 'E': E, 'H': H, 'tensors': meta}).encode()
with open('/tmp/order-model.bin', 'wb') as fo:
    fo.write(b'BBXM'); fo.write(struct.pack('<I', len(head))); fo.write(head)
    for bl in blobs: fo.write(bl)
import os; print('order-model.bin', os.path.getsize('/tmp/order-model.bin'), 'bytes')
