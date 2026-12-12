import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Subject, SyllabusUnit } from '../../types'
import {
  addSyllabusChapter,
  addSyllabusUnit,
  getSyllabusUnits
} from '../../db/actions'
import { parseBulkChapters } from './syllabus'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { inputClass } from '../../components/ui/Input'

interface BulkAddDialogProps {
  open: boolean
  subject: Subject | null
  units: SyllabusUnit[]
  onClose: () => void
}

export function BulkAddDialog({ open, subject, units, onClose }: BulkAddDialogProps) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [targetUnitId, setTargetUnitId] = useState<string>('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!subject?.id || !subject.semesterId) return
    const sections = parseBulkChapters(text)
    if (sections.length === 0) return
    setSaving(true)
    try {
      const existing = await getSyllabusUnits(subject.id)
      let generalUnitId: number | null = targetUnitId ? Number(targetUnitId) : null

      for (const section of sections) {
        if (section.heading) {
          const found = existing.find(
            (unit) => unit.title.toLowerCase() === section.heading!.toLowerCase()
          )
          const unitId =
            found?.id ??
            (await addSyllabusUnit(subject.id, subject.semesterId, section.heading))
          if (found?.id == null) {
            existing.push({
              id: unitId,
              subjectId: subject.id,
              semesterId: subject.semesterId,
              title: section.heading,
              order: existing.length,
              createdAt: '',
              updatedAt: ''
            })
          }
          for (const chapter of section.chapters) {
            await addSyllabusChapter(unitId, subject.id, subject.semesterId, chapter)
          }
        } else {
          if (generalUnitId == null) {
            generalUnitId = await addSyllabusUnit(
              subject.id,
              subject.semesterId,
              t('academics.syllabus.generalUnit')
            )
          }
          for (const chapter of section.chapters) {
            await addSyllabusChapter(generalUnitId, subject.id, subject.semesterId, chapter)
          }
        }
      }
      setText('')
      setTargetUnitId('')
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('academics.syllabus.bulkTitle')}
      subtitle={subject?.name}
    >
      <form onSubmit={submit} className="space-y-4">
        <p className="label-text leading-relaxed text-muted">{t('academics.syllabus.bulkHint')}</p>

        {units.length > 0 && (
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">
              {t('academics.syllabus.bulkTarget')}
            </span>
            <select
              value={targetUnitId}
              onChange={(event) => setTargetUnitId(event.target.value)}
              className={inputClass()}
            >
              <option value="">{t('academics.syllabus.bulkNoHeading')}</option>
              {units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.title}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="block">
          <span className="mb-1.5 block label-text uppercase tracking-label text-label">
            {t('academics.syllabus.bulkText')}
          </span>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={8}
            placeholder={t('academics.syllabus.bulkPlaceholder')}
            className={inputClass('h-auto min-h-[10rem] py-2 leading-relaxed')}
          />
        </label>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={saving || !text.trim()}>
            {saving ? t('common.saving') : t('academics.syllabus.bulkSubmit')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
