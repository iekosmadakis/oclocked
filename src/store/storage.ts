/*
 * localStorage throws when the browser blocks storage (privacy settings, sandboxed frames) or it is full.
 * Values that can't be saved are kept in memory instead, so the app still works for the session.
 */
const memory = new Map<string, string>()

/** Reads a stored value; null if missing or storage is unavailable. */
export function readStorage(key: string): string | null {
  if (memory.has(key)) return memory.get(key)!
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Stores a value, falling back to memory if localStorage refuses it. */
export function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
    memory.delete(key)
  } catch {
    memory.set(key, value)
  }
}

/** Removes a stored value. */
export function removeStorage(key: string): void {
  memory.delete(key)
  try {
    localStorage.removeItem(key)
  } catch {
    /* storage unavailable: nothing to remove */
  }
}
