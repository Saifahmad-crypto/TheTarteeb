import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { db } from '../db/db'
import { todayKey } from '../lib/dates'
import { BrainDump } from '../components/home/BrainDump'
import { ItemRow } from '../components/items/ItemRow'
import { TypeMenu } from '../components/items/TypeMenu'
import { Card, SectionLabel } from '../components/ui/Card'
import { LocalNote } from './HomePage'

export function LaterPage({ editItemId = null }: { editItemId?: number | null }) {
  const { t } = useTranslation()
  const today = todayKey()
  const [editingId, setEditingId] = useState<number | null>(editItemId)

  useEffect(() => {
    if (editItemId != null) setEditingId(editItemId)
  }, [editItemId])

  const editItem = useLiveQuery(
    async () => (editingId != null ? ((await db.items.get(editingId)) ?? null) : null),
    [editingId]
  )

  const data = useLiveQuery(async () => {
    const [rows, projects] = await Promise.all([db.items.toArray(), db.items.where('kind').equals('project').toArray()])
    const open = rows.filter((item) => !item.done)
    return {
      tasks: open
        .filter((item) => item.kind === 'task')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      deadlines: open
        .filter((item) => item.kind === 'deadline')
        .sort((a, b) => (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31')),
      lectures: open
        .filter((item) => item.kind === 'lecture')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      projects,
      todayFull: open.filter((item) => item.scheduledFor === today).length >= 3
    }
  }, [today])

  const tasks = data?.tasks ?? []
  const deadlines = data?.deadlines ?? []
  const lectures = data?.lectures ?? []
  const projects = data?.projects ?? []
  const todayFull = data?.todayFull ?? false
  const total = tasks.length + deadlines.length + lectures.length

  return (
    <div className="space-y-5">
      <BrainDump />

      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <SectionLabel>{t('later.section')}</SectionLabel>
          <span className="text-[11px] tabular-nums text-muted">{tasks.length}</span>
        </div>
        <Card>
          {tasks.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm text-muted">{t('later.empty')}</p>
              <p className="mt-0.5 text-[11px] text-muted">{t('later.emptyHint')}</p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {tasks.map((item) => (
                <ItemRow key={item.id} item={item} projects={projects} context="later" todayFull={todayFull} />
              ))}
            </ul>
          )}
        </Card>
      </section>

      {deadlines.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between gap-3">
            <SectionLabel>{t('later.deadlines')}</SectionLabel>
            <span className="text-[11px] tabular-nums text-muted">{deadlines.length}</span>
          </div>
          <Card>
            <ul className="divide-y divide-line">
              {deadlines.map((item) => (
                <ItemRow key={item.id} item={item} projects={projects} context="later" todayFull={todayFull} />
              ))}
            </ul>
          </Card>
        </section>
      )}

      {lectures.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between gap-3">
            <SectionLabel>{t('later.lectures')}</SectionLabel>
            <span className="text-[11px] tabular-nums text-muted">{lectures.length}</span>
          </div>
          <Card>
            <ul className="divide-y divide-line">
              {lectures.map((item) => (
                <ItemRow key={item.id} item={item} projects={projects} context="later" todayFull={todayFull} />
              ))}
            </ul>
          </Card>
        </section>
      )}

      {total === 0 && (
        <p className="px-1 text-[11px] leading-relaxed text-muted">{t('later.footer')}</p>
      )}

      <LocalNote />

      <TypeMenu
        item={editItem ?? null}
        projects={projects}
        open={editingId != null && !!editItem}
        onClose={() => setEditingId(null)}
      />
    </div>
  )
}
