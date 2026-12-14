import { describe, expect, it } from 'vitest'
import { decryptBackupText, encryptBackupText, isEncryptedBackupText } from './cryptoBackup'

const PLAIN = JSON.stringify({ app: 'tarteeb', data: { items: [{ title: 'secret-task' }] } })

describe('encrypted backup', () => {
  it('round-trips and hides the plaintext', async () => {
    const encrypted = await encryptBackupText(PLAIN, 'correct horse')
    expect(encrypted.app).toBe('tarteeb-encrypted')
    expect(JSON.stringify(encrypted)).not.toContain('secret-task')
    expect(isEncryptedBackupText(JSON.stringify(encrypted))).toBe(true)
    expect(isEncryptedBackupText(PLAIN)).toBe(false)
    await expect(decryptBackupText(encrypted, 'correct horse')).resolves.toBe(PLAIN)
  })

  it('rejects a wrong password', async () => {
    const encrypted = await encryptBackupText(PLAIN, 'right-password')
    await expect(decryptBackupText(encrypted, 'wrong-password')).rejects.toThrow('backup-decrypt-failed')
  })

  it('uses a fresh salt and IV every time', async () => {
    const a = await encryptBackupText(PLAIN, 'pw1234')
    const b = await encryptBackupText(PLAIN, 'pw1234')
    expect(a.salt).not.toBe(b.salt)
    expect(a.data).not.toBe(b.data)
  })
})
