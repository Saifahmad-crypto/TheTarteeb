import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowSquareOut, Camera, Check, DownloadSimple, File, ImageSquare, LinkSimple, List, Microphone, Plus, SquaresFour, Stop, Trash } from '@phosphor-icons/react'
import { db } from '../db/db'
import { formatShort, todayKey } from '../lib/dates'
import { buildZipBlob, type ZipEntry } from '../lib/zip'
import { backfillVaultMetaIfNeeded, syncVaultMeta } from '../lib/vaultMeta'
import { EmptyState } from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { storageKey } from '../lib/demo'
import { createRecognition, type SpeechRecognitionLike } from '../lib/voice'
import { useSettings } from '../hooks/useSettings'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { inputClass } from '../components/ui/Input'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import type { VaultItem } from '../types'

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Downscale photos before storing so the vault stays small. */
async function compressPhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file)
    const maxEdge = 1280
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    if (scale >= 1 && file.size < 300_000) return file
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
    bitmap.close()
    return blob ?? file
  } catch {
    return file
  }
}

function PhotoThumb({ item, fill = false }: { item: VaultItem; fill?: boolean }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (!item.blob) return
    const url = URL.createObjectURL(item.blob)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [item.blob])
  if (!src) return <ImageSquare size={20} className="text-muted" aria-hidden="true" />
  return (
    <img
      src={src}
      alt=""
      className={fill ? 'h-full w-full object-cover' : 'h-12 w-12 shrink-0 rounded-[6px] object-cover'}
    />
  )
}

/**
 * Vault (extras C): photos, PDFs/files and links saved on this device only.
 * Videos are excluded by design. Vault blobs are intentionally NOT part of
 * JSON backups (they would make every backup huge); the UI says so plainly.
 */
export function VaultPage() {
  const { t } = useTranslation()
  const fileRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [recording, setRecording] = useState(false)
  const { settings } = useSettings()
  const voiceRecognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const voiceTranscriptRef = useRef('')
  const [linkUrl, setLinkUrl] = useState('')
  const [linkNote, setLinkNote] = useState('')
  const [selected, setSelected] = useState<VaultItem | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(() => {
    try {
      return localStorage.getItem(storageKey('tarteeb.vaultView')) === 'grid' ? 'grid' : 'list'
    } catch {
      return 'list'
    }
  })

  const [kindFilter, setKindFilter] = useState<'all' | VaultItem['kind']>('all')

  function switchView(mode: 'list' | 'grid') {
    setViewMode(mode)
    try {
      localStorage.setItem(storageKey('tarteeb.vaultView'), mode)
    } catch {
      // storage unavailable; view still switches for this session
    }
  }
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const itemsQuery = useLiveQuery(() => db.vaultItems.orderBy('createdAt').reverse().toArray(), [])
  const items = itemsQuery ?? []
  const filteredItems =
    kindFilter === 'all' ? items : items.filter((item) => item.kind === kindFilter)
  const totalSize = items.reduce((sum, item) => sum + item.size, 0)

  useEffect(() => {
    if (!selected?.blob) {
      setPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(selected.blob)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [selected])

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setBusy(true)
    try {
      for (const file of Array.from(files)) {
        const isPhoto = file.type.startsWith('image/')
        if (file.type.startsWith('video/')) continue
        const blob = isPhoto ? await compressPhoto(file) : file
        const createdAt = new Date().toISOString()
        const id = await db.vaultItems.add({
          kind: isPhoto ? 'photo' : 'file',
          name: file.name,
          blob,
          mimeType: blob.type || file.type,
          size: blob.size,
          note: '',
          createdAt
        })
        await syncVaultMeta({
          id,
          kind: isPhoto ? 'photo' : 'file',
          name: file.name,
          mimeType: blob.type || file.type,
          size: blob.size,
          note: '',
          createdAt
        })
      }
    } finally {
      setBusy(false)
    }
  }

  const [selecting, setSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false)
  const [undoDeleted, setUndoDeleted] = useState<VaultItem[] | null>(null)
  const undoTimer = useRef<number | undefined>(undefined)

  function scheduleUndo(removed: VaultItem[]) {
    window.clearTimeout(undoTimer.current)
    setUndoDeleted(removed)
    undoTimer.current = window.setTimeout(() => setUndoDeleted(null), 8000)
  }

  async function undoDelete() {
    if (!undoDeleted) return
    await db.vaultItems.bulkAdd(undoDeleted)
    for (const item of undoDeleted) await syncVaultMeta(item)
    setUndoDeleted(null)
  }

  function toggleSelected(id: number) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((s) => s !== id) : [...current, id]
    )
  }

  function handleItemClick(item: VaultItem) {
    if (selecting && item.id != null) toggleSelected(item.id)
    else setSelected(item)
  }

  async function deleteSelectedItems() {
    const removed = items.filter((item) => item.id != null && selectedIds.includes(item.id))
    for (const id of selectedIds) {
      await db.vaultItems.delete(id)
      await db.vaultMeta.delete(id)
    }
    setSelectedIds([])
    setSelecting(false)
    setConfirmBulkDelete(false)
    if (removed.length > 0) scheduleUndo(removed)
  }

  async function downloadAll(sourceItems: VaultItem[] = items) {
    const entries: ZipEntry[] = []
    const usedNames = new Set<string>()
    const uniqueName = (name: string) => {
      if (!usedNames.has(name)) {
        usedNames.add(name)
        return name
      }
      const dot = name.lastIndexOf('.')
      const stem = dot > 0 ? name.slice(0, dot) : name
      const ext = dot > 0 ? name.slice(dot) : ''
      let n = 2
      let candidate = `${stem} (${n})${ext}`
      while (usedNames.has(candidate)) {
        n++
        candidate = `${stem} (${n})${ext}`
      }
      usedNames.add(candidate)
      return candidate
    }
    for (const item of sourceItems) {
      if (item.blob) {
        entries.push({
          name: uniqueName(item.name),
          data: new Uint8Array(await item.blob.arrayBuffer())
        })
      }
    }
    const links = sourceItems.filter((item) => item.kind === 'link' && item.url)
    if (links.length > 0) {
      const text = links.map((item) => `${item.note || item.name}\n${item.url}`).join('\n\n')
      entries.push({ name: uniqueName('links.txt'), data: new TextEncoder().encode(text) })
    }
    if (entries.length === 0) return
    const zipBlob = buildZipBlob(entries)
    const url = URL.createObjectURL(zipBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tarteeb-vault-${todayKey()}.zip`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
  }

  async function toggleRecording() {
    if (recording) {
      recorderRef.current?.stop()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const recorder = new MediaRecorder(stream)
      recorderRef.current = recorder
      // Live transcript while recording (saved as the item's note).
      voiceTranscriptRef.current = ''
      try {
        if (settings.voice.enabled) {
          const recognition = createRecognition()
          if (recognition) {
            recognition.lang = settings.voice.lang
            recognition.continuous = true
            recognition.interimResults = false
            recognition.onresult = (event) => {
              for (let i = event.resultIndex; i < event.results.length; i += 1) {
                if (event.results[i].isFinal) {
                  voiceTranscriptRef.current += `${event.results[i][0].transcript} `
                }
              }
            }
            recognition.start()
            voiceRecognitionRef.current = recognition
          }
        }
      } catch {
        // Transcription is best-effort; the audio still saves.
      }
      const chunks: Blob[] = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null
        recorderRef.current = null
        voiceRecognitionRef.current?.stop()
        voiceRecognitionRef.current = null
        const transcript = voiceTranscriptRef.current.trim()
        setRecording(false)
        const mimeType = recorder.mimeType || 'audio/webm'
        const blob = new Blob(chunks, { type: mimeType })
        const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm'
        const createdAt = new Date().toISOString()
        const name = `voice-${createdAt.slice(0, 19).replace(/[:T]/g, '-')}.${ext}`
        const id = await db.vaultItems.add({
          kind: 'file',
          name,
          blob,
          mimeType,
          size: blob.size,
          note: transcript,
          createdAt
        })
        await syncVaultMeta({ id, kind: 'file', name, mimeType, size: blob.size, note: transcript, createdAt })
      }
      recorder.start()
      setRecording(true)
    } catch {
      setRecording(false)
    }
  }

  async function saveLink() {
    const url = linkUrl.trim()
    if (!/^https?:\/\//i.test(url)) return
    let name: string
    try {
      name = new URL(url).hostname
    } catch {
      return
    }
    const createdAt = new Date().toISOString()
    const id = await db.vaultItems.add({
      kind: 'link',
      name,
      mimeType: '',
      size: 0,
      url,
      note: linkNote.trim(),
      createdAt
    })
    await syncVaultMeta({
      id,
      kind: 'link',
      name,
      mimeType: '',
      size: 0,
      url,
      note: linkNote.trim(),
      createdAt
    })
    setLinkUrl('')
    setLinkNote('')
  }

  useEffect(() => {
    void backfillVaultMetaIfNeeded()
  }, [])

  async function deleteSelected() {
    if (!selected?.id) return
    const removed = selected
    await db.vaultItems.delete(selected.id)
    await db.vaultMeta.delete(selected.id)
    setConfirmDelete(false)
    setSelected(null)
    scheduleUndo([removed])
  }

  /** Rotate 90° or center-crop to a square, then store the new photo. */
  async function adjustPhoto(mode: 'rotate' | 'square') {
    if (!selected?.blob || selected.kind !== 'photo' || selected.id == null) return
    const bitmap = await createImageBitmap(selected.blob)
    const canvas = document.createElement('canvas')
    let sx = 0
    let sy = 0
    let sw = bitmap.width
    let sh = bitmap.height
    if (mode === 'square') {
      const side = Math.min(sw, sh)
      sx = (sw - side) / 2
      sy = (sh - side) / 2
      sw = side
      sh = side
    }
    canvas.width = mode === 'rotate' ? bitmap.height : sw
    canvas.height = mode === 'rotate' ? bitmap.width : sh
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    if (mode === 'rotate') {
      ctx.translate(canvas.width / 2, canvas.height / 2)
      ctx.rotate(Math.PI / 2)
      ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2)
    } else {
      ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh)
    }
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.8))
    if (!blob) return
    await db.vaultItems.update(selected.id, { blob, size: blob.size, mimeType: blob.type })
    const next = { ...selected, blob, size: blob.size, mimeType: blob.type }
    await syncVaultMeta(next)
    setSelected(next)
  }

  async function saveName(value: string) {
    if (!selected?.id) return
    const clean = value.trim()
    if (!clean || clean === selected.name) return
    await db.vaultItems.update(selected.id, { name: clean })
    await syncVaultMeta({ ...selected, name: clean })
  }

  async function saveNote(value: string) {
    if (!selected?.id) return
    await db.vaultItems.update(selected.id, { note: value })
    await syncVaultMeta({ ...selected, note: value })
  }

  return (
    <div className="space-y-5">
      <div className="px-1">
        <SectionLabel>{t('vault.title')}</SectionLabel>
        <h1 className="mt-2 font-display text-[1.625rem] leading-tight">{t('vault.title')}</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted">{t('vault.intro')}</p>
        <p className="mt-1 label-text text-muted">{t('vault.used', { size: formatSize(totalSize) })}</p>
      </div>

      <Card>
        <div className="space-y-3 px-4 py-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" onClick={() => fileRef.current?.click()} disabled={busy}>
              <Plus size={16} /> {t('vault.addPhotoFile')}
            </Button>
            <Button type="button" variant="ghost" onClick={() => cameraRef.current?.click()} disabled={busy}>
              <Camera size={16} /> {t('vault.takePhoto')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => void toggleRecording()}
              aria-pressed={recording}
            >
              {recording ? <Stop size={16} /> : <Microphone size={16} />}
              {recording ? t('vault.recordStop') : t('vault.recordStart')}
            </Button>
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(event) => {
                void handleFiles(event.target.files)
                event.target.value = ''
              }}
            />
            {items.length > 0 && (
              <Button type="button" variant="ghost" onClick={() => void downloadAll()} disabled={busy}>
                <DownloadSimple size={16} /> {t('vault.downloadAll')}
              </Button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/*,.pdf,.txt,.doc,.docx,.xls,.xlsx,.zip"
            className="hidden"
            onChange={(event) => {
              void handleFiles(event.target.files)
              event.target.value = ''
            }}
          />
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void saveLink()
            }}
            className="space-y-2 border-t border-line pt-3"
          >
            <label className="block">
              <span className="label-text text-ink">{t('vault.addLink')}</span>
              <input
                value={linkUrl}
                onChange={(event) => setLinkUrl(event.target.value)}
                placeholder={t('vault.linkUrl')}
                inputMode="url"
                className={inputClass('mt-1.5 h-12')}
                aria-label={t('vault.addLink')}
              />
            </label>
            <label className="block">
              <span className="label-text text-ink">{t('vault.noteLabel')}</span>
              <input
                value={linkNote}
                onChange={(event) => setLinkNote(event.target.value)}
                className={inputClass('mt-1.5 h-12')}
                aria-label={t('vault.noteLabel')}
              />
            </label>
            <Button type="submit" disabled={!linkUrl.trim()} size="sm">
              <Plus size={14} /> {t('vault.save')}
            </Button>
          </form>
          <p className="label-text leading-relaxed text-muted">{t('vault.backupNote')}</p>
        </div>
      </Card>

      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('vault.title')}>
          {(
            [
              ['all', t('vault.filterAll')],
              ['photo', t('vault.kinds.photo')],
              ['file', t('vault.kinds.file')],
              ['link', t('vault.kinds.link')]
            ] as const
          ).map(([value, label]) => {
            const count =
              value === 'all' ? items.length : items.filter((item) => item.kind === value).length
            const active = kindFilter === value
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setKindFilter(value)}
                className={`focus-ring inline-flex min-h-[44px] items-center rounded-full border px-3 label-text font-medium transition-colors ${active ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:text-ink'}`}
              >
                {label} · {count}
              </button>
            )
          })}
        </div>
      )}

      {items.length > 0 && (
        <div className="flex items-center gap-1.5" role="group" aria-label={t('vault.title')}>
          <button
            type="button"
            aria-pressed={viewMode === 'list'}
            aria-label={t('vault.listView')}
            onClick={() => switchView('list')}
            className={`focus-ring grid h-11 w-11 place-items-center rounded-full border transition-colors ${viewMode === 'list' ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:text-ink'}`}
          >
            <List size={17} />
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'grid'}
            aria-label={t('vault.gridView')}
            onClick={() => switchView('grid')}
            className={`focus-ring grid h-11 w-11 place-items-center rounded-full border transition-colors ${viewMode === 'grid' ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:text-ink'}`}
          >
            <SquaresFour size={17} />
          </button>
          <button
            type="button"
            aria-pressed={selecting}
            onClick={() => {
              setSelecting((value) => !value)
              setSelectedIds([])
            }}
            className={`focus-ring inline-flex min-h-[44px] items-center rounded-full border px-3 label-text font-medium transition-colors ${selecting ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:text-ink'}`}
          >
            {selecting ? t('common.cancel') : t('vault.selectBtn')}
          </button>
        </div>
      )}

      {selecting && (
        <div className="flex flex-wrap items-center gap-2" role="status">
          <span className="label-text text-muted">{t('vault.selectedCount', { count: selectedIds.length })}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setSelectedIds(
                selectedIds.length === items.length
                  ? []
                  : items.filter((item) => item.id != null).map((item) => item.id as number)
              )
            }
          >
            {selectedIds.length === items.length ? t('common.clear') : t('vault.selectAll')}
          </Button>
          {selectedIds.length > 0 && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  void downloadAll(items.filter((item) => item.id != null && selectedIds.includes(item.id)))
                }
              >
                <DownloadSimple size={14} /> {t('vault.downloadAll')}
              </Button>
              <Button variant="ghost" size="sm" className="text-danger" onClick={() => setConfirmBulkDelete(true)}>
                <Trash size={14} /> {t('vault.delete')}
              </Button>
            </>
          )}
        </div>
      )}

      {itemsQuery === undefined ? (
        <Card>
          <ListSkeleton rows={4} />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState kind="vault" />
        </Card>
      ) : viewMode === 'grid' ? (
        <ul className="grid grid-cols-3 gap-2">
          {filteredItems.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleItemClick(item)}
                aria-pressed={selecting ? selectedIds.includes(item.id ?? -1) : undefined}
                aria-label={item.note || item.name}
                className={`focus-ring relative block w-full overflow-hidden rounded-[6px] border bg-surface text-left transition-colors hover:border-accent/40 ${selecting && selectedIds.includes(item.id ?? -1) ? 'border-accent ring-2 ring-accent' : 'border-line'}`}
              >
                {selecting && selectedIds.includes(item.id ?? -1) && (
                  <span className="absolute right-1.5 top-1.5 z-10 grid h-6 w-6 place-items-center rounded-full bg-accent text-on-accent">
                    <Check size={13} weight="bold" />
                  </span>
                )}
                <span className="block aspect-square w-full">
                  {item.kind === 'photo' ? (
                    <PhotoThumb item={item} fill />
                  ) : (
                    <span className="grid h-full w-full place-items-center bg-surface-2 text-muted">
                      {item.kind === 'link' ? <LinkSimple size={22} /> : <File size={22} />}
                    </span>
                  )}
                </span>
                <span className="block truncate px-2 py-1.5 label-text text-ink">
                  {item.note || item.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-2">
          {filteredItems.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleItemClick(item)}
                aria-pressed={selecting ? selectedIds.includes(item.id ?? -1) : undefined}
                className="focus-ring flex min-h-[44px] w-full items-center gap-3 rounded-[6px] border border-line bg-surface px-3 py-2.5 text-left transition-colors hover:border-accent/40"
              >
                {item.kind === 'photo' ? (
                  <PhotoThumb item={item} />
                ) : item.kind === 'link' ? (
                  <LinkSimple size={20} className="shrink-0 text-muted" aria-hidden="true" />
                ) : (
                  <File size={20} className="shrink-0 text-muted" aria-hidden="true" />
                )}
                {selecting && (
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border ${selectedIds.includes(item.id ?? -1) ? 'border-accent bg-accent text-on-accent' : 'border-line text-transparent'}`}
                    aria-hidden="true"
                  >
                    <Check size={14} weight="bold" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-ink">{item.note || item.name}</span>
                  <span className="mt-0.5 block label-text text-muted">
                    {t(`vault.kinds.${item.kind}`)} · {formatShort(item.createdAt.slice(0, 10))}
                    {item.size > 0 ? ` · ${formatSize(item.size)}` : ''}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal open={selected != null} onClose={() => setSelected(null)} title={selected?.name ?? ''}>
        {selected && (
          <div className="space-y-3">
            {selected.kind === 'photo' && previewUrl && (
              <>
                <img src={previewUrl} alt={selected.name} className="max-h-[50vh] w-full rounded-[6px] object-contain" />
                <div className="flex flex-wrap gap-2">
                  <Button variant="ghost" size="sm" onClick={() => void adjustPhoto('rotate')}>
                    {t('vault.rotate')}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void adjustPhoto('square')}>
                    {t('vault.cropSquare')}
                  </Button>
                </div>
              </>
            )}
            {selected.mimeType.startsWith('audio/') && previewUrl && (
              <audio controls src={previewUrl} className="w-full" aria-label={selected.name} />
            )}
            <p className="label-text text-muted">
              {t(`vault.kinds.${selected.kind}`)} · {formatShort(selected.createdAt.slice(0, 10))}
              {selected.size > 0 ? ` · ${formatSize(selected.size)}` : ''}
            </p>
            {selected.kind === 'link' && selected.url && (
              <p className="truncate text-sm text-accent-text">{selected.url}</p>
            )}
            <label className="block">
              <span className="label-text text-ink">{t('vault.name')}</span>
              <input
                defaultValue={selected.name}
                onBlur={(event) => void saveName(event.target.value)}
                className={inputClass('mt-1.5 h-12')}
                aria-label={t('vault.name')}
              />
            </label>
            <label className="block">
              <span className="label-text text-ink">{t('vault.note')}</span>
              <input
                defaultValue={selected.note}
                onBlur={(event) => void saveNote(event.target.value)}
                className={inputClass('mt-1.5 h-12')}
                aria-label={t('vault.note')}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              {selected.kind === 'link' && selected.url ? (
                <Button
                  type="button"
                  onClick={() => window.open(selected.url, '_blank', 'noopener')}
                >
                  <ArrowSquareOut size={15} /> {t('vault.open')}
                </Button>
              ) : previewUrl ? (
                <Button type="button" onClick={() => window.open(previewUrl, '_blank', 'noopener')}>
                  <ArrowSquareOut size={15} /> {t('vault.open')}
                </Button>
              ) : null}
              {selected.blob && (
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => {
                    if (!previewUrl) return
                    const a = document.createElement('a')
                    a.href = previewUrl
                    a.download = selected.name
                    a.click()
                  }}
                >
                  <DownloadSimple size={15} /> {t('vault.download')}
                </Button>
              )}
              <Button variant="ghost" type="button" onClick={() => setConfirmDelete(true)} className="text-danger">
                <Trash size={15} /> {t('vault.delete')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void deleteSelected()}
        title={t('vault.delete')}
        body={t('vault.deleteConfirm')}
        confirmLabel={t('vault.delete')}
        tone="danger"
      />

      {undoDeleted && (
        <div
          role="status"
          className="ui-chrome fixed bottom-[calc(env(safe-area-inset-bottom)+84px)] left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-line bg-surface px-4 py-1.5 shadow-paper"
        >
          <span className="label-text text-ink">
            {t('vault.deletedCount', { count: undoDeleted.length })}
          </span>
          <button
            type="button"
            onClick={() => void undoDelete()}
            className="focus-ring min-h-[44px] label-text font-semibold text-accent-text"
          >
            {t('common.undo')}
          </button>
        </div>
      )}

      <ConfirmDialog
        open={confirmBulkDelete}
        onClose={() => setConfirmBulkDelete(false)}
        onConfirm={() => void deleteSelectedItems()}
        title={t('vault.delete')}
        body={t('vault.deleteSelectedConfirm', { count: selectedIds.length })}
        confirmLabel={t('vault.delete')}
        tone="danger"
      />
    </div>
  )
}
