// Service worker for brainblox.world/app, scoped to /app. Built by tools/build-app-sw.mjs.
// It stores every file of the app on install. Online it serves the newest file from the network (and stores it);
// offline it serves the stored copy, so the app opens with the internet off.
// Network calls (Solana RPCs, the relayers) are never cached: they go straight to the network.
const CACHE = 'app-2ad782ebeaf6'
const FILES = ["/app","/app.html","/app.css","/app.js","/menu3d.js","/chars.js","/app-build-scene.js","/app-chart.js","/pixel-logos.js","/vendor/coins/sol.png","/vendor/coins/usdc.png","/vendor/coins/okb.png","/vendor/coins/eth.png","/vendor/coins/btc.png","/vendor/three.module.js","/vendor/three.core.js","/app-order-assistant.js","/q404.js","/q404.bin","/spark.js","/q404-spark.gguf","/app-teach.js","/assets.js","/edgenet.js","/auth.js","/phrase.js","/rewards.js","/app-vault.js","/app-launch.js","/hidden-coins.js","/app-billboard.js","/evm.js","/vendor/pq.js","/vendor/qr.js","/vendor/bip39-english.js","/vendor/bloxvault3.js","/vendor/bloxvault-evm.js","/vendor/fonts/jersey-10-latin-400-normal.woff2","/vendor/fonts/inter-latin-400-normal.woff2","/vendor/fonts/inter-latin-600-normal.woff2","/vendor/fonts/caveat-latin-700-normal.woff2","/vendor/fonts/jetbrains-mono-latin-400-normal.woff2","/tokens/sol.png","/tokens/usdc.png","/tokens/bblx.png","/logo.svg","/favicon.svg","/favicon-32.png","/apple-touch-icon.png","/icon-192.png","/icon-512.png","/app.webmanifest"]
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
  // Online: always the newest file from the network, checked with the server past the browser's own cache (and kept
  // for later). Offline: the stored copy. Keys live in the browser's storage, never here, so nothing about them changes.
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(path, copy)) }
    return res
  }).catch(() => caches.match(path, { ignoreSearch: true })))
})
