import { beforeAll, describe, expect, it } from 'vitest'
import i18n from '../../i18n'
import { attendanceLabel, bunkInfo, formatPct, whatIf } from './attendance'

beforeAll(async () => {
  await i18n.changeLanguage('hinglish')
})

describe('bunkInfo', () => {
  it('never NaN and reports percentage to one decimal', () => {
    const info = bunkInfo(7, 9, 75)
    expect(info.percentage).toBe(77.8)
    expect(Number.isNaN(info.percentage)).toBe(false)
  })

  it('gives zero classes with null percentage', () => {
    const info = bunkInfo(0, 0, 75)
    expect(info.percentage).toBeNull()
    expect(info.canMiss).toBe(0)
    expect(info.mustAttend).toBe(0)
    expect(formatPct(info.percentage)).toBe('—')
    expect(attendanceLabel(info)).toBe('Abhi koi class nahi hui')
  })

  it('is exactly at target when attended/total match the target', () => {
    const info = bunkInfo(75, 100, 75)
    expect(info.percentage).toBe(75)
    expect(info.atTarget).toBe(true)
    expect(info.aboveTarget).toBe(false)
    expect(info.canMiss).toBe(0)
    expect(info.mustAttend).toBe(0)
    expect(attendanceLabel(info)).toBe('Target par ho')
  })

  it('counts classes that can be bunked while staying at target', () => {
    // 90/100 = 90%, target 75 -> floor(90*100/75 - 100) = floor(20) = 20
    const info = bunkInfo(90, 100, 75)
    expect(info.canMiss).toBe(20)
    expect(info.mustAttend).toBe(0)
    expect(info.aboveTarget).toBe(true)
  })

  it('counts classes that must be attended when below target', () => {
    // 70/100 = 70%, target 75 -> ceil((75*100 - 7000) / 25) = ceil(20) = 20
    const info = bunkInfo(70, 100, 75)
    expect(info.mustAttend).toBe(20)
    expect(info.canMiss).toBe(0)
    expect(attendanceLabel(info)).toBe('Target se neeche ho')
  })

  it('handles target 100 safely', () => {
    const info = bunkInfo(8, 10, 100)
    expect(info.target100).toBe(true)
    expect(info.canMiss).toBe(0)
    expect(info.mustAttend).toBe(2)
    expect(attendanceLabel(info)).toBe('Target 100% — har class zaroori')

    const full = bunkInfo(10, 10, 100)
    expect(full.canMiss).toBe(0)
    expect(full.mustAttend).toBe(0)
    expect(full.atTarget).toBe(true)
  })

  it('clamps negative and bogus input instead of returning NaN', () => {
    const info = bunkInfo(-5, -3, 150)
    expect(info.attended).toBe(0)
    expect(info.total).toBe(0)
    expect(info.target).toBe(100)
    expect(info.percentage).toBeNull()
    expect(info.canMiss).toBe(0)
    expect(info.mustAttend).toBe(0)
  })
})

describe('attendance labels in English', () => {
  it('switches helper copy with the active language', async () => {
    await i18n.changeLanguage('en')
    expect(attendanceLabel(bunkInfo(0, 0, 75))).toBe('No classes yet')
    expect(attendanceLabel(bunkInfo(75, 100, 75))).toBe('You are on target')
    expect(attendanceLabel(bunkInfo(70, 100, 75))).toBe('You are below target')
    expect(attendanceLabel(bunkInfo(8, 10, 100))).toBe('Target 100% — every class matters')
    await i18n.changeLanguage('hinglish')
  })
})

describe('whatIf', () => {
  it('projects the percentage after attending and skipping upcoming classes', () => {
    // 8/10 + attend 2 -> 10/12
    expect(whatIf(8, 10, 2, 0).percentage).toBe(83.3)
    // 8/10 + skip 2 -> 8/12
    expect(whatIf(8, 10, 0, 2).percentage).toBe(66.7)
  })

  it('stays null when nothing has happened yet', () => {
    expect(whatIf(0, 0, 0, 0).percentage).toBeNull()
    expect(Number.isNaN(whatIf(0, 0, 0, 0).percentage ?? 0)).toBe(false)
  })
})
