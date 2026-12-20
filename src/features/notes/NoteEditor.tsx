import { useCallback, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, PushPin, Trash } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { storageKey } from '../../lib/demo'
import {
  createNote,
  deleteNoteWithUndo,
  updateNote
} from '../../db/notes'
import {
  createDebouncedSaver,
  NOTE_BODY_MAX,
  hasExternalConflict
} from '../../lib/notes'
import type { NoteParentType } from '../../types'
import { Button } from '../../components/ui/Button'
import { Card, SectionLabel } from '../../components/ui/Card'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Input } from '../../components/ui/Input'

interface Draft {
  title: string
  body: string
  pinned: boolean
  parentType: NoteParentType | null
  parentId: number | null
}

function draftKey(noteId: number | null): string {
  return storageKey(`tarteeb.noteDraft.${noteId ?? 'new'}`)
}

function readDraftBackup(noteId: number | null): (Draft & { at: number }) | null {
  try {
    const raw = window.localStorage.getItem(draftKey(noteId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Draft & { at: number }
    if (typeof parsed?.body !== 'string') return null
    return parsed
  } catch {
    return null
  }
}

function writeDraftBackup(noteId: number | null, draft: Draft) {
  try {
    window.localStorage.setItem(draftKey(noteId), JSON.stringify({ ...draft, at: Date.now() }))
  } catch {
    // Draft backup is a safety net, never an error surface.
  }
}

function clearDraftBackup(noteId: number | null) {
  try {
    window.localStorage.removeItem(draftKey(noteId))
  } catch {
    // already gone
  }
}

/**
 * Full-screen note editor with autosave. Drafts survive crashes via a
 * localStorage backup written on every change; a changed-elsewhere banner
 * appears instead of ever silently overwriting another tab's edit.
 */
export function NoteEditor({
  noteId,
  presetParent,
  onBack,
  onCreated
}: {
  noteId: number | null
  presetParent?: { parentType: NoteParentType; parentId: number } | null
  onBack: () => void
  onCreated?: (id: number) => void
}) {
  const { t } = useTranslation()
  const stored = useLiveQuery(async () => (noteId == null ? undefined : db.notes.get(noteId)), [noteId])
  const projects = useLiveQuery(async () => {
    const rows = await db.items.where('kind').equals('project').toArray()
    return rows.filter((i) => !i.done).sort((a, b) => a.title.localeCompare(b.title))
  }, []) ?? []
  const subjects = useLiveQuery(async () => {
    const rows = await db.subjects.toArray()
    return rows.filter((s) => !s.archived).sort((a, b) => a.name.localeCompare(b.name))
  }, []) ?? []
  const chapters = useLiveQuery(async () => {
    const rows = await db.syllabusChapters.toArray()
    return rows.sort((a, b) => a.title.localeCompare(b.title))
  }, []) ?? []
  const attachItems = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((i) => !i.done && (i.kind === 'task' || i.kind === 'deadline'))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 50)
  }, []) ?? []

  const [draft, setDraft] = useState<Draft | null>(null)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [conflict, setConflict] = useState<{ title: string; body: string; updatedAt: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const noteIdRef = useRef<number | null>(noteId)
  const baseUpdatedAtRef = useRef<string | null>(null)
  const draftRef = useRef<Draft | null>(null)
  const saverRef = useRef(createDebouncedSaver(500))
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const [preview, setPreview] = useState(false)

  /** Flip one markdown checkbox line ("- [ ] x" <-> "- [x] x"). */
  function toggleLine(index: number) {
    if (!draft) return
    const lines = draft.body.split('\n')
    const match = /^- \[( |x)\] (.*)$/.exec(lines[index] ?? '')
    if (!match) return
    lines[index] = `- [${match[1] === 'x' ? ' ' : 'x'}] ${match[2]}`
    change({ body: lines.join('\n') })
    saverRef.current.flush()
  }

  draftRef.current = draft

  const grow = useCallback(() => {
    const el = bodyRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [])

  // Initialise the draft once: DB note wins unless a newer crash-backup exists.
  useEffect(() => {
    if (draft !== null) return
    if (noteId == null) {
      const backup = readDraftBackup(null)
      setDraft(
        backup ?? {
          title: '',
          body: '',
          pinned: false,
          parentType: presetParent?.parentType ?? null,
          parentId: presetParent?.parentId ?? null
        }
      )
      return
    }
    if (!stored) return
    const backup = readDraftBackup(noteId)
    const storedTime = Date.parse(stored.updatedAt)
    if (backup && backup.at > storedTime && (backup.body !== stored.body || backup.title !== stored.title)) {
      setDraft({
        title: backup.title,
        body: backup.body,
        pinned: backup.pinned,
        parentType: backup.parentType,
        parentId: backup.parentId
      })
      setDirty(true)
    } else {
      setDraft({
        title: stored.title,
        body: stored.body,
        pinned: stored.pinned,
        parentType: stored.parentType,
        parentId: stored.parentId
      })
    }
    baseUpdatedAtRef.current = stored.updatedAt
    setSavedAt(stored.updatedAt)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored, noteId])

  useEffect(() => {
    grow()
  }, [draft?.body, grow])

  const saveNow = useCallback(async () => {
    const current = draftRef.current
    if (!current) return
    const id = noteIdRef.current
    if (id == null) {
      if (!current.title.trim() && !current.body.trim()) return
      const created = await createNote(current)
      noteIdRef.current = created
      const stamp = await updateNote(created, {}) // stamp a fresh updatedAt pair
      baseUpdatedAtRef.current = stamp
      setSavedAt(stamp)
      setDirty(false)
      clearDraftBackup(null)
      onCreated?.(created)
      return
    }
    const stamp = await updateNote(id, current)
    baseUpdatedAtRef.current = stamp
    setSavedAt(stamp)
    setDirty(false)
    clearDraftBackup(id)
  }, [onCreated])

  const scheduleSave = useCallback(() => {
    saverRef.current.schedule(() => void saveNow())
  }, [saveNow])

  // Flush + crash-backup on blur/hidden/pagehide/unmount.
  useEffect(() => {
    const saver = saverRef.current
    const flushAll = () => {
      const current = draftRef.current
      if (current) writeDraftBackup(noteIdRef.current, current)
      saver.flush()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushAll()
    }
    const onPageHide = () => flushAll()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      flushAll()
      saver.cancel()
    }
  }, [])

  // Another tab changed this note underneath us?
  useEffect(() => {
    if (!stored || draft === null || noteId == null) return
    const base = baseUpdatedAtRef.current
    if (!base) return
    if (
      hasExternalConflict(stored, base, draft) &&
      !conflict
    ) {
      setConflict({ title: stored.title, body: stored.body, updatedAt: stored.updatedAt })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored?.updatedAt])

  function change(patch: Partial<Draft>) {
    setDraft((current) => {
      if (!current) return current
      const next = { ...current, ...patch, body: (patch.body ?? current.body).slice(0, NOTE_BODY_MAX) }
      draftRef.current = next
      writeDraftBackup(noteIdRef.current, next)
      return next
    })
    setDirty(true)
    scheduleSave()
  }

  function showTheirs() {
    if (!conflict) return
    setDraft((current) =>
      current ? { ...current, title: conflict.title, body: conflict.body } : current
    )
    baseUpdatedAtRef.current = conflict.updatedAt
    setConflict(null)
    setDirty(false)
  }

  function keepMine() {
    setConflict(null)
    void saveNow()
  }

  async function remove() {
    const id = noteIdRef.current
    try {
      setBusy(true)
      if (id != null) {
        await deleteNoteWithUndo(id)
        clearDraftBackup(id)
      } else {
        clearDraftBackup(null)
      }
      onBack()
    } finally {
      setBusy(false)
      setConfirmDelete(false)
    }
  }

  if (draft === null) {
    return <div className="min-h-[40vh]" aria-hidden="true" />
  }

  const parentValue =
    draft.parentType && draft.parentId != null ? `${draft.parentType}:${draft.parentId}` : ''

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" onClick={onBack} onBlur={() => saverRef.current.flush()}>
          <ArrowLeft size={16} /> {t('common.back')}
        </Button>
        <p role="status" className="label-text tabular-nums text-muted">
          {dirty ? t('notes.saving') : savedAt ? t('notes.saved') : ''}
        </p>
      </div>

      {conflict && (
        <div className="rounded-[6px] border border-accent/40 bg-accent-soft px-4 py-3" role="alert">
          <p className="label-text font-medium text-ink">{t('notes.conflictTitle')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={showTheirs}>
              {t('notes.showTheirs')}
            </Button>
            <Button size="sm" onClick={keepMine}>
              {t('notes.keepMine')}
            </Button>
          </div>
        </div>
      )}

      <Card>
        <div className="space-y-3 px-4 py-4">
          <Input
            value={draft.title}
            onChange={(event) => change({ title: event.target.value })}
            onBlur={() => saverRef.current.flush()}
            placeholder={t('notes.titlePlaceholder')}
            maxLength={500}
            aria-label={t('notes.titlePlaceholder')}
            className="text-base font-medium"
          />
          {preview ? (
            <div
              aria-label={t('notes.previewMode')}
              className="min-h-[240px] w-full rounded-[6px] border border-field-line bg-field px-3 py-2.5"
            >
              {draft.body.split('\n').map((line, index) => {
                const match = /^- \[( |x)\] (.*)$/.exec(line)
                return match ? (
                  <label key={index} className="flex min-h-[44px] items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={match[1] === 'x'}
                      onChange={() => toggleLine(index)}
                      className="h-5 w-5 shrink-0 accent-[rgb(var(--accent))]"
                    />
                    <span className={match[1] === 'x' ? 'text-muted line-through' : 'text-ink'}>
                      {match[2]}
                    </span>
                  </label>
                ) : (
                  <p key={index} className="text-sm leading-relaxed text-ink">
                    {line || '\u00a0'}
                  </p>
                )
              })}
            </div>
          ) : (
            <textarea
              ref={bodyRef}
              value={draft.body}
              onChange={(event) => change({ body: event.target.value })}
              onBlur={() => saverRef.current.flush()}
              placeholder={t('notes.bodyPlaceholder')}
              aria-label={t('notes.bodyPlaceholder')}
              rows={10}
              className="min-h-[240px] w-full resize-none overflow-hidden rounded-[6px] border border-field-line bg-field px-3 py-2.5 text-base leading-relaxed text-ink focus-ring"
            />
          )}
          <div className="flex items-center justify-between gap-3">
            <p className="label-text tabular-nums text-muted">
              {t('notes.charCount', { count: draft.body.length.toLocaleString() })}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" aria-pressed={preview} onClick={() => setPreview((value) => !value)}>
                {preview ? t('notes.editMode') : t('notes.previewMode')}
              </Button>
              <Button
                variant={draft.pinned ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => change({ pinned: !draft.pinned })}
                aria-pressed={draft.pinned}
              >
                <PushPin size={14} weight={draft.pinned ? 'fill' : 'regular'} />{' '}
                {draft.pinned ? t('notes.unpin') : t('notes.pin')}
              </Button>
              <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)} disabled={busy}>
                <Trash size={14} /> {t('notes.delete')}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="px-4 py-4">
          <SectionLabel>{t('notes.attachTo')}</SectionLabel>
          <select
            value={parentValue}
            onChange={(event) => {
              const value = event.target.value
              if (!value) {
                change({ parentType: null, parentId: null })
                return
              }
              const [type, rawId] = value.split(':') as [NoteParentType, string]
              change({ parentType: type, parentId: Number(rawId) })
            }}
            aria-label={t('notes.attachTo')}
            className="mt-2 min-h-[44px] w-full rounded-[2px] border border-field-line bg-field px-3 text-sm text-ink focus-ring"
          >
            <option value="">{t('notes.noParent')}</option>
            <optgroup label={t('notes.parentProject')}>
              {projects.map((p) => (
                <option key={`project-${p.id}`} value={`project:${p.id}`}>
                  {p.title}
                </option>
              ))}
            </optgroup>
            <optgroup label={t('notes.parentSubject')}>
              {subjects.map((s) => (
                <option key={`subject-${s.id}`} value={`subject:${s.id}`}>
                  {s.name}
                </option>
              ))}
            </optgroup>
            <optgroup label={t('notes.parentChapter')}>
              {chapters.map((c) => (
                <option key={`chapter-${c.id}`} value={`chapter:${c.id}`}>
                  {c.title}
                </option>
              ))}
            </optgroup>
            <optgroup label={t('notes.parentItem')}>
              {attachItems.map((i) => (
                <option key={`item-${i.id}`} value={`item:${i.id}`}>
                  {i.title}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
        title={t('notes.delete')}
        body={t('notes.deleteBody')}
        confirmLabel={t('notes.delete')}
        tone="danger"
        busy={busy}
      />
    </div>
  )
}
