import { useTranslation } from 'react-i18next'
import { MoonStars } from '@phosphor-icons/react'
import { Card } from '../../components/ui/Card'
import { useNamazWeek } from './useNamazLogs'
import { PRAYER_LABELS } from './prayer'

export function NamazWeekSection({ days, today }: { days: string[]; today: string }) {
  const { t } = useTranslation()
  const week = useNamazWeek(days, today)

  return (
    <Card>
      <div className="px-4 pt-4">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 bg-accent" aria-hidden="true" />
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-ink">{t('namaz.section')}</p>
        </div>
        <h2 className="mt-2 font-display text-[19px] leading-tight">{t('namaz.weekHeading')}</h2>
      </div>

      {!week ? (
        <p className="px-4 py-8 text-center text-sm text-muted">{t('namaz.weekLoading')}</p>
      ) : week.marked === 0 ? (
        <div className="px-4 py-8 text-center">
          <MoonStars size={22} className="mx-auto text-line" />
          <p className="mt-2 text-sm text-muted">{t('namaz.weekEmpty')}</p>
          <p className="mt-0.5 text-[11px] text-muted">{t('namaz.weekEmptyHint')}</p>
        </div>
      ) : (
        <>
          <div className="mt-4 flex items-end justify-between gap-3 px-4">
            <p className="font-display text-[30px] leading-none">
              {week.marked} <span className="text-[16px] font-normal text-muted">/ {week.total}</span>
            </p>
            <p className="text-[11px] text-muted">{t('namaz.streak', { count: week.streak })}</p>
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
            <span>{t('namaz.statOnTime')} <span className="text-ink">{week.ontime}</span></span>
            <span>{t('namaz.statJamaat')} <span className="text-ink">{week.jamaat}</span></span>
            <span>{t('namaz.statQaza')} <span className="text-ink">{week.qaza}</span></span>
            {week.mostMissed && (
              <span>
                {t('namaz.mostMissed', { prayer: PRAYER_LABELS[week.mostMissed] })}
              </span>
            )}
          </div>
        </>
      )}
    </Card>
  )
}
