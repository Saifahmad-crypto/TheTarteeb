import { describe, expect, it } from 'vitest'
import { parseTasksCsv } from './csvImport'

describe('parseTasksCsv', () => {
  it('parses a simple header CSV', () => {
    const rows = parseTasksCsv('title,date,project,note\nBuy milk,2026-12-20,Home,\nCall Sam,,,Ask about fees')
    expect(rows).toEqual([
      { title: 'Buy milk', dueDate: '2026-12-20', projectTitle: 'Home', note: '' },
      { title: 'Call Sam', dueDate: null, projectTitle: null, note: 'Ask about fees' }
    ])
  })

  it('parses Todoist-style exports and skips sections', () => {
    const csv = [
      'TYPE,CONTENT,DESCRIPTION,PRIORITY,INDENT,AUTHOR,RESPONSIBLE,DATE,TIME,TIMEZONE,LABELS,PROJECT',
      'section,Work,,,,,,Inbox',
      'task,Revise physics,Ch 4,1,1,me,,2026-12-25,10:00,Asia/Kolkata,,Study'
    ].join('\n')
    expect(parseTasksCsv(csv)).toEqual([
      { title: 'Revise physics', dueDate: '2026-12-25', projectTitle: 'Study', note: 'Ch 4' }
    ])
  })

  it('handles quoted commas and headerless rows', () => {
    const rows = parseTasksCsv('"Fix, the sink",2026-12-21\nPlain task,')
    expect(rows[0].title).toBe('Fix, the sink')
    expect(rows[0].dueDate).toBe('2026-12-21')
    expect(rows[1]).toEqual({ title: 'Plain task', dueDate: null, projectTitle: null, note: '' })
  })

  it('returns nothing for empty input', () => {
    expect(parseTasksCsv('')).toEqual([])
    expect(parseTasksCsv('title,date\n')).toEqual([])
  })
})
