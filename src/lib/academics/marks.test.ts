import { beforeAll, describe, expect, it } from 'vitest'
import i18n from '../../i18n'
import { formatMarks, planTarget, summarizeMarks } from './marks'

beforeAll(async () => {
  await i18n.changeLanguage('hinglish')
})

describe('summarizeMarks', () => {
  it('weights each assessment by its weightage', () => {
    const summary = summarizeMarks([
      { obtained: 40, max: 50, weightage: 40 },
      { obtained: 30, max: 50, weightage: 30 }
    ])
    expect(summary.earnedWeighted).toBe(50) // 32 + 18
    expect(summary.totalWeightage).toBe(70)
    expect(summary.pendingWeightage).toBe(30)
    expect(summary.percentage).toBe(71.43) // 50/70
  })

  it('keeps pending weightage at 0 when weightages reach 100', () => {
    const summary = summarizeMarks([
      { obtained: 50, max: 100, weightage: 60 },
      { obtained: 90, max: 100, weightage: 40 }
    ])
    expect(summary.totalWeightage).toBe(100)
    expect(summary.pendingWeightage).toBe(0)
    expect(summary.earnedWeighted).toBe(66) // 30 + 36
  })

  it('is safe with empty, zero-max and out-of-range input', () => {
    expect(summarizeMarks([]).percentage).toBeNull()
    expect(summarizeMarks([]).pendingWeightage).toBe(100)
    const weird = summarizeMarks([{ obtained: 150, max: 0, weightage: 200 }])
    expect(Number.isNaN(weird.earnedWeighted)).toBe(false)
    expect(weird.earnedWeighted).toBe(0)
    expect(formatMarks(12, 0)).toBe('—')
  })
})

describe('planTarget', () => {
  it('shows the average needed in pending work', () => {
    // earned 50, pending 30, target 80 -> (80-50)/30*100 = 100
    const plan = planTarget(
      [
        { obtained: 40, max: 50, weightage: 40 },
        { obtained: 30, max: 50, weightage: 30 }
      ],
      80
    )
    expect(plan.achievable).toBe(true)
    expect(plan.requiredAverage).toBe(100)
    expect(plan.pendingWeightage).toBe(30)
    expect(plan.neededPerAssessment).toBe(15) // spread over 2 weightages
  })

  it('says not achievable when 100% is not enough', () => {
    const plan = planTarget(
      [
        { obtained: 40, max: 50, weightage: 40 },
        { obtained: 30, max: 50, weightage: 30 }
      ],
      90
    )
    expect(plan.achievable).toBe(false)
    expect(plan.requiredAverage).toBeNull()
    expect(plan.neededPerAssessment).toBeNull()
    expect(plan.message).toContain('haasil nahi ho sakta')
  })

  it('handles no pending assessments left', () => {
    const done = [{ obtained: 85, max: 100, weightage: 100 }]
    const met = planTarget(done, 80)
    expect(met.achievable).toBe(true)
    expect(met.requiredAverage).toBeNull()
    expect(met.message).toContain('poora ho chuka hai')

    const missed = planTarget(done, 90)
    expect(missed.achievable).toBe(false)
    expect(missed.message).toContain('haasil nahi ho sakta')
  })

  it('clamps the target and never returns NaN', () => {
    const plan = planTarget([], 500)
    expect(plan.target).toBe(100)
    expect(plan.requiredAverage).toBe(100) // full 100% pending weightage
    expect(Number.isNaN(plan.earnedWeighted)).toBe(false)

    const zero = planTarget([], -10)
    expect(zero.target).toBe(0)
    expect(zero.achievable).toBe(true) // earned 0 >= 0
  })

  it('uses English target messages when the language changes', async () => {
    await i18n.changeLanguage('en')
    const plan = planTarget([{ obtained: 50, max: 50, weightage: 50 }], 80)
    expect(plan.message).toContain('average across the remaining')
    const done = planTarget([{ obtained: 85, max: 100, weightage: 100 }], 90)
    expect(done.message).toBe('No assessments left — the target cannot be reached.')
    await i18n.changeLanguage('hinglish')
  })
})
