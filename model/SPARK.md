# Q404 Spark

Our own chat model, trained from scratch by Brainblox. It answers questions about Brainblox, names well-known people in
crypto, says when it does not know, and reads swap orders. It runs on the user's device, with the internet off.

| | |
|---|---|
| File | [`q404-spark.gguf`](../q404-spark.gguf), 20.9 MB |
| sha256 | `cbf896229bda03b95823f8475bdd13c35a4387dae1b61a92bd248fb1b3be65c8` |
| Parameters | 10,387,584 |
| Architecture | Llama style: 5 layers, 6 heads, width 384, feed-forward 1,024, context 256 |
| Tokenizer | Byte-level BPE, 4,000 tokens |
| Prompt | `Q: {question}\nA:`, greedy decoding |
| Runs in | [`spark.js`](../spark.js), plain JavaScript with no libraries; the GGUF also loads in llama.cpp |
| Language | English |
| On chain | Solana mainnet, 28,928 pieces ([manifest](https://solscan.io/tx/4DBidzepqGgMdAo9KCSnyTz3a32T6oXzKRNikyQCPNecj9nG1n4iwQm83QaqkjH6y9MHF522hJUjj4gS8JQ6Jfoq), list in [`q404-spark-txs.json`](../q404-spark-txs.json)) |

## Limits
It is very small. It only knows what it was trained on, typos can throw it off, and it can be wrong. It never fills an
order by itself: a swap line it writes is used only if its amount and tokens match what you typed
([`order-assistant.js`](../order-assistant.js)), and nothing is signed until you sign it. Brainblox
[Q404-0.1](README.md) is the backup for orders.
