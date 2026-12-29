import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from '../db/db'
import { firestore } from './firebase'

export async function syncToCloud(uid: string): Promise<{ ok: boolean; message: string }> {
  if (!firestore) return { ok: false, message: 'Firebase is not configured.' }
  try {
    const [items, habitLogs, sessions] = await Promise.all([
      db.items.toArray(),
      db.habitLogs.toArray(),
      db.sessions.toArray()
    ])
    await setDoc(
      doc(firestore, 'users', uid, 'tarteeb', 'snapshot'),
      {
        updatedAt: new Date().toISOString(),
        items,
        habitLogs,
        sessions
      },
      { merge: true }
    )
    return { ok: true, message: `Synced ${items.length} items to cloud.` }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Cloud sync failed.' }
  }
}

export async function restoreFromCloud(uid: string): Promise<{ ok: boolean; message: string }> {
  if (!firestore) return { ok: false, message: 'Firebase is not configured.' }
  try {
    const snap = await getDoc(doc(firestore, 'users', uid, 'tarteeb', 'snapshot'))
    if (!snap.exists()) return { ok: false, message: 'No cloud backup found yet.' }
    const data = snap.data() as {
      items?: unknown[]
      habitLogs?: unknown[]
      sessions?: unknown[]
    }
    await db.transaction('rw', db.items, db.habitLogs, db.sessions, async () => {
      if (Array.isArray(data.items) && data.items.length > 0) {
        await db.items.bulkPut(data.items as never[])
      }
      if (Array.isArray(data.habitLogs) && data.habitLogs.length > 0) {
        await db.habitLogs.bulkPut(data.habitLogs as never[])
      }
      if (Array.isArray(data.sessions) && data.sessions.length > 0) {
        await db.sessions.bulkPut(data.sessions as never[])
      }
    })
    return { ok: true, message: 'Restored data from cloud.' }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Cloud restore failed.' }
  }
}
