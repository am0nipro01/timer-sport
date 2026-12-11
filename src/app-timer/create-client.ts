import { Capacitor, registerPlugin } from "@capacitor/core"
import { createAndroidClient } from "./android-client.ts"
import type { AndroidTimerPlugin } from "./android-client.ts"
import type { TimerClient } from "./timer-client.ts"

const nativeTimer = registerPlugin<AndroidTimerPlugin>("IntervalTimer")

export async function createTimerClient(
  platform = Capacitor.getPlatform(),
  plugin = nativeTimer,
  loadWeb = () => import("./web-client.ts"),
): Promise<TimerClient> {
  if (platform === "android") return createAndroidClient(plugin)
  if (platform === "web") return (await loadWeb()).createWebClient()
  throw new Error("Plateforme non prise en charge : " + platform)
}

export async function syncAndroidTheme(dark: boolean): Promise<void> {
  if (Capacitor.getPlatform() === "android") await nativeTimer.setTheme({ dark })
}
