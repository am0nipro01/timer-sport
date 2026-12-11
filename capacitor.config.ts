import type { CapacitorConfig } from "@capacitor/cli"

const config: CapacitorConfig = {
  // Identifiant de développement à remplacer avant la première publication.
  appId: "org.example.intervaltimer.dev",
  appName: "Interval Timer",
  webDir: "dist",
  android: { minWebViewVersion: 111 },
}

export default config
