/** Pure marks / weighted-total / target-planner functions. Never NaN. */

const ROUND_2 = (n: number) => Math.round(n * 100) / 100

export interface AssessmentResult {
  obtained: number
  max: number
  weightage: number
  weighted: number // (obtained/max) * weightage
}

export interface MarksSummary {
  assessments: AssessmentResult[]
  earnedWeighted: number // sum of weighted so far
  totalWeightage: number // sum of all weightage
  pendingWeightage: number // max(0, 100 - totalWeightage)
  weightedTotal: number // earnedWeighted, out of pending potential
  percentage: number | null // weightedTotal / 100 * 100
}

export function summarizeMarks(assessments: Array<{ obtained: number; max: number; weightage: number }>): MarksSummary {
  const items = assessments.map((a) => {
    const max = Math.max(0, a.max)
    const obtained = Math.min(max, Math.max(0, a.obtained))
    const weightage = Math.max(0, Math.min(100, a.weightage))
    const weighted = max === 0 ? 0 : ROUND_2((obtained / max) * weightage)
    return { obtained, max, weightage, weighted }
  })
  const earnedWeighted = ROUND_2(items.reduce((s, a) => s + a.weighted, 0))
  const totalWeightage = ROUND_2(items.reduce((s, a) => s + a.weightage, 0))
  const pendingWeightage = Math.max(0, ROUND_2(100 - totalWeightage))
  // Weighted total out of 100 potential: earnedWeighted + (pendingWeightage * futureAvg/100)
  const percentage = totalWeightage === 0 ? null : ROUND_2((earnedWeighted / totalWeightage) * 100)
  return {
    assessments: items,
    earnedWeighted,
    totalWeightage,
    pendingWeightage,
    weightedTotal: earnedWeighted,
    percentage
  }
}

/**
 * Target planner: enter final score wanted, see marks needed in remaining work.
 * requiredAverage = (target - earnedWeighted) / pendingWeightage * 100
 * Returns null when not achievable (pendingWeightage = 0 and earned < target,
 * or requiredAverage > 100).
 */
export interface TargetPlan {
  target: number
  earnedWeighted: number
  pendingWeightage: number
  requiredAverage: number | null // % needed in pending work
  achievable: boolean
  neededPerAssessment: number | null // equivalent marks if spread evenly
  message: string
}

export function planTarget(
  assessments: Array<{ obtained: number; max: number; weightage: number }>,
  target: number
): TargetPlan {
  const tgt = Math.max(0, Math.min(100, target))
  const summary = summarizeMarks(assessments)
  const pending = summary.pendingWeightage
  const earned = summary.earnedWeighted
  let requiredAverage: number | null = null
  let achievable = true
  let message = ''

  if (pending <= 0) {
    achievable = earned >= tgt
    requiredAverage = null
    message = achievable
      ? 'Target pehle se poora ho chuka hai.'
      : 'Koi assessment baaki nahi — target haasil nahi ho sakta.'
  } else {
    requiredAverage = ROUND_2(((tgt - earned) / pending) * 100)
    if (requiredAverage > 100) {
      achievable = false
      requiredAverage = null
      message = 'Target haasil nahi ho sakta — baki assessments se 100% bhi kam padega.'
    } else if (requiredAverage <= 0) {
      requiredAverage = 0
      message = 'Target pehle se haasil ho chuka hai; baki koi bhi marks le lo.'
    } else {
      message = `Baki ${pending}% weightage me ${requiredAverage}% average chahiye.`
    }
  }

  let neededPerAssessment: number | null = null
  if (achievable && pending > 0 && requiredAverage != null) {
    const count = assessments.filter((a) => a.weightage > 0).length || 1
    neededPerAssessment = ROUND_2((requiredAverage / 100) * (pending / count))
  }

  return {
    target: tgt,
    earnedWeighted: earned,
    pendingWeightage: pending,
    requiredAverage,
    achievable,
    neededPerAssessment,
    message
  }
}

export function formatMarks(obtained: number, max: number): string {
  if (max === 0) return '—'
  return `${Math.round(obtained)}/${Math.round(max)}`
}

export function formatWeighted(weighted: number): string {
  return `${weighted} / 100`
}
