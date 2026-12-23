<p align="center"><img src="logo.svg" width="120" alt="Brainblox logo"></p>

<p align="center">
<a href="https://edgenet.solana.com"><img src="badges/network.svg" alt="network: Solana Edgenet"></a>
<a href="https://explorer.solana.com/tx/dcf3d3f35a5cad2c57b6f0c13e0e33e446f4e1030b4e7e8a32b0a3cd143a48c5?cluster=custom&customUrl=https%3A%2F%2Fedgenet.solana.com"><img src="badges/signature.svg" alt="signature: ML-DSA-44"></a>
<a href="https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF"><img src="badges/model.svg" alt="model: Qwen3.5-0.8B"></a>
<a href="txs.json"><img src="badges/pieces.svg" alt="pieces: 130,010"></a>
<img src="badges/runs.svg" alt="runs: offline">
<a href="https://x.com/brainbloxsol"><img src="badges/x.svg" alt="X @brainbloxsol"></a>
</p>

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
- Pieces: 130,010 of 4,096 bytes (532,517,120 bytes), every one confirmed
- File sha256: `bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517`
- First transaction: [dcf3d3f35a5cad2c…](https://explorer.solana.com/tx/dcf3d3f35a5cad2c57b6f0c13e0e33e446f4e1030b4e7e8a32b0a3cd143a48c5?cluster=custom&customUrl=https%3A%2F%2Fedgenet.solana.com)
- Every transaction id: [`txs.json`](txs.json)

## Play online
https://anontzi.github.io/brainblox/

"Run in this browser" rebuilds the whole model from Solana Edgenet: it reads every transaction listed in `txs.json`,
checks each piece and the sha256 of the whole file, loads the AI into the tab, then asks you to turn off your internet
and play offline. It is about 533 MB and needs around 1 GB of memory, so on a phone it can be slow or close the tab.

## Post-quantum sign-in, tasks and XP
Before the first game every player makes (or imports) an ML-DSA-44 key in the browser and signs in with it; the key never leaves the
browser unless the player saves a backup. "Claim test SOL" asks the Edgenet faucet for gas. Missions (find a chunk by its sha256, fix the brain there, hunt a byte, train the AI by rating its answers or writing a better one, fly) loop one after another; finished missions become XP records signed with
the same key, so XP keeps counting offline. "Sync" sends a summary to Solana Edgenet in one ML-DSA-signed v2 transaction, and the
landing page leaderboard reads those syncs from the chain. XP is self-reported; rewards may come later and nothing is promised.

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
| J | show or hide tasks |
| – / + on a card | fold or unfold that card (desktop and phone) |
| Phone | joystick, drag to look, JUMP / RUN / CHAT / VIEW buttons |
| R / E / X | repair mode |

## Upload a model yourself
    npm install
    node upload.mjs /path/to/model.gguf

When it finishes it writes `txs.json`, the list of transactions the website reads.

## Credits
three.js (MIT), VT323, Inter, Caveat, Jersey 10 and JetBrains Mono (OFL), @noble/post-quantum, @noble/hashes and @noble/curves (MIT, bundled in vendor/pq.js), wllama (MIT, vendor/wllama).
