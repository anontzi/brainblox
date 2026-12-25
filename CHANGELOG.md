# Changelog

Every change to Brainblox, newest first. Each line links to the commit, so you can see the exact code.
Page: [brainblox.world/changelog](https://brainblox.world/changelog) · RSS feed: [brainblox.world/changelog.xml](https://brainblox.world/changelog.xml).
Game and site: [anontzi/brainblox](https://github.com/anontzi/brainblox).
Minecraft map and mod: [anontzi/brainblox-minecraft](https://github.com/anontzi/brainblox-minecraft).

## 25 December 2026

### Teach Q404 (in review on the teach-q404 branch, not live yet)
- Teach Q404: press Y in the game, or open the Teach Q404 tab in the bunker, write a swap order in any language, and press ✓ if Q404-0.1 read it right or fix it. Each example earns 5 XP and goes to Solana Edgenet as an ML-DSA-44 signed memo when you press Send. Addresses are replaced with <address>; 140 characters, no repeats, 30 a day. Examples go to their own board account on Edgenet, so they never crowd XP syncs off the leaderboard, and stay saved in the browser: after an Edgenet reset, Send puts them back. The example in the box changes language each time the panel opens.
- tools/build-dataset.mjs builds the next model's training dataset from those memos (same rules, sha256 and a merkle root, a proof for any example), and tools/upload-q404-mainnet.mjs now takes --file, --name and --note, so the dataset goes on Solana mainnet the same way as the model. Its output for Q404-0.1 is unchanged.
- The terminal version serves q404.bin, so Teach Q404 works there too.
- Board archive: tools/archive-board.mjs copies every memo on both Edgenet boards (XP syncs, rewards-wallet bindings, Teach Q404 examples) with its signer into archive/board.jsonl, so an Edgenet reset loses nothing. A GitHub Actions workflow runs it every 3 hours and commits the file. rewards.mjs reads its history from the archive, so after a reset the first binding of a wallet still wins and XP synced again is not counted as new XP.
- Rewards wallet: after an Edgenet reset the game and the bunker send your binding again when they are online (same key, same wallet), unless another key bound that wallet after the reset; the archive keeps the original either way. Rewards are still off.
- Leaderboard: reads new syncs six at a time and fills in as it goes, and remembers what it read in your browser, so the next visit shows the board at once.

### Site
- Fix: the terminal version (play.sh) stopped at the character picker, because its local server did not serve the new order-assistant.js and q404.js. It now serves every top-level game module, so a new module cannot break it again. ([36fed9e](https://github.com/anontzi/brainblox/commit/36fed9e))
- Home page on phones: the three pills above the title are gone, and the hero now reads title, then the block world, then the rest. ([a0a954b](https://github.com/anontzi/brainblox/commit/a0a954b))
- Home page: on phones and tablets (in any orientation) and in narrow windows the page now scrolls freely, with no section-by-section stops. The one-section-per-scroll feel stays on laptops and desktops. ([a0a954b](https://github.com/anontzi/brainblox/commit/a0a954b))
- Home page: the block world in the hero sits a little lower and further right, and the Leaderboard button moved to the far right of the header, after the pump.fun icon. ([a0a954b](https://github.com/anontzi/brainblox/commit/a0a954b))
- Home page: the five floating transaction tags over the hero's block world are gone; hovering a block still shows its byte. ([a0a954b](https://github.com/anontzi/brainblox/commit/a0a954b))
- The Assistant on /bunker and bunker.brainblox.world now does the whole swap in the chat, like Q404 in the game: once the order is complete you press Sign with ML-DSA (offline, PIN), turn the internet on to sync, get the deposit address with a QR code, and are told to go offline once the deposit is seen. No more "review" jump to the Swap form. ([dacd9ac](https://github.com/anontzi/brainblox/commit/dacd9ac))
- Home page: the header has a Bunker button, and the bunker section's "Sign with ML-DSA" opens it too, both going to bunker.brainblox.world. ([55e441a](https://github.com/anontzi/brainblox/commit/55e441a))
- You can now play with Brainblox Q404-0.1, our own model: pick its card and the world is built from its 3.8 MB (about a third the size of Lite and Core), every block links to its Solana mainnet transaction, and the chat takes the whole swap: it reads the order (typos and all), you sign it offline with your PIN, turn the internet on to sync and get the deposit address with a QR code, and once the deposit is seen it tells you to turn the internet off while the coins arrive. q404.bin is checked against the ML-DSA-44 signed manifest on mainnet before anything loads. ([55e441a](https://github.com/anontzi/brainblox/commit/55e441a))
- The AI picker now shows three cards side by side, smallest first: Brainblox Q404-0.1 (ours), Lite and Core. "Full" is now called Core, since bigger models can come later. On phones the picker scrolls from the top. Under the cards, Toly, Mert and Alon each catch pieces of the model in their own part of the floor and build the tower together. ([55e441a](https://github.com/anontzi/brainblox/commit/55e441a))
- Before the bunker tells you to turn off your internet, it checks that everything works offline: the Q404 model is loaded and, in the bunker app, every file is stored on your device ("Ready offline: 26 of 26 files"). Until then it asks you to keep the internet on for a moment. ([55e441a](https://github.com/anontzi/brainblox/commit/55e441a))
- Home page: next to "Run in this browser", the hero now links to our own model, Brainblox Q404-0.1, on npm and Hugging Face, each with its real logo (in place of "See the proof"). The hero's block world sits a little lower and still fits on one screen. ([55e441a](https://github.com/anontzi/brainblox/commit/55e441a))
- The internet rule on /bunker and bunker.brainblox.world is now a gate over the whole screen: while you are online the swap form is locked behind "Turn off your internet", and a signed order waits behind "Turn your internet on" until you go online to sync. The gate lifts by itself when you switch. ([55e441a](https://github.com/anontzi/brainblox/commit/55e441a))
- Brainblox Q404-0.1 is on npm as [brainblox-q404](https://www.npmjs.com/package/brainblox-q404) and on Hugging Face as [brainblox/q404](https://huggingface.co/brainblox/q404), Apache-2.0 with credit to Brainblox. The old brainblox-order-model package is removed. ([b669814](https://github.com/anontzi/brainblox/commit/b669814))
- Brainblox Q404-0.1 is on Solana mainnet: 5,218 memo transactions, every one starting with "brainblox Q404-0.1", and a manifest signed with our ML-DSA-44 key ([manifest tx](https://solscan.io/tx/5fhYw9P9RtoXuUikowMg3hkkqe9G8AkadSYB4UYLjoiJokJoxzBPhj4wkYAsrsa2it9ry7AKUKSpGbFbvbwJCYU2)). Rebuilt from mainnet with tools/read-q404.mjs: sha256 matches and the ML-DSA signature verifies. Every transaction id is in q404-txs.json. ([ac697de](https://github.com/anontzi/brainblox/commit/ac697de))
- The AI picker in the game now shows a third card for Brainblox Q404-0.1, our own model (not a world to rebuild), and Alon catches pieces of the model under the cards. ([ac697de](https://github.com/anontzi/brainblox/commit/ac697de))
- Making a new ML-DSA key is one step shorter: after the 24 words you tick that you wrote them down and go straight to picking your PIN. The three-word quiz is gone. ([1c764c9](https://github.com/anontzi/brainblox/commit/1c764c9))
- Signing a swap order now asks for your PIN again, in the game's Swap terminal, on /bunker and on bunker.brainblox.world. Every DeFi signature will work this way; syncing XP does not ask. A wrong PIN signs nothing. ([1c764c9](https://github.com/anontzi/brainblox/commit/1c764c9))
- The order model now has a name: Brainblox Q404-0.1 (no network found, and it still works). Files are q404.bin and q404.js, the npm package is brainblox-q404, and every mainnet memo starts with "brainblox Q404-0.1" so it reads as ours on any explorer. ([55e441a](https://github.com/anontzi/brainblox/commit/55e441a))
- Order model v2: 3.6 million parameters (3.8 MB), trained on 400,000 messages. It now reads free amounts (1k, 0,5, 1,000, two and a half, $50 for stablecoins), typos and slang (swp 1 solna to usdcc), longer sentences, and what a message is for: help, show, clear, review, tokens or not an order. 96.4% of held-out messages fully right, 61 of 61 handwritten ones. ([f60b14c](https://github.com/anontzi/brainblox/commit/f60b14c))
- License: Apache-2.0 with a NOTICE file. Anyone may use and ship the code and the order model, including in commercial apps, as long as the credit to Brainblox stays. ([f60b14c](https://github.com/anontzi/brainblox/commit/f60b14c))
- npm and Hugging Face packages of the order model are built by tools/build-order-model-packages.mjs. ([f60b14c](https://github.com/anontzi/brainblox/commit/f60b14c))
- The Brainblox order model: our own small model (475 KB, 438k parameters) that reads swap requests in your own words, like "turn half a sol into usdc", and runs on your device with the internet off. The Assistant on /bunker uses it; what it reads still goes through the same strict checks before you sign. Training code, data generator and accuracy are in model/. A script to put it on Solana mainnet (about 620 memo transactions, ML-DSA-44 signed manifest) and one to read it back are in tools/. ([1aa41b0](https://github.com/anontzi/brainblox/commit/1aa41b0))

## 24 December 2026

### Game
- Sign-in with a PIN: after making or bringing back your ML-DSA key, you pick a 6-digit PIN on a keypad. The key is then stored only encrypted with that PIN (AES-GCM, PBKDF2), and coming back needs just the PIN. Your 24 words stay the backup for a new device or a forgotten PIN. Works in the game and on /bunker. ([6968dfc](https://github.com/anontzi/brainblox/commit/6968dfc))
- After you send a swap deposit, the game no longer keeps you online until the swap ends. As soon as 1Click sees the deposit it says to turn the internet off and offers "Turn internet off and play"; the swap lands in your wallet by itself. ([6968dfc](https://github.com/anontzi/brainblox/commit/6968dfc))
- Every glitch you shoot down is worth 1 XP, signed with your ML-DSA key like every other record. The Bug hunt mission (shoot 8 glitches, +20 XP) now really asks for glitches: it used to show up as a second fly mission. ([7756e9c](https://github.com/anontzi/brainblox/commit/7756e9c))

### V2 look
- A Look switch on the start screen: V2 High, V2 Lite or Classic. V2 changes only the look (`v2.js`): sky, sunlight and shadows, shaded byte blocks, rivers with grass banks in the gaps between chunks, wooden bridges, trees on the banks, and swimming. Every game feature works the same in all three looks. ([5e0b154](https://github.com/anontzi/brainblox/commit/5e0b154))
- In V2 the bunker becomes a small headquarters (`hq.js`): a lit hatch, an antenna with a blinking light, a dish and solar panels outside; glowing screens, server racks with blinking lights and a turning hologram of the Brainblox cube inside. Same door, walls and terminals as before. ([4c0985c](https://github.com/anontzi/brainblox/commit/4c0985c))
- A jump in the browser's clock (a tab woken from sleep) can no longer freeze the character's animation. ([c0200dd](https://github.com/anontzi/brainblox/commit/c0200dd))
- The key help card no longer runs under the map card on narrower laptop screens, and the Look switch moves to the top corner of the start screen on phones. The terminal server accepts `?look=` in the address. ([5e0b154](https://github.com/anontzi/brainblox/commit/5e0b154))

### Site
- Brainblox Bunker, the bunker as its own app at bunker.brainblox.world: an installable PWA that opens with the internet off after one visit. Its own repo, built from this one with `tools/build-bunker-app.mjs`. ([1f4f52d](https://github.com/anontzi/brainblox-bunker/commit/1f4f52d))
- /bunker has a new Assistant tab: a keyword chat that fills in a swap order from a message like "swap 0.2 SOL to USDC", asks for what is missing, and opens the Swap form to check and sign. It works offline and never signs by itself; "help" lists every command. It also walks you through the internet: off to build and sign, on only to sync, off again, and keeps reminding you until you do it. ([6968dfc](https://github.com/anontzi/brainblox/commit/6968dfc))
- New roadmap page at /roadmap: what is live, in progress and planned, with Alon from the game slowly stacking blocks at the top. The header now has Roadmap and Changelog next to Leaderboard; on phones the three sit in one Menu dropdown. ([6968dfc](https://github.com/anontzi/brainblox/commit/6968dfc))
- The changelog has its own page at brainblox.world/changelog, in the site's style, built from this file together with the RSS feed. The footer's Changelog link opens it.
- The Minecraft card on the landing page gets smaller on narrower laptop screens, and the hero pills wrap to a second row, so nothing overlaps. This changelog is added, linked from the README and the site footer (whose links now wrap on phones), and published as an RSS feed at brainblox.world/changelog.xml (built by `tools/changelog-feed.mjs`). ([7d80f20](https://github.com/anontzi/brainblox/commit/7d80f20))
- The landing page has a card next to "Watch the video": a real `/tx` screenshot from Minecraft Java, linking to the brainblox-minecraft repo. The pill at the top reads "New: in Minecraft Java". The guide's fixed answers now match English questions only. ([1c23cf6](https://github.com/anontzi/brainblox/commit/1c23cf6))

### Brainblox in Minecraft Java (brainblox-minecraft)
- Player guide: every step from buying Minecraft to typing `/tx`, with the snags from the first real test on a Mac and how to get past them. ([c60b02a](https://github.com/anontzi/brainblox-minecraft/commit/c60b02a))
- Mod 0.2.1: when the AI is not running, `/ask` shows the right command to start it, including the first-time setup. ([8cf96dd](https://github.com/anontzi/brainblox-minecraft/commit/8cf96dd), [release v0.2.1](https://github.com/anontzi/brainblox-minecraft/releases/tag/v0.2.1))
- The installers refuse to run while the Minecraft launcher is open, because the launcher rewrites its profile list when it closes. ([42dd8ee](https://github.com/anontzi/brainblox-minecraft/commit/42dd8ee))
- Mod 0.2.0: `/tx` shows the byte, the piece and the Solana Edgenet transaction of the block you look at, with a link to the explorer. ([34bfe30](https://github.com/anontzi/brainblox-minecraft/commit/34bfe30), [release v0.2.0](https://github.com/anontzi/brainblox-minecraft/releases/tag/v0.2.0))
- The build checks the world block by block inside a real Minecraft server, and the world file gets the fields the server needs. ([2c01dca](https://github.com/anontzi/brainblox-minecraft/commit/2c01dca), [2504522](https://github.com/anontzi/brainblox-minecraft/commit/2504522), [0f45539](https://github.com/anontzi/brainblox-minecraft/commit/0f45539))
- First version: Brainblox Lite (SmolLM2-135M) as a Minecraft Java 1.21.4 world where one block is one byte, the `/ask` chat mod, one-command installers for Mac, Linux and Windows. ([9445531](https://github.com/anontzi/brainblox-minecraft/commit/9445531), [release v0.1.0](https://github.com/anontzi/brainblox-minecraft/releases/tag/v0.1.0))

### Game
- Press O (or tap the block card on a phone) to open the transaction of the block you point at on the Solana explorer. Online only. ([52f1a57](https://github.com/anontzi/brainblox/commit/52f1a57))

## 23 December 2026

- Leaderboard reads the memo and the signer in a way that still works after Edgenet stopped returning both in its usual answer. ([65a583f](https://github.com/anontzi/brainblox/commit/65a583f))
- Terminal version: serves a file the bunker now needs, so the game no longer stops at the character picker. ([9b0d267](https://github.com/anontzi/brainblox/commit/9b0d267))
- XP: after an Edgenet reset, a sync that is gone from the chain counts as not synced, so pressing Sync puts the XP back on the leaderboard. ([69c3d41](https://github.com/anontzi/brainblox/commit/69c3d41))
- Rewards, coming soon: `/bunker` gets Swap and Rewards tabs and the game's Outbox a Rewards button. They explain the plan; binding a wallet is switched off. ([ec2f15d](https://github.com/anontzi/brainblox/commit/ec2f15d))
- Lite is on Edgenet: SmolLM2-135M in 25,746 pieces. The Proof section gets Full and Lite tabs, each with its own numbers and transactions. ([a5ad28f](https://github.com/anontzi/brainblox/commit/a5ad28f))
- Browser play asks which AI to rebuild, on two cards: Lite (SmolLM2-135M, best for phones and browsers) or Full (Qwen3.5-0.8B). ([e0fd6f4](https://github.com/anontzi/brainblox/commit/e0fd6f4))
- README clean-up. ([4b35527](https://github.com/anontzi/brainblox/commit/4b35527), [19d6d50](https://github.com/anontzi/brainblox/commit/19d6d50))
- The site and the game point at the re-uploaded Edgenet transactions. ([272b492](https://github.com/anontzi/brainblox/commit/272b492))
- Standalone `/bunker` swap page: sign offline, go online only to send, then offline again. ([ce4877b](https://github.com/anontzi/brainblox/commit/ce4877b))
- After Solana reset Edgenet: the Proof section shows the re-upload live, and browser play explains the reset and offers the terminal command. ([78350d2](https://github.com/anontzi/brainblox/commit/78350d2), [2717426](https://github.com/anontzi/brainblox/commit/2717426))
- The pump.fun button links to $BBLX, and the README lists its contract address. ([0ae72f3](https://github.com/anontzi/brainblox/commit/0ae72f3))
- Hero: new headline and the #PQAIGame tag. ([7a5f6ea](https://github.com/anontzi/brainblox/commit/7a5f6ea), [64e7a27](https://github.com/anontzi/brainblox/commit/64e7a27))
- Landing: a "Watch the video" button with a 47-second video, one section per screen, animated banner in the README. ([2e82d72](https://github.com/anontzi/brainblox/commit/2e82d72))
- Hero fits one view; bunker swaps take no Brainblox fee. ([9c15b78](https://github.com/anontzi/brainblox/commit/9c15b78))
- The bunker: swaps you sign offline and send later through NEAR Intents 1Click, a navigation map, and a landing update. ([96edf51](https://github.com/anontzi/brainblox/commit/96edf51), [5fb406c](https://github.com/anontzi/brainblox/commit/5fb406c))
- Glitches to shoot, a pistol with crosshair aiming, on-chain piece labels in the world, and fixed crypto answers in the guide. ([04be8ee](https://github.com/anontzi/brainblox/commit/04be8ee))
- Leaderboard on its own page; Solana Quantum Readiness 10/10 in the header and the README. ([66e1eee](https://github.com/anontzi/brainblox/commit/66e1eee))
- Proof section redrawn as one wide land with the crew walking; click a block to verify its piece. ([231c21f](https://github.com/anontzi/brainblox/commit/231c21f), [6cca8f5](https://github.com/anontzi/brainblox/commit/6cca8f5), [14924ae](https://github.com/anontzi/brainblox/commit/14924ae), [9f7ca52](https://github.com/anontzi/brainblox/commit/9f7ca52), [77cf7cb](https://github.com/anontzi/brainblox/commit/77cf7cb), [5ef6d91](https://github.com/anontzi/brainblox/commit/5ef6d91))
- Live devnet progress reads the newest pieces and retries failed reads. ([c34d688](https://github.com/anontzi/brainblox/commit/c34d688))
- The site moves to brainblox.world. ([3d49883](https://github.com/anontzi/brainblox/commit/3d49883), [0974acb](https://github.com/anontzi/brainblox/commit/0974acb), [655108b](https://github.com/anontzi/brainblox/commit/655108b), [3fa4d8e](https://github.com/anontzi/brainblox/commit/3fa4d8e))
- The rebuilt model is saved in the browser and resumes after a closed tab; play is offline only, in the browser and in the terminal. ([7b04be2](https://github.com/anontzi/brainblox/commit/7b04be2), [eb0a4ce](https://github.com/anontzi/brainblox/commit/eb0a4ce))
- Sign in with a 24-word key and a word check; the BIP39 wordlist is credited. ([ecc467b](https://github.com/anontzi/brainblox/commit/ecc467b), [d258414](https://github.com/anontzi/brainblox/commit/d258414))
- Devnet: our ML-DSA-44 verifier program, the live upload section and the devnet upload script. ([1d3bbe8](https://github.com/anontzi/brainblox/commit/1d3bbe8))
- README badges; hero width fix. ([5a4ebe5](https://github.com/anontzi/brainblox/commit/5a4ebe5))
- Go live: the model on Edgenet, ML-DSA sign-in, missions, XP sync, leaderboard and phone controls. ([a00afd2](https://github.com/anontzi/brainblox/commit/a00afd2))
- Cube logo, favicons, share image and restyled game screens. ([26f63f4](https://github.com/anontzi/brainblox/commit/26f63f4))
- Landing page, loading the model from the chain in the browser, and the post-quantum upload script. ([5c12ca3](https://github.com/anontzi/brainblox/commit/5c12ca3), [7012712](https://github.com/anontzi/brainblox/commit/7012712))

## 22 December 2026

- First version of the game: a world where one block is one byte of the model, with chat. ([5ba63f9](https://github.com/anontzi/brainblox/commit/5ba63f9))
