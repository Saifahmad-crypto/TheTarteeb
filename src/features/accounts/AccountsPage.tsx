import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowClockwise,
  CheckCircle,
  ClockCountdown,
  Eye,
  EyeSlash,
  Plus,
  ShieldWarning,
  Trash
} from '@phosphor-icons/react'
import type { Account, AccountStatus } from '../../types'
import { cn } from '../../lib/cn'
import { formatShort } from '../../lib/dates'
import { Card, SectionLabel } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { deleteAccount, updateAccount, useAccounts } from './db'
import { maskIdentifier, resetLabel } from './accounts'
import { AccountForm } from './AccountForm'

const STATUS_META: Record<AccountStatus, { labelKey: string; className: string }> = {
  available: { labelKey: 'accounts.status.available', className: 'border-success/35 bg-success/[0.07] text-success' },
  limit: { labelKey: 'accounts.status.limit', className: 'border-accent/40 bg-accent-soft text-accent-text' },
  resetting: { labelKey: 'accounts.status.resetting', className: 'border-line bg-surface-2 text-muted' }
}

function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return now
}

function AccountRow({
  account,
  now,
  onEdit,
  onDelete,
  onStatus
}: {
  account: Account
  now: Date
  onEdit: () => void
  onDelete: () => void
  onStatus: (status: AccountStatus) => void
}) {
  const { t } = useTranslation()
  const [revealed, setRevealed] = useState(false)
  const reset = resetLabel(account.resetAt, now)
  const meta = STATUS_META[account.status]
  const identifier = revealed ? account.identifier : maskIdentifier(account.identifier)

  return (
    <li className="px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-medium text-ink">{account.tool}</p>
          {account.label && account.label !== account.tool && (
            <p className="truncate text-[11px] text-muted">{account.label}</p>
          )}
        </div>
        <span className={cn('shrink-0 rounded-[2px] border px-2 py-1 text-[10px] uppercase tracking-[0.1em]', meta.className)}>
          {t(meta.labelKey)}
        </span>
      </div>

      {account.identifier && (
        <div className="mt-1.5 flex items-center gap-1.5">
          <span className="truncate text-[12px] text-ink/85">{identifier}</span>
          {account.hideEmail && account.identifier && (
            <button
              type="button"
              onClick={() => setRevealed((value) => !value)}
              aria-label={revealed ? t('accounts.hideEmail') : t('accounts.revealEmail')}
              className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
            >
              {revealed ? <EyeSlash size={13} /> : <Eye size={13} />}
            </button>
          )}
        </div>
      )}

      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
        {account.plan && <span>{account.plan}</span>}
        {reset && (
          <span className={cn('inline-flex items-center gap-1', account.status !== 'available' && 'text-accent-text')}>
            <ClockCountdown size={11} /> {reset}
          </span>
        )}
        {account.lastUsedAt && <span>{t('accounts.lastUsed', { date: formatShort(account.lastUsedAt) })}</span>}
      </div>

      {account.notes && (
        <p className="selectable mt-1.5 rounded-[2px] bg-field/70 px-2 py-1.5 text-[11px] leading-relaxed text-muted">
          {account.notes}
        </p>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onStatus('available')}
          className={cn(
            'inline-flex h-7 items-center gap-1 rounded-[2px] border px-2 text-[10px] transition-colors focus-ring',
            account.status === 'available'
              ? 'border-success/40 bg-success/[0.07] text-success'
              : 'border-line text-muted hover:border-success/40 hover:text-success'
          )}
        >
          <CheckCircle size={11} /> {t('accounts.status.available')}
        </button>
        <button
          type="button"
          onClick={() => onStatus('limit')}
          className={cn(
            'inline-flex h-7 items-center gap-1 rounded-[2px] border px-2 text-[10px] transition-colors focus-ring',
            account.status === 'limit'
              ? 'border-accent/40 bg-accent-soft text-accent-text'
              : 'border-line text-muted hover:border-accent/40 hover:text-accent-text'
          )}
        >
          <ShieldWarning size={11} /> {t('accounts.status.limitShort')}
        </button>
        <button
          type="button"
          onClick={() => onStatus('resetting')}
          className={cn(
            'inline-flex h-7 items-center gap-1 rounded-[2px] border px-2 text-[10px] transition-colors focus-ring',
            account.status === 'resetting'
              ? 'border-accent/40 bg-accent-soft text-accent-text'
              : 'border-line text-muted hover:border-accent/40 hover:text-accent-text'
          )}
        >
          <ArrowClockwise size={11} /> {t('accounts.status.resetting')}
        </button>
        <button
          type="button"
          onClick={onEdit}
          className="ml-auto inline-flex h-7 items-center rounded-[2px] border border-line px-2 text-[10px] text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring"
        >
          {t('accounts.edit')}
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={t('accounts.deleteAria', { tool: account.tool })}
          className="grid h-7 w-7 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-danger/40 hover:text-danger focus-ring"
        >
          <Trash size={12} />
        </button>
      </div>
    </li>
  )
}

export function AccountsPage() {
  const { t } = useTranslation()
  const accounts = useAccounts()
  const now = useNow()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Account | null>(null)

  const counts = useMemo(() => {
    const list = accounts ?? []
    return {
      total: list.length,
      available: list.filter((account) => account.status === 'available').length,
      blocked: list.filter((account) => account.status !== 'available').length
    }
  }, [accounts])

  function openNew() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(account: Account) {
    setEditing(account)
    setFormOpen(true)
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('accounts.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[20px] leading-tight">{t('accounts.heading')}</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{t('accounts.body')}</p>
        </div>

        <div className="mt-4 grid grid-cols-3 divide-x divide-line border-y border-line text-center">
          <div className="px-2 py-3">
            <p className="font-display text-lg text-ink">{counts.total}</p>
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{t('accounts.total')}</p>
          </div>
          <div className="px-2 py-3">
            <p className="font-display text-lg text-success">{counts.available}</p>
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{t('accounts.available')}</p>
          </div>
          <div className="px-2 py-3">
            <p className="font-display text-lg text-accent-text">{counts.blocked}</p>
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{t('accounts.blocked')}</p>
          </div>
        </div>

        <div className="flex items-start gap-2 px-4 py-3">
          <ShieldWarning size={15} className="mt-0.5 shrink-0 text-accent-text" />
          <p className="text-[11px] leading-relaxed text-muted">{t('accounts.privacyNotice')}</p>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>{t('accounts.listSection')}</SectionLabel>
            <h2 className="mt-2 font-display text-[19px] leading-tight">{t('accounts.listHeading')}</h2>
          </div>
          <Button size="sm" onClick={openNew}>
            <Plus size={14} /> {t('accounts.add')}
          </Button>
        </div>

        {accounts === undefined ? (
          <p className="px-4 py-8 text-center text-sm text-muted">{t('accounts.loading')}</p>
        ) : accounts.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm text-muted">{t('accounts.empty')}</p>
            <p className="mt-1 text-[11px] text-muted">{t('accounts.emptyHint')}</p>
            <Button variant="ghost" size="sm" className="mt-3" onClick={openNew}>
              <Plus size={14} /> {t('accounts.firstAccount')}
            </Button>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {accounts.map((account) => (
              <AccountRow
                key={account.id}
                account={account}
                now={now}
                onEdit={() => openEdit(account)}
                onDelete={() => setPendingDelete(account)}
                onStatus={(status) => void updateAccount(account.id, { status })}
              />
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <div className="px-4 py-3">
          <p className="text-[11px] leading-relaxed text-muted">{t('accounts.backupNote')}</p>
        </div>
      </Card>

      <AccountForm open={formOpen} account={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={pendingDelete != null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void deleteAccount(pendingDelete.id)
          setPendingDelete(null)
        }}
        title={t('accounts.confirm.title')}
        body={<>{t('accounts.confirm.body', { tool: pendingDelete?.tool ?? '' })}</>}
        confirmLabel={t('accounts.confirm.button')}
        tone="danger"
      />
    </div>
  )
}
