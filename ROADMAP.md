# Roadmap

What is live today, what is being worked on, and what is planned next. Planned items are plans, not promises:
they get a date when they are ready, and every change lands in the [changelog](CHANGELOG.md).

## Live
- Play in the browser. Every block is one byte of a real AI model (Qwen3.5-0.8B, or SmolLM2-135M in Lite), read from Solana Edgenet.
- Chat with the model on your own machine. It runs locally, with no server in between.
- V2 look: sky, rivers between chunks, bridges, trees, swimming and the new HQ bunker. The Classic look is one click away.
- Post-quantum sign-in with an ML-DSA-44 key, unlocked with a 6-digit PIN on your device, plus signed tasks, XP and the leaderboard.
- Glitch hunting: every pink glitch you shoot is +1 XP, and the Bug hunt mission gives +20 XP.
- Bunker swap, in the game and on its own page at /bunker.
- The bunker as an app: brainblox.world/bunker installs like an app and opens with the internet off once visited, with the same key as the game.
- Order assistant on /bunker: say the swap in your own words, it fills in the Swap form, and you check and sign it. Offline, "help" lists every command.
- Brainblox Q404-0.1: our own model (3.8 MB, 3.6 million parameters) that reads free wording like "swp 1k usdc 2 sol pls", typos and all, and knows when you ask for help or want to start over. It runs on your device with the internet off.
- Brainblox Q404-0.1 on Solana mainnet: 5,218 memo transactions with a manifest signed by our ML-DSA-44 key, so anyone can rebuild it from the chain, check it byte for byte and integrate it into their own app.
- Play with Brainblox Q404-0.1 in the game: a small world built from its bytes, and a chat that takes your swap from order to deposit (sign offline with your PIN, sync online, then offline again), signed offline with your ML-DSA key.
- Brainblox Q404-0.1 on npm (`brainblox-q404`) and Hugging Face (`brainblox/q404`) under Apache-2.0, credit to Brainblox required.
- Rewards wallet: bind the Solana wallet that holds your $BBLX to your ML-DSA key in the bunker (one memo on Edgenet, no wallet connection). Snapshots of $BBLX held run every 4 hours at random moments and are committed to the repo for anyone to check.
- Teach Q404: write swap orders in any language and fix what Q404 got wrong (language only, never amounts), for 5 XP each, signed with ML-DSA-44 on Edgenet. The next version ships with its full training dataset on Solana mainnet.
- Swap by talking in every chat: in Lite and Core, Q404 reads each message first and takes swap orders to the full swap flow; everything else goes to the language model.
- Look up the on-chain transaction behind any block.
- Offline Lean checks ([brainblox-lean](https://github.com/anontzi/brainblox-lean)): give a GitHub link and your own computer checks every Lean 4 proof and Rust project in it. Our rewards rules are proved in Lean as the first example.
- Open relay on Solana devnet ([brainblox-openrelay](https://github.com/anontzi/brainblox-openrelay)): a vault only your ML-DSA key can move. The Vault in the bunker (brainblox.world/bunker) is live on devnet: pick Devnet in the Network menu. There you make your vault, send and close, signed offline with your PIN, then posted to the open relay yard on Edgenet (our relayer runs any order nobody executes within 120 seconds). On brainblox.world/openrelay anyone executes signed orders with their wallet and earns the fee. The program refuses any changed field, replay or wrong key (23 tests). SDK for developers. Not audited, so one order takes at most 1 SOL. [Docs](https://docs.brainblox.world/openrelay/)
- Brainblox Lite on Minecraft Java: the map plus a chat mod with /ask and /tx, installed with one command.
- Upload a model yourself with the open scripts in this repo.
- Changelog page and RSS feed.

## In progress
- Open relay on mainnet, then in the game: the BloxVault program is live on mainnet and verified; next the mainnet Vault in brainblox.world/bunker with swaps through Jupiter (SOL, USDC and any token out) and a full guide, then a Vault terminal in the game's bunker. Relayers pay the Ed25519 fee until Solana's native ML-DSA signing (expected February 2027).
- CHECK terminal in the game: paste a GitHub link in the bunker terminal (or from the chat) and your computer checks its Lean proofs and Rust code, with the local AI explaining errors. Terminal version only, because a web page cannot run Lean on your computer. The engine, brainblox-lean, already works on its own.
- Core (Qwen3.5-0.8B) on Solana devnet: 380,370 pieces, each refused on chain unless its ML-DSA-44 signature verifies. Progress is live on the home page.
- The Minecraft map on Planet Minecraft, waiting for review.

## Planned
- Brainblox Q404-0.2: trained on the examples you send with Teach Q404, for more languages, slang and typos, plus transfer orders. Training starts once enough examples are in. Ships only if it beats 0.1, with its full dataset on Solana mainnet.
- Add LP from the chat: say it, sign it offline, and the Brainblox program adds the liquidity from your vault.
- Rewards payouts: each time the pool is filled, it is split by the XP you synced and the $BBLX you held since the last fill, and sent to your bound wallet. What you earned while holding stays yours if you sell. The final rules are announced before the first fill.
- And more.
