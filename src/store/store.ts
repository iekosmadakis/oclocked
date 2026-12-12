import { parsePlaceKey, placeKey } from '../lib/zones.ts'
import { readStorage, writeStorage } from './storage.ts'

export interface Store<T> {
  get(): T
  set(value: T): void
  subscribe(listener: () => void): () => void
}

/**
 * A JSON value kept in localStorage, shared by every component that reads it and kept in step with
 * other tabs. `parse` turns the stored text (null when absent) into a valid value.
 */
export function storedValue<T>(key: string, parse: (raw: string | null) => T): Store<T> {
  let cache: { raw: string | null; value: T } | null = null
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())
  /* Another tab saved it; a null key means that tab cleared storage */
  const onStorage = (e: StorageEvent) => {
    if (e.key === key || e.key === null) notify()
  }
  return {
    get() {
      const raw = readStorage(key)
      if (!cache || cache.raw !== raw) cache = { raw, value: parse(raw) }
      return cache.value
    },
    set(value) {
      writeStorage(key, JSON.stringify(value))
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1) window.addEventListener('storage', onStorage)
      return () => {
        listeners.delete(listener)
        if (!listeners.size) window.removeEventListener('storage', onStorage)
      }
    },
  }
}

/**
 * Reads a saved list of place keys. Zones saved under a former name map to the current one, and bare
 * zone IDs (saved before keys carried the city) get the name defaultName picks.
 */
export function parsePlaceKeys(raw: string | null, defaultName?: (zone: string) => string): string[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const keys = parsed
      .filter((x): x is string => typeof x === 'string')
      .map((key) => {
        const { zone, name } = parsePlaceKey(key, defaultName)
        return placeKey(zone, name)
      })
    return [...new Set(keys)]
  } catch {
    return []
  }
}
