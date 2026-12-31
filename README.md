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
Brainblox and reads swap orders; a swap opens the Vault swap form, to check and sign offline with your ML-DSA-44 key.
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
https://brainblox.world/app is the game's front door and the DeFi tools in one app (`app.html`, `app.js`, `app.css`). The first screen offers **Game** (NFT Hunt or EXP Hunter) or **DeFi Tools**. A computer has a sidebar, a phone has a bottom menu bar: Vault, Swap, Bridge, Perps and LP, with Rewards, Teach Q404, backup, install and security next to them (under **More** on a phone). Bridge, Perps and LP say "Coming soon": they are not in the app yet. Menu entries are pages; popups are only for doing something (deposit, send, sign, PIN). A round Q404 Spark button opens the chat, where a swap is priced, signed and sent inside the conversation.

**Swap** is one card: pick the token you pay (SOL or USDC) and the token you receive, from a list you can search by symbol or name or by pasting a token address, type the amount, and the price comes by itself. Tokens other than SOL and USDC go straight to a wallet address. The search uses Jupiter's public token API. Logos: SOL, USDC and BBLX are in the app (`tokens/`), other tokens load theirs from Jupiter, with DexScreener as the fallback; those two services and the image hosts see your IP address when a logo loads.

Every order shows its three stages: **Fill in** (internet on), **Sign** (internet off) and **Send** (internet on). The app asks you to switch only when the next step needs it.

The button at the top picks **Solana** or **EVM**. Solana is live. EVM is not live yet: its screen says so and shows no address. Devnet, for testing, is inside the same chooser.

`/bunker`, the old address, redirects to `/app`.

**Vault (open relay): live on Solana devnet and mainnet.** Mainnet program [`3Uf6QVa2…`](https://solscan.io/account/3Uf6QVa2hbpDzVLyTTcvVvw7HiXgga1PGhz1owVCa743), a verified build. The Network pill next to the Vault (Mainnet by default) switches between Solana mainnet and Solana devnet on the same page, with no reload and no PIN again, so the same key signs both; the pill is a plain script in bunker.html, so it works whatever version of the bunker's modules a browser has cached; vault history and pending orders are kept per network; the choice is remembered, and a link with `?net=devnet` (or `?net=mainnet`) picks it too. On devnet the Vault works with test SOL. The official relayer serves both networks at relay.brainblox.world (`/devnet`, `/mainnet`). Swaps run through Jupiter and only exist on mainnet, so on Devnet the Swap and Assistant tabs say so. On mainnet it can be looked at but not used until the program is on mainnet: every action locked, address and QR code blurred, See an open vault shows the other screen. The Vault button opens your open relay vault ([anontzi/brainblox-openrelay](https://github.com/anontzi/brainblox-openrelay)): one vault per ML-DSA-44 key, the same key and PIN as the game. It shows the vault address with a QR code and how much to send (at least 0.069 SOL, about 0.053 of it the rent deposit, given back on close); once the address holds the rent, Activate my vault locks your public key into it (the official relayer at relay.brainblox.world pays the fee). An open vault shows what it can send, the rent deposit and the next order number. Send SOL and Close vault are signed offline with your PIN, then posted online to the open relay yard on Edgenet with your own key, where anyone can execute them; if nobody does within 120 seconds, the official relayer does. A new order waits for any order of yours still in the yard, since a vault runs its orders in order. Not audited: one order takes at most 1 SOL. The SDK is copied from that repo into `vendor/openrelay.js` by `node tools/sync-openrelay.mjs`.

USDC and swaps (`vault.js`, for the mainnet program's version 3 orders): the Vault shows SOL, USDC and $BBLX and gives one deposit address for all three. Send offers SOL or USDC (USDC checks online whether the address has a USDC account, then signs offline). Swap prices the order with Jupiter's Router (`api.jup.ag/swap/v2/build`, the vault as taker; dynamic slippage from Jupiter, kept between 0.3% and 3%), then signs it offline: SOL ⇄ USDC into the vault, or SOL or USDC to any token at an address, with the minimum received signed into the order and 10 minutes to run. Fees: 0.001 SOL plus 0.1% of what leaves the vault (in USDC when it is USDC; USDC → SOL pays 0.1% of the minimum SOL), plus about 0.002 SOL when the destination needs a new token account. One order takes at most 1 SOL or 100 USDC. For testing, `localStorage['brainblox-vault-test']` (JSON) replaces fields of the network in use, for example a local validator with the devnet build.

Fees and the $BBLX burn (`vault.js`): on mainnet every order pays its executor 0.001 SOL plus 0.1% of what it sends and burns 69 $BBLX from the vault (version 2 orders); Brainblox takes nothing. After activating, the Vault asks for at least 690 $BBLX sent to the vault address (enough for 10 orders), warns when 3 orders or fewer are left, and holds Send under 69. A close burns 69 and returns the rest of the $BBLX; a vault holding more than 1 SOL closes in one go (send orders for the rest, then the close, signed with one PIN). Devnet stays as it was: the first program (`eyr2uY8w…`), version 1 orders, a 0.00001 SOL fee and no burn.

**Open relay page (`/openrelay`).** https://brainblox.world/openrelay lists the signed orders in the yard, biggest first, and anyone executes one with a Wallet Standard wallet (Phantom, Backpack) and earns its fee. It is copied from brainblox-openrelay by the same tool.

brainblox.world/app is installable (PWA) on Android, iOS and computers: `app.webmanifest` and a service worker scoped to /app (`app-sw.js`) keep every file of the app on the device, so after one visit online it opens with the internet off. The game's pages stay outside it, so the game itself has to be loaded while online. Online the app always loads the newest files. `node tools/build-app-sw.mjs` rebuilds both after any app file changes (it also writes `bunker-sw.js`, which removes the old Bunker's cache). On iPhone and iPad an installed app has its own storage, so restore your key there with your 24 words.

The Bunker used to be its own site at bunker.brainblox.world ([anontzi/brainblox-bunker](https://github.com/anontzi/brainblox-bunker)). That site now only moves a key the browser kept there to brainblox.world, then sends the user on: with no key there it goes straight to brainblox.world/bunker (which redirects to /app); with one, the user unlocks it with the PIN and one click moves it, still encrypted under the PIN, from that page to `bunker-move.html` on brainblox.world in the same browser (postMessage to the exact origin, never through a server). A key the browser already keeps for brainblox.world is never replaced; if it is a different one, the page shows this key's 24 words instead. Its old service worker removes itself. `node tools/build-bunker-app.mjs ../brainblox-bunker` builds that site.

The Assistant tab (`order-assistant.js`) is a chat for swap orders and questions. Q404 Spark (`spark.js`, `q404-spark.gguf`, 20 MB, 10M parameters, trained by us from scratch) reads free wording first and answers questions about Brainblox; it runs on the device with the internet off. Its order line is only used when the amount and both tokens are really in the message, and it goes through the same strict parser. Q404-0.1 is the backup for orders Spark does not read. Free wording like `turn half a sol into usdc` is read by Brainblox Q404-0.1 (`q404.js`, `q404.bin`, 3.8 MB), a model of our own that also knows when a message asks for help, the order, a reset or the token list, that runs on the device with the internet off; it is on Solana mainnet in 5,218 memo transactions ([`q404-txs.json`](q404-txs.json), [manifest](https://solscan.io/tx/5fhYw9P9RtoXuUikowMg3hkkqe9G8AkadSYB4UYLjoiJokJoxzBPhj4wkYAsrsa2it9ry7AKUKSpGbFbvbwJCYU2) signed with ML-DSA-44); it is also on [npm](https://www.npmjs.com/package/brainblox-q404) and [Hugging Face](https://huggingface.co/brainblox/q404); see [model/README.md](model/README.md) for how it was trained, its accuracy, and how to rebuild it from the chain. Typed commands work too. It runs in the page with no download and works offline. Type an order like `swap 0.2 SOL to USDC` or `swap 50 USDC to ETH on Base`, then the recipient and refund addresses; it asks for whatever is missing. Anything it does not understand gets a short answer with examples, and `help` lists every command (`swap`, `refund`, `recipient`, `amount`, `flip`, `show`, `clear`, `tokens`). It also keeps the internet rule: while you are online it will not build an order and asks you to turn the internet off; once the order is signed it asks you to turn it on to sync; once synced it asks you to turn it off again. It repeats that reminder until you do it, and says so when the connection changes. Once the order is complete, the chat offers "Open in Vault swap": the form opens with it filled in, you press Get the price, sign offline and post it. The Swap tab stays as the manual form. The order model only suggests: its reading goes through the same strict parser as a typed command.

Swaps run from your Vault. The Swap tab is the Vault's swap form: Jupiter prices the swap online, you sign it with the internet off, and the order goes to the open relay yard (see the Vault above).

1. Sign in with the same ML-DSA-44 key as the game. Open the **Swap** tab (or the Assistant, which opens it filled in).
2. Pick what to swap from (SOL or USDC in your vault) and to (SOL, USDC or any Solana token by its address), the amount, and where it goes: into your vault, or to an address. Press **Get the price**: Jupiter's price comes through the relayer, with the least you get written into the order.
3. Turn your internet off and sign with your PIN. The order says the least you get; if the price moves past it before an executor runs the order, it does not run and nothing leaves your vault.
4. Turn your internet on and post it to the yard. Anyone can execute it on the open relay page and earn the fee (0.001 SOL plus 0.1%); if nobody does within 120 seconds, our relayer does.

A link such as `/app#swap&from=sol&to=usdc&amount=0.2` opens the swap form filled in (`from` is `sol` or `usdc`, `to` is `sol`, `usdc` or `other` with `mint=`, plus `dest=` for an address); the game and the landing page use it. The Assistant works as before, but a swap it reads now opens that form instead of asking for a recipient and refund address; orders the Vault cannot do (another chain, a token it does not hold) get the reason.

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

The game itself is `play.html`; `index.html` is the landing page. Its models section has four tabs, Spark, Q404-0.1, Lite (SmolLM2-135M) and Core (Qwen3.5-0.8B). Each on-chain tab shows that model's piece count, size, field of blocks and transactions, from `txs-preview.json` and `txs-lite-preview.json` (the first 400 transactions of each list). The characters on the landing page come from `crew.png`, rendered from the game's own models in `chars.js` (walking frames plus a standing one); render it again if a character changes. Each landing section fits one screen from 1280×720 up; on shorter screens bands, titles and cards get tighter. One wheel gesture or key press moves exactly one section: the next move waits until the scroll has settled and the trackpad has been quiet for a moment, so trackpad momentum cannot skip a section. The "Watch the video" button at the top right of the hero plays `media/brainblox-trailer.mp4` (47 s, 720p, narrated; on phones the button sits next to "Run in this browser") with `media/brainblox-trailer.jpg` as its poster.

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
The Swap terminal (`bunker-ui.js`) opens your Vault's swap form on brainblox.world/app: SOL or USDC from your
vault to SOL, USDC or any Solana token, priced by Jupiter, signed offline with the player's ML-DSA-44 key and run
by an executor from the open relay yard (`vault.js`). When the order came from the Q404 chat, the form opens with it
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
Pink glitches (`monsters.js`) hop around near the player; they never hurt you. Up to 10 at once on a computer, 6 on a phone.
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
