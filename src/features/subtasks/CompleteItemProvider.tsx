import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Item } from '../../types'
import { completeItem, getSubtasks, markAllSubtasksDone, markChapterStudied } from '../../db/actions'
import { pushUndo, snapshotItem } from '../../lib/undoService'
import { db } from '../../db/db'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useCompletionFeedback } from '../../hooks/useCompletionFeedback'

interface CompleteItemContextValue {
  requestComplete: (item: Item) => Promise<void>
}

const CompleteItemContext = createContext<CompleteItemContextValue | null>(null)

type Pending =
  | { step: 'subtasks'; item: Item; openCount: number }
  | { step: 'chapter'; item: Item }
  | { step: 'guitar'; item: Item }
  | null

export function CompleteItemProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [pending, setPending] = useState<Pending>(null)
  const [busy, setBusy] = useState(false)

  const feedback = useCompletionFeedback()

  const finish = useCallback(async (item: Item) => {
    const snapshot = await snapshotItem(item.id)
    const beforeIds = new Set((await db.items.toArray()).map((row) => row.id))
    await completeItem(item)
    feedback()
    // Recurring completion creates a next occurrence; undo must remove it.
    const after = await db.items.toArray()
    const createdIds = after.filter((row) => !beforeIds.has(row.id)).map((row) => row.id)
    if (snapshot) {
      snapshot.label = item.title
      snapshot.createdIds = createdIds
      pushUndo(snapshot)
    }
    if (item.guitarItemId != null) {
      setPending({ step: 'guitar', item })
    } else if (item.syllabusChapterId != null) {
      setPending({ step: 'chapter', item })
    }
  }, [feedback])

  const requestComplete = useCallback(
    async (item: Item) => {
      const subtasks = await getSubtasks(item.id)
      const openCount = subtasks.filter((subtask) => !subtask.done).length
      if (openCount > 0) {
        setPending({ step: 'subtasks', item, openCount })
        return
      }
      await finish(item)
    },
    [finish]
  )

  async function markAllAndComplete() {
    if (pending?.step !== 'subtasks') return
    setBusy(true)
    await markAllSubtasksDone(pending.item.id)
    setBusy(false)
    setPending(null)
    await finish(pending.item)
  }

  async function completeAnyway() {
    if (pending?.step !== 'subtasks') return
    setBusy(true)
    setPending(null)
    await finish(pending.item)
    setBusy(false)
  }

  async function advanceGuitar() {
    if (pending?.step !== 'guitar') return
    setBusy(true)
    try {
      const guitarItemId = pending.item.guitarItemId
      if (guitarItemId != null) {
        const [{ snapshotGuitarItem, setItemStatus }, { nextStatus }] = await Promise.all([
          import('../../db/guitar'),
          import('../../lib/guitar')
        ])
        const guitarItem = await db.guitarItems.get(guitarItemId)
        if (guitarItem) {
          const snapshot = await snapshotGuitarItem(guitarItemId)
          await setItemStatus(guitarItemId, nextStatus(guitarItem.status))
          if (snapshot) pushUndo(snapshot)
        }
      }
    } finally {
      setBusy(false)
      setPending(null)
    }
  }

  async function markChapter() {
    if (pending?.step !== 'chapter') return
    setBusy(true)
    if (pending.item.syllabusChapterId != null) {
      await markChapterStudied(pending.item.syllabusChapterId)
    }
    setBusy(false)
    setPending(null)
  }

  return (
    <CompleteItemContext.Provider value={{ requestComplete }}>
      {children}
      <Modal
        open={pending?.step === 'subtasks'}
        onClose={() => setPending(null)}
        title={t('subtasks.completeTitle')}
      >
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-muted">
            {t('subtasks.completeBody', { count: pending?.step === 'subtasks' ? pending.openCount : 0 })}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setPending(null)} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button variant="ghost" onClick={() => void completeAnyway()} disabled={busy}>
              {t('subtasks.completeAnyway')}
            </Button>
            <Button onClick={() => void markAllAndComplete()} disabled={busy}>
              {t('subtasks.markAll')}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={pending?.step === 'chapter'}
        onClose={() => setPending(null)}
        title={t('subtasks.chapterTitle')}
      >
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-muted">{t('subtasks.chapterBody')}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setPending(null)} disabled={busy}>
              {t('common.no')}
            </Button>
            <Button onClick={() => void markChapter()} disabled={busy}>
              {t('subtasks.chapterYes')}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        open={pending?.step === 'guitar'}
        onClose={() => setPending(null)}
        title={t('guitar.updateLessonStatus')}
      >
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-muted">
            {pending?.step === 'guitar' ? pending.item.title : ''}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setPending(null)} disabled={busy}>
              {t('common.no')}
            </Button>
            <Button onClick={() => void advanceGuitar()} disabled={busy}>
              {t('guitar.advanceStatus')}
            </Button>
          </div>
        </div>
      </Modal>
    </CompleteItemContext.Provider>
  )
}

export function useCompleteItem(): CompleteItemContextValue {
  const value = useContext(CompleteItemContext)
  if (!value) {
    // Should never happen in the app; keeps isolation tests simple.
    return { requestComplete: async (item) => completeItem(item) }
  }
  return value
}
