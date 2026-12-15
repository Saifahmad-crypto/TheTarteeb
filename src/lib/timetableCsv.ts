/**
 * Timetable CSV import (extras B). Expected columns (any order, with or
 * without a header row): day, subject, start, end, room — plus optional
 * code. Day accepts Mon/Monday/1/0..6 names; times are HH:MM.
 */

export interface TimetableCsvRow {
  weekday: number
  subjectName: string
  code: string
  startTime: string
  endTime: string
  room: string | null
}

function splitCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  const source = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          cell += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        cell += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i++
      row.push(cell)
      cell = ''
      rows.push(row)
      row = []
    } else {
      cell += ch
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

const DAY_NAMES: Record<string, number> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6
}

export function parseWeekday(raw: string): number | null {
  const value = raw.trim().toLowerCase()
  if (value in DAY_NAMES) return DAY_NAMES[value]
  if (/^\d+$/.test(value)) {
    const n = Number(value)
    if (n >= 0 && n <= 6) return n
    if (n === 7) return 0
  }
  return null
}

export function parseTime(raw: string): string | null {
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (h > 23 || m > 59) return null
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export interface TimetableParseResult {
  rows: TimetableCsvRow[]
  skipped: number
}

export function parseTimetableCsv(text: string): TimetableParseResult {
  const all = splitCsv(text)
  if (all.length === 0) return { rows: [], skipped: 0 }
  const header = all[0].map((c) => c.trim().toLowerCase())
  const find = (names: string[]) => {
    const index = header.findIndex((h) => names.includes(h))
    return index >= 0 ? index : -1
  }
  const dayIdx = find(['day', 'weekday', 'day_of_week'])
  const subjectIdx = find(['subject', 'subject_name', 'name', 'course'])
  const hasHeader = dayIdx >= 0 && subjectIdx >= 0
  const startIdx = hasHeader ? find(['start', 'start_time', 'from', 'starttime']) : 2
  const endIdx = hasHeader ? find(['end', 'end_time', 'to', 'endtime']) : 3
  const roomIdx = hasHeader ? find(['room', 'venue', 'location']) : 4
  const codeIdx = hasHeader ? find(['code', 'subject_code', 'short_code']) : -1
  const dayCol = hasHeader ? dayIdx : 0
  const subjectCol = hasHeader ? subjectIdx : 1

  const body = hasHeader ? all.slice(1) : all
  const rows: TimetableCsvRow[] = []
  let skipped = 0
  for (const row of body) {
    if (rows.length >= 500) break
    const weekday = parseWeekday(row[dayCol] ?? '')
    const subjectName = (row[subjectCol] ?? '').trim()
    const startTime = parseTime(row[startIdx] ?? '')
    const endTime = parseTime(row[endIdx] ?? '')
    if (weekday == null || !subjectName || !startTime || !endTime || endTime <= startTime) {
      skipped++
      continue
    }
    rows.push({
      weekday,
      subjectName,
      code: codeIdx >= 0 ? (row[codeIdx] ?? '').trim() : '',
      startTime,
      endTime,
      room: roomIdx >= 0 ? (row[roomIdx] ?? '').trim() || null : null
    })
  }
  return { rows, skipped }
}
