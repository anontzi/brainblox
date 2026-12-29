// Service worker for brainblox.world/bunker, scoped to /bunker. Built by tools/build-bunker-sw.mjs.
// It stores every file of the bunker on install. Online it serves the newest file from the network (and stores it);
// offline it serves the stored copy, so the bunker opens with the internet off.
// Network calls (Solana RPCs, the relayers) are never cached: they go straight to the network.
const CACHE = 'bunker-50cda8dd635c'
const FILES = ["/bunker","/bunker.html","/bunker-page.js","/order-assistant.js","/q404.js","/q404.bin","/spark.js","/q404-spark.gguf","/teach.js","/assets.js","/edgenet.js","/auth.js","/phrase.js","/rewards.js","/vault.js","/vendor/pq.js","/vendor/qr.js","/vendor/bip39-english.js","/vendor/openrelay.js","/vendor/fonts/jersey-10-latin-400-normal.woff2","/vendor/fonts/inter-latin-400-normal.woff2","/vendor/fonts/inter-latin-600-normal.woff2","/vendor/fonts/caveat-latin-700-normal.woff2","/vendor/fonts/jetbrains-mono-latin-400-normal.woff2","/logo.svg","/favicon.svg","/favicon-32.png","/apple-touch-icon.png","/icon-192.png","/icon-512.png","/bunker.webmanifest"]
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
  // Online: always the newest file from the network, checked with the server past the browser's own cache (and kept
  // for later). Offline: the stored copy. Keys live in the browser's storage, never here, so nothing about them changes.
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(path, copy)) }
    return res
  }).catch(() => caches.match(path, { ignoreSearch: true })))
})
