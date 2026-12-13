import { useEffect, useMemo, useState } from 'react'
import { EmptyState } from '../components/ui/EmptyState'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { CaretLeft, CaretRight, DownloadSimple, Eye, EyeClosed, Pause, Play, Plus, Trash } from '@phosphor-icons/react'
import { db } from '../db/db'
import {
  addMoneyCategory,
  archiveMoneyCategory,
  addMoneyEntry,
  addMoneyTemplate,
  deleteMoneyEntry,
  deleteMoneyTemplate,
  ensureMoneyCategories,
  generateDueTemplateEntries,
  renameMoneyCategory,
  updateMoneyTemplate
} from '../db/actions'
import { useSettings } from '../hooks/useSettings'
import { todayKey } from '../lib/dates'
import {
  entriesToCsv,
  formatMoney,
  maskedAmount,
  monthSummary,
  parseAmountToPaise
} from '../lib/money'
import { pushUndo } from '../lib/undoService'
import { cn } from '../lib/cn'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { inputClass } from '../components/ui/Input'

function monthKeyOf(date: string): string {
  return date.slice(0, 7)
}

function shiftMonthKey(key: string, delta: number): string {
  const [year, month] = key.split('-').map(Number)
  const d = new Date(year, month - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function MoneyPage() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const today = todayKey()
  const [month, setMonth] = useState(monthKeyOf(today))
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [type, setType] = useState<'expense' | 'income'>('expense')
  const [categoryId, setCategoryId] = useState<number | null>(null)
  const [eyeOverride, setEyeOverride] = useState<boolean | null>(null)
  const [manageOpen, setManageOpen] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [tmplAmount, setTmplAmount] = useState('')
  const [tmplNote, setTmplNote] = useState('')
  const [tmplCadence, setTmplCadence] = useState<'weekly' | 'monthly'>('monthly')

  const categoriesQuery = useLiveQuery(() => db.moneyCategories.toArray(), [])
  // Only the visible month is read through the date index; a long money
  // history never lands in memory for a normal view.
  const entriesQuery = useLiveQuery(
    () =>
      db.moneyEntries
        .where('date')
        .between(`${month}-01`, `${month}-31`, true, true)
        .toArray(),
    [month]
  )
  const recentQuery = useLiveQuery(
    () => db.moneyEntries.orderBy('date').reverse().limit(200).toArray(),
    []
  )
  const templatesQuery = useLiveQuery(() => db.moneyTemplates.toArray(), [])
  const categories = useMemo(() => categoriesQuery ?? [], [categoriesQuery])
  const entries = useMemo(() => entriesQuery ?? [], [entriesQuery])
  const recent = useMemo(() => recentQuery ?? [], [recentQuery])
  const templates = useMemo(() => templatesQuery ?? [], [templatesQuery])

  // Seed default categories once (writes cannot happen inside a live query).
  useEffect(() => {
    void ensureMoneyCategories()
  }, [])

  const activeCategories = categories.filter((c) => !c.archived)
  const effectiveCategoryId =
    categoryId ?? settings.money.lastCategoryId ?? activeCategories[0]?.id ?? null

  const summary = useMemo(
    () => monthSummary(entries, categories, month, settings.money.monthlyBudgetPaise),
    [entries, categories, month, settings.money.monthlyBudgetPaise]
  )

  const monthEntries = entries
    .filter((entry) => entry.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date))

  const grouped = useMemo(() => {
    const map = new Map<string, typeof monthEntries>()
    for (const entry of monthEntries) {
      const list = map.get(entry.date) ?? []
      list.push(entry)
      map.set(entry.date, list)
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [monthEntries])

  const recentNotes = useMemo(() => {
    const seen = new Set<string>()
    const notes: string[] = []
    for (const entry of [...recent].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
      const note = entry.note.trim()
      if (note && !seen.has(note)) {
        seen.add(note)
        notes.push(note)
        if (notes.length >= 5) break
      }
    }
    return notes
  }, [recent])

  useEffect(() => {
    void generateDueTemplateEntries(today).then((created) => {
      if (created.length > 0) {
        pushUndo({
          label: t('money.repeatAdded', { count: created.length }),
          items: [],
          subtasks: [],
          createdIds: [],
          moneyCreatedIds: created.map((c) => c.id!)
        })
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const hideAmounts = eyeOverride ?? settings.money.hideAmounts
  const money = (paise: number) => (hideAmounts ? maskedAmount() : formatMoney(paise, settings.money.currency))

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const paise = parseAmountToPaise(amount)
    if (paise == null || paise <= 0 || effectiveCategoryId == null) return
    await addMoneyEntry({
      amountPaise: paise,
      type,
      categoryId: effectiveCategoryId,
      date: today,
      note: note.trim(),
      templateId: null,
      occurrenceDate: null
    })
    void updateSettings({ money: { ...settings.money, lastCategoryId: effectiveCategoryId } })
    setAmount('')
    setNote('')
  }

  async function remove(entryId: number) {
    const row = await deleteMoneyEntry(entryId)
    if (row) {
      pushUndo({
        label: row.note || t('money.entry'),
        items: [],
        subtasks: [],
        createdIds: [],
        moneyEntries: [row]
      })
    }
  }

  function exportCsv() {
    const csv = entriesToCsv(monthEntries, (id) => categories.find((c) => c.id === id)?.name ?? String(id))
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `tarteeb-money-${month}.csv`
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  async function saveTemplate() {
    const paise = parseAmountToPaise(tmplAmount)
    if (paise == null || effectiveCategoryId == null) return
    await addMoneyTemplate({
      amountPaise: paise,
      type,
      categoryId: effectiveCategoryId,
      note: tmplNote.trim(),
      cadence: tmplCadence,
      startDate: today,
      paused: false
    })
    setTmplAmount('')
    setTmplNote('')
    setTemplatesOpen(false)
  }

  const budgetPct = summary.budgetShare != null ? Math.round(summary.budgetShare * 100) : null
  const budgetAmber = budgetPct != null && budgetPct >= 80 && budgetPct < 100

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <SectionLabel>{t('money.section')}</SectionLabel>
          <h1 className="mt-1 font-display text-[1.5rem] leading-tight">{t('money.title')}</h1>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setEyeOverride(!hideAmounts)} aria-label={hideAmounts ? t('money.show') : t('money.hide')} className="grid h-11 w-11 place-items-center rounded-full border border-line text-muted hover:text-ink focus-ring">
            {hideAmounts ? <Eye size={16} /> : <EyeClosed size={16} />}
          </button>
          <button type="button" onClick={() => setManageOpen(true)} className="min-h-[44px] rounded-full border border-line px-3 label-text text-muted hover:text-ink focus-ring">
            {t('money.categories')}
          </button>
        </div>
      </div>

      {/* Summary */}
      <Card>
        <div className="flex items-center justify-between gap-2 px-4 pt-4">
          <button type="button" onClick={() => setMonth(shiftMonthKey(month, -1))} aria-label={t('timeline.prevMonth')} className="grid h-11 w-11 place-items-center rounded-full border border-line text-muted hover:text-ink focus-ring">
            <CaretLeft size={16} />
          </button>
          <p className="label-text font-semibold uppercase tracking-label text-ink">{month}</p>
          <button type="button" onClick={() => setMonth(shiftMonthKey(month, 1))} aria-label={t('timeline.nextMonth')} className="grid h-11 w-11 place-items-center rounded-full border border-line text-muted hover:text-ink focus-ring">
            <CaretRight size={16} />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2 px-4 py-3 text-center">
          <div>
            <p className="label-text text-muted">{t('money.spent')}</p>
            <p className="text-sm font-semibold tabular-nums text-ink">{money(summary.expensePaise)}</p>
          </div>
          <div>
            <p className="label-text text-muted">{t('money.income')}</p>
            <p className="text-sm font-semibold tabular-nums text-success">{money(summary.incomePaise)}</p>
          </div>
          <div>
            <p className="label-text text-muted">{t('money.balance')}</p>
            <p className="text-sm font-semibold tabular-nums text-ink">{money(summary.balancePaise)}</p>
          </div>
        </div>
        {budgetPct != null && (
          <div className="border-t border-line px-4 py-2">
            <div className="flex items-center justify-between label-text">
              <span className="text-muted">{t('money.budgetLeft')}</span>
              <span className={budgetAmber ? 'text-accent-text' : 'text-muted'}>{budgetPct}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
              <div className={cn('h-full rounded-full', budgetAmber ? 'bg-accent' : 'bg-success')} style={{ width: `${Math.min(100, budgetPct)}%` }} />
            </div>
          </div>
        )}
        <p className="border-t border-line px-4 py-2 label-text text-muted">
          {t('money.dailyAverage', { amount: money(summary.dailyAveragePaise) })}
        </p>
      </Card>

      {/* Add entry */}
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('money.addEntry')}</SectionLabel>
        </div>
        <form onSubmit={submit} className="space-y-3 px-4 py-3">
          <div className="flex gap-1.5" role="group" aria-label={t('money.type')}>
            {(['expense', 'income'] as const).map((entryType) => (
              <button key={entryType} type="button" onClick={() => setType(entryType)} aria-pressed={type === entryType} className={cn('min-h-[44px] flex-1 rounded-full border label-text font-medium focus-ring', type === entryType ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:border-accent/50')}>
                {entryType === 'expense' ? t('money.expense') : t('money.incomeType')}
              </button>
            ))}
          </div>
          <input
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            inputMode="decimal"
            placeholder="₹0"
            aria-label={t('money.amount')}
            className="h-14 w-full rounded-xs border border-field-line bg-field px-4 font-display text-xl tabular-nums text-ink focus-ring"
          />
          <div className="flex flex-wrap gap-1.5">
            {activeCategories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => setCategoryId(category.id ?? null)}
                aria-pressed={effectiveCategoryId === category.id}
                className={cn('min-h-[44px] rounded-full border px-3 label-text focus-ring', effectiveCategoryId === category.id ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:border-accent/50')}
              >
                {category.name}
              </button>
            ))}
          </div>
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t('money.note')}
            maxLength={200}
            className={inputClass('h-11')}
          />
          {recentNotes.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {recentNotes.map((recent) => (
                <button key={recent} type="button" onClick={() => setNote(recent)} className="min-h-[36px] rounded-full border border-line px-2.5 label-text text-muted hover:text-ink focus-ring">
                  {recent}
                </button>
              ))}
            </div>
          )}
          <Button type="submit" className="w-full" disabled={!amount.trim() || parseAmountToPaise(amount) == null}>
            <Plus size={14} weight="bold" /> {t('money.add')}
          </Button>
        </form>
      </Card>

      {/* Entries */}
      <div className="space-y-2">
        {grouped.length === 0 ? (
          <Card><EmptyState kind="money" /></Card>
        ) : (
          grouped.map(([date, dayEntries]) => (
            <div key={date}>
              <p className="mb-1 label-text font-semibold uppercase tracking-label text-label">{date}</p>
              <Card>
                <ul className="divide-y divide-line">
                  {dayEntries.map((entry) => (
                    <li key={entry.id} className="flex items-center gap-2 px-3 py-2">
                      <span className={cn('label-text tabular-nums', entry.type === 'income' ? 'text-success' : 'text-ink')}>
                        {entry.type === 'income' ? '+' : '−'}{hideAmounts ? maskedAmount() : formatMoney(entry.amountPaise, settings.money.currency)}
                      </span>
                      <span className="min-w-0 flex-1 truncate label-text text-muted">
                        {categories.find((c) => c.id === entry.categoryId)?.name ?? ''}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </span>
                      <button type="button" onClick={() => void remove(entry.id!)} aria-label={t('common.delete')} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:text-danger focus-ring">
                        <Trash size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          ))
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" onClick={exportCsv}>
          <DownloadSimple size={14} /> {t('money.exportCsv')}
        </Button>
        <Button variant="ghost" onClick={() => setTemplatesOpen(true)}>
          {t('money.repeat')}
        </Button>
      </div>

      {/* Categories manage */}
      <Modal open={manageOpen} onClose={() => setManageOpen(false)} title={t('money.categories')}>
        <div className="space-y-3">
          <ul className="divide-y divide-line">
            {categories.map((category) => (
              <li key={category.id} className="flex min-h-[44px] items-center gap-2 py-1.5">
                <input
                  defaultValue={category.name}
                  onBlur={(event) => { if (event.target.value.trim()) void renameMoneyCategory(category.id!, event.target.value) }}
                  className="h-10 min-w-0 flex-1 rounded-xs border border-field-line bg-field px-2 label-text text-ink focus-ring"
                />
                <button type="button" onClick={() => void archiveMoneyCategory(category.id!)} className="min-h-[44px] px-2 label-text text-muted hover:text-danger focus-ring">
                  {t('money.archive')}
                </button>
              </li>
            ))}
          </ul>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (!newCategory.trim()) return
              void addMoneyCategory(newCategory).then(() => setNewCategory(''))
            }}
            className="flex gap-2"
          >
            <input value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder={t('money.newCategory')} className={inputClass('h-11 min-w-0 flex-1')} />
            <Button type="submit" disabled={!newCategory.trim()}>{t('common.add')}</Button>
          </form>
        </div>
      </Modal>

      {/* Templates */}
      <Modal open={templatesOpen} onClose={() => setTemplatesOpen(false)} title={t('money.repeat')}>
        <div className="space-y-3">
          <ul className="divide-y divide-line">
            {templates.length === 0 ? (
              <li className="py-3 label-text text-muted">{t('money.noTemplates')}</li>
            ) : (
              templates.map((template) => (
                <li key={template.id} className="flex min-h-[44px] items-center gap-2 py-1.5">
                  <span className="min-w-0 flex-1 truncate label-text text-ink">
                    {template.note || categories.find((c) => c.id === template.categoryId)?.name} · {money(template.amountPaise)} · {template.cadence}
                  </span>
                  <button type="button" onClick={() => void updateMoneyTemplate(template.id!, { paused: !template.paused })} aria-label={template.paused ? t('money.resume') : t('money.pause')} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:text-ink focus-ring">
                    {template.paused ? <Play size={14} /> : <Pause size={14} />}
                  </button>
                  <button type="button" onClick={() => void deleteMoneyTemplate(template.id!)} aria-label={t('common.delete')} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:text-danger focus-ring">
                    <Trash size={14} />
                  </button>
                </li>
              ))
            )}
          </ul>
          <div className="flex gap-1.5">
            {(['weekly', 'monthly'] as const).map((cadence) => (
              <button key={cadence} type="button" onClick={() => setTmplCadence(cadence)} aria-pressed={tmplCadence === cadence} className={cn('min-h-[44px] rounded-full border px-3 label-text focus-ring', tmplCadence === cadence ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted')}>
                {cadence === 'weekly' ? t('money.weekly') : t('money.monthly')}
              </button>
            ))}
          </div>
          <input value={tmplAmount} onChange={(event) => setTmplAmount(event.target.value)} inputMode="decimal" placeholder="₹0" className={inputClass('h-11')} />
          <input value={tmplNote} onChange={(event) => setTmplNote(event.target.value)} placeholder={t('money.note')} className={inputClass('h-11')} />
          <Button className="w-full" disabled={!tmplAmount.trim()} onClick={() => void saveTemplate()}>
            {t('money.addRepeat')}
          </Button>
        </div>
      </Modal>
    </div>
  )
}
