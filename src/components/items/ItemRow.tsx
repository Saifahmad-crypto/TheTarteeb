import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Bell, CalendarBlank, Check, DotsThreeVertical, FolderSimple, Plus, Repeat, X } from '@phosphor-icons/react'
import type { Item } from '../../types'
import { isActionable, scheduleToday, unscheduleToday } from '../../db/actions'
import { useCompleteItem } from '../../features/subtasks/CompleteItemProvider'
import { SubtaskChecklist } from '../../features/subtasks/SubtaskChecklist'
import { SwipeableRow } from './SwipeableRow'
import { pushUndo, snapshotItem } from '../../lib/undoService'
import { deadlineLabel, deadlineUrgency, todayKey } from '../../lib/dates'
import { formatReminderWhen } from '../../features/reminders/reminders'
import { cn } from '../../lib/cn'
import { updateItem } from '../../db/actions'
import { KindChip } from '../ui/KindChip'
import { TickButton } from '../ui/TickButton'
import { TypeMenu } from './TypeMenu'

const URGENCY_CLASS: Record<string, string> = {
  late: 'text-danger',
  soon: 'text-accent-text',
  week: 'text-ink/80',
  far: 'text-muted'
}

interface ItemRowProps {
  item: Item
  projects?: Item[]
  context?: 'default' | 'later' | 'project' | 'today'
  todayFull?: boolean
}

export function ItemRow({ item, projects = [], context = 'default', todayFull = false }: ItemRowProps) {
  const { t } = useTranslation()
  const { requestComplete } = useCompleteItem()
  const [menuOpen, setMenuOpen] = useState(false)
  const dotsRef = useRef<HTMLButtonElement>(null)
  const project = projects.find((candidate) => candidate.id === item.projectId)
  const scheduledToday = item.scheduledFor === todayKey()
  const actionable = isActionable(item)
  const showKind = item.kind !== 'task'
  const hasMeta =
    showKind ||
    item.reminderTime != null ||
    item.reminderAt != null ||
    (project != null && context !== 'project') ||
    (scheduledToday && context !== 'later' && context !== 'today') ||
    item.repeatId != null

  async function toggleToday() {
    const snapshot = await snapshotItem(item.id)
    if (scheduledToday) await unscheduleToday(item.id)
    else await scheduleToday(item.id)
    if (snapshot) pushUndo(snapshot)
  }

  const swipeDisabled = !actionable || item.kind === 'habit' || item.kind === 'project'

  return (
    <>
      <li
        className={cn(
          'row-enter',
          context === 'today' && 'overflow-hidden rounded-md border border-line/60 bg-page/80'
        )}
      >
      <SwipeableRow
        disabled={swipeDisabled}
        onComplete={actionable ? () => void requestComplete(item) : undefined}
        onSecondary={
          actionable
            ? () => void toggleToday()
            : undefined
        }
        secondaryLabel={scheduledToday ? t('items.removeFromToday') : t('items.addToToday')}
      >
      <div className="flex flex-wrap items-start gap-3 px-4 py-2.5">
        {actionable ? (
          <TickButton
            done={false}
            label={t('items.complete')}
            onToggle={() => void requestComplete(item)}
            className="-ml-2"
          />
        ) : (
          <span className="mt-3.5 ml-2 h-1.5 w-1.5 shrink-0 rounded-xs bg-line" aria-hidden="true" />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const order: Array<typeof item.priority> = [undefined, 'high', 'medium', 'low']
                const next = order[(order.indexOf(item.priority) + 1) % order.length]
                navigator.vibrate?.(10)
                void updateItem(item.id, { priority: next })
              }}
              aria-label={`Priority: ${item.priority ?? 'none'}`}
              title={`Priority: ${item.priority ?? 'none'} (tap to cycle)`}
              className="grid h-5 w-5 shrink-0 place-items-center rounded-full hover:bg-surface-2"
            >
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  item.priority === 'high'
                    ? 'bg-danger'
                    : item.priority === 'medium'
                      ? 'bg-amber-500'
                      : item.priority === 'low'
                        ? 'bg-accent'
                        : 'bg-line'
                )}
              />
            </button>
            <p className="selectable text-sm leading-snug text-ink">{item.title}</p>
          </div>
          {hasMeta && (
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              {showKind && (
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  className="rounded-xs transition-colors hover:text-ink focus-ring"
                  aria-label={t('items.typeOrProject')}
                  title={t('items.typeOrProject')}
                >
                  <KindChip kind={item.kind} />
                </button>
              )}

            {item.kind === 'deadline' && item.dueDate && (
              <span className={cn('inline-flex items-center gap-1 label-text', URGENCY_CLASS[deadlineUrgency(item.dueDate)])}>
                <CalendarBlank size={12} />
                {deadlineLabel(item.dueDate)}
              </span>
            )}

            {item.reminderTime && (
              <span className="inline-flex items-center gap-1 label-text text-muted">
                <Bell size={12} />
                {t('items.dailyReminder', { time: item.reminderTime })}
              </span>
            )}
            {item.reminderAt && (
              <span className="inline-flex items-center gap-1 label-text text-muted">
                <Bell size={12} />
                {formatReminderWhen(new Date(item.reminderAt))}
              </span>
            )}

            {project && context !== 'project' && (
              <span className="inline-flex max-w-[15rem] items-center gap-1 label-text text-muted">
                <FolderSimple size={12} className="shrink-0" />
                <span className="truncate">{project.title}</span>
              </span>
            )}

            {scheduledToday && context !== 'later' && context !== 'today' && (
              <span className="inline-flex items-center gap-1.5 label-text uppercase tracking-label text-accent-text/90">
                <span className="h-1.5 w-1.5 bg-accent" aria-hidden="true" /> {t('items.todayThree')}
              </span>
            )}
            {item.repeatId != null && (
              <span className="inline-flex items-center gap-1 label-text uppercase tracking-label text-accent-text/90">
                <Repeat size={10} className="shrink-0" />{' '}
                {item.repeatMissedCount > 0
                  ? t('recurrence.missed', { count: item.repeatMissedCount })
                  : t('items.repeat')}
              </span>
            )}

            {item.kind === 'learning' && (
              <span className={cn('label-text uppercase tracking-label', item.learningStatus === 'active' ? 'text-success' : 'text-muted')}>
                {item.learningStatus === 'active' ? t('items.learningActive') : t('items.learningQueue')}
              </span>
            )}
            </div>
          )}
          {(item.kind === 'task' || item.kind === 'deadline' || item.kind === 'project') && (
            <SubtaskChecklist itemId={item.id} />
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {context === 'later' && actionable && (
            <button
              type="button"
              disabled={!scheduledToday && todayFull}
              title={
                scheduledToday
                  ? t('items.removeFromToday')
                  : todayFull
                    ? t('items.todayFull')
                    : t('items.addToToday')
              }
              onClick={() => void toggleToday()}
              className={cn(
                'inline-flex h-9 items-center gap-1 rounded-full border px-2.5 label-text font-medium transition-colors active:translate-y-px focus-ring disabled:cursor-not-allowed disabled:opacity-[var(--button-disabled-opacity)]',
                scheduledToday
                  ? 'border-accent bg-accent text-on-accent hover:bg-accent-hover'
                  : 'border-accent/40 bg-accent/10 text-accent-text hover:border-accent/60 hover:bg-accent/15'
              )}
            >
              {scheduledToday ? <Check size={12} weight="bold" /> : <Plus size={12} weight="bold" />}
              <span>{scheduledToday ? t('items.inToday') : t('items.today')}</span>
            </button>
          )}
          {context === 'today' && scheduledToday && (
            <button
              type="button"
              onClick={() => void toggleToday()}
              title={t('items.removeFromToday')}
              aria-label={t('items.removeFromToday')}
              className="grid h-9 w-9 place-items-center rounded-full text-accent-text/80 transition-colors hover:bg-surface-2 hover:text-accent-text active:translate-y-px focus-ring"
            >
              <X size={15} />
            </button>
          )}
          <button
            type="button"
            ref={dotsRef}
            onClick={() => setMenuOpen(true)}
            aria-label={t('items.options')}
            className="grid h-9 w-9 place-items-center rounded-full bg-surface-2/80 text-muted transition-colors hover:bg-accent-soft hover:text-accent-text active:translate-y-px focus-ring"
          >
            <DotsThreeVertical size={18} weight="bold" />
          </button>
        </div>
      </div>
      </SwipeableRow>
      </li>

      <TypeMenu item={item} projects={projects} open={menuOpen} originRef={dotsRef} onClose={() => setMenuOpen(false)} />
    </>
  )
}
