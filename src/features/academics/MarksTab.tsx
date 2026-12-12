import { useCallback, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Plus } from '@phosphor-icons/react'
import { db } from '../../db/db'
import {
  addAssessment,
  getCurrentSemester,
  getSubjects
} from '../../db/actions'
import { summarizeMarks } from '../../lib/academics/marks'
import { calculateSgpa, calculateCgpa, formatSgpa, formatCgpa, formatPercentage } from '../../lib/academics/sgpa'
import { useSettings } from '../../hooks/useSettings'
import type { Subject } from '../../types'
import { SectionLabel } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'

interface AssessmentUI {
  id: number
  name: string
  obtained: number
  max: number
  weightage: number
}

export function MarksTab() {
  const { t } = useTranslation()
  const [addOpen, setAddOpen] = useState(false)
  const [viewSubject, setViewSubject] = useState<Subject | null>(null)
  const [showSgpa, setShowSgpa] = useState(false)
  const { settings } = useSettings()
  const semester = useLiveQuery(() => getCurrentSemester(), [])
  const subjects = useLiveQuery(() => getSubjects(), [])

  const activeSubjects = subjects?.filter((s) => s.semesterId === semester?.id && !s.archived) ?? []

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div>
          <SectionLabel>{t('academics.tabMarks')}</SectionLabel>
          <h2 className="mt-2 font-display text-[20px] leading-tight">{t('academics.tabMarks')}</h2>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          aria-label={t('academics.marks.addAssessment')}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-accent text-on-accent hover:bg-accent-hover focus-ring"
        >
          <Plus size={16} weight="bold" />
        </button>
      </div>

      {activeSubjects.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <div className="mx-auto text-line" aria-hidden="true" />
          <p className="mt-2 text-sm text-muted">{t('academics.marks.noSubject')}</p>
          <p className="mt-0.5 text-[11px] text-muted">{t('academics.marks.noSubjectHint')}</p>
        </div>
      ) : (
        <div className="px-4 space-y-3">
          {activeSubjects.map((subj) => (
            <SubjectMarksRow key={subj.id} subject={subj} onPress={() => setViewSubject(subj)} />
          ))}
        </div>
      )}

      <AssessmentForm
        open={addOpen || viewSubject != null}
        onClose={() => { setAddOpen(false); setViewSubject(null) }}
        subject={viewSubject}
        onSave={async (values) => {
          if (viewSubject?.id != null && semester) {
            const now = new Date().toISOString()
            await addAssessment({ ...values, subjectId: viewSubject.id ?? 0, semesterId: semester.id ?? 0, createdAt: now, updatedAt: now })
          }
          setAddOpen(false)
          setViewSubject(null)
        }}
      />

      {showSgpa && <SgpaSection subjects={activeSubjects} academics={settings.academics} />}

      <div className="px-4 pt-2">
        <button
          type="button"
          onClick={() => setShowSgpa(!showSgpa)}
          className="text-[12px] text-muted underline decoration-line underline-offset-4 hover:text-accent-text focus-ring"
        >
          {showSgpa ? t('academics.marks.hideSgpa') : t('academics.marks.showSgpa')}
        </button>
      </div>
    </div>
  )
}

function SubjectMarksRow({ subject, onPress }: { subject: Subject; onPress: () => void }) {
  const { t } = useTranslation()
  const [assessments, setAssessments] = useState<AssessmentUI[]>([])
  const [loaded, setLoaded] = useState(false)

  const subjectId = subject.id ?? 0

  const loadAssessments = useCallback(async () => {
    const all = await dbGetAssessments(subjectId)
    setAssessments(
      all.map((a) => ({
        id: a.id ?? 0,
        name: a.name,
        obtained: a.obtained,
        max: a.max,
        weightage: a.weightage
      }))
    )
    setLoaded(true)
  }, [subjectId])

  useEffect(() => {
    void loadAssessments()
  }, [loadAssessments])

  if (!loaded) return null

  const summary = summarizeMarks(
    assessments.map((a) => ({ obtained: a.obtained, max: a.max, weightage: a.weightage }))
  )

  return (
    <div className="rounded-[2px] border border-line px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 hover:bg-surface-2 cursor-pointer" onClick={onPress} role="button" tabIndex={0}>
          <p className="selectable text-[13px] text-ink">{subject.name}</p>
          <p className="mt-0.5 text-[11px] text-muted">{subject.code}</p>
        </div>
        <div className="text-right">
          <p className="text-[15px] font-display font-bold text-ink">
            {summary.percentage == null ? '—' : summary.percentage.toFixed(1) + '%'}
          </p>
          <p className="text-[10px] text-muted">
            {t('academics.marks.weighted', {
              earned: summary.earnedWeighted.toFixed(1),
              total: summary.totalWeightage.toFixed(0)
            })}
          </p>
        </div>
      </div>
      {summary.pendingWeightage > 0 && (
        <p className="mt-1 text-[11px] text-muted">
          {t('academics.marks.pending', { weightage: summary.pendingWeightage.toFixed(0) })}
        </p>
      )}
    </div>
  )

  async function dbGetAssessments(subjectId: number) {
    return db.assessments.where('subjectId').equals(subjectId).toArray()
  }
}

interface AssessmentFormProps {
  open: boolean
  onClose: () => void
  subject: Subject | null
  onSave: (values: { name: string; obtained: number; max: number; weightage: number }) => Promise<void>
}

export function AssessmentForm({ open, onClose, onSave }: AssessmentFormProps) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [obtained, setObtained] = useState('')
  const [max, setMax] = useState('')
  const [weightage, setWeightage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!name.trim() || !obtained || !max || !weightage) return
    setBusy(true)
    try {
      await onSave({
        name: name.trim(),
        obtained: Number(obtained),
        max: Number(max),
        weightage: Number(weightage)
      })
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={t('academics.assessmentAria')}>
      <button type="button" aria-label={t('academics.closeAria')} className="absolute inset-0 bg-overlay" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md animate-rise rounded-[3px] border border-line bg-surface shadow-paper mx-4 sm:mx-0">
        <div className="px-4 pt-4">
          <SectionLabel>{t('academics.marks.addAssessment')}</SectionLabel>
        </div>
        <div className="px-4 pb-4 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.marks.assessmentName')}</span>
            <Input value={name} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setName(event.target.value)} autoFocus maxLength={100} />
          </label>
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.marks.obtained')}</span>
              <Input type="number" min={0} value={obtained} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setObtained(event.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.marks.maxMarks')}</span>
              <Input type="number" min={0} value={max} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setMax(event.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('academics.marks.weightage')}</span>
              <Input type="number" min={0} max={100} value={weightage} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setWeightage(event.target.value)} />
            </label>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              {t('academics.cancel')}
            </Button>
            <Button
              onClick={submit}
              disabled={busy || !name.trim() || !obtained || !max || !weightage}
            >
              {busy ? t('academics.saveBusy') : t('academics.save')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

interface SgpaSectionProps {
  subjects: Subject[]
  academics: { gradeScale: Array<{ grade: string; point: number }>; percentageMultiplier: number }
}

export function SgpaSection({ subjects, academics }: SgpaSectionProps) {
  const { t } = useTranslation()
  const sgpaRes = calculateSgpa(
    subjects.map((s) => ({
      subjectId: s.id ?? 0,
      subjectName: s.name,
      credits: s.credits,
      grade: s.grade
    })),
    academics.gradeScale
  )

  const cgpaSemesters = subjects.map((s) => {
    const found = sgpaRes.subjects.find((x) => x.subjectId === (s.id ?? 0))
    const sp = s.grade ? (found?.gradePoint ?? 0) : 0
    return { label: s.name, credits: s.credits, sgpa: sp, isManual: false }
  })
  const cgpaRes = calculateCgpa(cgpaSemesters, academics.percentageMultiplier)

  return (
    <div className="rounded-[2px] border border-line p-4">
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div>
          <SectionLabel>{t('academics.marks.sgpaCalculator')}</SectionLabel>
          <h3 className="mt-1 font-display text-lg leading-tight">{t('academics.marks.sgpaHeading')}</h3>
        </div>
      </div>
      <div className="px-4 space-y-3">
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-[2px] border border-line p-3">
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted">{t('academics.marks.totalCredits')}</p>
            <p className="text-[18px] font-display font-bold text-ink">{sgpaRes.totalCredits}</p>
          </div>
          <div className="rounded-[2px] border border-line p-3">
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted">SGPA</p>
            <p className="text-[18px] font-display font-bold text-accent-text">{formatSgpa(sgpaRes.sgpa)}</p>
          </div>
        </div>
        <p className="mt-1 text-[11px] text-muted">{t('academics.marks.onlyGraded')}</p>
      </div>

      <div className="border-t border-line pt-4 px-4">
        <SectionLabel>{t('academics.marks.cgpaCalculator')}</SectionLabel>
        <h3 className="mt-1 font-display text-lg leading-tight">{t('academics.marks.cgpaHeading')}</h3>
        <div className="px-4 space-y-3">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-[2px] border border-line p-3">
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted">{t('academics.marks.totalCredits')}</p>
              <p className="text-[18px] font-display font-bold text-ink">{cgpaRes.totalCredits}</p>
            </div>
            <div className="rounded-[2px] border border-line p-3">
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted">CGPA</p>
              <p className="text-[18px] font-display font-bold text-accent-text">{formatCgpa(cgpaRes.cgpa)}</p>
            </div>
            <div className="rounded-[2px] border border-line p-3">
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted">{t('academics.marks.percentage')}</p>
              <p className="text-[18px] font-display font-bold text-accent-text">{formatPercentage(cgpaRes.percentage)}</p>
            </div>
          </div>
          <p className="mt-1 text-[11px] text-muted">
            {t('academics.marks.estimateNote', {
              label: t('academics.marks.estimateLabel'),
              multiplier: academics.percentageMultiplier
            })}
          </p>
        </div>
      </div>
    </div>
  )
}
