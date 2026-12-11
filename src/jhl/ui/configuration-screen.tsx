import { useId } from "react"
import { Bookmark, Play, Timer } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { Card } from "@/components/ui/card"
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
      <h1 className="screen-title" tabIndex={-1}>{t("configuration")}</h1>
      <form className="configuration-grid" noValidate onSubmit={event => {
        event.preventDefault()
        if (config && !pending) onStart(config)
      }}>
        <div>
          <ConfigurationFields value={draft} onChange={onChange} t={t} error={validation.error} errorId={id} />
          {validation.error && <p className="field-error" id={id} role="alert">{t(validation.error)}</p>}
        </div>
        <div className="summary-stack">
          <Card className="session-summary">
            <div className="summary-label"><Timer size={19} aria-hidden="true" />{t("total")}</div>
            <output className="summary-value numbers" aria-live="off" data-testid="planned-total"
              aria-label={total === undefined ? t("total") : t("total") + " · " + spokenDuration(total, language)}>
              {total === undefined ? "—" : clockText(total)}
            </output>
            <MotionButton type="submit" className="start-button" size="large" disabled={!config || pending}
              whileTap={reduced ? undefined : { scale: 0.98 }}>
              <Play size={18} fill="currentColor" aria-hidden="true" />{t("start")}
            </MotionButton>
          </Card>
          <Button className="save-button" variant="outline" type="button" disabled={!config || !programsReady || pending}
            onClick={() => { if (config) onSave(config) }}>
            <Bookmark size={18} aria-hidden="true" />{t("saveProgram")}
          </Button>
        </div>
      </form>
    </>
  )
}
