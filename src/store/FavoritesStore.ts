import { STORAGE_KEYS, LEGACY_STORAGE_KEYS } from '../constants'
import { ALL_LOOKUP } from '../data/popularTimezones'
import { cityFromId, cityKey, parseCityKey } from '../utils/timezone'
import { readStorage, writeStorage, removeStorage } from './storage'

let migrated = false

/** Moves favorites saved under the legacy key to the current key (one-time; never overwrites). */
function migrateFromLegacy(): void {
  if (migrated) return
  migrated = true
  const legacy = readStorage(LEGACY_STORAGE_KEYS.favorites)
  if (legacy === null) return
  if (readStorage(STORAGE_KEYS.favorites) === null) writeStorage(STORAGE_KEYS.favorites, legacy)
  removeStorage(LEGACY_STORAGE_KEYS.favorites)
}

/* Favorites used to be bare zone IDs; keep showing the city the Favorites tab showed for them */
function defaultCity(id: string): string {
  return ALL_LOOKUP.get(id)?.city ?? cityFromId(id)
}

/** Returns the favorited cities as city keys ("Europe/Madrid|Barcelona"), in the order added. */
export function getFavorites(): string[] {
  migrateFromLegacy()
  const raw = readStorage(STORAGE_KEYS.favorites)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    /* Pre-rename IDs (e.g. Europe/Kiev) saved by older versions map to current names */
    const keys = parsed
      .filter((x): x is string => typeof x === 'string')
      .map((key) => {
        const { id, city } = parseCityKey(key, defaultCity)
        return cityKey(id, city)
      })
    return [...new Set(keys)]
  } catch {
    return []
  }
}

function saveFavorites(keys: string[]): void {
  writeStorage(STORAGE_KEYS.favorites, JSON.stringify(keys))
}

/** Adds a city (by city key) to favorites. */
export function addFavorite(key: string): void {
  const favs = getFavorites()
  if (!favs.includes(key)) saveFavorites([...favs, key])
}

/** Adds or removes a city (by city key). */
export function toggleFavorite(key: string): void {
  const favs = getFavorites()
  saveFavorites(favs.includes(key) ? favs.filter((f) => f !== key) : [...favs, key])
}
