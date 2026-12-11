import { useEffect, useRef, useState } from "react"
import { LoaderCircle } from "lucide-react"
import { motion, MotionConfig, useReducedMotion } from "motion/react"
import { Button } from "@/components/ui/button"
import { syncAndroidTheme } from "./app-timer/create-client.ts"
import { asTimerConfig, defaultConfiguration, toDraft, validateDraft } from "./jhl/configuration.ts"
import type { Configuration, ConfigurationDraft } from "./jhl/configuration.ts"
import type { Program, Theme } from "./jhl/local-storage.ts"
import { translator } from "./jhl/translations.ts"
import { useLocalData } from "./jhl/use-local-data.ts"
import { useTimer } from "./jhl/use-timer.ts"
import { ConfigurationScreen } from "./jhl/ui/configuration-screen.tsx"
import { Header } from "./jhl/ui/header.tsx"
import { DeleteProgramDialog, ProgramDialog, ProgramsScreen } from "./jhl/ui/programs-screen.tsx"
import type { ProgramEditor } from "./jhl/ui/programs-screen.tsx"
import { WorkoutScreen } from "./jhl/ui/workout-screen.tsx"

const colorPreference = "(prefers-color-scheme: dark)"

function systemTheme(): Theme {
  return typeof window !== "undefined" && window.matchMedia(colorPreference).matches ? "dark" : "light"
}

export function App() {
  const local = useLocalData()
  const language = local.data.settings.language ?? "fr"
  const t = translator(language)
  const [preferredTheme, setPreferredTheme] = useState(systemTheme)
  const theme = local.data.settings.theme ?? preferredTheme
  const timer = useTimer(language, local.ready || local.data.settings.language !== undefined)
  const reduced = useReducedMotion()

  const [page, setPage] = useState<"configuration" | "programs">("configuration")
  const [dismissedSession, setDismissedSession] = useState<string>()
  const [editedDraft, setEditedDraft] = useState<ConfigurationDraft>()
  const [editor, setEditor] = useState<ProgramEditor>()
  const [deletion, setDeletion] = useState<Program>()
  const opener = useRef<HTMLElement | null>(null)
  const main = useRef<HTMLElement>(null)

  const state = timer.view?.state
  const status = state?.snapshot.status
  const sessionKey = state?.authority + ":" + state?.snapshot.sessionId
  const training = state && (state.snapshot.deadlineMs !== null || status === "paused"
    || (status === "finished" && dismissedSession !== sessionKey))
  const screen = training ? "workout" : page
  const lastScreen = useRef(screen)
  const draft = editedDraft ?? toDraft(local.data.settings.configuration ?? defaultConfiguration)
  const audioError = timer.error === "audioUnavailable" || timer.error === "audioTimeout"

  useEffect(() => {
    const preference = window.matchMedia(colorPreference)
    const update = () => setPreferredTheme(preference.matches ? "dark" : "light")
    preference.addEventListener("change", update)
    return () => preference.removeEventListener("change", update)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#101620" : "#f2f5f8")
    void syncAndroidTheme(theme === "dark").catch(() => undefined)
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = language
    document.querySelector('meta[name="description"]')?.setAttribute("content", translator(language)("description"))
  }, [language])

  useEffect(() => {
    if (lastScreen.current !== screen) main.current?.querySelector("h1")?.focus({ preventScroll: true })
    lastScreen.current = screen
  }, [screen])

  function updateDraft(value: ConfigurationDraft) {
    setEditedDraft(value)
    const { config } = validateDraft(value)
    if (config) local.saveSetting("configuration", config)
  }

  function start(config: Configuration) {
    if (!state) return
    local.saveSetting("configuration", config)
    void timer.send({
      type: "start",
      authority: state.authority,
      sessionId: state.snapshot.sessionId,
      observedRevision: state.snapshot.revision,
      config: asTimerConfig(config),
    })
  }

  function retryAudio() {
    if (!state) return
    if (state.snapshot.status === "paused") {
      void timer.send({ type: "resume", authority: state.authority, sessionId: state.snapshot.sessionId })
    } else {
      const { config } = validateDraft(draft)
      if (config) start(config)
    }
  }

  function openEditor(next: ProgramEditor) {
    opener.current = document.activeElement as HTMLElement | null
    setEditor(next)
  }

  function restoreFocus(event: Event) {
    event.preventDefault()
    const previous = opener.current
    window.requestAnimationFrame(() => {
      if (previous?.isConnected && !previous.closest('[role="menu"]')) previous.focus({ preventScroll: true })
      else main.current?.querySelector("h1")?.focus({ preventScroll: true })
    })
  }

  function navigate(target: "configuration" | "programs") {
    setPage(target)
    window.scrollTo(0, 0)
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <Header screen={screen} language={language} theme={theme} t={t}
          onTheme={() => local.saveSetting("theme", theme === "dark" ? "light" : "dark")}
          onLanguage={value => local.saveSetting("language", value)}
          onNavigate={() => navigate(page === "configuration" ? "programs" : "configuration")} />
        <main className={"main-content screen-" + screen} ref={main}>
          <motion.div key={screen} className="screen"
            initial={reduced ? false : { opacity: 0.9, y: 5 }}
            animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
            {screen === "configuration" && (
              <ConfigurationScreen draft={draft} onChange={updateDraft} onStart={start} programsReady={local.ready}
                onSave={config => openEditor({ mode: "save", config })} pending={!state || timer.pending !== undefined}
                language={language} t={t} />
            )}
            {screen === "programs" && (
              <ProgramsScreen programs={local.data.programs} ready={local.ready} language={language} t={t}
                onNew={() => openEditor({
                  mode: "create", config: validateDraft(draft).config ?? local.data.settings.configuration ?? defaultConfiguration,
                })}
                onLoad={program => { updateDraft(toDraft(program)); navigate("configuration") }}
                onEdit={(mode, program) => openEditor({ mode, program })}
                onDelete={program => {
                  opener.current = document.activeElement as HTMLElement | null
                  setDeletion(program)
                }} />
            )}
            {screen === "workout" && timer.view && (
              <WorkoutScreen key={sessionKey} view={timer.view} t={t} pending={timer.pending !== undefined}
                onCommand={request => { void timer.send(request) }}
                onBack={() => { setDismissedSession(sessionKey); navigate("configuration") }} />
            )}
          </motion.div>
          <div className="feedback">
            {(timer.audioPending || timer.pending === "start" || (!state && !timer.error)) && (
              <div className="notice">
                <span role="status"><LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
                  {t(timer.audioPending ? "audioLoading" : timer.pending === "start" ? "starting" : "connecting")}</span>
                {timer.audioPending && <Button variant="outline" onClick={timer.cancelAudio}>{t("cancel")}</Button>}
              </div>
            )}
            {timer.error && (
              <div className="notice notice-error">
                <p role="alert">{t(timer.error)}</p>
                {(audioError || !state) && <Button variant="outline" disabled={timer.pending !== undefined}
                  onClick={audioError ? retryAudio : timer.reconnect}>{t("retry")}</Button>}
              </div>
            )}
            {timer.languageFailed && <p className="notice notice-error" role="status">{t("nativeLanguageError")}</p>}
            {local.storageFailed && <p className="notice notice-error" role="status">{t("storageError")}</p>}
            {local.data.ignored && <p className="notice" role="status">{t("dataIgnored")}</p>}
          </div>
        </main>
        {editor && (
          <ProgramDialog editor={editor} t={t} onSave={local.saveProgram} onClose={() => setEditor(undefined)} restoreFocus={restoreFocus} />
        )}
        {deletion && (
          <DeleteProgramDialog program={deletion} t={t} onDelete={local.deleteProgram}
            onClose={() => setDeletion(undefined)} restoreFocus={restoreFocus} />
        )}
      </div>
    </MotionConfig>
  )
}
