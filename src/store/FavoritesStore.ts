import { STORAGE_KEYS, LEGACY_STORAGE_KEYS } from '../constants'
import { canonicalTimezoneId } from '../utils/timezone'

let migrated = false

/** Migrates data from legacy key to current key (one-time). */
function migrateFromLegacy(): void {
  if (migrated) return
  migrated = true
  try {
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEYS.favorites)
    if (legacy) {
      localStorage.setItem(STORAGE_KEYS.favorites, legacy)
      localStorage.removeItem(LEGACY_STORAGE_KEYS.favorites)
    }
  } catch {
    /* ignore */
  }
}

/** Returns the list of favorited timezone IDs from localStorage. */
export function getFavorites(): string[] {
  try {
    migrateFromLegacy()
    const raw = localStorage.getItem(STORAGE_KEYS.favorites)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    /* Pre-rename IDs (e.g. Europe/Kiev) saved by older searches map to current names */
    return [...new Set(parsed.filter((x): x is string => typeof x === 'string').map(canonicalTimezoneId))]
  } catch {
    return []
  }
}

/** Adds a timezone ID to favorites. */
export function addFavorite(id: string): void {
  const favs = getFavorites()
  if (!favs.includes(id)) {
    localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify([...favs, id]))
  }
}

function removeFavorite(id: string): void {
  const favs = getFavorites().filter((f) => f !== id)
  localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favs))
}

function isFavorite(id: string): boolean {
  return getFavorites().includes(id)
}

/** Toggles a timezone ID in favorites. */
export function toggleFavorite(id: string): void {
  if (isFavorite(id)) removeFavorite(id)
  else addFavorite(id)
}
