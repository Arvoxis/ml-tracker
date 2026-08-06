// Tiny in-memory cache for data that rarely changes within a session
// (projects, experiment lists). Without this, every page/dropdown that mounts
// refetches the same data — the main source of lag on a slow network.
//
// We cache the PROMISE, so concurrent callers dedupe to one request, and a
// rejected request is not cached. Mutations call invalidate() to force a
// fresh fetch next time.
const store = new Map()

export function cached(key, fetcher) {
  if (store.has(key)) return store.get(key)
  const p = fetcher().catch((err) => {
    store.delete(key) // don't cache failures
    throw err
  })
  store.set(key, p)
  return p
}

export function invalidate(key) {
  store.delete(key)
}

export function clearCache() {
  store.clear()
}
