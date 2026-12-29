import { db } from '../db/db'

const STORAGE_KEY = 'tarteeb.taskPhotos'

function readMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

export function getTaskPhoto(taskId?: number): string | null {
  if (taskId == null) return null
  return readMap()[String(taskId)] ?? null
}

export function setTaskPhoto(taskId: number, dataUrl: string): void {
  const map = readMap()
  map[String(taskId)] = dataUrl
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // Ignore quota errors
  }
}

export async function compressImageFile(file: File, maxDim = 1080): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read image'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image'))
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const w = Math.round(img.width * scale)
        const h = Math.round(img.height * scale)
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('Canvas unavailable'))
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', 0.78))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export async function savePhotoToVault(title: string, dataUrl: string): Promise<void> {
  try {
    await db.vaultItems.add({
      kind: 'note',
      title: title || 'Task Photo',
      body: dataUrl,
      createdAt: new Date().toISOString()
    } as never)
  } catch {
    // Ignore if vault table differs
  }
}
