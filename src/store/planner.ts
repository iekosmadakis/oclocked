import { MAX_PLANNER_PLACES } from '../lib/meeting.ts'
import { parsePlaceKeys, storedValue } from './store.ts'

/** The planner's places, by key, top to bottom. */
export const plannerStore = storedValue('oclocked-planner', parsePlaceKeys)

/** Adds places (by key) to the planner, up to its limit, skipping ones already there. */
export function addToPlanner(added: readonly string[]): void {
  const keys = plannerStore.get()
  const next = [...keys, ...added.filter((k) => !keys.includes(k))].slice(0, MAX_PLANNER_PLACES)
  if (next.length !== keys.length) plannerStore.set(next)
}

export function removeFromPlanner(key: string): void {
  plannerStore.set(plannerStore.get().filter((k) => k !== key))
}
