import { Bookmark, Settings, Timer } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Translate } from "../translations.ts"

const destinations = [
  { page: "configuration", label: "timerTab", icon: Timer },
  { page: "programs", label: "programs", icon: Bookmark },
  { page: "settings", label: "settings", icon: Settings },
] as const

export type Page = typeof destinations[number]["page"]

export function Navigation({ page, t, onNavigate }: { page: Page; t: Translate; onNavigate: (page: Page) => void }) {
  return (
    <nav className="bottom-nav" aria-label={t("navigation")}>
      <div className="nav-destinations">
        {destinations.map(({ page: destination, label, icon: Icon }) => (
          <Button key={destination} variant="ghost" className="nav-destination"
            aria-current={page === destination ? "page" : undefined} onClick={() => onNavigate(destination)}>
            <Icon size={21} strokeWidth={page === destination ? 2.45 : 1.65} aria-hidden="true" />
            <span>{t(label)}</span>
          </Button>
        ))}
      </div>
    </nav>
  )
}
