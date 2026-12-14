/**
 * Password-encrypted backup files (extras 8).
 *
 * Format: PBKDF2-SHA256 (150k iterations) derives an AES-GCM-256 key from
 * the password and a random salt; the plain backup JSON is encrypted with
 * a random IV. The file itself is plain JSON with base64 fields, so it can
 * be recognised (and the password asked for) before any decryption.
 */

export interface EncryptedBackupFile {
  app: 'tarteeb-encrypted'
  version: 1
  kdf: 'PBKDF2-SHA256'
  iterations: number
  salt: string
  iv: string
  data: string
}

const ITERATIONS = 150_000

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export async function encryptBackupText(plain: string, password: string): Promise<EncryptedBackupFile> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(password, salt, ITERATIONS)
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    new TextEncoder().encode(plain)
  )
  return {
    app: 'tarteeb-encrypted',
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: ITERATIONS,
    salt: toBase64(salt),
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(cipher))
  }
}

export function isEncryptedBackup(value: unknown): value is EncryptedBackupFile {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as EncryptedBackupFile).app === 'tarteeb-encrypted' &&
    typeof (value as EncryptedBackupFile).data === 'string'
  )
}

/** Cheap peek used before asking for a password. */
export function isEncryptedBackupText(text: string): boolean {
  try {
    return isEncryptedBackup(JSON.parse(text))
  } catch {
    return false
  }
}

export async function decryptBackupText(file: EncryptedBackupFile, password: string): Promise<string> {
  const key = await deriveKey(password, fromBase64(file.salt), file.iterations || ITERATIONS)
  let plain: ArrayBuffer
  try {
    plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(file.iv) as BufferSource },
      key,
      fromBase64(file.data) as BufferSource
    )
  } catch {
    throw new Error('backup-decrypt-failed')
  }
  return new TextDecoder().decode(plain)
}
