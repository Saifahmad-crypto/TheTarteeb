import { useCallback, useEffect, useRef, useState } from 'react'
import { storageKey } from '../../lib/demo'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { useSettings } from '../../hooks/useSettings'
import { notify } from '../../lib/feedback'
import { isModuleOn } from '../../modules/registry'
import i18n from '../../i18n'
import { dueReminders, formatReminderWhen } from './reminders'
import { addDays, todayKey } from '../../lib/dates'
import { dueClassReminders } from './classReminders'

const FIRED_KEY = storageKey('tarteeb.remindersFired.v1')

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
  const slots = useLiveQuery(() => db.slots.toArray(), [])
  const subjects = useLiveQuery(() => db.subjects.toArray(), [])
  const semesters = useLiveQuery(() => db.semesters.toArray(), [])
  const exams = useLiveQuery(() => db.exams.toArray(), [])
  const { settings } = useSettings()
  const [toasts, setToasts] = useState<ReminderToast[]>([])
  const firedRef = useRef<Set<string>>(loadFired())
  const itemsRef = useRef(items)
  const slotsRef = useRef(slots)
  const subjectsRef = useRef(subjects)
  const semestersRef = useRef(semesters)
  const examsRef = useRef(exams)
  const classMinutesRef = useRef(settings.academics.reminders.classMinutes)
  const leadRef = useRef(settings.reminderLeadMinutes)
  const academicsOnRef = useRef(isModuleOn(settings.modules, 'academics'))
  itemsRef.current = items
  slotsRef.current = slots
  subjectsRef.current = subjects
  semestersRef.current = semesters
  examsRef.current = exams
  classMinutesRef.current = settings.academics.reminders.classMinutes
  leadRef.current = settings.reminderLeadMinutes
  academicsOnRef.current = isModuleOn(settings.modules, 'academics')

  const check = useCallback(() => {
    const rows = itemsRef.current
    if (!rows) return
    const due = dueReminders(rows, firedRef.current, new Date(), leadRef.current)
    let classDue: ReturnType<typeof dueClassReminders> = []
    if (academicsOnRef.current && slotsRef.current && subjectsRef.current) {
      const current = semestersRef.current?.find((semester) => semester.isCurrent) ?? semestersRef.current?.[0]
      const activeSlots = current
        ? slotsRef.current.filter((slot) => slot.semesterId === current.id)
        : slotsRef.current
      const activeSubjects = current
        ? subjectsRef.current.filter((subject) => subject.semesterId === current.id && !subject.archived)
        : subjectsRef.current.filter((subject) => !subject.archived)
      classDue = dueClassReminders(activeSlots, activeSubjects, classMinutesRef.current, firedRef.current)
    }
    // Exam tomorrow -> one reminder from 9am today (extras 5).
    const examDue: Array<{ key: string; subject: string; when: Date }> = []
    if (academicsOnRef.current && examsRef.current) {
      const now = new Date()
      const nineAm = new Date(`${todayKey()}T09:00:00`)
      if (now >= nineAm) {
        const tomorrow = addDays(todayKey(), 1)
        for (const exam of examsRef.current) {
          if (exam.date !== tomorrow) continue
          const key = `exam-${exam.id}`
          if (firedRef.current.has(key)) continue
          const subject =
            subjectsRef.current?.find((s) => s.id === exam.subjectId)?.name ??
            exam.customName ??
            ''
          examDue.push({
            key,
            subject,
            when: new Date(`${exam.date}T${exam.startTime ?? '09:00'}:00`)
          })
        }
      }
    }
    if (due.length === 0 && classDue.length === 0 && examDue.length === 0) return
    for (const entry of due) firedRef.current.add(entry.key)
    for (const entry of classDue) firedRef.current.add(entry.key)
    for (const entry of examDue) firedRef.current.add(entry.key)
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
      for (const entry of classDue) {
        if (next.some((toast) => toast.key === entry.key)) continue
        next.push({
          key: entry.key,
          title: entry.room ? `${entry.subject} · ${entry.room}` : entry.subject,
          when: formatReminderWhen(entry.start)
        })
      }
      for (const entry of examDue) {
        if (next.some((toast) => toast.key === entry.key)) continue
        next.push({
          key: entry.key,
          title: entry.subject,
          when: formatReminderWhen(entry.when)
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
    for (const entry of classDue) {
      notify(
        i18n.t('notifications.classReminderTitle'),
        i18n.t('notifications.classReminderBody', {
          subject: entry.subject,
          when: formatReminderWhen(entry.start)
        })
      )
    }

    for (const entry of examDue) {
      notify(
        i18n.t('notifications.examTitle'),
        i18n.t('notifications.examBody', {
          subject: entry.subject,
          when: formatReminderWhen(entry.when)
        })
      )
    }

    for (const entry of [...due, ...classDue, ...examDue]) {
      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.key !== entry.key))
      }, 12_000)
    }
  }, [])

  useEffect(() => {
    if (items === undefined || slots === undefined || subjects === undefined || semesters === undefined || exams === undefined) return
    check()
  }, [items, slots, subjects, semesters, exams, settings.academics.reminders.classMinutes, check])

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
