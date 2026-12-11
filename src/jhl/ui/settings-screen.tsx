import { ChevronDown, Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { isLanguage, languageNames } from "../language.ts"
import type { Language } from "../language.ts"
import type { Theme } from "../local-storage.ts"
import type { Translate } from "../translations.ts"
import type { PwaStatus } from "../../pwa/use-pwa.ts"

const flag = (language: Language) => import.meta.env.BASE_URL + "identity/flag-" + language + ".svg"
const languages = Object.keys(languageNames).filter(isLanguage)

export function SettingsScreen({ language, theme, t, onLanguage, onTheme, pwa }: {
  language: Language
  theme: Theme
  t: Translate
  onLanguage: (language: Language) => void
  onTheme: (theme: Theme) => void
  pwa?: PwaStatus
}) {
  const ThemeIcon = theme === "dark" ? Moon : Sun
  return (
    <>
      <header className="screen-heading">
        <h1 className="screen-title" tabIndex={-1}>{t("settings")}</h1>
      </header>
      <div className="settings-list">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="settings-row" variant="ghost" aria-label={t("language") + " · " + languageNames[language]}>
              <span>{t("language")}</span>
              <span className="settings-value">
                <img src={flag(language)} alt="" width="22" height="16" className="flag" />
                <span lang={language}>{languageNames[language]}</span>
                <ChevronDown size={16} aria-hidden="true" />
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup value={language} onValueChange={value => {
              if (isLanguage(value)) onLanguage(value)
            }}>
              {languages.map(value => (
                <DropdownMenuRadioItem key={value} value={value}>
                  <img src={flag(value)} alt="" width="22" height="16" className="flag" />
                  <span lang={value}>{languageNames[value]}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="settings-row" variant="ghost">
              <span>{t("appearance")}</span>
              <span className="settings-value">
                <ThemeIcon size={18} aria-hidden="true" />
                {t(theme === "dark" ? "dark" : "light")}
                <ChevronDown size={16} aria-hidden="true" />
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup value={theme} onValueChange={value => {
              if (value === "light" || value === "dark") onTheme(value)
            }}>
              <DropdownMenuRadioItem value="light"><Sun size={18} aria-hidden="true" />{t("light")}</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark"><Moon size={18} aria-hidden="true" />{t("dark")}</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {pwa && (
        <div className="settings-list mt-4 px-4 text-sm">
          <p role="status">{t(pwa.offline === "ready" ? "offlineReady"
            : pwa.offline === "preparing" ? "offlinePreparing" : "offlineUnavailable")}</p>
          {pwa.waiting && <p role="status">{t("updateWaiting")}</p>}
          {pwa.install && <Button variant="outline" onClick={pwa.install}>{t("installJhl")}</Button>}
          {pwa.appleHelp && (
            <details>
              <summary>{t("installJhl")}</summary>
              <p>{t("installApple")}</p>
            </details>
          )}
        </div>
      )}
    </>
  )
}
