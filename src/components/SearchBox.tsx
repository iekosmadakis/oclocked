import { useCallback, useId, useMemo, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { useDismiss } from '../hooks/useDismiss.ts'
import { formatDiff, formatTime, zonedTime } from '../lib/time.ts'
import { placeSubtitle, prepareSearch, searchPlaces } from '../lib/zones.ts'
import type { Place } from '../types.ts'
import { Icon } from './Icon.tsx'
import styles from './SearchBox.module.css'

interface SearchBoxProps {
  label: string
  placeholder: string
  /** Instant the results show times for, as epoch ms. */
  time: number
  /** Zone the results' differences are measured from. */
  refZone: string
  use24h: boolean
  isAdded: (key: string) => boolean
  onPick: (place: Place) => void
  /** Shown but unavailable. The box stays focusable, so filling it up doesn't throw out the focus it had. */
  disabled?: boolean
  inputRef?: Ref<HTMLInputElement>
  /** Key that focuses the box, shown as a hint while it's empty. */
  shortcut?: string
  /** The header's box opens its results across the screen on phones. */
  inHeader?: boolean
}

/** Search field with a keyboard-navigable list of places (combobox). */
export function SearchBox({
  label,
  placeholder,
  time,
  refZone,
  use24h,
  isAdded,
  onPick,
  disabled = false,
  inputRef,
  shortcut,
  inHeader = false,
}: SearchBoxProps) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const results = useMemo(() => searchPlaces(query, 12), [query])
  const visible = open && query.trim() !== ''
  useDismiss(wrapperRef, visible, useCallback(() => setOpen(false), []))

  const pick = (place: Place) => {
    if (disabled || isAdded(place.key)) return
    onPick(place)
    setQuery('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!results.length) return
      e.preventDefault()
      setOpen(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (i + step + results.length) % results.length)
    } else if (e.key === 'Enter') {
      if (visible && results[active]) {
        e.preventDefault()
        pick(results[active])
      }
    } else if (e.key === 'Escape') {
      if (query) setQuery('')
      else e.currentTarget.blur()
    }
  }

  const date = new Date(time)
  const ref = zonedTime(date, refZone)
  const listId = `${id}-results`

  return (
    <div className={`${styles.search} ${inHeader ? styles.inHeader : ''}`} ref={wrapperRef}>
      <Icon name="search" />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label={label}
        aria-expanded={visible}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={visible && results[active] ? `${id}-${active}` : undefined}
        className={styles.input}
        placeholder={placeholder}
        value={query}
        readOnly={disabled}
        aria-disabled={disabled || undefined}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => {
          setOpen(true)
          prepareSearch()
        }}
        onKeyDown={onKeyDown}
      />
      {query ? (
        <button
          type="button"
          className={styles.clear}
          aria-label="Clear search"
          onClick={() => setQuery('')}
        >
          <Icon name="close" size={16} />
        </button>
      ) : (
        shortcut && !disabled && <kbd className={`kbd ${styles.shortcut}`}>{shortcut}</kbd>
      )}
      {visible && (
        <ul id={listId} role="listbox" aria-label={`${label} results`} className={styles.results}>
          {results.length === 0 ? (
            <li role="presentation" className={styles.empty}>
              No places match “{query.trim()}”
            </li>
          ) : (
            results.map((place, i) => {
              const local = zonedTime(date, place.zone)
              const added = isAdded(place.key)
              const subtitle = [placeSubtitle(place), place.zone === place.name ? '' : place.zone]
                .filter(Boolean)
                .join(' · ')
              return (
                <li
                  key={place.key}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  aria-disabled={added || undefined}
                  className={styles.option}
                  data-active={i === active || undefined}
                  onPointerDown={(e) => e.preventDefault()}
                  onPointerMove={() => setActive(i)}
                  onClick={() => pick(place)}
                >
                  <span className={styles.names}>
                    <span className={styles.name}>{place.name}</span>
                    <span className={styles.subtitle}>{subtitle}</span>
                  </span>
                  {local && (
                    <span className={styles.when}>
                      <span className={styles.time}>{formatTime(local, use24h)}</span>
                      {ref && <span className={styles.diff}>{formatDiff(local.offset - ref.offset)}</span>}
                    </span>
                  )}
                  <span className={styles.action}>
                    {added ? (
                      <>
                        <Icon name="check" size={16} />
                        Added
                      </>
                    ) : (
                      <Icon name="plus" size={18} />
                    )}
                  </span>
                </li>
              )
            })
          )}
        </ul>
      )}
    </div>
  )
}
