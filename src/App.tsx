import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Header } from './components/Header.tsx'
import { MyClocks } from './components/MyClocks.tsx'
import { Planner } from './components/Planner.tsx'
import { SearchBox } from './components/SearchBox.tsx'
import { SettingsMenu } from './components/SettingsMenu.tsx'
import { PANEL_ID, TABS, Tabs, type Tab } from './components/Tabs.tsx'
import { TimeBar } from './components/TimeBar.tsx'
import { Toaster } from './components/Toaster.tsx'
import { World } from './components/World.tsx'
import { useNow } from './hooks/useNow.ts'
import { useStore } from './hooks/useStore.ts'
import { DEFAULT_MEETING_LENGTH, readSharedPlan } from './lib/meeting.ts'
import { inTravelRange, isValidZone, zonedTime } from './lib/time.ts'
import { canonicalZone, defaultCityName, placeFromKey, placeKey, UTC_PLACE } from './lib/zones.ts'
import { favoritesStore, toggleFavorite } from './store/favorites.ts'
import { plannerStore } from './store/planner.ts'
import { settingsStore, type Theme } from './store/settings.ts'
import { toast } from './store/toast.ts'
import styles from './App.module.css'

/* The user's zone under its current name (some browsers report "Asia/Calcutta" for Asia/Kolkata) */
const LOCAL_ZONE = (() => {
  try {
    const zone = canonicalZone(Intl.DateTimeFormat().resolvedOptions().timeZone)
    return isValidZone(zone) ? zone : 'UTC'
  } catch {
    return 'UTC'
  }
})()
const LOCAL_PLACE = placeFromKey(placeKey(LOCAL_ZONE, defaultCityName(LOCAL_ZONE)))

/*
 * A planner link fills the planner with its cities and opens it at its time; the address is then
 * tidied. The cities it replaced can be restored until the page is closed.
 */
const SHARED_PLAN = readSharedPlan(location.search)
const REPLACED_KEYS = (() => {
  if (!SHARED_PLAN) return []
  const previous = plannerStore.get()
  plannerStore.set(SHARED_PLAN.keys)
  history.replaceState(null, '', `${location.pathname}#planner`)
  const same = previous.length === SHARED_PLAN.keys.length && previous.every((key) => SHARED_PLAN.keys.includes(key))
  return same ? [] : previous
})()

function tabFromHash(): Tab | null {
  const hash = location.hash.slice(1)
  return TABS.some((t) => t.id === hash) ? (hash as Tab) : null
}

const THEME_COLORS = { light: '#f4f5fa', dark: '#0a0f1d' }

/** Applies the theme to the page (following the system when set to Auto) and to the browser's UI color. */
function useTheme(theme: Theme): void {
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
      document.documentElement.dataset.theme = resolved
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[resolved])
    }
    apply()
    if (theme !== 'system') return
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])
}

export function App() {
  const settings = useStore(settingsStore)
  const favoriteKeys = useStore(favoritesStore)
  const now = useNow()
  /* The moment every view shows; null follows the clock */
  const [pinned, setPinned] = useState<Date | null>(SHARED_PLAN?.start ?? null)
  const [referenceKey, setReferenceKey] = useState(LOCAL_PLACE.key)
  const [tab, setTab] = useState<Tab>(() => tabFromHash() ?? (favoritesStore.get().length ? 'clocks' : 'world'))
  const [meetingMinutes, setMeetingMinutes] = useState(SHARED_PLAN?.minutes ?? DEFAULT_MEETING_LENGTH)
  const [replacedKeys, setReplacedKeys] = useState(REPLACED_KEYS)
  const searchRef = useRef<HTMLInputElement>(null)
  useTheme(settings.theme)

  /* Travel stays within the years the app supports; null goes back to now */
  const pin = useCallback((date: Date | null) => {
    if (date === null || inTravelRange(date)) setPinned(date)
  }, [])

  const restorePlanner = useCallback(() => {
    plannerStore.set(replacedKeys)
    setReplacedKeys([])
    toast(replacedKeys.length === 1 ? 'Restored your city' : 'Restored your cities')
  }, [replacedKeys])
  const keepSharedPlan = useCallback(() => setReplacedKeys([]), [])

  const baseTime = pinned ?? now
  const time = baseTime.getTime()
  /* The clock grids (up to 255 cards) catch up at a lower priority, so dragging through the day stays smooth */
  const gridTime = useDeferredValue(time)

  /* Zones this browser doesn't know stay saved but aren't shown */
  const favorites = useMemo(
    () => favoriteKeys.map((key) => placeFromKey(key)).filter((p) => isValidZone(p.zone)),
    [favoriteKeys]
  )
  const favoriteSet = useMemo(() => new Set(favorites.map((p) => p.key)), [favorites])

  const referenceOptions = useMemo(() => {
    const options = [LOCAL_PLACE, UTC_PLACE, ...favorites].filter(
      (p, i, all) => all.findIndex((o) => o.key === p.key) === i
    )
    return options.some((p) => p.key === referenceKey) ? options : [...options, placeFromKey(referenceKey)]
  }, [favorites, referenceKey])
  const reference = referenceOptions.find((p) => p.key === referenceKey) ?? LOCAL_PLACE

  useEffect(() => {
    const onHashChange = () => {
      const next = tabFromHash()
      if (next) setTab(next)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    /* "/" jumps to search from anywhere except a field */
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      if ((e.target as Element).closest?.('input, select, textarea, [contenteditable="true"]')) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const selectTab = useCallback((next: Tab) => {
    setTab(next)
    history.replaceState(null, '', `#${next}`)
  }, [])

  const onToggleFavorite = useCallback((key: string) => {
    const adding = !favoritesStore.get().includes(key)
    toggleFavorite(key)
    const { name } = placeFromKey(key)
    toast(adding ? `Added ${name} to My clocks` : `Removed ${name} from My clocks`)
  }, [])

  const live = pinned === null
  /* The logo's sun follows the time of day on the big clock */
  const shown = zonedTime(baseTime, reference.zone)
  const grid = {
    favorites: favoriteSet,
    time: gridTime,
    refZone: reference.zone,
    use24h: settings.use24h,
    workStart: settings.workStart,
    workEnd: settings.workEnd,
    onToggleFavorite,
  }

  return (
    <div className={styles.app}>
      <Header hours={shown ? shown.hour + shown.minute / 60 : 9}>
        <SearchBox
          inHeader
          label="Search cities and time zones"
          placeholder="Search cities, countries, zones…"
          shortcut="/"
          inputRef={searchRef}
          time={time}
          refZone={reference.zone}
          use24h={settings.use24h}
          isAdded={(key) => favoriteSet.has(key)}
          onPick={(place) => onToggleFavorite(place.key)}
        />
        <SettingsMenu settings={settings} />
      </Header>

      <main className={styles.main}>
        <TimeBar
          now={now}
          baseTime={baseTime}
          live={live}
          reference={reference}
          localKey={LOCAL_PLACE.key}
          options={referenceOptions}
          use24h={settings.use24h}
          onPin={pin}
          onReferenceChange={setReferenceKey}
        />
        <Tabs active={tab} onChange={selectTab} counts={{ clocks: favorites.length }} />
        <div id={PANEL_ID} role="tabpanel" aria-labelledby={`tab-${tab}`} className={styles.panel}>
          {tab === 'clocks' && (
            <MyClocks places={favorites} order={settings.clockOrder} localZone={LOCAL_ZONE} {...grid} />
          )}
          {tab === 'world' && <World {...grid} />}
          {tab === 'planner' && (
            <Planner
              time={time}
              now={now.getTime()}
              live={live}
              reference={reference}
              localPlace={LOCAL_PLACE}
              favorites={favorites.map((p) => p.key)}
              settings={settings}
              minutes={meetingMinutes}
              onMinutesChange={setMeetingMinutes}
              onPin={pin}
              replaced={replacedKeys.length}
              onRestore={restorePlanner}
              onKeepShared={keepSharedPlan}
            />
          )}
        </div>
      </main>

      <footer className={styles.footer}>
        <p>World time, without the math. Works offline once loaded; nothing leaves your device.</p>
        <p>© 2026 Ioannis E. Kosmadakis · GPL-3.0</p>
      </footer>
      <Toaster />
    </div>
  )
}
