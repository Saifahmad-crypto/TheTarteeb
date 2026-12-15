import { db } from '../db/db'
import type { VaultItem } from '../types'

/** Keep the blob-free search mirror in step with vault items. */
export async function syncVaultMeta(item: VaultItem): Promise<void> {
  if (item.id == null) return
  await db.vaultMeta.put({
    id: item.id,
    kind: item.kind,
    name: item.name,
    note: item.note,
    url: item.url,
    size: item.size,
    mimeType: item.mimeType,
    createdAt: item.createdAt
  })
}

/**
 * One-time backfill for items saved before the metadata mirror existed.
 * Runs at app boot so search finds old items without visiting Vault first.
 */
export async function backfillVaultMetaIfNeeded(): Promise<void> {
  try {
    const metaCount = await db.vaultMeta.count()
    if (metaCount > 0) return
    const items = await db.vaultItems.toArray()
    if (items.length === 0) return
    await db.vaultMeta.bulkPut(
      items
        .filter((item) => item.id != null)
        .map((item) => ({
          id: item.id as number,
          kind: item.kind,
          name: item.name,
          note: item.note,
          url: item.url,
          size: item.size,
          mimeType: item.mimeType,
          createdAt: item.createdAt
        }))
    )
  } catch {
    // Search falls back to whatever metadata exists; never block startup.
  }
}
