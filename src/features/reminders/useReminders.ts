import { useCallback, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { notify } from '../../lib/feedback'
import i18n from '../../i18n'
import { dueReminders, formatReminderWhen } from './reminders'

const FIRED_KEY = 'tarteeb.remindersFired.v1'

function loadFired(): Set<string> {
  try {
    const raw = localStorage.getItem(FIRED_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((value): value is string => typeof value === 'string'))
  } catch {
    return new Set()
  }
}

function saveFired(fired: Set<string>): void {
  try {
    localStorage.setItem(FIRED_KEY, JSON.stringify([...fired].slice(-500)))
  } catch {
    // storage may be unavailable; toasts still work for this session
  }
}

export interface ReminderToast {
  key: string
  title: string
  when: string
}

/** Global in-app reminder checker: every 30s and when the tab becomes visible. */
export function useReminders(): { toasts: ReminderToast[]; dismiss: (key: string) => void } {
  const items = useLiveQuery(() => db.items.toArray(), [])
  const [toasts, setToasts] = useState<ReminderToast[]>([])
  const firedRef = useRef<Set<string>>(loadFired())
  const itemsRef = useRef(items)
  itemsRef.current = items

  const check = useCallback(() => {
    const rows = itemsRef.current
    if (!rows) return
    const due = dueReminders(rows, firedRef.current)
    if (due.length === 0) return
    for (const entry of due) firedRef.current.add(entry.key)
    saveFired(firedRef.current)

    setToasts((current) => {
      const next = [...current]
      for (const entry of due) {
        if (next.some((toast) => toast.key === entry.key)) continue
        next.push({
          key: entry.key,
          title: entry.item.title,
          when: formatReminderWhen(entry.dueAt)
        })
      }
      return next.slice(-4)
    })

    for (const entry of due) {
      notify(
        i18n.t('notifications.reminderTitle'),
        i18n.t('notifications.reminderBody', {
          title: entry.item.title,
          when: formatReminderWhen(entry.dueAt)
        })
      )
    }

    for (const entry of due) {
      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.key !== entry.key))
      }, 12_000)
    }
  }, [])

  useEffect(() => {
    if (items === undefined) return
    check()
  }, [items, check])

  useEffect(() => {
    check()
    const interval = window.setInterval(check, 30_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [check])

  const dismiss = useCallback((key: string) => {
    setToasts((current) => current.filter((toast) => toast.key !== key))
  }, [])

  return { toasts, dismiss }
}
