# Synthetic training data for the Brainblox order model: free-form swap requests, each token tagged with what it is.
# Tags: O, AMT (amount), FROM / TO (token), FCH / TCH (chain of each side), RCPT (recipient address), REF (refund address).
# Two template sets: TRAIN templates for training, TEST templates (never seen in training) to measure generalization.
import random, re, json
TAGS = ['O', 'AMT', 'FROM', 'FCH', 'TO', 'TCH', 'RCPT', 'REF']
B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
CHAINS = {'sol': 'sol', 'eth': 'evm', 'base': 'evm', 'bsc': 'evm', 'hood': 'evm'}
ASSETS = {'sol': ['SOL', 'USDC', 'USDT'], 'eth': ['ETH', 'USDC', 'USDT'], 'base': ['ETH', 'USDC'], 'bsc': ['BNB', 'USDC', 'USDT'], 'hood': ['ETH', 'USDG', 'USDe']}
SYM_WORDS = {'SOL': ['sol', 'SOL', 'Sol', '$sol', 'solana', 'sols'], 'USDC': ['usdc', 'USDC', 'Usdc', '$usdc'], 'USDT': ['usdt', 'USDT', 'tether', 'Usdt'],
             'ETH': ['eth', 'ETH', 'Eth', 'ether', '$eth'], 'BNB': ['bnb', 'BNB', 'Bnb'], 'USDG': ['usdg', 'USDG'], 'USDe': ['usde', 'USDe', 'USDE']}
CHAIN_WORDS = {'sol': [['solana'], ['sol'], ['Solana']], 'eth': [['ethereum'], ['eth'], ['Ethereum'], ['mainnet']], 'base': [['base'], ['Base']],
               'bsc': [['bsc'], ['bnb', 'chain'], ['binance'], ['BSC'], ['bnb']], 'hood': [['robinhood'], ['hood'], ['robinhood', 'chain'], ['Robinhood']]}
AMT_WORDS = [['half'], ['a', 'quarter'], ['one'], ['two'], ['three'], ['five'], ['ten']]
def amount():
    r = random.random()
    if r < .6: return [random.choice(['0.2', '0.5', '1', '1.5', '2', '10', '25', '50', '100', '0.05', '3', '0.75', '12.5', '250', '0.01', '7', '1000'])]
    if r < .8: return [f'{random.uniform(0.01, 500):.{random.choice([0, 1, 2, 3])}f}']
    return random.choice(AMT_WORDS)
def sol_addr(): return ''.join(random.choice(B58) for _ in range(random.randint(32, 44)))
def evm_addr(): return '0x' + ''.join(random.choice('0123456789abcdefABCDEF') for _ in range(40))
def addr(chain): return sol_addr() if CHAINS[chain] == 'sol' else evm_addr()
VERBS = ['swap', 'convert', 'exchange', 'trade', 'change', 'turn', 'switch', 'move', 'flip', 'sell', 'swp', 'swap me', 'bridge']
FILL_PRE = ['', '', '', 'hey', 'yo', 'pls', 'please', 'can you', 'could you', 'i want to', 'i wanna', 'i need to', 'help me', 'bro', 'ok', 'lets',
            'i would love to', 'id like to', 'kindly', 'yo can u', 'gm', 'would you', 'i really want to', 'go ahead and', 'time to', 'just', 'quickly', 'hi there']
FILL_POST = ['', '', '', 'pls', 'please', 'thanks', 'now', 'asap', 'thx', 'ty', 'right now', 'quick']
def typo(w):
    if len(w) < 4 or random.random() > .12: return w
    i = random.randrange(1, len(w) - 1); k = random.random()
    return w[:i] + w[i + 1:] if k < .5 else w[:i] + w[i + 1] + w[i] + w[i + 2:]
NOISE = ['my', 'the', 'some', 'just', 'real', 'fast', 'also', 'then', 'token', 'coins', 'tokens', 'all', 'today', 'now', 'like', 'really', 'man', 'lol', 'for me']
CONN = ['to', 'for', 'into', 'in', 'as', '->', '=>', 'towards', 'and get', 'for some', 'and receive', 'to get']
def words(s, tag='O'): return [(typo(w), tag) for w in s.split()] if s else []

def sample(templates):
    fc = random.choice(list(ASSETS)); F = random.choice(ASSETS[fc])
    tc = fc if random.random() < .55 else random.choice(list(ASSETS))
    T = random.choice([a for a in ASSETS[tc] if not (tc == fc and a == F)] or ASSETS[tc])
    if tc == fc and T == F: return None
    show_fc = random.random() < .45; show_tc = random.random() < .5 or (tc != fc and random.random() < .7)
    S = {'amt': [(w, 'AMT') for w in amount()],
         'F': [(random.choice(SYM_WORDS[F]), 'FROM')], 'T': [(random.choice(SYM_WORDS[T]), 'TO')],
         'fch': ([(w, 'O') for w in random.choice(['on', 'from', 'on', 'in']).split()] + [(w, 'FCH') for w in random.choice(CHAIN_WORDS[fc])]) if show_fc else [],
         'tch': ([(w, 'O') for w in random.choice(['on', 'on', 'to', 'in']).split()] + [(w, 'TCH') for w in random.choice(CHAIN_WORDS[tc])]) if show_tc else [],
         'conn': words(random.choice(CONN)),
         'tchn': [(w, 'TCH') for w in random.choice(CHAIN_WORDS[tc])], 'fchn': [(w, 'FCH') for w in random.choice(CHAIN_WORDS[fc])],
         'want': words(random.choice(['i want', 'i need', 'i wanna get', 'i would like', 'need', 'want', 'gimme', 'give me'])),
         'pre': words(random.choice(FILL_PRE)), 'post': words(random.choice(FILL_POST)), 'verb': words(random.choice(VERBS))}
    r = random.random()
    S['rc'] = (words(random.choice(['to', 'send to', 'send it to', 'recipient', 'deliver to', 'receiver', 'my wallet', 'to wallet', 'into'])) + [(addr(tc), 'RCPT')]) if r < .45 else []
    r = random.random()
    S['rf'] = (words(random.choice(['refund', 'refund to', 'refund address', 'if it fails send back to', 'return to', 'refunds to', 'fallback'])) + [(addr(fc), 'REF')]) if r < .35 else []
    if random.random() < .5: S['rc'], S['rf'] = S['rf'], S['rc']   # order of the address clauses varies
    out = []
    for part in random.choice(templates).split():
        if part.startswith('{'): out += S[part[1:-1]]
        else: out += words(part)
    if templates is TRAIN_T and random.random() < .35:
        for _ in range(random.randint(1, 2)): out.insert(random.randint(0, len(out)), (random.choice(NOISE), 'O'))
    if not any(t == 'FROM' for _, t in out) or not any(t == 'TO' for _, t in out): return None
    return out

TRAIN_T = [
    '{pre} {verb} {amt} {F} from {fchn} to {tchn} {T} {rc} {rf} {post}',
    '{pre} {verb} {amt} {F} {fch} to {tchn} {T} {rc} {rf} {post}',
    '{pre} {verb} {amt} {fchn} {F} to {tchn} {T} {rc} {rf} {post}',
    '{pre} {want} {T} {tch} for {amt} {F} {fch} {rc} {rf} {post}',
    '{pre} {want} some {T} {tch} for my {amt} {F} {fch} {rc} {rf} {post}',
    '{pre} {verb} {amt} {F} {fch} {conn} {T} {tch} {rc} {rf} {post}',
    '{pre} {verb} {amt} {F} {fch} {conn} {T} {tch} {rc} {rf} {post}',
    '{pre} {amt} {F} {fch} {conn} {T} {tch} {rc} {rf} {post}',
    '{pre} {verb} {amt} {F} {fch} to {T} {tch} {rc} {rf} {post}',
    '{pre} {verb} {amt} {F} {fch} for {T} {tch} {rc} {rf} {post}',
    '{pre} {verb} {amt} {F} {fch} into {T} {tch} {rc} {rf} {post}',
    '{amt} {F} {fch} -> {T} {tch} {rc} {rf}',
    '{amt} {F} {fch} to {T} {tch} {rc} {rf}',
    '{pre} i want {T} {tch} for {amt} {F} {fch} {rc} {rf} {post}',
    '{pre} get me {T} {tch} with {amt} {F} {fch} {rc} {rf} {post}',
    '{pre} turn my {amt} {F} {fch} into {T} {tch} {rc} {rf} {post}',
    '{pre} {verb} {F} {fch} to {T} {tch} amount {amt} {rc} {rf} {post}',
    '{pre} sell {amt} {F} {fch} for {T} {tch} {rc} {rf} {post}',
    '{pre} use {amt} {F} {fch} to buy {T} {tch} {rc} {rf} {post}',
    '{verb} {amt} of my {F} {fch} to {T} {tch} {rc} {rf}',
    '{pre} {verb} {amt} {F} {fch} {rc} {rf} to {T} {tch} {post}',
]
TEST_T = [
    '{pre} i would like to {verb} {amt} {F} {fch} and get {T} {tch} {rc} {rf} {post}',
    '{pre} buy {T} {tch} using {amt} {F} {fch} {rc} {rf} {post}',
    '{F} {fch} to {T} {tch} , {amt} {rc} {rf}',
    '{pre} put {amt} {F} {fch} in {T} {tch} {rc} {rf} {post}',
    '{pre} {amt} {F} {fch} for {T} {tch} please {rc} {rf}',
]
def make(n, templates, seed):
    random.seed(seed); out = []
    while len(out) < n:
        s = sample(templates)
        if s: out.append(s)
    return out
if __name__ == '__main__':
    tr, te = make(60000, TRAIN_T, 1), make(3000, TEST_T, 2)
    json.dump({'train': tr, 'test': te, 'tags': TAGS}, open('/tmp/order-data.json', 'w'))
    for s in tr[:4] + te[:3]: print(' '.join(f'{w}/{t}' if t != 'O' else w for w, t in s))
