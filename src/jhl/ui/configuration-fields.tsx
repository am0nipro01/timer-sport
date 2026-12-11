import { useId, useRef } from "react"
import type { KeyboardEvent } from "react"
import { Layers3, Minus, Plus, TimerReset, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { durationLimits, durationUnits, padDigits } from "../configuration.ts"
import type { ConfigurationDraft, ConfigurationError, DurationDraft } from "../configuration.ts"
import type { Translate } from "../translations.ts"

const short = { hours: "hoursShort", minutes: "minutesShort", seconds: "secondsShort" } as const

function DurationFields({ phase, labelId, value, onChange, t, errors }: {
  phase: "work" | "rest"
  labelId: string
  value: DurationDraft
  onChange: (value: DurationDraft) => void
  t: Translate
  errors: { error?: ConfigurationError; id: string }
}) {
  const fields = useRef<(HTMLInputElement | null)[]>([])

  function onKey(event: KeyboardEvent<HTMLInputElement>, index: number) {
    const unit = durationUnits[index]
    const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
    const next = fields.current[index + direction]
    if (direction && next && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      const field = event.currentTarget
      const atEdge = direction === 1 ? field.selectionEnd === field.value.length : field.selectionStart === 0
      if (atEdge) {
        event.preventDefault()
        next.focus()
      }
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault()
      const delta = event.key === "ArrowUp" ? 1 : -1
      const adjusted = Math.min(durationLimits[unit], Math.max(0, Number(value[unit]) + delta))
      onChange({ ...value, [unit]: padDigits(adjusted) })
    }
  }

  return (
    <div role="group" aria-labelledby={labelId} className="duration-fields">
      {durationUnits.map((unit, index) => {
        const invalid = (errors.error === "durationError" && (!value[unit] || Number(value[unit]) > durationLimits[unit]))
          || (errors.error === "workError" && phase === "work")
        return (
          <div className="duration-segment" key={unit}>
            {index > 0 && <span className="duration-colon" aria-hidden="true">:</span>}
            <Input ref={node => { fields.current[index] = node }}
              name={phase + "-" + unit} className="duration-input numbers"
              type="text" inputMode="numeric" autoComplete="off" maxLength={2}
              aria-label={t("duration", { phase: t(phase), unit: t(unit) })}
              aria-invalid={invalid || undefined} aria-describedby={invalid ? errors.id : undefined}
              value={value[unit]} onFocus={event => event.currentTarget.select()}
              onBlur={() => {
                if (value[unit].length === 1) onChange({ ...value, [unit]: padDigits(Number(value[unit])) })
              }}
              onKeyDown={event => onKey(event, index)}
              onChange={event => {
                const text = event.currentTarget.value
                if (/^\d{0,2}$/.test(text)) onChange({ ...value, [unit]: text })
              }} />
            <span className="duration-unit" aria-hidden="true">{t(short[unit])}</span>
          </div>
        )
      })}
    </div>
  )
}

export function ConfigurationFields({ value, onChange, t, error, errorId }: {
  value: ConfigurationDraft
  onChange: (value: ConfigurationDraft) => void
  t: Translate
  error?: ConfigurationError
  errorId: string
}) {
  const fieldId = useId()
  const seriesInvalid = error === "seriesError"
  function setSeries(series: string) { onChange({ ...value, series }) }
  return (
    <div className="config-fields">
      <Card className="config-row series-row">
        <div className="field-label">
          <div className="field-icon series-icon"><Layers3 size={19} aria-hidden="true" /></div>
          <div>
            <label htmlFor={fieldId} className="field-title">{t("series")}</label>
            <div className="field-help">{t("seriesRange")}</div>
          </div>
        </div>
        <div className="series-stepper">
          <Button variant="outline" size="icon" aria-label={t("seriesLess")}
            disabled={Number(value.series) <= 1} onClick={() => setSeries(padDigits(Math.max(1, Number(value.series) - 1)))}>
            <Minus size={17} aria-hidden="true" />
          </Button>
          <Input id={fieldId} name="series" className="series-input numbers" inputMode="numeric"
            type="text" maxLength={2} autoComplete="off" value={value.series}
            aria-invalid={seriesInvalid || undefined} aria-describedby={seriesInvalid ? errorId : undefined}
            onFocus={event => event.currentTarget.select()}
            onBlur={() => { if (value.series.length === 1) setSeries(padDigits(Number(value.series))) }}
            onChange={event => {
              if (/^\d{0,2}$/.test(event.currentTarget.value)) setSeries(event.currentTarget.value)
            }} />
          <Button variant="outline" size="icon" aria-label={t("seriesMore")}
            disabled={Number(value.series) >= 99} onClick={() => setSeries(padDigits(Math.min(99, Number(value.series) + 1)))}>
            <Plus size={17} aria-hidden="true" />
          </Button>
        </div>
      </Card>
      {(["work", "rest"] as const).map(phase => (
        <Card className="config-row" key={phase}>
          <div className="field-label">
            <div className={"field-icon " + phase + "-icon"}>
              {phase === "work" ? <Zap size={19} aria-hidden="true" /> : <TimerReset size={19} aria-hidden="true" />}
            </div>
            <span id={fieldId + phase} className="field-title">{t(phase)}</span>
          </div>
          <DurationFields phase={phase} labelId={fieldId + phase}
            value={value[phase]} onChange={duration => onChange({ ...value, [phase]: duration })}
            t={t} errors={{ error, id: errorId }} />
        </Card>
      ))}
    </div>
  )
}
