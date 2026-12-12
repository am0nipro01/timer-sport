import type { CapacitorConfig } from "@capacitor/cli"

const config: CapacitorConfig = {
  appId: "com.l0rdtek.jhl",
  appName: "JHL",
  webDir: "dist",
  android: { minWebViewVersion: 111 },
  plugins: { SystemBars: { initialViewportFitValueHint: "cover" } },
}

export default config
