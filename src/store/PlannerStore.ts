import { STORAGE_KEYS } from '../constants'
import { cityKey, parseCityKey } from '../utils/timezone'
import { readStorage, writeStorage } from './storage'

/**
 * Returns the planner's cities as city keys ("Asia/Kolkata|Mumbai"). Lists saved before the planner
 * kept the city hold bare zone IDs; those keep the city named in the ID, as the planner showed them.
 */
export function getPlannerCities(): string[] {
  const raw = readStorage(STORAGE_KEYS.planner)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    /* Pre-rename IDs (e.g. Europe/Kiev) saved by older searches map to current names */
    const keys = parsed
      .filter((x): x is string => typeof x === 'string')
      .map((key) => {
        const { id, city } = parseCityKey(key)
        return cityKey(id, city)
      })
    return [...new Set(keys)]
  } catch {
    return []
  }
}

/** Persists the planner's city keys. */
export function savePlannerCities(keys: string[]): void {
  writeStorage(STORAGE_KEYS.planner, JSON.stringify(keys))
}
