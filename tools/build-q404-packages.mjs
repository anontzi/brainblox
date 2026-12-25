// Builds the two packages of Brainblox Q404-0.1 from this repo:
//   packages/q404-npm  → npm package "brainblox-q404"   (npm publish from that folder)
//   packages/q404-hf   → Hugging Face model repo              (upload that folder)
// Both carry the same q404.bin and q404.js as the site, plus LICENSE (Apache-2.0) and NOTICE.
// Run: node tools/build-q404-packages.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const bin = readFileSync('q404.bin'), sha = createHash('sha256').update(bin).digest('hex')
const n = bin.readUInt32LE(4), head = JSON.parse(bin.subarray(8, 8 + n).toString())
const params = head.tensors.reduce((a, t) => a + t.shape.reduce((x, y) => x * y, 1), 0)
const acc = JSON.parse(readFileSync('model/accuracy.json', 'utf8'))
const VERSION = process.argv[2] || '0.1.0'
const usage = `\`\`\`js
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createOrderModel } from 'brainblox-q404'

const file = createRequire(import.meta.url).resolve('brainblox-q404/q404.bin')
const model = createOrderModel(readFileSync(file))
model.translate('turn half a sol into usdc pls')
// { intent: 'swap', cmd: 'swap 0.5 SOL to USDC', sure: 0.99, ... }
model.read('what can you do').intent   // 'help'
\`\`\`

In the browser: \`const model = await loadOrderModel('/q404.bin')\`.`
const facts = `| | |
|---|---|
| File | \`q404.bin\`, ${(bin.length / 1e6).toFixed(2)} MB, sha256 \`${sha}\` |
| Parameters | ${params.toLocaleString('en-US')} (int8, one scale per row) |
| Architecture | Hashed character n-gram word embeddings (${head.B.toLocaleString('en-US')} × ${head.E}) and a word-shape embedding, a ${head.layers}-layer bidirectional GRU (${head.H} per direction), a tag per word and an intent per message |
| Tags | ${head.tags.filter(t => t !== 'O').join(', ')} (amount, from token, from chain, to token, to chain, recipient, refund) |
| Intents | ${head.intents.join(', ')} |
| Runtime | \`q404.js\`, plain JavaScript, no dependencies, browser or Node |
| Language | English |
| Accuracy | ${acc.heldout} of held-out test messages fully right (phrasings never seen in training); ${acc.handwritten} handwritten messages understood |
| On Solana mainnet | 5,218 memo transactions, every one starting with \`brainblox Q404-0.1\`. Manifest (sha256, size, pieces) signed with ML-DSA-44: https://solscan.io/tx/5fhYw9P9RtoXuUikowMg3hkkqe9G8AkadSYB4UYLjoiJokJoxzBPhj4wkYAsrsa2it9ry7AKUKSpGbFbvbwJCYU2 . The transactions are ordinary Solana transactions (ed25519), because mainnet cannot verify ML-DSA yet; read-q404.mjs checks the manifest's ML-DSA signature when rebuilding the file: https://github.com/anontzi/brainblox/blob/main/tools/read-q404.mjs |
| License | Apache-2.0. Keep the NOTICE file and the credit "Brainblox (brainblox.world)". |`
const about = `Brainblox Q404-0.1 is a small model by Brainblox that reads swap requests written in plain words and turns them into a structured order.
"turn half a sol into usdc pls" becomes \`swap 0.5 SOL to USDC\`; "what can you do" is recognised as a request for help.
It runs fully on the device, with the internet off. It powers the order assistant at https://brainblox.world/bunker.

Use its output as a suggestion: check the order with strict code and let the user confirm before anything is signed.
That is how Brainblox uses it.`
const files = ['q404.bin', 'q404.js', 'LICENSE', 'NOTICE']
// npm
mkdirSync('packages/q404-npm', { recursive: true })
for (const f of files) copyFileSync(f, 'packages/q404-npm/' + f)
writeFileSync('packages/q404-npm/package.json', JSON.stringify({
  name: 'brainblox-q404', version: VERSION, description: 'Brainblox Q404-0.1: reads swap requests in plain words, offline, in the browser or Node.',
  type: 'module', main: 'q404.js', exports: { '.': './q404.js', './q404.bin': './q404.bin' }, files,
  license: 'Apache-2.0', author: 'Brainblox (https://brainblox.world)', homepage: 'https://github.com/anontzi/brainblox/tree/main/model',
  repository: { type: 'git', url: 'git+https://github.com/anontzi/brainblox.git' }, keywords: ['brainblox', 'nlp', 'offline', 'solana', 'swap', 'intent', 'gru', 'post-quantum'],
}, null, 2) + '\n')
writeFileSync('packages/q404-npm/README.md', `# Brainblox Q404-0.1\n\nnpm package: \`brainblox-q404\`\n\n${about}\n\n${facts}\n\n## Use\n${usage}\n\nTraining code, data generator and tests: https://github.com/anontzi/brainblox/tree/main/model\n`)
// Hugging Face
mkdirSync('packages/q404-hf', { recursive: true })
for (const f of files) copyFileSync(f, 'packages/q404-hf/' + f)
// config.json: the model's facts in one small file. Hugging Face counts downloads by requests to config.json when a
// repo has no library of its own, so downloading the whole repo now shows up in "Downloads last month".
writeFileSync('packages/q404-hf/config.json', JSON.stringify({
  model: 'Brainblox Q404-0.1', version: VERSION, file: 'q404.bin', size: bin.length, sha256: sha, parameters: params,
  architecture: { embeddings: [head.B, head.E], layers: head.layers, hidden: head.H, bidirectional: true, quantization: 'int8, one scale per row' },
  tags: head.tags, intents: head.intents, runtime: 'q404.js', license: 'Apache-2.0',
  mainnet: { network: 'solana-mainnet', transactions: 5218, manifest: '5fhYw9P9RtoXuUikowMg3hkkqe9G8AkadSYB4UYLjoiJokJoxzBPhj4wkYAsrsa2it9ry7AKUKSpGbFbvbwJCYU2' },
  source: 'https://github.com/anontzi/brainblox/tree/main/model', homepage: 'https://brainblox.world',
}, null, 1) + '\n')
writeFileSync('packages/q404-hf/README.md', `---
license: apache-2.0
language:
- en
tags:
- brainblox
- token-classification
- text-classification
- offline
- solana
library_name: custom
pipeline_tag: token-classification
---

# Brainblox Q404-0.1

${about}

${facts}

## Use (JavaScript)
${usage.replace("from 'brainblox-q404'", "from './q404.js'").replace("import { createRequire } from 'node:module'\n", '').replace("const file = createRequire(import.meta.url).resolve('brainblox-q404/q404.bin')\n", '').replace('readFileSync(file)', "readFileSync('q404.bin')")}

## Download
\`\`\`
huggingface-cli download brainblox/q404 --local-dir q404
\`\`\`
\`config.json\` holds the same facts as the table above (size, sha256, parameters, mainnet manifest).

## Training
Synthetic messages (${acc.train} examples) from a generator with many phrasings, typos, number forms and non-swap messages,
trained with PyTorch on CPU. Code: https://github.com/anontzi/brainblox/tree/main/model

## Limits
English only. Tokens and chains it knows: SOL, USDC, USDT, ETH, BNB, USDG, USDe on Solana, Ethereum, Base, BNB Chain, Robinhood Chain.
Wording that fits two readings (like "put 50 usdc in solana") can be read the wrong way, so always show the reading to the user.
`)
console.log(`packages built: npm brainblox-q404@${VERSION}, Hugging Face folder; model sha256 ${sha.slice(0, 16)}…`)
