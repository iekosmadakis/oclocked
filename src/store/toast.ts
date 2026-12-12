export interface Toast {
  id: number
  text: string
}

let current: Toast | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let nextId = 1
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

/** The message shown at the bottom of the screen, if any. */
export const toastStore = {
  get: (): Toast | null => current,
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

/** Shows a short confirmation ("Copied", "Added Tokyo") for a few seconds. */
export function toast(text: string): void {
  current = { id: nextId++, text }
  notify()
  clearTimeout(timer)
  timer = setTimeout(() => {
    current = null
    notify()
  }, 2800)
}
