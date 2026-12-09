import Dexie, { type Table } from 'dexie'
import type { Account, HabitLog, Item, Meta, NamazLog, Session } from '../types'

class TarteebDB extends Dexie {
  items!: Table<Item, number>
  habitLogs!: Table<HabitLog, number>
  meta!: Table<Meta, string>
  sessions!: Table<Session, number>
  namazLogs!: Table<NamazLog, string>
  accounts!: Table<Account, number>

  constructor() {
    super('tarteeb')
    this.version(1).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key'
    })

    // Phase 2: add the sessions table. Existing items, logs and meta are
    // untouched; the upgrade only fills in the new `paused` flag.
    this.version(2)
      .stores({
        items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt',
        habitLogs: '++id, habitId, date, [habitId+date]',
        meta: 'key',
        sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed'
      })
      .upgrade(async (tx) => {
        await tx
          .table<Item>('items')
          .toCollection()
          .modify((item) => {
            if (typeof item.paused !== 'boolean') item.paused = false
          })
      })

    // Phase 3: namaz marks + AI tool accounts. Existing tables keep their
    // rows; only the new reminder fields are filled in.
    this.version(3)
      .stores({
        items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt',
        habitLogs: '++id, habitId, date, [habitId+date]',
        meta: 'key',
        sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
        namazLogs: 'id, date, prayer, status',
        accounts: '++id, tool, status, resetAt, updatedAt'
      })
      .upgrade(async (tx) => {
        await tx
          .table<Item>('items')
          .toCollection()
          .modify((item) => {
            if (typeof item.reminderAt !== 'string') item.reminderAt = null
            if (typeof item.reminderTime !== 'string') item.reminderTime = null
          })
      })
  }
}

export const db = new TarteebDB()
