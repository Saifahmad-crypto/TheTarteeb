import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Bell, CalendarBlank, DotsThreeVertical, FolderSimple, Repeat, X } from '@phosphor-icons/react'
import type { Item } from '../../types'
import { completeItem, isActionable, scheduleToday, unscheduleToday } from '../../db/actions'
import { deadlineLabel, deadlineUrgency, todayKey } from '../../lib/dates'
import { formatReminderWhen } from '../../features/reminders/reminders'
import { cn } from '../../lib/cn'
import { KindChip } from '../ui/KindChip'
import { TickButton } from '../ui/TickButton'
import { TypeMenu } from './TypeMenu'

const URGENCY_CLASS: Record<string, string> = {
  late: 'text-danger',
  soon: 'text-accent',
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
  const [menuOpen, setMenuOpen] = useState(false)
  const project = projects.find((candidate) => candidate.id === item.projectId)
  const scheduledToday = item.scheduledFor === todayKey()
  const actionable = isActionable(item)

  return (
    <>
      <li
        className={cn(
          'flex items-start gap-3 px-4 py-3',
          context === 'today' && 'border-l-2 !border-l-accent bg-field'
        )}
      >
        {actionable ? (
          <TickButton
            done={false}
            label={t('items.complete')}
            onToggle={() => void completeItem(item)}
            className="mt-0.5"
          />
        ) : (
          <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-[1px] bg-line" aria-hidden="true" />
        )}

        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-snug text-ink">{item.title}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="rounded-[2px] transition-colors hover:text-ink focus-ring"
              aria-label={t('items.typeOrProject')}
              title={t('items.typeOrProject')}
            >
              <KindChip kind={item.kind} />
            </button>

            {item.kind === 'deadline' && item.dueDate && (
              <span className={cn('inline-flex items-center gap-1 text-[11px]', URGENCY_CLASS[deadlineUrgency(item.dueDate)])}>
                <CalendarBlank size={12} />
                {deadlineLabel(item.dueDate)}
              </span>
            )}

            {item.reminderTime && (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                <Bell size={12} />
                {t('items.dailyReminder', { time: item.reminderTime })}
              </span>
            )}
            {item.reminderAt && (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                <Bell size={12} />
                {formatReminderWhen(new Date(item.reminderAt))}
              </span>
            )}

            {project && context !== 'project' && (
              <span className="inline-flex max-w-[15rem] items-center gap-1 text-[11px] text-muted">
                <FolderSimple size={12} className="shrink-0" />
                <span className="truncate">{project.title}</span>
              </span>
            )}

            {scheduledToday && (
              <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-accent/90">
                <span className="h-1.5 w-1.5 bg-accent" aria-hidden="true" /> {t('items.todayThree')}
              </span>
            )}
            {item.repeatId != null && (
              <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-accent/90">
                <Repeat size={10} className="shrink-0" />{' '}
                {item.repeatMissedCount > 0
                  ? t('recurrence.missed', { count: item.repeatMissedCount })
                  : t('items.repeat')}
              </span>
            )}

            {item.kind === 'learning' && (
              <span className={cn('text-[10px] uppercase tracking-[0.14em]', item.learningStatus === 'active' ? 'text-success' : 'text-muted')}>
                {item.learningStatus === 'active' ? t('items.learningActive') : t('items.learningQueue')}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {context === 'later' && actionable && !scheduledToday && (
            <button
              type="button"
              disabled={todayFull}
              title={todayFull ? t('items.todayFull') : t('items.addToToday')}
              onClick={() => void scheduleToday(item.id)}
              className="h-8 rounded-[2px] border border-line px-2.5 text-[11px] uppercase tracking-[0.12em] text-muted transition-colors hover:border-accent/50 hover:text-accent focus-ring disabled:opacity-30"
            >
              {t('items.today')}
            </button>
          )}
          {(context === 'later' || context === 'today') && scheduledToday && (
            <button
              type="button"
              onClick={() => void unscheduleToday(item.id)}
              title={t('items.removeFromToday')}
              aria-label={t('items.removeFromToday')}
              className="grid h-8 w-8 place-items-center rounded-full text-accent/80 transition-colors hover:bg-surface-2 hover:text-accent focus-ring"
            >
              <X size={15} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={t('items.options')}
            className="grid h-8 w-8 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
          >
            <DotsThreeVertical size={18} weight="bold" />
          </button>
        </div>
      </li>

      <TypeMenu item={item} projects={projects} open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  )
}
