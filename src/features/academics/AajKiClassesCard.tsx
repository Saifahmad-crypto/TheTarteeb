import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Calendar, Clock } from '@phosphor-icons/react'
import {
  addAttendance,
  getAttendanceForDate,
  getCurrentSemester,
  getSlotsForWeekday,
  getSubjects,
  updateAttendance
} from '../../db/actions'
import { todayKey } from '../../lib/dates'
import type { Page } from '../../types'
import { Card, SectionLabel } from '../../components/ui/Card'
import { cn } from '../../lib/cn'

export function AajKiClassesCard({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const { t } = useTranslation()
  const [markedToday, setMarkedToday] = useState<Record<string, string>>({})
  const semester = useLiveQuery(() => getCurrentSemester(), [])
  const subjects = useLiveQuery(() => getSubjects(), [])
  const slots = useLiveQuery(() => {
    if (!semester) return []
    const weekday = new Date().getDay()
    return getSlotsForWeekday(semester.id ?? 0, weekday)
  }, [semester])

  useEffect(() => {
    const today = todayKey()
    const load = async () => {
      const marks: Record<string, string> = {}
      if (slots && subjects) {
        for (const slot of slots) {
          const existing = await getAttendanceForDate(slot.subjectId, today)
          if (existing) marks[String(slot.id)] = existing.status
        }
      }
      setMarkedToday(marks)
    }
    load()
  }, [slots, subjects])

  const hasTimetable = slots != null && slots.length > 0
  if (!hasTimetable) return null

  const todayClasses = slots
    .map((slot) => {
      const subject = subjects?.find((s) => s.id === slot.subjectId)
      return { slot, subject }
    })
    .sort((a, b) => a.slot.startTime.localeCompare(b.slot.startTime))

  if (todayClasses.length === 0) {
    return (
      <Card className="flex h-full flex-col rounded-[2px]">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>{t('academics.tabTimetable')}</SectionLabel>
            <h2 className="mt-2 font-display text-[19px] leading-tight">{t('academics.todayClasses')}</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('academics')}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/50 hover:text-accent-text focus-ring"
          >
            <Calendar size={15} weight="bold" />
          </button>
        </div>
        <div className="px-4 py-8 text-center">
          <Clock size={22} className="mx-auto text-line" />
          <p className="mt-2 text-sm text-muted">{t('academics.noClassesToday')}</p>
          <p className="mt-0.5 text-[11px] text-muted">{t('academics.noTimetable')}</p>
        </div>
      </Card>
    )
  }

  const now = new Date()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()

  let currentIndex = -1
  let nextIndex = -1
  todayClasses.forEach((c, i) => {
    const [sh, sm] = c.slot.startTime.split(':').map(Number)
    const [eh, em] = c.slot.endTime.split(':').map(Number)
    const startMin = sh * 60 + sm
    const endMin = eh * 60 + em
    if (currentIndex === -1 && nowMinutes >= startMin && nowMinutes < endMin) currentIndex = i
    if (nextIndex === -1 && startMin > nowMinutes) nextIndex = i
  })

  return (
    <Card className="flex h-full flex-col rounded-[2px]">
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div>
          <SectionLabel>{t('academics.tabTimetable')}</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">{t('academics.todayClasses')}</h2>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('academics')}
          aria-label={t('academics.title')}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/50 hover:text-accent-text focus-ring"
        >
          <Calendar size={15} weight="bold" />
        </button>
      </div>

      <ul className="mt-3 divide-y divide-line border-t border-line">
        {todayClasses.map(({ slot, subject }, i) => {
          const marked = markedToday[String(slot.id)]
          const slotId = slot.id ?? 0
          const subjectId = subject?.id ?? 0
          const isCurrent = i === currentIndex
          const isNext = i === nextIndex
          const [eh, em] = slot.endTime.split(':').map(Number)
          const endMin = eh * 60 + em
          const passed = nowMinutes >= endMin

          return (
            <li key={slot.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[14px] leading-snug text-ink">{subject?.name ?? t('academics.empty')}</p>
                <p className={cn('mt-0.5 text-[11px]', isCurrent ? 'text-accent-text' : 'text-muted')}>
                  {slot.startTime} – {slot.endTime}
                  {slot.room && ` • ${slot.room}`}
                  {isCurrent && <span className="ml-1 text-xs font-medium text-accent-text">{t('academics.attendance.current')}</span>}
                  {isNext && <span className="ml-1 text-xs font-medium text-accent-text">{t('academics.attendance.next')}</span>}
                  {passed && <span className="ml-1 text-xs text-muted">{t('academics.attendance.passed')}</span>}
                </p>
              </div>

              {passed ? (
                <span className="text-[11px] text-muted shrink-0">{marked}</span>
              ) : (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void mark(slotId, subjectId, 'present')}
                    className="h-11 shrink-0 rounded-[2px] border border-success bg-transparent text-success px-2.5 text-[11px] transition-colors hover:bg-success/10 focus-ring disabled:opacity-40"
                    disabled={marked != null}
                    aria-label={t('academics.attendance.presentAria', { subject: subject?.name ?? '' })}
                  >
                    {t('academics.attendance.present')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void mark(slotId, subjectId, 'absent')}
                    className="h-11 shrink-0 rounded-[2px] border border-danger bg-transparent text-danger px-2.5 text-[11px] transition-colors hover:bg-danger/10 focus-ring disabled:opacity-40"
                    disabled={marked != null}
                    aria-label={t('academics.attendance.absentAria', { subject: subject?.name ?? '' })}
                  >
                    {t('academics.attendance.absent')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void mark(slotId, subjectId, 'cancelled')}
                    className="h-11 shrink-0 rounded-[2px] border border-muted bg-transparent text-muted px-2.5 text-[11px] transition-colors hover:bg-surface-2 focus-ring disabled:opacity-40"
                    disabled={marked != null}
                    aria-label={t('academics.attendance.cancelledAria', { subject: subject?.name ?? '' })}
                  >
                    {t('academics.attendance.cancelled')}
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </Card>
  )

  async function mark(slotId: number, subjectId: number, status: 'present' | 'absent' | 'cancelled') {
    const today = todayKey()
    const existing = await getAttendanceForDate(subjectId, today)
    if (existing) {
      await updateAttendance(existing.id ?? 0, { status, updatedAt: new Date().toISOString() })
    } else if (semester && subjectId > 0) {
      await addAttendance({
        semesterId: semester.id ?? 0,
        subjectId,
        slotId,
        date: today,
        status,
        markedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      })
    }
    setMarkedToday((prev) => ({ ...prev, [String(slotId)]: status }))
  }
}

