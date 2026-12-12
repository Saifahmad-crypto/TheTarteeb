import { describe, expect, it } from 'vitest'
import {
  clampBlock,
  firstOverlap,
  formatGap,
  freeGaps,
  layoutOverlaps,
  minutesToTime,
  moveBlock,
  parseTimeToMin,
  prayerMarkers,
  resizeBlock,
  snapMinutes,
  timetableToDay,
  type TimelineBlock
} from './timeline'

describe('time helpers', () => {
  it('parses HH:MM', () => {
    expect(parseTimeToMin('05:00')).toBe(300)
    expect(parseTimeToMin('23:30')).toBe(1410)
    expect(parseTimeToMin('24:00')).toBeNull()
    expect(parseTimeToMin('bad')).toBeNull()
  })

  it('formats minutes back to HH:MM', () => {
    expect(minutesToTime(300)).toBe('05:00')
    expect(minutesToTime(1410)).toBe('23:30')
  })

  it('snaps to the nearest grid', () => {
    expect(snapMinutes(307, 15)).toBe(300)
    expect(snapMinutes(308, 15)).toBe(315)
    expect(snapMinutes(7, 15)).toBe(0)
  })
})

describe('clampBlock', () => {
  const dayStart = 5 * 60
  const dayEnd = 23 * 60

  it('keeps blocks inside the day', () => {
    expect(clampBlock(0, 30, dayStart, dayEnd, 15)).toEqual({ startMin: dayStart, durationMin: 30 })
    expect(clampBlock(22 * 60 + 50, 30, dayStart, dayEnd, 15)).toEqual({
      startMin: 22 * 60 + 30,
      durationMin: 30
    })
  })

  it('never crosses midnight (ends at day end)', () => {
    const result = clampBlock(22 * 60 + 45, 60, dayStart, dayEnd, 15)
    expect(result.startMin + result.durationMin).toBeLessThanOrEqual(dayEnd)
  })

  it('enforces a 15-minute minimum', () => {
    expect(clampBlock(600, 0, dayStart, dayEnd, 15).durationMin).toBeGreaterThanOrEqual(15)
  })
})

describe('moveBlock', () => {
  it('moves by a snapped delta', () => {
    expect(moveBlock(600, 20, 30, 300, 1380, 15)).toEqual({ startMin: 615, durationMin: 30 })
  })

  it('clamps at the day edges', () => {
    expect(moveBlock(305, -60, 30, 300, 1380, 15).startMin).toBe(300)
    expect(moveBlock(1370, 60, 30, 300, 1380, 15).startMin + 30).toBeLessThanOrEqual(1380)
  })
})

describe('resizeBlock', () => {
  it('grows and snaps', () => {
    expect(resizeBlock(600, 41, 300, 1380, 15).durationMin).toBe(45)
  })

  it('clamps to the day end', () => {
    const result = resizeBlock(1350, 120, 300, 1380, 15)
    expect(result.startMin + result.durationMin).toBeLessThanOrEqual(1380)
  })

  it('keeps the minimum', () => {
    expect(resizeBlock(600, 5, 300, 1380, 15).durationMin).toBeGreaterThanOrEqual(15)
  })
})

describe('layoutOverlaps', () => {
  const block = (id: number, startMin: number, durationMin: number): TimelineBlock => ({
    id,
    startMin,
    durationMin,
    kind: 'task'
  })

  it('lays overlapping blocks side by side', () => {
    const result = layoutOverlaps([block(1, 600, 60), block(2, 630, 60)])
    expect(result).toHaveLength(2)
    expect(result.every((b) => b.columns === 2)).toBe(true)
    expect(new Set(result.map((b) => b.column))).toEqual(new Set([0, 1]))
  })

  it('does not treat touching blocks as overlapping', () => {
    const result = layoutOverlaps([block(1, 600, 60), block(2, 660, 60)])
    expect(result.find((b) => b.id === 1)?.columns).toBe(1)
    expect(result.find((b) => b.id === 2)?.columns).toBe(1)
  })

  it('uses three columns for three-way overlap', () => {
    const result = layoutOverlaps([block(1, 600, 90), block(2, 610, 60), block(3, 620, 30)])
    expect(Math.max(...result.map((b) => b.columns))).toBe(3)
  })

  it('handles an empty list', () => {
    expect(layoutOverlaps([])).toEqual([])
  })
})

describe('freeGaps', () => {
  const block = (startMin: number, durationMin: number): TimelineBlock => ({
    id: startMin,
    startMin,
    durationMin,
    kind: 'task'
  })

  it('finds gaps of at least 45 minutes', () => {
    const gaps = freeGaps([block(600, 60), block(720, 60)], 300, 1380)
    // 05:00-10:00 (300), 11:00-12:00 (60 between blocks? 660..720 = 60), 13:00-23:00
    expect(gaps.map((g) => g.minutes)).toContain(300)
    expect(gaps.map((g) => g.minutes)).toContain(60)
    expect(gaps.map((g) => g.minutes)).toContain(600)
  })

  it('skips gaps shorter than the minimum', () => {
    const gaps = freeGaps([block(600, 60), block(690, 60)], 300, 1380)
    // gap 660..690 = 30 < 45
    expect(gaps.some((g) => g.minutes === 30)).toBe(false)
  })

  it('returns the whole day when empty', () => {
    expect(freeGaps([], 300, 1380)[0]).toEqual({ startMin: 300, endMin: 1380, minutes: 1080 })
  })

  it('formats gaps', () => {
    expect(formatGap(80)).toBe('1h 20m')
    expect(formatGap(50)).toBe('50m')
    expect(formatGap(60)).toBe('1h')
  })
})

describe('prayerMarkers', () => {
  it('converts local Date times to minute markers, sorted', () => {
    const markers = prayerMarkers([
      { key: 'asr', time: new Date(2026, 11, 12, 15, 30) },
      { key: 'fajr', time: new Date(2026, 11, 12, 5, 10) },
      { key: 'sunrise', time: new Date(2026, 11, 12, 6, 40), isInfo: true }
    ])
    expect(markers.map((m) => m.key)).toEqual(['fajr', 'sunrise', 'asr'])
    expect(markers[0].startMin).toBe(5 * 60 + 10)
    expect(markers[1].isInfo).toBe(true)
  })
})

describe('timetableToDay', () => {
  it('maps slots for the weekday to blocks with subject data', () => {
    const slots = [
      { id: 1, subjectId: 9, weekday: 1, startTime: '09:00', endTime: '10:00', room: 'A1' },
      { id: 2, subjectId: 9, weekday: 2, startTime: '11:00', endTime: '12:00', room: null }
    ]
    const subjects = [{ id: 9, name: 'Maths', color: '#D62839' }]
    const blocks = timetableToDay(slots, subjects, 1)
    expect(blocks).toHaveLength(1)
    expect(blocks[0].startMin).toBe(540)
    expect(blocks[0].durationMin).toBe(60)
    expect(blocks[0].title).toBe('Maths')
    expect(blocks[0].room).toBe('A1')
  })

  it('returns nothing when there are no classes that day', () => {
    expect(timetableToDay([], [], 3)).toEqual([])
  })
})

describe('firstOverlap', () => {
  it('finds an overlapping block', () => {
    const blocks: TimelineBlock[] = [{ id: 1, startMin: 600, durationMin: 60, kind: 'prayer' }]
    expect(firstOverlap({ startMin: 630, durationMin: 30 }, blocks)?.id).toBe(1)
  })

  it('returns null when clear', () => {
    const blocks: TimelineBlock[] = [{ id: 1, startMin: 600, durationMin: 60, kind: 'prayer' }]
    expect(firstOverlap({ startMin: 700, durationMin: 30 }, blocks)).toBeNull()
  })
})
