import { describe, expect, it } from 'vitest'
import { buildShareCardLayout, assertNoPrivateData, type ShareCardOptions } from './shareCard'

const baseOptions: ShareCardOptions = {
  weekStart: '2026-12-06',
  weekEnd: '2026-12-12',
  totalFocusMinutes: 240,
  focusChangePercent: 15,
  bestDay: '2026-12-10',
  bestDayValue: 90,
  topCategories: [
    { name: 'Study', minutes: 120 },
    { name: 'Work', minutes: 80 },
    { name: 'Exercise', minutes: 40 }
  ],
  tasksDone: 12,
  currentStreak: 5,
  showNamaz: false,
  namazMarked: 0,
  namazTotal: 35,
  showTaskTitles: false,
  taskTitles: [],
  cardTheme: 'light',
  language: 'en'
}

describe('buildShareCardLayout', () => {
  it('produces drawing instructions for light theme', () => {
    const draw = buildShareCardLayout(baseOptions)
    expect(draw.length).toBeGreaterThan(0)

    const bgRect = draw.find((d) => d.type === 'rect' && d.x === 0 && d.y === 0)
    expect(bgRect?.fill).toBe('#ffffff')
  })

  it('produces drawing instructions for dark theme', () => {
    const draw = buildShareCardLayout({ ...baseOptions, cardTheme: 'dark' })
    const bgRect = draw.find((d) => d.type === 'rect' && d.x === 0 && d.y === 0)
    expect(bgRect?.fill).toBe('#0a0a0a')
  })

  it('includes brand line', () => {
    const draw = buildShareCardLayout(baseOptions)
    const brandText = draw.find((d) => d.type === 'text' && d.text === 'tarteeb.')
    expect(brandText?.text).toBe('tarteeb.')
    expect(brandText?.font).toContain('Fraunces')
  })

  it('includes week range', () => {
    const draw = buildShareCardLayout(baseOptions)
    const weekText = draw.find((d) => d.type === 'text' && d.text?.includes('2026-12-06'))
    expect(weekText?.text).toContain('2026-12-06')
    expect(weekText?.text).toContain('2026-12-12')
  })

  it('includes total focus time', () => {
    const draw = buildShareCardLayout(baseOptions)
    const focusText = draw.find((d) => d.type === 'text' && d.text === '4h 0m')
    expect(focusText?.text).toContain('4h')
    const changeText = draw.find((d) => d.type === 'text' && d.text === '+15%')
    expect(changeText?.text).toContain('+15%')
  })

  it('includes best day', () => {
    const draw = buildShareCardLayout(baseOptions)
    const bestDayText = draw.find((d) => d.type === 'text' && d.y === 330)
    expect(bestDayText?.text).toContain('2026-12-10')
    expect(bestDayText?.text).toContain('90m')
  })

  it('includes top categories as bars', () => {
    const draw = buildShareCardLayout(baseOptions)
    const categoryTexts = draw
      .filter((d) => d.type === 'text')
      .map((d) => d.text)
      .filter((t) => t === 'Study' || t === 'Work' || t === 'Exercise')
    expect(categoryTexts).toHaveLength(3)
  })

  it('includes tasks done', () => {
    const draw = buildShareCardLayout(baseOptions)
    const tasksText = draw.find((d) => d.type === 'text' && d.text === '12')
    expect(tasksText).toBeDefined()
  })

  it('includes current streak', () => {
    const draw = buildShareCardLayout(baseOptions)
    const streakText = draw.find((d) => d.type === 'text' && d.text === '5 days')
    expect(streakText).toBeDefined()
  })

  it('excludes namaz when showNamaz is false', () => {
    const draw = buildShareCardLayout(baseOptions)
    const allText = draw
      .filter((d) => d.type === 'text')
      .map((d) => d.text)
      .join(' ')
    expect(allText).not.toContain('Namaz Total')
    expect(allText).not.toContain('नमाज कुल')
  })

  it('includes namaz when showNamaz is true', () => {
    const draw = buildShareCardLayout({
      ...baseOptions,
      showNamaz: true,
      namazMarked: 28,
      namazTotal: 35
    })
    const allText = draw
      .filter((d) => d.type === 'text')
      .map((d) => d.text)
      .join(' ')
    expect(allText).toContain('Namaz Total')
    expect(allText).toContain('28/35')
  })

  it('excludes task titles when showTaskTitles is false', () => {
    const draw = buildShareCardLayout({
      ...baseOptions,
      showTaskTitles: false,
      taskTitles: ['Secret task title']
    })
    const allText = draw
      .filter((d) => d.type === 'text')
      .map((d) => d.text)
      .join(' ')
    expect(allText).not.toContain('Secret task title')
  })

  it('always renders English even when hinglish is passed', () => {
    const draw = buildShareCardLayout({ ...baseOptions, language: 'hinglish' })
    const allText = draw
      .filter((d) => d.type === 'text')
      .map((d) => d.text)
      .join(' ')
    expect(allText).toContain('Your Week in Tarteeb.')
    expect(allText).toContain('Focus Time')
  })
})

describe('assertNoPrivateData', () => {
  it('passes when no private data is present', () => {
    const draw = buildShareCardLayout(baseOptions)
    expect(() => assertNoPrivateData(draw)).not.toThrow()
  })

  it('throws when email is present', () => {
    const draw: import('./shareCard').ShareCardDraw[] = [
      ...buildShareCardLayout(baseOptions),
      { type: 'text', x: 0, y: 0, text: 'user@example.com' }
    ]
    expect(() => assertNoPrivateData(draw)).toThrow()
  })

  it('throws when @ symbol is present', () => {
    const draw: import('./shareCard').ShareCardDraw[] = [
      ...buildShareCardLayout(baseOptions),
      { type: 'text', x: 0, y: 0, text: 'some@email' }
    ]
    expect(() => assertNoPrivateData(draw)).toThrow()
  })
})
