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
- Order assistant on /bunker: type "swap 0.2 SOL to USDC", it fills in the Swap form, and you check and sign it. Keyword commands, offline, "help" lists them all.
- Look up the on-chain transaction behind any block.
- Brainblox Lite on Minecraft Java: the map plus a chat mod with /ask and /tx, installed with one command.
- Upload a model yourself with the open scripts in this repo.
- Changelog page and RSS feed.

## In progress
- The bunker as its own app at bunker.brainblox.world: opens with the internet off once visited, and can be installed like an app.
- The full model on Solana devnet: 380,370 pieces, each refused on chain unless its ML-DSA-44 signature verifies. Progress is live on the home page.
- The Minecraft map on Planet Minecraft, waiting for review.
- Training a small order model: an original Brainblox model, a few MB, trained only to turn a chat message into the right order, so the assistant understands free wording instead of fixed commands. Small enough to keep on chain and for other projects to use. The same checks still run before you sign, so a wrong guess is refused, never sent.
- Offline AI orders: tell the local AI what you want in chat ("swap 0.2 SOL to USDC"). It fills in the bunker order on your own machine, the game checks every field, and you sign it with your ML-DSA key. The order waits in your Outbox, and once you are online you finish it in the bunker, sending from your own wallet.

## Planned
- Open relay on devnet: no wallet at all. Signed orders are published on Edgenet, and anyone can run a relayer that executes them and earns a fee. Every field is sealed by your signature, so a relayer cannot change the amount, the destination or anything else. Test SOL only.
- Brainblox Vault on devnet: an account only your ML-DSA key can move. Anyone can top it up, and only orders you signed can take SOL out.
- Rewards: XP and $BBLX held, counted every 48 hours from random snapshots and paid from a pool. The rules are announced before the first period.
- Open relay on mainnet, once the devnet version is tested and the program is audited.
- And more.
