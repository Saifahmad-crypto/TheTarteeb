import { useEffect, useRef, useState } from 'react'
import { storageKey } from '../../lib/demo'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../hooks/useSettings'
import { useTimer } from '../../hooks/useTimer'
import {
  Bell,
  Books,
  CalendarBlank,
  CheckSquare,
  DownloadSimple,
  FolderSimple,
  NotePencil,
  Notebook,
  PlayCircle,
  Repeat,
  Trash
} from '@phosphor-icons/react'
import type { Item, ItemKind } from '../../types'
import { addDays, todayKey } from '../../lib/dates'
import { db } from '../../db/db'
import {
  addRecurrence,
  assignToProject,
  deleteItem,
  deleteItemWithUndo,
  deleteRecurrence,
  getRecurrence,
  setItemKind,
  updateItem,
  updateRecurrence
} from '../../db/actions'
import { RepeatField, type RepeatConfig } from '../../features/recurrence/RepeatField'
import { askNotificationPermission, notificationPermission } from '../../lib/permissions'
import { Modal } from '../ui/Modal'
import { OriginPopover } from '../ui/OriginPopover'
import { HoldToConfirm } from '../ui/HoldToConfirm'
import { Button } from '../ui/Button'
import { Input, inputClass } from '../ui/Input'
import { cn } from '../../lib/cn'
import { buildIcs, downloadIcs } from '../../features/reminders/ics'
import { icsEventForReminder } from '../../features/reminders/reminders'
import { useModuleEnabled } from '../../modules/useModules'

const TYPE_OPTIONS: Array<{ kind: ItemKind; Icon: typeof CheckSquare }> = [
  { kind: 'task', Icon: CheckSquare },
  { kind: 'deadline', Icon: CalendarBlank },
  { kind: 'habit', Icon: Repeat },
  { kind: 'lecture', Icon: PlayCircle },
  { kind: 'project', Icon: FolderSimple },
  { kind: 'learning', Icon: Books }
]

function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}`
}

function defaultReminderInput(item: Item): string {
  if (item.dueDate) return `${item.dueDate}T09:00`
  const date = new Date()
  date.setMinutes(0, 0, 0)
  date.setHours(date.getHours() + 1)
  return toLocalInput(date.toISOString())
}

function needsNotificationIntro(): boolean {
  try {
    return notificationPermission() === 'default' && !localStorage.getItem(storageKey('tarteeb.notifAsked'))
  } catch {
    return false
  }
}

interface TypeMenuProps {
  item: Item | null
  projects: Item[]
  open: boolean
  onClose: () => void
  // When the menu is opened from a trigger button (e.g. the row options dot),
  // anchor the popover to that origin instead of showing a bottom sheet.
  originRef?: { current: HTMLElement | null } | null
}

type Step = 'types' | 'deadline' | 'reminder' | 'repeat' | 'repeat-scope' | 'delete' | 'notes-choice'

export function TypeMenu({ item, projects, open, onClose, originRef }: TypeMenuProps) {
  const { t } = useTranslation()
  const notesOn = useModuleEnabled('notes')
  const [step, setStep] = useState<Step>('types')
  // Short undo after a delete: the menu stays open with a restore row.
  const [undoRestore, setUndoRestore] = useState<(() => Promise<void>) | null>(null)
  const undoTimer = useRef<number | undefined>(undefined)
  const { settings } = useSettings()
  const { start } = useTimer()
  const [due, setDue] = useState(addDays(todayKey(), 3))
  const [busy, setBusy] = useState(false)
  const [reminderAt, setReminderAt] = useState('')
  const [reminderTime, setReminderTime] = useState('08:00')
  const [showNotifHelp, setShowNotifHelp] = useState(false)
  const [repeatValue, setRepeatValue] = useState<RepeatConfig | null>(null)
  const [notesCount, setNotesCount] = useState(0)
  const pendingDeleteRef = useRef<{ ids: number[]; proceed: () => Promise<void> } | null>(null)

  useEffect(() => {
    if (open && item) {
      setStep('types')
      setDue(addDays(todayKey(), 3))
      setBusy(false)
      setReminderAt(item.reminderAt ? toLocalInput(item.reminderAt) : defaultReminderInput(item))
      setReminderTime(item.reminderTime ?? '08:00')
      setShowNotifHelp(false)
      if (item.repeatId != null) {
        void getRecurrence(item.repeatId).then((rec) => {
          if (rec) {
            setRepeatValue({
              type: rec.type,
              interval: rec.interval,
              weekdays: rec.weekdays,
              monthDay: rec.monthDay,
              endDate: rec.endDate
            })
          }
        })
      } else {
        setRepeatValue(null)
      }
    }
    // Only reset when the sheet opens; DB updates while it is open should not
    // wipe an in-progress edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!item) return null

  async function moveTo(kind: ItemKind) {
    if (!item) return
    if (kind === 'deadline') {
      setStep('deadline')
      return
    }
    if (kind === item.kind) {
      onClose()
      return
    }
    setBusy(true)
    await setItemKind(item.id, kind)
    setBusy(false)
    onClose()
  }

  async function makeDeadline() {
    if (!item) return
    setBusy(true)
    await setItemKind(item.id, 'deadline', { dueDate: due })
    setBusy(false)
    onClose()
  }

  async function moveToProject(projectId: number | null) {
    if (!item) return
    setBusy(true)
    await assignToProject(item.id, projectId)
    setBusy(false)
    onClose()
  }

  async function guardNotes(ids: number[], proceed: () => Promise<void>): Promise<void> {
    const all = await db.notes.toArray()
    const count = all.filter((n) => n.parentType === 'item' && n.parentId != null && ids.includes(n.parentId)).length
    if (count === 0) {
      await proceed()
      return
    }
    pendingDeleteRef.current = { ids, proceed }
    setNotesCount(count)
    setStep('notes-choice')
  }

  async function chooseKeepNotes() {
    const pending = pendingDeleteRef.current
    if (!pending) return
    pendingDeleteRef.current = null
    const { detachNotesOfParent } = await import('../../db/notes')
    for (const id of pending.ids) await detachNotesOfParent('item', id)
    await pending.proceed()
  }

  async function chooseDeleteNotes() {
    const pending = pendingDeleteRef.current
    if (!pending) return
    pendingDeleteRef.current = null
    const { deleteNotesOfParent } = await import('../../db/notes')
    for (const id of pending.ids) await deleteNotesOfParent('item', id)
    await pending.proceed()
  }

  function offerUndo(restore: (() => Promise<void>) | null) {
    if (!restore) {
      onClose()
      return
    }
    setUndoRestore(() => restore)
    window.clearTimeout(undoTimer.current)
    undoTimer.current = window.setTimeout(() => {
      setUndoRestore(null)
      onClose()
    }, 7000)
  }

  async function undoNow() {
    if (!undoRestore) return
    window.clearTimeout(undoTimer.current)
    await undoRestore()
    setUndoRestore(null)
    onClose()
  }

  async function remove() {
    if (!item) return
    await guardNotes([item.id], async () => {
      setBusy(true)
      const restore = await deleteItemWithUndo(item.id)
      setBusy(false)
      offerUndo(restore)
    })
  }

  async function saveReminder() {
    if (!item) return
    setBusy(true)
    if (item.kind === 'habit') {
      await updateItem(item.id, { reminderTime: reminderTime || null, reminderAt: null })
    } else {
      const iso = reminderAt ? new Date(reminderAt).toISOString() : null
      await updateItem(item.id, { reminderAt: iso, reminderTime: null })
    }
    setBusy(false)
    if (needsNotificationIntro()) {
      setShowNotifHelp(true)
      return
    }
    onClose()
  }

  async function clearReminder() {
    if (!item) return
    setBusy(true)
    await updateItem(item.id, { reminderAt: null, reminderTime: null })
    setBusy(false)
    onClose()
  }

  async function saveRepeat() {
    if (!item || !repeatValue || repeatValue.type === 'none') return
    setBusy(true)
    try {
      const now = new Date().toISOString()
      const recurrence: Parameters<typeof addRecurrence>[0] = {
        type: repeatValue.type,
        interval: repeatValue.interval,
        weekdays: repeatValue.weekdays,
        monthDay: repeatValue.monthDay,
        endDate: repeatValue.endDate,
        title: item.title,
        note: item.note ?? '',
        projectId: item.projectId,
        reminderTime: item.reminderTime,
        active: true,
        createdAt: now,
        updatedAt: now
      }
      const recId = await addRecurrence(recurrence)
      await updateItem(item.id, {
        repeatId: recId,
        repeatMissedCount: 0,
        ...(item.dueDate == null ? { dueDate: todayKey() } : {})
      })
    } finally {
      setBusy(false)
    }
    onClose()
  }

  async function stopRepeating() {
    if (!item || !item.repeatId) return
    setBusy(true)
    // Mark the recurrence inactive but keep the current item as a one-off.
    await updateRecurrence(item.repeatId, { active: false })
    await updateItem(item.id, { repeatId: null, repeatMissedCount: 0 })
    setBusy(false)
    onClose()
  }

  async function deleteSeries() {
    if (!item) return
    const ids =
      item.repeatId != null
        ? (await db.items.where('repeatId').equals(item.repeatId).toArray()).map((i) => i.id!)
        : [item.id]
    await guardNotes(ids, async () => {
      setBusy(true)
      if (item.repeatId != null) {
        // Delete all open future occurrences of this series.
        const occurrences = await db.items.where('repeatId').equals(item.repeatId).filter((i) => !i.done).toArray()
        for (const occ of occurrences) await db.items.delete(occ.id)
        await deleteRecurrence(item.repeatId)
      }
      await deleteItem(item.id)
      setBusy(false)
      onClose()
    })
  }

  async function deleteThisOnly() {
    if (!item) return
    await guardNotes([item.id], async () => {
      setBusy(true)
      const restore = await deleteItemWithUndo(item.id)
      setBusy(false)
      offerUndo(restore)
    })
  }

  async function editThisOnly() {
    if (!item || !repeatValue) return
    setBusy(true)
    await updateItem(item.id, {
      title: item.title,
      note: item.note ?? '',
      dueDate: item.dueDate
    })
    setBusy(false)
    onClose()
  }

  async function editFuture() {
    if (!item || !item.repeatId || !repeatValue || repeatValue.type === 'none') return
    setBusy(true)
    const now = new Date().toISOString()
    await updateRecurrence(item.repeatId, {
      type: repeatValue.type,
      interval: repeatValue.interval,
      weekdays: repeatValue.weekdays,
      monthDay: repeatValue.monthDay,
      endDate: repeatValue.endDate,
      title: item.title,
      note: item.note ?? '',
      projectId: item.projectId,
      reminderTime: item.reminderTime,
      updatedAt: now
    })
    await updateItem(item.id, {
      title: item.title,
      note: item.note ?? '',
      dueDate: item.dueDate
    })
    setBusy(false)
    onClose()
  }

  function addToCalendar() {
    if (!item) return
    const preview: Item =
      item.kind === 'habit'
        ? { ...item, reminderTime }
        : { ...item, reminderAt: reminderAt ? new Date(reminderAt).toISOString() : null }
    const event = icsEventForReminder(preview, 10)
    if (!event) return
    downloadIcs(`tarteeb-${item.kind}-${item.id}.ics`, buildIcs([event], 'Tarteeb reminder'))
    onClose()
  }

  function finishNotificationIntro(allow: boolean) {
    try {
      localStorage.setItem(storageKey('tarteeb.notifAsked'), '1')
    } catch {
      // storage may be blocked; the in-app reminder still works
    }
    if (allow) void askNotificationPermission().catch(() => undefined)
    onClose()
  }

  const projectList = projects.filter((project) => !project.done)
  const hasReminder = item.reminderAt != null || item.reminderTime != null

  const content = (
    <>
      {step === 'types' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-2">
            {TYPE_OPTIONS.map(({ kind, Icon }) => (
              <button
                key={kind}
                type="button"
                disabled={busy}
                onClick={() => moveTo(kind)}
                className={cn(
                  'flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2.5 text-left text-xs font-medium transition-colors focus-ring disabled:opacity-50',
                  item.kind === kind
                    ? 'border-accent/40 bg-accent-soft text-ink'
                    : 'border-line text-ink/90 hover:border-accent/40 hover:bg-surface-2'
                )}
              >
                <Icon size={16} className={cn('shrink-0', item.kind === kind ? 'text-accent-text' : 'text-muted')} />
                <span className="truncate">{t(`items.kinds.${kind}`)}</span>
              </button>
            ))}
          </div>

          <div>
            <p className="mb-2 label-text uppercase tracking-label text-label">{t('items.reminder')}</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => setStep('reminder')}
              className="flex w-full items-center gap-3 border border-line px-3 py-2.5 text-left text-sm text-ink/90 transition-colors hover:border-accent/40 hover:bg-surface-2 focus-ring disabled:opacity-50"
            >
              <Bell size={16} className={hasReminder ? 'text-accent-text' : 'text-muted'} />
              <span className="min-w-0 flex-1">
                {item.kind === 'habit'
                  ? item.reminderTime
                    ? t('items.dailyReminder', { time: item.reminderTime })
                    : t('items.dailyReminderSet')
                  : item.reminderAt
                    ? t('items.reminderAt', {
                        when: new Intl.DateTimeFormat('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        }).format(new Date(item.reminderAt))
                      })
                    : t('items.remindMe')}
              </span>
              {hasReminder && <span className="label-text uppercase tracking-wider text-accent-text">{t('items.on')}</span>}
            </button>
            {hasReminder && (
              <button
                type="button"
                onClick={addToCalendar}
                className="mt-2 inline-flex items-center gap-1.5 label-text text-muted transition-colors hover:text-accent-text focus-ring"
              >
                <DownloadSimple size={12} /> {t('items.addToCalendar')}
              </button>
            )}
          </div>

          {item.kind !== 'habit' && !item.done && (
            <button
              type="button"
              onClick={() => {
                start({ phase: 'focus', category: settings.categories[0] ?? 'Study' })
                onClose()
              }}
              className="flex w-full items-center gap-3 border border-line px-3 py-2.5 text-left text-sm text-ink/90 transition-colors hover:border-accent/40 hover:bg-surface-2 focus-ring"
            >
              <PlayCircle size={16} className="text-muted" />
              {t('items.focusOnThis')}
            </button>
          )}

          {(projectList.length > 0 || item.projectId != null) && (
            <div>
              {projectList.length > 0 && (
                <>
                  <p className="mb-2 label-text uppercase tracking-label text-label">{t('items.projectSection')}</p>
                  <div className="divide-y divide-line border border-line">
                    {projectList.map((project) => (
                      <button
                        key={project.id}
                        type="button"
                        disabled={busy}
                        onClick={() => moveToProject(project.id)}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2 focus-ring disabled:opacity-50',
                          item.projectId === project.id ? 'text-accent-text' : 'text-ink/90'
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <FolderSimple size={16} className="shrink-0 text-muted" />
                          <span className="selectable truncate">{project.title}</span>
                        </span>
                        {item.projectId === project.id && <span className="label-text uppercase tracking-wider">{t('items.active')}</span>}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {item.projectId != null && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => moveToProject(null)}
                  className="mt-2 text-xs text-muted underline decoration-line underline-offset-4 hover:text-ink"
                >
                  {t('items.removeProject')}
                </button>
              )}
            </div>
          )}

          {(item.kind === 'task' || item.kind === 'deadline') && (
            <div>
              <p className="mb-2 label-text uppercase tracking-label text-label">
                {t('recurrence.repeat')}
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setRepeatValue(item.repeatId != null
                    ? {
                        type: 'daily',
                        interval: 1,
                        weekdays: [],
                        monthDay: null,
                        endDate: null
                      }
                    : null)
                  setStep('repeat')
                }}
                className={cn(
                  'flex w-full items-center gap-3 border border-line px-3 py-2.5 text-left text-sm transition-colors hover:border-accent/40 hover:bg-surface-2 focus-ring disabled:opacity-50',
                  item.repeatId != null ? 'text-accent-text' : 'text-ink/90'
                )}
              >
                <Repeat size={16} className={item.repeatId != null ? 'text-accent-text' : 'text-muted'} />
                <span className="min-w-0 flex-1">
                  {item.repeatId != null ? t('items.repeatSet') : t('items.repeatSetAction')}
                </span>
              </button>
              {item.repeatId != null && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setStep('repeat-scope')}
                  className="mt-2 label-text text-muted underline decoration-line underline-offset-4 hover:text-accent-text focus-ring"
                >
                  {item.repeatMissedCount > 0
                    ? t('recurrence.missed', { count: item.repeatMissedCount })
                    : t('items.repeatManage')}
                </button>
              )}
            </div>
          )}

          {notesOn && (
          <div>
            <p className="mb-2 label-text uppercase tracking-label text-label">{t('notes.title')}</p>
            <div className="space-y-2">
              {(item.kind === 'task' || item.kind === 'deadline') && !item.projectId && !item.scheduledFor && !item.done && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    void import('../../db/notes')
                      .then((m) => m.makeNoteFromItem(item))
                      .then((noteId) => {
                        onClose()
                        window.location.hash = `/notes?edit=${noteId}`
                      })
                  }}
                  className="flex w-full items-center gap-3 border border-line px-3 py-2.5 text-left text-sm text-ink/90 transition-colors hover:border-accent/40 hover:bg-surface-2 focus-ring disabled:opacity-50"
                >
                  <Notebook size={16} className="text-muted" />
                  <span className="min-w-0 flex-1">{t('notes.makeFromItem')}</span>
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onClose()
                  window.location.hash = `/notes?c=new:item:${item.id}`
                }}
                className="flex w-full items-center gap-3 border border-line px-3 py-2.5 text-left text-sm text-ink/90 transition-colors hover:border-accent/40 hover:bg-surface-2 focus-ring disabled:opacity-50"
              >
                <NotePencil size={16} className="text-muted" />
                <span className="min-w-0 flex-1">{t('notes.addNote')}</span>
              </button>
            </div>
          </div>
          )}

          <button
            type="button"
            onClick={() => setStep('delete')}
            className="flex w-full items-center gap-2 border-t border-line pt-3 text-sm text-danger/90 hover:text-danger"
          >
            <Trash size={16} /> {t('items.delete')}
          </button>
        </div>
      )}

      {step === 'deadline' && (
        <div className="space-y-5">
          <p className="text-sm text-muted">{t('items.deadlineQuestion')}</p>
          <Input type="date" value={due} onChange={(event) => setDue(event.target.value)} />
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setStep('types')} disabled={busy}>
              {t('items.deadlineBack')}
            </Button>
            <Button className="flex-1" busy={busy} onClick={makeDeadline} disabled={busy || !due}>
              {t('items.deadlineCreate')}
            </Button>
          </div>
        </div>
      )}

      {step === 'reminder' && !showNotifHelp && (
        <div className="space-y-5">
          {item.kind === 'habit' ? (
            <label className="block">
              <span className="mb-1.5 block label-text uppercase tracking-label text-label">
                {t('items.habitReminderTime')}
              </span>
              <input
                type="time"
                value={reminderTime}
                onChange={(event) => setReminderTime(event.target.value)}
                className={inputClass('h-11')}
                aria-label={t('items.habitReminderTime')}
              />
            </label>
          ) : (
            <label className="block">
              <span className="mb-1.5 block label-text uppercase tracking-label text-label">
                {t('items.reminderWhen')}
              </span>
              <input
                type="datetime-local"
                value={reminderAt}
                onChange={(event) => setReminderAt(event.target.value)}
                className={inputClass('h-11')}
                aria-label={t('items.reminderWhen')}
              />
            </label>
          )}

          <p className="label-text leading-relaxed text-muted">{t('items.reminderNote')}</p>

          <div className="flex flex-wrap gap-2">
            <Button
              className="flex-1"
              busy={busy}
              onClick={() => void saveReminder()}
              disabled={busy || (item.kind === 'habit' ? !reminderTime : !reminderAt)}
            >
              {t('items.reminderSave')}
            </Button>
            {item.kind !== 'habit' && (
              <Button variant="ghost" onClick={addToCalendar} disabled={!reminderAt}>
                <DownloadSimple size={14} /> .ics
              </Button>
            )}
            {item.kind === 'habit' && (
              <Button variant="ghost" onClick={addToCalendar} disabled={!reminderTime}>
                <DownloadSimple size={14} /> .ics
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setStep('types')}
              className="text-xs text-muted underline decoration-line underline-offset-4 hover:text-ink focus-ring"
            >
              {t('common.back')}
            </button>
            {hasReminder && (
              <button
                type="button"
                onClick={() => void clearReminder()}
                className="text-xs text-muted transition-colors hover:text-danger focus-ring"
              >
                {t('items.reminderRemove')}
              </button>
            )}
          </div>
        </div>
      )}

      {step === 'reminder' && showNotifHelp && (
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-ink">{t('items.reminderSaved')}</p>
          <p className="text-xs leading-relaxed text-muted">{t('items.reminderSavedBody')}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => finishNotificationIntro(false)}>
              {t('items.inAppOnly')}
            </Button>
            <Button onClick={() => finishNotificationIntro(true)}>{t('items.allowNotifications')}</Button>
          </div>
        </div>
      )}

      {step === 'repeat' && (
        <div className="space-y-5">
          <p className="text-sm text-muted">{t('items.repeatQuestion')}</p>
          <RepeatField
            value={repeatValue ?? null}
            onChange={setRepeatValue}
            disabled={busy}
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setStep('types')} disabled={busy}>
              {t('common.back')}
            </Button>
            <Button className="flex-1" busy={busy} onClick={saveRepeat} disabled={busy || !repeatValue}>
              {t('items.repeatSave')}
            </Button>
          </div>
        </div>
      )}

      {step === 'repeat-scope' && (
        <div className="space-y-5">
          <p className="text-sm text-muted">{t('recurrence.editScope')}</p>
          <div className="space-y-2">
            <Button
              variant="ghost"
              className="w-full text-left"
              onClick={editThisOnly}
              disabled={busy}
            >
              {t('recurrence.onlyThis')}
            </Button>
            <Button
              variant="ghost"
              className="w-full text-left"
              onClick={editFuture}
              disabled={busy || !repeatValue}
            >
              {t('recurrence.future')}
            </Button>
            <Button variant="danger" className="w-full" onClick={stopRepeating} disabled={busy}>
              {t('recurrence.stopRepeating')}
            </Button>
          </div>
          <p className="label-text leading-relaxed text-muted">{t('recurrence.stopConfirm')}</p>
          <div className="flex justify-end">
            <Button variant="ghost" onClick={() => setStep('types')} disabled={busy}>
              {t('common.back')}
            </Button>
          </div>
        </div>
      )}

      {step === 'delete' && (
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-muted">
            {item.repeatId != null
              ? t('items.repeatingDeleteTitle')
              : t('items.singleDelete', { title: item.title })}
          </p>
          {item.repeatId != null ? (
            <div className="space-y-2">
              <Button variant="ghost" className="w-full text-left" onClick={deleteThisOnly} disabled={busy}>
                {t('recurrence.onlyThis')}
              </Button>
              <Button variant="ghost" className="w-full text-left" onClick={deleteSeries} disabled={busy}>
                {t('recurrence.deleteFuture')}
              </Button>
              <Button variant="danger" className="w-full" onClick={deleteSeries} disabled={busy}>
                {t('items.stopAndDelete')}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={() => setStep('types')} disabled={busy}>
                {t('items.noBack')}
              </Button>
              <HoldToConfirm onConfirm={remove} disabled={busy}>
                {t('items.yesDelete')}
              </HoldToConfirm>
            </div>
          )}
        </div>
      )}

      {step === 'notes-choice' && (
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-muted">
            {t('notes.cascadeBody', { count: notesCount })}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setStep('delete')} disabled={busy}>
              {t('common.no')}
            </Button>
            <Button variant="ghost" onClick={() => void chooseKeepNotes()} disabled={busy}>
              {t('notes.keepNotes')}
            </Button>
            <Button variant="danger" onClick={() => void chooseDeleteNotes()} disabled={busy}>
              {t('notes.deleteNotesToo')}
            </Button>
          </div>
        </div>
      )}

      {undoRestore && (
        <div
          role="status"
          className="mt-3 flex items-center justify-between gap-3 rounded-[6px] border border-line bg-surface-2 px-3 py-1.5"
        >
          <span className="label-text text-ink">{t('common.deleted')}</span>
          <button
            type="button"
            onClick={() => void undoNow()}
            className="focus-ring min-h-[44px] label-text font-semibold text-accent-text"
          >
            {t('common.undo')}
          </button>
        </div>
      )}
    </>
  )

  return (
    <>
      {originRef?.current ? (
        <OriginPopover open={open} origin={originRef?.current ?? null} onClose={onClose}>
          {content}
        </OriginPopover>
      ) : (
        <Modal
          open={open}
          onClose={onClose}
          title={
            step === 'notes-choice'
              ? t('notes.cascadeTitle')
              : step === 'delete'
                ? t('items.deleteTitle')
                : step === 'reminder'
                  ? item.kind === 'habit'
                    ? t('items.habitReminderTitle')
                    : t('items.reminderTitle')
                  : step === 'repeat'
                    ? t('recurrence.repeat')
                    : step === 'repeat-scope'
                      ? t('recurrence.editScope')
                      : t('items.typeMenuTitle')
          }
          subtitle={step === 'delete' || step === 'notes-choice' ? undefined : item.title}
        >
          {content}
        </Modal>
      )}
    </>
  )
}