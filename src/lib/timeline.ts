/** Pure timeline maths: snapping, moving, resizing, overlap layout and gaps. */

export interface TimelineBlock {
  id: number
  /** Minutes from midnight (local). */
  startMin: number
  durationMin: number
  kind: 'task' | 'class' | 'prayer' | 'session' | 'exam'
}

export interface PositionedBlock extends TimelineBlock {
  /** 0-based column within its overlap cluster. */
  column: number
  /** Total columns in the cluster (for width). */
  columns: number
}

export const MIN_BLOCK_MINUTES = 15

/** Parses "HH:MM" into minutes from midnight, or null. */
export function parseTimeToMin(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value)
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

export function minutesToTime(min: number): string {
  const safe = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
}

export function snapMinutes(min: number, snap: number): number {
  if (snap <= 0) return Math.round(min)
  return Math.round(min / snap) * snap
}

/** Clamps a block inside [dayStart, dayEnd], keeping at least the minimum length. */
export function clampBlock(
  startMin: number,
  durationMin: number,
  dayStart: number,
  dayEnd: number,
  snap: number
): { startMin: number; durationMin: number } {
  const snappedStart = snapMinutes(startMin, snap)
  const minDuration = Math.max(MIN_BLOCK_MINUTES, snap)
  let duration = Math.max(minDuration, snapMinutes(durationMin, snap))
  let start = snappedStart
  if (start < dayStart) start = dayStart
  if (start + duration > dayEnd) {
    start = Math.max(dayStart, dayEnd - duration)
  }
  if (start + duration > dayEnd) duration = Math.max(minDuration, dayEnd - start)
  return { startMin: start, durationMin: duration }
}

export function moveBlock(
  startMin: number,
  deltaMin: number,
  durationMin: number,
  dayStart: number,
  dayEnd: number,
  snap: number
): { startMin: number; durationMin: number } {
  return clampBlock(startMin + deltaMin, durationMin, dayStart, dayEnd, snap)
}

export function resizeBlock(
  startMin: number,
  newDurationMin: number,
  dayStart: number,
  dayEnd: number,
  snap: number
): { startMin: number; durationMin: number } {
  return clampBlock(startMin, newDurationMin, dayStart, dayEnd, snap)
}

/**
 * Lays overlapping blocks side by side. Blocks that touch in time (one ends
 * exactly when another starts) are not considered overlapping.
 */
export function layoutOverlaps(blocks: TimelineBlock[]): PositionedBlock[] {
  const sorted = [...blocks].sort(
    (a, b) => a.startMin - b.startMin || b.durationMin - a.durationMin || a.id - b.id
  )

  const result: PositionedBlock[] = []
  let cluster: PositionedBlock[] = []
  let clusterEnd = -1
  let columnEnds: number[] = []

  const flush = () => {
    const columns = Math.max(1, columnEnds.length)
    for (const block of cluster) result.push({ ...block, columns })
    cluster = []
    columnEnds = []
    clusterEnd = -1
  }

  for (const block of sorted) {
    const end = block.startMin + block.durationMin
    if (cluster.length > 0 && block.startMin >= clusterEnd) flush()

    let column = columnEnds.findIndex((columnEnd) => columnEnd <= block.startMin)
    if (column === -1) {
      column = columnEnds.length
      columnEnds.push(end)
    } else {
      columnEnds[column] = end
    }
    cluster.push({ ...block, column, columns: 1 })
    clusterEnd = Math.max(clusterEnd, end)
  }
  if (cluster.length > 0) flush()

  return result
}

export interface FreeGap {
  startMin: number
  endMin: number
  minutes: number
}

/** Gaps of at least `minGap` minutes between occupied blocks within the day. */
export function freeGaps(
  blocks: TimelineBlock[],
  dayStart: number,
  dayEnd: number,
  minGap = 45
): FreeGap[] {
  const intervals = blocks
    .map((block) => [block.startMin, block.startMin + block.durationMin] as const)
    .sort((a, b) => a[0] - b[0])

  const gaps: FreeGap[] = []
  let cursor = dayStart
  for (const [start, end] of intervals) {
    if (start - cursor >= minGap) {
      gaps.push({ startMin: cursor, endMin: start, minutes: start - cursor })
    }
    cursor = Math.max(cursor, end)
  }
  if (dayEnd - cursor >= minGap) {
    gaps.push({ startMin: cursor, endMin: dayEnd, minutes: dayEnd - cursor })
  }
  return gaps
}

/** Formats a minutes gap as "1h 20m" / "50m" / "0 min". */
export function formatGap(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (minutes === 0) return '0 min'
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

export interface PrayerMarker {
  key: string
  startMin: number
  isInfo: boolean
}

/** Prayer slots (local Date times) → minute markers for the day. */
export function prayerMarkers(
  slots: Array<{ key: string; time: Date; isInfo?: boolean }>
): PrayerMarker[] {
  return slots
    .map((slot) => ({
      key: slot.key,
      startMin: slot.time.getHours() * 60 + slot.time.getMinutes(),
      isInfo: slot.isInfo ?? false
    }))
    .sort((a, b) => a.startMin - b.startMin)
}

export interface TimetableSlotLite {
  id?: number
  subjectId: number
  weekday: number
  startTime: string
  endTime: string
  room?: string | null
}
export interface SubjectLite {
  id?: number
  name: string
  color: string
}

/** Timetable slots for a weekday → timeline blocks in minutes. */
export function timetableToDay(
  slots: TimetableSlotLite[],
  subjects: SubjectLite[],
  weekday: number
): Array<TimelineBlock & { title: string; color: string; room: string | null; subjectId: number; slotId?: number }> {
  const byId = new Map(subjects.map((s) => [s.id, s]))
  return slots
    .filter((slot) => slot.weekday === weekday)
    .map((slot, index) => {
      const start = parseTimeToMin(slot.startTime) ?? 0
      const end = parseTimeToMin(slot.endTime) ?? start + 60
      const subject = byId.get(slot.subjectId)
      return {
        id: slot.id ?? -(index + 1),
        startMin: start,
        durationMin: Math.max(MIN_BLOCK_MINUTES, end - start),
        kind: 'class' as const,
        title: subject?.name ?? '',
        color: subject?.color ?? 'var(--accent)',
        room: slot.room ?? null,
        subjectId: slot.subjectId,
        slotId: slot.id
      }
    })
    .sort((a, b) => a.startMin - b.startMin)
}

/** The first block that overlaps a given interval, if any (for "Overlaps Asr"). */
export function firstOverlap<T extends TimelineBlock>(
  target: { startMin: number; durationMin: number },
  blocks: T[],
  excludeId?: number
): T | null {
  const end = target.startMin + target.durationMin
  for (const block of blocks) {
    if (block.id === excludeId) continue
    const blockEnd = block.startMin + block.durationMin
    if (block.startMin < end && blockEnd > target.startMin) return block
  }
  return null
}
