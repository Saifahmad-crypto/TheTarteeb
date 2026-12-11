/** Pure attendance / bunk calculator. Never throws, never NaN. */
import i18n from '../../i18n'

export interface BunkInfo {
  attended: number
  total: number
  percentage: number | null // one decimal
  target: number
  canMiss: number // floor(attended*100/target - total), >= 0
  mustAttend: number // ceil((target*total - 100*attended) / (100 - target)), >= 0
  aboveTarget: boolean
  atTarget: boolean
  target100: boolean
}

const ROUND_1 = (n: number) => Math.round(n * 10) / 10

/**
 * Bunk calculator for one subject.
 * Formulas (exact):
 *   canMiss   = max(0, floor(attended * 100 / target - total))
 *   mustAttend = max(0, ceil((target * total - 100 * attended) / (100 - target)))
 * Edge cases: target = 100 -> canMiss = 0, mustAttend = max(0, total - attended).
 * total = 0 -> both 0, percentage null.
 */
export function bunkInfo(attended: number, total: number, target: number): BunkInfo {
  const att = Math.max(0, Math.floor(attended))
  const tot = Math.max(0, Math.floor(total))
  const tgt = Math.min(100, Math.max(0, Math.floor(target)))
  const percentage = tot === 0 ? null : ROUND_1((att / tot) * 100)
  const target100 = tgt === 100
  const canMiss =
    tot === 0 || target100
      ? 0
      : Math.max(0, Math.floor((att * 100) / tgt - tot))
  const mustAttend =
    tot === 0
      ? 0
      : target100
        ? Math.max(0, tot - att)
        : Math.max(0, Math.ceil((tgt * tot - 100 * att) / (100 - tgt)))
  const pct = percentage ?? 0
  const aboveTarget = pct > tgt
  const atTarget = pct === tgt
  return {
    attended: att,
    total: tot,
    percentage,
    target: tgt,
    canMiss,
    mustAttend,
    aboveTarget,
    atTarget,
    target100
  }
}

/** What-if: skip or attend `upcoming` classes, show resulting percentage. */
export function whatIf(
  attended: number,
  total: number,
  upcomingAttend: number,
  upcomingSkip: number
): { percentage: number | null; canMiss: number; mustAttend: number } {
  const att = Math.max(0, Math.floor(attended)) + Math.max(0, Math.floor(upcomingAttend))
  const tot = Math.max(0, Math.floor(total)) + Math.max(0, Math.floor(upcomingAttend)) + Math.max(0, Math.floor(upcomingSkip))
  const percentage = tot === 0 ? null : Math.round(((att / tot) * 100) * 10) / 10
  return { percentage, canMiss: 0, mustAttend: 0 }
}

export function formatPct(pct: number | null): string {
  if (pct == null) return '—'
  return `${pct}%`
}

export function attendanceLabel(info: BunkInfo): string {
  if (info.total === 0) return i18n.t('academics.attendanceLabel.noClasses')
  if (info.target100) return i18n.t('academics.attendanceLabel.target100')
  if (info.atTarget) return i18n.t('academics.attendanceLabel.atTarget')
  if (info.aboveTarget) return i18n.t('academics.attendanceLabel.above')
  return i18n.t('academics.attendanceLabel.below')
}
