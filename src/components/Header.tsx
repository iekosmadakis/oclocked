import type { ReactNode } from 'react'
import styles from './Header.module.css'

/** Sticky top bar: logo, then the search and settings passed as children. */
export function Header({ children }: { children: ReactNode }) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <h1 className={styles.brand}>
          <svg className={styles.mark} viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
            <rect width="32" height="32" rx="9" />
            <circle cx="16" cy="16" r="9.5" />
            <path d="M16 10v6.5h4.5" />
          </svg>
          <span className={styles.wordmark}>
            <span className={styles.o}>O</span>Clocked
          </span>
        </h1>
        {children}
      </div>
    </header>
  )
}
