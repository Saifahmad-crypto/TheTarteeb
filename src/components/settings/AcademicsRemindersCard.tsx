import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { CalendarPlus, Info } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { useSettings } from '../../hooks/useSettings'
import { todayKey } from '../../lib/dates'
import type { AcademicsReminderSettings } from '../../types'
import { downloadIcs } from '../../features/reminders/ics'
import { buildClassRemindersIcs, buildDailyAttendanceIcs } from '../../features/academics/attendanceIcs'
import { Card, SectionLabel } from '../ui/Card'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { cn } from '../../lib/cn'

const WEEKDAYS = [
  { day: 1, key: 'mo' },
  { day: 2, key: 'tu' },
  { day: 3, key: 'we' },
  { day: 4, key: 'th' },
  { day: 5, key: 'fr' },
  { day: 6, key: 'sa' },
  { day: 0, key: 'su' }
] as const

const MINUTE_OPTIONS = [0, 5, 10, 15, 30] as const

export function AcademicsRemindersCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const academics = settings.academics
  const reminders = academics.reminders
  // Only the current semester's timetable belongs in the exported calendar.
  const data = useLiveQuery(async () => {
    const [semesters, allSlots, allSubjects] = await Promise.all([
      db.semesters.toArray(),
      db.slots.toArray(),
      db.subjects.toArray()
    ])
    const current = semesters.find((semester) => semester.isCurrent) ?? semesters[0]
    const slots = current ? allSlots.filter((slot) => slot.semesterId === current.id) : allSlots
    const subjects = current
      ? allSubjects.filter((subject) => subject.semesterId === current.id && !subject.archived)
      : allSubjects.filter((subject) => !subject.archived)
    return { slots, subjects }
  }, [])
  const slots = data?.slots
  const subjects = data?.subjects
  const [time, setTime] = useState(reminders.dailyTime)
  const [until, setUntil] = useState(reminders.classUntil ?? '')
  const [busy, setBusy] = useState<'daily' | 'classes' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Settings load asynchronously; keep the editable fields in step when the
  // stored values arrive or change elsewhere.
  useEffect(() => setTime(reminders.dailyTime), [reminders.dailyTime])
  useEffect(() => setUntil(reminders.classUntil ?? ''), [reminders.classUntil])

  async function saveReminders(patch: Partial<AcademicsReminderSettings>) {
    await updateSettings({
      academics: {
        ...academics,
        reminders: { ...reminders, ...patch }
      }
    })
  }

  function toggleDay(day: number) {
    const next = reminders.dailyDays.includes(day)
      ? reminders.dailyDays.filter((value) => value !== day)
      : [...reminders.dailyDays, day]
    // Keep at least one day so the weekly rule is always valid.
    void saveReminders({ dailyDays: next.length > 0 ? next.sort((a, b) => a - b) : [day] })
  }

  async function downloadDaily() {
    setBusy('daily')
    setNotice(null)
    try {
      await saveReminders({ dailyTime: time })
      const content = buildDailyAttendanceIcs({ ...reminders, dailyTime: time })
      downloadIcs(`tarteeb-attendance-${todayKey()}.ics`, content)
      setNotice(t('academics.reminders.downloadOk'))
    } finally {
      setBusy(null)
    }
  }

  async function downloadClasses() {
    if (!slots || !subjects || slots.length === 0) return
    setBusy('classes')
    setNotice(null)
    try {
      const nextSequence = reminders.sequence + 1
      const nextReminders: AcademicsReminderSettings = {
        ...reminders,
        dailyTime: time,
        classUntil: until || null,
        sequence: nextSequence
      }
      const content = buildClassRemindersIcs(slots, subjects, nextReminders)
      downloadIcs(`tarteeb-classes-${todayKey()}.ics`, content)
      await updateSettings({ academics: { ...academics, reminders: nextReminders } })
      setNotice(t('academics.reminders.downloadOk'))
    } finally {
      setBusy(null)
    }
  }

  const classCount = slots?.length ?? 0


  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>
          <CalendarPlus size={14} className="shrink-0" /> {t('academics.reminders.section')}
        </SectionLabel>
        <h2 className="mt-2 font-display text-[19px] leading-tight">{t('academics.reminders.heading')}</h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{t('academics.reminders.body')}</p>
      </div>

      <div className="space-y-4 px-4 py-4">
        <div className="space-y-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
            {t('academics.reminders.daily')}
          </p>
          <label className="block space-y-1">
            <span className="text-[11px] text-muted">{t('academics.reminders.dailyTime')}</span>
            <Input
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              onBlur={() => {
                if (time) void saveReminders({ dailyTime: time })
              }}
              className="w-32"
            />
          </label>
          <div className="space-y-1">
            <span className="text-[11px] text-muted">{t('academics.reminders.days')}</span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map(({ day, key }) => {
                const checked = reminders.dailyDays.includes(day)
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleDay(day)}
                    className={cn(
                      'h-8 min-w-9 rounded-[2px] border px-2 text-[12px] transition-colors focus-ring',
                      checked
                        ? 'border-accent bg-accent-soft text-accent-text'
                        : 'border-line text-muted hover:border-accent/40'
                    )}
                  >
                    {t(`academics.weekdaysShort.${key}`)}
                  </button>
                )
              })}
            </div>
          </div>
          <Button size="sm" onClick={downloadDaily} disabled={busy != null}>
            {t('academics.reminders.addDaily')}
          </Button>
        </div>

        <div className="space-y-2 border-t border-line pt-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
            {t('academics.reminders.classes')}
          </p>
          <label className="block space-y-1">
            <span className="text-[11px] text-muted">{t('academics.reminders.classLead')}</span>
            <select
              value={reminders.classMinutes}
              onChange={(event) => void saveReminders({ classMinutes: Number(event.target.value) })}
              className="h-11 w-full rounded-[2px] border border-field-line bg-field px-3 text-[16px] text-ink focus-ring sm:text-[15px]"
            >
              {MINUTE_OPTIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes === 0
                    ? t('academics.reminders.atStart')
                    : t('academics.reminders.minutesBefore', { count: minutes })}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] text-muted">{t('academics.reminders.until')}</span>
            <Input
              type="date"
              value={until}
              onChange={(event) => setUntil(event.target.value)}
              onBlur={() => void saveReminders({ classUntil: until || null })}
              className="w-44"
            />
            <span className="block text-[10px] text-muted">{t('academics.reminders.untilHint')}</span>
          </label>
          {classCount === 0 ? (
            <p className="text-[11px] leading-relaxed text-muted">{t('academics.reminders.noClasses')}</p>
          ) : (
            <Button size="sm" onClick={downloadClasses} disabled={busy != null}>
              {t('academics.reminders.addClasses')}
            </Button>
          )}
        </div>

        <div className="space-y-2 rounded-[2px] border border-line bg-field px-3 py-2.5">
          <p className="flex gap-2 text-[11px] leading-relaxed text-muted">
            <Info size={14} className="mt-0.5 shrink-0" />
            {t('academics.reminders.closedNote')}
          </p>
          <p className="flex gap-2 text-[11px] leading-relaxed text-muted">
            <Info size={14} className="mt-0.5 shrink-0" />
            {t('academics.reminders.localTimeNote')}
          </p>
          <p className="flex gap-2 text-[11px] leading-relaxed text-muted">
            <Info size={14} className="mt-0.5 shrink-0" />
            {t('academics.reminders.reimportWarning')}
          </p>
        </div>

        {notice && <p className="text-[11px] text-success">{notice}</p>}
      </div>
    </Card>
  )
}
