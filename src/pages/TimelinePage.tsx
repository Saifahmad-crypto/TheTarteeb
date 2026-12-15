import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { EmptyState } from '../components/ui/EmptyState'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { CaretLeft, CaretRight, Check, Clock, Plus, X } from '@phosphor-icons/react'
import { db } from '../db/db'
import {
  addItem,
  completeItem,
  getSubjects,
  scheduleItemBlock,
  unscheduleItemBlock
} from '../db/actions'
import { useSettings } from '../hooks/useSettings'
import { useCompletionFeedback } from '../hooks/useCompletionFeedback'
import { isModuleOn, type OptionalModuleId } from '../modules/registry'
import { computeDayPrayers } from '../features/namaz/prayer'
import { ramadanTimesForDay } from '../lib/ramadanTimes'
import { addDays, formatShort, todayKey } from '../lib/dates'
import {
  clampBlock,
  firstOverlap,
  formatGap,
  freeGaps,
  layoutOverlaps,
  minutesToTime,
  parseTimeToMin,
  prayerMarkers,
  timetableToDay,
  type TimelineBlock
} from '../lib/timeline'
import { pushUndo, snapshotItem } from '../lib/undoService'
import { suggestTop3 } from '../lib/suggestions'
import { cn } from '../lib/cn'
import type { Item, Page } from '../types'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'

const PX_PER_HOUR = 64
const EMPTY_SEASONS: Array<{ start: string; monthLength: 29 | 30 | null }> = []

interface Placed extends TimelineBlock {
  title: string
  color?: string
  room?: string | null
  itemId?: number
  subjectId?: number
  slotId?: number
}

export function TimelinePage({ onNavigate }: { onNavigate: (page: Page, options?: { category?: string; edit?: number }) => void }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const feedback = useCompletionFeedback()
  const on = (id: OptionalModuleId) => isModuleOn(settings.modules, id)
  const [date, setDate] = useState(todayKey())
  const [drag, setDrag] = useState<null | {
    id: number
    mode: 'move' | 'resize'
    startY: number
    originStart: number
    originDuration: number
    deltaMin: number
    deltaDur: number
  }>(null)
  const [detail, setDetail] = useState<Item | null>(null)
  const [slotPicker, setSlotPicker] = useState<number | null>(null)
  const [trayDragId, setTrayDragId] = useState<number | null>(null)
  const [announce, setAnnounce] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)

  const dayStart = parseTimeToMin(settings.timeline.dayStart) ?? 300
  const dayEnd = parseTimeToMin(settings.timeline.dayEnd) ?? 1380
  const snap = settings.timeline.snapMinutes
  const pxPerMin = PX_PER_HOUR / 60
  const height = (dayEnd - dayStart) * pxPerMin
  const today = todayKey()
  const isToday = date === today
  const weekday = new Date(`${date}T00:00:00`).getDay()

  const items = useLiveQuery(() => db.items.toArray(), []) ?? []
  const subjects = useLiveQuery(() => getSubjects(), []) ?? []
  const slots = useLiveQuery(() => db.slots.toArray(), []) ?? []
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? []
  const exams = useLiveQuery(() => db.exams.toArray(), []) ?? []
  const semesters = useLiveQuery(() => db.semesters.toArray(), []) ?? []
  const semester = semesters.find((s) => s.isCurrent)
  const ramadanSeasons = useLiveQuery(() => db.ramadanSeasons.toArray(), []) ?? EMPTY_SEASONS

  const prayerSlots = useMemo(() => {
    if (!isModuleOn(settings.modules, 'namaz')) return []
    try {
      const day = computeDayPrayers(date, settings.namaz)
      const base = day.slots.map((slot) => ({ key: slot.key as string, time: slot.time }))
      // Phase 15: neutral Sehri-ends / Iftar markers during Ramadan (info only).
      const season = ramadanSeasons.find((entry) => date >= entry.start && date <= addDays(entry.start, (entry.monthLength ?? 30) - 1))
      if (season && isModuleOn(settings.modules, 'ramadan') && settings.ramadan.mode !== 'off') {
        const times = ramadanTimesForDay(date, settings.namaz, settings.ramadan)
        base.push(
          { key: 'sehri', time: times.sehriEnd },
          { key: 'iftar', time: times.iftar }
        )
      }
      return base
    } catch {
      return []
    }
  }, [settings.namaz, settings.ramadan, settings.modules, date, ramadanSeasons])

  useEffect(() => {
    if (!scrollRef.current) return
    const target = isToday
      ? (new Date().getHours() * 60 + new Date().getMinutes() - dayStart) * pxPerMin - 120
      : 0
    scrollRef.current.scrollTop = Math.max(0, target)
    // only on date change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  // Scheduled task blocks
  const scheduledBlocks: Placed[] = items
    .filter((item) => item.scheduledStart?.slice(0, 10) === date && item.durationMin != null && !item.done)
    .map((item) => {
      const time = item.scheduledStart!.slice(11)
      const startMin = parseTimeToMin(time) ?? dayStart
      return {
        id: item.id,
        itemId: item.id,
        startMin,
        durationMin: item.durationMin ?? settings.timeline.defaultBlockMinutes,
        kind: 'task' as const,
        title: item.title
      }
    })

  // Classes
  const classBlocks: Placed[] = !on('academics')
    ? []
    : timetableToDay(
        slots.filter((slot) => slot.semesterId === semester?.id),
        subjects,
        weekday
      ).map((block) => ({ ...block, id: 100000 + (block.id ?? 0) }))

  // Past focus sessions (thin muted)
  const sessionBlocks: Placed[] = sessions
    .filter((session) => session.type === 'focus' && session.startedAt.slice(0, 10) === date)
    .map((session) => {
      const d = new Date(session.startedAt)
      return {
        id: 200000 + (session.id ?? 0),
        startMin: d.getHours() * 60 + d.getMinutes(),
        durationMin: Math.max(5, session.durationMinutes),
        kind: 'session' as const,
        title: session.category
      }
    })

  const markers = prayerMarkers(prayerSlots)

  const allBlocks: Placed[] = [...scheduledBlocks, ...classBlocks]
  const positioned = layoutOverlaps(allBlocks) as Array<Placed & { column: number; columns: number }>
  const gaps = freeGaps(allBlocks, dayStart, dayEnd, 45)

  // All-day strip: deadlines, exams, reminders due that date
  const allDay = [
    ...items.filter((i) => i.dueDate === date && i.kind === 'deadline').map((i) => ({ key: `d-${i.id}`, label: i.title, icon: 'deadline' })),
    ...(on('academics')
      ? exams
          .filter((e) => e.date === date)
          .map((e) => ({ key: `e-${e.id}`, label: subjects.find((s) => s.id === e.subjectId)?.name ?? '', icon: 'exam' }))
      : []),
    ...items.filter((i) => i.reminderAt?.slice(0, 10) === date).map((i) => ({ key: `r-${i.id}`, label: i.title, icon: 'reminder' }))
  ]

  // Tray: unscheduled tasks (Today's 3 first, then due today, then suggestions).
  const tray = (() => {
    const unscheduled = items.filter(
      (item) => !item.done && item.kind !== 'habit' && item.kind !== 'project' && item.scheduledStart == null
    )
    const todayThree = unscheduled.filter((item) => item.scheduledFor === today)
    const due = unscheduled.filter((item) => item.dueDate === today && item.scheduledFor !== today)
    const suggestions = suggestTop3({
      items,
      projects: items.filter((i) => i.kind === 'project'),
      subjects,
      slots,
      syllabusChapters: [],
      exams,
      today,
      todayThreeIds: new Set(items.filter((i) => i.scheduledFor === today).map((i) => i.id)),
      dismissedIds: new Set(),
      focusProjectId: null
    })
    const seen = new Set<number>()
    return [...todayThree, ...due, ...suggestions.map((s) => s.item)]
      .filter((item) => {
        if (seen.has(item.id)) return false
        seen.add(item.id)
        return true
      })
      .slice(0, 12)
  })()

  function yToMin(clientY: number): number {
    const rect = gridRef.current?.getBoundingClientRect()
    if (!rect) return dayStart
    return dayStart + (clientY - rect.top) / pxPerMin
  }

  function announceBlock(startMin: number, durationMin: number) {
    setAnnounce(
      t('timeline.announce', {
        start: minutesToTime(startMin),
        end: minutesToTime(startMin + durationMin)
      })
    )
  }

  async function commitSchedule(itemId: number, startMin: number, durationMin: number) {
    const snapshot = await snapshotItem(itemId)
    const clamped = clampBlock(startMin, durationMin, dayStart, dayEnd, snap)
    await scheduleItemBlock(itemId, date, clamped.startMin, clamped.durationMin)
    if (snapshot) pushUndo(snapshot)
    announceBlock(clamped.startMin, clamped.durationMin)
  }

  async function commitUnschedule(itemId: number) {
    const snapshot = await snapshotItem(itemId)
    await unscheduleItemBlock(itemId)
    if (snapshot) pushUndo(snapshot)
  }

  function onBlockPointerDown(event: ReactPointerEvent, block: Placed & { column: number; columns: number }, mode: 'move' | 'resize') {
    if (block.itemId == null) return
    event.preventDefault()
    event.stopPropagation()
    setDrag({
      id: block.itemId,
      mode,
      startY: event.clientY,
      originStart: block.startMin,
      originDuration: block.durationMin,
      deltaMin: 0,
      deltaDur: 0
    })
  }

  useEffect(() => {
    if (!drag) return
    const onMove = (event: PointerEvent) => {
      const deltaMin = (event.clientY - drag.startY) / pxPerMin
      if (drag.mode === 'move') setDrag((d) => (d ? { ...d, deltaMin } : d))
      else setDrag((d) => (d ? { ...d, deltaDur: deltaMin } : d))

      // Auto-scroll near the edges.
      const container = scrollRef.current
      if (container) {
        const rect = container.getBoundingClientRect()
        if (event.clientY < rect.top + 40) container.scrollTop -= 12
        else if (event.clientY > rect.bottom - 40) container.scrollTop += 12
      }
    }
    const onUp = () => {
      const d = drag
      setDrag(null)
      if (d.mode === 'move') {
        const snapped = clampBlock(d.originStart + d.deltaMin, d.originDuration, dayStart, dayEnd, snap)
        void commitSchedule(d.id, snapped.startMin, snapped.durationMin)
      } else {
        const snapped = clampBlock(d.originStart, d.originDuration + d.deltaDur, dayStart, dayEnd, snap)
        void commitSchedule(d.id, snapped.startMin, snapped.durationMin)
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag, dayStart, dayEnd, snap, pxPerMin])

  async function onSlotTap(startMin: number) {
    setSlotPicker(startMin)
  }

  async function placeFromPicker(itemId: number) {
    if (slotPicker == null) return
    await commitSchedule(itemId, slotPicker, settings.timeline.defaultBlockMinutes)
    setSlotPicker(null)
  }

  async function createAtSlot() {
    if (slotPicker == null) return
    const title = window.prompt(t('timeline.newTaskPrompt'))
    if (!title?.trim()) return
    const id = await addItem('task', title.trim())
    await commitSchedule(id, slotPicker, settings.timeline.defaultBlockMinutes)
    setSlotPicker(null)
  }

  // Tray long-press drag
  const trayTimer = useRef<number | null>(null)
  function onTrayPointerDown(event: ReactPointerEvent, itemId: number) {
    trayTimer.current = window.setTimeout(() => {
      setTrayDragId(itemId)
      if (navigator.vibrate) navigator.vibrate(10)
    }, 300)
    void event
  }
  function onTrayPointerUp(event: ReactPointerEvent) {
    if (trayTimer.current) {
      window.clearTimeout(trayTimer.current)
      trayTimer.current = null
    }
    if (trayDragId != null && gridRef.current) {
      const rect = gridRef.current.getBoundingClientRect()
      if (event.clientY >= rect.top && event.clientY <= rect.bottom) {
        const startMin = yToMin(event.clientY)
        void commitSchedule(trayDragId, startMin, settings.timeline.defaultBlockMinutes)
      }
      setTrayDragId(null)
    }
  }

  function onBlockKeyDown(event: React.KeyboardEvent, block: Placed & { column: number; columns: number }) {
    if (block.itemId == null) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const delta = event.key === 'ArrowDown' ? snap : -snap
      if (event.shiftKey) {
        const next = clampBlock(block.startMin, block.durationMin + delta, dayStart, dayEnd, snap)
        void commitSchedule(block.itemId, next.startMin, next.durationMin)
      } else {
        const next = clampBlock(block.startMin + delta, block.durationMin, dayStart, dayEnd, snap)
        void commitSchedule(block.itemId, next.startMin, next.durationMin)
      }
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const found = items.find((i) => i.id === block.itemId)
      if (found) setDetail(found)
    } else if (event.key === 'Delete') {
      event.preventDefault()
      void commitUnschedule(block.itemId)
    }
  }

  const nowMin = new Date().getHours() * 60 + new Date().getMinutes()
  const overlapOf = (block: Placed) => {
    const marker = firstOverlap({ startMin: block.startMin, durationMin: block.durationMin }, markers.map((m) => ({ id: 0, startMin: m.startMin, durationMin: 1, kind: 'prayer' as const })))
    if (marker) {
      const prayer = markers.find((m) => m.startMin === marker.startMin)
      if (prayer) return prayer.key
    }
    const cls = firstOverlap({ startMin: block.startMin, durationMin: block.durationMin }, classBlocks)
    if (cls) return cls.title
    return null
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <SectionLabel>{t('timeline.section')}</SectionLabel>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setDate(addDays(date, -1))} aria-label={t('timeline.prevDay')} className="grid h-11 w-11 place-items-center rounded-full border border-line text-muted hover:text-ink focus-ring">
            <CaretLeft size={16} />
          </button>
          <button type="button" onClick={() => setDate(today)} className={cn('min-h-[44px] rounded-full border px-3 label-text focus-ring', isToday ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-ink')}>
            {t('common.today')}
          </button>
          <button type="button" onClick={() => setDate(addDays(date, 1))} aria-label={t('timeline.nextDay')} className="grid h-11 w-11 place-items-center rounded-full border border-line text-muted hover:text-ink focus-ring">
            <CaretRight size={16} />
          </button>
        </div>
      </div>
      <p className="label-text text-muted">{formatShort(date)} · {t('timeline.hint')}</p>

      {/* All-day strip */}
      {allDay.length > 0 && (
        <div className="flex flex-wrap gap-1.5 rounded-[2px] border border-line bg-field/60 px-2.5 py-2">
          <span className="label-text uppercase tracking-label text-label">{t('timeline.allDay')}</span>
          {allDay.map((entry) => (
            <span key={entry.key} className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 label-text text-ink">
              {entry.icon === 'exam' ? '🎓' : entry.icon === 'deadline' ? '⏳' : '🔔'} {entry.label}
            </span>
          ))}
        </div>
      )}

      <div className="relative rounded-[2px] border border-line">
        <div
          ref={scrollRef}
          className="max-h-[62vh] overflow-y-auto overscroll-contain"
          style={{ touchAction: drag ? 'none' : undefined }}
        >
          <div ref={gridRef} className="relative" style={{ height }}>
            {/* Hour lines */}
            {Array.from({ length: Math.floor((dayEnd - dayStart) / 60) + 1 }).map((_, index) => {
              const min = dayStart + index * 60
              return (
                <div key={index} className="absolute inset-x-0 border-t border-line/60" style={{ top: (min - dayStart) * pxPerMin }}>
                  <span className="absolute -top-2 left-1 label-text tabular-nums text-muted">{minutesToTime(min)}</span>
                </div>
              )
            })}

            {/* Prayer markers */}
            {markers.map((marker) => (
              <div key={marker.key} className="absolute inset-x-0" style={{ top: (marker.startMin - dayStart) * pxPerMin }}>
                <div className={cn('border-t', marker.isInfo ? 'border-line/60' : 'border-muted/30')} />
                <span className={cn('absolute right-1 -top-2 label-text', marker.isInfo ? 'text-muted' : 'text-label')}>
                  {marker.key === 'sehri' ? t('ramadan.sehriEnds') : marker.key === 'iftar' ? t('ramadan.iftar') : t(`namaz.prayers.${marker.key}`, marker.key)}
                </span>
              </div>
            ))}

            {/* Now line */}
            {isToday && nowMin >= dayStart && nowMin <= dayEnd && (
              <div className="absolute inset-x-0 z-20 border-t-2 border-accent" style={{ top: (nowMin - dayStart) * pxPerMin }} aria-hidden="true" />
            )}

            {/* Past focus sessions */}
            {sessionBlocks.map((block) => (
              <div key={block.id} className="absolute left-6 right-2 rounded-xs bg-surface-2/80 px-2 py-0.5 label-text text-muted" style={{ top: (block.startMin - dayStart) * pxPerMin, height: Math.max(10, block.durationMin * pxPerMin), marginLeft: 24 }}>
                {block.title}
              </div>
            ))}

            {/* Free gaps */}
            {gaps.map((gap) => (
              <div key={gap.startMin} className="absolute left-12 right-2 pointer-events-none" style={{ top: (gap.startMin - dayStart) * pxPerMin, height: gap.minutes * pxPerMin }}>
                <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center label-text text-muted">
                  {t('timeline.free', { time: formatGap(gap.minutes) })}
                </span>
              </div>
            ))}

            {/* Blocks */}
            {positioned.map((block) => {
              const dragging = drag?.id === block.itemId
              const top = (block.startMin - dayStart + (dragging && drag?.mode === 'move' ? drag.deltaMin : 0)) * pxPerMin
              const blockHeight = Math.max(20, (block.durationMin + (dragging && drag?.mode === 'resize' ? drag.deltaDur : 0)) * pxPerMin)
              const widthPct = 100 / block.columns
              const isTask = block.kind === 'task'
              const overlap = isTask ? overlapOf(block) : null
              return (
                <div
                  key={`${block.kind}-${block.id}`}
                  tabIndex={isTask ? 0 : -1}
                  role={isTask ? 'button' : undefined}
                  onKeyDown={(event) => onBlockKeyDown(event, block)}
                  onPointerDown={(event) => isTask && onBlockPointerDown(event, block, 'move')}
                  className={cn(
                    'absolute rounded-xs border px-1.5 py-0.5 text-left overflow-hidden focus-ring',
                    block.kind === 'task' && 'cursor-grab border-accent/50 bg-accent-soft text-ink',
                    block.kind === 'class' && 'border-line bg-surface-2 text-ink',
                    dragging && 'z-30 opacity-90'
                  )}
                  style={{
                    top,
                    height: blockHeight,
                    left: `${block.column * widthPct}%`,
                    width: `${widthPct}%`,
                    borderLeftColor: block.color,
                    borderLeftWidth: block.color ? 3 : undefined
                  }}
                >
                  <span className="block truncate label-text font-medium">{block.title}</span>
                  <span className="block truncate text-[0.6875rem] text-muted">
                    {minutesToTime(block.startMin)}
                    {block.room ? ` · ${block.room}` : ''}
                    {overlap ? ` · ${t('timeline.overlaps', { what: overlap })}` : ''}
                  </span>
                  {isTask && (
                    <span
                      onPointerDown={(event) => onBlockPointerDown(event, block, 'resize')}
                      className="absolute inset-x-0 bottom-0 flex h-11 cursor-ns-resize items-end justify-center"
                      aria-hidden="true"
                    >
                      <span className="mb-0.5 h-1 w-6 rounded-full bg-accent/60" />
                    </span>
                  )}
                </div>
              )
            })}

            {/* Tap-to-add slots */}
            {Array.from({ length: Math.floor((dayEnd - dayStart) / 60) }).map((_, index) => {
              const min = dayStart + index * 60
              return (
                <button
                  key={`slot-${index}`}
                  type="button"
                  onClick={() => void onSlotTap(min)}
                  aria-label={t('timeline.addAt', { time: minutesToTime(min) })}
                  className="absolute right-1 grid h-8 w-8 place-items-center rounded-full text-muted/60 hover:bg-surface-2 hover:text-accent-text focus-ring"
                  style={{ top: (min - dayStart) * pxPerMin + 4 }}
                >
                  <Plus size={13} />
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <p aria-live="polite" className="sr-only">{announce}</p>

      {/* Tray */}
      <Card>
        <div className="px-3 pt-3">
          <span className="label-text uppercase tracking-label text-label">{t('timeline.tray')}</span>
        </div>
        <ul className="flex flex-wrap gap-1.5 px-3 py-2">
          {tray.length === 0 ? (
            <li className="w-full"><EmptyState kind="timeline" /></li>
          ) : (
            tray.map((item) => {
              const fromYesterday = item.scheduledStart != null && item.scheduledStart!.slice(0, 10) < today
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onPointerDown={(event) => onTrayPointerDown(event, item.id)}
                    onPointerUp={onTrayPointerUp}
                    onClick={() => void onSlotTap(dayStart)}
                    className={cn('min-h-[44px] rounded-full border px-3 label-text', trayDragId === item.id ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-ink')}
                  >
                    {item.title}
                    {fromYesterday && <span className="ml-1 text-muted">· {t('timeline.fromYesterday')}</span>}
                  </button>
                </li>
              )
            })
          )}
        </ul>
        <p className="px-3 pb-2 label-text text-muted">{t('timeline.trayHint')}</p>
      </Card>

      {/* Slot picker */}
      <Modal open={slotPicker != null} onClose={() => setSlotPicker(null)} title={t('timeline.pickTask', { time: slotPicker != null ? minutesToTime(slotPicker) : '' })}>
        <div className="space-y-2">
          <ul className="max-h-[40vh] divide-y divide-line overflow-y-auto border border-line">
            {tray.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => void placeFromPicker(item.id)} className="flex min-h-[44px] w-full items-center gap-2 px-3 py-2 text-left label-text text-ink hover:bg-surface-2 focus-ring">
                  {item.title}
                </button>
              </li>
            ))}
          </ul>
          <Button variant="ghost" className="w-full" onClick={() => void createAtSlot()}>
            <Plus size={14} /> {t('timeline.createHere')}
          </Button>
        </div>
      </Modal>

      {/* Block detail */}
      <Modal open={detail != null} onClose={() => setDetail(null)} title={detail?.title ?? ''}>
        <div className="space-y-3">
          <p className="label-text text-muted">
            {detail?.scheduledStart && `${minutesToTime(parseTimeToMin(detail.scheduledStart.slice(11)) ?? 0)} · ${detail.durationMin}m`}
          </p>
          <div className="flex flex-col gap-2">
            <Button onClick={() => { if (detail) { onNavigate('focus', { category: detail.projectId ? undefined : stateCategory(detail) }); setDetail(null) } }}>
              {t('timeline.startFocus')}
            </Button>
            <Button variant="ghost" onClick={() => { if (detail) { void completeItem(detail).then(() => feedback()); setDetail(null) } }}>
              <Check size={14} /> {t('timeline.markDone')}
            </Button>
            <Button variant="ghost" onClick={() => { if (detail) { void commitUnschedule(detail.id); setDetail(null) } }}>
              <Clock size={14} /> {t('timeline.unschedule')}
            </Button>
            <Button variant="danger" onClick={() => setDetail(null)}>
              <X size={14} /> {t('common.close')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

function stateCategory(item: Item): string | undefined {
  return item.note?.split('·')[0]?.trim() || undefined
}
