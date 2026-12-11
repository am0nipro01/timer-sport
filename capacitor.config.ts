import type { CapacitorConfig } from "@capacitor/cli"

const config: CapacitorConfig = {
  // Identifiant de développement à remplacer avant la première publication.
  appId: "org.example.intervaltimer.dev",
  appName: "JHL",
  webDir: "dist",
  android: { minWebViewVersion: 111 },
  plugins: { SystemBars: { initialViewportFitValueHint: "cover" } },
}

export default config
