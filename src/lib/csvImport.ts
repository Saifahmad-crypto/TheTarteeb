/**
 * CSV task import (extras 9). Supports a simple title/date/project/notes
 * CSV and Todoist's export format (CONTENT/DATE/TIME/PROJECT/DESCRIPTION).
 * Pure parsing — adding items happens in the caller.
 */

export interface CsvTaskRow {
  title: string
  dueDate: string | null
  projectTitle: string | null
  note: string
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

function normalizeDate(raw: string): string | null {
  const value = raw.trim()
  if (!value) return null
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const dmy = value.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/)
  if (dmy) {
    const month = Number(dmy[2])
    const day = Number(dmy[1])
    // DD-MM-YYYY and MM/DD/YYYY are both in the wild; DD first matches
    // Todoist's en-GB style and most Indian exports.
    if (month > 12) return `${dmy[3]}-${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}`
    return `${dmy[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  }
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString().slice(0, 10)
}

const TITLE_HEADERS = ['content', 'title', 'task', 'name', 'subject']
const DATE_HEADERS = ['date', 'due', 'due date', 'deadline', 'due_date']
const PROJECT_HEADERS = ['project']
const NOTE_HEADERS = ['description', 'note', 'notes', 'details']
const TYPE_HEADERS = ['type']

export function parseTasksCsv(text: string): CsvTaskRow[] {
  const rows = splitCsv(text)
  if (rows.length === 0) return []
  const header = rows[0].map((c) => c.trim().toLowerCase())
  const find = (names: string[]) => {
    const index = header.findIndex((h) => names.includes(h))
    return index >= 0 ? index : -1
  }
  const titleIdx = find(TITLE_HEADERS)
  const hasHeader = titleIdx >= 0
  const dateIdx = find(DATE_HEADERS)
  const projectIdx = find(PROJECT_HEADERS)
  const noteIdx = find(NOTE_HEADERS)
  const typeIdx = find(TYPE_HEADERS)
  const timeIdx = header.indexOf('time')

  const body = hasHeader ? rows.slice(1) : rows
  const out: CsvTaskRow[] = []
  for (const row of body) {
    if (out.length >= 500) break
    if (typeIdx >= 0 && (row[typeIdx] ?? '').trim().toLowerCase() === 'section') continue
    const title = (row[hasHeader ? titleIdx : 0] ?? '').trim()
    if (!title) continue
    let dueDate: string | null = null
    if (dateIdx >= 0) dueDate = normalizeDate(row[dateIdx] ?? '')
    if (!dueDate && timeIdx >= 0) dueDate = normalizeDate(row[timeIdx] ?? '')
    if (!dueDate && !hasHeader && row[1]) dueDate = normalizeDate(row[1])
    const projectTitle = projectIdx >= 0 ? (row[projectIdx] ?? '').trim() || null : null
    const note = noteIdx >= 0 ? (row[noteIdx] ?? '').trim() : ''
    out.push({ title, dueDate, projectTitle, note })
  }
  return out
}
