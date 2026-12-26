// Builds bunker.brainblox.world (repo anontzi/brainblox-bunker). The Bunker moved to brainblox.world/bunker, so that
// every Brainblox page shares one key; this site only moves a key that was kept here, then sends the user on.
//  - index.html and 404.html: the move page (bunker-move-out.js); with no key here it goes straight to brainblox.world/bunker.
//  - sw.js: replaces the old app's service worker, deletes its cache and steps aside, so installed copies load the move page.
// Run: node tools/build-bunker-app.mjs ../brainblox-bunker
import { writeFileSync, mkdirSync, copyFileSync, rmSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'

const out = process.argv[2]
if (!out) { console.error('usage: node tools/build-bunker-app.mjs <output folder>'); process.exit(1) }

// Clear the old app's files (everything but git, the docs and the license files).
for (const f of readdirSync(out)) if (!['.git', 'README.md', 'LICENSE', 'NOTICE'].includes(f)) rmSync(join(out, f), { recursive: true, force: true })

const COPY = [
  'bunker-move-out.js', 'auth.js', 'edgenet.js', 'phrase.js', 'vendor/pq.js', 'vendor/bip39-english.js',
  'vendor/fonts/jersey-10-latin-400-normal.woff2', 'vendor/fonts/inter-latin-400-normal.woff2',
  'vendor/fonts/inter-latin-600-normal.woff2', 'vendor/fonts/caveat-latin-700-normal.woff2',
  'vendor/fonts/jetbrains-mono-latin-400-normal.woff2',
  'logo.svg', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png',
]
for (const f of COPY) { mkdirSync(dirname(join(out, f)), { recursive: true }); copyFileSync(f, join(out, f)) }

const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Brainblox Bunker moved to brainblox.world/bunker</title>
<link rel="canonical" href="https://brainblox.world/bunker"><link rel="icon" href="favicon.svg"><link rel="apple-touch-icon" href="apple-touch-icon.png">
<style>
@font-face{font-family:'Jersey 10';src:url(vendor/fonts/jersey-10-latin-400-normal.woff2)}
@font-face{font-family:Inter;font-weight:400;src:url(vendor/fonts/inter-latin-400-normal.woff2)}
@font-face{font-family:Inter;font-weight:600;src:url(vendor/fonts/inter-latin-600-normal.woff2)}
@font-face{font-family:Caveat;font-weight:700;src:url(vendor/fonts/caveat-latin-700-normal.woff2)}
@font-face{font-family:'JetBrains Mono';src:url(vendor/fonts/jetbrains-mono-latin-400-normal.woff2)}
body{margin:0;min-height:100vh;background:#F4F1FF;font:15px/1.5 Inter,sans-serif;color:#1E1650;display:grid;place-items:center;padding:18px;box-sizing:border-box}
.card{width:min(620px,100%);background:#fff;border:2px solid #1E1650;border-radius:18px;box-shadow:6px 6px 0 #1E1650;padding:24px 26px;box-sizing:border-box}
h1{font:400 40px/1 'Jersey 10',sans-serif;margin:0 0 8px}
p{color:#3f3a5e}.note{font-size:13px;color:#565A66}a{color:#3B2FC9}
.btns{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0}
button,a.go{font:600 15px Inter,sans-serif;padding:11px 20px;border-radius:999px;border:2px solid #1E1650;background:#fff;color:#1E1650;box-shadow:3px 3px 0 #1E1650;cursor:pointer;text-decoration:none}
button.go,a.go{background:#3B2FC9;color:#fff}button:disabled{opacity:.5;cursor:default}
.words{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}
.words span{background:#F4F1FF;border:2px solid #d9ceff;border-radius:10px;padding:6px 8px;font:14px 'JetBrains Mono',monospace}
.words i{font-style:normal;color:#9b8cff;margin-right:6px;font-size:12px}
</style></head>
<body><main id="app"><div class="card"><h1>The Bunker moved</h1><p>It now lives at <a href="https://brainblox.world/bunker">brainblox.world/bunker</a>.</p></div></main>
<script>
// The old app kept itself on this device with a service worker: remove it, so this page is what opens from now on.
if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {})
</script>
<script type="module" src="/bunker-move-out.js"></script>
</body></html>
`
writeFileSync(join(out, 'index.html'), page)
writeFileSync(join(out, '404.html'), page)
writeFileSync(join(out, 'sw.js'), `// The Bunker moved to brainblox.world/bunker. This worker replaces the old app's one: it deletes the stored files,
// removes itself and reloads open windows, so they load the move page from the network.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k)
  await self.registration.unregister()
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url)
})()))
`)
writeFileSync(join(out, 'CNAME'), 'bunker.brainblox.world')
writeFileSync(join(out, '.nojekyll'), '')
console.log(`built the move page into ${out}`)
