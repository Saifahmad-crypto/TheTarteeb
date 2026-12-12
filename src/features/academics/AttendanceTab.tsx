import { useCallback, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Plus, X } from '@phosphor-icons/react'
import { db } from '../../db/db'
import {
  addAttendance,
  addSubject,
  deleteAttendance,
  getCurrentSemester,
  getSlotsForWeekday,
  getSubjects,
  updateSubject
} from '../../db/actions'
import { bunkInfo } from '../../lib/academics/attendance'
import { useSettings } from '../../hooks/useSettings'
import { addDays, keyToDate, todayKey } from '../../lib/dates'
import { plural } from '../../lib/intl'
import { DEFAULT_SUBJECT_COLOR } from '../../lib/subjectColors'
import type { Slot, Subject } from '../../types'
import { SectionLabel } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { cn } from '../../lib/cn'

export function AttendanceTab() {
  const { t } = useTranslation()
  const [addOpen, setAddOpen] = useState(false)
  const [viewSubject, setViewSubject] = useState<Subject | null>(null)
  const { settings } = useSettings()
  const semester = useLiveQuery(() => getCurrentSemester(), [])
  const subjects = useLiveQuery(() => getSubjects(), [])
  const defaultTarget = settings.academics.defaultAttendanceTarget

  const activeSubjects = subjects?.filter((s) => s.semesterId === semester?.id && !s.archived) ?? []

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div>
          <SectionLabel>{t('academics.tabAttendance')}</SectionLabel>
          <h2 className="mt-2 font-display text-[20px] leading-tight">{t('academics.tabAttendance')}</h2>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          aria-label={t('academics.addSubject')}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-accent text-on-accent hover:bg-accent-hover focus-ring"
        >
          <Plus size={16} weight="bold" />
        </button>
      </div>

      {semester ? <MissedPrompt semesterId={semester.id ?? 0} /> : null}

      {activeSubjects.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <div className="mx-auto text-line" aria-hidden="true" />
          <p className="mt-2 text-sm text-muted">{t('academics.attendance.noSubject')}</p>
          <p className="mt-0.5 text-[11px] text-muted">{t('academics.attendance.noSubjectHint')}</p>
        </div>
      ) : (
        <div className="px-4 space-y-3">
          {activeSubjects.map((subj) => (
            <SubjectRow key={subj.id} subject={subj} defaultTarget={defaultTarget} onPress={() => setViewSubject(subj)} />
          ))}
        </div>
      )}

      <SubjectForm
        open={addOpen || viewSubject != null}
        onClose={() => { setAddOpen(false); setViewSubject(null) }}
        subject={viewSubject}
        onSave={async (values) => {
          if (viewSubject?.id != null) {
            await updateSubject(viewSubject.id, values)
          } else if (semester) {
            const now = new Date().toISOString()
            await addSubject({ ...values, semesterId: semester.id ?? 0, createdAt: now, updatedAt: now, archived: false })
          }
          setAddOpen(false)
          setViewSubject(null)
        }}
      />
    </div>
  )
}

/** "Kal ki N classes mark nahi hui" — shown only inside the Attendance tab. */
function MissedPrompt({ semesterId }: { semesterId: number }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const yesterday = addDays(todayKey(), -1)
  const weekday = keyToDate(yesterday).getDay()
  const slots = useLiveQuery(() => getSlotsForWeekday(semesterId, weekday), [semesterId, weekday])
  const records = useLiveQuery(
    () => db.attendance.where('date').equals(yesterday).toArray(),
    [yesterday]
  )
  const subjects = useLiveQuery(() => getSubjects(semesterId), [semesterId])

  if (!slots || !records) return null
  const missing = slots.filter((slot) => !records.some((record) => record.slotId === slot.id))
  if (missing.length === 0) return null

  const text = plural('academics.attendance.missed', missing.length)

  async function mark(slot: Slot, status: 'present' | 'absent' | 'cancelled') {
    const now = new Date().toISOString()
    await addAttendance({
      semesterId,
      subjectId: slot.subjectId,
      slotId: slot.id ?? null,
      date: yesterday,
      status,
      markedAt: now,
      updatedAt: now
    })
  }

  return (
    <div className="mx-4 rounded-[2px] border border-accent/40 bg-accent-soft px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] text-accent-text">{text}</p>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="min-h-[44px] shrink-0 px-2 text-[11px] font-medium text-accent-text underline decoration-accent-text/40 underline-offset-4 focus-ring"
        >
          {open ? t('academics.attendance.close') : t('academics.attendance.mark')}
        </button>
      </div>
      {open && (
        <ul className="mt-1 space-y-2 pb-1">
          {missing.map((slot) => {
            const subject = subjects?.find((s) => s.id === slot.subjectId)
            return (
              <li key={slot.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-[11px] text-ink">
                  {subject?.name ?? t('academics.empty')} · {slot.startTime}
                </span>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => void mark(slot, 'present')}
                    className="h-11 rounded-[2px] border border-success px-2 text-[11px] text-success focus-ring"
                  >
                    {t('academics.attendance.present')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void mark(slot, 'absent')}
                    className="h-11 rounded-[2px] border border-danger px-2 text-[11px] text-danger focus-ring"
                  >
                    {t('academics.attendance.absent')}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

interface SubjectRowProps {
  subject: Subject
  defaultTarget: number
  onPress: () => void
}

function SubjectRow({ subject, defaultTarget, onPress }: SubjectRowProps) {
  const { t } = useTranslation()
  const [records, setRecords] = useState<Array<{ id: number; status: string; date: string }>>([])
  const [loaded, setLoaded] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [manualAtt, setManualAtt] = useState(subject.manualAttended)
  const [manualTot, setManualTot] = useState(subject.manualTotal)

  const subjectId = subject.id ?? 0

  const loadRecords = useCallback(async () => {
    const all = await db.attendance.where('subjectId').equals(subjectId).toArray()
    setRecords(all.map((r) => ({ id: r.id ?? 0, status: r.status, date: r.date })))
    setLoaded(true)
  }, [subjectId])

  useEffect(() => {
    void loadRecords()
  }, [loadRecords])

  const target = subject.attendanceTarget ?? defaultTarget
  const attended = records.filter((r) => r.status === 'present').length + manualAtt
  const total = records.length + manualTot
  const info = bunkInfo(attended, total, target)

  const pctColor = info.percentage == null ? 'text-muted' : info.percentage >= target ? 'text-success' : info.percentage < target - 5 ? 'text-danger' : 'text-accent-text'
  const barColor =
    info.percentage == null
      ? 'rgb(var(--line))'
      : info.percentage >= target
        ? 'rgb(var(--success))'
        : info.percentage < target - 5
          ? 'rgb(var(--danger))'
          : 'rgb(var(--warning))'

  if (!loaded) {
    return (
      <div className="px-4 py-4 animate-pulse">
        <div className="h-10 bg-surface-2 rounded w-3/4" />
        <div className="h-10 bg-surface-2 rounded w-1/2 mt-2" />
      </div>
    )
  }

  return (
    <div className="rounded-[2px] border border-line px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 hover:bg-surface-2 cursor-pointer" onClick={onPress} role="button" tabIndex={0} onKeyDown={(e: React.KeyboardEvent) => e.key === 'Enter' && onPress()}>
          <p className="selectable text-[13px] text-ink">{subject.name}</p>
          <p className="mt-0.5 text-[11px] text-muted">{subject.code} • {subject.type === 'lab' ? t('academics.typeLab') : t('academics.typeTheory')}</p>
        </div>
        <div className="text-right">
          <p className={cn('text-[15px] font-display font-bold', pctColor)}>
            {info.percentage == null ? '—' : info.percentage.toFixed(1) + '%'}
          </p>
          <p className="text-[10px] text-muted">{info.attended}/{info.total}</p>
        </div>
      </div>
      <div className="mt-2 h-2 w-full bg-surface-2 rounded-full overflow-hidden">
        <div
          className="h-full transition-all duration-500"
          style={{
            width: info.percentage == null ? 0 : Math.min(100, info.percentage),
            backgroundColor: barColor
          }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
        <span className="text-muted">
          {info.canMiss > 0
            ? t('academics.attendance.canMiss', { count: info.canMiss })
            : info.mustAttend > 0
              ? t('academics.attendance.mustAttend', { count: info.mustAttend })
              : t('academics.attendance.atTarget')}
        </span>
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="text-[11px] text-muted underline decoration-line underline-offset-4 hover:text-accent-text focus-ring"
        >
          {t('academics.attendance.editHistory')}
        </button>
      </div>

      {editOpen && (
        <div className="mt-3 space-y-3 border-t border-line pt-3">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted">{t('academics.manualEntry')}</p>
            <div className="flex gap-2">
              <Input type="number" min={0} value={String(manualAtt)} aria-label={t('academics.manualAttended')} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setManualAtt(Number(event.target.value) || 0)} className="w-24 h-10" />
              <Input type="number" min={0} value={String(manualTot)} aria-label={t('academics.manualTotal')} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setManualTot(Number(event.target.value) || 0)} className="w-24 h-10" />
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setEditOpen(false)}>
              {t('academics.cancel')}
            </Button>
            <Button size="sm" onClick={() => saveManual(subject.id ?? 0, manualAtt, manualTot)}>
              {t('academics.attendance.manualSave')}
            </Button>
          </div>
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted">{t('academics.attendance.history')}</p>
            <ul className="max-h-40 overflow-y-auto space-y-1">
              {records.map((r) => (
                <li key={`${r.date}-${r.status}`} className="flex items-center justify-between gap-2 px-2 py-1 text-[11px]">
                  <span>{r.date}</span>
                  <span className={cn('text-xs font-medium', r.status === 'present' ? 'text-success' : r.status === 'absent' ? 'text-danger' : 'text-muted')}>
                    {r.status === 'present'
                      ? t('academics.attendance.present')
                      : r.status === 'absent'
                        ? t('academics.attendance.absent')
                        : t('academics.attendance.cancelled')}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); void deleteRecord(r.id) }}
                    aria-label={t('academics.attendance.deleteAria')}
                    className="grid h-11 w-11 place-items-center text-muted hover:text-danger"
                  >
                    <X size={12} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )

  async function saveManual(id: number, att: number, tot: number) {
    await updateSubject(id, { manualAttended: att, manualTotal: tot })
    setManualAtt(att)
    setManualTot(tot)
    setEditOpen(false)
  }

  async function deleteRecord(id: number) {
    await deleteAttendance(id)
    setRecords(records.filter((r) => r.id !== id))
  }
}

interface SubjectFormProps {
  open: boolean
  onClose: () => void
  subject: Subject | null
  onSave: (values: { name: string; code: string; type: 'theory' | 'lab'; credits: number; teacher: string | null; color: string; attendanceTarget: number | null; manualAttended: number; manualTotal: number; grade: string | null }) => Promise<void>
}

export function SubjectForm({ open, onClose, subject, onSave }: SubjectFormProps) {
  const { t } = useTranslation()
  const [name, setName] = useState(subject?.name ?? '')
  const [code, setCode] = useState(subject?.code ?? '')
  const [type, setType] = useState(subject?.type ?? 'theory')
  const [credits, setCredits] = useState(String(subject?.credits ?? 3))
  const [teacher, setTeacher] = useState(subject?.teacher ?? '')
  const [color, setColor] = useState(subject?.color ?? DEFAULT_SUBJECT_COLOR)
  const [target, setTarget] = useState(String(subject?.attendanceTarget ?? ''))
  const [manualAtt, setManualAtt] = useState(String(subject?.manualAttended ?? 0))
  const [manualTot, setManualTot] = useState(String(subject?.manualTotal ?? 0))
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!name.trim()) return
    setBusy(true)
    try {
      await onSave({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        type,
        credits: Number(credits) || 0,
        teacher: teacher.trim() || null,
        color,
        attendanceTarget: target ? Number(target) : null,
        manualAttended: Number(manualAtt) || 0,
        manualTotal: Number(manualTot) || 0,
        grade: null
      })
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={t('academics.subjectAria')}>
      <button type="button" aria-label={t('academics.closeAria')} className="absolute inset-0 bg-overlay" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md animate-rise rounded-[3px] border border-line bg-surface shadow-paper mx-4 sm:mx-0">
        <div className="px-4 pt-4">
          <SectionLabel>{subject ? t('academics.editSubject') : t('academics.addSubject')}</SectionLabel>
        </div>
        <div className="px-4 pb-4 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.subjectName')}</span>
            <Input value={name} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setName(event.target.value)} autoFocus maxLength={100} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.shortCode')}</span>
            <Input value={code} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setCode(event.target.value)} maxLength={20} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.type')}</span>
            <select value={type} onChange={(event: React.ChangeEvent<HTMLSelectElement>) => setType(event.target.value as 'theory' | 'lab')} className={inputClass()}>
              <option value="theory">{t('academics.typeTheory')}</option>
              <option value="lab">{t('academics.typeLab')}</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.credits')}</span>
            <Input type="number" min={0} max={10} value={credits} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setCredits(event.target.value)} className="w-20" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.teacher')}</span>
            <Input value={teacher} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setTeacher(event.target.value)} maxLength={100} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.color')}</span>
            <Input type="color" value={color} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setColor(event.target.value)} className="h-10 w-20 cursor-pointer" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.attendanceTarget')}</span>
            <Input type="number" min={1} max={100} value={target} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setTarget(event.target.value)} className="w-20" />
            <span className="text-[10px] text-muted">{t('academics.targetGlobalDefault')}</span>
          </label>
          <div className="flex gap-2">
            <label className="block flex-1">
              <span className="mb-1 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.manualAttended')}</span>
              <Input type="number" min={0} value={manualAtt} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setManualAtt(event.target.value)} className="w-full h-10" />
            </label>
            <label className="block flex-1">
              <span className="mb-1 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.manualTotal')}</span>
              <Input type="number" min={0} value={manualTot} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setManualTot(event.target.value)} className="w-full h-10" />
            </label>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              {t('academics.cancel')}
            </Button>
            <Button onClick={submit} disabled={busy || !name.trim()}>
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
