// brainblox.world/bunker moved to /app. This worker replaces the old one: it deletes its stored files and removes itself.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('bunker-')) await caches.delete(k)
  await self.registration.unregister()
})()))
