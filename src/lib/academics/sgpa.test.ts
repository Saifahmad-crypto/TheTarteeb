import { describe, expect, it } from 'vitest'
import { calculateCgpa, calculateSgpa, formatCgpa, formatPercentage, formatSgpa, gradePointFor } from './sgpa'

const SCALE = [
  { grade: 'O', point: 10 },
  { grade: 'A+', point: 9 },
  { grade: 'A', point: 8 },
  { grade: 'B+', point: 7 },
  { grade: 'B', point: 6 },
  { grade: 'C', point: 5 },
  { grade: 'P', point: 4 },
  { grade: 'F', point: 0 }
]

describe('gradePointFor', () => {
  it('is case-insensitive and returns null for unknown grades', () => {
    expect(gradePointFor('a+', SCALE)).toBe(9)
    expect(gradePointFor('A', SCALE)).toBe(8)
    expect(gradePointFor('Z', SCALE)).toBeNull()
    expect(gradePointFor(null, SCALE)).toBeNull()
  })
})

describe('calculateSgpa', () => {
  it('computes credits * gradePoint over credits', () => {
    const result = calculateSgpa(
      [
        { subjectId: 1, subjectName: 'Maths', credits: 4, grade: 'A' },
        { subjectId: 2, subjectName: 'Physics', credits: 3, grade: 'B+' }
      ],
      SCALE
    )
    expect(result.totalCredits).toBe(7)
    expect(result.totalQualityPoints).toBe(53) // 32 + 21
    expect(result.sgpa).toBe(7.57) // 53 / 7
    expect(formatSgpa(result.sgpa)).toBe('7.57')
  })

  it('ignores subjects without a grade or without credits', () => {
    const result = calculateSgpa(
      [
        { subjectId: 1, subjectName: 'Maths', credits: 4, grade: 'A' },
        { subjectId: 2, subjectName: 'Elective', credits: 3, grade: null },
        { subjectId: 3, subjectName: 'Lab', credits: 0, grade: 'O' }
      ],
      SCALE
    )
    expect(result.totalCredits).toBe(4)
    expect(result.sgpa).toBe(8)
    expect(result.subjects.find((s) => s.subjectId === 2)?.qualityPoints).toBe(0)
  })

  it('returns null instead of NaN when nothing counts', () => {
    const result = calculateSgpa([{ subjectId: 1, subjectName: 'X', credits: 0, grade: null }], SCALE)
    expect(result.sgpa).toBeNull()
    expect(formatSgpa(result.sgpa)).toBe('—')
    expect(Number.isNaN(result.totalQualityPoints)).toBe(false)
  })
})

describe('calculateCgpa', () => {
  it('weights each semester by its credits', () => {
    const result = calculateCgpa(
      [
        { label: 'Sem 1', credits: 20, sgpa: 8, isManual: false },
        { label: 'Sem 2', credits: 20, sgpa: 9, isManual: true }
      ],
      9.5
    )
    expect(result.cgpa).toBe(8.5) // (160 + 180) / 40
    expect(result.percentage).toBe(80.75) // 8.5 * 9.5
    expect(formatCgpa(result.cgpa)).toBe('8.50')
    expect(formatPercentage(result.percentage)).toBe('80.75%')
    expect(result.semesters).toHaveLength(2)
  })

  it('skips semesters with zero credits or no sgpa', () => {
    const result = calculateCgpa(
      [
        { label: 'Sem 1', credits: 20, sgpa: 8, isManual: false },
        { label: 'Empty', credits: 0, sgpa: 9, isManual: true },
        { label: 'No data', credits: 10, sgpa: 0, isManual: false }
      ],
      9.5
    )
    expect(result.semesters.map((s) => s.label)).toEqual(['Sem 1', 'No data'])
    expect(result.cgpa).toBe(5.33) // (160 + 0) / 30
  })

  it('returns null when there is no credit history', () => {
    const result = calculateCgpa([], 9.5)
    expect(result.cgpa).toBeNull()
    expect(result.percentage).toBeNull()
    expect(formatCgpa(result.cgpa)).toBe('—')
    expect(formatPercentage(result.percentage)).toBe('—')
  })
})
