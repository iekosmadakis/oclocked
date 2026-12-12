import { useCallback, useEffect, useMemo, useRef } from 'react'
import { placeFromKey, sortPlaces } from '../lib/zones.ts'
import { updateSettings, type ClockOrder } from '../store/settings.ts'
import type { Place } from '../types.ts'
import { ClockGrid, type ClockGridProps } from './ClockGrid.tsx'
import { Icon } from './Icon.tsx'
import styles from './Views.module.css'

const SUGGESTIONS = [
  'Europe/London|London',
  'America/New_York|New York',
  'America/Los_Angeles|Los Angeles',
  'Asia/Tokyo|Tokyo',
  'Asia/Kolkata|Mumbai',
  'Asia/Dubai|Dubai',
  'Asia/Singapore|Singapore',
  'Australia/Sydney|Sydney',
  'Europe/Paris|Paris',
  'America/Sao_Paulo|São Paulo',
].map((key) => placeFromKey(key))

interface MyClocksProps extends Omit<ClockGridProps, 'places' | 'ref'> {
  places: readonly Place[]
  order: ClockOrder
  localZone: string
}

/** The star buttons of the clocks in a grid, in the order shown. */
function starsIn(grid: HTMLElement | null): HTMLButtonElement[] {
  return [...(grid?.querySelectorAll<HTMLButtonElement>('[data-star]') ?? [])]
}

/** The user's own clocks, or a way to start them. */
export function MyClocks({ places, order, localZone, onToggleFavorite, ...grid }: MyClocksProps) {
  const sortTime = order === 'time' ? grid.time : 0
  const sorted = useMemo(() => sortPlaces(places, order, sortTime), [places, order, sortTime])
  const gridRef = useRef<HTMLDivElement>(null)
  const emptyTitle = useRef<HTMLHeadingElement>(null)
  /* Where focus goes once the view updates: a clock's star (by key), the empty view (''), or nowhere */
  const focusNext = useRef<string | null>(null)

  useEffect(() => {
    const target = focusNext.current
    if (target === null) return
    focusNext.current = null
    if (target === '') emptyTitle.current?.focus()
    else starsIn(gridRef.current).find((star) => star.dataset.star === target)?.focus()
  })

  /* Removing a clock takes its focused star away: focus the clock beside it, or the empty view after the last */
  const toggle = useCallback(
    (key: string) => {
      const stars = starsIn(gridRef.current)
      const index = stars.findIndex((star) => star === document.activeElement)
      if (index !== -1 && stars[index].dataset.star === key) {
        const neighbour = stars[index + 1] ?? stars[index - 1]
        if (neighbour) neighbour.focus()
        else focusNext.current = ''
      }
      onToggleFavorite(key)
    },
    [onToggleFavorite]
  )

  /* A suggestion goes once picked: focus the clock it added */
  const addSuggestion = (key: string) => {
    focusNext.current = key
    onToggleFavorite(key)
  }

  if (!places.length) {
    const suggestions = SUGGESTIONS.filter((p) => p.zone !== localZone).slice(0, 8)
    return (
      <div className={styles.empty}>
        <span className={styles.emptyIcon}>
          <Icon name="star" size={26} />
        </span>
        <h2 className={styles.emptyTitle} ref={emptyTitle} tabIndex={-1}>
          Keep the places you care about here
        </h2>
        <p className={styles.emptyText}>
          Search above or star a city in World. Your clocks are saved on this device.
        </p>
        <div className={styles.suggestions}>
          {suggestions.map((p) => (
            <button key={p.key} type="button" className="chip" onClick={() => addSuggestion(p.key)}>
              <Icon name="plus" size={15} />
              {p.name}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <>
      <div className={styles.toolbar}>
        <p className={styles.count}>
          {places.length} {places.length === 1 ? 'clock' : 'clocks'}
        </p>
        <label className={styles.sort}>
          <span>Sort</span>
          <select
            className="field"
            value={order}
            onChange={(e) => updateSettings({ clockOrder: e.target.value as ClockOrder })}
          >
            <option value="time">By time</option>
            <option value="name">By name</option>
            <option value="added">Order added</option>
          </select>
        </label>
      </div>
      <ClockGrid places={sorted} {...grid} onToggleFavorite={toggle} ref={gridRef} />
    </>
  )
}
