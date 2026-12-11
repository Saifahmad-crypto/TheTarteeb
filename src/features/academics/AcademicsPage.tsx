import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Calendar,
  GraduationCap,
  Newspaper,
  Percent,
  Plus
} from '@phosphor-icons/react'
import { addSemester, getSemesters, setCurrentSemester } from '../../db/actions'
import { ACADEMICS } from './strings'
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
  const [tab, setTab] = useState<'timetable' | 'attendance' | 'marks'>('timetable')
  const [semesterMenuOpen, setSemesterMenuOpen] = useState(false)
  const semesters = useLiveQuery(() => getSemesters(), [])

  useEffect(() => {
    void ensureFirstSemester()
  }, [])

  function startNewSemester() {
    const label = prompt(ACADEMICS.newSemester, `Semester ${(semesters?.length ?? 0) + 1}`)
    if (!label || !label.trim()) return
    void addSemester(label.trim()).then(() => setSemesterMenuOpen(false))
  }

  return (
    <div className="space-y-4">
      <Card className="flex h-full flex-col rounded-[2px]">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>{ACADEMICS.title}</SectionLabel>
            <h2 className="mt-2 font-display text-[20px] leading-tight">{ACADEMICS.title}</h2>
          </div>
          <button
            type="button"
            onClick={() => setSemesterMenuOpen(true)}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
            aria-label="Semester chuno"
          >
            <GraduationCap size={16} weight="bold" />
          </button>
        </div>

        <div className="px-4 space-y-2 border-t border-line pt-4">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">{ACADEMICS.semester}</p>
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
                    sem.isCurrent ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:border-accent/50 hover:text-accent'
                  )}
                >
                  {sem.label} {sem.isCurrent && <span className="text-[10px] uppercase tracking-wider text-accent">current</span>}
                </button>
              ))
            ) : null}
            {!semesterMenuOpen && (
              <button
                type="button"
                onClick={() => setSemesterMenuOpen(true)}
                className="min-h-[44px] shrink-0 px-3 py-1.5 rounded-full border border-dashed text-[11px] text-muted hover:border-accent/50 hover:text-accent focus-ring"
              >
                <Plus size={14} /> {ACADEMICS.startNewSemester}
              </button>
            )}
          </div>
        </div>

        <div className="flex gap-1 px-4 py-2 border-b border-line overflow-x-auto">
          {[
            { key: 'timetable' as const, label: ACADEMICS.tabTimetable, Icon: Calendar },
            { key: 'attendance' as const, label: ACADEMICS.tabAttendance, Icon: Newspaper },
            { key: 'marks' as const, label: ACADEMICS.tabMarks, Icon: Percent }
          ].map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                'min-h-[44px] shrink-0 px-4 py-2 rounded-[2px] border text-[12px] font-medium transition-colors focus-ring',
                tab === key
                  ? 'border-accent bg-accent-soft text-accent'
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
        <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Semester">
          <button type="button" aria-label="Band karo" className="absolute inset-0 bg-scrim/40" onClick={() => setSemesterMenuOpen(false)} />
          <div className="relative z-10 w-full max-w-md animate-rise rounded-t-[8px] border border-line bg-surface pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-paper">
            <div className="px-5 py-4 border-b border-line">
              <h3 className="font-display text-lg leading-tight">{ACADEMICS.startNewSemester}</h3>
            </div>
            <div className="px-5 py-4 space-y-4">
              <p className="text-[12px] text-muted">
                Purana semester data waisa hi rahega. Naya semester current ban jayega.
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="ghost" onClick={() => setSemesterMenuOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={startNewSemester}>
                  {ACADEMICS.save}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
