import { defaultCityName } from '../lib/zones.ts'
import { parsePlaceKeys, storedValue } from './store.ts'

/* Favorites used to be bare zone IDs; those keep the city the app showed for them */
export const favoritesStore = storedValue('oclocked-favorites', (raw) => parsePlaceKeys(raw, defaultCityName))

/** Adds a place (by key) to My clocks, or removes it if it's there. */
export function toggleFavorite(key: string): void {
  const keys = favoritesStore.get()
  favoritesStore.set(keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key])
}

/** Adds places (by key) to My clocks, skipping ones already there. */
export function addFavorites(added: readonly string[]): void {
  const keys = favoritesStore.get()
  const fresh = added.filter((k) => !keys.includes(k))
  if (fresh.length) favoritesStore.set([...keys, ...fresh])
}
