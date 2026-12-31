import { useState } from 'react'
import { Copy, Plus, SignOut, Users } from '@phosphor-icons/react'
import { useAuth } from '../hooks/useAuth'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'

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
        <div className="p-6 text-center text-xs text-muted">
          {tab === 'tasks' && 'Shared List — ready for Phase 2.'}
          {tab === 'focus' && 'Co-Focus Room — ready for Phase 3.'}
          {tab === 'habits' && 'Shared Habits — ready for Phase 4.'}
          {tab === 'activity' && 'Activity Timeline — ready for Phase 5.'}
        </div>
      </Card>
    </div>
  )
}
