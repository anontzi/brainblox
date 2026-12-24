# Writes order-model.bin from a training checkpoint (train.py calls the same code at the end).
# Run: python3 export.py [/tmp/order-model-v2.pt] [/tmp/order-model.bin]
import json, struct, os, sys, torch
from train import TAGS, INTENTS, B, E, H, LAYERS, Tagger
m = Tagger(); m.load_state_dict(torch.load(sys.argv[1] if len(sys.argv) > 1 else '/tmp/order-model-v2.pt'))
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/order-model.bin'
# Export: "BBXM", header length, JSON header, then each tensor as float32 row scales + int8 values.
sd = {k: v.detach().float() for k, v in m.state_dict().items()}
names = ['emb.weight', 'shp.weight'] + [f'gru.{w}_l{l}{r}' for l in range(LAYERS) for r in ('', '_reverse') for w in ('weight_ih', 'weight_hh', 'bias_ih', 'bias_hh')] + ['out.weight', 'out.bias', 'intent.weight', 'intent.bias']
blobs, meta = [], []
for n in names:
    t = sd[n]; t2 = t if t.dim() == 2 else t.unsqueeze(0)
    sc = t2.abs().amax(1).clamp(min=1e-8) / 127; q = torch.round(t2 / sc[:, None]).clamp(-127, 127).to(torch.int8)
    meta.append({'name': n, 'shape': list(t.shape)}); blobs.append(sc.numpy().astype('<f4').tobytes() + q.numpy().tobytes())
head = json.dumps({'v': 2, 'tags': TAGS, 'intents': INTENTS, 'B': B, 'E': E, 'H': H, 'layers': LAYERS, 'tensors': meta}).encode()
with open(OUT, 'wb') as fo:
    fo.write(b'BBXM'); fo.write(struct.pack('<I', len(head))); fo.write(head)
    for bl in blobs: fo.write(bl)
print('order-model.bin', os.path.getsize(OUT), 'bytes')
