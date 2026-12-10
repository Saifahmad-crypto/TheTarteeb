/** Pure SGPA / CGPA / percentage-conversion functions. Never NaN. */

const ROUND_2 = (n: number) => Math.round(n * 100) / 100

export interface GradeScaleEntry {
  grade: string
  point: number
}

export interface SubjectResult {
  subjectId: number
  subjectName: string
  credits: number
  grade: string | null
  gradePoint: number | null
  qualityPoints: number // credits * gradePoint
}

export interface SgpaResult {
  subjects: SubjectResult[]
  totalCredits: number
  totalQualityPoints: number
  sgpa: number | null
}

export interface CgpaResult {
  semesters: Array<{ label: string; credits: number; sgpa: number; isManual: boolean }>
  totalCredits: number
  totalQualityPoints: number
  cgpa: number | null
  percentage: number | null
}

/** Look up grade point from scale; null if grade not found. */
export function gradePointFor(grade: string | null, scale: GradeScaleEntry[]): number | null {
  if (!grade) return null
  const entry = scale.find((e) => e.grade.toLowerCase() === grade.toLowerCase())
  return entry?.point ?? null
}

export function calculateSgpa(
  subjects: Array<{ subjectId: number; subjectName: string; credits: number; grade: string | null }>,
  scale: GradeScaleEntry[]
): SgpaResult {
  const results: SubjectResult[] = []
  let totalCredits = 0
  let totalQualityPoints = 0

  for (const sub of subjects) {
    const credits = Math.max(0, Math.floor(sub.credits))
    const gp = gradePointFor(sub.grade, scale)
    const qualityPoints = gp != null ? ROUND_2(credits * gp) : 0
    results.push({
      subjectId: sub.subjectId,
      subjectName: sub.subjectName,
      credits,
      grade: sub.grade,
      gradePoint: gp,
      qualityPoints
    })
    if (gp != null && credits > 0) {
      totalCredits += credits
      totalQualityPoints += qualityPoints
    }
  }

  const sgpa = totalCredits === 0 ? null : ROUND_2(totalQualityPoints / totalCredits)
  return { subjects: results, totalCredits, totalQualityPoints: ROUND_2(totalQualityPoints), sgpa }
}

export function calculateCgpa(
  semesters: Array<{ label: string; credits: number; sgpa: number; isManual: boolean }>,
  percentageMultiplier: number
): CgpaResult {
  const list = semesters.filter((s) => s.sgpa != null && s.credits > 0)
  const totalCredits = list.reduce((s, sem) => s + sem.credits, 0)
  const totalQualityPoints = ROUND_2(list.reduce((s, sem) => s + sem.sgpa * sem.credits, 0))
  const cgpa = totalCredits === 0 ? null : ROUND_2(totalQualityPoints / totalCredits)
  const multiplier = Math.max(0, percentageMultiplier)
  const percentage = cgpa == null ? null : ROUND_2(cgpa * multiplier)
  return {
    semesters: list,
    totalCredits,
    totalQualityPoints,
    cgpa,
    percentage
  }
}

export function formatSgpa(sgpa: number | null): string {
  if (sgpa == null) return '—'
  return sgpa.toFixed(2)
}

export function formatCgpa(cgpa: number | null): string {
  if (cgpa == null) return '—'
  return cgpa.toFixed(2)
}

export function formatPercentage(pct: number | null): string {
  if (pct == null) return '—'
  return `${pct.toFixed(2)}%`
}
