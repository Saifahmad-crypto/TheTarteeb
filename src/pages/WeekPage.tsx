import { useState } from 'react'
import {
  CaretLeft,
  CaretRight,
  ChartBar,
  Check,
  CheckCircle,
  Flame,
  PushPin,
  WarningCircle
} from '@phosphor-icons/react'
import { useSettings } from '../hooks/useSettings'
import { useWeeklyStats } from '../hooks/useWeeklyStats'
import { addDays, formatShort, todayKey } from '../lib/dates'
import {
  formatDelta,
  formatMinutes,
  formatRange,
  startOfWeek,
  weekdayLong
} from '../lib/stats'
import { cn } from '../lib/cn'
import { Card, SectionLabel } from '../components/ui/Card'
import { NamazWeekSection } from '../features/namaz/NamazWeekSection'
import { LocalNote } from './HomePage'

export function WeekPage() {
  const { settings } = useSettings()
  const [offset, setOffset] = useState(0)
  const base = startOfWeek(todayKey(), settings.weekStartsOn)
  const weekStart = addDays(base, offset * 7)
  const stats = useWeeklyStats(weekStart, settings)

  if (!stats) {
    return (
      <Card>
        <div className="px-4 py-10 text-center">
          <p className="text-sm text-muted">Hisaab lag raha hai…</p>
        </div>
      </Card>
    )
  }

  const hasFocus = stats.currentMinutes > 0
  const maxDay = Math.max(1, ...stats.daily.map((day) => day.minutes))

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-center justify-between gap-3 px-3 py-3">
          <button
            type="button"
            onClick={() => setOffset((value) => value - 1)}
            aria-label="Pichla hafta"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/40 hover:text-accent focus-ring"
          >
            <CaretLeft size={16} />
          </button>
          <div className="min-w-0 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
              {offset === 0 ? 'Is hafta' : offset === -1 ? 'Pichla hafta' : `${Math.abs(offset)} hafte pehle`}
            </p>
            <p className="mt-1 text-[13px] tabular-nums text-ink">
              {formatRange(stats.range.start, stats.range.end)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOffset((value) => Math.min(0, value + 1))}
            disabled={offset >= 0}
            aria-label="Agla hafta"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/40 hover:text-accent focus-ring disabled:opacity-30"
          >
            <CaretRight size={16} />
          </button>
        </div>
        {offset !== 0 && (
          <button
            type="button"
            onClick={() => setOffset(0)}
            className="w-full border-t border-line py-2 text-[11px] uppercase tracking-[0.14em] text-accent transition-colors hover:bg-accent-soft focus-ring"
          >
            Is hafte par wapas
          </button>
        )}
      </Card>

      <Card className="rounded-[6px]">
        <div className="px-4 pt-4">
          <SectionLabel>Hafte ka focus</SectionLabel>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <p className="font-display text-[38px] font-bold leading-none tracking-[-0.04em]">
              {formatMinutes(stats.currentMinutes)}
            </p>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] tabular-nums',
                stats.delta > 0
                  ? 'border-success/40 bg-success/[0.07] text-success'
                  : stats.delta < 0
                    ? 'border-danger/35 bg-danger/[0.06] text-danger'
                    : 'border-line text-muted'
              )}
            >
              {formatDelta(stats.delta)} <span className="text-[10px] opacity-70">pichle hafte se</span>
            </span>
          </div>
          <p className="mt-2 text-[11px] text-muted">
            {stats.previousMinutes > 0
              ? `Pichle hafte ${formatMinutes(stats.previousMinutes)} tha.`
              : 'Pichle hafte koi focus session nahi tha.'}
          </p>
        </div>

        {stats.focusProject && (
          <div className="mt-4 border-t border-line px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] text-ink">
                <PushPin size={12} weight="fill" className="shrink-0 text-accent" />
                <span className="truncate">{stats.focusProject.title}</span>
              </span>
              <span className="shrink-0 text-[11px] tabular-nums text-muted">
                {formatMinutes(stats.focusSplit.focus)}
              </span>
            </div>
            <div className="mt-2 flex h-2 overflow-hidden rounded-[1px] bg-surface-2">
              <span
                className="bg-accent"
                style={{
                  width: `${
                    stats.currentMinutes > 0
                      ? Math.round((stats.focusSplit.focus / stats.currentMinutes) * 100)
                      : 0
                  }%`
                }}
              />
              <span className="flex-1 bg-line" />
            </div>
            <p className="mt-1.5 text-[10px] text-muted">
              Focus project {formatMinutes(stats.focusSplit.focus)} · baaki {formatMinutes(stats.focusSplit.other)}
            </p>
          </div>
        )}
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>Roz ka focus</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Kaunsa din sabse strong?</h2>
        </div>
        {!hasFocus ? (
          <div className="px-4 py-8 text-center">
            <ChartBar size={22} className="mx-auto text-line" />
            <p className="mt-2 text-sm text-muted">Is hafte abhi koi focus nahi.</p>
            <p className="mt-0.5 text-[11px] text-muted">Focus tab se ek session shuru karo.</p>
          </div>
        ) : (
          <div className="px-3 pb-2 pt-4">
            <svg viewBox="0 0 340 150" className="h-auto w-full" role="img" aria-label="Roz ka focus time">
              {stats.daily.map((day, index) => {
                const barHeight = (day.minutes / maxDay) * 96
                const x = 12 + index * 46
                const y = 118 - barHeight
                const best = index === stats.bestIndex
                return (
                  <g key={day.key}>
                    <rect
                      x={x}
                      y={y}
                      width={26}
                      height={Math.max(2, barHeight)}
                      rx={1}
                      fill={best ? 'rgb(var(--accent))' : 'rgb(var(--muted))'}
                      opacity={best ? 1 : 0.22}
                    >
                      <title>
                        {weekdayLong(day.key)}: {formatMinutes(day.minutes)}
                      </title>
                    </rect>
                    {day.minutes > 0 && (
                      <text
                        x={x + 13}
                        y={y - 4}
                        textAnchor="middle"
                        fontSize={8}
                        fill={best ? 'rgb(var(--accent))' : 'rgb(var(--muted))'}
                      >
                        {day.minutes}
                      </text>
                    )}
                    <text
                      x={x + 13}
                      y={139}
                      textAnchor="middle"
                      fontSize={9}
                      fill={best ? 'rgb(var(--accent))' : 'rgb(var(--muted))'}
                      fontWeight={best ? 700 : 400}
                    >
                      {day.label}
                    </text>
                  </g>
                )
              })}
            </svg>
            <p className="px-1 pb-1 text-[10px] text-muted">Minutes · best din red me.</p>
          </div>
        )}
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>Category breakdown</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Waqt kahan gaya?</h2>
        </div>
        {!hasFocus ? (
          <div className="px-4 py-8 text-center text-sm text-muted">Data aane par yahan bars dikhenge.</div>
        ) : (
          <ul className="mt-4 space-y-3 px-4 pb-4">
            {stats.categories.map((category, index) => (
              <li key={category.category}>
                <div className="flex items-center justify-between gap-3 text-[12px]">
                  <span className="min-w-0 truncate text-ink">{category.category}</span>
                  <span className="shrink-0 tabular-nums text-muted">
                    {formatMinutes(category.minutes)} · {category.percent}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-[1px] bg-surface-2">
                  <div
                    className="h-full bg-accent"
                    style={{ width: `${category.percent}%`, opacity: index === 0 ? 1 : Math.max(0.45, 1 - index * 0.15) }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>Done kaam</SectionLabel>
            <h2 className="mt-2 font-display text-[19px] leading-tight">Is hafte ke ticks</h2>
          </div>
          <span className="font-display text-[26px] leading-none text-accent">{stats.doneCount}</span>
        </div>
        {stats.doneGroups.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <CheckCircle size={22} className="mx-auto text-line" />
            <p className="mt-2 text-sm text-muted">Is hafte kuch done nahi hua.</p>
            <p className="mt-0.5 text-[11px] text-muted">Aaj ke 3 me se ek tick karo.</p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-line border-t border-line">
            {stats.doneGroups.map((group) => (
              <div key={group.key} className="px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                  {weekdayLong(group.key)} · {formatShort(group.key)}
                </p>
                <ul className="mt-2 space-y-1.5">
                  {group.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-2 text-[13px] text-ink">
                      <Check size={12} weight="bold" className="shrink-0 text-success" />
                      <span className="min-w-0 truncate">{item.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      <NamazWeekSection days={stats.range.days} today={todayKey()} />

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>Habit streaks</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Roz ki chhoti jeet</h2>
        </div>
        {stats.habits.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted">Abhi koi habit nahi.</div>
        ) : (
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {stats.habits.map((habit) => (
              <li key={habit.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-[13px] text-ink">{habit.title}</p>
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 text-[11px] tabular-nums',
                      habit.streak > 0 ? 'text-accent' : 'text-muted'
                    )}
                  >
                    <Flame size={12} weight={habit.streak > 0 ? 'fill' : 'regular'} />
                    {habit.streak} din
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-[1px] bg-surface-2">
                    <div className="h-full bg-accent" style={{ width: `${habit.percent}%` }} />
                  </div>
                  <span className="w-[64px] shrink-0 text-right text-[10px] tabular-nums text-muted">
                    {habit.ticked}/7 · {habit.percent}%
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>Stuck projects</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Kahan dhool jam rahi hai?</h2>
        </div>
        {stats.stuck.length === 0 ? (
          <div className="px-4 py-7 text-center">
            <p className="flex items-center justify-center gap-1.5 text-[12px] text-success">
              <CheckCircle size={15} weight="fill" /> Koi project 7 din se atka nahi.
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {stats.stuck.map((project) => (
              <li key={project.id} className="flex items-center gap-2.5 px-4 py-3">
                <WarningCircle size={15} className="shrink-0 text-accent" />
                <p className="min-w-0 flex-1 truncate text-[13px] text-ink">{project.title}</p>
                <span className="shrink-0 text-[11px] tabular-nums text-danger">{project.days} din</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="border-accent/25 bg-accent-soft/60">
        <div className="px-4 py-4">
          <SectionLabel>Chhota summary</SectionLabel>
          <p className="mt-2 text-[13px] leading-relaxed text-ink">{stats.summary}</p>
          <p className="mt-2 text-[10px] uppercase tracking-[0.14em] text-muted">
            {settings.weekStartsOn === 1 ? 'Monday' : 'Sunday'} se shuru · rules-based, koi AI nahi
          </p>
        </div>
      </Card>

      <LocalNote />
    </div>
  )
}
