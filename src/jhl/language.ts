export const languageNames = { fr: "Français", en: "English", es: "Español" } as const
export type Language = keyof typeof languageNames

export function isLanguage(value: unknown): value is Language {
  return value === "fr" || value === "en" || value === "es"
}
