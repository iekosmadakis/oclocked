import { useSyncExternalStore } from 'react'

/** Subscribes a component to a store; it re-renders when the store's value changes. */
export function useStore<T>(store: { get(): T; subscribe(listener: () => void): () => void }): T {
  return useSyncExternalStore(store.subscribe, store.get)
}
