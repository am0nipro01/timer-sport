import js from "@eslint/js"
import { defineConfig, globalIgnores } from "eslint/config"
import tseslint from "typescript-eslint"

export default defineConfig(
  globalIgnores(["android/**", "dist/**", ".m00-tools/**", ".reports/**"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["test/**/*.mjs"],
    languageOptions: { globals: { fetch: "readonly" } },
  },
)
