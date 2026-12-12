import { useStore } from '../hooks/useStore.ts'
import { toastStore } from '../store/toast.ts'
import styles from './Toaster.module.css'

/** Live region for short confirmations; screen readers announce each one. */
export function Toaster() {
  const toast = useStore(toastStore)
  return (
    <div className={styles.region} role="status" aria-live="polite">
      {toast && (
        <p key={toast.id} className={styles.toast}>
          {toast.text}
        </p>
      )}
    </div>
  )
}
