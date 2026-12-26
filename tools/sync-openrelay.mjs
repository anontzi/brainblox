// Copies the open relay page and SDK from brainblox-openrelay (cloned next to this repo) into this site:
//   openrelay/            the open relay page, served at brainblox.world/openrelay
//   vendor/openrelay.js   the SDK bundle the bunker's Vault tab uses
// Run after building them there (node tools/build-web.mjs in brainblox-openrelay):  node tools/sync-openrelay.mjs
import { cpSync, mkdirSync, existsSync, rmSync } from 'node:fs'
const src = '../brainblox-openrelay'
if (!existsSync(src + '/web/openrelay-sdk.js')) throw new Error('clone brainblox-openrelay next to this repo and run node tools/build-web.mjs there first')
rmSync('openrelay', { recursive: true, force: true })
mkdirSync('openrelay/web', { recursive: true })
for (const f of ['index.html', 'web/app.bundle.js', 'web/favicon.svg', 'web/icon-512.png', 'web/fonts']) cpSync(`${src}/${f}`, `openrelay/${f}`, { recursive: true })
cpSync(`${src}/web/openrelay-sdk.js`, 'vendor/openrelay.js')
console.log('openrelay/ and vendor/openrelay.js updated')
