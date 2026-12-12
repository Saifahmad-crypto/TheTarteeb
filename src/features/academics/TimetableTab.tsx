import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Clock, Plus, Trash, X } from '@phosphor-icons/react'
import {
  addSlot,
  deleteSlot,
  getCurrentSemester,
  getSlotsForWeekday,
  getSubjects,
  updateSlot
} from '../../db/actions'
import { useSettings } from '../../hooks/useSettings'
import type { Slot, Subject } from '../../types'
import { SectionLabel } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { cn } from '../../lib/cn'

const DAYS: Array<{ key: number; labelKey: string }> = [
  { key: 1, labelKey: 'academics.weekdaysShort.mo' },
  { key: 2, labelKey: 'academics.weekdaysShort.tu' },
  { key: 3, labelKey: 'academics.weekdaysShort.we' },
  { key: 4, labelKey: 'academics.weekdaysShort.th' },
  { key: 5, labelKey: 'academics.weekdaysShort.fr' },
  { key: 6, labelKey: 'academics.weekdaysShort.sa' },
  { key: 0, labelKey: 'academics.weekdaysShort.su' }
]

export function TimetableTab() {
  const { t } = useTranslation()
  const [day, setDay] = useState(new Date().getDay())
  const [addOpen, setAddOpen] = useState(false)
  const [editSlot, setEditSlot] = useState<Slot | null>(null)
  const { settings } = useSettings()
  const semester = useLiveQuery(() => getCurrentSemester(), [])
  const subjects = useLiveQuery(() => (semester ? getSubjects(semester.id) : []), [semester?.id])
  const slots = useLiveQuery(() => {
    if (!semester) return []
    return getSlotsForWeekday(semester.id ?? 0, day)
  }, [semester, day])

  const showSunday = settings.academics.showSunday

  useEffect(() => {
    if (!showSunday && day === 0) setDay(1)
  }, [showSunday, day])

  const activeSubjects = subjects?.filter((s) => !s.archived) ?? []
  const daySlots = slots?.sort((a, b) => a.startTime.localeCompare(b.startTime)) ?? []
  const dayLabel = DAYS.find((d) => d.key === day)?.labelKey ?? ''

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div>
          <SectionLabel>{t('academics.tabTimetable')}</SectionLabel>
          <h2 className="mt-2 font-display text-[20px] leading-tight">{dayLabel ? t(dayLabel) : ''}</h2>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditSlot(null)
            setAddOpen(true)
          }}
          aria-label={t('academics.addSlotAria')}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-accent text-on-accent hover:bg-accent-hover focus-ring"
        >
          <Plus size={16} weight="bold" />
        </button>
      </div>

      <div className="flex gap-1 overflow-x-auto px-4 pb-1">
        {DAYS.filter((d) => showSunday || d.key !== 0).map((d) => {
          const active = d.key === day
          return (
            <button
              key={d.key}
              type="button"
              onClick={() => setDay(d.key)}
              className={cn(
                'min-h-[44px] shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-medium transition-colors focus-ring',
                active ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
              )}
            >
              {t(d.labelKey)}
            </button>
          )
        })}
      </div>

      {daySlots.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <Clock size={22} className="mx-auto text-line" />
          <p className="mt-2 text-sm text-muted">{t('academics.noSlots')}</p>
        </div>
      ) : (
        <div className="px-4">
          {daySlots.map((slot) => {
            const subject = activeSubjects.find((s) => s.id === slot.subjectId)
            return (
              <div key={slot.id} className="flex items-center gap-3 rounded-[2px] border border-line px-3 py-2.5">
                <div className="w-16 shrink-0 text-center">
                  <span className="block text-[11px] font-mono text-muted">{slot.startTime}</span>
                  <span className="block text-[11px] font-mono text-muted">–</span>
                  <span className="block text-[11px] font-mono text-muted">{slot.endTime}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="selectable text-[13px] text-ink">{subject?.name ?? t('academics.empty')}</p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {subject?.code ? `${subject.code} • ` : ''}
                    {subject?.type === 'lab' ? `${t('academics.lab')} • ` : ''}
                    {slot.room ?? t('academics.roomNone')}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditSlot(slot)}
                    className="grid h-11 w-11 place-items-center rounded-full text-muted hover:text-accent-text focus-ring"
                    aria-label={t('academics.editSlotAria')}
                  >
                    <X size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (slot.id != null) void deleteSlot(slot.id)
                    }}
                    className="grid h-11 w-11 place-items-center rounded-full text-danger hover:bg-danger/10 focus-ring"
                    aria-label={t('academics.deleteSlotAria')}
                  >
                    <Trash size={12} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <SlotForm
        open={addOpen || editSlot != null}
        onClose={() => { setAddOpen(false); setEditSlot(null) }}
        semesterId={semester?.id}
        subjectId={editSlot?.subjectId ?? undefined}
        startTime={editSlot?.startTime ?? ''}
        endTime={editSlot?.endTime ?? ''}
        room={editSlot?.room ?? undefined}
        slotId={editSlot?.id ?? undefined}
        subjects={activeSubjects}
        onSave={async (values) => {
          if (editSlot?.id != null) {
            await updateSlot(editSlot.id, values)
          } else if (semester) {
            await addSlot({ ...values, semesterId: semester.id ?? 0, weekday: day })
          }
          setAddOpen(false)
          setEditSlot(null)
        }}
      />
    </div>
  )
}

interface SlotFormProps {
  open: boolean
  onClose: () => void
  semesterId: number | undefined
  subjectId?: number
  startTime: string
  endTime: string
  room?: string
  slotId?: number
  subjects: Subject[]
  onSave: (values: { subjectId: number; startTime: string; endTime: string; room: string | null }) => Promise<void>
}

export function SlotForm({ open, onClose, semesterId, subjectId, startTime, endTime, room, slotId, subjects, onSave }: SlotFormProps) {
  const { t } = useTranslation()
  const [subj, setSubj] = useState(subjectId ?? (subjects[0]?.id ?? 0))
  const [start, setStart] = useState(startTime)
  const [end, setEnd] = useState(endTime)
  const [roomVal, setRoom] = useState(room ?? '')
  const [busy, setBusy] = useState(false)
  // Subjects load asynchronously; fall back to the first one until a pick is made.
  const effectiveSubj = subj !== 0 ? subj : (subjects[0]?.id ?? 0)

  async function submit() {
    if (!semesterId || !effectiveSubj || !start || !end) return
    setBusy(true)
    try {
      await onSave({ subjectId: effectiveSubj, startTime: start, endTime: end, room: roomVal || null })
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={t('academics.slotAria')}>
      <button type="button" aria-label={t('academics.closeAria')} className="absolute inset-0 bg-overlay" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md animate-rise rounded-[3px] border border-line bg-surface shadow-paper mx-4 sm:mx-0">
        <div className="px-4 pt-4">
          <SectionLabel>{slotId != null ? t('academics.editSlot') : t('academics.addSlot')}</SectionLabel>
        </div>
        <div className="px-4 pb-4 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.subjectLabel')}</span>
            <select
              value={effectiveSubj}
              onChange={(event) => setSubj(Number(event.target.value))}
              className={inputClass()}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code}) — {s.type === 'lab' ? t('academics.typeLab') : t('academics.typeTheory')}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.startTime')}</span>
            <Input type="time" value={start} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setStart(event.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.endTime')}</span>
            <Input type="time" value={end} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setEnd(event.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.room')}</span>
            <Input value={roomVal} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setRoom(event.target.value)} placeholder={t('academics.roomPlaceholder')} />
          </label>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              {t('academics.cancel')}
            </Button>
            <Button onClick={submit} disabled={busy || !effectiveSubj || !start || !end}>
              {busy ? t('academics.saveBusy') : t('academics.save')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )

  function inputClass(className?: string): string {
    return cn(
      'h-11 w-full rounded-[2px] border border-field-line bg-field px-3 text-[16px] text-ink placeholder:text-placeholder focus-ring sm:text-[15px]',
      className
    )
  }
}
