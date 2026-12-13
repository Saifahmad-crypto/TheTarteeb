import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Plus, Sparkle, X } from '@phosphor-icons/react'
import { db } from '../../db/db'
import {
  dismissSuggestion,
  getMeta,
  getSubjects,
  scheduleToday,
  setEveningReviewAutoSuggest
} from '../../db/actions'
import { suggestTop3, type SuggestState } from '../../lib/suggestions'
import { todayKey } from '../../lib/dates'
import { cn } from '../../lib/cn'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

export function TomorrowSuggestSheet({
  open,
  onClose
}: {
  open: boolean
  onClose: () => void
}) {
  const { t } = useTranslation()
  const today = todayKey()
  const [dismissed, setDismissed] = useState<Set<number>>(new Set())
  const [autoSuggest, setAutoSuggest] = useState(false)

  useEffect(() => {
    void getMeta('eveningReviewAutoSuggest').then((raw) => {
      setAutoSuggest(raw === 'true')
    })
  }, [])

  const items = useLiveQuery(() => db.items.toArray(), []) ?? []
  const subjects = useLiveQuery(() => getSubjects(), []) ?? []
  const slots = useLiveQuery(() => db.slots.toArray(), []) ?? []
  const syllabusChapters = useLiveQuery(
    () => db.syllabusChapters.toArray(),
    []
  ) ?? []
  const exams = useLiveQuery(() => db.exams.toArray(), []) ?? []

  const todaysItems = useLiveQuery(async () => {
    return db.items
      .where('scheduledFor')
      .equals(today)
      .filter((i) => !i.done && i.kind !== 'habit' && i.kind !== 'project')
      .toArray()
  }, [today]) ?? []

  const focusRaw = useLiveQuery(() => db.meta.get('weeklyFocus'), [])
  const focusProjectId = focusRaw ? JSON.parse(focusRaw.value).projectId ?? null : null

  const state: SuggestState = {
    items,
    projects: items.filter((i) => i.kind === 'project'),
    subjects,
    slots,
    syllabusChapters,
    exams,
    today,
    todayThreeIds: new Set(todaysItems.map((i) => i.id)),
    dismissedIds: dismissed,
    focusProjectId
  }

  const suggestions = suggestTop3(state)

  async function accept(itemId: number) {
    const ok = await scheduleToday(itemId, today)
    if (!ok) return
    setDismissed((prev) => {
      const next = new Set(prev)
      next.delete(itemId)
      return next
    })
  }

  async function acceptAll() {
    for (const s of suggestions) {
      const ok = await scheduleToday(s.item.id, today)
      if (!ok) break
    }
    setDismissed(new Set())
  }

  async function markNotToday(itemId: number) {
    await dismissSuggestion(today, itemId)
    setDismissed((prev) => {
      const next = new Set(prev)
      next.add(itemId)
      return next
    })
  }

  async function toggleAutoSuggest() {
    const next = !autoSuggest
    await setEveningReviewAutoSuggest(next)
    setAutoSuggest(next)
  }

  const openSlots = Math.max(0, 3 - todaysItems.length)

  if (!open) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('home.todayThree.suggestTitle')}
      subtitle={t('home.todayThree.suggestSubtitle', { slots: openSlots })}
    >
      <div className="space-y-3">
        {suggestions.length === 0 ? (
          <div className="border border-line rounded-[2px] px-4 py-8 text-center">
            <Sparkle size={20} className="mx-auto text-muted" />
            <p className="mt-2 text-sm text-ink">{t('home.todayThree.emptySuggestions')}</p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-line border border-line">
              {suggestions.map((s) => (
                <li key={s.item.id} className="flex items-start gap-2.5 px-3 py-3">
                  <div className="mt-0.5 shrink-0">
                    <X
                      size={14}
                      className="text-muted cursor-pointer hover:text-ink"
                      onClick={(e) => {
                        e.stopPropagation()
                        void markNotToday(s.item.id)
                      }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => void accept(s.item.id)}
                      className="flex w-full items-center gap-2 rounded-[2px] px-2 py-2 text-left transition-colors hover:bg-surface-2 focus-ring"
                    >
                      <span className="selectable block truncate text-sm text-ink">
                        {s.item.title}
                      </span>
                      <span className={cn('mt-0.5 block label-text', 'text-muted')}>
                        {t(`home.todayThree.reasons.${s.reason}`)}
                      </span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => void accept(s.item.id)}
                    className="shrink-0 grid h-8 w-8 place-items-center rounded-full border border-accent bg-accent text-on-accent transition-colors hover:bg-accent-hover active:bg-accent-pressed focus-ring"
                  >
                    <Plus size={14} weight="bold" />
                  </button>
                </li>
              ))}
            </ul>

            <div className="border-t border-line pt-3">
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 label-text">
                <span>{t('home.todayThree.autoSuggest')}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoSuggest}
                  aria-label={t('home.todayThree.autoSuggest')}
                  onClick={() => void toggleAutoSuggest()}
                  className={cn(
                    'relative inline-flex shrink-0 h-6 w-11 rounded-full cursor-pointer transition-colors focus:outline-none focus-ring',
                    autoSuggest ? 'bg-accent' : 'bg-line'
                  )}
                >
                  <span
                    className={cn(
                      'block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform',
                      autoSuggest ? 'translate-x-[24px]' : 'translate-x-0'
                    )}
                  />
                  <span className="sr-only">{autoSuggest ? t('common.yes') : t('common.no')}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button onClick={() => void acceptAll()}>
                {t('home.todayThree.acceptAll')}
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
