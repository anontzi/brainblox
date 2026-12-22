<p align="center"><img src="logo.svg" width="120" alt="Brainblox logo"></p>

# Brainblox

Walk inside an AI stored on Solana's post-quantum Edgenet.

Brainblox cuts a GGUF model into pieces and puts every piece on Solana Edgenet,
each transaction signed with ML-DSA-44. In the game, that model becomes a voxel
world where one block is one byte. The chat model runs on your own computer.

## On chain
- Model: Qwen3.5-0.8B Q4_K_M, the whole file
- Network: Solana Edgenet
- Signature: ML-DSA-44 (post-quantum), v2 transactions (SIMD-0759)
- Label on every piece: `brainblox`
- Status: upload in progress; `txs.json` with every transaction id is added when it finishes

## Play online
https://anontzi.github.io/brainblox/

"Run in this browser" rebuilds the whole model from Solana Edgenet: it reads every transaction listed in `txs.json`,
checks each piece and the sha256 of the whole file, loads the AI into the tab, then asks you to turn off your internet
and play offline. It is about 533 MB and needs around 1 GB of memory, so on a phone it can be slow or close the tab.

## Run it yourself
One command, on macOS or Linux (needs Node.js 20+; on a Mac it installs llama.cpp with Homebrew):

    curl -fsSL https://anontzi.github.io/brainblox/play.sh | bash

It puts the game in `~/brainblox`, downloads the model once (533 MB) and opens http://localhost:8000.
The game itself is `play.html`; `index.html` is the landing page.

## Controls
| Key | Action |
|---|---|
| WASD, mouse | move and look |
| Shift | run |
| Space | jump; twice to fly |
| V | first or third person |
| C | choose character |
| T | chat |
| Phone | joystick, drag to look, JUMP / RUN / CHAT / VIEW buttons |
| R / E / X | repair mode |

## Upload a model yourself
    npm install
    node upload.mjs /path/to/model.gguf

When it finishes it writes `txs.json`, the list of transactions the website reads.

## Credits
three.js (MIT), VT323, Inter, Caveat, Jersey 10 and JetBrains Mono (OFL), @noble/post-quantum (MIT), wllama (MIT, vendor/wllama).
