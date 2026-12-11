import { useId, useRef, useState } from "react"
import { ArrowUpRight, Bookmark, Ellipsis, Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { clockText, durationSeconds, toDraft, validateDraft } from "../configuration.ts"
import type { Configuration } from "../configuration.ts"
import type { Language } from "../language.ts"
import { PROGRAM_NAME_LIMIT, ProgramConflict, validProgramName } from "../local-storage.ts"
import type { Program } from "../local-storage.ts"
import type { MessageKey, Translate } from "../translations.ts"
import { ConfigurationFields } from "./configuration-fields.tsx"

export type ProgramEditor = { mode: "save" | "create"; config: Configuration }
  | { mode: "rename" | "edit"; program: Program }

function summaryParts(config: Configuration, t: Translate) {
  return {
    series: t(config.series === 1 ? "seriesOne" : "seriesCount", { count: config.series }),
    work: clockText(durationSeconds(config.work)),
    rest: clockText(durationSeconds(config.rest)),
  }
}

export function ProgramsScreen({ programs, ready, language, t, onNew, onLoad, onEdit, onDelete }: {
  programs: readonly Program[]
  ready: boolean
  language: Language
  t: Translate
  onNew: () => void
  onLoad: (program: Program) => void
  onEdit: (mode: "rename" | "edit", program: Program) => void
  onDelete: (program: Program) => void
}) {
  const sorted = [...programs].sort((a, b) => a.name.localeCompare(b.name, language))
  return (
    <>
      <div className="programs-heading">
        <h1 className="screen-title" tabIndex={-1}>{t("programs")}</h1>
        {programs.length > 0 && <Button onClick={onNew} disabled={!ready}>
          <Plus size={18} aria-hidden="true" />{t("createProgram")}
        </Button>}
      </div>
      {ready && !programs.length && <Card className="empty-programs">
        <div className="empty-icon"><Bookmark size={27} aria-hidden="true" /></div>
        <h2>{t("emptyTitle")}</h2>
        <p>{t("emptyDescription")}</p>
        <Button size="large" onClick={onNew}><Plus size={18} aria-hidden="true" />{t("createProgram")}</Button>
      </Card>}
      {programs.length > 0 && <ul className="programs-list">
        {sorted.map(program => {
          const parts = summaryParts(program, t)
          return (
            <li key={program.id}>
              <Card className="program-card">
                <div className="program-info">
                  <div className="program-icon"><Bookmark size={19} aria-hidden="true" /></div>
                  <div className="min-w-0">
                    <h2>{program.name}</h2>
                    <p className="numbers">{t("programSummary", parts)}</p>
                  </div>
                </div>
                <div className="program-actions">
                  <Button variant="outline" aria-label={t("loadNamed", { name: program.name })} onClick={() => onLoad(program)}>
                    {t("load")}<ArrowUpRight size={16} aria-hidden="true" />
                  </Button>
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={t("programActions", { name: program.name })}>
                        <Ellipsis size={21} aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => onEdit("rename", program)}><Pencil size={16} aria-hidden="true" />{t("rename")}</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onEdit("edit", program)}><SlidersHorizontal size={16} aria-hidden="true" />{t("edit")}</DropdownMenuItem>
                      <DropdownMenuItem className="text-error" onSelect={() => onDelete(program)}><Trash2 size={16} aria-hidden="true" />{t("delete")}</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </Card>
            </li>
          )
        })}
      </ul>}
    </>
  )
}

export function ProgramDialog({ editor, t, onSave, onClose, restoreFocus }: {
  editor: ProgramEditor
  t: Translate
  onSave: (fields: Omit<Program, "id" | "revision">, observed?: Program) => Promise<void>
  onClose: () => void
  restoreFocus: (event: Event) => void
}) {
  const observed = "program" in editor ? editor.program : undefined
  const config = "config" in editor ? editor.config : editor.program
  const [name, setName] = useState(observed?.name ?? "")
  const [draft, setDraft] = useState(() => toDraft(config))
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<MessageKey>()
  const busy = useRef(false)
  const id = useId()
  const title = { create: "createProgram", save: "saveProgram", edit: "editProgram", rename: "renameProgram" } as const
  const showFields = editor.mode === "create" || editor.mode === "edit"
  const validation = validateDraft(draft)
  const nameInvalid = submitted && !validProgramName(name.trim())

  async function save() {
    setSubmitted(true)
    const valid = validation.config
    if (busy.current || !valid || !validProgramName(name.trim())) return
    busy.current = true
    setSaving(true)
    setFailure(undefined)
    try {
      await onSave({ ...valid, name: name.trim() }, observed)
      onClose()
    } catch (error) {
      setFailure(error instanceof ProgramConflict ? "programConflict" : "programWriteError")
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy.current) onClose() }}>
      <DialogContent onCloseAutoFocus={restoreFocus}>
        <DialogTitle>{t(title[editor.mode])}</DialogTitle>
        <DialogDescription className="dialog-description numbers">
          {t("programSummary", summaryParts(validation.config ?? config, t))}
        </DialogDescription>
        <form className="program-form" noValidate onSubmit={event => { event.preventDefault(); void save() }}>
          <div className="grid gap-1.5">
            <label htmlFor={id} className="font-semibold">{t("programName")}</label>
            <Input id={id} value={name} onChange={event => setName(event.currentTarget.value)}
              maxLength={PROGRAM_NAME_LIMIT} aria-invalid={nameInvalid || undefined}
              aria-describedby={nameInvalid ? id + "-name-error" : undefined} />
            {nameInvalid && <p id={id + "-name-error"} className="field-error" role="alert">{t("programNameError")}</p>}
          </div>
          {showFields && <ConfigurationFields value={draft} onChange={setDraft} t={t} error={validation.error} errorId={id + "-config-error"} />}
          {validation.error && <p id={id + "-config-error"} className="field-error" role="alert">{t(validation.error)}</p>}
          {failure && <p className="field-error" role="alert">{t(failure)}</p>}
          <div className="dialog-actions">
            <DialogClose asChild><Button variant="outline" disabled={saving}>{t("cancel")}</Button></DialogClose>
            <Button type="submit" disabled={saving}>{t("save")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function DeleteProgramDialog({ program, t, onDelete, onClose, restoreFocus }: {
  program: Program
  t: Translate
  onDelete: (program: Program) => Promise<void>
  onClose: () => void
  restoreFocus: (event: Event) => void
}) {
  const [failure, setFailure] = useState<MessageKey>()
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)
  async function remove() {
    if (busy.current) return
    busy.current = true
    setSaving(true)
    setFailure(undefined)
    try {
      await onDelete(program)
      onClose()
    } catch (error) {
      setFailure(error instanceof ProgramConflict ? "programConflict" : "programWriteError")
    } finally {
      busy.current = false
      setSaving(false)
    }
  }
  return (
    <AlertDialog open onOpenChange={open => { if (!open && !busy.current) onClose() }}>
      <AlertDialogContent onCloseAutoFocus={restoreFocus}>
        <AlertDialogTitle>{t("deleteProgram")}</AlertDialogTitle>
        <AlertDialogDescription>{t("deleteDescription", { name: program.name })}</AlertDialogDescription>
        {failure && <p className="field-error" role="alert">{t(failure)}</p>}
        <div className="dialog-actions">
          <AlertDialogCancel disabled={saving}>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction disabled={saving} onClick={event => { event.preventDefault(); void remove() }}>
            {t("delete")}
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
