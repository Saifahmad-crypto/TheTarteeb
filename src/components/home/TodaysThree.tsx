import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, Plus } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { isActionable, scheduleToday } from '../../db/actions'
import { deadlineLabel, deadlineUrgency, todayKey } from '../../lib/dates'
import { cn } from '../../lib/cn'
import type { Item, Page } from '../../types'
import { Card, SectionLabel } from '../ui/Card'
import { Modal } from '../ui/Modal'
import { KindChip } from '../ui/KindChip'
import { ItemRow } from '../items/ItemRow'

const URGENCY_CLASS: Record<string, string> = {
  late: 'text-danger',
  soon: 'text-accent-text',
  week: 'text-ink/80',
  far: 'text-muted'
}

interface TodaysThreeProps {
  onNavigate: (page: Page) => void
}

export function TodaysThree({ onNavigate }: TodaysThreeProps) {
  const { t } = useTranslation()
  const today = todayKey()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [fullNotice, setFullNotice] = useState(false)

  const items = useLiveQuery(async () => {
    const rows = await db.items.where('scheduledFor').equals(today).toArray()
    return rows
      .filter((item) => !item.done && item.kind !== 'habit' && item.kind !== 'project')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }, [today]) ?? []

  const projects = useLiveQuery(() => db.items.where('kind').equals('project').toArray(), []) ?? []

  const candidates = useLiveQuery(async () => {
    if (!pickerOpen) return []
    const rows = await db.items.toArray()
    return rows
      .filter((item) => !item.done && isActionable(item) && item.scheduledFor !== today)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [pickerOpen, today]) ?? []

  const openSlots = Math.max(0, 3 - items.length)

  async function pick(item: Item) {
    const ok = await scheduleToday(item.id)
    if (!ok) {
      setFullNotice(true)
      return
    }
    if (items.length + 1 >= 3) setPickerOpen(false)
  }

  function openPicker() {
    setFullNotice(false)
    setPickerOpen(true)
  }

  return (
    <>
      <Card className="rounded-[6px]">
        <div className="flex items-start justify-between gap-4 px-4 pt-4">
          <div>
            <SectionLabel>{t('home.todayThree.section')}</SectionLabel>
            <h2 className="mt-2 font-display text-[21px] leading-tight">{t('home.todayThree.heading')}</h2>
          </div>
          <span className="shrink-0 font-display text-[26px] leading-none text-accent-text">
            {items.length}
            <span className="text-sm text-muted">/3</span>
          </span>
        </div>

        <ul className="mt-3 divide-y divide-line border-t border-line">
          {items.map((item) => (
            <ItemRow key={item.id} item={item} projects={projects} context="today" />
          ))}
          {Array.from({ length: openSlots }).map((_, index) => (
            <li key={`slot-${index}`}>
              <button
                type="button"
                onClick={openPicker}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-2/50 focus-ring"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-dashed border-line text-muted">
                  <Plus size={15} />
                </span>
                <span className="text-sm text-muted">{t('home.todayThree.pick')}</span>
                <span className="ml-auto text-[10px] uppercase tracking-[0.16em] text-muted">{t('home.todayThree.fromLater')}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
          <p className="text-[11px] text-muted">{t('home.todayThree.footer')}</p>
          <button
            type="button"
            onClick={() => onNavigate('later')}
            className="inline-flex items-center gap-1 text-[12px] text-ink transition-colors hover:text-accent-text focus-ring"
          >
            {t('home.todayThree.seeAll')} <ArrowRight size={12} />
          </button>
        </div>
      </Card>

      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={t('home.todayThree.pickerTitle')}
        subtitle={t('home.todayThree.pickerSubtitle', { count: items.length })}
      >
        {fullNotice && (
          <p className="mb-3 border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
            {t('home.todayThree.fullNotice')}
          </p>
        )}
        {candidates.length === 0 ? (
          <div className="border border-line px-4 py-6 text-center">
            <p className="text-sm text-muted">{t('home.todayThree.empty')}</p>
            <p className="mt-1 text-[11px] text-muted">{t('home.todayThree.emptyHint')}</p>
          </div>
        ) : (
          <ul className="divide-y divide-line border border-line">
            {candidates.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={items.length >= 3}
                  onClick={() => void pick(item)}
                  className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-surface-2 focus-ring disabled:opacity-40"
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-accent-text">
                    <Plus size={13} weight="bold" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="selectable block truncate text-sm text-ink">{item.title}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-2">
                      <KindChip kind={item.kind} />
                      {item.kind === 'deadline' && item.dueDate && (
                        <span className={cn('text-[10px]', URGENCY_CLASS[deadlineUrgency(item.dueDate)])}>
                          {deadlineLabel(item.dueDate)}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {items.length >= 3 && (
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-success">
            <Check size={13} weight="bold" /> {t('home.todayThree.fullSuccess')}
          </p>
        )}
      </Modal>
    </>
  )
}
