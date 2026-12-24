import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Plus, PushPin } from '@phosphor-icons/react'
import { db } from '../db/db'
import { filterNotes, noteExcerpt, noteTitle, sortNotes, type NoteFilter } from '../lib/notes'
import { formatShort } from '../lib/dates'
import type { Note, NoteParentType } from '../types'
import { Button } from '../components/ui/Button'
import { Card, SectionLabel } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { NoteEditor } from '../features/notes/NoteEditor'

const FILTERS: Array<{ id: NoteFilter; labelKey: string }> = [
  { id: 'all', labelKey: 'notes.filterAll' },
  { id: 'pinned', labelKey: 'notes.filterPinned' },
  { id: 'project', labelKey: 'notes.filterProjects' },
  { id: 'subject', labelKey: 'notes.filterSubjects' },
  { id: 'none', labelKey: 'notes.filterNone' }
]

const PAGE_SIZE = 100
const URL_RE = /(https?:\/\/[^\s<]+)/g

function LinkedText({ text }: { text: string }) {
  const parts = text.split(URL_RE)
  return (
    <>
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent-text underline underline-offset-2 focus-ring"
            onClick={(event) => event.stopPropagation()}
          >
            {part}
          </a>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  )
}

export function NotesPage({
  openNoteId,
  presetParent,
  autoNew = false
}: {
  openNoteId: number | null
  presetParent: { parentType: NoteParentType; parentId: number } | null
  autoNew?: boolean
}) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<NoteFilter>('all')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [editingNew, setEditingNew] = useState(autoNew)
  const [selectedId, setSelectedId] = useState<number | null>(openNoteId)

  const notesQuery = useLiveQuery(() => db.notes.toArray(), [])
  const notes = notesQuery ?? []
  const items = useLiveQuery(() => db.items.toArray(), []) ?? []
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) ?? []
  const chapters = useLiveQuery(() => db.syllabusChapters.toArray(), []) ?? []

  const parentNames = (() => {
    const map = new Map<string, string>()
    for (const item of items) {
      map.set(`item:${item.id}`, item.title)
      if (item.kind === 'project') map.set(`project:${item.id}`, item.title)
    }
    for (const subject of subjects) map.set(`subject:${subject.id}`, subject.name)
    for (const chapter of chapters) map.set(`chapter:${chapter.id}`, chapter.title)
    return map
  })()

  const visible = sortNotes(filterNotes(notes, editingNew || selectedId != null ? 'all' : filter))
  const windowed = visible.slice(0, visibleCount)

  function parentLabel(note: Note): string | null {
    if (!note.parentType || note.parentId == null) return t('notes.unattached')
    const name = parentNames.get(`${note.parentType}:${note.parentId}`)
    const kindKey =
      note.parentType === 'project'
        ? 'notes.parentProject'
        : note.parentType === 'subject'
          ? 'notes.parentSubject'
          : note.parentType === 'chapter'
            ? 'notes.parentChapter'
            : 'notes.parentItem'
    return name ? `${t(kindKey)} · ${name}` : t(kindKey)
  }

  if (editingNew) {
    return (
      <NoteEditor
        noteId={null}
        presetParent={presetParent}
        onBack={() => setEditingNew(false)}
        onCreated={(id) => {
          setEditingNew(false)
          setSelectedId(id)
        }}
      />
    )
  }

  if (selectedId != null) {
    return (
      <NoteEditor
        noteId={selectedId}
        presetParent={presetParent}
        onBack={() => setSelectedId(null)}
      />
    )
  }

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex items-start justify-between gap-3 px-4 pb-4 pt-4">
          <div className="min-w-0">
            <SectionLabel>{t('notes.title')}</SectionLabel>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('notes.subtitle')}</p>
          </div>
          <Button
            size="sm"
            className="shrink-0"
            onClick={() => {
              setVisibleCount(PAGE_SIZE)
              setEditingNew(true)
            }}
          >
            <Plus size={14} weight="bold" /> {t('notes.new')}
          </Button>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2 px-1" role="group" aria-label={t('notes.title')}>
        {FILTERS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={filter === entry.id}
            onClick={() => {
              setFilter(entry.id)
              setVisibleCount(PAGE_SIZE)
            }}
            className={`focus-ring min-h-[44px] rounded-full border px-3 label-text font-medium transition-colors ${
              filter === entry.id
                ? 'border-accent bg-accent-soft text-accent-text'
                : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
            }`}
          >
            {t(entry.labelKey)}
          </button>
        ))}
      </div>

      {notesQuery === undefined ? (
        <Card>
          <ListSkeleton rows={4} />
        </Card>
      ) : windowed.length === 0 ? (
        <Card>
          <EmptyState kind="notes" onAction={() => setEditingNew(true)} />
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {windowed.map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(note.id!)}
                  aria-label={`${t('notes.open')}: ${noteTitle(note)}`}
                  className="focus-ring block w-full px-4 py-3 text-left transition-colors hover:bg-surface-2"
                >
                  <span className="flex items-center gap-2">
                    {note.pinned && <PushPin size={13} weight="fill" className="shrink-0 text-accent-text" aria-hidden="true" />}
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                      {noteTitle(note) || t('notes.unattached')}
                    </span>
                    <span className="shrink-0 label-text tabular-nums text-muted">
                      {formatShort(note.updatedAt.slice(0, 10))}
                    </span>
                  </span>
                  <span className="mt-1 block line-clamp-2 text-xs leading-relaxed text-muted">
                    <LinkedText text={noteExcerpt(note)} />
                  </span>
                  <span className="mt-1.5 inline-flex rounded-full border border-line bg-surface-2 px-2 py-0.5 label-text text-muted">
                    {parentLabel(note)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {visible.length > visibleCount && (
            <div className="border-t border-line px-4 py-3">
              <Button
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              >
                {t('common.showMore', { count: visible.length - visibleCount })}
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
