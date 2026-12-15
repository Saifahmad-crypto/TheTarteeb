/// <reference lib="webworker" />

/**
 * Custom service worker (injectManifest). Precache stays identical to the
 * old generateSW setup; the addition is the POST /share handler that stores
 * shared files straight into the Vault (IndexedDB) on this device.
 */
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision?: string | null }>
}

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html')))

// The in-app update prompt sends SKIP_WAITING when the user accepts.
self.addEventListener('message', (event) => {
  if ((event.data as { type?: string })?.type === 'SKIP_WAITING') {
    void self.skipWaiting()
  }
})

function openAppDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('tarteeb')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function idbAdd(db: IDBDatabase, store: string, value: unknown): Promise<number> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    const req = tx.objectStore(store).add(value)
    req.onsuccess = () => resolve(Number(req.result))
    req.onerror = () => reject(req.error)
    tx.oncomplete = () => db.close()
  })
}

function idbPut(db: IDBDatabase, store: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    const req = tx.objectStore(store).put(value)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    tx.oncomplete = () => db.close()
  })
}

async function compressImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file)
    const maxEdge = 1280
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    if (scale >= 1 && file.size < 300_000) {
      bitmap.close()
      return file
    }
    const canvas = new OffscreenCanvas(
      Math.round(bitmap.width * scale),
      Math.round(bitmap.height * scale)
    )
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    return await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 })
  } catch {
    return file
  }
}

async function handleShare(request: Request): Promise<Response> {
  const origin = new URL(request.url).origin
  let form: FormData | null = null
  try {
    form = await request.formData()
  } catch {
    form = null
  }
  const files = form
    ? form
        .getAll('files')
        .filter((entry): entry is File => entry instanceof File && entry.size > 0)
    : []

  if (files.length > 0) {
    try {
      const db = await openAppDb()
      const createdAt = new Date().toISOString()
      for (const file of files) {
        if (file.type.startsWith('video/')) continue
        const isPhoto = file.type.startsWith('image/')
        const blob = isPhoto ? await compressImage(file) : file
        const item = {
          kind: isPhoto ? 'photo' : 'file',
          name: file.name || 'shared-file',
          blob,
          mimeType: blob.type || file.type,
          size: blob.size,
          note: '',
          createdAt
        }
        const id = await idbAdd(db, 'vaultItems', item)
        await idbPut(db, 'vaultMeta', { ...item, id, blob: undefined })
      }
      db.close()
    } catch {
      // Storage failed; still land in the Vault so the user sees the app.
    }
    return Response.redirect(`${origin}/#/vault`, 303)
  }

  // Text/link share: hand off to the existing in-page capture flow.
  const params = new URLSearchParams()
  for (const key of ['title', 'text', 'url']) {
    const value = form?.get(key)
    if (typeof value === 'string' && value) params.set(key, value)
  }
  const query = params.toString()
  return Response.redirect(`${origin}/share${query ? `?${query}` : ''}`, 303)
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method === 'POST' && url.pathname === '/share') {
    event.respondWith(handleShare(event.request))
  }
})
