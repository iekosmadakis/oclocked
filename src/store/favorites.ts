import { parsePlaceKeys, storedValue } from './store.ts'

/** The places in My clocks, by key, in the order they were added. */
export const favoritesStore = storedValue('oclocked-favorites', parsePlaceKeys)

/** Adds a place (by key) to My clocks, or removes it if it's there. */
export function toggleFavorite(key: string): void {
  const keys = favoritesStore.get()
  favoritesStore.set(keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key])
}
