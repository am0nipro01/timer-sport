import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { productionPrecache } from "./scripts/pwa-build.ts"

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), mode === "production" && productionPrecache()],
  resolve: { tsconfigPaths: true },
  build: {
    target: ["chrome111", "edge111", "firefox128", "safari16.4"],
    rolldownOptions: {
      input: mode === "m02" ? {
        main: resolve(import.meta.dirname, "index.html"),
        diagnostic: resolve(import.meta.dirname, "diagnostic-m02.html"),
      } : resolve(import.meta.dirname, "index.html"),
    },
  },
}))
