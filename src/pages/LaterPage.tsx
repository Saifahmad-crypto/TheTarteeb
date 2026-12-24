import { Fragment, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { db } from '../db/db'
import { todayKey } from '../lib/dates'
import { BrainDump } from '../components/home/BrainDump'
import { ItemRow } from '../components/items/ItemRow'
import { TypeMenu } from '../components/items/TypeMenu'
import { Card, SectionLabel } from '../components/ui/Card'
import { MonthCalendar } from '../components/calendar/MonthCalendar'
import { EmptyState } from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { ShowMore } from '../components/ui/ShowMore'
import { useWindowed } from '../hooks/useWindowed'
import { cn } from '../lib/cn'
import type { Page } from '../types'

export function LaterPage({
  editItemId = null,
  onNavigate,
  deadlinesFocus = false
}: {
  editItemId?: number | null
  onNavigate?: (page: Page) => void
  deadlinesFocus?: boolean
}) {
  const { t } = useTranslation()
  const today = todayKey()
  const [editingId, setEditingId] = useState<number | null>(editItemId)
  const [deadlineView, setDeadlineView] = useState<'list' | 'month'>('list')

  useEffect(() => {
    if (editItemId != null) setEditingId(editItemId)
  }, [editItemId])

  useEffect(() => {
    if (!deadlinesFocus) return
    const target = document.getElementById('later-deadlines')
    if (!target) return
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
  }, [deadlinesFocus])

  const editItem = useLiveQuery(
    async () => (editingId != null ? ((await db.items.get(editingId)) ?? null) : null),
    [editingId]
  )

  const data = useLiveQuery(async () => {
    // Read each kind through its index instead of loading every row in the
    // table (done tasks dominate a long-lived install).
    const [taskRows, deadlineRows, lectureRows, projects, todayRows] = await Promise.all([
      db.items.where('kind').equals('task').toArray(),
      db.items.where('kind').equals('deadline').toArray(),
      db.items.where('kind').equals('lecture').toArray(),
      db.items.where('kind').equals('project').toArray(),
      db.items.where('scheduledFor').equals(today).toArray()
    ])
    const open = (rows: typeof taskRows) => rows.filter((item) => !item.done)
    return {
      tasks: open(taskRows).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      deadlines: open(deadlineRows).sort((a, b) =>
        (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31')
      ),
      lectures: open(lectureRows).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      projects,
      todayFull: todayRows.filter((item) => !item.done).length >= 3
    }
  }, [today])

  // Today's items lead the list, with a quiet divider before the rest (UX 2).
  const tasks = [...(data?.tasks ?? [])].sort((a, b) => {
    const aToday = a.scheduledFor === today ? 0 : 1
    const bToday = b.scheduledFor === today ? 0 : 1
    return aToday - bToday
  })
  const deadlines = data?.deadlines ?? []
  const lectures = data?.lectures ?? []
  const projects = data?.projects ?? []
  const todayFull = data?.todayFull ?? false
  const taskWindow = useWindowed(tasks)
  const deadlineWindow = useWindowed(deadlines)
  const lectureWindow = useWindowed(lectures)
  const total = tasks.length + deadlines.length + lectures.length

  return (
    <div className="space-y-5">
      <BrainDump />

      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <SectionLabel>{t('later.section')}</SectionLabel>
          <span className="label-text tabular-nums text-muted">{tasks.length}</span>
        </div>
        <Card>
          {data === undefined ? (
            <ListSkeleton rows={3} />
          ) : tasks.length === 0 ? (
            <EmptyState kind="later" onAction={() => onNavigate?.('home')} />
          ) : (
            <>
              <ul className="divide-y divide-line">
                {taskWindow.visible.map((item, index) => {
                  const previous = taskWindow.visible[index - 1]
                  const showDivider =
                    index > 0 && previous?.scheduledFor === today && item.scheduledFor !== today
                  return (
                    <Fragment key={item.id}>
                      {showDivider && (
                        <li className="bg-surface-2 px-4 py-1.5 label-text font-medium text-muted">
                          {t('later.earlierGroup')}
                        </li>
                      )}
                      <ItemRow item={item} projects={projects} context="later" todayFull={todayFull} />
                    </Fragment>
                  )
                })}
              </ul>
              {taskWindow.hidden > 0 && (
                <ShowMore
                  label={t('common.showMore', { count: taskWindow.hidden })}
                  onClick={taskWindow.showMore}
                />
              )}
            </>
          )}
        </Card>
      </section>

      <section id="later-deadlines" className="scroll-mt-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <SectionLabel>{t('later.deadlines')}</SectionLabel>
          <div className="flex items-center gap-2">
            <span className="label-text tabular-nums text-muted">{deadlines.length}</span>
            <div className="flex rounded-full border border-line p-0.5" role="group" aria-label={t('timeline.viewToggle')}>
              <button type="button" onClick={() => setDeadlineView('list')} aria-pressed={deadlineView === 'list'} className={cn('min-h-[36px] rounded-full px-2.5 label-text focus-ring', deadlineView === 'list' ? 'bg-accent-soft text-accent-text' : 'text-muted')}>
                {t('timeline.list')}
              </button>
              <button type="button" onClick={() => setDeadlineView('month')} aria-pressed={deadlineView === 'month'} className={cn('min-h-[36px] rounded-full px-2.5 label-text focus-ring', deadlineView === 'month' ? 'bg-accent-soft text-accent-text' : 'text-muted')}>
                {t('timeline.month')}
              </button>
            </div>
          </div>
        </div>
        {deadlineView === 'list' ? (
          data === undefined ? (
            <Card>
              <ListSkeleton rows={2} />
            </Card>
          ) : deadlines.length > 0 ? (
            <Card>
              <>
                <ul className="divide-y divide-line">
                  {deadlineWindow.visible.map((item) => (
                    <ItemRow key={item.id} item={item} projects={projects} context="later" todayFull={todayFull} />
                  ))}
                </ul>
                {deadlineWindow.hidden > 0 && (
                  <ShowMore
                    label={t('common.showMore', { count: deadlineWindow.hidden })}
                    onClick={deadlineWindow.showMore}
                  />
                )}
              </>
            </Card>
          ) : (
            <Card>
              <EmptyState kind="deadlines" onAction={() => onNavigate?.('home')} />
            </Card>
          )
        ) : (
          <Card className="p-3">
            <MonthCalendar onNavigate={onNavigate} />
          </Card>
        )}
      </section>

      {lectures.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between gap-3">
            <SectionLabel>{t('later.lectures')}</SectionLabel>
            <span className="label-text tabular-nums text-muted">{lectures.length}</span>
          </div>
          <Card>
            <>
              <ul className="divide-y divide-line">
                {lectureWindow.visible.map((item) => (
                  <ItemRow key={item.id} item={item} projects={projects} context="later" todayFull={todayFull} />
                ))}
              </ul>
              {lectureWindow.hidden > 0 && (
                <ShowMore
                  label={t('common.showMore', { count: lectureWindow.hidden })}
                  onClick={lectureWindow.showMore}
                />
              )}
            </>
          </Card>
        </section>
      )}

      {data !== undefined && total === 0 && (
        <p className="px-1 label-text leading-relaxed text-muted">{t('later.footer')}</p>
      )}

      <TypeMenu
        item={editItem ?? null}
        projects={projects}
        open={editingId != null && !!editItem}
        onClose={() => setEditingId(null)}
      />
    </div>
  )
}
