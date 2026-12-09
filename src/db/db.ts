import Dexie, { type Table } from 'dexie'
import type { HabitLog, Item, Meta } from '../types'

class TarteebDB extends Dexie {
  items!: Table<Item, number>
  habitLogs!: Table<HabitLog, number>
  meta!: Table<Meta, string>

  constructor() {
    super('tarteeb')
    this.version(1).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key'
    })
  }
}

export const db = new TarteebDB()
