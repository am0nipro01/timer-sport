import { ArrowLeft, ChevronDown, Library, Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { isLanguage, languageNames } from "../language.ts"
import type { Language } from "../language.ts"
import type { Theme } from "../local-storage.ts"
import type { Translate } from "../translations.ts"

type Props = {
  screen: "configuration" | "workout" | "programs"
  language: Language
  theme: Theme
  t: Translate
  onLanguage: (language: Language) => void
  onTheme: () => void
  onNavigate: () => void
}

const flag = (language: Language) => import.meta.env.BASE_URL + "identity/flag-" + language + ".svg"

export function Header({ screen, language, theme, t, onLanguage, onTheme, onNavigate }: Props) {
  const programs = screen === "programs"
  return (
    <header className="app-header">
      <img className="header-logo" src={import.meta.env.BASE_URL + "identity/jhl.svg"} width="56" height="56" alt="JHL" />
      <div className="header-actions">
        {screen !== "workout" && (
          <Button variant="ghost" className="header-navigation" onClick={onNavigate}>
            {programs ? <ArrowLeft size={17} aria-hidden="true" /> : <Library size={17} aria-hidden="true" />}
            <span>{t(programs ? "configuration" : "programs")}</span>
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="language-control" variant="outline"
              aria-label={t("language") + " · " + languageNames[language]}>
              <img src={flag(language)} alt="" width="22" height="16" className="flag" />
              <ChevronDown size={13} aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup value={language} onValueChange={value => {
              if (isLanguage(value)) onLanguage(value)
            }}>
              {(Object.keys(languageNames) as Language[]).map(value => (
                <DropdownMenuRadioItem key={value} value={value}>
                  <img src={flag(value)} alt="" width="22" height="16" className="flag" />
                  <span lang={value}>{languageNames[value]}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button size="icon" variant="outline" onClick={onTheme}
          aria-label={t(theme === "dark" ? "themeLight" : "themeDark")}
          title={t(theme === "dark" ? "themeLight" : "themeDark")}>
          {theme === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        </Button>
      </div>
    </header>
  )
}
