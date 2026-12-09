import { useEffect, useState, type FormEvent } from 'react'
import { ShieldWarning } from '@phosphor-icons/react'
import type { Account, AccountStatus } from '../../types'
import { addAccount, updateAccount, type AccountInput } from './db'
import { detectSecret } from './accounts'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Input, inputClass } from '../../components/ui/Input'

const STATUS_OPTIONS: Array<{ value: AccountStatus; label: string }> = [
  { value: 'available', label: 'Available' },
  { value: 'limit', label: 'Limit reached' },
  { value: 'resetting', label: 'Resetting' }
]

interface AccountFormProps {
  open: boolean
  account: Account | null
  onClose: () => void
}

function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}`
}

export function AccountForm({ open, account, onClose }: AccountFormProps) {
  const [tool, setTool] = useState('')
  const [label, setLabel] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [plan, setPlan] = useState('')
  const [status, setStatus] = useState<AccountStatus>('available')
  const [resetAt, setResetAt] = useState('')
  const [lastUsedAt, setLastUsedAt] = useState('')
  const [notes, setNotes] = useState('')
  const [hideEmail, setHideEmail] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setTool(account?.tool ?? '')
    setLabel(account?.label ?? '')
    setIdentifier(account?.identifier ?? '')
    setPlan(account?.plan ?? '')
    setStatus(account?.status ?? 'available')
    setResetAt(toLocalInput(account?.resetAt ?? null))
    setLastUsedAt(account?.lastUsedAt ?? '')
    setNotes(account?.notes ?? '')
    setHideEmail(account?.hideEmail ?? true)
    setError('')
    setBusy(false)
  }, [open, account])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const trimmedTool = tool.trim()
    if (!trimmedTool) {
      setError('Tool ka naam likho (jaise ChatGPT, Claude, Cursor).')
      return
    }
    const secret = detectSecret([identifier, notes, plan, label, tool])
    if (secret) {
      setError(secret)
      return
    }
    const input: AccountInput = {
      tool: trimmedTool,
      label: label.trim() || trimmedTool,
      identifier: identifier.trim(),
      plan: plan.trim(),
      status,
      resetAt: resetAt ? new Date(resetAt).toISOString() : null,
      lastUsedAt: lastUsedAt || null,
      notes: notes.trim(),
      hideEmail
    }
    setBusy(true)
    try {
      if (account) await updateAccount(account.id, input)
      else await addAccount(input)
      onClose()
    } catch {
      setError('Save nahi ho paya. Dobara koshish karo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={account ? 'Account edit' : 'Naya account'} subtitle={account?.tool}>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-start gap-2 rounded-[2px] border border-accent/30 bg-accent/[0.06] px-3 py-2.5">
          <ShieldWarning size={15} className="mt-0.5 shrink-0 text-accent" />
          <p className="text-[11px] leading-relaxed text-ink">
            Sirf tool ka hisaab. Password, API key ya token kabhi yahan nahi daalna — Tarteeb unhe save nahi karta.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">Tool</span>
            <Input
              value={tool}
              onChange={(event) => setTool(event.target.value)}
              placeholder="ChatGPT"
              maxLength={80}
              aria-label="Tool name"
              required
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">Label</span>
            <Input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Personal"
              maxLength={80}
              aria-label="Account label"
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">Email / username</span>
          <Input
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder="name@example.com"
            maxLength={160}
            aria-label="Account email or username"
            autoComplete="off"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">Plan</span>
            <Input
              value={plan}
              onChange={(event) => setPlan(event.target.value)}
              placeholder="Free / Plus"
              maxLength={80}
              aria-label="Plan"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">Last used</span>
            <input
              type="date"
              value={lastUsedAt}
              onChange={(event) => setLastUsedAt(event.target.value)}
              className={inputClass()}
              aria-label="Last used date"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">Status</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as AccountStatus)}
              className={inputClass()}
              aria-label="Account status"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">Reset at</span>
            <input
              type="datetime-local"
              value={resetAt}
              onChange={(event) => setResetAt(event.target.value)}
              className={inputClass()}
              aria-label="Reset date and time"
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">Notes</span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Kis kaam ke liye… (koi secret nahi)"
            aria-label="Account notes"
            className="w-full rounded-[2px] border border-field-line bg-field px-3 py-2.5 text-[16px] text-ink placeholder:text-muted focus-ring sm:text-[15px]"
          />
        </label>

        <label className="flex items-center gap-2 text-[12px] text-ink">
          <input
            type="checkbox"
            checked={hideEmail}
            onChange={(event) => setHideEmail(event.target.checked)}
            className="h-4 w-4 accent-accent"
          />
          Email ko list me chhupao (tap karke dekh sakte ho)
        </label>

        {error && (
          <p role="alert" className="rounded-[2px] border border-danger/35 bg-danger/[0.06] px-3 py-2 text-[12px] text-danger">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Save ho raha…' : account ? 'Save changes' : 'Account add karo'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

