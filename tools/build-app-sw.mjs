// Makes brainblox.world/app an installable app that opens with the internet off:
// writes app.webmanifest and app-sw.js (a service worker scoped to /app) next to app.html.
// The game's pages are outside that scope, so the worker never touches them.
// Run after changing any app file, before you push:  node tools/build-app-sw.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

export const FILES = [
  'app.html', 'app.css', 'app.js', 'menu3d.js', 'chars.js', 'app-build-scene.js', 'app-chart.js', 'pixel-logos.js', 'vendor/coins/sol.png', 'vendor/coins/usdc.png', 'vendor/coins/okb.png', 'vendor/coins/eth.png', 'vendor/coins/btc.png', 'vendor/three.module.js', 'vendor/three.core.js', 'app-order-assistant.js', 'q404.js', 'q404.bin', 'spark.js', 'q404-spark.gguf', 'app-teach.js', 'assets.js', 'edgenet.js', 'auth.js', 'phrase.js', 'rewards.js', 'app-vault.js', 'app-launch.js', 'hidden-coins.js', 'app-billboard.js', 'evm.js',
  'vendor/pq.js', 'vendor/qr.js', 'vendor/bip39-english.js', 'vendor/bloxvault3.js', 'vendor/bloxvault-evm.js',
  'vendor/fonts/jersey-10-latin-400-normal.woff2', 'vendor/fonts/inter-latin-400-normal.woff2',
  'vendor/fonts/inter-latin-600-normal.woff2', 'vendor/fonts/caveat-latin-700-normal.woff2',
  'vendor/fonts/jetbrains-mono-latin-400-normal.woff2',
  'tokens/sol.png', 'tokens/usdc.png', 'tokens/bblx.png',
  'logo.svg', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'app.webmanifest',
]

writeFileSync('app.webmanifest', JSON.stringify({
  name: 'Brainblox', short_name: 'Brainblox', description: 'The Brainblox game and your post-quantum vault, with Q404 Spark chat that works offline.',
  id: '/app', start_url: '/app', scope: '/app', display: 'standalone', background_color: '#F4F1FF', theme_color: '#3B2FC9',
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
}, null, 1) + '\n')

const hash = createHash('sha256')
for (const f of FILES) hash.update(readFileSync(f))
const version = hash.digest('hex').slice(0, 12)
const urls = ['/app', ...FILES.map(f => '/' + f)]
writeFileSync('app-sw.js', `// Service worker for brainblox.world/app, scoped to /app. Built by tools/build-app-sw.mjs.
// It stores every file of the app on install. Online it serves the newest file from the network (and stores it);\n// offline it serves the stored copy, so the app opens with the internet off.
// Network calls (Solana RPCs, the relayers) are never cached: they go straight to the network.
const CACHE = 'app-${version}'
const FILES = ${JSON.stringify(urls)}
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))
// The page asks before it tells the user to go offline: is every file of the app stored on this device yet?
self.addEventListener('message', e => {
  if (e.data !== 'ready?') return
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.match(f, { ignoreSearch: true }))))
    .then(r => e.ports[0]?.postMessage({ have: r.filter(Boolean).length, total: FILES.length })))
})
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  const path = url.pathname === '/app.html' || url.pathname === '/app/' ? '/app' : url.pathname
  if (!FILES.includes(path)) return
  // Online: always the newest file from the network, checked with the server past the browser's own cache (and kept\n  // for later). Offline: the stored copy. Keys live in the browser's storage, never here, so nothing about them changes.
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(path, copy)) }
    return res
  }).catch(() => caches.match(path, { ignoreSearch: true })))
})
`)
// The Bunker moved to /app. Its old worker is replaced by one that deletes its stored files and steps aside.
writeFileSync('bunker-sw.js', `// brainblox.world/bunker moved to /app. This worker replaces the old one: it deletes its stored files and removes itself.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('bunker-')) await caches.delete(k)
  await self.registration.unregister()
})()))
`)
console.log(`app-sw.js, app.webmanifest and bunker-sw.js written, ${urls.length} files, cache ${version}`)
