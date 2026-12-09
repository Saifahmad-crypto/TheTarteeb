import { db } from './db'
import type { Session } from '../types'

export async function addSession(session: Session): Promise<number> {
  return db.sessions.add(session)
}

export async function deleteSession(id: number): Promise<void> {
  await db.sessions.delete(id)
}

export async function allSessions(): Promise<Session[]> {
  return db.sessions.toArray()
}

export async function recentSessions(limit = 30): Promise<Session[]> {
  const rows = await db.sessions.orderBy('startedAt').reverse().limit(limit).toArray()
  return rows
}
