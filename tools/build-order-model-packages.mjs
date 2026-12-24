// Builds the two packages of the Brainblox order model from this repo:
//   packages/order-model-npm  → npm package "brainblox-order-model"   (npm publish from that folder)
//   packages/order-model-hf   → Hugging Face model repo              (upload that folder)
// Both carry the same order-model.bin and order-model.js as the site, plus LICENSE (Apache-2.0) and NOTICE.
// Run: node tools/build-order-model-packages.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const bin = readFileSync('order-model.bin'), sha = createHash('sha256').update(bin).digest('hex')
const n = bin.readUInt32LE(4), head = JSON.parse(bin.subarray(8, 8 + n).toString())
const params = head.tensors.reduce((a, t) => a + t.shape.reduce((x, y) => x * y, 1), 0)
const acc = JSON.parse(readFileSync('model/accuracy.json', 'utf8'))
const VERSION = process.argv[2] || '2.0.0'
const usage = `\`\`\`js
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createOrderModel } from 'brainblox-order-model'

const file = createRequire(import.meta.url).resolve('brainblox-order-model/order-model.bin')
const model = createOrderModel(readFileSync(file))
model.translate('turn half a sol into usdc pls')
// { intent: 'swap', cmd: 'swap 0.5 SOL to USDC', sure: 0.99, ... }
model.read('what can you do').intent   // 'help'
\`\`\`

In the browser: \`const model = await loadOrderModel('/order-model.bin')\`.`
const facts = `| | |
|---|---|
| File | \`order-model.bin\`, ${(bin.length / 1e6).toFixed(2)} MB, sha256 \`${sha}\` |
| Parameters | ${params.toLocaleString('en-US')} (int8, one scale per row) |
| Architecture | Hashed character n-gram word embeddings (${head.B.toLocaleString('en-US')} × ${head.E}) and a word-shape embedding, a ${head.layers}-layer bidirectional GRU (${head.H} per direction), a tag per word and an intent per message |
| Tags | ${head.tags.filter(t => t !== 'O').join(', ')} (amount, from token, from chain, to token, to chain, recipient, refund) |
| Intents | ${head.intents.join(', ')} |
| Runtime | \`order-model.js\`, plain JavaScript, no dependencies, browser or Node |
| Language | English |
| Accuracy | ${acc.heldout} of held-out test messages fully right (phrasings never seen in training); ${acc.handwritten} handwritten messages understood |
| License | Apache-2.0. Keep the NOTICE file and the credit "Brainblox (brainblox.world)". |`
const about = `A small model by Brainblox that reads swap requests written in plain words and turns them into a structured order.
"turn half a sol into usdc pls" becomes \`swap 0.5 SOL to USDC\`; "what can you do" is recognised as a request for help.
It runs fully on the device, with the internet off. It powers the order assistant at https://brainblox.world/bunker.

Use its output as a suggestion: check the order with strict code and let the user confirm before anything is signed.
That is how Brainblox uses it.`
const files = ['order-model.bin', 'order-model.js', 'LICENSE', 'NOTICE']
// npm
mkdirSync('packages/order-model-npm', { recursive: true })
for (const f of files) copyFileSync(f, 'packages/order-model-npm/' + f)
writeFileSync('packages/order-model-npm/package.json', JSON.stringify({
  name: 'brainblox-order-model', version: VERSION, description: 'Brainblox order model: reads swap requests in plain words, offline, in the browser or Node.',
  type: 'module', main: 'order-model.js', exports: { '.': './order-model.js', './order-model.bin': './order-model.bin' }, files,
  license: 'Apache-2.0', author: 'Brainblox (https://brainblox.world)', homepage: 'https://github.com/anontzi/brainblox/tree/main/model',
  repository: { type: 'git', url: 'https://github.com/anontzi/brainblox' }, keywords: ['brainblox', 'nlp', 'offline', 'solana', 'swap', 'intent', 'gru', 'post-quantum'],
}, null, 2) + '\n')
writeFileSync('packages/order-model-npm/README.md', `# brainblox-order-model\n\n${about}\n\n${facts}\n\n## Use\n${usage}\n\nTraining code, data generator and tests: https://github.com/anontzi/brainblox/tree/main/model\n`)
// Hugging Face
mkdirSync('packages/order-model-hf', { recursive: true })
for (const f of files) copyFileSync(f, 'packages/order-model-hf/' + f)
writeFileSync('packages/order-model-hf/README.md', `---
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

# Brainblox order model

${about}

${facts}

## Use (JavaScript)
${usage.replace("from 'brainblox-order-model'", "from './order-model.js'").replace("import { createRequire } from 'node:module'\n", '').replace("const file = createRequire(import.meta.url).resolve('brainblox-order-model/order-model.bin')\n", '').replace('readFileSync(file)', "readFileSync('order-model.bin')")}

## Training
Synthetic messages (${acc.train} examples) from a generator with many phrasings, typos, number forms and non-swap messages,
trained with PyTorch on CPU. Code: https://github.com/anontzi/brainblox/tree/main/model

## Limits
English only. Tokens and chains it knows: SOL, USDC, USDT, ETH, BNB, USDG, USDe on Solana, Ethereum, Base, BNB Chain, Robinhood Chain.
Wording that fits two readings (like "put 50 usdc in solana") can be read the wrong way, so always show the reading to the user.
`)
console.log(`packages built: npm brainblox-order-model@${VERSION}, Hugging Face folder; model sha256 ${sha.slice(0, 16)}…`)
