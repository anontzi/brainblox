# Q404 Chat: a small transformer trained from random weights. It reads each word as groups of letters,
# so a typo still looks almost like the right word. It writes answers one word at a time.
import random, re, time
import numpy as np, jax, jax.numpy as jnp
from data import T, sample, clean, typo
L, D, H, N, B, G = 48, 128, 4, 3, 4096, 20
WEIGHTS = __file__.replace('train.py', 'q404chat.npz')
rtok = lambda s: re.findall(r"[A-Za-z0-9]+|[^A-Za-z0-9 ]", s)
V = ['<pad>', '<a>', '<end>'] + sorted(set(w for _, (_, a) in T.items() for w in rtok(a))); I = {w: i for i, w in enumerate(V)}
def fnv(s):
    h = 0x811c9dc5
    for c in s.encode(): h = ((h ^ c) * 0x01000193) & 0xffffffff
    return h
def grams(w):
    p = '<' + w + '>'
    f = ['w:' + w] + [p[i:i+n] for n in (2, 3, 4) for i in range(len(p)-n+1)]
    return [1 + fnv(x) % (B-1) for x in f[:G]]
def encode_q(q): return [grams(w) for w in re.findall(r"[a-z0-9]+|[?!]", clean(q))][:16]
def fill(ng, ids, row, q, ans):
    n = len(q)
    for j, g in enumerate(q): ng[row, j, :len(g)] = g
    ids[row, n] = 1; ids[row, n+1:n+1+len(ans)] = ans
    return n
def batch(rng, size=64):
    ng = np.zeros((size, L, G), np.int32); ids = np.zeros((size, L), np.int32); y = np.zeros((size, L), np.int32)
    for i in range(size):
        q, a = sample(rng)
        q = ' '.join(typo(w, rng) if rng.random() < .2 else w for w in q.split())
        ans = [I[w] for w in rtok(a)]
        n = fill(ng, ids, i, encode_q(q), ans); y[i, n:n+len(ans)+1] = ans + [2]
    return ng, ids, y
def init(key):
    def m(a, b):
        nonlocal key; key, k = jax.random.split(key); return jax.random.normal(k, (a, b)) * .02
    p = {'g': m(B, D) * 4, 'e': m(len(V), D), 'p': m(L, D), 'n': jnp.ones(D), 'out': m(D, len(V))}
    p['b'] = [{'qkv': m(D, 3*D), 'o': m(D, D), 'u': m(D, 4*D), 'd': m(4*D, D), 'n1': jnp.ones(D), 'n2': jnp.ones(D)} for _ in range(N)]
    return p
def norm(x, g): return x / jnp.sqrt(jnp.mean(x*x, -1, keepdims=True) + 1e-5) * g
def forward(p, ng, ids):
    on = (ng > 0)[..., None]
    words = (p['g'][ng] * on).sum(2) / jnp.sqrt(on.sum(2) + 1e-5)
    h = words + p['e'][ids] * (ids > 0)[..., None] + p['p']
    n, t, _ = h.shape
    mask = jnp.tril(jnp.ones((t, t), bool))
    for b in p['b']:
        q, k, v = jnp.split(norm(h, b['n1']) @ b['qkv'], 3, -1)
        s = lambda z: z.reshape(n, t, H, D//H).transpose(0, 2, 1, 3)
        w = jax.nn.softmax(jnp.where(mask, s(q) @ s(k).transpose(0, 1, 3, 2) / (D//H)**.5, -1e9))
        h = h + (w @ s(v)).transpose(0, 2, 1, 3).reshape(n, t, D) @ b['o']
        h = h + jax.nn.gelu(norm(h, b['n2']) @ b['u']) @ b['d']
    return norm(h, p['n']) @ p['out']
def loss(p, ng, ids, y):
    lp = jax.nn.log_softmax(forward(p, ng, ids)); m = y > 0
    return -(jnp.take_along_axis(lp, y[..., None], -1)[..., 0] * m).sum() / m.sum()
@jax.jit
def step(p, m, v, t, ng, ids, y, lr):
    l, g = jax.value_and_grad(loss)(p, ng, ids, y)
    m = jax.tree.map(lambda a, b: .9*a + .1*b, m, g); v = jax.tree.map(lambda a, b: .99*a + .01*b*b, v, g)
    p = jax.tree.map(lambda w, a, b: w - lr * (a/(1-.9**t)) / (jnp.sqrt(b/(1-.99**t)) + 1e-8), p, m, v)
    return p, m, v, l
run = jax.jit(forward)
def reply(p, q):
    ng = np.zeros((1, L, G), np.int32); ids = np.zeros((1, L), np.int32)
    n = fill(ng, ids, 0, encode_q(q), []); out = []
    for pos in range(n, L-1):
        j = int(run(p, ng, ids)[0, pos].argmax())
        if j == 2: break
        out.append(V[j]); ids[0, pos+1] = j
    return re.sub(r" ([.?!,:])", r"\1", ' '.join(out)).replace('1. 5', '1.5')
def save(p):
    leaves = jax.tree.leaves(p)
    np.savez(WEIGHTS, *[np.asarray(a, np.float16) for a in leaves])
def load():
    tree = jax.tree.structure(init(jax.random.PRNGKey(0)))
    z = np.load(WEIGHTS)
    return jax.tree.unflatten(tree, [jnp.asarray(z['arr_%d' % i], jnp.float32) for i in range(len(z.files))])
def score(p):
    from unseen import TESTS
    bad = [(k, q, a) for k, q in TESTS for a in [reply(p, q)] if a.replace(' ', '') != T[k][1].replace(' ', '')]
    return len(TESTS) - len(bad), len(TESTS), bad
if __name__ == '__main__':
    rng = random.Random(1); p = init(jax.random.PRNGKey(0))
    print('parameters', sum(a.size for a in jax.tree.leaves(p)), flush=True)
    m = jax.tree.map(jnp.zeros_like, p); v = jax.tree.map(jnp.zeros_like, p)
    t0 = time.time(); total = 300
    t = 0
    while time.time() - t0 < total:
        t += 1; lr = 2e-3 * min(1, t/100) * max(.1, 1 - (time.time()-t0)/total)
        p, m, v, l = step(p, m, v, t, *batch(rng), lr)
        if t % 200 == 0: print(t, round(float(l), 4), int(time.time()-t0), 's', flush=True)
    save(p)
    ok, n, bad = score(p); print('unseen questions right:', ok, 'of', n)
    for k, q, a in bad: print('  WRONG', repr(q), '->', a)
