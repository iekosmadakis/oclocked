import { useMemo, useState } from 'react'
import { isValidZone } from '../lib/time.ts'
import { CITIES, sortPlaces, type PlaceOrder } from '../lib/zones.ts'
import type { Region } from '../types.ts'
import { ClockGrid, type ClockGridProps } from './ClockGrid.tsx'
import styles from './Views.module.css'

const REGIONS: Exclude<Region, 'Other'>[] = ['Europe', 'Americas', 'Asia', 'Africa', 'Oceania']

/* Cities whose zone this browser doesn't know are left out rather than shown without a time */
const KNOWN_CITIES = CITIES.filter((c) => isValidZone(c.zone))

/** Every city in the app, by region. */
export function World(grid: Omit<ClockGridProps, 'places'>) {
  const [region, setRegion] = useState<Region | 'all'>('all')
  const [order, setOrder] = useState<PlaceOrder>('population')
  const sortTime = order === 'time' ? grid.time : 0

  const sections = useMemo(
    () =>
      (region === 'all' ? REGIONS : [region]).map((r) => ({
        region: r,
        places: sortPlaces(KNOWN_CITIES.filter((c) => c.region === r), order, sortTime),
      })),
    [region, order, sortTime]
  )

  return (
    <>
      <div className={styles.toolbar}>
        <div className={styles.regions} role="group" aria-label="Region">
          {(['all', ...REGIONS] as const).map((r) => (
            <button key={r} type="button" className="chip" aria-pressed={region === r} onClick={() => setRegion(r)}>
              {r === 'all' ? 'All regions' : r}
            </button>
          ))}
        </div>
        <label className={styles.sort}>
          <span>Sort</span>
          <select className="field" value={order} onChange={(e) => setOrder(e.target.value as PlaceOrder)}>
            <option value="population">By size</option>
            <option value="name">By name</option>
            <option value="time">By time</option>
          </select>
        </label>
      </div>
      {sections.map(({ region: r, places }) => (
        <section key={r} className={styles.section} aria-labelledby={`region-${r}`}>
          <div className={styles.sectionHead}>
            <h2 id={`region-${r}`} className={styles.sectionTitle}>
              {r}
            </h2>
            <span className={styles.sectionCount}>
              {places.length} {places.length === 1 ? 'city' : 'cities'}
            </span>
          </div>
          <ClockGrid places={places} {...grid} />
        </section>
      ))}
    </>
  )
}
