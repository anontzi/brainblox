<p align="center"><a href="https://brainblox.world"><img src="media/brainblox-banner.gif" width="100%" alt="Brainblox: an AI on Solana, post-quantum verified"></a></p>

<p align="center">
<a href="https://explorer.solana.com/address/9vKvdtRyiFhMDwqxPxv3hQu34MSnxrfPk2pGGuDaB8VL?cluster=devnet"><img src="badges/devnet.svg" alt="network: Solana devnet"></a>
<a href="https://solana.com/quantum/readiness-challenges/u/brainblox"><img src="badges/quantum.svg" alt="Solana Quantum Readiness: 10/10"></a>
<a href="https://edgenet.solana.com"><img src="badges/network.svg" alt="network: Solana Edgenet"></a>
<a href="https://explorer.solana.com/tx/599e364f3651f0838c143c204d72926e9f9d2d6288bd4ea2d6fd48e6ef76042f?cluster=custom&customUrl=https%3A%2F%2Fedgenet.solana.com"><img src="badges/signature.svg" alt="signature: ML-DSA-44"></a>
<a href="model/SPARK.md"><img src="badges/model.svg" alt="model: Q404 Spark"></a>
<a href="txs.json"><img src="badges/pieces.svg" alt="pieces: 130,010"></a>
<img src="badges/runs.svg" alt="runs: offline">
<a href="https://x.com/brainbloxsol"><img src="badges/x.svg" alt="X @brainbloxsol"></a>
</p>

# Brainblox

What if every block had a brain cell? In Brainblox it does: every block is one byte of a real AI, stored on Solana and post-quantum signed, and the game and the AI run on your own computer, with the internet off if you like. The first PQ AI game (#PQAIGame).

Every change, with a link to its commit: [CHANGELOG.md](CHANGELOG.md), also as a page at
[brainblox.world/changelog](https://brainblox.world/changelog) and an RSS feed at
[brainblox.world/changelog.xml](https://brainblox.world/changelog.xml) (both rebuilt from the changelog with `node tools/changelog-feed.mjs`).
What is live, in progress and planned: [ROADMAP.md](ROADMAP.md), also as a page at
[brainblox.world/roadmap](https://brainblox.world/roadmap). The page is written by hand with more detail per item (roadmap.html), so a change to the roadmap goes into both files.

Brainblox cuts a GGUF model into pieces and puts every piece on Solana, each one signed with ML-DSA-44.
On Solana devnet our own program checks every piece's ML-DSA-44 signature on chain; on Solana Edgenet
the network itself checks it. In the game, that model becomes a
world where one block is one byte. The chat model runs on your own computer.

## Token district

North of downtown, `token-towers.js` builds one tower for every coin launched from BloxVault, from the relayer's coin list. The tower changes shape each time the market cap doubles from $5k, and cracks, smokes and breaks when the coin is 30%, 60% or 85% under its peak. The Brainblox HQ stands at the entrance. Not live yet.

||||||| 2f88140

## City preview

https://brainblox.world/try is a preview of the new game. Other players and DeFi tools are coming soon.

## Card hunt (live until 2 January 2027, 13:26 UTC)
20 real graded trading cards, including Pokémon cards, held as NFTs on Solana, are hidden in the game. Collect the letters
B R A I N B L O X of a card to win it. You need to hold 1.5M $BBLX, there is no wallet connect, you can work on up to 3
cards a day and each wallet can win one. Play at [brainblox.world/play](https://brainblox.world/play.html) and pick NFT Card
Hunt. The contract and server are in [brainblox-nfthunt](https://github.com/anontzi/brainblox-nfthunt). Not affiliated with
or endorsed by Pokémon or Collector Crypt.

## Q404 Spark, our own model
The game (browser and terminal) and the Bunker's Assistant run **Q404 Spark**: a 10.4 million parameter chat model we
trained from scratch, 20 MB, on your device, with the internet off. Details and limits: [model/SPARK.md](model/SPARK.md).
It is on Solana mainnet as 28,928 pieces ([manifest](https://solscan.io/tx/4DBidzepqGgMdAo9KCSnyTz3a32T6oXzKRNikyQCPNecj9nG1n4iwQm83QaqkjH6y9MHF522hJUjj4gS8JQ6Jfoq), [`q404-spark-txs.json`](q404-spark-txs.json)), and every block in the
game links to its transaction. Q404-0.1 (mainnet), Qwen3.5-0.8B and SmolLM2-135M are on chain too, below.

## On chain: Solana devnet
Devnet does not accept ML-DSA fee payers yet, so post-quantum checking happens in a program: an ordinary
ed25519 wallet pays the fees, and the Brainblox program refuses any piece whose ML-DSA-44 signature does not verify.

- Program: [`9vKvdtRyiFhMDwqxPxv3hQu34MSnxrfPk2pGGuDaB8VL`](https://explorer.solana.com/address/9vKvdtRyiFhMDwqxPxv3hQu34MSnxrfPk2pGGuDaB8VL?cluster=devnet) (source in [`program/`](program))
- ML-DSA-44 key account: [`GzJiBPcvNiV81FSGa1gr4EsmyHtgjVeg3aZybm9gGsAt`](https://explorer.solana.com/address/GzJiBPcvNiV81FSGa1gr4EsmyHtgjVeg3aZybm9gGsAt?cluster=devnet), the same key that signed the Edgenet upload
- Signed message per piece: `brainblox` | index (u32) | total (u32) | sha256(piece)
- Pieces: 380,370 of 1,400 bytes, each in a v1 transaction (SIMD-0385, up to 4,096 bytes) with its 2,420-byte signature
- Cost per piece: about 266,000 compute units for the on-chain check, 0.000005 SOL fee
- Explorer names and intents: a Codama IDL ([`program/idl.json`](program/idl.json)) and a security.txt
  ([`program/security.json`](program/security.json)) are published with the Program Metadata program
- Upload finished: all 380,370 pieces are on devnet

## On chain: Solana Edgenet
> Solana reset Edgenet on 2026-12-23, which wiped every Edgenet transaction. The model was uploaded again with the same ML-DSA-44 key (130,010 pieces confirmed), and `txs.json` now lists the new transactions.

- Model: Qwen3.5-0.8B Q4_K_M, the whole file
- Network: Solana Edgenet
- Signature: ML-DSA-44 (post-quantum), v2 transactions (SIMD-0759)
- Label on every piece: `brainblox`
- Pieces: 130,010 of 4,096 bytes (532,517,120 bytes), every one confirmed
- File sha256: `bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517`
- First transaction: [599e364f3651f083…](https://explorer.solana.com/tx/599e364f3651f0838c143c204d72926e9f9d2d6288bd4ea2d6fd48e6ef76042f?cluster=custom&customUrl=https%3A%2F%2Fedgenet.solana.com)
- Every transaction id: [`txs.json`](txs.json)

## Play online
https://brainblox.world/

"Run in this browser" sets up **Q404 Spark**, our own chat model (10.4 million parameters, 20 MB, trained from scratch).
The page downloads `q404-spark.gguf`, checks its sha256, builds the world from its bytes, loads Spark into the tab
(`spark.js`, plain JavaScript), then asks you to turn off your internet. In the chat Spark answers questions about
Brainblox and reads swap orders; a swap opens the Vault swap card, to check and confirm with your PIN.
Brainblox Q404-0.1 (3.8 MB, on Solana mainnet) is the backup for orders Spark does not read. Spark is small and can be
wrong. It is on Solana mainnet, so every block in this world links to its transaction.

Qwen3.5-0.8B (Core) and SmolLM2-135M (Lite) stay on chain (`txs.json`, `txs-lite.json`) and run from the terminal, see
[Run it yourself](#run-it-yourself).

Only the Card Hunt uses a server, to keep the letter positions hidden. The game and its AI run on your device.

## Also on Minecraft Java
The Lite model (SmolLM2-135M, 25,746 pieces) is also a Minecraft Java 1.21.4 map: one block is one byte, laid out like the game.
A small Fabric mod adds two chat commands: `/tx` shows the byte, piece and Edgenet transaction of the block you look at
(with a link to the Solana explorer), and `/ask` chats with the AI running on your own computer. Map, mod, one-command
installer and player guide: [github.com/anontzi/brainblox-minecraft](https://github.com/anontzi/brainblox-minecraft).
The landing page links to it from the card next to "Watch the video" (`media/minecraft-tx.webp`, a real `/tx` screenshot).

The landing page also has a $BBLX section. `bblx-stats.js` reads it live from Solana mainnet in the browser: total burned is 1,000,000,000 minus the supply now (burns lower the supply), and total bought back sums what the buyback wallet (`AvXkkx…Cb6n6n`) bought with SOL or USDC, leaving out the launch transaction. Read transactions are kept in your browser so a refresh only reads new ones.
Fan project: not an official Minecraft product, not approved by or associated with Mojang or Microsoft.

## The app (`/app`)
https://brainblox.world/app is the game's front door and the DeFi tools in one app (`app.html`, `app.js`, `app.css`). The first screen offers **Game** (NFT Hunt or EXP Hunter) or **DeFi Tools**. A computer has a sidebar, a phone has a bottom menu bar: Vault, Swap, Bridge, Perps and LP, with Rewards, Teach Q404, backup, install and security next to them (under **More** on a phone). Perps has a market list (SOL, ETH, BTC) with a price chart for each (Binance public data, Coinbase as fallback) and opens a long or short through Jupiter Perps, paid with USDC from the Solana vault, or from the X Layer vault (bridged first). LP says "Coming soon". Bridge works between the Solana vault and the X Layer vault. Menu entries are pages; popups are only for doing something (deposit, send, sign, PIN). A round Q404 Spark button opens the chat, where a swap is priced, signed and sent inside the conversation.

**Swap** is one card (on a wide screen, with your activity beside it): pick the token you pay (SOL or USDC) and the token you receive, from a list you can search by symbol or name or by pasting a token address, type the amount, and the price comes by itself. Tokens other than SOL and USDC go straight to a wallet address. The search uses Jupiter's public token API. Logos: SOL, USDC and BBLX are in the app (`tokens/`), other tokens load theirs from Jupiter, with DexScreener as the fallback; those two services and the image hosts see your IP address when a logo loads.

Every order shows its three stages: **Fill in** (internet on), **Sign** (internet off) and **Send** (internet on). The app asks you to switch only when the next step needs it.

The Vault page holds both vaults as two cards: **Solana** (required) and **X Layer** (optional). The open one is the big card; tap the other to switch. **Deposit** asks which vault the money goes to. The X Layer vault (`evm.js`: connect a wallet, deposit, send, and a USDC bridge through Circle's CCTP) has its contracts on mainnet and not audited; the screens are tested on local chains.

`/bunker`, the old address, redirects to `/app`. An installed Bunker stops on a short "moved" page that also links the version 1 exit guide. The front page opens the app from its top bar.

**Vault: version 3 ([bloxvault-gate](https://github.com/anontzi/bloxvault-gate)) on Solana mainnet. Not audited, and its programs can still be upgraded by their deployer, so keep only small amounts.** One self-custody vault per ML-DSA-44 key, the same key and PIN as the game. `vault.js` is the screens; the vault engine is `vendor/bloxvault3.js`, built from the bloxvault-gate repo with `node tools/build-web.mjs`.

- **Make a vault, one step per popup:** send SOL once to the setup address (about 0.09 SOL: rent, a first 0.02 SOL buy of $BBLX, and a margin), confirm with the PIN, and the app sends the setup transactions itself. SOL left on the setup address can be taken back.
- **Use it:** Deposit (vault address and QR code), Send SOL or any token, and Swap anything in the vault for any token (Jupiter). Results of a swap stay in the vault. Every order needs the ML-DSA key and the vault key, both made from the same 24 words, and burns 69 $BBLX. An order run from the yard also pays 0.001 SOL (plus the rent of a new token account) from the vault.
- **Close:** the app walks through emptying the vault (tokens, then $BBLX, SOL last), then closes it and returns the rent to the setup address.
- Signing uses the vault key, so orders are signed online. For each order you choose who runs it: **Run it myself** (your setup address sends it, no service fee) or **Post to the yard** (an open relay: anyone can run it for the fee signed in the order; if nobody does, run it yourself or let it expire). The server at `relayerUrl` in `vault.js` gives the page its RPC and prices and is one of the yard's runners.
- **EVM** unlocks only after a Solana vault exists.
- **Old vaults (version 1, open relay):** the app no longer shows them. Move funds out with the terminal: [docs.brainblox.world/openrelay/exit](https://docs.brainblox.world/openrelay/exit).
- **Testing:** on localhost only, `localStorage['brainblox-vault3-test']` (JSON) replaces the network settings, for example to point at a local simulator.


**Open relay page (`/openrelay`), for version 1 vaults.** https://brainblox.world/openrelay lists the signed orders in the yard, biggest first, and anyone executes one with a Wallet Standard wallet (Phantom, Backpack) and earns its fee. It is copied from brainblox-openrelay by the same tool.

brainblox.world/app is installable (PWA) on Android, iOS and computers: `app.webmanifest` and a service worker scoped to /app (`app-sw.js`) keep every file of the app on the device, so after one visit online it opens with the internet off. The game's pages stay outside it, so the game itself has to be loaded while online. Online the app always loads the newest files. `node tools/build-app-sw.mjs` rebuilds both after any app file changes (it also writes `bunker-sw.js`, which removes the old Bunker's cache). On iPhone and iPad an installed app has its own storage, so restore your key there with your 24 words.

The Bunker used to be its own site at bunker.brainblox.world ([anontzi/brainblox-bunker](https://github.com/anontzi/brainblox-bunker)). That site now only moves a key the browser kept there to brainblox.world, then sends the user on: with no key there it goes straight to brainblox.world/bunker (which redirects to /app); with one, the user unlocks it with the PIN and one click moves it, still encrypted under the PIN, from that page to `bunker-move.html` on brainblox.world in the same browser (postMessage to the exact origin, never through a server). A key the browser already keeps for brainblox.world is never replaced; if it is a different one, the page shows this key's 24 words instead. Its old service worker removes itself. `node tools/build-bunker-app.mjs ../brainblox-bunker` builds that site.

The Assistant tab (`order-assistant.js`) is a chat for swap orders and questions. Q404 Spark (`spark.js`, `q404-spark.gguf`, 20 MB, 10M parameters, trained by us from scratch) reads free wording first and answers questions about Brainblox; it runs on the device with the internet off. Its order line is only used when the amount and both tokens are really in the message, and it goes through the same strict parser. Q404-0.1 is the backup for orders Spark does not read. Free wording like `turn half a sol into usdc` is read by Brainblox Q404-0.1 (`q404.js`, `q404.bin`, 3.8 MB), a model of our own that also knows when a message asks for help, the order, a reset or the token list, that runs on the device with the internet off; it is on Solana mainnet in 5,218 memo transactions ([`q404-txs.json`](q404-txs.json), [manifest](https://solscan.io/tx/5fhYw9P9RtoXuUikowMg3hkkqe9G8AkadSYB4UYLjoiJokJoxzBPhj4wkYAsrsa2it9ry7AKUKSpGbFbvbwJCYU2) signed with ML-DSA-44); it is also on [npm](https://www.npmjs.com/package/brainblox-q404) and [Hugging Face](https://huggingface.co/brainblox/q404); see [model/README.md](model/README.md) for how it was trained, its accuracy, and how to rebuild it from the chain. Typed commands work too. It runs in the page with no download and works offline. Type an order like `swap 0.2 SOL to USDC`; it asks for whatever is missing. Anything it does not understand gets a short answer with examples, and `help` lists every command (`swap`, `amount`, `flip`, `show`, `clear`, `tokens`). Once the order is complete, the chat shows **Continue**: the swap form appears inside the conversation with the price, and you confirm it with your PIN. Prices and sending need the internet. The order model only suggests: its reading goes through the same strict parser as a typed command.

Swaps run from your Vault. The Swap tab is one card: what you pay, what you receive (search a token by symbol or paste its address) and the price from Jupiter.

1. Sign in with the same ML-DSA-44 key as the game. Open the **Swap** tab (or ask the Assistant).
2. Pick the two tokens and the amount. The price appears with the least you get, the fee and the $BBLX burn.
3. Press **Swap** and enter your PIN. If the price moves past the least you get, the swap does not run and nothing leaves your vault. The result stays in your vault.

A link such as `/app#swap&from=sol&to=usdc&amount=0.2` opens the swap card filled in (`from` is `sol` or `usdc`, `to` is `sol`, `usdc` or `other` with `mint=`); the game and the landing page use it.

## Bounty page (`/bounty`)

Try to break the official Brainblox bounty vault with the public owner wallet key. A hero first, then the official bounty card; **Try it** opens a three-step popup:

1. **Connect your wallet.** The page shows the vault's public wallet key. Import it into your own Solana wallet (Backpack or Jupiter Wallet) and connect that imported account (not your everyday account): that wallet makes the first signature. Only wallets that advertise version 1 transactions are listed (Backpack and Jupiter Wallet today), and Next stays locked, with a hint, until the imported account is connected. A small link lets someone with no wallet have the page sign instead.
2. **Build the order.** Send or close, amount and destination. The second signature (ML-DSA-44) comes from a new key made in the page (its 32-byte seed can be shown as 24 words, BIP-39 English, to use the same key again later) or from any key you import (the point of the bounty is to guess one): 24 words, or the key as hex. "Change anything else" holds the fee, the order number and the raw order.
3. **Send it.** Either the open relayer sends it or you sign and send it yourself (nothing is pre-selected, you choose). With the relayer the page shows an exact amount, 0.0001 SOL plus a few lamports that are only yours. Send exactly that from any wallet, with nothing to connect or paste: the relayer sees the payment arrive and sends your order. One payment buys one attempt. The result shows what the program said, with a link to the transaction on chain. A refused order is a failed transaction: it is on chain, but Solscan hides failed transactions in an address list until "Hide Failed" is switched off.

**Tokens.** A vault can hold SOL and a token. "Close vault" reads the vault's TAO or ANT balance and names that token in the order (one token per order), so the close sends it to the destination along with the SOL; the smallest unit is burned. A close that names no token leaves it in the vault for good. Orders that move a token cannot go through the relayer and are sent with your own wallet (Backpack or Jupiter Wallet). The card at the top of the page adds those tokens, from both bounty vaults, under the SOL figure.

`tao.vault` in `window.BOUNTY_CONFIG` is a second bounty vault that holds TAO. Its card says "Opens soon" until `tao.walletSecret` (the public owner key) is set.

`practice.vault` and `practice.walletSecret` hold a practice vault (it holds only its rent, so it is only for trying the UI, not the bounty): "Try it" opens on it only while the bounty is not open. The bounty is open exactly when `bounty.vault` is set in `window.BOUNTY_CONFIG` in `bounty.html` (with `bounty.walletSecret`, the public owner key); it is set now: vault `481vf6LCjy6oDCijytGQ38pqGxH6wAWxkVtLAxUQ7y3C`, 10 SOL, on the mainnet program whose upgrade authority is revoked. Before that the card said "Opens soon". Making your own bounty is marked "Coming soon". A yellow "Bounty" button sits first in the header of the home, roadmap, changelog, leaderboard and bounty pages. On a computer, one scroll step moves from the hero to the bounty section and holds there briefly; the sections below fade in as they appear. If the relayer cannot be reached, the page reads the chain from the public RPC. `tools/build-bounty.mjs` builds `bounty.js` from `tools/bounty-app.mjs`.

## Post-quantum sign-in, tasks and XP
Before the first game every player makes (or imports) an ML-DSA-44 key in the browser and signs in with it; the key never leaves the
browser. New players write down 24 words on paper and tick that they did; those words bring the key back on another device (they are not a Solana wallet phrase). "Claim test SOL" asks the Edgenet faucet for gas; if a player had none, Sync asks the faucet first. Missions (find a chunk by its sha256, shoot 8 glitches (Bug hunt), fix the brain there, hunt a byte, train the AI by rating its answers or writing a better one, with rating buttons shown only during that mission, fly) loop one after another; every glitch shot down is worth 1 XP on top of that; finished missions and cleared glitches become XP records signed with
the same key, so XP keeps counting offline. "Sync" sends a summary to Solana Edgenet in one ML-DSA-signed v2 transaction, and the
leaderboard page (`leaderboard.html`, at brainblox.world/leaderboard) reads those syncs from the chain every 30 seconds (the memo comes with Edgenet's signature list; the signer is read from the transaction, from its raw bytes when Edgenet's json answer leaves the account list out) and shows everyone who synced. XP earned in the game stays signed in the browser until the player presses Sync; if Edgenet was reset and the player's last sync is gone from the chain, the game notices when it is online and counts every record as not synced again, so one Sync puts the XP back; the page also shows how much XP this browser has that is not synced yet. XP is self-reported; rewards may come later and nothing is promised.

The key is locked on the device with a 6-digit PIN the player picks on a keypad (0 to 9). The seed is kept only encrypted: AES-GCM under a key derived from the PIN with PBKDF2-SHA256 (310,000 rounds, random salt). Coming back needs only the PIN; the 24 words are the backup for a new device or a forgotten PIN. A new key shows the 24 words once, asks the player to confirm they wrote them down, and goes straight to the PIN. Every DeFi signature asks for the PIN again, even while signed in: today that is signing a swap order (in the game's Swap terminal and on /bunker). Syncing XP does not ask. A wrong PIN signs nothing and counts toward the same wait. After 5 wrong PINs there is a wait that doubles with each further miss. A key saved before PINs existed asks for a PIN once and is then locked the same way.

## Teach Q404
Players help train the next version of our own model. Press **Y** in the game (or **Teach Q404 (Y)** under the tasks), or open the
**Teach Q404** tab on /app, and write a swap order the way you would say it, in any language, with slang
or typos: `swpa ne kee 0.2 sol naar usdc aub`, `échange 0,5 sol en usdc stp`, `tausche 10 usdc gegen eth auf base`. Q404-0.1 reads it
on your device; you press **✓ Q404 got it right**, or fix the tokens or chains (or tick *This is not a swap order*) and press
**Save my fix**. Players teach language only: what a message is and which tokens and chains it names. Amounts are never taught by players, so nobody can teach Q404 that "0.2" means 20; Q404 learns numbers only from our own generated data, and every order is still shown in full and signed with your PIN before anything moves. Each example earns 5 XP, signed with your ML-DSA-44 key like every other XP record, and is kept in the browser until
you press **Send**: then each one goes to Solana Edgenet as an ML-DSA-signed memo (`brainblox teach v1 | {…}`) on a Teach board account of its own, so examples never crowd XP syncs off the leaderboard.
Wallet addresses in a sentence are replaced with `<address>` before anything is saved. Limits: 140 characters, a real sentence,
no sentence twice, 30 examples a day. The code is [`teach.js`](teach.js).

Every new version of Q404 ships with its full training dataset on Solana mainnet, so anyone can check what it learned from:
[`tools/build-dataset.mjs`](tools/build-dataset.mjs) reads every teach memo from Edgenet, applies the same rules, and writes
`dataset/q404-data-<version>.jsonl` with a manifest (sha256 and a merkle root of its lines; `--proof <tx>` gives any player the
proof that their example is in it). [`tools/upload-q404-mainnet.mjs`](tools/upload-q404-mainnet.mjs) then puts the file on mainnet
the same way as the model (`--file … --name q404-data-<version> --note "merkle <root> | <n> examples"`), and
[`tools/read-q404.mjs`](tools/read-q404.mjs) rebuilds and checks it. Edgenet is reset now and then: every example also stays saved in
the player's browser, and if the last one sent is gone from the chain, the panel says so and Send puts them all back. They are
permanent once a dataset that includes them is on mainnet.

## Run it yourself
One command, on macOS or Linux (needs Node.js 20+), with Q404 Spark:

    curl -fsSL https://brainblox.world/play.sh | bash

It puts the game in `~/brainblox` and opens http://localhost:8000. Before the game starts it asks you to turn off your internet, the same as in the browser.

With an open model instead, run by llama.cpp (on a Mac the script installs it with Homebrew):

    curl -fsSL https://raw.githubusercontent.com/anontzi/brainblox/main/play-llm.sh | bash            # Core: Qwen3.5-0.8B, 533 MB, once
    curl -fsSL https://raw.githubusercontent.com/anontzi/brainblox/main/play-llm.sh | bash -s lite    # Lite: SmolLM2-135M, 105 MB, once

The game itself is `play.html`; `index.html` is the landing page. Its models section has two tabs, Spark and Q404-0.1. Each tab shows that model's piece count, size, field of blocks and transactions, from its preview list. The characters on the landing page come from `crew.png`, rendered from the game's own models in `chars.js` (walking frames plus a standing one); render it again if a character changes. Each landing section fits one screen from 1280×720 up; on shorter screens bands, titles and cards get tighter. One wheel gesture or key press moves exactly one section: the next move waits until the scroll has settled and the trackpad has been quiet for a moment, so trackpad momentum cannot skip a section. The "Watch the video" button at the top right of the hero plays `media/brainblox-trailer.mp4` (86 s, 720p, narrated, with captions; the Block City footage is labelled as not live yet; on phones the button sits next to "Run in this browser") with `media/brainblox-trailer.jpg` as its poster.

## Which transaction each block came from
Every chunk sign in the world says which on-chain pieces it holds, and pointing at a block shows its piece number and
transaction id from `txs.json`; pressing O opens that transaction on the Solana explorer (it needs the internet, so it only works while you are online). This is shown only when the sha256 of the whole loaded model matches the one in
`txs.json`: on brainblox.world the browser checks it after rebuilding the model from Edgenet; with `serve.mjs`, the
server hashes the model file it was started with (`/model.json`). Any other file shows "Not the file on chain".

## The guide (chat)
By default the guide is Q404 Spark (see [Play online](#play-online)). With `play-llm.sh` it is the Qwen or SmolLM2 model the world is made of, running on your computer. It can talk about anything, but
a model this small often makes up names and dates. So `answers.js` answers a few questions directly: what Brainblox is,
who made the guide, what Solana is, and who created Solana, Bitcoin, Ethereum and Dogecoin. Everything else goes to the
model, at a low temperature (0.2), with an instruction to say it is not sure instead of guessing a name.


With Core and Lite (`play-llm.sh`), Brainblox Q404-0.1 reads every message first, on the device, in about 10 ms. A swap order ("swap 0.2 sol to usdc", "can you help swap my sol", in any language it reads) and the rest of an order in progress (amount, recipient, refund) go to the order assistant, which takes the swap all the way to the deposit like Q404 mode: sign offline with your PIN, sync online, deposit address with a QR code. Everything else still goes to the language model, so the guide can answer questions and swap.
## V2 look
The start screen has a Look switch: **V2 High**, **V2 Lite** or **Classic**. Classic is the original look. V2 only changes
how the world looks (`v2.js`); the game is the same in all three: characters, missions, XP, repair, glitches and the
pistol, the bunker, chat, the map and the O key work exactly as before. The choice is saved in the browser, and
`?look=high|lite|classic` in the address sets it too. Phones start in Lite.

- Sky with clouds, warm sunlight, soft shadows (High) and shaded byte blocks: each block keeps its byte's colour, with a
  rim and contact shadows. One block is still one byte, and the same model always builds the same world.
- The gaps between chunks hold no bytes, so they become rivers: a grass bank, 4 cells of water, a grass bank. Wooden
  bridges cross about every 56 cells and trees grow on the banks; their places come from the bytes next to them, and the
  crowns lean over the water so they never cover a byte cell.
- Swimming: walk or drop into a river and you swim, slower, with splashes. Walk into a bank or a 1-high block to climb
  out. You can swim under a bridge and walk on top of it. Shooting works in the water too; the body stays upright while
  aiming.
- The bunker is drawn as a small headquarters (`hq.js`): concrete panels, a lit hazard frame and a round lit window on
  the hatch, wall lamps, an antenna with a blinking light, a dish and solar panels on the roof. Inside: glowing screens
  and desk edges, chairs, server racks with blinking lights, light strips, and a hologram of the Brainblox cube turning
  between the Swap and Rewards terminals. Footprint, door, walls and terminal spots are the same as in `bunker.js`.
- Lite uses no shadows, simpler water and clouds, and a lower pixel ratio, for phones and older laptops.

In Online City the quality is Auto by default (`quality.js`): a computer starts in High and drops to Lite if the frame rate stays under 45 for a few seconds. The gear in the bottom right corner picks Auto, High or Lite; phones start in Lite.

After changing any game script, run `node tools/stamp-versions.mjs`: it gives each script in `play.html` an address with a hash of its content, so browsers fetch the new copy.

## Controls
| Key | Action |
|---|---|
| WASD, mouse | move and look |
| Shift | run |
| Space | jump; twice to fly |
| Look (start screen) | V2 High, V2 Lite or Classic; also `?look=` in the address |
| V | first or third person |
| C | choose character |
| T | chat |
| J | show or hide tasks |
| – / + on a card | fold or unfold that card (desktop and phone) |
| Phone | joystick, drag to look, JUMP / RUN / CHAT / VIEW buttons |
| R / E / X | repair mode |
| O (phone: tap the block card) | open the transaction of the block you point at on the explorer (online only) |
| Click or F | shoot (phone: SHOOT) |
| Map card (in the top row) | where to go next: route, distance and target; – / + folds it |
| ` (backquote) | debug: draw the camera ray (red) and the muzzle ray (yellow); also `?debug` in the address |

`play.html` opens on a menu (`gate.js`), on every device and in the terminal version: NFT Card Hunt or Offline Game + XP, with
Spark inside both (press T). Phones and tablets also get AI Spark (`app.html#assistant`, chat and swaps) on its own. Card Hunt
says "Coming soon" until a hunt server answers; the terminal version then opens it on brainblox.world.

On a phone each choice is only its own thing: Card Hunt shows the NFT box, the cards left and the walking buttons; the offline game has XP, missions, repair and shooting, with no chat, Teach or swap; Q404 Spark chat, swaps and Teach are on the AI Spark page. A computer keeps everything in the game.

## Bunker and navigation
A concrete bunker stands about 100 blocks from the start, in chunk 1 (`bunker.js`). It sits on top of the byte world
and never changes a byte; its walls are solid, so you walk to its door. Press E at the door to go down into the room
(first person; E at the ladder goes back up). The room is built off the edge of the byte world, so it changes nothing.

### Swapping from the bunker
The Swap terminal (`bunker-ui.js`) opens your Vault's swap card on brainblox.world/app, priced by Jupiter and
confirmed with your PIN (`vault.js`). When the order came from the Q404 chat, the card opens with it
filled in, through a link like `/app#swap&from=sol&to=usdc&amount=0.2`. The game opened from brainblox.world shares
the browser's key with that page; a local copy asks for the key once there. The second terminal, Rewards, binds the
wallet that holds the player's $BBLX (see Rewards). The old swap through NEAR Intents 1Click and its Outbox are gone.

The map card (`nav.js`) always points at one target: the current task's place, or the bunker when the task has no
place. Find chunk goes to the middle of that chunk; Fix the brain goes to the nearest red block once repair has started
(R); Bug hunt goes to the nearest glitch; Byte hunt goes to the nearest block with that value; Train, Fly and no task go
to the bunker. The route is found with A* over the world's cells: a step can climb one block at most, and the bunker
walls block it. It reaches about 240 blocks; past that the map shows a dashed line the rest of the way, and the route
grows as you walk. It is worked out again when you leave it or the target moves. Glowing tiles on the ground show the
next part of the route. When flying, the map shows a straight line. Everything is computed in the browser, offline.

## Glitches and shooting
Pink glitches (`monsters.js`) wander the world; they never hurt you and never come after you, so you walk up to them to hunt. Up to 36 at once on a computer, 14 on a phone.
Every hero holds a small blocky pistol in the right hand (`addGun` in `chars.js`). Shots aim where the crosshair is:
a ray goes from the camera (over the right shoulder in third person) through the centre of the screen, skipping
everything between the camera and the hero, and its first block or glitch is the aim point (or a point 90 blocks out).
The shot leaves the gun's muzzle towards that point, and the first block or glitch on the way is what it hits.
While aiming, the hero turns to the aim and raises the gun arm up or down to match; there is a small recoil and a muzzle flash.

## Upload a model yourself
To Edgenet (native ML-DSA-44 transactions):

    npm install
    node upload.mjs /path/to/model.gguf

When it finishes it writes `txs.json`, the list of transactions the website reads. `--name` sets the model name in each memo and `--out` the list file; the Lite model goes up with

    node upload.mjs SmolLM2-135M-Instruct-Q4_K_M.gguf --name SmolLM2-135M --out txs-lite.json

To devnet, with every piece verified on chain by the Brainblox program:

    cd program && cargo build-sbf --arch v3 && cd ..
    solana program deploy program/target/deploy/brainblox_pq.so --url devnet --keypair <wallet.json>
    node upload-pq-devnet.mjs /path/to/model.gguf --program <program id> --key <wallet.json> --rpc <devnet rpc>

The wallet pays the fees (about 0.000005 SOL a piece). The script registers the ML-DSA-44 key once, sends one piece,
reads it back, then sends the rest; run it again to resume. It writes `txs-pq-devnet.json`.
Publish the Explorer metadata with
`npx @solana-program/program-metadata write idl <program id> program/idl.json` (and `write security … program/security.json`).

## Board archive
Solana resets Edgenet now and then, which wipes every memo on it. [`tools/archive-board.mjs`](tools/archive-board.mjs) keeps a copy of
both Brainblox boards (XP syncs and rewards-wallet bindings, and Teach Q404 examples) in `archive/board.jsonl`: one line per memo
with its transaction id, board, signer (the player's ML-DSA-44 address), text and time. A GitHub Actions workflow
([`.github/workflows/archive-board.yml`](.github/workflows/archive-board.yml)) runs it every 3 hours and commits the file when something new came in,
so anyone can check it; it can also be started by hand from the Actions tab (Run workflow), for example right before a known reset. Players keep everything too: XP records, examples and the binding
stay signed in their browser, and Sync, Send and the bunker put them back on chain after a reset.

## Rewards
Binding is open: the Rewards wallet tab on /app, and the Rewards terminal in the game's bunker, let a player bind a wallet now, and the leaderboard shows no wallets at all, only players, XP and syncs (`REWARDS_LIVE` in `rewards.js`). Snapshots run by themselves: the GitHub Actions workflow `.github/workflows/rewards-snapshot.yml` runs every hour, takes each 4-hour slot's snapshot at an hour and minute drawn at random, and commits `rewards/snapshots.jsonl`, so anyone can check every snapshot. The first fill (the first payout) comes after the final rules are announced on X.

**Bind a wallet.** In the bunker (the game's bunker has a Rewards terminal; /app has a Rewards page) a player pastes the public address of the Solana wallet that holds their $BBLX and ticks "I understand this is for good". There is no wallet connection and nothing to sign in the wallet: the binding is one memo, `brainblox bind | wallet <address> | ML-DSA-44`, signed with the player's ML-DSA-44 key and sent to Solana Edgenet with the same board account as XP syncs (`rewards.js`). Rewards only ever go to the bound address, so binding someone else's address gains nothing. Rules, applied by everything that reads the chain: the first binding of a key counts, and a wallet belongs to the first key that bound it. The leaderboard shows each player's rewards wallet. If someone bound your wallet before you, send 0 SOL from that wallet to itself on Solana mainnet with the memo `brainblox bind <your ML-DSA address>`; that proves the wallet is yours and the rewards script will follow it. If Edgenet is reset and the binding memo is gone, the game and the bunker notice when they are online and send the same binding again (same key, same wallet); if another key bound that wallet after the reset, nothing is sent, because the archive below still holds the original.

**How rewards are counted** (`rewards.mjs`, run by the team; anyone can run it to check):
- There are no fixed periods. One snapshot is taken at a random moment in every 4 hours of the $BBLX held by every bound wallet, into `rewards/snapshots.jsonl`. The workflow runs `node rewards.mjs snapshot --once` every hour: a run takes the slot's snapshot with chance 1 in (runs left in the slot), so each hour is equally likely, then waits a random 0 to 40 minutes. Running the workflow by hand from the Actions tab adds `--force`, which takes the current slot's snapshot right away (still one per slot). `node rewards.mjs snapshot` without `--once` does the same as one long-running process. The times are only known once each snapshot is taken.
- Whenever the team fills the pool, `node rewards.mjs compute --pool <SOL>` splits it over everything since the last fill: score = √(XP synced since the last fill) × √(average $BBLX over the snapshots since the last fill). A wallet counts 0 at snapshots before its binding and 0 once it holds nothing. Playing and holding are both needed; fills are not announced. Each reward is rounded down to whole lamports, so a fill never pays out more than the pool ([proof](https://github.com/anontzi/brainblox-lean)). `--dry` shows the split without saving it.
- Selling stops what comes next but keeps what was earned: the snapshots taken while a wallet held still count at the next fill. Nothing expires.
- It writes `rewards/fill-N.json` and `.csv` (wallets, XP, average hold, score, share, SOL). The team publishes them and sends each PAY line to its bound wallet; there is nothing to claim. Amounts under 0.01 SOL wait in `rewards/pending.json` and are added to the next fill. After sending, `node rewards.mjs paid N` clears them.
- Every run first copies new memos from the boards into `archive/board.jsonl` and reads its history from there (`tools/archive-board.mjs`), so an Edgenet reset changes nothing: the first binding of a wallet still wins, and XP synced again after a reset is not counted as new XP.
- For now the pool is topped up by hand from $BBLX trading on pump.fun. This is a test: XP is self-reported, the rules may change, and nothing is promised.

## $BBLX
The Brainblox token on pump.fun: [`FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump`](https://pump.fun/coin/FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump). This is the only contract address; the pump.fun button on the website links to it.

## Credits
solana-ml-dsa by Blueshift (MIT) for on-chain ML-DSA-44 verification, pinocchio (Apache-2.0), three.js (MIT), VT323, Inter, Caveat, Jersey 10 and JetBrains Mono (OFL), @noble/post-quantum, @noble/hashes and @noble/curves (MIT, bundled in vendor/pq.js), wllama (MIT, vendor/wllama). BIP39 English wordlist from @scure/bip39 (MIT, vendor/bip39-english.js).

## License
Apache License 2.0, see [LICENSE](LICENSE). Anyone may use, change and ship this code and Brainblox Q404-0.1, including in commercial apps, as long as they keep the [NOTICE](NOTICE) file and the credit "Brainblox (brainblox.world)".

## Online City and billboards

Online City is city in every direction (`filler.js`): no byte blocks or rivers; monsters stay, for XP. Token towers stand on the land where the offline game has the AI's bytes, from the start point outwards: each launch replaces an ordinary building with that coin's tower.

The first screen and the character screen use the landing page's look, with its block city (`menu-city.webp`) behind them.

The buildings are made of the same blocks as the tool streets on grass lots (block by block near you, a flat picture of the blocks further off). Online City has its own map (streets, coin towers, numbered billboards and tool buildings); it starts closed; press M for the big map and click a place to see the way there on the map. Coins are spread over the whole city on a spiral from the start, the first 20 with a billboard in the next block, and a beam of light stands over the newest. Places you walk to are remembered as found (coins and billboards show as ? until then).

Walk to a tool building's door and press E to go in. Token Shop, DeFi Tools, Bridge, Perps, Vault, $BBLX Tower, NFT Card Hunt, Billboards, AI Spark and Teach Q404 each have their own room with a terminal (`rooms.js`). Online City has day and night by the UTC clock, so all players see the same sky: night runs from 18:00 to 06:00 UTC with an hour of dusk and dawn, windows and street lamps light up (`nightlight.js`). The screen shows that time and Day or Night: next to the gear on a computer, top right on a phone (hidden while the phone menu is open). Add `?utc=23` to the address to look at any hour.

The character screen is a swipeable row (`menu3d.js`): the one in the middle is twice the size of the others, does its own trick and is the one you play. Swipe, drag, use the arrows or the arrow keys, and tap it to see the trick again.

A launched coin's tower has a room behind its door (`rooms.js`): the coin on a big screen, a Buy desk, Add LP (coming soon) and a link to Pump.fun. The Launchpad room has a **My coins** desk, which lists the coins of your vault, each with a button that takes you to its door. `hidden-coins.js` lists coins whose picture is replaced with the plain block.

Players in Online City see each other (`live.js`, relay `presence.mjs`; on brainblox.world the relay runs on the vault relayer, `wss://vault-relay.brainblox.world/live`): character, name tag, emotes on keys 1 to 4 (wave, jump, GG, heart) and an **Invite** button, also key 5, that copies a link to the same room (up to 30 players). The relay keeps nothing and has no accounts; a name is what the player typed on the character screen (3 to 16 characters, some words blocked, `names.js`) or else the character's name, plus a random number. Locally it runs inside `serve.mjs`, so only this computer can join; playing across the world needs the relay hosted online.

Online City stays connected: it skips the "turn off your internet" step that the offline game shows, and its status line reads "Online".

The first screen offers **Online City** and the **Offline Game**. Only Online City has the token towers and the 20 billboards, standing in the block next to each of the first 20 coin lots (`billboards.js`). They come in three shapes (`billboard-shapes.js`): 5 videotrons and 9 wide banners (2:1), 3 square (1:1) and 3 tall (2:3). #1 is a big screen in front of the start point. All 20 take a picture or a short muted video. An empty board shows its starting picture from `billboards/`. My Vault shows billboard rewards with a Claim button. The Card Hunt button stays until the hunt ends on 2 January 2027. Billboards are rented in the app (`app-billboard.js`) once the on-chain program is deployed. When the vault is short of BBLX or SOL for a board, the rent screen says how much to add and how, and Review stays off until it has enough.

## My Vault

In Online City the top row has a My Vault button (`vault-panel.js`). It reads the vault's public address saved by the vault app and lists its tokens and Metaplex Core NFTs through the relayer. It never touches a key.

Tools opened from a building in the game (`app.html?embed=1`) use the game theme from the `html.embed` rules in `app.css`.

Making a vault takes one top-up of 0.11 SOL to the setup address; 0.02 SOL of it ends up in the vault.
