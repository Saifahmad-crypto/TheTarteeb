import { useEffect, useState } from 'react'
import { Check, Copy, Plus, SignOut, Timer, Trash, Users } from '@phosphor-icons/react'
import { useAuth } from '../hooks/useAuth'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'

interface SharedTask {
  id: string
  title: string
  done: boolean
  createdBy: string
  completedBy?: string
  completedAt?: string
  assignee?: string
}

interface SharedHabit {
  id: string
  title: string
  checkins: Record<string, string[]> // localDate -> uid[]
}

interface ActivityEvent {
  id: string
  text: string
  at: string
}

interface SharedSpace {
  id: string
  name: string
  description: string
  inviteCode: string
  role: 'owner' | 'member'
  members: Array<{ uid: string; name: string; role: 'owner' | 'member' }>
}

export function SharedPage() {
  const { user, loading } = useAuth()
  const [space, setSpace] = useState<SharedSpace | null>(null)
  const [tab, setTab] = useState<'tasks' | 'focus' | 'habits' | 'activity'>('tasks')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [copied, setCopied] = useState(false)
  const [tasks, setTasks] = useState<SharedTask[]>([])
  const [taskTitle, setTaskTitle] = useState('')
  const [taskAssignee, setTaskAssignee] = useState('')
  const [focusMins, setFocusMins] = useState<25 | 45 | 60>(25)
  const [focusEndAt, setFocusEndAt] = useState<number | null>(null)
  const [focusRemainingSec, setFocusRemainingSec] = useState(0)
  const [habits, setHabits] = useState<SharedHabit[]>([])
  const [habitTitle, setHabitTitle] = useState('')
  const [activity, setActivity] = useState<ActivityEvent[]>([])

  const logActivity = (text: string) => {
    setActivity((prev) => [
      { id: crypto.randomUUID(), text, at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
      ...prev.slice(0, 49)
    ])
  }

  useEffect(() => {
    if (!focusEndAt) {
      setFocusRemainingSec(0)
      return
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((focusEndAt - Date.now()) / 1000))
      setFocusRemainingSec(left)
      if (left === 0) setFocusEndAt(null)
    }
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [focusEndAt])

  if (loading) {
    return (
      <Card>
        <div className="p-6 text-center text-sm text-muted">Loading…</div>
      </Card>
    )
  }

  if (!user) {
    return (
      <Card>
        <div className="space-y-3 p-6 text-center">
          <Users size={28} className="mx-auto text-accent-text" />
          <h2 className="font-display text-lg text-ink">Sign in to use Shared Space</h2>
          <p className="text-xs text-muted">
            Shared Lists, Co-Focus, and Shared Habits require an authenticated account.
          </p>
        </div>
      </Card>
    )
  }

  const createSpace = () => {
    const clean = name.trim()
    if (!clean) return
    const code = String(Math.floor(100000 + Math.random() * 900000))
    setSpace({
      id: crypto.randomUUID(),
      name: clean,
      description: description.trim(),
      inviteCode: code,
      role: 'owner',
      members: [{ uid: user.uid, name: user.displayName || user.email?.split('@')[0] || 'You', role: 'owner' }]
    })
    setName('')
    setDescription('')
  }

  const copyInvite = async () => {
    if (!space) return
    try {
      await navigator.clipboard.writeText(space.inviteCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore
    }
  }

  if (!space) {
    return (
      <div className="space-y-5">
        <Card>
          <div className="space-y-3 p-4">
            <SectionLabel>Create a Shared Space</SectionLabel>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Space name (e.g. Family, Study Buddy)"
              maxLength={60}
            />
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
              maxLength={120}
            />
            <Button type="button" onClick={createSpace} disabled={!name.trim()}>
              <Plus size={16} /> Create Space
            </Button>
          </div>
        </Card>

        <Card>
          <div className="space-y-3 p-4">
            <SectionLabel>Join with 6-Digit Code</SectionLabel>
            <div className="flex gap-2">
              <Input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit code"
                inputMode="numeric"
              />
              <Button type="button" disabled={joinCode.length !== 6}>
                Join
              </Button>
            </div>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <h2 className="font-display text-lg text-ink">{space.name}</h2>
            {space.description && <p className="text-xs text-muted">{space.description}</p>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void copyInvite()}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/40"
            >
              <Copy size={14} /> {copied ? 'Copied!' : `Code: ${space.inviteCode}`}
            </button>
            <button
              type="button"
              onClick={() => setSpace(null)}
              aria-label="Leave space"
              className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs text-danger hover:bg-danger/10"
            >
              <SignOut size={14} /> Leave
            </button>
          </div>
        </div>
      </Card>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {(['tasks', 'focus', 'habits', 'activity'] as const).map((tKey) => (
          <button
            key={tKey}
            type="button"
            onClick={() => setTab(tKey)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium capitalize ${
              tab === tKey ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted'
            }`}
          >
            {tKey}
          </button>
        ))}
      </div>

      <Card>
        {tab === 'tasks' && (
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap gap-2">
              <Input
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Add a shared task…"
                maxLength={200}
                className="flex-1"
              />
              <Input
                value={taskAssignee}
                onChange={(e) => setTaskAssignee(e.target.value)}
                placeholder="Assignee (optional)"
                maxLength={40}
                className="w-36"
              />
              <Button
                type="button"
                disabled={!taskTitle.trim()}
                onClick={() => {
                  const title = taskTitle.trim()
                  if (!title) return
                  const author = user.displayName || user.email?.split('@')[0] || 'You'
                  setTasks((prev) => [
                    {
                      id: crypto.randomUUID(),
                      title,
                      done: false,
                      createdBy: author,
                      assignee: taskAssignee.trim() || undefined
                    },
                    ...prev
                  ])
                  setTaskTitle('')
                  setTaskAssignee('')
                }}
              >
                <Plus size={16} /> Add
              </Button>
            </div>

            {tasks.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">No shared tasks yet. Add one above.</p>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {tasks.map((task) => (
                  <li key={task.id} className="flex items-center justify-between gap-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const actor = user.displayName || user.email?.split('@')[0] || 'You'
                        setTasks((prev) =>
                          prev.map((t) =>
                            t.id === task.id
                              ? {
                                  ...t,
                                  done: !t.done,
                                  completedBy: !t.done ? actor : undefined,
                                  completedAt: !t.done ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined
                                }
                              : t
                          )
                        )
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded border ${
                          task.done ? 'border-accent bg-accent text-on-accent' : 'border-line'
                        }`}
                      >
                        {task.done && <Check size={12} weight="bold" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-xs font-medium ${task.done ? 'text-muted line-through' : 'text-ink'}`}>
                          {task.title}
                        </p>
                        <p className="text-xs text-muted">
                          By {task.createdBy}
                          {task.assignee ? ` · For ${task.assignee}` : ''}
                          {task.done && task.completedBy ? ` · Done by ${task.completedBy} (${task.completedAt})` : ''}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTasks((prev) => prev.filter((t) => t.id !== task.id))}
                      aria-label="Delete task"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-danger"
                    >
                      <Trash size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {tab === 'focus' && (
          <div className="space-y-4 p-4 text-center">
            <Timer size={28} className="mx-auto text-accent-text" />
            {focusEndAt ? (
              <>
                <p className="font-display text-4xl font-bold tabular-nums text-ink">
                  {String(Math.floor(focusRemainingSec / 60)).padStart(2, '0')}:
                  {String(focusRemainingSec % 60).padStart(2, '0')}
                </p>
                <p className="text-xs text-muted">
                  Active Co-Focus · {space.members.length} participant(s)
                </p>
                <Button type="button" onClick={() => setFocusEndAt(null)}>
                  Finish / Leave
                </Button>
              </>
            ) : (
              <>
                <div className="flex justify-center gap-2">
                  {([25, 45, 60] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFocusMins(m)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        focusMins === m ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
                <Button type="button" onClick={() => setFocusEndAt(Date.now() + focusMins * 60_000)}>
                  Start {focusMins}m Co-Focus
                </Button>
              </>
            )}
          </div>
        )}
        {tab === 'habits' && (
          <div className="space-y-3 p-4">
            <div className="flex gap-2">
              <Input
                value={habitTitle}
                onChange={(e) => setHabitTitle(e.target.value)}
                placeholder="Add a shared habit…"
                maxLength={100}
                className="flex-1"
              />
              <Button
                type="button"
                disabled={!habitTitle.trim()}
                onClick={() => {
                  const title = habitTitle.trim()
                  if (!title) return
                  setHabits((prev) => [{ id: crypto.randomUUID(), title, checkins: {} }, ...prev])
                  logActivity(`Added habit "${title}"`)
                  setHabitTitle('')
                }}
              >
                <Plus size={16} /> Add
              </Button>
            </div>
            {habits.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">No shared habits yet.</p>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {habits.map((h) => {
                  const today = new Date().toISOString().slice(0, 10)
                  const todayUids = h.checkins[today] ?? []
                  const checkedToday = todayUids.includes(user.uid)
                  return (
                    <li key={h.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <p className="text-xs font-medium text-ink">{h.title}</p>
                        <p className="text-xs text-muted">
                          {todayUids.length}/{space.members.length} checked in today
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={checkedToday}
                        onClick={() => {
                          setHabits((prev) =>
                            prev.map((item) =>
                              item.id === h.id
                                ? {
                                    ...item,
                                    checkins: {
                                      ...item.checkins,
                                      [today]: [...(item.checkins[today] ?? []), user.uid]
                                    }
                                  }
                                : item
                            )
                          )
                          logActivity(`Checked in "${h.title}"`)
                        }}
                        className={`rounded-full border px-3 py-1 text-xs font-medium ${
                          checkedToday
                            ? 'border-accent bg-accent text-on-accent'
                            : 'border-line text-ink hover:border-accent/40'
                        }`}
                      >
                        {checkedToday ? 'Done ✓' : 'Check in'}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
        {tab === 'activity' && (
          <div className="p-4">
            {activity.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">No activity yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {activity.map((ev) => (
                  <li key={ev.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                    <span className="text-ink">{ev.text}</span>
                    <span className="shrink-0 tabular-nums text-muted">{ev.at}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}
