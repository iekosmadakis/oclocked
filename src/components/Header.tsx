import type { ReactNode } from 'react'
import styles from './Header.module.css'

/**
 * The logo: the O of OClocked cut into four rows, like a planner's rows of cities.
 * The stylesheet shifts each row sideways, as time zones are offset from one another,
 * and lines them up into one O on hover. public/favicon.svg is the same mark, rows shifted.
 */
const ROWS = [
  'M16 5.5A10.5 10.5 0 0 1 24.46 9.78H7.54A10.5 10.5 0 0 1 16 5.5Z',
  'M6.73 11.08H25.27A10.5 10.5 0 0 1 26.48 15.35H5.52A10.5 10.5 0 0 1 6.73 11.08ZM13.55 11.08H18.45A5.5 5.5 0 0 1 21.46 15.35H10.54A5.5 5.5 0 0 1 13.55 11.08Z',
  'M5.52 16.65H26.48A10.5 10.5 0 0 1 25.27 20.92H6.73A10.5 10.5 0 0 1 5.52 16.65ZM10.54 16.65H21.46A5.5 5.5 0 0 1 18.45 20.92H13.55A5.5 5.5 0 0 1 10.54 16.65Z',
  'M7.54 22.23H24.46A10.5 10.5 0 0 1 16 26.5A10.5 10.5 0 0 1 7.54 22.23Z',
]

/** Sticky top bar: logo, then the search and settings passed as children. */
export function Header({ children }: { children: ReactNode }) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <h1 className={styles.brand}>
          <svg className={styles.mark} viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
            <rect width="32" height="32" rx="9" />
            {ROWS.map((d) => (
              <path key={d} d={d} fillRule="evenodd" />
            ))}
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
