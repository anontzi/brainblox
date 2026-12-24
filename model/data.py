# Synthetic training data for the Brainblox order model (v2).
# Each example is a sentence, a tag per word and an intent for the whole sentence.
# Tags: O, AMT (amount), FROM / TO (token), FCH / TCH (chain of each side), RCPT (recipient address), REF (refund address).
# Intents: swap, help, show, clear, review, tokens, other.
# TRAIN templates and phrasings are for training; TEST ones are never seen in training and measure generalization.
import random, json
TAGS = ['O', 'AMT', 'FROM', 'FCH', 'TO', 'TCH', 'RCPT', 'REF']
INTENTS = ['swap', 'help', 'show', 'clear', 'review', 'tokens', 'other']
B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
CHAINS = {'sol': 'sol', 'eth': 'evm', 'base': 'evm', 'bsc': 'evm', 'hood': 'evm'}
ASSETS = {'sol': ['SOL', 'USDC', 'USDT'], 'eth': ['ETH', 'USDC', 'USDT'], 'base': ['ETH', 'USDC'], 'bsc': ['BNB', 'USDC', 'USDT'], 'hood': ['ETH', 'USDG', 'USDe']}
SYM_WORDS = {'SOL': ['sol', 'SOL', 'Sol', '$sol', 'solana', 'sols', '$SOL'], 'USDC': ['usdc', 'USDC', 'Usdc', '$usdc'], 'USDT': ['usdt', 'USDT', 'tether', 'Usdt'],
             'ETH': ['eth', 'ETH', 'Eth', 'ether', '$eth'], 'BNB': ['bnb', 'BNB', 'Bnb'], 'USDG': ['usdg', 'USDG'], 'USDe': ['usde', 'USDe', 'USDE']}
CHAIN_WORDS = {'sol': [['solana'], ['sol'], ['Solana']], 'eth': [['ethereum'], ['eth'], ['Ethereum'], ['mainnet'], ['eth', 'mainnet']], 'base': [['base'], ['Base']],
               'bsc': [['bsc'], ['bnb', 'chain'], ['binance'], ['BSC'], ['bnb'], ['binance', 'chain']], 'hood': [['robinhood'], ['hood'], ['robinhood', 'chain'], ['Robinhood']]}
STABLE = {'USDC', 'USDT', 'USDG', 'USDe'}

def typo(w, p=.12):
    if len(w) < 3 or random.random() > p: return w
    i = random.randrange(1, len(w) - 1); k = random.random()
    if k < .3: return w[:i] + w[i + 1:]                       # drop a letter
    if k < .55: return w[:i] + w[i] + w[i:]                   # double a letter
    if k < .8 and i + 1 < len(w): return w[:i] + w[i + 1] + w[i] + w[i + 2:]   # swap two
    return w[:i] + random.choice('abcdefghijklmnopqrstuvwxyz') + w[i + 1:]     # wrong letter
def words(s, tag='O', p=.12): return [(typo(w, p), tag) for w in s.split()] if s else []

def amount(F):
    r = random.random()
    if r < .45: return [random.choice(['0.2', '0.5', '1', '1.5', '2', '10', '25', '50', '100', '0.05', '3', '0.75', '12.5', '250', '0.01', '7', '1000', '5000'])]
    if r < .6: return [f'{random.uniform(0.01, 900):.{random.choice([0, 1, 2, 3])}f}']
    if r < .68: return [random.choice(['0,5', '1,5', '2,25', '0,1', '12,5', '1,000', '2,500'])]
    if r < .75: return [random.choice(['1k', '2k', '1.5k', '10k', '5K', '2.5k'])]
    if r < .82 and F in STABLE: return [random.choice(['$50', '$100', '$20', '$1k', '$250', '$12.5'])]
    if r < .82: return [random.choice(['$50', '$100', '$20', '$1k'])]
    return random.choice([['half'], ['a', 'quarter'], ['one'], ['two'], ['three'], ['five'], ['ten'], ['two', 'and', 'a', 'half'],
                          ['one', 'and', 'a', 'half'], ['setengah'], ['a', 'half'], ['three', 'and', 'a', 'half']])
def sol_addr(): return ''.join(random.choice(B58) for _ in range(random.randint(32, 44)))
def evm_addr(): return '0x' + ''.join(random.choice('0123456789abcdefABCDEF') for _ in range(40))
def addr(chain): return sol_addr() if CHAINS[chain] == 'sol' else evm_addr()

VERBS = ['swap', 'convert', 'exchange', 'trade', 'change', 'turn', 'switch', 'move', 'flip', 'sell', 'swp', 'swap me', 'bridge', 'swapp', 'convrt', 'xchange', 'cash', 'rotate']
FILL_PRE = ['', '', '', 'hey', 'yo', 'pls', 'please', 'can you', 'could you', 'i want to', 'i wanna', 'i need to', 'help me', 'bro', 'ok', 'lets',
            'i would love to', 'id like to', 'kindly', 'yo can u', 'gm', 'would you', 'i really want to', 'go ahead and', 'time to', 'just', 'quickly', 'hi there',
            'ok so', 'alright', 'hey bro can you', 'i think i want to', 'so basically i want to', 'listen', 'quick one', 'yo fam']
FILL_POST = ['', '', '', 'pls', 'please', 'thanks', 'now', 'asap', 'thx', 'ty', 'right now', 'quick', 'bro', 'fam', 'thank you so much', 'when you can',
             'before the price moves', 'if possible', 'cheers', 'lol', 'ok']
LONG = ['i have been holding for a while and now i want to', 'fees look low today so i want to', 'my friend told me to', 'before i go to sleep i want to',
        'i got paid today and i want to', 'since the market is quiet i want to', 'for my savings i want to']
NOISE = ['my', 'the', 'some', 'just', 'real', 'fast', 'also', 'then', 'token', 'coins', 'tokens', 'all', 'today', 'now', 'like', 'really', 'man', 'lol', 'for me', 'actually', 'uh', 'umm']
CONN = ['to', 'for', 'into', 'in', 'as', '->', '=>', 'towards', 'and get', 'for some', 'and receive', 'to get', 'in exchange for', 'over to']
WANT = ['i want', 'i need', 'i wanna get', 'i would like', 'need', 'want', 'gimme', 'give me', 'i wanna have', 'looking for', 'get me']

def sample(templates, train):
    fc = random.choice(list(ASSETS)); F = random.choice(ASSETS[fc])
    tc = fc if random.random() < .55 else random.choice(list(ASSETS))
    T = random.choice([a for a in ASSETS[tc] if not (tc == fc and a == F)] or ASSETS[tc])
    if tc == fc and T == F: return None
    show_fc = random.random() < .45; show_tc = random.random() < .5 or (tc != fc and random.random() < .7)
    sym = lambda s, tag: [(typo(random.choice(SYM_WORDS[s]), .15), tag)]
    S = {'amt': [(w, 'AMT') for w in amount(F)], 'F': sym(F, 'FROM'), 'T': sym(T, 'TO'),
         'fch': ([(w, 'O') for w in random.choice(['on', 'from', 'on', 'in', 'on the']).split()] + [(typo(w, .06), 'FCH') for w in random.choice(CHAIN_WORDS[fc])]) if show_fc else [],
         'tch': ([(w, 'O') for w in random.choice(['on', 'on', 'to', 'in', 'on the']).split()] + [(typo(w, .06), 'TCH') for w in random.choice(CHAIN_WORDS[tc])]) if show_tc else [],
         'tchn': [(w, 'TCH') for w in random.choice(CHAIN_WORDS[tc])], 'fchn': [(w, 'FCH') for w in random.choice(CHAIN_WORDS[fc])],
         'conn': words(random.choice(CONN)), 'want': words(random.choice(WANT)),
         'pre': words(random.choice(FILL_PRE + (LONG if random.random() < .15 else []))), 'post': words(random.choice(FILL_POST)), 'verb': words(random.choice(VERBS), p=.1)}
    S['rc'] = (words(random.choice(['to', 'send to', 'send it to', 'recipient', 'deliver to', 'receiver', 'my wallet', 'to wallet', 'into', 'and send it to', 'payout to', 'my address is', 'land it in'])) + [(addr(tc), 'RCPT')]) if random.random() < .45 else []
    S['rf'] = (words(random.choice(['refund', 'refund to', 'refund address', 'if it fails send back to', 'return to', 'refunds to', 'fallback', 'if anything goes wrong refund', 'send it back to'])) + [(addr(fc), 'REF')]) if random.random() < .35 else []
    if random.random() < .5: S['rc'], S['rf'] = S['rf'], S['rc']
    out = []
    for part in random.choice(templates).split():
        out += S[part[1:-1]] if part.startswith('{') else words(part)
    if train and random.random() < .35:
        for _ in range(random.randint(1, 3)): out.insert(random.randint(0, len(out)), (random.choice(NOISE), 'O'))
    if not any(t == 'FROM' for _, t in out) or not any(t == 'TO' for _, t in out): return None
    return out

TRAIN_T = [
    '{pre} {verb} {amt} {F} {fch} {conn} {T} {tch} {rc} {rf} {post}',
    '{pre} {verb} {amt} {F} {fch} {conn} {T} {tch} {rc} {rf} {post}',
    '{pre} {amt} {F} {fch} {conn} {T} {tch} {rc} {rf} {post}',
    '{pre} {verb} {amt} {F} from {fchn} to {tchn} {T} {rc} {rf} {post}',
    '{pre} {verb} {amt} {F} {fch} to {tchn} {T} {rc} {rf} {post}',
    '{pre} {verb} {amt} {fchn} {F} to {tchn} {T} {rc} {rf} {post}',
    '{pre} {want} {T} {tch} for {amt} {F} {fch} {rc} {rf} {post}',
    '{pre} {want} some {T} {tch} for my {amt} {F} {fch} {rc} {rf} {post}',
    '{pre} {verb} {amt} {F} {fch} to {T} {tch} {rc} {rf} {post}',
    '{pre} {verb} {amt} {F} {fch} for {T} {tch} {rc} {rf} {post}',
    '{amt} {F} {fch} -> {T} {tch} {rc} {rf}',
    '{pre} get me {T} {tch} with {amt} {F} {fch} {rc} {rf} {post}',
    '{pre} turn my {amt} {F} {fch} into {T} {tch} {rc} {rf} {post}',
    '{pre} {verb} {F} {fch} to {T} {tch} amount {amt} {rc} {rf} {post}',
    '{pre} sell {amt} {F} {fch} for {T} {tch} {rc} {rf} {post}',
    '{pre} use {amt} {F} {fch} to buy {T} {tch} {rc} {rf} {post}',
    '{verb} {amt} of my {F} {fch} to {T} {tch} {rc} {rf}',
    '{pre} {verb} {amt} {F} {fch} {rc} to {T} {tch} {rf} {post}',
    '{pre} {verb} {amt} worth of {F} {fch} {conn} {T} {tch} {rc} {rf} {post}',
    '{pre} {T} {tch} is what i want , pay with {amt} {F} {fch} {rc} {rf} {post}',
    '{pre} take {amt} {F} {fch} {rc} and make it {T} {tch} {rf} {post}',
    '{pre} {verb} {F} {fch} {conn} {T} {tch} , {amt} {rc} {rf} {post}',
    '{pre} {want} {T} {tch} spending {amt} {F} {fch} {rc} {rf} {post}',
    '{pre} pick up {T} {tch} with {amt} {F} {fch} {rc} {rf} {post}',
    '{pre} {T} {tch} please , paying {amt} {F} {fch} {rc} {rf} {post}',
]
TEST_T = [
    '{pre} i would like to {verb} {amt} {F} {fch} and get {T} {tch} {rc} {rf} {post}',
    '{pre} buy {T} {tch} using {amt} {F} {fch} {rc} {rf} {post}',
    '{F} {fch} to {T} {tch} , {amt} {rc} {rf}',
    '{pre} put {amt} {F} {fch} in {T} {tch} {rc} {rf} {post}',
    '{pre} {amt} {F} {fch} for {T} {tch} please {rc} {rf}',
    '{pre} grab me {T} {tch} paying {amt} {F} {fch} {rc} {rf} {post}',
    '{pre} i am swapping {amt} {F} {fch} over into {T} {tch} {rc} {rf} {post}',
]

# Messages that are not a swap, by intent. The last few of each are kept for the test set only.
PHRASES = {
    'help': ['help', 'what can you do', 'how does this work', 'commands', 'what do i type', 'im lost', 'show me the commands', 'how do i use this',
             'what are the commands', 'how do i swap', 'can you help', 'instructions', 'what should i write', 'i dont get it', 'how to use', 'guide me',
             'help me out', 'i need help', 'how do i start', 'what are my options', 'explain how this works', 'what is this', 'how does the assistant work',
             'tutorial', 'teach me', 'what can i ask', 'show help', 'list commands', 'manual', 'how do i make an order', 'confused', 'any tips',
             'walk me through it', 'what commands are there', 'i need a hand', 'how do i do a swap'],
    'show': ['show', 'show my order', 'whats my order', 'where are we', 'order status', 'what did you get', 'show me the order', 'what do we have so far',
             'current order', 'what is in my order', 'recap', 'what did i order', 'status', 'show it again', 'what is the order now', 'display the order',
             'read it back', 'what have you filled in', 'show details', 'whats in the form', 'repeat the order', 'what did you understand', 'order details',
             'let me see it', 'can i see the order', 'go over it again', 'summary', 'summarize'],
    'clear': ['clear', 'start over', 'cancel', 'reset', 'forget it', 'nevermind', 'new order', 'cancel that', 'scrap that', 'never mind', 'delete the order',
              'wipe it', 'undo all that', 'drop it', 'start again', 'from scratch', 'cancel the order', 'abort', 'remove the order', 'clear everything',
              'restart', 'let me redo it', 'i changed my mind', 'throw it away', 'empty it', 'stop this order', 'begin again', 'do over'],
    'review': ['review', 'looks good', 'sign it', 'confirm', 'thats right go ahead', 'ok sign', 'yes thats correct', 'go ahead', 'perfect sign it', 'proceed',
               'yes do it', 'all good', 'correct', 'lets sign', 'send it to review', 'ready', 'approve', 'lgtm', 'yes', 'yep thats it', 'right', 'confirmed',
               'continue', 'next step', 'ship it', 'open the form', 'take me to signing', 'thats it', 'exactly', 'sounds right'],
    'tokens': ['tokens', 'what tokens', 'which coins can i swap', 'supported chains', 'list tokens', 'what can i swap', 'which chains', 'what assets do you support',
               'supported tokens', 'what coins', 'available tokens', 'list chains', 'do you support usdc', 'can i swap bnb', 'is base supported',
               'which networks', 'what pairs', 'what currencies', 'can i use ethereum', 'networks supported', 'which stablecoins', 'what can i trade',
               'which tokens are supported', 'show tokens', 'coin list'],
    'other': ['hello', 'gm', 'whats the price of sol', 'who made you', 'tell me a joke', 'weather today', 'buy me a pizza', 'how are you', 'good morning',
              'is sol going up', 'what is brainblox', 'thanks', 'lol', 'what time is it', 'are you a robot', 'i love this game', 'wen moon', 'whats up bro',
              'how do i play', 'where is the bunker', 'sing a song', 'what is post quantum', 'nice', 'cool', 'who are you', 'how much is eth',
              'send me free sol', 'what is my balance', 'i lost my keys', 'hi', 'good night', 'gn', 'you are great', 'i am bored', 'whats new',
              'where do i find glitches', 'how do i get xp', 'is this safe', 'when airdrop', 'what is ml dsa', 'hey there', 'yo', 'thank you',
              'what is the meaning of life', 'play music', 'open the leaderboard', 'how many players', 'bye', 'see you'],
}
TEST_PHRASES = {   # never used in training
    'help': ['what am i supposed to type', 'how do i order something', 'can you explain the commands'],
    'show': ['what does the order look like', 'show me what you have', 'where is my order at'],
    'clear': ['wipe everything and start fresh', 'cancel all of it', 'lets start from zero'],
    'review': ['yes please go ahead', 'that is correct, continue', 'all correct'],
    'tokens': ['which coins work here', 'what tokens can i use', 'supported coins please'],
    'other': ['what is your name', 'how is the weather', 'i like turtles'],
}
def intent_sample(intent, train):
    pool = PHRASES[intent] if train else TEST_PHRASES[intent]
    s = random.choice(pool)
    pre = random.choice(['', '', '', 'hey', 'yo', 'ok', 'pls', 'bro', 'um']) if random.random() < .4 else ''
    post = random.choice(['', '', 'pls', 'please', 'thanks', 'bro', 'now', '?', 'lol']) if random.random() < .4 else ''
    out = words(pre) + words(s, p=.1) + [(w, 'O') for w in post.split() if w != '?']
    return out or [(s, 'O')]

def make(n, train, seed):
    random.seed(seed); out = []; T = TRAIN_T if train else TEST_T
    while len(out) < n:
        if random.random() < .82:
            s = sample(T, train)
            if s: out.append([s, 'swap'])
        else:
            it = random.choice(INTENTS[1:]); out.append([intent_sample(it, train), it])
    return out
if __name__ == '__main__':
    tr, te = make(400000, True, 1), make(6000, False, 2)
    json.dump({'train': tr, 'test': te, 'tags': TAGS, 'intents': INTENTS}, open('/tmp/order-data.json', 'w'))
    for s, it in tr[:6] + te[:4]: print(it, '|', ' '.join(f'{w}/{t}' if t != 'O' else w for w, t in s))
