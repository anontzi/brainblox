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
- The bunker as its own app at bunker.brainblox.world: opens with the internet off once visited, and can be installed like an app.
- Order assistant on /bunker: say the swap in your own words, it fills in the Swap form, and you check and sign it. Offline, "help" lists every command.
- Brainblox Q404-0.1: our own model (3.8 MB, 3.6 million parameters) that reads free wording like "swp 1k usdc 2 sol pls", typos and all, and knows when you ask for help or want to start over. It runs on your device with the internet off.
- Brainblox Q404-0.1 on Solana mainnet: 5,218 memo transactions with a manifest signed by our ML-DSA-44 key, so anyone can rebuild it from the chain, check it byte for byte and integrate it into their own app.
- Play with Brainblox Q404-0.1 in the game: a small world built from its bytes, and a chat that takes your swap from order to deposit (sign offline with your PIN, sync online, then offline again), signed offline with your ML-DSA key.
- Brainblox Q404-0.1 on npm (`brainblox-q404`) and Hugging Face (`brainblox/q404`) under Apache-2.0, credit to Brainblox required.
- Rewards wallet: bind the Solana wallet that holds your $BBLX to your ML-DSA key in the bunker (one memo on Edgenet, no wallet connection). Snapshots of $BBLX held run every 4 hours at random moments and are committed to the repo for anyone to check.
- Teach Q404: write swap orders in any language and fix what Q404 got wrong (language only, never amounts), for 5 XP each, signed with ML-DSA-44 on Edgenet. The next version ships with its full training dataset on Solana mainnet.
- Swap by talking in every chat: in Lite and Core, Q404 reads each message first and takes swap orders to the full swap flow; everything else goes to the language model.
- Look up the on-chain transaction behind any block.
- Brainblox Lite on Minecraft Java: the map plus a chat mod with /ask and /tx, installed with one command.
- Upload a model yourself with the open scripts in this repo.
- Changelog page and RSS feed.

## In progress
- Core (Qwen3.5-0.8B) on Solana devnet: 380,370 pieces, each refused on chain unless its ML-DSA-44 signature verifies. Progress is live on the home page.
- The Minecraft map on Planet Minecraft, waiting for review.

## Planned
- Open relay on devnet: no wallet at all. Signed orders are published on Edgenet, and anyone can run a relayer that executes them and earns a fee. Every field is sealed by your signature, so a relayer cannot change the amount, the destination or anything else. Test SOL only.
- Brainblox Vault on devnet: an account only your ML-DSA key can move. Anyone can top it up, and only orders you signed can take SOL out.
- Rewards payouts: each time the pool is filled, it is split by the XP you synced and the $BBLX you held since the last fill, and sent to your bound wallet. What you earned while holding stays yours if you sell. The final rules are announced before the first fill.
- Open relay on mainnet, once the devnet version is tested and the program is audited.
- And more.
