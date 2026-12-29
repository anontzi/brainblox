// Makes brainblox.world/bunker an installable app that opens with the internet off:
// writes bunker.webmanifest and bunker-sw.js (a service worker scoped to /bunker) next to bunker.html.
// The game's pages are outside that scope, so the worker never touches them.
// Run after changing any bunker file, before you push:  node tools/build-bunker-sw.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

export const FILES = [
  'bunker.html', 'bunker-page.js', 'order-assistant.js', 'q404.js', 'q404.bin', 'spark.js', 'q404-spark.gguf', 'teach.js', 'assets.js', 'edgenet.js', 'auth.js', 'phrase.js', 'rewards.js', 'vault.js',
  'vendor/pq.js', 'vendor/qr.js', 'vendor/bip39-english.js', 'vendor/openrelay.js',
  'vendor/fonts/jersey-10-latin-400-normal.woff2', 'vendor/fonts/inter-latin-400-normal.woff2',
  'vendor/fonts/inter-latin-600-normal.woff2', 'vendor/fonts/caveat-latin-700-normal.woff2',
  'vendor/fonts/jetbrains-mono-latin-400-normal.woff2',
  'logo.svg', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'bunker.webmanifest',
]

writeFileSync('bunker.webmanifest', JSON.stringify({
  name: 'Brainblox Bunker', short_name: 'Bunker', description: 'Sign swap orders offline with your ML-DSA-44 key, and your open relay vault.',
  id: '/bunker', start_url: '/bunker', scope: '/bunker', display: 'standalone', background_color: '#F4F1FF', theme_color: '#3B2FC9',
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
}, null, 1) + '\n')

const hash = createHash('sha256')
for (const f of FILES) hash.update(readFileSync(f))
const version = hash.digest('hex').slice(0, 12)
const urls = ['/bunker', ...FILES.map(f => '/' + f)]
writeFileSync('bunker-sw.js', `// Service worker for brainblox.world/bunker, scoped to /bunker. Built by tools/build-bunker-sw.mjs.
// It stores every file of the bunker on install. Online it serves the newest file from the network (and stores it);\n// offline it serves the stored copy, so the bunker opens with the internet off.
// Network calls (Solana RPCs, the relayers) are never cached: they go straight to the network.
const CACHE = 'bunker-${version}'
const FILES = ${JSON.stringify(urls)}
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('bunker-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))
// The page asks before it tells the user to go offline: is every file of the bunker stored on this device yet?
self.addEventListener('message', e => {
  if (e.data !== 'ready?') return
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.match(f, { ignoreSearch: true }))))
    .then(r => e.ports[0]?.postMessage({ have: r.filter(Boolean).length, total: FILES.length })))
})
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  const path = url.pathname === '/bunker.html' || url.pathname === '/bunker/' ? '/bunker' : url.pathname
  if (!FILES.includes(path)) return
  // Online: always the newest file from the network, checked with the server past the browser's own cache (and kept\n  // for later). Offline: the stored copy. Keys live in the browser's storage, never here, so nothing about them changes.
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(path, copy)) }
    return res
  }).catch(() => caches.match(path, { ignoreSearch: true })))
})
`)
console.log(`bunker-sw.js and bunker.webmanifest written, ${urls.length} files, cache ${version}`)
