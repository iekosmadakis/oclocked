import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import {
  getTimezoneSearchList,
  searchTimezones,
  getTimeInTimezone,
  getTimeDiffHours,
  formatHourDiff,
  regionFromId,
  cityKey,
} from '../utils/timezone'
import { FAVORITES_EVENT } from '../constants'
import { addFavorite, getFavorites } from '../store/FavoritesStore'
import { useClickOutside } from '../hooks/useClickOutside'
import type { TimezoneItem } from '../types/timezone'
import styles from './SearchBar.module.css'

interface SearchBarProps {
  baseTime: Date
  use24h: boolean
  onAddTimezone: (item: TimezoneItem) => void
}

/* City names arrive properly cased ("Port of Spain", "Xi'an"); title-casing them would mangle that */
function tzToItem(id: string, city: string): TimezoneItem {
  return {
    id,
    city,
    region: regionFromId(id),
    popularityRank: 999,
  }
}

const USER_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone

/** Search input with dropdown to add IANA timezones. */
export function SearchBar({ baseTime, use24h, onAddTimezone }: SearchBarProps) {
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [, setFavVersion] = useState(0)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const allTimezones = getTimezoneSearchList()

  useEffect(() => {
    const handler = () => setFavVersion((v) => v + 1)
    window.addEventListener(FAVORITES_EVENT, handler)
    return () => window.removeEventListener(FAVORITES_EVENT, handler)
  }, [])

  useClickOutside(wrapperRef, useCallback(() => setFocused(false), []), focused)

  const results = useMemo(
    () => searchTimezones(query, allTimezones, 20),
    [query, allTimezones]
  )

  const showResults = focused && query.trim().length > 0
  const favSet = new Set(getFavorites())

  const handleAdd = useCallback(
    (id: string, city: string) => {
      addFavorite(cityKey(id, city))
      onAddTimezone(tzToItem(id, city))
      window.dispatchEvent(new Event(FAVORITES_EVENT))
      setQuery('')
    },
    [onAddTimezone]
  )

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <div className={styles.searchBox}>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          placeholder="Search city..."
          className={styles.input}
          aria-label="Search timezones"
          aria-autocomplete="list"
          aria-expanded={showResults}
        />
      </div>
      {showResults && (
        <div className={styles.results} role="listbox">
          {results.length === 0 ? (
            <p className={styles.empty}>No timezones found</p>
          ) : (
            results.map((tz) => {
              const alreadyAdded = favSet.has(cityKey(tz.id, tz.city))
              const diff = getTimeDiffHours(baseTime, tz.id, USER_TZ)
              return (
                <button
                  key={cityKey(tz.id, tz.city)}
                  type="button"
                  role="option"
                  className={styles.row}
                  onClick={() => handleAdd(tz.id, tz.city)}
                  disabled={alreadyAdded}
                >
                  <div className={styles.info}>
                    <span className={styles.city}>{tz.city}</span>
                    <span className={styles.id}>{tz.id}</span>
                  </div>
                  <div className={styles.right}>
                    {diff !== null && (
                      <span className={`${styles.diff} ${diff === 0 ? styles.diffSame : diff > 0 ? styles.diffAhead : styles.diffBehind}`}>
                        {formatHourDiff(diff)}
                      </span>
                    )}
                    <span className={styles.time}>{getTimeInTimezone(baseTime, tz.id, use24h)}</span>
                    {alreadyAdded ? (
                      <span className={styles.added}>Added</span>
                    ) : (
                      <span className={styles.add}>Add</span>
                    )}
                  </div>
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
