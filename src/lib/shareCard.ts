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
    language,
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

  // Brand line
  const brandText = language === 'hinglish' ? 'Tarteeb-e-Sukoon' : 'Tarteeb-e-Sukoon'
  draw.push({
    type: 'text',
    x: 80,
    y: 100,
    text: brandText,
    font: 'bold 32px Fraunces',
    fill: palette.brand
  })

  // Week range
  const weekText = language === 'hinglish' ? `हफ्ता: ${weekStart} से ${weekEnd}` : `Week: ${weekStart} to ${weekEnd}`
  draw.push({
    type: 'text',
    x: 80,
    y: 150,
    text: weekText,
    font: '18px DM Sans',
    fill: palette.body
  })

  // Total focus time
  const focusLabel =
    language === 'hinglish' ? 'कुल फोकस समय' : 'Total Focus Time'
  draw.push({
    type: 'text',
    x: 80,
    y: 210,
    text: focusLabel,
    font: 'bold 20px DM Sans',
    fill: palette.body
  })
  const focusValue = `${Math.floor(totalFocusMinutes / 60)}h ${totalFocusMinutes % 60}m`
  const focusChange = focusChangePercent >= 0 ? `+${focusChangePercent}%` : `${focusChangePercent}%`
  draw.push({
    type: 'text',
    x: 80,
    y: 245,
    text: `${focusValue}  ${focusChange}`,
    font: '28px DM Sans',
    fill: focusChangePercent >= 0 ? palette.positive : palette.negative
  })

  // Best day
  const bestDayLabel =
    language === 'hinglish' ? 'सर्वश्रेष्ठ दिन' : 'Best Day'
  draw.push({
    type: 'text',
    x: 80,
    y: 295,
    text: bestDayLabel,
    font: 'bold 20px DM Sans',
    fill: palette.body
  })
  const bestDayText = bestDay ? `${bestDay} (${bestDayValue}m)` : language === 'hinglish' ? 'कोई डेटा नहीं' : 'No data'
  draw.push({
    type: 'text',
    x: 80,
    y: 330,
    text: bestDayText,
    font: '20px DM Sans',
    fill: palette.body
  })

  // Top categories as simple bars
  const catLabel =
    language === 'hinglish' ? 'शीर्ष श्रेणियां' : 'Top Categories'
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
  const tasksLabel =
    language === 'hinglish' ? 'पूरे हुए कार्य' : 'Tasks Done'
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
  const streakLabel =
    language === 'hinglish' ? 'वर्तमान स्ट्रीक' : 'Current Streak'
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
    const namazLabel =
      language === 'hinglish' ? 'नमाज कुल' : 'Namaz Total'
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
    const guitarLabel = language === 'hinglish' ? 'गिटार मिनट' : 'Guitar Minutes'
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
    const ramadanLabel = language === 'hinglish' ? 'रमज़ान' : 'Ramadan'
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
    const tasksLabel2 =
      language === 'hinglish' ? 'शीर्ष कार्य' : 'Top Tasks'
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
  const footerText =
    language === 'hinglish'
      ? 'Tarteeb-e-Sukoon से बनाया गया - पूरी तरह ऑफलाइन'
      : 'Made with Tarteeb-e-Sukoon — fully offline'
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
