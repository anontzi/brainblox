# Token features for the order model. order-model.js does exactly the same in the browser; keep the two in step.
import re
TOKEN = re.compile(r'0x[0-9a-fA-F]{40}|[1-9A-HJ-NP-Za-km-z]{32,44}|\$?\d+(?:[.,]\d+)?[kK]?|\$?\d*\.\d+[kK]?|[A-Za-z$]+|->|→|=>|,')
B = 32768
SYMS = {'sol', 'solana', 'sols', '$sol', 'usdc', '$usdc', 'usdt', 'tether', 'eth', 'ether', '$eth', 'bnb', 'usdg', 'usde'}
CHAINWORDS = {'solana', 'sol', 'ethereum', 'eth', 'mainnet', 'base', 'bsc', 'bnb', 'chain', 'binance', 'robinhood', 'hood'}
AMTWORDS = {'half', 'quarter', 'a', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'and', 'setengah'}
def fnv(s):
    h = 0x811c9dc5
    for b in s.encode(): h = ((h ^ b) * 0x01000193) & 0xffffffff
    return h
# shapes: 0 word, 1 number, 2 Solana address, 3 EVM address, 4 arrow or comma, 5 token word, 6 chain word, 7 amount word, 8 dollar amount
def shape(w):
    if re.fullmatch(r'0x[0-9a-fA-F]{40}', w): return 3
    if re.fullmatch(r'[1-9A-HJ-NP-Za-km-z]{32,44}', w): return 2
    if re.fullmatch(r'\$(\d+(?:[.,]\d+)?|\d*\.\d+)[kK]?', w): return 8
    if re.fullmatch(r'(\d+(?:[.,]\d+)?|\d*\.\d+)[kK]?', w): return 1
    if w in ('->', '→', '=>', ','): return 4
    l = w.lower()
    if l in SYMS: return 5
    if l in CHAINWORDS: return 6
    if l in AMTWORDS: return 7
    return 0
def feats(w):
    s = shape(w)
    if s in (1, 2, 3, 8): return s, []          # numbers and addresses: the shape says it all
    l = w.lower(); p = '<' + l + '>'
    f = ['w:' + l, 'p:' + l[:3], 's:' + l[-3:]] + ['t:' + p[i:i + 3] for i in range(len(p) - 2)] + ['q:' + p[i:i + 4] for i in range(len(p) - 3)]
    return s, [1 + fnv(x) % (B - 1) for x in f][:24]   # index 0 is padding
def tokenize(text): return TOKEN.findall(text)
