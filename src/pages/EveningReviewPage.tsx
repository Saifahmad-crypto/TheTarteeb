import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, X } from '@phosphor-icons/react'
import { db } from '../db/db'
import {
  completeItem,
  deleteItem,
  unscheduleToday,
  setEveningReviewDone,
  saveTomorrowPlan,
  scheduleItemBlock
} from '../db/actions'
import { todayKey, addDays } from '../lib/dates'
import { formatMinutes } from '../lib/stats'
import { parseTimeToMin } from '../lib/timeline'
import { suggestTop3 } from '../lib/suggestions'
import { cn } from '../lib/cn'
import { useSettings } from '../hooks/useSettings'
import { useCompletionFeedback } from '../hooks/useCompletionFeedback'
import { useRamadan } from '../features/ramadan/useRamadan'
import type { Item, Page } from '../types'
import { SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { inputClass } from '../components/ui/Input'

export function EveningReviewPage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const feedback = useCompletionFeedback()
  const today = todayKey()
  const [step, setStep] = useState<'recap' | 'dump' | 'tomorrow' | 'note'>('recap')
  const [note, setNote] = useState('')
  const [deleting, setDeleting] = useState<number | null>(null)
  const [picks, setPicks] = useState<Set<number>>(new Set())
  const [scheduleOnTimeline, setScheduleOnTimeline] = useState(false)

  const doneItems = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows.filter(
      (i: Item) => i.done && i.completedAt != null && i.completedAt!.slice(0, 10) === today
    )
  }, [today]) ?? []

  const focusMinutesToday = useLiveQuery(async () => {
    const rows = await db.sessions.where('type').equals('focus').toArray()
    return rows
      .filter((session) => session.startedAt.slice(0, 10) === today)
      .reduce((sum, session) => sum + session.durationMinutes, 0)
  }, [today]) ?? 0

  const todayThree = useLiveQuery(async () => {
    return db.items
      .where('scheduledFor')
      .equals(today)
      .filter((i: Item) => !i.done && i.kind !== 'habit' && i.kind !== 'project')
      .toArray()
  }, [today]) ?? []

  const habitLogs = useLiveQuery(() => db.habitLogs.toArray(), [today]) ?? []
  const todaysHabitLogs = habitLogs.filter((h) => h.date === today)

  const review = useLiveQuery(() => db.eveningReviews.where('date').equals(today).first(), [
    today
  ])

  const namazLogs = useLiveQuery(() => db.namazLogs.toArray(), [today]) ?? []
  const prayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
  const unmarkedPrayers = prayers.filter(
    (l) => !namazLogs.some((log) => log.prayer === l && log.date === today)
  )
  const namazPending = unmarkedPrayers.length > 0
  const ramadanState = useRamadan()
  const ramadanToday = useLiveQuery(() => db.ramadanDays.get(today), [today])
  const ramadanDetail = ramadanToday
    ? [
        ramadanToday.fast === 'fasting' ? t('ramadan.homeFasting') : ramadanToday.fast === 'not' ? t('ramadan.homeNotFasting') : '',
        ramadanToday.quranPages > 0 ? t('ramadan.homePages', { count: ramadanToday.quranPages }) : ''
      ].filter(Boolean).join(' · ')
    : ''

  const tomorrow = addDays(today, 1)
  const tomorrowPlan = useLiveQuery(() => db.tomorrowPlans.where('date').equals(tomorrow).first(), [tomorrow])
  const allItems = useLiveQuery(() => db.items.toArray(), []) ?? []
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) ?? []
  const slots = useLiveQuery(() => db.slots.toArray(), []) ?? []
  const chapters = useLiveQuery(() => db.syllabusChapters.toArray(), []) ?? []
  const exams = useLiveQuery(() => db.exams.toArray(), []) ?? []
  const focusRaw = useLiveQuery(() => db.meta.get('weeklyFocus'), [])
  const focusProjectId = focusRaw ? (JSON.parse(focusRaw.value).projectId ?? null) : null

  const tomorrowSuggestions = suggestTop3({
    items: allItems,
    projects: allItems.filter((i) => i.kind === 'project'),
    subjects,
    slots,
    syllabusChapters: chapters,
    exams,
    today: tomorrow,
    todayThreeIds: new Set<number>(),
    dismissedIds: new Set<number>(),
    focusProjectId
  })

  const reviewDone = review?.done ?? false

  async function finish() {
    await setEveningReviewDone(today, true)
  }

  async function backToLater(itemId: number) {
    await unscheduleToday(itemId)
  }

  async function markDoneNow(itemId: number) {
    const item = await db.items.get(itemId)
    if (item) {
        await completeItem(item)
        feedback()
      }
  }

  async function deleteToday(itemId: number) {
    setDeleting(itemId)
    await deleteItem(itemId)
    setDeleting(null)
  }

  async function saveDump() {
    const clean = note.trim()
    if (!clean) return
    await db.items.add({
      kind: 'task',
      title: clean,
      note: '',
      projectId: null,
      dueDate: null,
      scheduledFor: null,
      done: false,
      completedAt: null,
      nextStep: null,
      watched: false,
      learningStatus: null,
      paused: false,
      reminderAt: null,
      reminderTime: null,
      repeatId: null,
      repeatMissedCount: 0,
      syllabusChapterId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    } as Item)
    setNote('')
  }

  async function saveTomorrowItem(itemId: number) {
    const existing = await db.tomorrowPlans.where('date').equals(addDays(today, 1)).first()
    const now = new Date().toISOString()
    const ids = existing ? [...existing.itemIds] : []
    if (!ids.includes(itemId)) {
      ids.push(itemId)
      if (existing) {
        await db.tomorrowPlans.update(existing.id!, { itemIds: ids, updatedAt: now })
      } else {
        await db.tomorrowPlans.add({
          date: addDays(today, 1),
          itemIds: ids,
          createdAt: now,
          updatedAt: now
        })
      }
    }
    await unscheduleToday(itemId)
  }

  async function saveTomorrowPicks(ids: number[]): Promise<void> {
    const unique = [...new Set(ids)].slice(0, 3)
    await saveTomorrowPlan(addDays(today, 1), unique)
    if (scheduleOnTimeline && unique.length > 0) {
      const dayStart = parseTimeToMin(settings.timeline.dayStart) ?? 300
      for (let i = 0; i < unique.length; i += 1) {
        await scheduleItemBlock(
          unique[i],
          addDays(today, 1),
          dayStart + i * settings.timeline.defaultBlockMinutes,
          settings.timeline.defaultBlockMinutes
        )
      }
    }
  }

  async function saveDailyNote() {
    const clean = note.trim()
    const existing = await db.dailyNotes.where('date').equals(today).first()
    if (existing) {
      await db.dailyNotes.update(existing.id!, { note: clean, updatedAt: new Date().toISOString() })
    } else if (clean) {
      await db.dailyNotes.add({
        date: today,
        note: clean,
        updatedAt: new Date().toISOString()
      })
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 px-4 pt-4">
        <div>
          <SectionLabel>{t('eveningReview.title')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.3125rem] leading-tight">{t('eveningReview.title')}</h2>
          <p className="mt-0.5 label-text text-muted">
            {reviewDone ? t('eveningReview.doneToday') : t('eveningReview.notDoneYet')}
          </p>
          {(doneItems.length > 0 || focusMinutesToday > 0) && (
            <p className="mt-1 label-text text-muted">
              {t('eveningReview.glance', {
                count: doneItems.length,
                minutes: formatMinutes(focusMinutesToday)
              })}
            </p>
          )}
          {todayThree.length > 0 && (
            <p className="mt-1 label-text text-muted">
              {t('eveningReview.carryHint', { count: todayThree.length })}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void setStep('recap')}
          aria-label={t('common.back')}
          className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:text-ink focus-ring"
        >
          <X size={16} />
        </button>
      </div>

      <div className="px-4 pb-6">
        {step === 'recap' && (
          <section className="space-y-3">
            <p className="label-text font-semibold uppercase tracking-label text-label">
              {t('eveningReview.todayRecap')}
            </p>

            {doneItems.length > 0 && (
              <div className="rounded-[2px] border border-line bg-field/60 px-3 py-2.5">
                <p className="label-text font-semibold uppercase tracking-label text-label">
                  {t('eveningReview.doneHeader', { count: doneItems.length })}
                </p>
                <ul className="mt-1 divide-y divide-line/70">
                  {doneItems.map((item) => (
                    <li key={item.id} className="flex items-center gap-2 px-1 py-1.5">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-success/40 bg-success/10 text-success">
                        <Check size={12} weight="bold" />
                      </span>
                      <span className="selectable truncate text-sm text-ink">{item.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {todaysHabitLogs.length > 0 && (
              <div className="rounded-[2px] border border-line bg-field/60 px-3 py-2.5">
                <p className="label-text font-semibold uppercase tracking-label text-label">
                  {t('eveningReview.habitsHeader', { count: todaysHabitLogs.length })}
                </p>
                <p className="mt-1 label-text text-muted">{t('eveningReview.habitsTicked')}</p>
              </div>
            )}

            {todayThree.length > 0 && (
              <div className="rounded-[2px] border border-line bg-field/60 px-3 py-2.5">
                <p className="label-text font-semibold uppercase tracking-label text-label">
                  {t('eveningReview.unfinishedHeader', { count: todayThree.length })}
                </p>
                <ul className="mt-1 divide-y divide-line/70">
                  {todayThree.map((item) => (
                    <li key={item.id} className="flex items-center gap-2 px-1 py-1.5">
                      <span className="selectable truncate text-sm text-ink">{item.title}</span>
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void saveTomorrowItem(item.id)}
                          className="grid h-8 w-8 place-items-center rounded-full text-ink hover:bg-surface-2 hover:text-accent-text focus-ring"
                          title={t('eveningReview.tomorrow')}
                          aria-label={t('eveningReview.tomorrow')}
                        >
                          {t('eveningReview.tomorrowShort')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void backToLater(item.id)}
                          className="grid h-8 w-8 place-items-center rounded-full text-ink hover:bg-surface-2 hover:text-accent-text focus-ring"
                          title={t('eveningReview.backToLater')}
                          aria-label={t('eveningReview.backToLater')}
                        >
                          {t('eveningReview.backToLaterShort')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void markDoneNow(item.id)}
                          className="grid h-8 w-8 place-items-center rounded-full text-success hover:bg-success/10 focus-ring"
                          title={t('eveningReview.markDone')}
                          aria-label={t('eveningReview.markDone')}
                        >
                          {t('eveningReview.doneShort')}
                        </button>
                        {deleting === item.id ? null : (
                          <button
                            type="button"
                            onClick={() => void deleteToday(item.id)}
                            className="grid h-8 w-8 place-items-center rounded-full text-muted hover:text-danger focus-ring"
                            title={t('eveningReview.delete')}
                            aria-label={t('eveningReview.delete')}
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {ramadanState.active && ramadanDetail && (
              <div className="rounded-[2px] border border-line bg-field/60 px-3 py-2.5">
                <p className="label-text leading-relaxed text-muted">{t('ramadan.eveningLine', { detail: ramadanDetail })}</p>
                <button
                  type="button"
                  onClick={() => onNavigate('ramadan')}
                  className="mt-1 inline-flex min-h-[44px] items-center gap-1 text-xs text-accent-text underline-offset-4 hover:underline focus-ring"
                >
                  {t('ramadan.title')} <ArrowRight size={12} />
                </button>
              </div>
            )}

            {namazPending && (
              <div className="rounded-[2px] border border-accent/30 bg-accent/[0.06] px-3 py-2.5">
                <p className="label-text leading-relaxed text-ink">{t('eveningReview.namazPending')}</p>
                <button
                  type="button"
                  onClick={() => onNavigate('namaz')}
                  className="mt-1 inline-flex items-center gap-1 text-xs text-accent-text underline-offset-4 hover:underline focus-ring"
                >
                  {t('eveningReview.markPrayers')} <ArrowRight size={12} />
                </button>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2">
              <Button variant="ghost" onClick={() => setStep('dump')}>
                {t('common.next')}
              </Button>
              {reviewDone ? null : (
                <Button variant="danger" onClick={finish}>
                  {t('eveningReview.skip')}
                </Button>
              )}
            </div>
          </section>
        )}

        {step === 'dump' && (
          <section className="space-y-3">
            <p className="label-text font-semibold uppercase tracking-label text-label">
              {t('eveningReview.brainDump')}
            </p>
            <p className="label-text leading-relaxed text-muted">{t('eveningReview.brainDumpHint')}</p>
            <form onSubmit={(e) => { e.preventDefault(); void saveDump() }} className="mt-2 space-y-2">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('eveningReview.brainDumpPlaceholder')}
                className={inputClass()}
              />
              <Button type="submit" disabled={!note.trim()}>
                {t('eveningReview.add')}
              </Button>
            </form>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2">
              <Button variant="ghost" onClick={() => setStep('tomorrow')}>
                {t('common.next')}
              </Button>
              <Button variant="ghost" onClick={() => setStep('recap')}>
                {t('common.back')}
              </Button>
            </div>
          </section>
        )}

        {step === 'tomorrow' && (
          <section className="space-y-3">
            <p className="label-text font-semibold uppercase tracking-label text-label">
              {t('eveningReview.tomorrowThree')}
            </p>
            <p className="label-text leading-relaxed text-muted">{t('eveningReview.tomorrowThreeHint')}</p>

            <div className="rounded-[2px] border border-line">
              {(tomorrowPlan?.itemIds ?? []).length > 0 && (
                <div className="border-b border-line px-3 py-2">
                  <p className="label-text uppercase tracking-label text-label">{t('eveningReview.markedTomorrow')}</p>
                  <p className="mt-1 label-text text-muted">
                    {(tomorrowPlan?.itemIds ?? [])
                      .map((id) => allItems.find((i) => i.id === id)?.title)
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                </div>
              )}

              {tomorrowSuggestions.length === 0 && (tomorrowPlan?.itemIds ?? []).length === 0 ? (
                <p className="px-3 py-2.5 label-text text-muted">{t('eveningReview.tomorrowNone')}</p>
              ) : (
                <ul className="divide-y divide-line/70">
                  {tomorrowSuggestions.map((s) => {
                    const checked = picks.has(s.item.id)
                    return (
                      <li key={s.item.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setPicks((prev) => {
                              const next = new Set(prev)
                              if (next.has(s.item.id)) next.delete(s.item.id)
                              else if (next.size < 3) next.add(s.item.id)
                              return next
                            })
                          }
                          aria-pressed={checked}
                          className="flex w-full min-h-[44px] items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-surface-2 focus-ring"
                        >
                          <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-xs border', checked ? 'border-accent bg-accent text-on-accent' : 'border-line')}>
                            {checked && <Check size={12} weight="bold" />}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm text-ink">{s.item.title}</span>
                          <span className="shrink-0 label-text text-muted">
                            {t(`home.todayThree.reasons.${s.reason}`)}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <label className="flex min-h-[44px] items-center gap-2 label-text text-ink">
              <input
                type="checkbox"
                checked={scheduleOnTimeline}
                onChange={(event) => setScheduleOnTimeline(event.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              {t('eveningReview.scheduleOnTimeline')}
            </label>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2">
              <Button
                variant="ghost"
                onClick={() => {
                  void saveTomorrowPicks([...(tomorrowPlan?.itemIds ?? []), ...picks])
                  setStep('note')
                }}
              >
                {t('common.next')}
              </Button>
              <Button variant="ghost" onClick={() => setStep('dump')}>
                {t('common.back')}
              </Button>
            </div>
          </section>
        )}

        {step === 'note' && (
          <section className="space-y-3">
            <p className="label-text font-semibold uppercase tracking-label text-label">
              {t('eveningReview.oneLine')}
            </p>
            <p className="label-text leading-relaxed text-muted">{t('eveningReview.oneLineHint')}</p>
            <form onSubmit={(e) => { e.preventDefault(); void saveDailyNote() }} className="mt-2 space-y-2">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('eveningReview.oneLinePlaceholder')}
                className={inputClass()}
              />
              <Button type="submit">{t('eveningReview.saveNote')}</Button>
            </form>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2">
              <Button onClick={finish} disabled={reviewDone}>
                {reviewDone ? t('common.done') : t('eveningReview.finish')}
              </Button>
              <Button variant="ghost" onClick={() => setStep('tomorrow')}>
                {t('common.back')}
              </Button>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
