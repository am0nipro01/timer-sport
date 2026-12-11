type Visibility = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">

export function createScreenWakeLock(document: Visibility, wakeLock?: Pick<WakeLock, "request">) {
  if (!wakeLock) return { setActive() {}, dispose() {} }
  const manager = wakeLock
  let active = false
  let disposed = false
  let wanted = false
  let revision = 0
  let retried = false
  let busy = false
  let lock: WakeLockSentinel | undefined

  function track(sentinel: WakeLockSentinel) {
    lock = sentinel
    sentinel.addEventListener("release", onSystemRelease, { once: true })
  }

  async function release(sentinel: WakeLockSentinel) {
    try {
      await sentinel.release()
    } catch {
      // Keep tracking an unreleased sentinel after a platform error.
      if (!sentinel.released) track(sentinel)
    }
  }

  function onSystemRelease() {
    lock = undefined
    if (!retried) {
      retried = true
      void acquire()
    }
  }

  async function acquire() {
    if (!wanted || document.visibilityState !== "visible" || lock || busy) return
    const observed = revision
    busy = true
    try {
      const sentinel = await manager.request("screen")
      if (!wanted || observed !== revision || document.visibilityState !== "visible") await release(sentinel)
      else if (!sentinel.released) track(sentinel)
    } catch {
      // A refused request can be retried on a later resume or visibility change.
    } finally {
      busy = false
      if (observed !== revision) void acquire()
    }
  }

  function reconcile() {
    const next = !disposed && active && document.visibilityState === "visible"
    if (wanted !== next) {
      wanted = next
      revision++
      retried = false
      if (wanted) void acquire()
    }

    if (!wanted && lock && !busy) {
      const sentinel = lock
      lock = undefined
      sentinel.removeEventListener("release", onSystemRelease)
      busy = true
      void release(sentinel).finally(() => {
        busy = false
        if (wanted) void acquire()
      })
    }
  }

  document.addEventListener("visibilitychange", reconcile)
  return {
    setActive(value: boolean) {
      if (disposed || active === value) return
      active = value
      reconcile()
    },
    dispose() {
      disposed = true
      document.removeEventListener("visibilitychange", reconcile)
      reconcile()
    },
  }
}
