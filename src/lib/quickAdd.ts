export type QuickAddLocale = 'en' | 'hinglish'

export interface QuickAddNow {
  /** YYYY-MM-DD local date of "now". */
  today: string
  /** Minutes since local midnight. */
  minutes: number
}

export interface QuickAddProject {
  id: number
  title: string
}

export interface QuickAddResult {
  title: string
  /** Deadline date YYYY-MM-DD when a date was recognised. */
  dueDate: string | null
  /** HH:MM 24h when a time was recognised. */
  time: string | null
  /** Recurrence description when repeats were recognised. */
  recurrence: {
    type: 'daily' | 'weekly'
    weekdays: number[]
  } | null
  /** Project id when a #tag matched. */
  projectId: number | null
  projectTitle: string | null
  /** Human-readable preview pieces for the chip (no i18n here). */
  preview: string[]
}

const WEEKDAY_NAMES: Record<string, number> = {
  // short + full, English
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
  // Hinglish transliterations seen in the wild
  somwar: 1, som: 1,
  mangalwar: 2,
  budhwar: 3,
  guruvar: 4, brihaspatiwar: 4,
  shukrawar: 5,
  shaniwar: 6,
  ravivar: 0
}

const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function toKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function addDaysKey(key: string, amount: number): string {
  const date = new Date(`${key}T00:00:00`)
  date.setDate(date.getDate() + amount)
  return toKey(date)
}

function weekdayOf(key: string): number {
  return new Date(`${key}T00:00:00`).getDay()
}

function nextWeekdayKey(today: string, targetWeekday: number, timeMinutes: number | null, nowMinutes: number): string {
  const currentWeekday = weekdayOf(today)
  let delta = (targetWeekday - currentWeekday + 7) % 7
  // Same day: keep today only when a time was given and it is still ahead.
  if (delta === 0) {
    if (timeMinutes == null || timeMinutes > nowMinutes) return today
    delta = 7
  }
  return addDaysKey(today, delta)
}

function nextMonthDayKey(today: string, month: number, dayOfMonth: number): string {
  const start = new Date(`${today}T00:00:00`)
  let year = start.getFullYear()
  const monthIndex = month
  let candidate = new Date(year, monthIndex, dayOfMonth)
  // If the date already passed this year, use next year.
  if (candidate < start) {
    year += 1
    candidate = new Date(year, monthIndex, dayOfMonth)
  }
  // Clamp to month length (e.g. 31 Feb -> 28/29 Feb).
  const lastDay = new Date(year, monthIndex + 1, 0).getDate()
  if (dayOfMonth > lastDay) candidate = new Date(year, monthIndex, lastDay)
  return toKey(candidate)
}

interface ParsedTime {
  minutes: number
  /** Span removed from the title. */
  start: number
  end: number
}

/** Parses clock times. Returns minutes since midnight. */
function parseTime(text: string): ParsedTime | null {
  const lower = text.toLowerCase()

  // 5:30 pm / 5pm / 5 pm
  const mer = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i.exec(lower)
  if (mer) {
    let hour = Number(mer[1])
    const minute = mer[2] ? Number(mer[2]) : 0
    const suffix = mer[3]
    if (hour === 12) hour = 0
    if (suffix === 'pm') hour += 12
    return { minutes: hour * 60 + minute, start: mer.index, end: mer.index + mer[0].length }
  }

  // 17:30 / 5:30 (24h) — require a colon so plain numbers are not treated as times.
  const colon = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(lower)
  if (colon) {
    const minutes = Number(colon[1]) * 60 + Number(colon[2])
    return { minutes, start: colon.index, end: colon.index + colon[0].length }
  }

  // 5 baje — only with a period word (subah/dopahar/shaam/raat).
  const baje = /\b(\d{1,2})\s*baje\b/i.exec(lower)
  if (baje) {
    const hour12 = Number(baje[1])
    const windowStart = Math.max(0, baje.index - 20)
    const windowEnd = Math.min(lower.length, baje.index + baje[0].length + 20)
    const context = lower.slice(windowStart, windowEnd)
    let base: number | null = null
    if (/\b(shaam|sham|evening)\b/.test(context)) base = 12
    else if (/\b(raat|night)\b/.test(context)) base = 12
    else if (/\b(dopahar|afternoon)\b/.test(context)) base = 12
    else if (/\b(subah|morning)\b/.test(context)) base = 0
    // bare "baje" without a period word -> not a time (leave as text)
    if (base == null) return null
    let hour = hour12
    if (hour === 12) hour = 0
    hour += base
    return { minutes: hour * 60, start: baje.index, end: baje.index + baje[0].length }
  }

  return null
}

function timeToHMM(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

interface ParsedDate {
  key: string
  start: number
  end: number
}

/** Parses date phrases. `timeMinutes` is used for same-weekday resolution. */
function parseDate(
  text: string,
  today: string,
  now: QuickAddNow,
  timeMinutes: number | null
): ParsedDate | null {
  const lower = text.toLowerCase()
  const after: ParsedDate[] = []

  const consider = (keyMatch: ParsedDate | null) => {
    if (keyMatch) after.push(keyMatch)
  }

  // day after tomorrow / parso
  const parso = /\b(day after tomorrow|parso)\b/i.exec(lower)
  if (parso) consider({ key: addDaysKey(today, 2), start: parso.index, end: parso.index + parso[0].length })

  // tomorrow / kal
  // NB: "kal" alone can be ambiguous; treat it as tomorrow per the spec.
  const tomorrow = /\b(tomorrow|kal)\b/i.exec(lower)
  if (tomorrow) consider({ key: addDaysKey(today, 1), start: tomorrow.index, end: tomorrow.index + tomorrow[0].length })

  // today / aaj
  const todayMatch = /\b(today|aaj)\b/i.exec(lower)
  if (todayMatch) consider({ key: today, start: todayMatch.index, end: todayMatch.index + todayMatch[0].length })

  // next week / agle hafte
  const nextWeek = /\b(next week|agle hafte|agle\s+hafta)\b/i.exec(lower)
  if (nextWeek) consider({ key: addDaysKey(today, 7), start: nextWeek.index, end: nextWeek.index + nextWeek[0].length })

  // in N days / N din me
  const inDays = /\b(?:in\s+(\d+)\s+days?|(\d+)\s+din\s+me)\b/i.exec(lower)
  if (inDays) {
    const amount = Number(inDays[1] ?? inDays[2])
    consider({ key: addDaysKey(today, amount), start: inDays.index, end: inDays.index + inDays[0].length })
  }

  // weekday names
  const weekday = /\b(sun|sunday|mon|monday|tue|tues|tuesday|wed|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday|somwar|mangalwar|budhwar|guruvar|brihaspatiwar|shukrawar|shaniwar|ravivar)\b/i.exec(lower)
  if (weekday) {
    const target = WEEKDAY_NAMES[weekday[1].toLowerCase()]
    consider({
      key: nextWeekdayKey(today, target, timeMinutes, now.minutes),
      start: weekday.index,
      end: weekday.index + weekday[0].length
    })
  }

  // 18 dec / 18 december / 18th
  const dayMonth = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|june|jul|july|aug|sep|sept|oct|nov|dec|january|february|march|april|august|september|october|november|december)\b/i.exec(lower)
  if (dayMonth) {
    const month = MONTHS[dayMonth[2].toLowerCase()]
    consider({
      key: nextMonthDayKey(today, month, Number(dayMonth[1])),
      start: dayMonth.index,
      end: dayMonth.index + dayMonth[0].length
    })
  }

  // 18/12 numeric (day/month)
  const numeric = /\b(\d{1,2})\/(\d{1,2})\b/.exec(text)
  if (numeric) {
    const day = Number(numeric[1])
    const month = Number(numeric[2]) - 1
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      consider({
        key: nextMonthDayKey(today, month, day),
        start: numeric.index,
        end: numeric.index + numeric[0].length
      })
    }
  }

  if (after.length === 0) return null
  // Prefer the earliest match in the text; ties resolved by insertion order above.
  after.sort((a, b) => a.start - b.start)
  return after[0]
}

interface ParsedRecurrence {
  recurrence: QuickAddResult['recurrence']
  start: number
  end: number
}

function parseRecurrence(text: string): ParsedRecurrence | null {
  const lower = text.toLowerCase()

  const daily = /\b(daily|roz|har roz)\b/i.exec(lower)
  if (daily) {
    return {
      recurrence: { type: 'daily', weekdays: [] },
      start: daily.index,
      end: daily.index + daily[0].length
    }
  }

  const weeklyWord = /\b(weekly|haftay|har hafte)\b/i.exec(lower)
  if (weeklyWord) {
    return {
      recurrence: { type: 'weekly', weekdays: [] },
      start: weeklyWord.index,
      end: weeklyWord.index + weeklyWord[0].length
    }
  }

  const every =
    /\bevery\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)\b/i.exec(
      lower
    )
  if (every) {
    const weekday = WEEKDAY_NAMES[every[1]]
    return {
      recurrence: { type: 'weekly', weekdays: [weekday] },
      start: every.index,
      end: every.index + every[0].length
    }
  }

  return null
}

function matchProject(text: string, projects: QuickAddProject[]): {
  project: QuickAddProject | null
  start: number
  end: number
} {
  const match = /#([^\s]+)/.exec(text)
  if (!match) return { project: null, start: -1, end: -1 }
  const tag = match[1].toLowerCase()
  const found =
    projects.find((project) => project.title.toLowerCase() === tag) ??
    projects.find((project) => project.title.toLowerCase().startsWith(tag)) ??
    null
  return { project: found, start: match.index, end: match.index + match[0].length }
}

function removeSpans(text: string, spans: Array<{ start: number; end: number }>): string {
  if (spans.length === 0) return text
  const sorted = [...spans].sort((a, b) => a.start - b.start)
  let result = ''
  let cursor = 0
  for (const span of sorted) {
    result += text.slice(cursor, span.start)
    cursor = span.end
  }
  result += text.slice(cursor)
  return result
}

function cleanTitle(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/^[\s,;:-]+|[\s,;:-]+$/g, '').trim()
}

/**
 * Parses a brain-dump line into a structured quick-add intent.
 * Falls back to a plain task when nothing special is found or the title
 * would become empty.
 */
export function parseQuickAdd(
  rawText: string,
  now: QuickAddNow,
  projects: QuickAddProject[],
  _locale: QuickAddLocale = 'en'
): QuickAddResult | null {
  const text = rawText.trim()
  if (!text) return null

  const time = parseTime(text)
  const date = parseDate(text, now.today, now, time?.minutes ?? null)
  const recurrence = parseRecurrence(text)
  const { project, start: projectStart, end: projectEnd } = matchProject(text, projects)

  const hasSpecial = Boolean(date || recurrence || project || time)
  if (!hasSpecial) return null

  // A time alone does not make a deadline; it only refines a date.
  const effectiveDate = date ? date.key : null
  const spans: Array<{ start: number; end: number }> = []
  if (date) spans.push({ start: date.start, end: date.end })
  if (time && date) spans.push({ start: time.start, end: time.end })
  if (recurrence) spans.push({ start: recurrence.start, end: recurrence.end })
  if (project && projectStart >= 0) spans.push({ start: projectStart, end: projectEnd })

  const title = cleanTitle(removeSpans(text, spans))
  if (!title) return null

  const preview: string[] = []
  if (effectiveDate) {
    preview.push(time ? `${effectiveDate} ${timeToHMM(time.minutes)}` : effectiveDate)
  }
  if (recurrence) preview.push(recurrence.recurrence?.type ?? '')
  if (project) preview.push(project.title)

  return {
    title,
    dueDate: effectiveDate,
    time: time && effectiveDate ? timeToHMM(time.minutes) : null,
    recurrence: recurrence?.recurrence ?? null,
    projectId: project?.id ?? null,
    projectTitle: project?.title ?? null,
    preview
  }
}
