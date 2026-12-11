/* global release, self, caches, Request, Response, URL, fetch */

const cachePrefix = "jhl-precache-"
const cacheName = cachePrefix + release.version
const paths = Object.keys(release.precache)

function verifiedRequest(path) {
  return new Request(new URL(path, self.location.origin), {
    cache: "reload",
    redirect: "error",
    integrity: release.precache[path],
  })
}

async function cacheIsComplete() {
  if (!await caches.has(cacheName)) return false
  const cache = await caches.open(cacheName)
  const stored = new Set((await cache.keys()).map(request => request.url))
  return paths.every(path => stored.has(new URL(path, self.location.origin).href))
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    if (await cacheIsComplete()) return
    const cache = await caches.open(cacheName)
    try {
      // addAll writes as one batch. A stale body, missing file or partial download rejects the install.
      await cache.addAll(paths.map(verifiedRequest))
    } catch (error) {
      if ((await cache.keys()).length === 0) await caches.delete(cacheName)
      throw error
    }
  })())
})

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    // Default activation waits for every client of the previous worker to leave.
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener("message", event => {
  const port = event.ports[0]
  if (event.data !== "jhl:offline-status" || !port) return
  event.waitUntil(cacheIsComplete().catch(() => false).then(ready => {
    port.postMessage({ version: release.version, ready })
  }))
})

self.addEventListener("fetch", event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== "GET" || url.origin !== self.location.origin) return

  const isDocument = request.mode === "navigate" && (url.pathname === "/" || url.pathname === "/index.html")
  const path = isDocument ? "/" : url.pathname
  if ((!isDocument && url.search) || !Object.hasOwn(release.precache, path)) return

  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const cached = await cache.match(new URL(path, self.location.origin))
    if (cached) return cached
    // Recovery after a missing entry must still return bytes from this release.
    try {
      const response = await fetch(verifiedRequest(path))
      if (response.ok) await cache.put(new URL(path, self.location.origin), response.clone())
      return response
    } catch {
      return Response.error()
    }
  })())
})
