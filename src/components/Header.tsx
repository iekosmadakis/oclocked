import type { ReactNode } from 'react'
import styles from './Header.module.css'

/*
 * The logo is the O of OClocked: a ring with the sky's light on it. By day the sun crosses the top
 * of the O, rising on the left at 6 and setting on the right at 6 p.m.; at night the moon makes the
 * same trip, so the logo shows the time of day the app is showing. (Kept to the top half, the dot
 * never sits where a Q's tail would.) Sizes are in a 32-unit box, with the ring as heavy as the
 * wordmark's letters. The app icons (public/favicon.svg and the PNGs) are the same mark on a tile,
 * with the sun at 9 a.m.
 */
const OUTER = 14.8
const INNER = 8.8
const SUN = 4
/** Space between the sun and the ring */
const GAP = 1.7
const MIDDLE = (OUTER + INNER) / 2

const round = (value: number) => Math.round(value * 100) / 100

/** The ring as one path, with a round gap cut around the sun at `angle` (radians clockwise from the top). */
function ringPath(angle: number): string {
  const cut = SUN + GAP
  const [ux, uy] = [Math.sin(angle), -Math.cos(angle)]
  /* Where the edge of the gap crosses a circle of radius r, on either side of the sun */
  const crossings = (r: number) => {
    const along = (r * r - cut * cut + MIDDLE * MIDDLE) / (2 * MIDDLE)
    const across = Math.sqrt(r * r - along * along)
    return [
      `${round(16 + along * ux - across * uy)} ${round(16 + along * uy + across * ux)}`,
      `${round(16 + along * ux + across * uy)} ${round(16 + along * uy - across * ux)}`,
    ]
  }
  const [outer1, outer2] = crossings(OUTER)
  const [inner1, inner2] = crossings(INNER)
  return (
    `M${outer1}A${OUTER} ${OUTER} 0 1 1 ${outer2}A${cut} ${cut} 0 0 0 ${inner2}` +
    `A${INNER} ${INNER} 0 1 0 ${inner1}A${cut} ${cut} 0 0 0 ${outer1}Z`
  )
}

/**
 * Sticky top bar: logo, then the search and settings passed as children.
 * `hours` is the time of day shown (0 to 24), which places the logo's sun or moon.
 */
export function Header({ hours, children }: { hours: number; children: ReactNode }) {
  const day = hours >= 6 && hours < 18
  /* Hours since the sun (or moon) rose on the left; it sets on the right 12 hours later */
  const risen = (hours - (day ? 6 : 18) + 24) % 24
  const angle = (risen / 12 - 0.5) * Math.PI
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <h1 className={styles.brand}>
          {/* The real letter keeps the word's text and spacing; the logo is drawn over it */}
          <span className={styles.o}>
            O
            <svg className={styles.mark} viewBox="0 0 32 32" aria-hidden="true">
              <path className={styles.ring} d={ringPath(angle)} />
              <circle
                className={day ? styles.sun : styles.moon}
                cx={round(16 + MIDDLE * Math.sin(angle))}
                cy={round(16 - MIDDLE * Math.cos(angle))}
                r={SUN}
              />
            </svg>
          </span>
          <span className={styles.wordmark}>Clocked</span>
        </h1>
        {children}
      </div>
    </header>
  )
}
