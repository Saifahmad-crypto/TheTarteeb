import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { CaretLeft, CaretRight, Exam } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { useSettings } from '../../hooks/useSettings'
import { addDays, todayKey } from '../../lib/dates'
import {
  aggregateDay,
  buildMonthGrid,
  indicatorOverflow,
  shiftMonth,
  truncateIndicators
} from '../../lib/monthGrid'
import { hijriDay } from '../../lib/hijri'
import { swipeAction } from '../../lib/swipe'
import { cn } from '../../lib/cn'
import type { Page } from '../../types'
import { isModuleOn } from '../../modules/registry'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

const WEEKDAY_KEYS = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'] as const

export function MonthCalendar({ onNavigate }: { onNavigate?: (page: Page) => void }) {
  const { t, i18n } = useTranslation()
  const { settings } = useSettings()
  const today = todayKey()
  const [view, setView] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const [agenda, setAgenda] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [touch, setTouch] = useState<{ x: number; y: number; time: number } | null>(null)

  const items = useLiveQuery(() => db.items.toArray(), []) ?? []
  const exams = useLiveQuery(() => db.exams.toArray(), []) ?? []
  const namazLogs = useLiveQuery(() => db.namazLogs.toArray(), []) ?? []

  const academicsOn = isModuleOn(settings.modules, 'academics')
  const namazOn = isModuleOn(settings.modules, 'namaz')
  const grid = buildMonthGrid(view.year, view.month, settings.weekStartsOn, today)
  const weekdayOrder = Array.from({ length: 7 }, (_, i) => (i + settings.weekStartsOn) % 7)
  const language = i18n.language?.startsWith('hi') ? 'hi' : 'en'

  function onTouchStart(event: React.TouchEvent) {
    setTouch({ x: event.touches[0].clientX, y: event.touches[0].clientY, time: Date.now() })
  }
  function onTouchEnd(event: React.TouchEvent) {
    if (!touch) return
    const dx = event.changedTouches[0].clientX - touch.x
    const dy = event.changedTouches[0].clientY - touch.y
    const action = swipeAction({ dx, dy, durationMs: Date.now() - touch.time, width: 200 })
    setTouch(null)
    if (action === 'complete') setView((v) => shiftMonth(v.year, v.month, -1))
    else if (action === 'secondary') setView((v) => shiftMonth(v.year, v.month, 1))
  }

  const agendaDays = Array.from({ length: 14 }, (_, i) => addDays(today, i))
    .map((date) => ({ date, indicators: aggregateDay(date, items, academicsOn ? exams : []) }))
    .filter((day) => day.indicators.total > 0)

  const selectedItems = selected
    ? {
        exams: academicsOn ? exams.filter((e) => e.date === selected) : [],
        deadlines: items.filter((i) => i.dueDate === selected && i.kind === 'deadline'),
        scheduled: items.filter((i) => i.scheduledStart?.slice(0, 10) === selected),
        classes: academicsOn ? items.filter((i) => i.scheduledFor === selected).length : 0,
        namaz: namazOn ? namazLogs.filter((l) => l.date === selected).length : 0
      }
    : null

  return (
    <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <button type="button" onClick={() => setView(shiftMonth(view.year, view.month, -1))} aria-label={t('timeline.prevMonth')} className="grid h-11 w-11 place-items-center rounded-full border border-line text-muted hover:text-ink focus-ring">
          <CaretLeft size={16} />
        </button>
        <div className="text-center">
          <p className="label-text font-semibold uppercase tracking-label text-ink">
            {new Date(view.year, view.month, 1).toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', { month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => { const now = new Date(); setView({ year: now.getFullYear(), month: now.getMonth() }) }} className="min-h-[44px] rounded-full border border-line px-3 label-text text-ink focus-ring">
            {t('common.today')}
          </button>
          <button type="button" onClick={() => setView(shiftMonth(view.year, view.month, 1))} aria-label={t('timeline.nextMonth')} className="grid h-11 w-11 place-items-center rounded-full border border-line text-muted hover:text-ink focus-ring">
            <CaretRight size={16} />
          </button>
        </div>
      </div>

      <div className="mb-2 flex items-center justify-between gap-2">
        <button type="button" onClick={() => setAgenda((v) => !v)} aria-pressed={agenda} className="min-h-[44px] rounded-full border border-line px-3 label-text text-ink focus-ring">
          {agenda ? t('timeline.showGrid') : t('timeline.agenda')}
        </button>
      </div>

      {agenda ? (
        <ul className="divide-y divide-line border border-line">
          {agendaDays.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-muted">{t('timeline.agendaEmpty')}</li>
          ) : (
            agendaDays.map((day) => (
              <li key={day.date}>
                <button type="button" onClick={() => setSelected(day.date)} className="flex min-h-[44px] w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface-2 focus-ring">
                  <span className="label-text tabular-nums text-ink">{day.date}</span>
                  <span className="ml-auto flex items-center gap-2 label-text text-muted">
                    {day.indicators.exams > 0 && <span>🎓 {day.indicators.exams}</span>}
                    {day.indicators.deadlines > 0 && <span>⏳ {day.indicators.deadlines}</span>}
                    {day.indicators.scheduled > 0 && <span>🕒 {day.indicators.scheduled}</span>}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : (
        <div className="border border-line">
          <div className="grid grid-cols-7 border-b border-line bg-surface-2">
            {weekdayOrder.map((day) => (
              <span key={day} className="py-1 text-center label-text uppercase tracking-label text-label">
                {t(`academics.weekdaysShort.${WEEKDAY_KEYS[day]}`)}
              </span>
            ))}
          </div>
          {grid.weeks.map((week, wi) => (
            <div key={wi} className="grid grid-cols-7">
              {week.map((cell) => {
                const indicators = aggregateDay(cell.date, items, academicsOn ? exams : [])
                const chips = truncateIndicators(indicators, 3)
                const overflow = indicatorOverflow(indicators, 3)
                const hijri = settings.timeline.showHijri ? hijriDay(cell.date, language) : null
                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => setSelected(cell.date)}
                    aria-label={t('timeline.cellAria', { date: cell.date, count: indicators.total })}
                    className={cn(
                      'relative flex min-h-[52px] flex-col items-center gap-0.5 border-b border-r border-line/60 px-0.5 py-1 focus-ring',
                      cell.inMonth ? 'text-ink' : 'text-muted/50',
                      cell.isToday && 'bg-accent-soft'
                    )}
                  >
                    <span className={cn('text-xs tabular-nums', cell.isToday && 'font-bold text-accent-text')}>{cell.dayOfMonth}</span>
                    {hijri && <span className="text-[0.625rem] text-muted">{hijri}</span>}
                    <span className="flex flex-wrap items-center justify-center gap-0.5">
                      {indicators.hasExam && <span className="text-[0.625rem]">🎓</span>}
                      {chips.filter((c) => c.kind !== 'exam').map((chip) => (
                        <span key={chip.kind} className="text-[0.625rem] tabular-nums text-muted">
                          {chip.kind === 'deadline' ? '⏳' : '🕒'}{chip.count}
                        </span>
                      ))}
                      {overflow > 0 && <span className="text-[0.625rem] text-muted">+{overflow}</span>}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      )}

      <Modal open={selected != null} onClose={() => setSelected(null)} title={selected ?? ''}>
        {selectedItems && (
          <div className="space-y-3">
            {selectedItems.exams.length > 0 && (
              <p className="flex items-center gap-1.5 label-text text-ink"><Exam size={14} /> {selectedItems.exams.length} exams</p>
            )}
            {selectedItems.deadlines.length > 0 && (
              <div>
                <p className="label-text uppercase tracking-label text-label">{t('later.deadlines')}</p>
                <ul className="mt-1 space-y-1">
                  {selectedItems.deadlines.map((item) => (
                    <li key={item.id} className="label-text text-ink">⏳ {item.title}</li>
                  ))}
                </ul>
              </div>
            )}
            {selectedItems.scheduled.length > 0 && (
              <div>
                <p className="label-text uppercase tracking-label text-label">{t('timeline.scheduled')}</p>
                <ul className="mt-1 space-y-1">
                  {selectedItems.scheduled.map((item) => (
                    <li key={item.id} className="label-text text-ink">🕒 {item.scheduledStart?.slice(11)} {item.title}</li>
                  ))}
                </ul>
              </div>
            )}
            {academicsOn && <p className="label-text text-muted">{t('timeline.classesCount', { count: selectedItems.classes })}</p>}
            {namazOn && <p className="label-text text-muted">{t('timeline.namazCount', { count: selectedItems.namaz })}</p>}

            <div className="flex flex-wrap gap-2 pt-1">
              {onNavigate && (
                <Button size="sm" onClick={() => { onNavigate('timeline'); setSelected(null) }}>
                  {t('timeline.openTimeline')}
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>
                {t('common.close')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
