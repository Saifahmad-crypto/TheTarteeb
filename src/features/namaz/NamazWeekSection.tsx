import { MoonStars } from '@phosphor-icons/react'
import { Card } from '../../components/ui/Card'
import { useNamazWeek } from './useNamazLogs'
import { PRAYER_LABELS } from './prayer'

export function NamazWeekSection({ days, today }: { days: string[]; today: string }) {
  const week = useNamazWeek(days, today)

  return (
    <Card>
      <div className="px-4 pt-4">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 bg-accent" aria-hidden="true" />
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-ink">Namaz</p>
        </div>
        <h2 className="mt-2 font-display text-[19px] leading-tight">Panj waqt ka hisaab</h2>
      </div>

      {!week ? (
        <p className="px-4 py-8 text-center text-sm text-muted">Hisaab lag raha hai…</p>
      ) : week.marked === 0 ? (
        <div className="px-4 py-8 text-center">
          <MoonStars size={22} className="mx-auto text-line" />
          <p className="mt-2 text-sm text-muted">Is hafte abhi koi namaz mark nahi hui.</p>
          <p className="mt-0.5 text-[11px] text-muted">Namaz tab se ek tap me mark karo.</p>
        </div>
      ) : (
        <>
          <div className="mt-4 flex items-end justify-between gap-3 px-4">
            <p className="font-display text-[30px] leading-none">
              {week.marked} <span className="text-[16px] font-normal text-muted">/ {week.total}</span>
            </p>
            <p className="text-[11px] text-muted">{week.streak} din streak</p>
          </div>
          <div className="mt-2 px-4">
            <div className="h-2 overflow-hidden rounded-[1px] bg-surface-2">
              <div
                className="h-full bg-accent"
                style={{ width: `${week.total > 0 ? Math.round((week.marked / week.total) * 100) : 0}%` }}
              />
            </div>
          </div>
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {week.perPrayer.map((stat) => (
              <li key={stat.key} className="flex items-center gap-3 px-4 py-2.5">
                <span className="w-20 shrink-0 text-[12px] text-ink">{stat.label}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-[1px] bg-surface-2">
                  <div
                    className="h-full bg-accent"
                    style={{ width: `${stat.total > 0 ? Math.round((stat.marked / stat.total) * 100) : 0}%` }}
                  />
                </div>
                <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-muted">
                  {stat.marked}/{stat.total}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-4 py-3 text-[11px] text-muted">
            <span>On time <span className="text-ink">{week.ontime}</span></span>
            <span>Jamaat <span className="text-ink">{week.jamaat}</span></span>
            <span>Qaza <span className="text-ink">{week.qaza}</span></span>
            {week.mostMissed && (
              <span>
                Sabse zyada chhoota: <span className="text-ink">{PRAYER_LABELS[week.mostMissed]}</span>
              </span>
            )}
          </div>
        </>
      )}
    </Card>
  )
}
