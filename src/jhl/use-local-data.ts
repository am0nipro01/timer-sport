import { useEffect, useRef, useState } from "react"
import { createLocalRepository, ProgramConflict } from "./local-storage.ts"
import type { LocalData, Program, Settings } from "./local-storage.ts"

export function useLocalData() {
  const [repository] = useState(createLocalRepository)
  const [data, setData] = useState<LocalData>({ settings: {}, programs: [], ignored: false })
  const [ready, setReady] = useState(false)
  const [storageFailed, setStorageFailed] = useState(false)
  const changedSettings = useRef(new Set<keyof Settings>())

  useEffect(() => {
    let active = true
    void repository.read().then(restored => {
      if (!active) return
      setData(current => ({
        ...restored,
        settings: {
          configuration: changedSettings.current.has("configuration") ? current.settings.configuration : restored.settings.configuration,
          language: changedSettings.current.has("language") ? current.settings.language : restored.settings.language,
          theme: changedSettings.current.has("theme") ? current.settings.theme : restored.settings.theme,
        },
      }))
    }).catch(() => {
      if (active) setStorageFailed(true)
    }).finally(() => {
      if (active) setReady(true)
    })
    return () => { active = false }
  }, [repository])

  function saveSetting<Key extends keyof Settings>(key: Key, value: Settings[Key]) {
    changedSettings.current.add(key)
    setData(current => ({ ...current, settings: { ...current.settings, [key]: value } }))
    void repository.saveSetting(key, value).catch(() => setStorageFailed(true))
  }

  async function saveProgram(fields: Omit<Program, "id" | "revision">, observed?: Program) {
    await updatePrograms(async () => {
      const program = await repository.saveProgram(fields, observed)
      setData(current => ({
        ...current,
        programs: [...current.programs.filter(row => row.id !== program.id), program],
      }))
    })
  }

  async function deleteProgram(observed: Program) {
    await updatePrograms(async () => {
      await repository.deleteProgram(observed)
      setData(current => ({ ...current, programs: current.programs.filter(row => row.id !== observed.id) }))
    })
  }

  async function updatePrograms(update: () => Promise<void>) {
    try {
      await update()
    } catch (error) {
      if (error instanceof ProgramConflict) {
        await repository.read().then(({ programs }) => {
          setData(current => ({ ...current, programs }))
        }).catch(() => setStorageFailed(true))
      } else {
        setStorageFailed(true)
      }
      throw error
    }
  }

  return { data, ready, storageFailed, saveSetting, saveProgram, deleteProgram }
}
