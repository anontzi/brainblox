# Roadmap

What is live today, what is being worked on, and what is planned next. Planned items are plans, not promises:
they get a date when they are ready, and every change lands in the [changelog](CHANGELOG.md).

## Live
- Q404 Spark on Solana mainnet: 28,928 pieces and a [manifest](https://solscan.io/tx/4DBidzepqGgMdAo9KCSnyTz3a32T6oXzKRNikyQCPNecj9nG1n4iwQm83QaqkjH6y9MHF522hJUjj4gS8JQ6Jfoq); every block in the game links to its transaction.
- Card hunt, a limited event, open until 2 January 2027, 13:26 UTC, with 20 cards: real graded trading cards, including Pokémon cards, held as NFTs on Solana, hidden in the game. Collect the letters B R A I N B L O X of a card to win it. You need to hold 1.5M $BBLX, there is no wallet connect (you paste your address and the card is sent there), you can work on up to 3 cards a day and each wallet can win one. The hunt contract is on Solana mainnet. Play it at [brainblox.world/play](https://brainblox.world/play.html). Cards like these are on [Collector Crypt](https://collectorcrypt.com/marketplace/cards?categories=Pokemon). Not affiliated with or endorsed by Pokémon or Collector Crypt.
- Play in the browser and terminal with Q404 Spark, our own chat model (10.4 million parameters, 20 MB, trained from scratch). Every block is one byte of it, and it answers on your device.
- Qwen3.5-0.8B and SmolLM2-135M, both on Solana Edgenet, run from the terminal with `play-llm.sh`.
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
- Swap by talking in every chat: with Qwen or SmolLM2, Q404-0.1 reads each message first and takes swap orders to the full swap flow; everything else goes to the language model.
- Look up the on-chain transaction behind any block.
- Offline Lean checks ([brainblox-lean](https://github.com/anontzi/brainblox-lean)): give a GitHub link and your own computer checks every Lean 4 proof and Rust project in it. Our rewards rules are proved in Lean as the first example.
- BloxVault on Solana mainnet ([brainblox-openrelay](https://github.com/anontzi/brainblox-openrelay)): a vault only your ML-DSA key can move, live in the bunker (brainblox.world/bunker). It holds SOL, USDC and $BBLX; you send, swap through Jupiter (SOL ⇄ USDC, or SOL and USDC to any token at an address) and close, signed offline with your PIN, then posted to the open relay yard on Edgenet (our relayer runs any order nobody executes within 120 seconds). Every order pays its executor 0.001 SOL plus 0.1% and burns 69 $BBLX. On brainblox.world/openrelay anyone executes signed orders with their wallet and earns the fee. A verified build; devnet stays open for test SOL. Not audited, so one order takes at most 1 SOL or 100 USDC. [Docs](https://docs.brainblox.world/openrelay/)
- BloxVault v2: every order needs two signatures, your Solana wallet's and your ML-DSA-44 key's, so a leaked wallet key alone moves nothing. It is live on mainnet as a verified build and final: the upgrade authority is revoked. The program, SDK and 70 tests for SOL are open in [bloxvault-bounty](https://github.com/anontzi/bloxvault-bounty), with the rules modelled in Lean (8 theorems). The 10 SOL [bounty](https://brainblox.world/bounty) is open, with the wallet's private key published. It sends SOL and closes; new features come in v3, and the first vault stays live and unchanged. Not audited.
- Brainblox Lite on Minecraft Java: the map plus a chat mod with /ask and /tx, installed with one command.
- Upload a model yourself with the open scripts in this repo.
- Changelog page and RSS feed.
- Core (Qwen3.5-0.8B) on Solana devnet: all 380,370 pieces are up, each accepted only after our own program verified its ML-DSA-44 signature. The home page shows the check live.

## In progress
- Open relay in the game: the mainnet Vault is live in brainblox.world/bunker; next a Vault terminal in the game's bunker. Relayers pay the Ed25519 fee until Solana's native ML-DSA signing (expected February 2027).
- BloxVault v3: the same two-signature gate, opened up to DeFi. Starting now with perps on Percolator (devnet first) and private deposits and withdrawals. v2 stays unchanged.
- Private deposits and withdrawals with Privacy Cash: each vault gets a new wallet (every v2 order shows its wallet's key), and money goes in and out through the pool, never straight from or to your main wallet. The design and a first module with tests on a mock pool are done; next a test with real SOL on mainnet, then bring it into BloxVault v3. Privacy Cash hides who paid whom, not amounts or times. Its proofs are not post-quantum, so money only passes through the pool, and once it is in your vault every order still needs your ML-DSA-44 key. Not audited.
- CHECK terminal in the game: paste a GitHub link in the bunker terminal (or from the chat) and your computer checks its Lean proofs and Rust code, with the local AI explaining errors. Terminal version only, because a web page cannot run Lean on your computer. The engine, brainblox-lean, already works on its own.
- The Minecraft map on Planet Minecraft, waiting for review.

## Planned
- Brainblox Q404-0.2: trained on the examples you send with Teach Q404, for more languages, slang and typos, plus transfer orders. Training starts once enough examples are in. Ships only if it beats 0.1, with its full dataset on Solana mainnet.
- Next on v3: LP farming, lending, swaps, USDC and more, all behind the same two signatures. We are also exploring Helius (Rings) privacy.
- Rewards payouts: each time the pool is filled, it is split by the XP you synced and the $BBLX you held since the last fill, and sent to your bound wallet. What you earned while holding stays yours if you sell. The final rules are announced before the first fill.
- Other chains (still being researched): coins from other chains come into your vault and go out through swaps. Later we want to look at moving things on other chains with orders you sign on Solana. Orders are still checked on Solana with your ML-DSA-44 key, but anything held on another chain also depends on the link between the chains.
- And more.
