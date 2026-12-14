import { useLiveQuery } from 'dexie-react-hooks'
import { storageKey } from '../../lib/demo'
import { useTranslation } from 'react-i18next'
import { Guitar, LinkSimple, Play } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { setItemStatus, snapshotGuitarItem } from '../../db/guitar'
import { pushUndo } from '../../lib/undoService'
import { validGuitarUrl } from '../../lib/guitar'
import type { Page } from '../../types'
import { Button } from '../ui/Button'
import { Card, SectionLabel } from '../ui/Card'

/** Compact home card for the current guitar step. Only when a course has an "I am here" pointer. */
export function GuitarCard({ onNavigate }: { onNavigate: (page: Page, options?: { category?: string }) => void }) {
  const { t } = useTranslation()
  const current = useLiveQuery(async () => {
    const courses = await db.guitarCourses.toArray()
    for (const course of courses.filter((c) => !c.archived)) {
      if (course.currentItemId != null) {
        const item = await db.guitarItems.get(course.currentItemId)
        if (item) return { course, item }
      }
    }
    return null
  }, [])

  if (!current) return null
  const { item } = current

  return (
    <Card className="relative overflow-hidden rounded-[6px] border-accent/35">
      <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" aria-hidden="true" />
      <div className="px-4 pb-3 pt-4">
        <SectionLabel>{t('guitar.homeCardTitle')}</SectionLabel>
        <p className="mt-1.5 truncate text-sm font-medium text-ink">{item.title}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => {
              try {
                window.localStorage.setItem(storageKey('tarteeb.lastGuitarItem'), String(item.id))
              } catch {
                // best-effort
              }
              onNavigate('focus', { category: 'Guitar' })
            }}
          >
            <Play size={13} weight="fill" /> {t('guitar.practiseNow')}
          </Button>
          {item.url && validGuitarUrl(item.url) && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 label-text font-medium text-accent-text"
            >
              <LinkSimple size={13} /> {t('guitar.openLesson')}
            </a>
          )}
          <button
            type="button"
            onClick={async () => {
              const snapshot = await snapshotGuitarItem(item.id!)
              await setItemStatus(item.id!, 'watched')
              if (snapshot) pushUndo(snapshot)
            }}
            className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 label-text font-medium text-muted transition-colors hover:text-accent-text"
          >
            <Guitar size={13} /> {t('guitar.markWatched')}
          </button>
        </div>
      </div>
    </Card>
  )
}
