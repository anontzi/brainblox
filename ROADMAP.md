# Roadmap

What is live today, what is being worked on, and what is planned next. Planned items are plans, not promises:
they get a date when they are ready, and every change lands in the [changelog](CHANGELOG.md).

## Live
- Q404 Spark on Solana mainnet: 28,928 pieces and a [manifest](https://solscan.io/tx/4DBidzepqGgMdAo9KCSnyTz3a32T6oXzKRNikyQCPNecj9nG1n4iwQm83QaqkjH6y9MHF522hJUjj4gS8JQ6Jfoq); every block in the game links to its transaction.
- Card hunt, a limited event, open until 2 January 2027, 13:26 UTC, with 20 cards: real graded trading cards, including Pokémon cards, held as NFTs on Solana, hidden in the game. Collect the letters B R A I N B L O X of a card to win it. You need to hold 1.5M $BBLX, there is no wallet connect (you paste your address and the card is sent there), you can work on up to 3 cards a day and each wallet can win one. The hunt contract is on Solana mainnet. Play it at [brainblox.world/play](https://brainblox.world/play.html). Cards like these are on [Collector Crypt](https://collectorcrypt.com/marketplace/cards?categories=Pokemon). Not affiliated with or endorsed by Pokémon or Collector Crypt.
- Play in the browser and terminal with Q404 Spark, our own chat model (10.4 million parameters, 20 MB, trained from scratch). Every block is one byte of it, and it answers on your device.
- Chat with the model on your own machine. It runs locally, with no server in between.
- Block City: streets of block buildings beside the model. Press E at a door to open the Token Shop, DeFi Tools, Bridge, Perps, Vault or the NFT Card Hunt.
- V2 look: sky, rivers between chunks, bridges, trees, swimming and the new HQ bunker. The Classic look is one click away.
- Post-quantum sign-in with an ML-DSA-44 key, unlocked with a 6-digit PIN on your device, plus signed tasks, XP and the leaderboard.
- Glitch hunting: every pink glitch you shoot is +1 XP, and the Bug hunt mission gives +20 XP.
- Bunker swap, in the game and on its own page at /bunker.
- Brainblox as an app: brainblox.world/app installs like an app and opens with the internet off once visited, with the same key as the game.
- Order assistant on /bunker: say the swap in your own words, it fills in the Swap form, and you check and sign it. Offline, "help" lists every command.
- Brainblox Q404-0.1: our own model (3.8 MB, 3.6 million parameters) that reads free wording like "swp 1k usdc 2 sol pls", typos and all, and knows when you ask for help or want to start over. It runs on your device with the internet off.
- Brainblox Q404-0.1 on Solana mainnet: 5,218 memo transactions with a manifest signed by our ML-DSA-44 key, so anyone can rebuild it from the chain, check it byte for byte and integrate it into their own app.
- Play with Brainblox Q404-0.1 in the game: a small world built from its bytes, and a chat that takes your swap from order to deposit (sign offline with your PIN, sync online, then offline again), signed offline with your ML-DSA key.
- Brainblox Q404-0.1 on npm (`brainblox-q404`) and Hugging Face (`brainblox/q404`) under Apache-2.0, credit to Brainblox required.
- Rewards wallet: bind the Solana wallet that holds your $BBLX to your ML-DSA key in the bunker (one memo on Edgenet, no wallet connection). Snapshots of $BBLX held run every 4 hours at random moments and are committed to the repo for anyone to check.
- Teach Q404: write swap orders in any language and fix what Q404 got wrong (language only, never amounts), for 5 XP each, signed with ML-DSA-44 on Edgenet. The next version ships with its full training dataset on Solana mainnet.
- Swap by talking in every chat: Q404 reads each message first and takes swap orders to the full swap flow.
- Look up the on-chain transaction behind any block.
- Offline Lean checks ([brainblox-lean](https://github.com/anontzi/brainblox-lean)): give a GitHub link and your own computer checks every Lean 4 proof and Rust project in it. Our rewards rules are proved in Lean as the first example.
- BloxVault v3 on Solana mainnet ([bloxvault-gate](https://github.com/anontzi/bloxvault-gate)): our self-custody vault. 24 words give both keys and every order needs your ML-DSA-44 approval. Send SOL and tokens, swap through Jupiter, long or short SOL on Jupiter Perps. Verified build executor; not audited, and the programs can still be upgraded.
- BloxVault v2: every order needs two signatures, your Solana wallet's and your ML-DSA-44 key's, so a leaked wallet key alone moves nothing. It is live on mainnet as a verified build and final: the upgrade authority is revoked. The program, SDK and 70 tests for SOL are open in [bloxvault-bounty](https://github.com/anontzi/bloxvault-bounty), with the rules modelled in Lean (8 theorems). The 10 SOL [bounty](https://brainblox.world/bounty) is open, with the wallet's private key published. It sends SOL and closes; new features come in v3, and the first vault stays live and unchanged. Not audited.
- Brainblox on Minecraft Java: the map plus a chat mod with /ask and /tx, installed with one command.
- Upload a model yourself with the open scripts in this repo.
- Changelog page and RSS feed.

## In progress
- Checkpoint mode for Afterglow: an optional wait, off by default, until Blueshift's Afterglow has a newer post-quantum checkpoint, or 24 hours, before money leaves a vault. It is in the program on mainnet and in the SDK; a switch in the app, a mainnet test and an audit are left.
- CHECK terminal in the game: paste a GitHub link in the bunker terminal (or from the chat) and your computer checks its Lean proofs and Rust code, with the local AI explaining errors. Terminal version only, because a web page cannot run Lean on your computer. The engine, brainblox-lean, already works on its own.
- The Minecraft map on Planet Minecraft, waiting for review.

## Planned
- Brainblox Q404-0.2: trained on the examples you send with Teach Q404, for more languages, slang and typos, plus transfer orders. Training starts once enough examples are in. Ships only if it beats 0.1, with its full dataset on Solana mainnet.
- Next on v3: LP farming, lending and more. Private deposits and withdrawals are planned too; we are looking at Helius Privacy Rings.
- Rewards payouts: each time the pool is filled, it is split by the XP you synced and the $BBLX you held since the last fill, and sent to your bound wallet. What you earned while holding stays yours if you sell. The final rules are announced before the first fill.
- Other chains (still being researched): coins from other chains come into your vault and go out through swaps. Later we want to look at moving things on other chains with orders you sign on Solana. Orders are still checked on Solana with your ML-DSA-44 key, but anything held on another chain also depends on the link between the chains.
- And more.
