import { useId, useRef, useState } from "react"
import { Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import DurationPicker from "@/components/smoothui/duration-picker"
import type { DurationUnit } from "@/components/smoothui/duration-picker"
import { clockText, durationSeconds, padDigits, splitSeconds, validateDraft } from "../configuration.ts"
import type { ConfigurationDraft, ConfigurationError, DurationDraft } from "../configuration.ts"
import type { Translate } from "../translations.ts"

const durationMax = 86_399

function toDurationDraft(seconds: number): DurationDraft {
  const duration = splitSeconds(seconds)
  return { hours: padDigits(duration.hours), minutes: padDigits(duration.minutes), seconds: padDigits(duration.seconds) }
}

function DurationRow({ phase, value, onChange, t, errorId }: {
  phase: "work" | "rest"
  value: ConfigurationDraft
  onChange: (value: ConfigurationDraft) => void
  t: Translate
  errorId?: string
}) {
  const current = value[phase]
  const seconds = durationSeconds({ hours: Number(current.hours), minutes: Number(current.minutes), seconds: Number(current.seconds) })
  const minimum = phase === "work" ? 1 : 0
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(seconds)
  const [invalidSegment, setInvalidSegment] = useState<DurationUnit>()
  const title = useRef<HTMLHeadingElement>(null)
  const dialogErrorId = useId()
  const label = t(phase)
  const next = { ...value, [phase]: toDurationDraft(picked) }
  const validation = validateDraft(next)
  const error = invalidSegment ? "durationError"
    : picked < minimum ? "workError"
    : validation.error === "totalError" ? validation.error : undefined

  function setDialogOpen(nextOpen: boolean) {
    if (nextOpen) {
      setPicked(seconds)
      setInvalidSegment(undefined)
    }
    setOpen(nextOpen)
  }

  return (
    <div className="stepper-row" data-duration={phase}>
      <span className="stepper-label">{label}</span>
      <Button variant="ghost" size="icon" className="stepper-minus" aria-label={t("durationLess", { phase: label })}
        disabled={seconds <= minimum} onClick={() => onChange({ ...value, [phase]: toDurationDraft(seconds - 1) })}>
        <Minus size={25} strokeWidth={2.25} aria-hidden="true" />
      </Button>
      <Dialog open={open} onOpenChange={setDialogOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" className="stepper-value numbers" aria-label={t("editDuration", { phase: label })}
            aria-describedby={errorId ? dialogErrorId + "-summary " + errorId : dialogErrorId + "-summary"}>
            <span id={dialogErrorId + "-summary"}>{clockText(seconds)}</span>
          </Button>
        </DialogTrigger>
        <DialogContent aria-describedby={error ? dialogErrorId : undefined}
          onOpenAutoFocus={event => { event.preventDefault(); title.current?.focus({ preventScroll: true }) }}>
          <DialogTitle ref={title} tabIndex={-1}>{label}</DialogTitle>
          <form className="duration-form" onSubmit={event => {
            event.preventDefault()
            event.stopPropagation()
            if (error) return
            onChange(next)
            setOpen(false)
          }}>
            <DurationPicker className="duration-picker" value={picked} max={durationMax} groupLabel={label}
              unitLabel={unit => t(unit)} segmentLabel={unit => t("duration", { phase: label, unit: t(unit) })}
              invalidSegment={invalidSegment} onInvalidSegment={setInvalidSegment}
              onValueChange={seconds => { setPicked(seconds); setInvalidSegment(undefined) }} />
            {error && <p className="field-error" id={dialogErrorId} role="alert">{t(error)}</p>}
            <div className="dialog-actions">
              <DialogClose asChild><Button variant="outline">{t("cancel")}</Button></DialogClose>
              <Button type="submit" disabled={Boolean(error)}>{t("applyDuration")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <Button variant="ghost" size="icon" className="stepper-plus" aria-label={t("durationMore", { phase: label })}
        disabled={seconds >= durationMax} onClick={() => onChange({ ...value, [phase]: toDurationDraft(seconds + 1) })}>
        <Plus size={25} strokeWidth={2.25} aria-hidden="true" />
      </Button>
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
  const series = Number(value.series)
  function setSeries(series: string) { onChange({ ...value, series }) }
  return (
    <div className="config-fields">
      <div className="stepper-block">
        <div className="stepper-row">
          <label htmlFor={fieldId} className="stepper-label">{t("series")}</label>
          <Button variant="ghost" size="icon" className="stepper-minus" aria-label={t("seriesLess")}
            disabled={series <= 1} onClick={() => setSeries(String(series - 1))}>
            <Minus size={25} strokeWidth={2.25} aria-hidden="true" />
          </Button>
          <Input id={fieldId} name="series" className="stepper-value series-input numbers" inputMode="numeric"
            type="text" maxLength={2} autoComplete="off" value={value.series === "" ? "" : series}
            aria-invalid={seriesInvalid || undefined} aria-describedby={seriesInvalid ? errorId : undefined}
            onFocus={event => event.currentTarget.select()}
            onChange={event => {
              if (/^\d{0,2}$/.test(event.currentTarget.value)) setSeries(event.currentTarget.value)
            }} />
          <Button variant="ghost" size="icon" className="stepper-plus" aria-label={t("seriesMore")}
            disabled={series >= 99} onClick={() => setSeries(String(series + 1))}>
            <Plus size={25} strokeWidth={2.25} aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div className="stepper-block">
        <DurationRow phase="work" value={value} onChange={onChange} t={t} errorId={error && !seriesInvalid ? errorId : undefined} />
        <DurationRow phase="rest" value={value} onChange={onChange} t={t}
          errorId={error === "totalError" || error === "durationError" ? errorId : undefined} />
      </div>
    </div>
  )
}
