import { useState, useEffect, useMemo } from 'react'
import { TopBar } from './TopBar'
import { Sidebar } from './Sidebar'
import { SegmentedTabs, type TabId } from './SegmentedTabs'
import { SortSelect } from './SortSelect'
import { TimezoneGrid } from './TimezoneGrid'
import { TimeSlider } from './TimeSlider'
import { SkeletonCard } from './SkeletonCard'
import { MeetingPlanner } from './MeetingPlanner'
import type { TimezoneItem } from '../types/timezone'
import { cityKey, isValidTimezone, parseCityKey, regionFromId, type SortOption } from '../utils/timezone'
import type { Settings as SettingsType } from '../store/SettingsStore'
import { POPULAR_TIMEZONES, ALL_TIMEZONES } from '../data/popularTimezones'
import { FAVORITES_EVENT } from '../constants'
import { getFavorites } from '../store/FavoritesStore'
import styles from './AppShell.module.css'

interface AppShellProps {
  baseTime: Date
  onBaseTimeChange: (date: Date, isLive: boolean) => void
  isLive?: boolean
  use24h: boolean
  theme: 'light' | 'dark' | 'system'
  workStart: number
  workEnd: number
  onSettingsChange: (s: SettingsType) => void
  activeTab: TabId
  onTabChange: (tab: TabId) => void
  sortBy: SortOption
  onSortChange: (v: SortOption) => void
  customTimezones: TimezoneItem[]
  onAddTimezone: (item: TimezoneItem) => void
  isLoading: boolean
  userTimezone: string
}

const ALL_BY_CITY = new Map(ALL_TIMEZONES.map((t) => [cityKey(t.id, t.city), t]))

/** Cards for the favorited cities; zones this browser doesn't know are skipped (and not counted). */
function getFavoriteItems(favorites: string[]): TimezoneItem[] {
  return favorites.flatMap((key) => {
    const { id, city } = parseCityKey(key)
    if (!isValidTimezone(id)) return []
    return [ALL_BY_CITY.get(cityKey(id, city)) ?? { id, city, region: regionFromId(id), popularityRank: 999 }]
  })
}

function getDisplayItems(
  activeTab: TabId,
  favoriteItems: TimezoneItem[],
  customTimezones: TimezoneItem[]
): TimezoneItem[] {
  if (activeTab === 'popular') return POPULAR_TIMEZONES
  if (activeTab === 'favorites') return favoriteItems

  const seen = new Set<string>()
  const all: TimezoneItem[] = []
  for (const t of [...ALL_TIMEZONES, ...customTimezones]) {
    const key = cityKey(t.id, t.city)
    if (!seen.has(key)) {
      seen.add(key)
      all.push(t)
    }
  }
  return all
}

/** Main layout: TopBar, toolbar, time slider, content grid, and sidebar. */
export function AppShell({
  baseTime,
  onBaseTimeChange,
  use24h,
  isLive = true,
  theme,
  workStart,
  workEnd,
  onSettingsChange,
  activeTab,
  onTabChange,
  sortBy,
  onSortChange,
  customTimezones,
  onAddTimezone,
  isLoading,
  userTimezone,
}: AppShellProps) {
  const [, setFavVersion] = useState(0)
  useEffect(() => {
    const handler = () => setFavVersion((v) => v + 1)
    window.addEventListener(FAVORITES_EVENT, handler)
    return () => window.removeEventListener(FAVORITES_EVENT, handler)
  }, [])

  /* getFavorites() returns a new array on every render (once a second while live); memoize on its contents */
  const favoritesKey = getFavorites().join('\n')
  const favoriteItems = useMemo(
    () => getFavoriteItems(favoritesKey ? favoritesKey.split('\n') : []),
    [favoritesKey]
  )
  const displayItems = useMemo(
    () => getDisplayItems(activeTab, favoriteItems, customTimezones),
    [activeTab, favoriteItems, customTimezones]
  )

  return (
    <div className={styles.shell}>
      <TopBar
        baseTime={baseTime}
        onBaseTimeChange={onBaseTimeChange}
        use24h={use24h}
        isLive={isLive}
        theme={theme}
        workStart={workStart}
        workEnd={workEnd}
        onSettingsChange={onSettingsChange}
        onAddTimezone={onAddTimezone}
      />
      <main className={styles.layout}>
        <div className={styles.content}>
          <div className={styles.toolbar}>
            <SegmentedTabs
              activeTab={activeTab}
              onTabChange={onTabChange}
              favoritesCount={favoriteItems.length}
            />
            {activeTab !== 'planner' && (
              <SortSelect value={sortBy} onChange={onSortChange} />
            )}
          </div>
          {activeTab === 'planner' ? (
            <MeetingPlanner
              baseTime={baseTime}
              use24h={use24h}
              userTimezone={userTimezone}
              workStart={workStart}
              workEnd={workEnd}
            />
          ) : (
            <>
              <TimeSlider
                baseTime={baseTime}
                onBaseTimeChange={onBaseTimeChange}
                isLive={isLive}
                use24h={use24h}
              />
              {isLoading ? (
                <div className="grid">
                  {Array.from({ length: 12 }, (_, i) => (
                    <SkeletonCard key={`skeleton-${i}`} />
                  ))}
                </div>
              ) : (
                <TimezoneGrid
                  items={displayItems}
                  baseTime={baseTime}
                  use24h={use24h}
                  sortBy={sortBy}
                  userTimezone={userTimezone}
                />
              )}
            </>
          )}
        </div>
        <Sidebar baseTime={baseTime} use24h={use24h} />
      </main>
      <footer className={styles.footer}>
        <p className={styles.tagline}>World time, without the math.</p>
        <p className={styles.copyright}>Copyright © 2026 Ioannis E. Kosmadakis</p>
      </footer>
    </div>
  )
}
