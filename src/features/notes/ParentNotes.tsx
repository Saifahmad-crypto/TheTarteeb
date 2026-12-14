import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { useModuleEnabled } from '../../modules/useModules'
import { Notebook, Plus } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { noteExcerpt, noteTitle, sortNotes } from '../../lib/notes'
import { formatShort } from '../../lib/dates'
import type { NoteParentType } from '../../types'
import { Button } from '../../components/ui/Button'
import { SectionLabel } from '../../components/ui/Card'

/** Notes attached to one parent (project/subject/chapter/item), with an add button. */
export function ParentNotes({
  parentType,
  parentId
}: {
  parentType: NoteParentType
  parentId: number
}) {
  const { t } = useTranslation()
  const notesOn = useModuleEnabled('notes')
  const notes = useLiveQuery(
    () => db.notes.where('[parentType+parentId]').equals([parentType, parentId]).toArray(),
    [parentType, parentId]
  ) ?? []
  const sorted = sortNotes(notes)
  if (!notesOn) return null

  return (
    <div className="border-t border-line px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <SectionLabel>
          <Notebook size={13} className="mr-1.5 inline-flex" /> {t('notes.title')}
        </SectionLabel>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0"
          onClick={() => {
            window.location.hash = `/notes?c=new:${parentType}:${parentId}`
          }}
        >
          <Plus size={14} weight="bold" /> {t('notes.addNote')}
        </Button>
      </div>
      {sorted.length > 0 && (
        <ul className="mt-2 divide-y divide-line">
          {sorted.map((note) => (
            <li key={note.id}>
              <button
                type="button"
                onClick={() => {
                  window.location.hash = `/notes?edit=${note.id}`
                }}
                className="focus-ring block w-full py-2.5 text-left"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                    {noteTitle(note)}
                  </span>
                  <span className="shrink-0 label-text tabular-nums text-muted">
                    {formatShort(note.updatedAt.slice(0, 10))}
                  </span>
                </span>
                <span className="mt-0.5 block line-clamp-2 text-xs leading-relaxed text-muted">
                  {noteExcerpt(note)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
