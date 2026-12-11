import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import {
  Calendar,
  GraduationCap,
  Newspaper,
  Percent,
  Plus
} from '@phosphor-icons/react'
import { addSemester, getSemesters, setCurrentSemester } from '../../db/actions'
import { Card, SectionLabel } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { cn } from '../../lib/cn'
import { TimetableTab } from './TimetableTab'
import { AttendanceTab } from './AttendanceTab'
import { MarksTab } from './MarksTab'

/** One-time auto-created first semester, safe against StrictMode double runs. */
let firstSemester: Promise<void> | null = null
function ensureFirstSemester(): Promise<void> {
  if (!firstSemester) {
    firstSemester = (async () => {
      const list = await getSemesters()
      if (list.length === 0) await addSemester('Semester 1')
    })().catch(() => {
      firstSemester = null
    })
  }
  return firstSemester
}

export function AcademicsPage() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'timetable' | 'attendance' | 'marks'>('timetable')
  const [semesterMenuOpen, setSemesterMenuOpen] = useState(false)
  const semesters = useLiveQuery(() => getSemesters(), [])

  useEffect(() => {
    void ensureFirstSemester()
  }, [])

  function startNewSemester() {
    const label = prompt(t('academics.newSemester'), `Semester ${(semesters?.length ?? 0) + 1}`)
    if (!label || !label.trim()) return
    void addSemester(label.trim()).then(() => setSemesterMenuOpen(false))
  }

  return (
    <div className="space-y-4">
      <Card className="flex h-full flex-col rounded-[2px]">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>{t('academics.title')}</SectionLabel>
            <h2 className="mt-2 font-display text-[20px] leading-tight">{t('academics.title')}</h2>
          </div>
          <button
            type="button"
            onClick={() => setSemesterMenuOpen(true)}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
            aria-label={t('academics.semesterAria')}
          >
            <GraduationCap size={16} weight="bold" />
          </button>
        </div>

        <div className="px-4 space-y-2 border-t border-line pt-4">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">{t('academics.semester')}</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {semesters ? (
              semesters.map((sem) => (
                <button
                  key={sem.id}
                  type="button"
                  onClick={() => {
                    void setCurrentSemester(sem.id ?? 0)
                    setSemesterMenuOpen(false)
                  }}
                  className={cn(
                    'min-h-[44px] shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-medium transition-colors focus-ring',
                    sem.isCurrent ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
                  )}
                >
                  {sem.label} {sem.isCurrent && <span className="text-[10px] uppercase tracking-wider text-accent-text">{t('academics.currentBadge')}</span>}
                </button>
              ))
            ) : null}
            {!semesterMenuOpen && (
              <button
                type="button"
                onClick={() => setSemesterMenuOpen(true)}
                className="min-h-[44px] shrink-0 px-3 py-1.5 rounded-full border border-dashed text-[11px] text-muted hover:border-accent/50 hover:text-accent-text focus-ring"
              >
                <Plus size={14} /> {t('academics.startNewSemester')}
              </button>
            )}
          </div>
        </div>

        <div className="flex gap-1 px-4 py-2 border-b border-line overflow-x-auto">
          {[
            { key: 'timetable' as const, label: t('academics.tabTimetable'), Icon: Calendar },
            { key: 'attendance' as const, label: t('academics.tabAttendance'), Icon: Newspaper },
            { key: 'marks' as const, label: t('academics.tabMarks'), Icon: Percent }
          ].map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                'min-h-[44px] shrink-0 px-4 py-2 rounded-[2px] border text-[12px] font-medium transition-colors focus-ring',
                tab === key
                  ? 'border-accent bg-accent-soft text-accent-text'
                  : 'border-transparent text-muted hover:border-line hover:text-ink'
              )}
            >
              <Icon size={15} className="shrink-0" />
              {label}
            </button>
          ))}
        </div>

        <div className="px-4 pb-6">
          {tab === 'timetable' && <TimetableTab />}
          {tab === 'attendance' && <AttendanceTab />}
          {tab === 'marks' && <MarksTab />}
        </div>
      </Card>

      {semesterMenuOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={t('academics.semester')}>
          <button type="button" aria-label={t('academics.closeAria')} className="absolute inset-0 bg-overlay" onClick={() => setSemesterMenuOpen(false)} />
          <div className="relative z-10 w-full max-w-md animate-rise rounded-t-[8px] border border-line bg-surface pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-paper">
            <div className="px-5 py-4 border-b border-line">
              <h3 className="font-display text-lg leading-tight">{t('academics.semesterDialogTitle')}</h3>
            </div>
            <div className="px-5 py-4 space-y-4">
              <p className="text-[12px] text-muted">{t('academics.semesterDialogBody')}</p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="ghost" onClick={() => setSemesterMenuOpen(false)}>
                  {t('academics.cancel')}
                </Button>
                <Button onClick={startNewSemester}>{t('academics.save')}</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
