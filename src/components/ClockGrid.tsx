import { useMemo, type Ref } from 'react'
import { zonedTime } from '../lib/time.ts'
import type { Place } from '../types.ts'
import { ClockCard } from './ClockCard.tsx'
import styles from './Views.module.css'

export interface ClockGridProps {
  places: readonly Place[]
  favorites: ReadonlySet<string>
  time: number
  refZone: string
  use24h: boolean
  workStart: number
  workEnd: number
  onToggleFavorite: (key: string) => void
  ref?: Ref<HTMLDivElement>
}

export function ClockGrid({ places, favorites, refZone, ref, ...card }: ClockGridProps) {
  /* The reference clock is the same for every card, so it's read once here */
  const refTime = useMemo(() => zonedTime(new Date(card.time), refZone), [card.time, refZone])
  return (
    <div className={styles.grid} ref={ref}>
      {places.map((place) => (
        <ClockCard key={place.key} place={place} favorite={favorites.has(place.key)} refTime={refTime} {...card} />
      ))}
    </div>
  )
}
