import js from "@eslint/js"
import { defineConfig, globalIgnores } from "eslint/config"
import tseslint from "typescript-eslint"

export default defineConfig(
  globalIgnores(["android/**", "dist/**", ".m00-tools/**", ".reports/**", ".wrangler/**"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["e2e/**/*.mjs"],
    languageOptions: { globals: {
      AudioBufferSourceNode: "readonly", DOMException: "readonly", console: "readonly", document: "readonly", getComputedStyle: "readonly",
      indexedDB: "readonly", process: "readonly", window: "readonly",
    } },
  },
  {
    files: ["test/**/*.mjs"],
    languageOptions: { globals: { fetch: "readonly" } },
  },
)
