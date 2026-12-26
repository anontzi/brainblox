// Builds the standalone Bunker app (bunker.brainblox.world, repo anontzi/brainblox-bunker) from this repo's files.
// The app is the /bunker page as an installable PWA: a service worker keeps every file on the device, so after one
// visit online it opens with the internet off. Shared modules are copied as they are, so the game and the app sign
// and check orders with the same code.
// Run: node tools/build-bunker-app.mjs ../brainblox-bunker
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, dirname } from 'node:path'

const out = process.argv[2]
if (!out) { console.error('usage: node tools/build-bunker-app.mjs <output folder>'); process.exit(1) }

const COPY = [
  'bunker-page.js', 'order-assistant.js', 'q404.js', 'q404.bin', 'teach.js', 'assets.js', 'edgenet.js', 'auth.js', 'phrase.js', 'rewards.js', 'vault.js',
  'vendor/pq.js', 'vendor/qr.js', 'vendor/bip39-english.js', 'vendor/openrelay.js',
  'vendor/fonts/jersey-10-latin-400-normal.woff2', 'vendor/fonts/inter-latin-400-normal.woff2',
  'vendor/fonts/inter-latin-600-normal.woff2', 'vendor/fonts/caveat-latin-700-normal.woff2',
  'vendor/fonts/jetbrains-mono-latin-400-normal.woff2',
  'logo.svg', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png',
]
for (const f of COPY) { mkdirSync(dirname(join(out, f)), { recursive: true }); copyFileSync(f, join(out, f)) }

// index.html: the /bunker page, with the manifest, the service worker and links back to the main site.
let html = readFileSync('bunker.html', 'utf8')
  .replace('<title>Brainblox Bunker · offline swap</title>', '<title>Brainblox Bunker</title>')
  .replace('<link rel="apple-touch-icon" href="apple-touch-icon.png">',
    '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<link rel="manifest" href="manifest.webmanifest">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<link rel="canonical" href="https://bunker.brainblox.world/">')
  .replace('<a class="brand" href="./">', '<a class="brand" href="https://brainblox.world">')
  .replace('<script type="module" src="bunker-page.js"></script>',
    `<script type="module" src="bunker-page.js"></script>
<script>
// Keep every file on this device so the bunker opens with the internet off.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {})
</script>`)
if (!html.includes('manifest.webmanifest') || !html.includes('sw.js')) throw new Error('bunker.html changed: update build-bunker-app.mjs')
writeFileSync(join(out, 'index.html'), html)

writeFileSync(join(out, 'manifest.webmanifest'), JSON.stringify({
  name: 'Brainblox Bunker', short_name: 'Bunker', description: 'Build and sign swap orders offline with your ML-DSA-44 key.',
  start_url: './', scope: './', display: 'standalone', background_color: '#F4F1FF', theme_color: '#3B2FC9',
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
}, null, 1) + '\n')

// sw.js: the cache name carries a hash of every file, so a new build replaces the old cache on the next online visit.
const files = ['./', 'index.html', 'manifest.webmanifest', ...COPY]
const hash = createHash('sha256')
for (const f of ['index.html', 'manifest.webmanifest', ...COPY]) hash.update(readFileSync(join(out, f)))
const version = hash.digest('hex').slice(0, 12)
writeFileSync(join(out, 'sw.js'), `// Service worker for the Brainblox Bunker app. Built by tools/build-bunker-app.mjs in anontzi/brainblox.
// It stores every file of the app on install and serves them from the device, so the app works with the internet off.
// Network calls (Solana Edgenet RPC, the swap relayer) are never cached: they go straight to the network.
const CACHE = 'bunker-${version}'
const FILES = ${JSON.stringify(files)}
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))
// The page asks before it tells the player to go offline: is every file of the app stored on this device yet?
self.addEventListener('message', e => {
  if (e.data !== 'ready?') return
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.match(f, { ignoreSearch: true }))))
    .then(r => e.ports[0]?.postMessage({ have: r.filter(Boolean).length, total: FILES.length })))
})
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)))
})
`)
writeFileSync(join(out, 'CNAME'), 'bunker.brainblox.world')
writeFileSync(join(out, '.nojekyll'), '')
console.log(`built ${files.length} files into ${out}, cache ${version}`)
