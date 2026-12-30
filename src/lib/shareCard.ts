import { SHARE_CARD_PALETTE } from './shareCardPalette'
export interface ShareCardOptions {
  weekStart: string
  weekEnd: string
  totalFocusMinutes: number
  focusChangePercent: number
  bestDay: string | null
  bestDayValue: number
  topCategories: Array<{ name: string; minutes: number }>
  tasksDone: number
  currentStreak: number
  showNamaz: boolean
  namazMarked: number
  namazTotal: number
  showTaskTitles: boolean
  taskTitles: string[]
  cardTheme: 'light' | 'dark'
  cardStyle?: 'classic' | 'minimal' | 'bold' | 'editorial'
  language: 'en' | 'hinglish'
  /** Phase 15: only when the user explicitly turns it on. Default off. */
  showRamadan?: boolean
  ramadanFasts?: number
  ramadanPages?: number
  /** Phase 17d: guitar minutes only, only when the user turns it on. */
  showGuitar?: boolean
  guitarMinutesValue?: number
}

/** Pure layout function: data in, drawing instructions out. No side effects. */
export function buildShareCardLayout(options: ShareCardOptions): ShareCardDraw[] {
  const {
    weekStart,
    weekEnd,
    totalFocusMinutes,
    focusChangePercent,
    bestDay,
    bestDayValue,
    topCategories,
    tasksDone,
    currentStreak,
    showNamaz,
    namazMarked,
    namazTotal,
    showTaskTitles,
    taskTitles,
    cardTheme,
    cardStyle = 'classic',
    showRamadan,
    ramadanFasts,
    ramadanPages,
    showGuitar,
    guitarMinutesValue
  } = options

  const isDark = cardTheme === 'dark'
  const palette = isDark ? SHARE_CARD_PALETTE.dark : SHARE_CARD_PALETTE.light
  const draw: ShareCardDraw[] = []

  // Background
  draw.push({
    type: 'rect',
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    fill: palette.background
  })
  if (cardStyle === 'bold') {
    draw.push({ type: 'rect', x: 0, y: 0, width: 1080, height: 18, fill: palette.brand })
  } else if (cardStyle === 'editorial') {
    draw.push({ type: 'rect', x: 36, y: 36, width: 1008, height: 2, fill: palette.brand })
    draw.push({ type: 'rect', x: 36, y: 1312, width: 1008, height: 2, fill: palette.brand })
  } else if (cardStyle === 'classic') {
    draw.push({ type: 'rect', x: 24, y: 24, width: 1032, height: 1, fill: palette.footer })
    draw.push({ type: 'rect', x: 24, y: 1325, width: 1032, height: 1, fill: palette.footer })
  }

  // Brand line
  const brandText = 'tarteeb.'
  draw.push({
    type: 'text',
    x: 80,
    y: 96,
    text: brandText,
    font: 'bold 34px Fraunces',
    fill: palette.brand
  })
  draw.push({
    type: 'text',
    x: 80,
    y: 126,
    text: 'Tarteeb-e-Sukoon',
    font: '16px DM Sans',
    fill: palette.footer
  })

  // Week range pill (top right)
  const weekText = `${weekStart} – ${weekEnd}`
  draw.push({
    type: 'rect',
    x: 720,
    y: 68,
    width: 280,
    height: 54,
    fill: isDark ? '#1e293b' : '#f3ece4'
  })
  draw.push({
    type: 'text',
    x: 744,
    y: 102,
    text: weekText,
    font: 'bold 16px DM Sans',
    fill: palette.body
  })

  // Hero headline (Light: Editorial "Your Week in Tarteeb.", Dark: Bold "Focused & Consistent!")
  draw.push({
    type: 'text',
    x: 80,
    y: 205,
    text: isDark ? 'Focused & Consistent!' : 'Your Week in Tarteeb.',
    font: 'bold 46px Fraunces',
    fill: palette.heading
  })

  // Stat pills row (Focus, Change, Best Day)
  const focusValue = `${Math.floor(totalFocusMinutes / 60)}h ${totalFocusMinutes % 60}m`
  const focusChange = focusChangePercent >= 0 ? `+${focusChangePercent}%` : `${focusChangePercent}%`
  const pillBg = isDark ? '#1e293b' : '#f8f4ef'

  draw.push({ type: 'rect', x: 80, y: 240, width: 290, height: 96, fill: pillBg })
  draw.push({ type: 'text', x: 104, y: 274, text: 'Focus Time', font: 'bold 15px DM Sans', fill: palette.footer })
  draw.push({ type: 'text', x: 104, y: 314, text: focusValue, font: 'bold 28px DM Sans', fill: palette.heading })

  draw.push({ type: 'rect', x: 395, y: 240, width: 290, height: 96, fill: pillBg })
  draw.push({ type: 'text', x: 419, y: 274, text: 'vs Last Week', font: 'bold 15px DM Sans', fill: palette.footer })
  draw.push({
    type: 'text',
    x: 419,
    y: 314,
    text: focusChange,
    font: 'bold 28px DM Sans',
    fill: focusChangePercent >= 0 ? palette.positive : palette.negative
  })

  draw.push({ type: 'rect', x: 710, y: 240, width: 290, height: 96, fill: pillBg })
  draw.push({ type: 'text', x: 734, y: 274, text: 'Best Day', font: 'bold 15px DM Sans', fill: palette.footer })
  const bestDayText = bestDay ? `${bestDay} (${bestDayValue}m)` : 'No data'
  draw.push({
    type: 'text',
    x: 80,
    y: 330,
    text: bestDayText,
    font: '20px DM Sans',
    fill: palette.body
  })

  // Top categories as simple bars
  const catLabel = 'Top Categories'
  draw.push({
    type: 'text',
    x: 80,
    y: 380,
    text: catLabel,
    font: 'bold 20px DM Sans',
    fill: palette.body
  })

  let catY = 410
  for (const cat of topCategories.slice(0, 5)) {
    const barWidth = Math.min(400, (cat.minutes / Math.max(1, ...topCategories.map((c) => c.minutes))) * 400)
    draw.push({
      type: 'rect',
      x: 80,
      y: catY,
      width: barWidth,
      height: 24,
      fill: palette.brand
    })
    draw.push({
      type: 'text',
      x: 80,
      y: catY + 18,
      text: cat.name,
      font: '16px DM Sans',
      fill: palette.body
    })
    draw.push({
      type: 'text',
      x: 80 + barWidth + 10,
      y: catY + 18,
      text: `${cat.minutes}m`,
      font: '16px DM Sans',
      fill: palette.body
    })
    catY += 40
  }

  // Tasks done
  const tasksLabel = 'Tasks Done'
  draw.push({
    type: 'text',
    x: 80,
    y: catY + 20,
    text: tasksLabel,
    font: 'bold 20px DM Sans',
    fill: palette.body
  })
  draw.push({
    type: 'text',
    x: 80,
    y: catY + 55,
    text: String(tasksDone),
    font: '32px DM Sans',
    fill: palette.brand
  })

  // Current streak
  const streakLabel = 'Current Streak'
  draw.push({
    type: 'text',
    x: 80,
    y: catY + 105,
    text: streakLabel,
    font: 'bold 20px DM Sans',
    fill: palette.body
  })
  draw.push({
    type: 'text',
    x: 80,
    y: catY + 140,
    text: `${currentStreak} days`,
    font: '28px DM Sans',
    fill: palette.brand
  })

  // Optional: Namaz total
  if (showNamaz) {
    const namazLabel = 'Namaz Total'
    draw.push({
      type: 'text',
      x: 80,
      y: catY + 190,
      text: namazLabel,
      font: 'bold 20px DM Sans',
      fill: palette.body
    })
    draw.push({
      type: 'text',
      x: 80,
      y: catY + 225,
      text: `${namazMarked}/${namazTotal}`,
      font: '28px DM Sans',
      fill: palette.positive
    })
  }

  // Optional: Guitar minutes (minutes only — never titles or links)
  let guitarOffset = 0
  if (showGuitar) {
    const guitarLabel = 'Guitar Minutes'
    const baseY = catY + (showNamaz ? 275 : 190)
    draw.push({
      type: 'text',
      x: 80,
      y: baseY,
      text: guitarLabel,
      font: 'bold 20px DM Sans',
      fill: palette.body
    })
    draw.push({
      type: 'text',
      x: 80,
      y: baseY + 35,
      text: `${guitarMinutesValue ?? 0} min`,
      font: '28px DM Sans',
      fill: palette.positive
    })
    guitarOffset = 85
  }

  // Optional: Ramadan (never unless explicitly toggled on)
  let ramadanOffset = 0
  if (showRamadan) {
    const ramadanLabel = 'Ramadan'
    const baseY = catY + (showNamaz ? 275 : 190) + guitarOffset
    draw.push({
      type: 'text',
      x: 80,
      y: baseY,
      text: ramadanLabel,
      font: 'bold 20px DM Sans',
      fill: palette.body
    })
    draw.push({
      type: 'text',
      x: 80,
      y: baseY + 35,
      text: `${ramadanFasts ?? 0} · ${ramadanPages ?? 0}`,
      font: '28px DM Sans',
      fill: palette.positive
    })
    ramadanOffset = 85
  }

  // Optional: Top task titles
  if (showTaskTitles && taskTitles.length > 0) {
    const tasksLabel2 = 'Top Tasks'
    draw.push({
      type: 'text',
      x: 80,
      y: catY + (showNamaz ? 275 : 190) + guitarOffset + ramadanOffset,
      text: tasksLabel2,
      font: 'bold 20px DM Sans',
      fill: palette.body
    })
    let taskY = catY + (showNamaz ? 310 : 225) + guitarOffset + ramadanOffset
    for (const title of taskTitles.slice(0, 5)) {
      draw.push({
        type: 'text',
        x: 80,
        y: taskY,
        text: `• ${title}`,
        font: '16px DM Sans',
        fill: palette.body
      })
      taskY += 30
    }
  }

  // Footer
  const footerText = 'Made with Tarteeb-e-Sukoon — fully offline'
  draw.push({
    type: 'text',
    x: 80,
    y: 1300,
    text: footerText,
    font: '14px DM Sans',
    fill: palette.footer
  })

  return draw
}

export interface ShareCardDraw {
  type: 'rect' | 'text'
  x: number
  y: number
  width?: number
  height?: number
  fill?: string
  text?: string
  font?: string
}

/** Pure test helper: verify no private fields leak when options are off. */
export function assertNoPrivateData(draw: ShareCardDraw[]): void {
  const allText = draw
    .filter((d) => d.type === 'text')
    .map((d) => d.text)
    .join(' ')

  // These should never appear when privacy options are off
  const forbidden = ['email', '@', 'password', 'token', 'api_key', 'note:']
  for (const forbiddenTerm of forbidden) {
    if (allText.toLowerCase().includes(forbiddenTerm)) {
      throw new Error(`Private data leaked in share card: ${forbiddenTerm}`)
    }
  }
}
