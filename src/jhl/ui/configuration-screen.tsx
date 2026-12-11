import { useId } from "react"
import { Bookmark, Play } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { Button } from "@/components/ui/button"
import { clockText, validateDraft } from "../configuration.ts"
import type { Configuration, ConfigurationDraft } from "../configuration.ts"
import type { Language } from "../language.ts"
import { spokenDuration } from "../translations.ts"
import type { Translate } from "../translations.ts"
import { ConfigurationFields } from "./configuration-fields.tsx"

const MotionButton = motion.create(Button)

export function ConfigurationScreen({ draft, onChange, onStart, onSave, programsReady, pending, language, t }: {
  draft: ConfigurationDraft
  onChange: (draft: ConfigurationDraft) => void
  onStart: (config: Configuration) => void
  onSave: (config: Configuration) => void
  programsReady: boolean
  pending: boolean
  language: Language
  t: Translate
}) {
  const id = useId()
  const reduced = useReducedMotion()
  const validation = validateDraft(draft)
  const config = validation.config
  const total = validation.plan ? validation.plan.plannedMs / 1000 : undefined
  return (
    <>
      <header className="screen-heading">
        <h1 className="screen-title" tabIndex={-1}>{t("configuration")}</h1>
        <Button className="heading-action" variant="ghost" size="icon" aria-label={t("saveProgram")}
          disabled={!config || !programsReady || pending} onClick={() => { if (config) onSave(config) }}>
          <Bookmark size={23} strokeWidth={2} aria-hidden="true" />
        </Button>
      </header>
      <form className="configuration-form" noValidate onSubmit={event => {
        event.preventDefault()
        if (config && !pending) onStart(config)
      }}>
        <div>
          <ConfigurationFields value={draft} onChange={onChange} t={t} error={validation.error} errorId={id} />
          {validation.error && <p className="field-error" id={id} role="alert">{t(validation.error)}</p>}
        </div>
        <MotionButton type="submit" size="large" className="start-button" disabled={!config || pending}
          aria-label={t("start")} aria-describedby={id + "-total"} whileTap={reduced ? undefined : { scale: 0.985 }}>
          <Play size={16} fill="currentColor" aria-hidden="true" />
          {t("start")}
          <span id={id + "-total"} className="sr-only">
            {total === undefined ? t("total") : t("total") + " · " + spokenDuration(total, language)}
          </span>
          <span className="start-total numbers" data-testid="planned-total" aria-hidden="true">
            {total === undefined ? "—" : clockText(total)}
          </span>
        </MotionButton>
      </form>
    </>
  )
}
