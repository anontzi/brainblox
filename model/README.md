# The Brainblox order model

A small model of our own, trained only to read swap requests. It turns free wording like
`turn half a sol into usdc pls` into the assistant's command `swap 0.5 SOL to USDC`, so people do not have to
learn the commands. It runs in the browser, on the player's device, with the internet off.

| | |
|---|---|
| File | [`order-model.bin`](../order-model.bin), 475 KB |
| Parameters | 438,408 (int8 with one scale per row) |
| Architecture | Hashed character n-gram word embeddings (8,192 buckets × 48) plus a word-shape embedding, a bidirectional GRU (64 per direction), and one tag per word |
| Tags | amount, from token, from chain, to token, to chain, recipient address, refund address |
| Runs in | [`order-model.js`](../order-model.js), plain JavaScript with no libraries |
| Language | English |

## How it is used
The model only suggests. In the bunker's Assistant tab ([`order-assistant.js`](../order-assistant.js)) a typed
command is read by a strict parser first. Only a message the parser does not understand goes to the model. The
model's answer is a command, and that command goes through the same parser. The parser shows "I read that as: …",
asks for anything missing, and `review` opens the Swap form. The form checks every field again, and nothing is
signed until the player signs it with their ML-DSA key. A wrong guess can be refused or corrected; it is never sent
by itself.

## Accuracy
- 96.9% of 3,000 test requests tagged exactly right, every word. They are written in five phrasings the model
  never saw in training (for example "buy USDC using 2 SOL", "SOL to USDC, 0.5").
- 25 of 25 handwritten requests understood ([`handwritten.json`](handwritten.json)).
- What it still gets wrong: a chain name where a token could also fit, like "put 50 usdc in solana". The
  assistant shows its reading, so the player sees it before going on.

## Train it yourself
```sh
pip install torch
python3 model/data.py     # 60,000 training and 3,000 test requests, written to /tmp/order-data.json
python3 model/train.py    # a few minutes on a laptop CPU; writes /tmp/order-model.bin
```
[`features.py`](features.py) and `order-model.js` compute the same word features; the browser and PyTorch give the
same tags (checked on test requests).

## On Solana mainnet
[`tools/upload-order-model-mainnet.mjs`](../tools/upload-order-model-mainnet.mjs) puts the model on mainnet as
memo transactions, paid and signed by your own wallet: about 620 transactions, about 0.003 SOL in base fees.
Mainnet only takes ed25519 signatures and 1,232-byte transactions, so authenticity comes from a manifest
(sha256, size, piece count) signed with our ML-DSA-44 key; its public key and signature are published in memos
too. `--dry` builds every transaction without sending anything and prints the cost.
[`tools/read-order-model.mjs`](../tools/read-order-model.mjs) rebuilds the file from the chain and checks the
sha256 and the ML-DSA signature, so any app can load it from mainnet and use it.
