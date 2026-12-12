import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Exam, ExamKind, Subject } from '../../types'
import { addExam, updateExam } from '../../db/actions'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { inputClass } from '../../components/ui/Input'
import { todayKey } from '../../lib/dates'

interface ExamDialogProps {
  open: boolean
  exam: Exam | null
  subjects: Subject[]
  semesterId: number | null
  onClose: () => void
}

const KINDS: ExamKind[] = ['mid_sem', 'end_sem', 'lab_viva', 'other']

export function ExamDialog({ open, exam, subjects, semesterId, onClose }: ExamDialogProps) {
  const { t } = useTranslation()
  const [subjectId, setSubjectId] = useState('')
  const [kind, setKind] = useState<ExamKind>('mid_sem')
  const [customName, setCustomName] = useState('')
  const [date, setDate] = useState(todayKey())
  const [startTime, setStartTime] = useState('')
  const [room, setRoom] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setSubjectId(exam ? String(exam.subjectId) : subjects[0]?.id != null ? String(subjects[0].id) : '')
    setKind(exam?.kind ?? 'mid_sem')
    setCustomName(exam?.customName ?? '')
    setDate(exam?.date ?? todayKey())
    setStartTime(exam?.startTime ?? '')
    setRoom(exam?.room ?? '')
    setNotes(exam?.notes ?? '')
  }, [open, exam, subjects])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!subjectId || !date || semesterId == null) return
    setSaving(true)
    const payload = {
      subjectId: Number(subjectId),
      semesterId,
      kind,
      customName: kind === 'other' ? customName.trim().slice(0, 100) || null : null,
      date,
      startTime: startTime || null,
      room: room.trim() || null,
      notes: notes.trim().slice(0, 1000)
    }
    if (exam?.id != null) await updateExam(exam.id, payload)
    else await addExam(payload)
    setSaving(false)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={exam ? t('academics.exams.editTitle') : t('academics.exams.addTitle')}
    >
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('academics.subjectLabel')}</span>
          <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} className={inputClass()}>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('academics.exams.kind')}</span>
          <select value={kind} onChange={(event) => setKind(event.target.value as ExamKind)} className={inputClass()}>
            {KINDS.map((value) => (
              <option key={value} value={value}>
                {t(`academics.exams.kinds.${value}`)}
              </option>
            ))}
          </select>
        </label>

        {kind === 'other' && (
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('academics.exams.customName')}</span>
            <input
              value={customName}
              onChange={(event) => setCustomName(event.target.value)}
              maxLength={100}
              className={inputClass()}
            />
          </label>
        )}

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('academics.exams.date')}</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} required className={inputClass()} />
          </label>
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('academics.exams.time')}</span>
            <input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} className={inputClass()} />
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('academics.exams.room')}</span>
          <input value={room} onChange={(event) => setRoom(event.target.value)} maxLength={80} className={inputClass()} />
        </label>

        <label className="block">
          <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('academics.exams.notes')}</span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            maxLength={1000}
            className={inputClass('h-auto min-h-[5rem] py-2')}
          />
        </label>

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={saving || !subjectId || !date}>
            {saving ? t('common.saving') : t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
