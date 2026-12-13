import { describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { previewBackup, SCHEMA_VERSION } from './backup'

function backupFile(payload: unknown, name = 'backup.json'): File {
  return new File([JSON.stringify(payload)], name, { type: 'application/json' })
}

function minimalItem(id = 1) {
  return {
    id,
    kind: 'task',
    title: `Task ${id}`,
    note: '',
    projectId: null,
    dueDate: null,
    scheduledFor: null,
    done: false,
    completedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
}

function nestedBackup(version: number) {
  return {
    app: 'tarteeb',
    schemaVersion: version,
    exportedAt: '2026-01-02T00:00:00.000Z',
    data: {
      items: [minimalItem()],
      habitLogs: [],
      sessions: [],
      namazLogs: [],
      accounts: []
    }
  }
}

function legacyBackup(version: number) {
  return {
    app: 'tarteeb',
    version,
    exportedAt: '2026-01-02T00:00:00.000Z',
    items: [minimalItem()],
    habitLogs: []
  }
}

describe('backup schema versions', () => {
  it('accepts every nested version from 1 to the current schema', async () => {
    for (let version = 1; version <= SCHEMA_VERSION; version += 1) {
      const preview = await previewBackup(backupFile(nestedBackup(version)))
      expect(preview.schemaVersion).toBe(version)
      expect(preview.items).toBe(1)
      expect(preview.legacy).toBe(false)
    }
  })

  it('accepts every legacy (top-level tables, version field) backup', async () => {
    for (let version = 1; version <= SCHEMA_VERSION; version += 1) {
      const preview = await previewBackup(backupFile(legacyBackup(version)))
      expect(preview.schemaVersion).toBe(version)
      expect(preview.legacy).toBe(true)
    }
  })

  it('rejects a future schema version with the calm version message', async () => {
    await expect(previewBackup(backupFile(nestedBackup(SCHEMA_VERSION + 1)))).rejects.toThrow(
      i18n.t('errors.backupVersion')
    )
  })

  it('rejects non-integer or zero versions', async () => {
    for (const version of [0, -1, 1.5, 'two']) {
      await expect(previewBackup(backupFile(nestedBackup(version as number)))).rejects.toThrow(
        i18n.t('errors.backupVersion')
      )
    }
  })

  it('rejects foreign and incomplete files', async () => {
    await expect(previewBackup(backupFile({ app: 'other', data: {} }))).rejects.toThrow(
      i18n.t('errors.backupForeign')
    )
    await expect(
      previewBackup(backupFile({ app: 'tarteeb', schemaVersion: 1, data: { items: [] } }))
    ).rejects.toThrow(i18n.t('errors.backupIncomplete'))
    await expect(previewBackup(backupFile({ app: 'tarteeb', schemaVersion: 1, data: {} }))).rejects.toThrow(
      i18n.t('errors.backupIncomplete')
    )
  })
})
