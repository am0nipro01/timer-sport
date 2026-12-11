import type { Configuration } from "./configuration.ts"
import { readConfiguration } from "./configuration.ts"
import { isLanguage } from "./language.ts"
import type { Language } from "./language.ts"

export type Theme = "light" | "dark"
export type Settings = { configuration: Configuration; language: Language; theme: Theme }
type ProgramFields = Configuration & Readonly<{ name: string }>
export type Program = ProgramFields & Readonly<{ id: string; revision: number }>
export type LocalData = {
  settings: Partial<Settings>
  programs: Program[]
  ignored: boolean
}

export const DATABASE_NAME = "jhl"
export const DATABASE_VERSION = 1
export const PROGRAM_NAME_LIMIT = 80
const DATABASE_OPEN_TIMEOUT_MS = 2_000

export class ProgramConflict extends Error {}

export function validProgramName(name: unknown): name is string {
  return typeof name === "string" && name.trim().length > 0 && name.length <= PROGRAM_NAME_LIMIT
}

function readProgram(value: unknown): Program | undefined {
  if (!value || typeof value !== "object") return
  const { id, revision, name } = value as Partial<Program>
  const config = readConfiguration(value)
  if (typeof id === "string" && id.length > 0 && revision !== undefined && Number.isSafeInteger(revision)
    && revision > 0 && validProgramName(name) && config) return { id, revision, name, ...config }
}

const readSetting: { [Key in keyof Settings]: (value: unknown) => Settings[Key] | undefined } = {
  configuration: readConfiguration,
  language: (value: unknown) => isLanguage(value) ? value : undefined,
  theme: (value: unknown) => value === "light" || value === "dark" ? value : undefined,
}

function readRequest<Value>(request: IDBRequest<Value>): Promise<Value> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted"))
  })
}

export function createLocalRepository() {
  let connection: Promise<IDBDatabase> | undefined
  let lastWrite = 0

  function open(): Promise<IDBDatabase> {
    connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
      let expired = false
      function fail(error: unknown) {
        clearTimeout(timeout)
        expired = true
        reject(error)
      }
      const timeout = setTimeout(() => fail(new Error("IndexedDB open timed out")), DATABASE_OPEN_TIMEOUT_MS)
      request.onerror = () => fail(request.error)
      request.onblocked = () => fail(new Error("IndexedDB upgrade blocked"))
      request.onupgradeneeded = event => {
        if (expired) {
          request.transaction?.abort()
        } else if (event.oldVersion < 1) {
          request.result.createObjectStore("settings")
          request.result.createObjectStore("programs", { keyPath: "id" })
        }
      }
      request.onsuccess = () => {
        const database = request.result
        clearTimeout(timeout)
        if (expired) {
          database.close()
          return
        }
        database.onversionchange = () => {
          database.close()
          connection = undefined
        }
        resolve(database)
      }
    }).catch((error: unknown) => {
      connection = undefined
      throw error
    })
    return connection
  }

  return {
    async read(): Promise<LocalData> {
      const database = await open()
      const transaction = database.transaction(["settings", "programs"], "readonly")
      const store = transaction.objectStore("settings")
      const keys = ["configuration", "language", "theme"] as const
      const [configuration, language, theme, rawPrograms] = await Promise.all([
        ...keys.map(key => readRequest(store.get(key))),
        readRequest(transaction.objectStore("programs").getAll()),
      ])
      const readValue = <Key extends keyof Settings>(key: Key, entry: unknown) => readSetting[key](
        entry && typeof entry === "object" && "value" in entry ? entry.value : entry,
      )
      const settings = {
        configuration: readValue("configuration", configuration),
        language: readValue("language", language),
        theme: readValue("theme", theme),
      }
      const rows = Array.isArray(rawPrograms) ? rawPrograms : []
      const programs = rows.map(readProgram).filter((row): row is Program => row !== undefined)
      return {
        settings,
        programs,
        ignored: programs.length < rows.length
          || [configuration, language, theme].some((value, index) => value !== undefined && settings[keys[index]] === undefined),
      }
    },

    async saveSetting<Key extends keyof Settings>(key: Key, data: Settings[Key]): Promise<void> {
      const value = readSetting[key](data)
      if (value === undefined) throw new Error("Invalid setting")
      // Capture intent before opening the database. A delayed write cannot overwrite a later edit.
      const at = lastWrite = Math.max(lastWrite + 0.001, performance.timeOrigin + performance.now())
      const database = await open()
      const transaction = database.transaction("settings", "readwrite")
      const store = transaction.objectStore("settings")
      const current = store.get(key)
      current.onsuccess = () => {
        const previousAt: unknown = current.result?.at
        if (typeof previousAt !== "number" || !Number.isFinite(previousAt) || at >= previousAt) {
          store.put({ value, at }, key)
        }
      }
      await transactionDone(transaction)
    },

    async saveProgram(fields: ProgramFields, observed?: Program): Promise<Program> {
      const name = fields.name.trim()
      const configuration = readConfiguration(fields)
      if (!validProgramName(name) || !configuration) throw new Error("Invalid program")
      const program = {
        ...configuration, name, id: observed?.id ?? crypto.randomUUID(), revision: (observed?.revision ?? 0) + 1,
      }
      const database = await open()
      const transaction = database.transaction("programs", "readwrite")
      const store = transaction.objectStore("programs")
      if (!observed) store.add(program)
      else {
        const current = store.get(program.id)
        current.onsuccess = () => {
          if (readProgram(current.result)?.revision === observed.revision) store.put(program)
          else transaction.abort()
        }
      }
      await transactionDone(transaction).catch((error: unknown) => {
        if (observed && !transaction.error) throw new ProgramConflict()
        throw error
      })
      return program
    },

    async deleteProgram(observed: Program): Promise<void> {
      const database = await open()
      const transaction = database.transaction("programs", "readwrite")
      const store = transaction.objectStore("programs")
      const current = store.get(observed.id)
      current.onsuccess = () => {
        if (readProgram(current.result)?.revision === observed.revision) store.delete(observed.id)
        else transaction.abort()
      }
      await transactionDone(transaction).catch((error: unknown) => {
        if (!transaction.error) throw new ProgramConflict()
        throw error
      })
    },
  }
}
