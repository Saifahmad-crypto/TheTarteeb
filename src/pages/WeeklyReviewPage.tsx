import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { CalendarCheck, Check, Notebook } from '@phosphor-icons/react'
import { db } from '../db/db'
import { deleteItem, scheduleToday, setItemKind, updateItem, assignToProject } from '../db/actions'
import { createNote } from '../db/notes'
import {
  completeReview,
  getReview,
  listReviews,
  saveDraftReview,
  setReviewGoalDone,
  updateReviewAnswers
} from '../db/weeklyReview'
import { useSettings } from '../hooks/useSettings'
import { todayKey, addDays } from '../lib/dates'
import { buildSnapshot, overdueItems, upcomingWeekItems, staleItems, reviewWeekKey } from '../lib/weeklyReview'
import { setWeeklyFocus, parseWeeklyFocus } from '../lib/weeklyFocus'
import { getMeta } from '../db/actions'
import { snapshotItem, pushUndo } from '../lib/undoService'
import { namazWeekStats } from '../features/namaz/stats'
import { weekRangeFor } from '../lib/stats'
import type { Item, Page, WeeklyReview } from '../types'
import { Button } from '../components/ui/Button'
import { Card, SectionLabel } from '../components/ui/Card'
import { Input } from '../components/ui/Input'

const STEP_DEFS = [
  { id: 'lookback', labelKey: 'weeklyReview.stepLookback' },
  { id: 'reflect', labelKey: 'weeklyReview.stepReflect' },
  { id: 'cleanup', labelKey: 'weeklyReview.stepCleanup' },
  { id: 'plan', labelKey: 'weeklyReview.stepPlan' },
  { id: 'done', labelKey: 'weeklyReview.stepDone' }
] as const

export function WeeklyReviewPage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const today = todayKey()
  const cfg = settings.weeklyReview
  const weekKey = reviewWeekKey(today, settings.weekStartsOn, cfg.day)

  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? []
  const items = useLiveQuery(() => db.items.toArray(), []) ?? []
  const habitLogs = useLiveQuery(() => db.habitLogs.toArray(), []) ?? []
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) ?? []
  const attendance = useLiveQuery(() => db.attendance.toArray(), []) ?? []
  const exams = useLiveQuery(() => db.exams.toArray(), []) ?? []
  const namazLogs = useLiveQuery(() => db.namazLogs.toArray(), []) ?? []
  const review = useLiveQuery(() => getReview(weekKey), [weekKey])
  const history = useLiveQuery(() => listReviews(), []) ?? []
  const weeklyFocusRaw = useLiveQuery(() => getMeta('weeklyFocus'), [])

  const [answers, setAnswers] = useState({ wentWell: '', gotInTheWay: '', changeOne: '' })
  const [goals, setGoals] = useState<Array<{ id: string; text: string }>>([])
  const [focusProjectId, setFocusProjectId] = useState<number | null>(null)
  const [dismissedStale, setDismissedStale] = useState<Set<number>>(new Set())
  const [rescheduleDates, setRescheduleDates] = useState<Record<number, string>>({})
  const [noteSavedFor, setNoteSavedFor] = useState<string | null>(null)
  const [viewingPast, setViewingPast] = useState<string | null>(null)
  const initializedRef = useRef(false)

  const range = weekRangeFor(weekKey, settings.weekStartsOn)
  const previousReview = history.find((r) => r.weekStart < weekKey) ?? null

  useEffect(() => {
    if (initializedRef.current || review === undefined) return
    initializedRef.current = true
    if (review) {
      setAnswers(review.answers)
      setGoals(review.goals.map((g) => ({ id: g.id, text: g.text })))
      setFocusProjectId(review.focusProjectId)
    } else {
      const parsed = parseWeeklyFocus(weeklyFocusRaw)
      if (parsed?.weekStart === weekKey) setFocusProjectId(parsed.projectId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review])

  const prayerLine = (() => {
    if (!cfg.includePrayer) return null
    const stats = namazWeekStats(namazLogs, range.days, today)
    return t('weeklyReview.prayerLine', { marked: stats.marked, total: stats.total })
  })()

  const liveSnapshot = buildSnapshot({
    sessions,
    items,
    habitLogs,
    subjects,
    attendance,
    exams,
    focusGoalHistory: settings.focusGoalHistory,
    weekStart: weekKey,
    weekStartsOn: settings.weekStartsOn,
    today,
    defaultAttendanceTarget: settings.academics.defaultAttendanceTarget,
    previousReview,
    prayerLine
  })

  const shownSnapshot = review?.completedAt ? review.snapshot : liveSnapshot
  const overdue = overdueItems(items, today)
  const stale = staleItems(items, today).filter((i) => !dismissedStale.has(i.id!))
  const inbox = items.filter(
    (i) => !i.done && (i.kind === 'task' || i.kind === 'deadline') && !i.scheduledFor && i.projectId == null
  )
  const projects = items.filter((i) => i.kind === 'project' && !i.done)
  const soon = upcomingWeekItems(items, exams, today, 7)

  async function persistDraft() {
    await saveDraftReview(weekKey, {
      answers,
      goals: goals.map((g) => ({ id: g.id, text: g.text, done: review?.goals.find((r) => r.id === g.id)?.done ?? false })),
      focusProjectId
    })
  }

  async function finish() {
    const snapshot = buildSnapshot({
      sessions,
      items,
      habitLogs,
      subjects,
      attendance,
      exams,
      focusGoalHistory: settings.focusGoalHistory,
      weekStart: weekKey,
      weekStartsOn: settings.weekStartsOn,
      today,
      defaultAttendanceTarget: settings.academics.defaultAttendanceTarget,
      previousReview,
      prayerLine
    })
    await completeReview(
      weekKey,
      {
        answers,
        goals: goals.map((g) => ({ id: g.id, text: g.text, done: review?.goals.find((r) => r.id === g.id)?.done ?? false })),
        focusProjectId
      },
      snapshot
    )
  }

  async function saveAnswerAsNote(field: keyof typeof answers) {
    const text = answers[field].trim()
    if (!text) return
    await createNote({ body: text })
    setNoteSavedFor(field)
    window.setTimeout(() => setNoteSavedFor(null), 2500)
  }

  async function deleteWithUndo(item: Item) {
    const snapshot = await snapshotItem(item.id!)
    await deleteItem(item.id!)
    if (snapshot) pushUndo(snapshot)
  }

  function scrollToStep(id: string) {
    document.getElementById(`review-step-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const pastReview = viewingPast ? history.find((r) => r.weekStart === viewingPast) ?? null : null

  return (
    <div className="space-y-5">
      <Card>
        <div className="px-4 pb-4 pt-4">
          <SectionLabel>{t('weeklyReview.cardTitle')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('weeklyReview.cardBody')}</h2>
          <p className="mt-0.5 label-text text-muted">{t('weeklyReview.question')}</p>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={t('weeklyReview.cardTitle')}>
            {STEP_DEFS.map((step, i) => (
              <button
                key={step.id}
                type="button"
                onClick={() => scrollToStep(step.id)}
                className="focus-ring min-h-[44px] rounded-full border border-line px-3 label-text font-medium text-muted transition-colors hover:border-accent/50 hover:text-accent-text"
              >
                {i + 1}. {t(step.labelKey)}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {review?.completedAt && (
        <Card>
          <div className="flex items-start gap-2.5 px-4 py-4" role="status">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text" aria-hidden="true">
              <Check size={16} weight="bold" />
            </span>
            <div>
              <p className="text-sm font-medium text-ink">{t('weeklyReview.doneTitle')}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">{t('weeklyReview.doneBody')}</p>
            </div>
          </div>
        </Card>
      )}

      <section id="review-step-lookback" aria-label={t('weeklyReview.stepLookback')} className="scroll-mt-4">
        <Card>
          <div className="px-4 pb-4 pt-4">
            <SectionLabel>{t('weeklyReview.stepLookback')}</SectionLabel>
            {shownSnapshot ? (
              <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-ink">
                <li>
                  {t('weeklyReview.lookFocus', { minutes: shownSnapshot.focusMinutes })}{' '}
                  <span className="text-muted">
                    {t('weeklyReview.lookDelta', {
                      delta: shownSnapshot.focusDeltaMinutes > 0 ? `+${shownSnapshot.focusDeltaMinutes}` : `${shownSnapshot.focusDeltaMinutes}`
                    })}
                  </span>
                </li>
                <li>{t('weeklyReview.lookGoalDays', { count: shownSnapshot.goalMetDays })}</li>
                <li>{t('weeklyReview.lookTasksDone', { count: shownSnapshot.tasksDone })}</li>
                <li>{t('weeklyReview.lookHabits', { percent: shownSnapshot.habitPercent })}</li>
                {shownSnapshot.belowTargetSubjects.length > 0 && (
                  <li>{t('weeklyReview.lookBelowTarget', { subjects: shownSnapshot.belowTargetSubjects.join(', ') })}</li>
                )}
                <li>{t('weeklyReview.lookExams', { count: shownSnapshot.examsNext14Days })}</li>
                <li>{t('weeklyReview.lookStaleProjects', { count: shownSnapshot.staleProjects })}</li>
                {shownSnapshot.lastWeekGoalsTotal > 0 && (
                  <li>
                    {t('weeklyReview.lookLastGoals', {
                      done: shownSnapshot.lastWeekGoalsDone,
                      total: shownSnapshot.lastWeekGoalsTotal
                    })}
                  </li>
                )}
                {shownSnapshot.prayerLine && <li>{shownSnapshot.prayerLine}</li>}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">{t('weeklyReview.lookNone')}</p>
            )}
          </div>
        </Card>
      </section>

      <section id="review-step-reflect" aria-label={t('weeklyReview.stepReflect')} className="scroll-mt-4">
        <Card>
          <div className="space-y-5 px-4 py-4">
            <SectionLabel>{t('weeklyReview.stepReflect')}</SectionLabel>
            {(
              [
                ['wentWell', 'weeklyReview.reflectWell'],
                ['gotInTheWay', 'weeklyReview.reflectWay'],
                ['changeOne', 'weeklyReview.reflectChange']
              ] as const
            ).map(([field, labelKey]) => (
              <div key={field}>
                <label className="block">
                  <span className="label-text font-medium text-ink">{t(labelKey)}</span>
                  <textarea
                    value={answers[field]}
                    onChange={(event) => setAnswers((a) => ({ ...a, [field]: event.target.value }))}
                    onBlur={() => void persistDraft()}
                    rows={2}
                    className="mt-1.5 w-full rounded-[6px] border border-field-line bg-field px-3 py-2 text-sm leading-relaxed text-ink focus-ring"
                  />
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <Button variant="ghost" size="sm" disabled={!answers[field].trim()} onClick={() => void saveAnswerAsNote(field)}>
                    <Notebook size={13} /> {t('weeklyReview.saveAsNote')}
                  </Button>
                  {noteSavedFor === field && (
                    <span role="status" className="label-text text-success">
                      {t('notes.saved')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section id="review-step-cleanup" aria-label={t('weeklyReview.stepCleanup')} className="scroll-mt-4">
        <Card>
          <div className="space-y-5 px-4 py-4">
            <SectionLabel>{t('weeklyReview.stepCleanup')}</SectionLabel>

            {overdue.length > 0 && (
              <div>
                <p className="label-text font-medium text-ink">{t('weeklyReview.cleanupOverdue')}</p>
                <ul className="mt-2 divide-y divide-line">
                  {overdue.map((item) => (
                    <li key={item.id} className="py-2.5">
                      <p className="text-sm text-ink">{item.title}</p>
                      <p className="label-text text-muted">{t('weeklyReview.dueLabel', { date: item.dueDate ?? '' })}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={() => void scheduleToday(item.id!)}>
                          {t('common.today')}
                        </Button>
                        <span className="inline-flex items-center gap-1">
                          <Input
                            type="date"
                            value={rescheduleDates[item.id!] ?? addDays(today, 1)}
                            onChange={(event) =>
                              setRescheduleDates((d) => ({ ...d, [item.id!]: event.target.value }))
                            }
                            aria-label={t('weeklyReview.reschedule')}
                            className="h-11 w-[9.5rem]"
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              void updateItem(item.id!, { dueDate: rescheduleDates[item.id!] ?? addDays(today, 1) })
                            }
                          >
                            {t('weeklyReview.reschedule')}
                          </Button>
                        </span>
                        <Button variant="ghost" size="sm" onClick={() => void updateItem(item.id!, { dueDate: null })}>
                          {t('common.later')}
                        </Button>
                        <Button variant="danger" size="sm" onClick={() => void deleteWithUndo(item)}>
                          {t('common.delete')}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {stale.length > 0 && (
              <div>
                <p className="label-text font-medium text-ink">{t('weeklyReview.cleanupStale')}</p>
                <div className="mt-2 rounded-[6px] border border-line px-3 py-2.5">
                  <p className="text-sm text-ink">{stale[0].title}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDismissedStale((s) => new Set(s).add(stale[0].id!))}
                    >
                      {t('weeklyReview.keep')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        void setItemKind(stale[0].id!, 'learning')
                        setDismissedStale((s) => new Set(s).add(stale[0].id!))
                      }}
                    >
                      {t('weeklyReview.moveToLearn')}
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => void deleteWithUndo(stale[0])}>
                      {t('common.delete')}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {inbox.length > 0 && (
              <div>
                <p className="label-text font-medium text-ink">
                  {t('weeklyReview.cleanupInbox')} ({inbox.length})
                </p>
                <ul className="mt-2 divide-y divide-line">
                  {inbox.slice(0, 10).map((item) => (
                    <InboxRow key={item.id} item={item} projects={projects} onDelete={() => void deleteWithUndo(item)} />
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Card>
      </section>

      <section id="review-step-plan" aria-label={t('weeklyReview.stepPlan')} className="scroll-mt-4">
        <Card>
          <div className="space-y-5 px-4 py-4">
            <SectionLabel>{t('weeklyReview.stepPlan')}</SectionLabel>

            <div>
              <p className="label-text font-medium text-ink">{t('weeklyReview.planFocus')}</p>
              {projects.length === 0 ? (
                <p className="mt-1.5 text-xs text-muted">{t('weeklyReview.noProjects')}</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={t('weeklyReview.planFocus')}>
                  {projects.map((project) => (
                    <button
                      key={project.id}
                      type="button"
                      aria-pressed={focusProjectId === project.id}
                      onClick={() => {
                        setFocusProjectId(project.id!)
                        void setWeeklyFocus(project.id!, weekKey)
                      }}
                      className={`focus-ring min-h-[44px] rounded-full border px-3 label-text font-medium transition-colors ${
                        focusProjectId === project.id
                          ? 'border-accent bg-accent-soft text-accent-text'
                          : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
                      }`}
                    >
                      {project.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="label-text font-medium text-ink">{t('weeklyReview.planDeadlines')}</p>
              {soon.deadlines.length === 0 ? (
                <p className="mt-1 text-xs text-muted">—</p>
              ) : (
                <ul className="mt-1.5 space-y-1 text-sm text-ink">
                  {soon.deadlines.map((item) => (
                    <li key={item.id}>
                      {item.title} <span className="text-muted">({item.dueDate})</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 label-text font-medium text-ink">{t('weeklyReview.planExams')}</p>
              {soon.exams.length === 0 ? (
                <p className="mt-1 text-xs text-muted">—</p>
              ) : (
                <ul className="mt-1.5 space-y-1 text-sm text-ink">
                  {soon.exams.map((exam) => (
                    <li key={exam.id}>
                      {exam.customName ?? exam.kind} <span className="text-muted">({exam.date})</span>
                    </li>
                  ))}
                </ul>
              )}
              <Button variant="ghost" size="sm" className="mt-3" onClick={() => onNavigate('timeline')}>
                <CalendarCheck size={14} /> {t('weeklyReview.scheduleTimeline')}
              </Button>
            </div>

            <div>
              <p className="label-text font-medium text-ink">{t('weeklyReview.planGoals')}</p>
              <div className="mt-2 space-y-2">
                {goals.map((goal, index) => (
                  <div key={goal.id} className="flex items-center gap-2">
                    <Input
                      value={goal.text}
                      onChange={(event) =>
                        setGoals((gs) => gs.map((g, i) => (i === index ? { ...g, text: event.target.value } : g)))
                      }
                      onBlur={() => void persistDraft()}
                      placeholder={t('weeklyReview.goalPlaceholder', { n: index + 1 })}
                      aria-label={t('weeklyReview.goalPlaceholder', { n: index + 1 })}
                      className="min-h-[44px] flex-1"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setGoals((gs) => gs.filter((_, i) => i !== index))}
                      aria-label={t('common.delete')}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                ))}
                {goals.length < 3 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setGoals((gs) => [...gs, { id: `goal-${Date.now()}`, text: '' }])
                    }
                  >
                    {t('weeklyReview.addGoal')}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Card>
      </section>

      <section id="review-step-done" aria-label={t('weeklyReview.stepDone')} className="scroll-mt-4">
        <Card>
          <div className="px-4 py-4">
            <SectionLabel>{t('weeklyReview.stepDone')}</SectionLabel>
            <Button className="mt-3 w-full" onClick={() => void finish()}>
              <Check size={16} weight="bold" /> {t('weeklyReview.completeButton')}
            </Button>
          </div>
        </Card>
      </section>

      <Card>
        <div className="px-4 py-4">
          <SectionLabel>{t('weeklyReview.historyTitle')}</SectionLabel>
          {history.length === 0 ? (
            <p className="mt-2 text-xs text-muted">{t('weeklyReview.historyEmpty')}</p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {history.map((row) => (
                <li key={row.weekStart}>
                  <button
                    type="button"
                    onClick={() => setViewingPast(viewingPast === row.weekStart ? null : row.weekStart)}
                    className="focus-ring flex min-h-[44px] w-full items-center justify-between gap-3 py-2 text-left"
                    aria-expanded={viewingPast === row.weekStart}
                  >
                    <span className="text-sm text-ink">{row.weekStart}</span>
                    <span className="label-text text-muted">{row.completedAt ? row.completedAt.slice(0, 10) : '—'}</span>
                  </button>
                  {viewingPast === row.weekStart && (
                    <PastReview
                      review={row}
                      onSaveAnswers={(answers) => void updateReviewAnswers(row.weekStart, answers)}
                      onToggleGoal={(goalId: string, done: boolean) =>
                        void setReviewGoalDone(row.weekStart, goalId, done)
                      }
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      {pastReview && <span className="hidden" aria-hidden="true" data-week={pastReview.weekStart} />}
    </div>
  )
}

function InboxRow({ item, projects, onDelete }: { item: Item; projects: Item[]; onDelete: () => void }) {
  const { t } = useTranslation()
  const [projectId, setProjectId] = useState<string>('')
  const [kind, setKind] = useState<string>(item.kind)
  return (
    <li className="py-2.5">
      <p className="text-sm text-ink">{item.title}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select
          value={projectId}
          onChange={(event) => setProjectId(event.target.value)}
          aria-label={t('items.projectSection')}
          className="min-h-[44px] rounded-[2px] border border-field-line bg-field px-2 text-sm text-ink focus-ring"
        >
          <option value="">{t('items.projectSection')}</option>
          {projects.map((p) => (
            <option key={p.id} value={String(p.id)}>
              {p.title}
            </option>
          ))}
        </select>
        <Button
          variant="ghost"
          size="sm"
          disabled={projectId === ''}
          onClick={() => void assignToProject(item.id!, Number(projectId))}
        >
          {t('common.save')}
        </Button>
        <select
          value={kind}
          onChange={(event) => {
            setKind(event.target.value)
            void setItemKind(item.id!, event.target.value as Item['kind'])
          }}
          aria-label={t('items.typeMenuTitle')}
          className="min-h-[44px] rounded-[2px] border border-field-line bg-field px-2 text-sm text-ink focus-ring"
        >
          <option value="task">{t('items.kinds.task')}</option>
          <option value="deadline">{t('items.kinds.deadline')}</option>
          <option value="learning">{t('items.kinds.learning')}</option>
        </select>
        <Button variant="danger" size="sm" onClick={onDelete}>
          {t('common.delete')}
        </Button>
      </div>
    </li>
  )
}

function PastReview({
  review,
  onSaveAnswers,
  onToggleGoal
}: {
  review: WeeklyReview
  onSaveAnswers: (answers: WeeklyReview['answers']) => void
  onToggleGoal: (goalId: string, done: boolean) => void
}) {
  const { t } = useTranslation()
  const [answers, setAnswers] = useState(review.answers)
  const snap = review.snapshot
  return (
    <div className="space-y-3 pb-3">
      {snap && (
        <ul className="space-y-1 text-xs leading-relaxed text-muted">
          <li>{t('weeklyReview.lookFocus', { minutes: snap.focusMinutes })}</li>
          <li>{t('weeklyReview.lookTasksDone', { count: snap.tasksDone })}</li>
          <li>{t('weeklyReview.lookHabits', { percent: snap.habitPercent })}</li>
          {snap.prayerLine && <li>{snap.prayerLine}</li>}
        </ul>
      )}
      {(
        [
          ['wentWell', 'weeklyReview.reflectWell'],
          ['gotInTheWay', 'weeklyReview.reflectWay'],
          ['changeOne', 'weeklyReview.reflectChange']
        ] as const
      ).map(([field, labelKey]) => (
        <label key={field} className="block">
          <span className="label-text font-medium text-ink">{t(labelKey)}</span>
          <textarea
            value={answers[field]}
            onChange={(event) => setAnswers((a) => ({ ...a, [field]: event.target.value }))}
            onBlur={() => onSaveAnswers(answers)}
            rows={2}
            className="mt-1 w-full rounded-[6px] border border-field-line bg-field px-3 py-2 text-sm leading-relaxed text-ink focus-ring"
          />
        </label>
      ))}
      {review.goals.length > 0 && (
        <ul className="space-y-1.5">
          {review.goals.map((goal) => (
            <li key={goal.id} className="flex min-h-[44px] items-center gap-2">
              <input
                type="checkbox"
                checked={goal.done}
                onChange={(event) => onToggleGoal(goal.id, event.target.checked)}
                aria-label={goal.text}
                className="h-5 w-5 shrink-0 accent-[rgb(var(--accent))]"
              />
              <span className={goal.done ? 'text-sm text-muted line-through' : 'text-sm text-ink'}>{goal.text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
