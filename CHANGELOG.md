# Changelog

Every change to Brainblox, newest first. Each line links to the commit, so you can see the exact code.
Page: [brainblox.world/changelog](https://brainblox.world/changelog) · RSS feed: [brainblox.world/changelog.xml](https://brainblox.world/changelog.xml).
Game and site: [anontzi/brainblox](https://github.com/anontzi/brainblox).
Minecraft map and mod: [anontzi/brainblox-minecraft](https://github.com/anontzi/brainblox-minecraft).

## Billboards say when the vault is short (2 January 2027)
- Before you pick a banner, the rent screen says how much BBLX and SOL the vault has, how much it needs and how much to add, with the vault address, its QR code and a Check again button.
- A vault with at least 69 BBLX also gets a Swap SOL to BBLX button.

## A clock for the city (2 January 2027)
- Online City now shows the time in UTC and whether it is day or night: next to the gear on a computer, in the top right corner on a phone, where the open menu covers it.
- The changelog page and feed now also list the entries that have a title above their date.

## Coin buildings you can walk into (2 January 2027)
- Building names and coin signs now read from behind as well as from the front.
- A launched coin's building now has a room: a screen with the coin, a Buy desk, Add LP (coming soon) and a Pump.fun link.
- The Launchpad room has a My coins desk. Each of your coins has a button that takes you to its building.
- Pictures of some coins can be swapped for the plain block in the city and in the coin lists (`hidden-coins.js`).
- The character screen dims and blurs everything but the character you are on.

## Your own name, number keys for emotes, a smaller new-vault link (2 January 2027)
- The character screen now shows one big character doing its own trick, with the others standing at the sides. Swipe, use the arrows or tap one to switch.
- Type a name (3 to 16 characters) when you choose your character, and other players see it with your number. Leave it empty to use the character's name.
- Keys 1 to 4 send an emote and 5 copies the invite link, without pressing Esc first.
- The unlock screen now has a small "Start a new vault" link in place of the large "Create a new key" button.

## Online City: graphics that fit the computer (2 January 2027)
- Auto, the default: a computer starts in High and moves to Lite, without reloading, if the game stutters.
- A gear in the bottom right corner picks Auto, High or Lite. Phones start in Lite and have no gear.

## Updates reach players without clearing the browser (2 January 2027)
- Every game script now has an address that changes with its content (`node tools/stamp-versions.mjs`), so an old copy is not kept after an update.

## Choose screen: text you can read (2 January 2027)
- The lines above the characters are bigger, in the pixel font, each on its own solid plate, so the city behind never crosses them.

## Online City on phones: one header row that tidies itself (2 January 2027)
- The header button, emote bar, cards and vault safe sit in one row. A card with little room shows only its picture.
- The header hides again after five seconds without a touch on it; an opened card keeps it until closed.

## Online City on phones: a clean screen (2 January 2027)
- The header (cards, vault safe and emote bar) starts hidden. A small button in the top left corner shows it: tap it, or swipe it down, and up to hide. The emote bar now sits top left.
- The vault safe can be tapped on phones (it was under the touch layer).

## Online City on phones: three buttons, the rest one tap away (2 January 2027)
- Only Jump, Run and Shoot stay on screen. A handle above Jump shows the other buttons: tap it, or swipe it up, and down to put them away. Fly stays visible while you fly.

## Online City on phones: emote bar at the bottom (2 January 2027)
- The emote and Invite bar covered the view near the top. It now sits at the bottom, between the stick and the buttons, and above the touch layer so its buttons can be tapped.

## Online City chat: swaps run inside the chat (2 January 2027)
- A swap order in the chat used to give a link to another page. The Vault's swap card now opens in the chat itself, with the price, your approval and the result. The chat has square retro corners.

## Online City: retro pixel cards (2 January 2027)
- The cards at the top are square retro blocks with pixel pictures, on computers and phones, and the vault safe is drawn again.

## Online City: My Vault is a safe icon in the top right corner (2 January 2027)
- The My Vault button sat under the Mission card, so it could not be seen or clicked. It is now a safe icon in the top right corner, and the top row of cards makes room for it.

## Online City: players can meet on brainblox.world (2 January 2027)
- The site only serves files, so the game showed Offline and Invite did nothing. Players now connect to the relay on the vault relayer.
- Invite says so when the game is offline.

## Billboards: the upload box shows again in the game (2 January 2027)
- In the in-game window the upload box of wide billboards was hidden by a style rule, so there was nowhere to add a picture or a video.
- The box now says the best size for that board, how other sizes are cut, and the file limits. The review step shows the board's real shape.

## App: bigger choices on the first screen (2 January 2027)

- Game / DeFi Tools and Online City / Offline Game are now large cards with larger text and buttons.

## Front page: looser character movement (2 January 2027)

- Two characters on the front page no longer hold their arms straight: arms, elbows, legs and head now move in waves.

## Security page: more detail, full height (2 January 2027)

- Every tab has more points and three cards: how it works, what to watch, what you can do. The page now fills the screen.

## App: a new key, with confirmations (2 January 2027)

- The unlock screen offers "Create a new key", behind two warnings that the old vault will not open with it.
- A new key's 24 words are confirmed twice before the key is used.

## Perps: a loading screen for each chart (2 January 2027)

- Switching coin or range replaces the old chart at once with a retro loading animation. The order button stays off until the new market is read.

## X Layer card on the Vault screen (2 January 2027)

- The card reads your X Layer vault by itself and no longer says "Set up" while it is loading. If X Layer cannot be read, it says so.

## X Layer opens with your 24 words (2 January 2027)

- The X Layer vault made from your 24 words now opens together with the Solana one, without asking how to connect. An EVM wallet is still there as a choice.

## Two vaults, side by side (2 January 2027)

- Solana and X Layer are two cards of the same size. Everything under them belongs to the selected chain: actions, assets, activity and details.
- X Layer now has its own Activity and Details. Bridge is on both sides, and Deposit goes straight to the selected chain.

## X Layer: logos and the Create button (2 January 2027)

- USDC and OKB show their logos in pixel style. "Create vault" is a full button.

## X Layer: a relayer runs orders (2 January 2027)

- Orders can be posted to the yard: the relayer runs them and is paid from the vault in OKB. After creating the vault, all but 0.0001 OKB moves from the gas address into it.

## X Layer: how much OKB to send (2 January 2027)

- Creating the X Layer vault asks for 0.001 OKB on the gas address. Anything above it moves into the vault after creation.

## Retro logos everywhere (2 January 2027)

- Token and coin logos in the app (swap list, holdings, launches, billboards) and in the city are drawn in the same pixel style.

## Perps: coin logos (2 January 2027)

- SOL, ETH and BTC show their logos in pixel style (from cryptocurrency-icons, CC0). The three-step line at the top is gone.

## Security page: tabs (2 January 2027)

- Your key, Backup, Signing, Chat and Audit are tabs, each with its details and a character showing it.

## Perps: SOL, ETH and BTC with price charts (2 January 2027)

- Pick a market, see its chart (1D, 1W, 1M) and open a long or short paid in USDC. Open positions of all three markets are listed together.
- ETH and BTC are new in the SDK and have not been tried with real money yet.

## Vault setup: a character at work (2 January 2027)

- While a vault is built, a character holds the new key, stacks blocks and drops BBLX into a safe, following the steps.

## App: the city behind the first screens (2 January 2027)

- The app's first screens show the moving block city and the characters, as the game's menu does.

## App: the same two worlds as the game (2 January 2027)

- Game in the app now offers Online City and Offline Game + XP. The old NFT Hunt button opened the previous hunt world.

## Why 0.11 SOL, as a list (2 January 2027)

- The funding screen of a new vault shows where the 0.11 SOL goes: rent (returned on close), BBLX, SOL in the vault, fees.

## One top-up to start a vault (2 January 2027)

- The setup screens say the vault is self-custody and yours, and that the rent comes back when you close it.
- The game's own sign-in and the Bunker panels use the same block style as the other popups.
- A new vault asks for 0.11 SOL once. After building, the app moves 0.02 SOL into the vault, so it can be used right away; the rest at the setup address pays fees.

## Game modals: the city look, less small print (2 January 2027)

- The windows opened inside game buildings (and the tools shown in them) now match the city: white cards with navy block edges, a title bar in the building's colour, violet and yellow buttons. The app on its own is unchanged.
- Filler text is hidden inside the game. Warnings, fees and password rules stay.
- Every step of those popups was restyled, plus My Vault, Teach, the card hunt popups and phone layouts (full screen).
- The building window no longer runs past the top and bottom of the screen.

## Front page: open the app (2 January 2027)

- Front page: an "Open app" button in the top bar.
- The old Bunker page now points to the guide for moving money out of a version 1 vault with the terminal.

## Web vault: Vector approvals (2 January 2027)
- New vaults made in the browser approve orders through Blueshift's Vector (ML-DSA-44), as the terminal already does. Opening takes a few transactions instead of about 25.

## Swaps: one retry, then your choice of slippage (2 January 2027)
- A swap that fails because the price moved is tried once more at a new price with the same 1% limit. The new minimum can be at most 1% under the one first shown.
- If it still fails, the app offers 2% or 3%, and 5% at most. The new minimum is shown before anything is signed.

## Billboards: videotrons, rewards (2 Jan 2027)
- Billboards #1 to #5 are videotrons and the other 15 are banners. All take a picture, or a short MP4 for 0.1 SOL more.
- New prices: 100,000, 50,000 or 25,000 BBLX for an empty board, and 1.25x to take one over.
- Each empty board starts with its own card-style picture and price (`billboards/`), with more open ground in front so it can be seen.
- A video that does not match the shape of its board is cropped from the middle instead of stretched.
- A video plays only while its screen is near and in view.
- My Vault has a Rewards tab with the BBLX waiting from billboards and a Claim button.
- Fixed: a link to one billboard or to the rewards opened the vault page instead.

## Entrance videotron (2 Jan 2027)
- Billboard #1 is now a big screen in front of the start point, the first thing a player walks towards.
- A billboard can play a muted, looping video when its slot has one. The upload form and the server still take pictures only.

## Lower city around the coin towers (2 Jan 2027)
- The plain city buildings are now 4 to 12 blocks high (they were 9 to 28), so coin towers and billboards stand out.

## Billboard shapes (2 Jan 2027)
- The 20 billboards now come in three shapes: 12 wide (2:1), 4 square (1:1) and 4 tall (2:3). The upload form crops a banner to the shape of the chosen board.

## My Vault in the city (2 Jan 2027)

- New: Online City has a My Vault button in the top row: the vault's tokens with their logos (pump.fun or Solscan link) and its NFTs with their art (OpenSea link). Read only, not deployed yet; NFTs need the relayer's new `/nfts` route.

## Public preview build (1 Jan 2027)

- Fixed: on a phone the Enter button at a door could not be tapped, the look area was on top of it.
- The public preview shows no launched coin towers (launching is not live yet).
- Online City shows the on chain tx hash again: aim at the ground and the box names the byte, piece and transaction that tile stands for.

- `node tools/build-try.mjs OUT` builds the game alone (no tool pages) with DeFi tools marked "Coming soon", plus a static server with a limited `/live` relay. Published on the `try` branch; not hosted yet.
- Fixed a doubled "E ·" on the prompts inside tool rooms.

## Tools inside Online City (1 Jan 2027, local test)
- E at a billboard opens its rent or take-over form in the game, not a new tab.
- The big floating coin in the Token Shop is gone, and its liquidity desk now reads LP SOON.
- Players see each other: characters, name tags, four emotes (keys 5 to 8) and an invite link to the same room of up to 30. Nothing is stored; this local version connects players on one server only.
- Every building with a name can be walked into, anywhere along its front: the boards across the street, the downtown towers, the Cafe (Q404 chat), the Leaderboard and every coin tower (buy that coin from your vault).
- The world picker sits a little lower.
- Each building opens only its own tool, in a window inside the game, and every order goes through your v3 vault. The Jupiter wallet widget and the outside pool links are gone. Liquidity says coming soon.
- Picking a character opens a stage: it grows out of its card, spins and does its own trick. Drag to turn, tap to replay, Play to start. The wandering "click anywhere" hand is gone.
- The graphics switch (High / Lite / Classic) is hidden; it was easy to read as a choice of AI model.
- The NFT hunt is part of Online City: the world picker now has Online City and the offline game only.
- The menu and character screens move: a live block city behind them, and every character walks, waves or jumps.
- The tool rooms now open the latest app: vault, swap, perps, bridge, launch and billboard screens, with password or passkey login.
- The Launchpad building is open (it said SOON): walk in and use the launch terminal.
- `serve.mjs` serves the app files, so the terminals work in a local test.

## 1 January 2027

### Block City
- Online City: faster walking, running and flying; a low frame rate no longer slows movement down.
- Online City: walk into the tool buildings, each with its own room and terminal; the empty games sign is now the billboard desk; the map starts closed (M opens it).
- Glitches no longer walk up to you; walk up to them to hunt them.
- Online City: coins spread all over the city with a beacon on the newest; pick a place on the map and follow the line there; find places to fill in the map; missions that fit a city.
- Online City: block buildings, grass and dark roads like the tool streets; coin towers made of blocks; a clearer map that shows the real buildings.
- Online City: a city map (coins, billboards, tools) that starts open on a computer and enlarges with M; billboards now stand at least 80 blocks apart.
- Online City: day and night follow the UTC clock, with lit windows, street lamps and stars after dark.
- Online City is now city in every direction, with monsters for XP. Each launched token gets its tower where the AI's bytes used to be.
- The game menu and character screen use the landing page's look, with its block city behind them.
- Online City on the first screen: token towers on a wide grid across the map and 20 rentable billboards. The offline game keeps the DeFi tools city. Billboards screen in the app, hidden until the program is deployed.
- New: a token district (`token-towers.js`). Every coin launched from BloxVault gets a tower that changes shape as its market cap doubles and shows damage far under its peak, next to the Brainblox HQ for $BBLX. Not live yet.

### Home page
- The walkers on the home page, the roadmap and the loading screen are the new crew: Rizz, Sigma, Aura, Delulu and Nocap, drawn from the game's own models. Not live yet.
- Removed: the Lite and Core models from the home page and the roadmap. They stay in the docs and on GitHub. Not live yet.
- Updated: "What you can do" shows Block City, and the roadmap shows the v3 vault and Afterglow checkpoint mode as they are now. Not live yet.
- Updated: "Sign post-quantum" describes the signed manifest on mainnet, the Privacy Cash card is gone (privacy is listed as planned), and the card hunt card says it ended after 2 January. ROADMAP.md matches. Not live yet.
- New: Bean and Boba have their own anime looks, the home page shows all ten characters, and the README banner and link preview image use the new crew. Not live yet.
- New: a new narrated tour video ("Watch the video"): the model on mainnet, the crew, a Block City sneak peek, BloxVault v3, checkpoint mode and the Minecraft map. Not live yet.
- Updated: the banner, link preview and video cover carry a tagline for the whole project, and the two model cards under "Our brains" are taller, with what each model does. Not live yet.

## 31 December 2026

### App
- New crew: Rizz, Aura, Sigma, Delulu, Yapper, Glitch, Nocap and Mochi join, and Cat and Dog are now Bean and Boba. A saved choice from before moves to the new name. Not live yet.
- Camera: when the game starts it swings round to show your whole character for a moment (G plays it again).
- Block City (token buildings clustered in the middle, tools spread far apart along streets built up on both sides at the north and west edges, with animated signs: chasing bulbs, running text, raised block letters, banners and arches over the street that are open ad slots): a shop street (Launchpad, Token Shop, Swap, Bridge, Perps, Vault, AI and an NFT Card Hunt building), towers, roads and trees north of the world, more glitches, buildings you can walk into (Swap and Add LP for $BBLX in the Token Shop and $BBLX Tower, and a DeFi Tools building that lists every tool, with unbuilt ones marked coming soon), warmer sky and rounder blocks in the V2 look. Not live yet.
- Changed: the Solana / EVM button at the top is gone. The Vault page shows both vaults as two cards, Solana (required) and X Layer (optional), and Deposit asks which one. The Online / Offline label is gone too.
- Changed: the app asks a relayer of its own, at vault-relay.brainblox.world, for the v3 vault (it goes live with this release).
- Changed: the pill-shaped buttons and labels in the app now have square corners.
- Tested on mainnet from the terminal: a perps long paid with USDC from an X Layer vault, on mainnet (31 December 2026), run from the terminal: 15 USDC [left the Solana vault](https://solscan.io/tx/57dbRJkFwMo36KnDWdPjwX4h3N1risK4cECPH915YyeT2yTTrYGHcrszkDuybrsV6DZt75xPrKfsEp3CbSax8uBK), [arrived on X Layer](https://www.oklink.com/xlayer/tx/0xb7e2d978973c035901631dc2ae7640301b66ab72eb4911d296122217e530945f), was [bridged back](https://www.oklink.com/xlayer/tx/0x62e8cf84fc772f336e0db1130d715abced62d492446cb12f80e504a227b90b99) and [arrived on Solana](https://solscan.io/tx/5YoCMf1DZek4MJStDsFLfTqNAw3jrgUXpn7WDfT7TcprqmFNKdgkkk9ccRBz9fx66UEEjkxUERWyJtYaUKTP8fgV) as 14.839449. The vault then [asked to open](https://solscan.io/tx/19ykecr94hDRazCevBX3qF9YLUgLyB7J5goPVyKNmeP339j3RLVrjUaMuiJ8PArvmc25mJqiad8bhUoVFi1JTCS) a $12 long on $10.50, Jupiter [filled it](https://solscan.io/tx/3KufK1BSvNNXSnFva9UnxynQWkgeys2nNfXQkiWnevqW37QUMWSFVVMVRp8WgCV7qd79hd5VrgYtH8UwjaFNdges), the vault [asked to close](https://solscan.io/tx/23ccXaogveKdfYPa2cf2b4jvWL3CCPRrSGgEAFU1rTGkTuas3RJ3DQ7fKJHXNB6WbCisP1JrwwULwXo9ip2xpfA1) and Jupiter [closed it](https://solscan.io/tx/5E6HXir5KtiuqTcZvnNxLDDTGQDq6P9uZcmNWR5QDCCQvpbmAUFCY4pkxtVG4sDjCeXmMHGCiLkYoYHYmjEqdueK).
- New: Perps. Long or short SOL on Jupiter Perps from your Solana vault, 1.5x to 5x, at least 10 USDC. You can also pay with USDC from your X Layer vault: it is bridged first, then you confirm the order. Jupiter's keeper fills or refuses each request. You can lose what you put in. Not audited. On mainnet from the terminal: a long [opened](https://solscan.io/tx/5AthJoBZ2YapzYLPu35WSaNb2Swcc4XM6Kr7KHUv4kyxHp2kUuEM4HAWwN9Duo4FhmBUqXaGuSo6kRV159PaCbHK) and [closed](https://solscan.io/tx/2xAsTQQaUk8u24ZdjCMz8nj9Lsy1h1CJxQTMSSHppcZtYBjdHgzRpAXauR8r5Evh5wZRt47z9byvAg7p3g8ouJ7f).
- Changed: on a computer, Perps shows your position on the left and the order form on the right.
- New: screens for a vault on X Layer (connect an EVM wallet, receive, send) and a USDC bridge between it and your Solana vault. The X Layer contracts are deployed ([factory](https://www.oklink.com/xlayer/address/0x9aCE96C187bE1d4146fEd83047168b57339dd0ba)), not audited. The screens were tested on local chains; the USDC bridge has run both ways on mainnet from the terminal ([Solana to X Layer](https://www.oklink.com/xlayer/tx/0xfa1cfed922f6e6cbbb06860851a149164c55bca312992f36857f6f48aeee9fba), [X Layer to Solana](https://solscan.io/tx/5Ei7bLDBVSw3btqXSVqGEwjxRJ2wtobGTh8PE19KcBB8vLRfDkqphg1KYhkdPxWucnk5fgUBMhEmF4VCCdY7yMAo)).
- New: for each order, choose **Run it myself** or **Post to the yard**, an open relay where anyone can run it.
- Changed: on a computer every page uses the full width, and Swap shows your activity beside the swap box.
- Changed: the Vault is now version 3 ([bloxvault-gate](https://github.com/anontzi/bloxvault-gate)). You send SOL once to a setup address and the app builds your vault. Not audited, and the programs can still be upgraded by their deployer, so keep only small amounts.
- Changed: Send, Swap and Close are confirmed with your PIN while online. Sending works for SOL and any token, and a swap result stays in your vault.
- Changed: old version 1 vaults are no longer shown in the app. [Move funds out with the terminal](https://docs.brainblox.world/openrelay/exit).
- Changed: EVM opens only after you have a Solana vault, and is coming soon.
- New: the Bunker page is now [brainblox.world/app](https://brainblox.world/app): a Game or DeFi Tools first screen, a sidebar on computers, a bottom menu on phones, and an installable app that opens offline. `/bunker` redirects there.
- Changed: Swap is one card with a token picker (search by symbol or paste an address) instead of step by step.
- Changed: the vault screen shows the balance, round Deposit, Send and Swap buttons and a token list.
- New: Bridge, Perps and LP are in the menu, marked coming soon.
- New: tokens show their own logos, also for tokens you paste (Jupiter, then DexScreener).
- New: a Q404 Spark chat button where a swap is priced, signed and sent inside the conversation.
- Changed: the top button picks Solana or EVM. EVM is marked not live yet.

||||||| 2f88140

## City preview at /try (1 Jan 2027)

- Aim at the ground in Online City to see which on chain transaction holds that tile's byte.

- https://brainblox.world/try is a preview of the new game: Online City (single player for now) and Offline Game + XP. DeFi tools show "Coming soon". It shares login with the main site and leaves the card hunt untouched.

## 1 January 2027

### Site
- The $BBLX section is back on the front page: live buyback and burn numbers, the contract address and the pump.fun link.
- Changed: new front page at [brainblox.world](https://brainblox.world/): a 3D scroll tour of the model, the crew and the vault. The game, Card Hunt and the other pages are unchanged

## 31 December 2026

### Q404 Spark
- New: Spark is on Solana mainnet (28,928 pieces, [manifest](https://solscan.io/tx/4DBidzepqGgMdAo9KCSnyTz3a32T6oXzKRNikyQCPNecj9nG1n4iwQm83QaqkjH6y9MHF522hJUjj4gS8JQ6Jfoq)). Blocks in the game and on the home page link to their transactions.

## 30 December 2026

### Card hunt
- Changed: on a phone the hunt is only the hunt, the offline game is only XP, and Q404 Spark (chat and Teach) is on the AI Spark page. Computers keep everything.
- Fixed: a dropped connection during a hunt says "Connection lost. Trying again…" instead of "not open yet".
- Fixed: on a phone, the offline loading screen no longer tells you to chat and swap inside the game; it points to AI Spark in the menu.
- Fixed: card pictures in My NFT box and on the letter cards now load from the hunt server.
- Fixed: the key list no longer covers My NFT box.
- Changed: the cards sit side by side in one row at the top, on computers and phones.
- Fixed: on phones the claim button can be tapped; the look-around area covered it.
- Changed: every panel, the map too, starts closed each time the game loads.
- Fixed: "Tap anywhere to play" is no longer cut off on short screens.
- Fixed: the Card Hunt start screen now names the right model: the world is Q404-0.1 on Solana mainnet, the chat is Q404 Spark.
- Changed: "click anywhere to play" shows only after you pick a character.
- Fixed: the game could still open the old "Pick the AI" screen from a cached file. The game now loads fresh copies and sets up Q404 Spark only.
- The NFT card hunt is open on brainblox.world: 20 graded cards, until 2 January 2027, 13:26 UTC.

### Bounty
- "Close vault" now takes the vault's TAO or ANT too: the order names the token, the program burns the smallest unit and sends the rest to the destination. Before, a close moved only SOL and the token would have stayed in the vault for good. Orders that move a token are sent with your own wallet; the relayer carries SOL orders only.
- A second card for a TAO bounty vault ([`3YeJhEvd…DTD`](https://explorer.solana.com/address/3YeJhEvdknfY1fhVaQNQTAjmvs94EfvPGDmgxsT5ZDTD)). It is open: its wallet key is on the page, like the 10 SOL bounty's, and "Try it" starts on "Close vault".
- The bounty cards show the tokens each vault holds, read from the chain.
- The top of the page shows the ANT and TAO in the bounty vaults next to the SOL.
- On desktop the header is hidden while the bounty cards are on screen.

### Roadmap
- BloxVault v3 is on the roadmap: perps on Percolator and private deposits and withdrawals first, then LP farming, lending, swaps, USDC and more. v2 is final and stays as it is.
- Roadmap: BloxVault v2 moved from In progress to Live, with its bounty open.
- Roadmap page: the vaults have their own page under Live, the card hunt comes first under In progress, and its drawing no longer says "signed offline".
- The card hunt is described with the letter rules, 1.5M $BBLX to play, and as coming soon.

### Menu
- Changed: the first menu (NFT Card Hunt, Offline Game + XP) now shows on computers too, also in the terminal version. Phones add AI Spark.
- Fixed: the chat panel fits the screen and is no longer covered by the controls box and the map.
- Changed: the NFT Card Hunt choice says what its server does.

### Card hunt
- Changed: the X letters appear one by one at random times, none in the first 12 hours of a 3 day hunt.
- Changed: letters you picked up are kept until the hunt ends.
- Added: a Cloudflare human check before letters show, asked again every 10 minutes (when the hunt server turns it on).

### Phones
- Fixed: the tasks card can be folded on phones. The repair card moved to the top so it no longer hides the CHAT and SHOOT buttons.
- Fixed: buttons shrink on short screens, and the open byte card stays small enough to leave them reachable.
- Fixed: hints say "Tap FIX" or "Tap REPAIR" on phones instead of keyboard keys.
- Card Hunt: players see each other's characters. Needs the hunt server.
- Phones open on a menu: Card Hunt ("Coming soon" until a hunt server answers), Play, and AI, which opens the swap assistant on its own page. Desktop is unchanged.
- Every card, the map included, starts closed on a phone. The repair card sits beside the mission card.
- The start screen, the model picker and My NFT box fit a phone held sideways. The Bunker has a Menu button back to the game on phones.

### Game
- Changed: the game in the browser and the one-command terminal version (play.sh) now set up Q404 Spark, our own model. The world is built from its bytes and Spark answers the chat.
- Changed: Core (Qwen3.5-0.8B) and Lite (SmolLM2-135M) run from the terminal with play-llm.sh; the command is shown with each model on the home page.

### Assistant
- New: Q404 Spark, our own chat model trained from scratch (20 MB), runs inside the Bunker's Assistant with the internet off. It answers questions about Brainblox and reads swap orders; Q404-0.1 stays as the backup.

## 29 December 2026

### Q404
- New: a first version of Q404 Chat in [`model/chat`](model/chat/README.md), a 2.3 MB chat model for questions about Brainblox and the card hunt, trained from scratch. It answered 30 of 34 unseen questions right. Not in the game yet.

### Card hunt
- New: the start screen lets you pick "Play offline" or "Card hunt (needs internet)". The hunt is not open yet.
- Collect the letters B R A I N B L O X of one card to win it. There are no hints, and you cannot search while flying.
- You start by pasting a Solana wallet address that holds $BBLX. No wallet connect. One card per wallet.
- Card hunt: at most 3 cards per wallet in 24 hours, and you need enough $BBLX to play.
- Roadmap: the card hunt is described with the letter rules, 1.5M $BBLX to play, and as coming soon.
- README: the mainnet Vault is listed as live.
- "My NFT box" (I) shows which letters you have for each card and which are missing, in a window that scrolls.
- On-screen panels now start folded, except the map. A choice you already made is kept.

## 28 December 2026

### Model picker
- Fixed: on a phone, the "Pick the AI to rebuild" card had picked up `position:fixed` from the shared `.box` class, so it could not scroll past Lite to reach Core.

### Start screen
- Fixed: the default character looked already picked, but "click anywhere to play" did nothing until you tapped that same character again. Now it works on the very first click.

### Bounty
- The roadmap (ROADMAP.md and roadmap.html) now says that BloxVault v2 is live on mainnet and final, that its rules are modelled in Lean (8 theorems, 70 tests) and that the 10 SOL bounty is open. The "Good to know" note on the bounty page now says the upgrade authority is revoked, in the present tense.
- A yellow "Bounty" button in the header of the home, roadmap, changelog, leaderboard and bounty pages (and in the menu on the home page) links to the bounty page.
- The 10 SOL bounty is open on mainnet. The vault is [`481vf6LC…UQ7y3C`](https://solscan.io/account/481vf6LCjy6oDCijytGQ38pqGxH6wAWxkVtLAxUQ7y3C) on the Brainblox v2 program [`B1CSGUVF…JJVK`](https://solscan.io/account/B1CSGUVFDyKT6guzH5MbcDFk8bVv2PLmW8dHxtsxJJVK). The vault's wallet key is published on the page; only an order that also carries the ML-DSA-44 signature can move the SOL. The program's upgrade authority is revoked, so nobody can change it.
- "Try to break it" now opens on the bounty vault. The practice vault stays, but it holds only its rent now (its 1 SOL was withdrawn with a valid signed order, as a test of the real path).

### Swap
- The old swap through NEAR Intents 1Click is gone from the game, the bunker, the landing page and the roadmap. Swaps now come from your Vault and are priced by Jupiter.
- The game's Swap terminal and the Q404 chat open the Vault swap form with the order filled in (`/bunker#swap&from=sol&to=usdc&amount=0.2`). The Outbox terminal became a Rewards terminal.
- The Assistant reads SOL or USDC to SOL, USDC or any Solana token, asks for no recipient or refund address, and says why when an order cannot be done (another chain, a token the Vault does not hold).
- The /bunker Swap tab is the Vault swap form. On devnet it says swaps run on mainnet only.
- Fixed: opening the swap form from a link could land on the Vault home when the online check refreshed at the same time.

### Bounty page
- New page `/bounty`: a hero, then the official bounty card with an animated panel, then How it works, the rules and a developers section. "Make your own bounty" is shown as coming soon.
- **Try it** opens a three-step popup: connect a wallet that holds the vault's public owner key, build the order (second signature from a new ML-DSA-44 key or an old one you paste), then send it through the open relayer or from your own wallet. There is no simulate step.
- The bounty card shows "Open now", the vault link and the vault's live balance as soon as the vault address is set in the page config; before that it says "Opens soon".
- If the open relayer cannot be reached, the page reads the chain from the public RPC instead.
- The page escapes wallet names and icons and only builds explorer links from base58 addresses.
- Phone header no longer runs past the screen edge on narrow phones.
- On a computer, one scroll step takes the hero to the bounty section and holds there for a moment; the sections below arrive one by one as they come into view. Phones and reduced-motion settings scroll normally.
- The order's default amount is 10 SOL.
- The bounty card and the Try it buttons no longer wait for the relayer to answer: the page is usable at once, and the relayer's address is read in the background.
- In the "Try it" steps nothing is pre-selected any more: you choose the second key (new or imported) and who sends the order (relayer or your own wallet) yourself. Choosing "Make a new key" now shows the 24 words straight away, and Send asks you to choose first if you have not.
- Paying the relayer needs nothing to connect or paste: the relayer keeps your signed order and shows an exact amount (0.0001 SOL plus a few lamports that are only yours). Send exactly that from any wallet and the relayer sees it arrive and sends the order by itself; the result shows when it lands. Send it within 20 minutes.
- A refused order shows a note under its transaction link: it is a failed transaction that is on chain, and Solscan hides failed transactions in an address list until "Hide Failed" is switched off.
- The page has a practice vault for trying the flow without the bounty: a vault with 1 SOL that exists only to test the UI. "Try it" opens on it while the bounty is not open; its owner wallet key is public like the bounty's, and the ML-DSA key stays with us.
- `tools/build-bounty.mjs` builds `bounty.js` from `tools/bounty-app.mjs`.

## 27 December 2026

### Safety fixes
- Open relay page: the live page ignores `?program=`, `?rpc=` and `?yard=` in its address, so a shared link can no longer point the Execute button at another program. They still work on localhost for testing.
- Vault: when the destination has no token account yet, the fee now adds that account's real rent at today's rate (about 0.00075 SOL for USDC) instead of a fixed 0.00204 SOL; the old number is kept only as a fallback.

### Roadmap
- Added BloxVault v2 (two signatures per order, with a public bounty before it opens to users) under In progress, and private vault deposits and withdrawals, still being explored, under Planned. Add LP from the chat now says it needs a newer version of the vault, because today's program can no longer be changed.
- Added Card hunt under In progress: a limited event with real graded cards, held as NFTs on Solana, hidden in the game. Not built yet.
- On a computer the title now sits right under the header and the cards end inside the first screen.
- Core on Solana devnet moved from In progress to Live: the home page shows all 380,370 pieces verified on chain. The landing text no longer says it is going up.
- Private deposits and withdrawals with Privacy Cash moved from Planned to In progress: design and a first module with tests on a mock pool are done. BloxVault v2 card: USDC and swaps come after the bounty; Helius (Rings) is still being explored.
- Added Other chains under Planned: coins from other chains come in and go out through swaps, and moving things on other chains with orders signed on Solana is still being researched. Orders are still checked on Solana with your ML-DSA-44 key; anything held on another chain also depends on the link between the chains.

### $BBLX numbers on the landing
- "Total burned" is now "Burned by Brainblox": only what the team wallet burned (its buybacks and the tokens it held) and the 69 $BBLX every BloxVault order burns, shown apart under the number. It used to count 1 billion minus the supply, so burns by anyone else showed as ours. The "Supply now" card is gone.
- Total bought back and Spent on buybacks show again: the page read every transaction itself and stopped at the RPC's rate limit. Our relayer now counts every 5 minutes, reading only new transactions, and the page asks it once (`relay.brainblox.world/mainnet/stats`).

### Vault swap
- Vault swap from USDC to another token: when Jupiter has no route that fits one order (USDC to $BBLX, which trades only against SOL), the bunker now says "Jupiter has no route from USDC to $BBLX. Swap USDC → SOL first, then SOL → $BBLX." instead of "No routes found". Found in a mainnet test run by our own relayer: send SOL, swap into the vault, send USDC, swap USDC to JUP, swap SOL to $BBLX and a close all ran.

### Vault v1 is final
- The mainnet vault program `3Uf6QVa2…` can no longer be upgraded: its upgrade authority was revoked ([transaction](https://solscan.io/tx/5KesMnJJwJv5CbUb6wSENCy1ZKR4gCn3E9Qc5Z4trvU7qGyTJ65qtqCuFRkkXU9pe8CV4VoqPPnaM18dSRd4af6u)). Nobody, the team included, can change it. Before that it ran four Jupiter swaps and a close on mainnet through a relayer run on its own machine. New features will ship as new programs, and vaults on v1 keep running.

## 26 December 2026

### Open relay vault in the bunker
- Landing hero: BloxVault sits next to the game. The badge reads "New: BloxVault on mainnet", the intro says the same key opens your self-custody vault, a slim BloxVault card under the play command opens the vault (post-quantum self-custody), and the block world shows a vault swap card (SOL to USDC, signed offline with ML-DSA-44, run by the open relay) that opens the BloxVault program on Solana Explorer. The hero starts right under the header and fits in one screen on a laptop; the tag row shows on phones only.
- Header on every page: a Docs icon (docs.brainblox.world) in place of the pump.fun icon; $BBLX has its own section on the landing.
- Open relay page: Backpack and Jupiter Wallet connect (Backpack registers twice and the page kept the entry without v1). Which wallets work, and the relayer guide, sit in a box right under the wallet buttons.
- Open relay page: Backpack (signs v1) connects right away; Phantom and MetaMask show greyed out as "can't sign v1 yet".
- Open relay page: the wallet note links to Run your own relayer, for anyone who wants to execute orders and earn.
- Open relay page: the wallet note is honest now: Phantom and MetaMask do not sign v1 transactions yet, so orders run through our relayer after 120 seconds.
- Sign-in: the Claim test SOL button and the gas line are gone. Edgenet gas is claimed by itself whenever something needs it (XP sync, Teach Q404, the rewards wallet, yard posts).
- Mainnet first everywhere: the landing header has a Yard menu in place of Leaderboard (the open relay yard and the leaderboard), the yard opens on Mainnet with its tab first, and the bunker starts on Mainnet again for everyone who had picked Devnet while the mainnet Vault was coming soon. The footer on every page now reads "Live on Solana mainnet. Devnet and Edgenet are for testing and can be reset." Devnet stays one click away for trying things with test SOL.
- Posting a vault order to the yard tries again by itself when Edgenet or its faucet is busy, and if it still fails it says so plainly: the order stays signed, press Post to the yard again in a moment.
- The bunker app picks up updates right away: online, it checks every file with the server instead of the browser's own copy, so a fix is never stuck behind an old file. Offline it opens from the stored copy as before; your key and PIN are untouched.
- Bunker swap and the $BBLX numbers on the landing read mainnet through our relayer: the public mainnet RPC answers browsers with "Access forbidden", so Get the price failed. Jupiter quotes go through the relayer too.
- The mainnet Vault is open, on BloxVault [`3Uf6QVa2…`](https://solscan.io/account/3Uf6QVa2hbpDzVLyTTcvVvw7HiXgga1PGhz1owVCa743) (a verified build): on brainblox.world/bunker (Network: Mainnet) you make your BloxVault, fill it with SOL and $BBLX, send SOL or USDC, swap through Jupiter and close, every order signed offline with your PIN and posted to the open relay yard. A narrated guide video and a step-by-step guide with every fee and the rent deposit are on [docs.brainblox.world](https://docs.brainblox.world/bunker/vault). Tested on mainnet through the Edgenet yard: a send, a swap to USDC, a swap to $BBLX and a close that sent everything back. Not audited: one order moves at most 1 SOL or 100 USDC.
- Landing: "69 burned per vault order" is now Live. Roadmap: BloxVault on mainnet moved to Live; next is the Vault in the game.
- Swaps from the vault now run for any token: to a token the vault never held (Jupiter wants the buyer's own account for it, now made empty first by whoever runs the order) and through Pump's PumpSwap and bonding curve (their per-buyer volume account, also made first). Tested on mainnet by simulation: SOL to $BBLX through PumpSwap and SOL to RAY through Raydium. The open relay page also loads swaps with up to 64 MiB of accounts, which Jupiter's routes need.
- Vault swaps and USDC (for the mainnet program's version 3): the Vault shows SOL, USDC and $BBLX, with one deposit address for all three (your wallet puts tokens in the vault's own token accounts by itself; sending to the token account address made some wallets fail). Send now offers SOL or USDC. Swap asks Jupiter for a price, with a dynamic slippage of at most 3%, then you sign offline with your PIN: SOL ⇄ USDC into your vault, or SOL or USDC to any token at an address. The order holds the least you get and expires in 10 minutes; if the price moves past it, nothing leaves your vault. Fees go to the executor (0.001 SOL plus 0.1%, in USDC when USDC leaves the vault) and every order burns 69 $BBLX. One order swaps at most 1 SOL or 100 USDC. A close sends your USDC back too. Tested end to end in a browser against a local validator.
- Mainnet Vault, ready for the program: every order pays its executor 0.001 SOL plus 0.1% of what it sends and burns 69 $BBLX from the vault. After activating you get your vault's $BBLX address and send at least 690 $BBLX (enough for 10 orders); the Vault warns when 3 orders or fewer are left and holds Send under 69. A close burns 69 and returns the rest of your $BBLX with the SOL.
- Closing a vault that holds more than 1 SOL works in one go: the bunker signs send orders for the rest, then the close, with one PIN, and posts them to the yard to run in order.
- Devnet is unchanged: the same program, a 0.00001 SOL fee and no burn.

### Landing
- New $BBLX section above Start playing: total burned, total bought back, SOL and USDC spent on buybacks and the supply now, read live from Solana mainnet in your browser (`bblx-stats.js`), each linking to Solscan; what $BBLX is for, marked Live, Coming or Planned; and the contract address with a pump.fun link.

### Leaderboard
- The leaderboard no longer has a rewards wallet column: it shows players, XP and their last sync only.

### Open relay vault in the bunker
- Network menu fix: it opens in every browser (a plain script in the page, so a cached older bunker script cannot break it), and switching Mainnet/Devnet happens in place, with no reload and no PIN again. Vault history and pending orders are kept per network.
- The bunker's offline copy no longer shows the previous version once after an update: online it always loads the newest files and stores them, offline it opens the stored copy.
- One home for every key: the Network pill next to the Vault (Mainnet by default) switches the Vault between Solana mainnet and devnet on the same page, so the same key signs both; `?net=devnet` links pick devnet. On devnet the Vault works with test SOL (deposit, send out, close); on mainnet it stays look-around only until the program is there. Swaps stay real and on mainnet, and on Devnet the Swap and Assistant tabs say so. The Vault reaches the official relayer at relay.brainblox.world/devnet or /mainnet. Tested on devnet: an order from brainblox.world/bunker posted to the yard.
- brainblox.world/bunker installs like an app and opens with the internet off (a service worker scoped to /bunker; the game's pages stay outside it). bunker.brainblox.world now only moves a key the browser kept there to brainblox.world, in one click with the PIN, then sends the user on; with no key there it goes straight to brainblox.world/bunker. A key the browser already keeps for brainblox.world is never replaced. Tested in a browser: no key, moving a key, the same key, a different key, an old installed app.
- Coming soon on the public site: the Vault can be looked at but not used while our team tests it. Every action is locked, the vault address and QR code are blurred, and See an open vault shows what an open vault looks like. Team testers turn it on in their browser.
- Vault button next to Online/Offline on /bunker and in the bunker app: your open relay vault on Solana devnet, one per ML-DSA-44 key, the same key and PIN as the game. It shows the vault address with a QR code and how much to send (at least 0.069 SOL, about 0.053 of it the rent deposit, given back on close), and Activate my vault once the address holds the rent; the official relayer at relay.brainblox.world pays the fee. An open vault shows what it can send, the rent deposit, the next order number and the orders sent from this device.
- Send SOL and Close vault: signed offline with your PIN (the order expires in one hour, nobody can change its address, amount or fee), then posted online to the open relay yard on Edgenet with your own key, where anyone can execute it; if nobody does within 120 seconds, the official relayer does. The vault shows orders still waiting in the yard, and a new order takes the number after them. Not audited: one order takes at most 1 SOL. Tested on devnet: a new vault made and activated, yard orders executed by the relayer after 120 seconds.
- The open relay page is online at brainblox.world/openrelay: anyone executes the yard's signed orders with a Wallet Standard wallet and earns their fee. `tools/sync-openrelay.mjs` copies it and the SDK (`vendor/openrelay.js`) from brainblox-openrelay.
- The bunker now opens on the Vault (or on a swap order still in progress). On phones the tabs are one dropdown in the header where the Vault button is, showing the current tab, and the header stays on one line.
- Roadmap: the BloxVault program is live on mainnet; next the mainnet Vault with a guide, then a Vault terminal in the game.

### Game
- The sign-in screen now tells you to use the same 24 words everywhere. The browser and the terminal version (play.sh) keep separate storage, so each one starts with no key, and making a new key there makes a new player. In the terminal version it says "Already played in the browser?"; in the browser it says "Played before on another device or in the terminal version?". Both point to I have 24 words, so you keep the same key, XP and rewards.

### Changelog
- The changelog page now shows every Brainblox repo: the game and site, the open relay program and SDK (brainblox-openrelay), Lean checks (brainblox-lean), Minecraft and the docs (brainblox-docs), each tagged with its repo. Filters at the top: All (the default), Game and site, Contract and SDK, Tools and Docs; only the one you click is on. On phones they are one dropdown in the row with RSS feed and On GitHub, which lists the other filters. The RSS feed has the same lines.

### Roadmap
- In progress now opens with the open relay app, then the CHECK terminal, then Core on devnet and the Minecraft map.
- Brainblox Q404-0.2 moved from In progress to Planned: it is trained on the examples sent with Teach Q404, once enough are in.
- Open relay program and SDK are now listed as live on devnet, for developers (program, SDK, relayer and the yard on Edgenet). The app (the open relay page online, the bunker page and the game) and mainnet stay in progress.
- Roadmap updated: offline Lean checks (brainblox-lean) are live. In progress: the Brainblox program with the open relay (vault program, SDK, relayer, yard and open relay page done and tested on devnet; next the UI in the bunker page and in-game, then mainnet) and the CHECK terminal in the game. Add LP from the chat is planned. The separate devnet vault and open relay items became the one Brainblox program. Full docs: [docs.brainblox.world](https://docs.brainblox.world).

## 25 December 2026

### Rewards wallet open, snapshots running
- Rewards wallet binding is open: in the bunker (the Rewards wallet tab on /bunker and bunker.brainblox.world, and the button in the game's Outbox) paste the Solana address that holds your $BBLX and bind it to your ML-DSA key with one memo on Edgenet, no wallet connection. The leaderboard shows the wallet column. ([1874672](https://github.com/anontzi/brainblox/commit/1874672))
- Rewards snapshots run by themselves: a GitHub Actions workflow runs every hour and takes each 4-hour slot's snapshot of the $BBLX held by every bound wallet at an hour and minute drawn at random (`node rewards.mjs snapshot --once`), then commits `rewards/snapshots.jsonl` for anyone to check. Payouts start after the final rules are announced on X and the pool is filled. Running the workflow by hand takes the current slot's snapshot right away ([ee94391](https://github.com/anontzi/brainblox/commit/ee94391)). Fix: `rewards/` was ignored by git, so the first snapshot was taken but not saved; snapshots are now committed. ([1874672](https://github.com/anontzi/brainblox/commit/1874672))
- Rewards are now rounded down to whole lamports instead of to 9 decimals, so the rewards of a fill can never add up to more than the pool (before, they could go over by less than one lamport per player). Found while writing the Lean proof in brainblox-lean. ([81d7fee](https://github.com/anontzi/brainblox/commit/81d7fee))
- The board archive workflow ran for the first time and keeps every memo in `archive/board.jsonl`; both workflows now use the current checkout and setup-node actions. ([1874672](https://github.com/anontzi/brainblox/commit/1874672))

### New home page and roadmap
- Home page, rebuilt: the hero asks "What if every block had a brain cell?", then a section on playing with the internet off (no AI server, no account, signing offline, no trackers), then all three models in one place: pick Q404 (Solana mainnet), Lite or Core (Edgenet, and devnet for Core) and the land beside it shows that model's real transactions, each block one click from the explorer. Each model gets its own land: Q404 with the bunker, Lite with a river and a bridge the crew crosses, Core with hills and towers. How it works, What you can do, Talk to swap and Teach Q404 are new bento layouts, with the crew busy in the empty corners. ([30b862e](https://github.com/anontzi/brainblox/commit/30b862e))
- Roadmap page, rebuilt: Live, In progress and Planned are tabs next to the title, and only the picked one shows. Every item explains what it is, how it works and where to find it. On laptops and desktops each part fills one screen and slides sideways with the arrows, the wheel or the trackpad; on phones it scrolls down as before. A crew member does something that fits each part. The bunker app moved from In progress to Live. ([30b862e](https://github.com/anontzi/brainblox/commit/30b862e))
- No more small handwritten labels above the section titles on the home and roadmap pages. ([30b862e](https://github.com/anontzi/brainblox/commit/30b862e))
- Home page: Q404, our own model on Solana mainnet, is now the brain that shows first in "Three brains, all on chain". The hero's blocks still open on the Edgenet explorer whichever brain is picked. ([d9ae84e](https://github.com/anontzi/brainblox/commit/d9ae84e))
- Home page hero: the title is bigger, on three even lines, so the hero is filled from the top again like before, and on taller screens the whole hero grows with the screen instead of floating in empty space. Phones are unchanged. ([866c7cf](https://github.com/anontzi/brainblox/commit/866c7cf))

### Brainblox in Minecraft Java (brainblox-minecraft)
- The README opens with a real screenshot from Minecraft Java: `/tx` on a block of the Lite map showing its byte, its piece and its Solana Edgenet transaction. ([0ae6774](https://github.com/anontzi/brainblox-minecraft/commit/0ae6774))

### Teach Q404, swap from every chat, board archive
- Teach Q404: press Y in the game, or open the Teach Q404 tab in the bunker, write a swap order in any language, and press ✓ if Q404-0.1 read it right or fix the tokens and chains. Players teach language only, never amounts, so nobody can teach it wrong numbers. Each example earns 5 XP and goes to Solana Edgenet as an ML-DSA-44 signed memo when you press Send. Addresses are replaced with <address>; 140 characters, no repeats, 30 a day. Examples go to their own board account on Edgenet, so they never crowd XP syncs off the leaderboard, and stay saved in the browser: after an Edgenet reset, Send puts them back. The example in the box changes language each time the panel opens. ([20b3231](https://github.com/anontzi/brainblox/commit/20b3231))
- tools/build-dataset.mjs builds the next model's training dataset from those memos (same rules, sha256 and a merkle root, a proof for any example), and tools/upload-q404-mainnet.mjs now takes --file, --name and --note, so the dataset goes on Solana mainnet the same way as the model. Its output for Q404-0.1 is unchanged. ([20b3231](https://github.com/anontzi/brainblox/commit/20b3231))
- The terminal version serves q404.bin, so Teach Q404 works there too. ([20b3231](https://github.com/anontzi/brainblox/commit/20b3231))
- Swap from the chat in Lite and Core too, and in the terminal version: Q404-0.1 reads each message first, swap orders (and the rest of an order in progress) go to the order assistant and the full swap flow, and everything else still goes to the language model. ([bf72182](https://github.com/anontzi/brainblox/commit/bf72182))
- Hugging Face package: a config.json with the model's facts, so Hugging Face can count downloads of brainblox/q404 (it counts requests to that file). ([06060e2](https://github.com/anontzi/brainblox/commit/06060e2))
- Board archive: tools/archive-board.mjs copies every memo on both Edgenet boards (XP syncs, rewards-wallet bindings, Teach Q404 examples) with its signer into archive/board.jsonl, so an Edgenet reset loses nothing. A GitHub Actions workflow runs it every 3 hours and commits the file. rewards.mjs reads its history from the archive, so after a reset the first binding of a wallet still wins and XP synced again is not counted as new XP. ([efdc8b5](https://github.com/anontzi/brainblox/commit/efdc8b5))
- Rewards wallet: after an Edgenet reset the game and the bunker send your binding again when they are online (same key, same wallet), unless another key bound that wallet after the reset; the archive keeps the original either way. Rewards are still off. ([efdc8b5](https://github.com/anontzi/brainblox/commit/efdc8b5))
- Rewards (still off): no more 48-hour periods. Snapshots of $BBLX held run all the time at random moments, and each time the pool is filled it is split over everything since the last fill (√XP × √average hold). Selling keeps what was earned while holding; nothing expires; SOL is sent to the bound wallet, nothing to claim. ([28285e6](https://github.com/anontzi/brainblox/commit/28285e6))
- Leaderboard: reads new syncs six at a time and fills in as it goes, and remembers what it read in your browser, so the next visit shows the board at once. ([efdc8b5](https://github.com/anontzi/brainblox/commit/efdc8b5))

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
