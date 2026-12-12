import type { Ref } from 'react'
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

export function ClockGrid({ places, favorites, ref, ...card }: ClockGridProps) {
  return (
    <div className={styles.grid} ref={ref}>
      {places.map((place) => (
        <ClockCard key={place.key} place={place} favorite={favorites.has(place.key)} {...card} />
      ))}
    </div>
  )
}
