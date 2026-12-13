import { useEffect, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { applyBadge, badgeCount, msUntilMidnight } from '../lib/badge'
import { todayKey } from '../lib/dates'

/**
 * Keeps the installed-PWA app badge in step with overdue/due-today work.
 * Updates on data changes (live query), when the app becomes visible, and
 * at local midnight while running. No-ops where the Badging API is absent.
 */
export function useAppBadge(enabled: boolean): void {
  const items = useLiveQuery(() => db.items.toArray(), [])
  const itemsRef = useRef(items)
  itemsRef.current = items

  useEffect(() => {
    void applyBadge(badgeCount(items ?? [], todayKey()), enabled)
  }, [items, enabled])

  useEffect(() => {
    if (!enabled) return
    const refresh = () => {
      void applyBadge(badgeCount(itemsRef.current ?? [], todayKey()), true)
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    let timer = 0
    const schedule = () => {
      timer = window.setTimeout(() => {
        refresh()
        schedule()
      }, msUntilMidnight(new Date()))
    }
    schedule()
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.clearTimeout(timer)
    }
  }, [enabled])
}
