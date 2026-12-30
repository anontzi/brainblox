# Brainblox Q404-0.1

> Our chat model is [Q404 Spark](SPARK.md). This page is about Q404-0.1, the model that reads swap orders.

A model of our own, trained only to read swap requests. It turns free wording like `turn half a sol into usdc pls`
into the assistant's command `swap 0.5 SOL to USDC`, and it tells what a message is for: a swap, help, show the
order, clear it, review it, the token list, or something else. It runs in the browser or Node, on the user's
device, with the internet off.

| | |
|---|---|
| File | [`q404.bin`](../q404.bin), 3.77 MB |
| Parameters | 3,622,255 (int8 with one scale per row) |
| Architecture | Hashed character n-gram word embeddings (32,768 buckets × 96) and a word-shape embedding, a 2-layer bidirectional GRU (128 per direction), a tag per word and an intent per message |
| Tags | amount, from token, from chain, to token, to chain, recipient address, refund address |
| Intents | swap, help, show, clear, review, tokens, other |
| Runs in | [`q404.js`](../q404.js), plain JavaScript with no libraries, about 10 ms per message |
| Language | English |
| License | Apache-2.0; keep the [NOTICE](../NOTICE) file and the credit "Brainblox (brainblox.world)" |

## What it understands
- Free amounts: `1k`, `2.5k`, `0,5`, `1,000`, `two and a half`, `a quarter`, `setengah`, and `$50` for stablecoins.
  A dollar amount for a coin that is not a stablecoin ("$50 of sol") is not turned into a coin amount; the
  assistant asks for the amount in that coin.
- Typos and slang: `swp 1 solna to usdcc`, `convrt 0.4 sol 2 usdc`, `tetherr`, `ehter`, `pls`, `bro`.
- What a message is for: "what can you do" is help, "scrap that, new order" is clear, "looks good, sign it" is
  review, "which coins can i swap" is the token list, "wen moon" is not an order.
- Longer sentences: addresses in the middle, two chains, the token you want before the one you pay with
  ("usdc on base is what i want, pay with 0.5 sol"), and long openings ("i have been holding for a while and now…").

## How it is used
The model only suggests. In the bunker's Assistant tab ([`order-assistant.js`](../order-assistant.js)) a typed
command is read by a strict parser first. Only a message the parser does not understand goes to the model. The
model's answer is a command, and that command goes through the same parser. The assistant shows "I read that as: …",
asks for anything missing, and once the order is complete the chat shows Sign with ML-DSA, then syncs it and shows the deposit address. The form checks every field again, and nothing is
signed until the user signs it with their ML-DSA key. A wrong guess can be refused or corrected; it is never sent
by itself.

## Accuracy
Measured with `q404.js` on the shipped `q404.bin`:
- 96.4% (1,928 of 2,000) of held-out test messages fully right: every word's tag and the intent. They use
  phrasings and intent wordings never seen in training.
- 61 of 61 handwritten messages understood ([`handwritten.json`](handwritten.json)): swaps, number forms, typos,
  long sentences and all seven intents.
- What it can still get wrong: wording that fits two readings, like "put 50 usdc in solana" (a token or a chain?).
  The assistant always shows its reading first.

## Train it yourself
```sh
pip install torch
python3 model/data.py     # 400,000 training and 6,000 test messages, written to /tmp/order-data.json
python3 model/train.py    # about 7 minutes per epoch on two CPU cores; writes /tmp/q404.bin
python3 model/export.py   # q404.bin from a saved checkpoint
```
[`features.py`](features.py) and `q404.js` compute the same word features; the browser and PyTorch give the
same tags and intents (checked on test messages).

## Training data from players
From Q404-0.2 on, the training data comes from players too: Teach Q404 in the game and the bunker (see the main README) collects
sentences in any language with the right reading (what the message is, and which tokens and chains it names; never amounts, which Q404 learns only from our own generated data), signed with each player's ML-DSA-44 key on Solana Edgenet.
[`tools/build-dataset.mjs`](../tools/build-dataset.mjs) turns them into `dataset/q404-data-<version>.jsonl`: one example per line
(`t` text, `i` swap or other, `f`/`fc` from token and chain, `to`/`tc` to token and chain, `ok` whether Q404 already read it
right, `player`, `tx`), plus a manifest with its sha256 and merkle root. That file goes on Solana mainnet next to the model, so the
model's manifest and the dataset's manifest together say exactly what a version learned from.

## npm and Hugging Face
Published as [`brainblox-q404`](https://www.npmjs.com/package/brainblox-q404) on npm (`npm install brainblox-q404`) and as
[`brainblox/q404`](https://huggingface.co/brainblox/q404) on Hugging Face. `node tools/build-q404-packages.mjs` builds both:
`packages/q404-npm` and `packages/q404-hf`, each with the model, the runtime, LICENSE and NOTICE. The Hugging Face folder also has `config.json` with the model's facts (size, sha256, parameters, mainnet manifest); Hugging Face counts downloads by requests to that file, so whole-repo downloads show up in its download stats.

## On Solana mainnet
[`tools/upload-q404-mainnet.mjs`](../tools/upload-q404-mainnet.mjs) puts the model on mainnet as
memo transactions, paid and signed by your own wallet. Q404-0.1 is on mainnet in 5,218 transactions (5,211 pieces of
723 bytes, plus 7 for the ML-DSA manifest), about 0.026 SOL in base fees. Every transaction id, in order, is in
[`q404-txs.json`](../q404-txs.json); the manifest is [`5fhYw9P9…vbwJCYU2`](https://solscan.io/tx/5fhYw9P9RtoXuUikowMg3hkkqe9G8AkadSYB4UYLjoiJokJoxzBPhj4wkYAsrsa2it9ry7AKUKSpGbFbvbwJCYU2), sent from
[`DPYwieUq…V6eEwRsf`](https://solscan.io/account/DPYwieUqocF4nXoK5mbQfWuSbzpkB5ecwSttV6eEwRsf). Every memo starts with `brainblox Q404-0.1`.
The transactions are ordinary Solana transactions (ed25519), because Solana mainnet cannot verify ML-DSA signatures yet. The manifest is different: it carries an ML-DSA-44 signature, and `read-q404.mjs` checks it when rebuilding the file. Each one raises its compute limit, because a 1,000-byte memo needs more than the default 200,000 units.
Mainnet only takes ed25519 signatures and 1,232-byte transactions, so authenticity comes from a manifest
(sha256, size, piece count) signed with our ML-DSA-44 key; its public key and signature are published in memos
too. `--dry` builds every transaction without sending anything and prints the cost.
[`tools/read-q404.mjs`](../tools/read-q404.mjs) rebuilds the file from the chain and checks the
sha256 and the ML-DSA signature, so any app can load it from mainnet:

```
node tools/read-q404.mjs q404-txs.json --rpc <mainnet rpc>
```

## Q404 Chat
A first version of a small chat model for questions about Brainblox is in [`chat/`](chat/README.md). It is not in the game yet.
