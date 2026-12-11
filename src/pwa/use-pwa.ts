import { useEffect, useState } from "react"

type InstallPrompt = Event & { prompt(): Promise<unknown> }
type OfflineState = "preparing" | "ready" | "unavailable"

export function usePwa(enabled: boolean, settingsOpen: boolean) {
  const [offline, setOffline] = useState<OfflineState>("preparing")
  const [waiting, setWaiting] = useState(false)
  const [prompt, setPrompt] = useState<InstallPrompt>()
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>()

  useEffect(() => {
    if (!enabled) return
    const offerInstall = (event: Event) => {
      event.preventDefault()
      setPrompt(event as InstallPrompt)
    }
    const installed = () => setPrompt(undefined)
    window.addEventListener("beforeinstallprompt", offerInstall)
    window.addEventListener("appinstalled", installed)
    return () => {
      window.removeEventListener("beforeinstallprompt", offerInstall)
      window.removeEventListener("appinstalled", installed)
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled) return
    if (!navigator.serviceWorker) {
      setOffline("unavailable")
      return
    }

    const workers = navigator.serviceWorker
    const version = document.querySelector<HTMLMetaElement>('meta[name="jhl-release"]')?.content
    let current: ServiceWorkerRegistration | undefined
    let installing: ServiceWorker | null | undefined
    let port: MessagePort | undefined
    let closed = false

    function checkCache() {
      const controller = workers.controller
      if (closed || !controller) return
      port?.close()
      const channel = new MessageChannel()
      port = channel.port1
      port.onmessage = ({ data }) => {
        if (!closed && controller === workers.controller) {
          setOffline(data?.version === version && data.ready ? "ready" : "unavailable")
        }
        channel.port1.close()
      }
      controller.postMessage("jhl:offline-status", [channel.port2])
    }

    function refresh() {
      if (closed) return
      setWaiting(Boolean(current?.waiting && workers.controller))
      if (installing?.state === "redundant" && !workers.controller) setOffline("unavailable")
      checkCache()
    }

    function trackInstall() {
      installing?.removeEventListener("statechange", refresh)
      installing = current?.installing
      installing?.addEventListener("statechange", refresh)
      refresh()
    }

    workers.addEventListener("controllerchange", refresh)
    document.addEventListener("visibilitychange", checkCache)
    void workers.register("/sw.js", { scope: "/", updateViaCache: "none" }).then(value => {
      if (closed) return
      current = value
      setRegistration(value)
      value.addEventListener("updatefound", trackInstall)
      trackInstall()
    }).catch(() => {
      if (!closed && !workers.controller) setOffline("unavailable")
    })
    // An existing offline controller can respond even when an update check fails.
    checkCache()

    return () => {
      closed = true
      port?.close()
      workers.removeEventListener("controllerchange", refresh)
      document.removeEventListener("visibilitychange", checkCache)
      current?.removeEventListener("updatefound", trackInstall)
      installing?.removeEventListener("statechange", refresh)
    }
  }, [enabled])

  useEffect(() => {
    if (settingsOpen && registration?.active && !registration.waiting && navigator.onLine) {
      void registration.update().catch(() => undefined)
    }
  }, [settingsOpen, registration])

  if (!enabled) return
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  const standalone = window.matchMedia("(display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone
  return {
    offline,
    waiting,
    appleHelp: ios && !standalone,
    install: prompt && !standalone ? () => {
      setPrompt(undefined)
      void prompt.prompt().catch(() => undefined)
    } : undefined,
  }
}

export type PwaStatus = ReturnType<typeof usePwa>
