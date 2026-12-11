import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ShieldWarning } from '@phosphor-icons/react'
import type { Account, AccountStatus } from '../../types'
import { addAccount, updateAccount, type AccountInput } from './db'
import { detectSecret } from './accounts'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Input, inputClass } from '../../components/ui/Input'

const STATUS_OPTIONS: Array<{ value: AccountStatus; labelKey: string }> = [
  { value: 'available', labelKey: 'accounts.status.available' },
  { value: 'limit', labelKey: 'accounts.status.limit' },
  { value: 'resetting', labelKey: 'accounts.status.resetting' }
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
  const { t } = useTranslation()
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
      setError(t('accounts.form.errorTool'))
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
      setError(t('accounts.form.errorSave'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={account ? t('accounts.form.editTitle') : t('accounts.form.newTitle')}
      subtitle={account?.tool}
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-start gap-2 rounded-[2px] border border-accent/30 bg-accent/[0.06] px-3 py-2.5">
          <ShieldWarning size={15} className="mt-0.5 shrink-0 text-accent-text" />
          <p className="text-[11px] leading-relaxed text-ink">{t('accounts.form.warning')}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">{t('accounts.form.tool')}</span>
            <Input
              value={tool}
              onChange={(event) => setTool(event.target.value)}
              placeholder={t('accounts.form.toolPlaceholder')}
              maxLength={80}
              aria-label={t('accounts.form.toolAria')}
              required
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">{t('accounts.form.label')}</span>
            <Input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder={t('accounts.form.labelPlaceholder')}
              maxLength={80}
              aria-label={t('accounts.form.labelAria')}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">{t('accounts.form.email')}</span>
          <Input
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder={t('accounts.form.emailPlaceholder')}
            maxLength={160}
            aria-label={t('accounts.form.emailAria')}
            autoComplete="off"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">{t('accounts.form.plan')}</span>
            <Input
              value={plan}
              onChange={(event) => setPlan(event.target.value)}
              placeholder={t('accounts.form.planPlaceholder')}
              maxLength={80}
              aria-label={t('accounts.form.planAria')}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">{t('accounts.form.lastUsed')}</span>
            <input
              type="date"
              value={lastUsedAt}
              onChange={(event) => setLastUsedAt(event.target.value)}
              className={inputClass()}
              aria-label={t('accounts.form.lastUsedAria')}
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">{t('accounts.form.status')}</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as AccountStatus)}
              className={inputClass()}
              aria-label={t('accounts.form.statusAria')}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">{t('accounts.form.reset')}</span>
            <input
              type="datetime-local"
              value={resetAt}
              onChange={(event) => setResetAt(event.target.value)}
              className={inputClass()}
              aria-label={t('accounts.form.resetAria')}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[10px] uppercase tracking-[0.16em] text-muted">{t('accounts.form.notes')}</span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            maxLength={1000}
            placeholder={t('accounts.form.notesPlaceholder')}
            aria-label={t('accounts.form.notesAria')}
            className="w-full rounded-[2px] border border-field-line bg-field px-3 py-2.5 text-[16px] text-ink placeholder:text-placeholder focus-ring sm:text-[15px]"
          />
        </label>

        <label className="flex items-center gap-2 text-[12px] text-ink">
          <input
            type="checkbox"
            checked={hideEmail}
            onChange={(event) => setHideEmail(event.target.checked)}
            className="h-4 w-4 accent-accent"
          />
          {t('accounts.form.hideEmail')}
        </label>

        {error && (
          <p role="alert" className="rounded-[2px] border border-danger/35 bg-danger/[0.06] px-3 py-2 text-[12px] text-danger">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t('accounts.form.cancel')}
          </Button>
          <Button type="submit" disabled={busy}>
            {busy
              ? t('common.saving')
              : account
                ? t('accounts.form.save')
                : t('accounts.form.add')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
