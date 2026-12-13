import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Wallet } from '@phosphor-icons/react'
import { useSettings } from '../../hooks/useSettings'
import { parseAmountToPaise } from '../../lib/money'
import { Card, SectionLabel } from '../ui/Card'
import { inputClass } from '../ui/Input'
import { cn } from '../../lib/cn'

export function MoneySettingsCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const money = settings.money
  const [budgetText, setBudgetText] = useState('')

  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>{t('money.settingsSection')}</SectionLabel>
        <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('money.title')}</h2>
      </div>
      <div className="space-y-3 px-4 py-3">
        <label className="block">
          <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('money.currency')}</span>
          <input
            value={money.currency}
            onChange={(event) =>
              void updateSettings({ money: { ...money, currency: event.target.value.toUpperCase().slice(0, 3) } })
            }
            maxLength={3}
            className={inputClass('h-11 uppercase')}
          />
        </label>

        <div>
          <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('money.monthlyBudget')}</span>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              const paise = parseAmountToPaise(budgetText)
              if (paise != null) {
                void updateSettings({ money: { ...money, monthlyBudgetPaise: paise } })
                setBudgetText('')
              }
            }}
            className="flex gap-2"
          >
            <input
              value={budgetText}
              onChange={(event) => setBudgetText(event.target.value)}
              inputMode="decimal"
              placeholder={money.monthlyBudgetPaise != null ? String(money.monthlyBudgetPaise / 100) : '—'}
              className={inputClass('h-11 min-w-0 flex-1')}
            />
            <button type="submit" className="min-h-[44px] rounded-full border border-line px-3 label-text text-ink focus-ring">
              {t('common.save')}
            </button>
          </form>
          {money.monthlyBudgetPaise != null && (
            <button
              type="button"
              onClick={() => void updateSettings({ money: { ...money, monthlyBudgetPaise: null } })}
              className="mt-1 min-h-[36px] label-text text-muted hover:text-danger focus-ring"
            >
              {t('money.clearBudget')}
            </button>
          )}
        </div>

        <div className="flex min-h-[44px] items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 label-text text-ink">
            <Wallet size={14} /> {t('money.hideAmounts')}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={money.hideAmounts}
            aria-label={t('money.hideAmounts')}
            onClick={() => void updateSettings({ money: { ...money, hideAmounts: !money.hideAmounts } })}
            className={cn(
              'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
              money.hideAmounts ? 'bg-accent' : 'bg-line'
            )}
          >
            <span className={cn('block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform', money.hideAmounts ? 'translate-x-[24px]' : 'translate-x-0.5')} />
          </button>
        </div>
      </div>
    </Card>
  )
}
