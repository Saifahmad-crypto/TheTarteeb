import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Crosshair, MapPin, Minus, Plus } from '@phosphor-icons/react'
import type { CalculationMethodKey, NamazMadhab, NamazSettings, PrayerAdjustments } from '../../types'
import { useSettings } from '../../hooks/useSettings'
import { CALCULATION_METHODS, browserTimezone } from '../../lib/settings'
import { todayKey } from '../../lib/dates'
import { isDemoMode } from '../../lib/demo'
import { CITIES, TIMEZONES, findCity } from './cities'
import { PRAYERS, PRAYER_LABELS } from './prayer'
import { downloadPrayerIcs } from './prayerIcs'
import { Card, SectionLabel } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input, inputClass } from '../../components/ui/Input'
import { Toggle } from '../../components/ui/Toggle'

function AdjustRow({
  prayer,
  value,
  onChange
}: {
  prayer: keyof PrayerAdjustments
  value: number
  onChange: (value: number) => void
}) {
  const { t } = useTranslation()
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-2.5">
      <span className="label-text text-ink">{PRAYER_LABELS[prayer]}</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(-15, value - 1))}
          disabled={value <= -15}
          aria-label={t('namaz.settings.adjustDown', { prayer: PRAYER_LABELS[prayer] })}
          className="grid h-8 w-8 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring disabled:opacity-30"
        >
          <Minus size={13} />
        </button>
        <span className="w-12 text-center label-text tabular-nums text-ink">
          {value > 0 ? `+${value}` : value} min
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(15, value + 1))}
          disabled={value >= 15}
          aria-label={t('namaz.settings.adjustUp', { prayer: PRAYER_LABELS[prayer] })}
          className="grid h-8 w-8 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring disabled:opacity-30"
        >
          <Plus size={13} />
        </button>
      </div>
    </li>
  )
}

export function NamazSettingsCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const namaz = settings.namaz
  const [geoTarget, setGeoTarget] = useState('')
  const [geoBusy, setGeoBusy] = useState(false)
  const [manualLat, setManualLat] = useState(String(namaz.latitude))
  const [manualLng, setManualLng] = useState(String(namaz.longitude))

  // Keep the manual fields in sync when saved settings arrive or change.
  useEffect(() => {
    setManualLat(String(namaz.latitude))
    setManualLng(String(namaz.longitude))
  }, [namaz.latitude, namaz.longitude])

  function patch(next: Partial<NamazSettings>) {
    void updateSettings({ namaz: { ...namaz, ...next } })
  }

  function pickCity(cityId: string) {
    const city = findCity(cityId)
    if (!city) return
    setManualLat(String(city.latitude))
    setManualLng(String(city.longitude))
    patch({
      locationMode: 'city',
      cityId: city.id,
      locationLabel: `${city.name}, ${city.state}`,
      latitude: city.latitude,
      longitude: city.longitude,
      timezone: city.timezone
    })
  }

  function useGeolocation() {
    // No location prompts in demo: prayer times use the sample city.
    if (isDemoMode()) {
      setGeoTarget(t('demo.geoSampleCity'))
      return
    }
    if (!('geolocation' in navigator)) {
      setGeoTarget(t('namaz.settings.noLocationSupport'))
      return
    }
    setGeoBusy(true)
    setGeoTarget(t('namaz.settings.gettingLocation'))
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = Number(position.coords.latitude.toFixed(4))
        const longitude = Number(position.coords.longitude.toFixed(4))
        setManualLat(String(latitude))
        setManualLng(String(longitude))
        patch({
          locationMode: 'geolocation',
          locationLabel: t('namaz.settings.myLocationLabel'),
          latitude,
          longitude,
          timezone: browserTimezone()
        })
        setGeoBusy(false)
        setGeoTarget(t('namaz.settings.locationSet'))
      },
      () => {
        setGeoBusy(false)
        setGeoTarget(t('namaz.settings.locationFailed'))
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 }
    )
  }

  function saveManual() {
    const latitude = Number(manualLat)
    const longitude = Number(manualLng)
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      setGeoTarget(t('namaz.settings.invalidLat'))
      return
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      setGeoTarget(t('namaz.settings.invalidLng'))
      return
    }
    patch({
      locationMode: 'manual',
      locationLabel: t('namaz.settings.manualLabel'),
      latitude,
      longitude
    })
    setGeoTarget(t('namaz.settings.manualSaved'))
  }

  const timezones = TIMEZONES.includes(namaz.timezone)
    ? TIMEZONES
    : [namaz.timezone, ...TIMEZONES]

  return (
    <>
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('namaz.settings.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('namaz.settings.heading')}</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('namaz.settings.body')}</p>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 px-4">
          <button
            type="button"
            onClick={useGeolocation}
            disabled={geoBusy}
            className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-line px-2.5 label-text text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring disabled:opacity-50"
          >
            <Crosshair size={12} /> {t('namaz.settings.myLocation')}
          </button>
          <button
            type="button"
            onClick={() => patch({ locationMode: 'city' })}
            className={
              namaz.locationMode === 'city'
                ? 'inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-accent bg-accent-soft px-2.5 label-text text-accent-text focus-ring'
                : 'inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-line px-2.5 label-text text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring'
            }
          >
            <MapPin size={12} /> {t('namaz.settings.city')}
          </button>
          <button
            type="button"
            onClick={() => patch({ locationMode: 'manual' })}
            className={
              namaz.locationMode === 'manual'
                ? 'inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-accent bg-accent-soft px-2.5 label-text text-accent-text focus-ring'
                : 'inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-line px-2.5 label-text text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring'
            }
          >
            {t('namaz.settings.latLong')}
          </button>
        </div>

        <p className="mt-2 px-4 label-text text-muted">
          {t('namaz.settings.current', { label: namaz.locationLabel, timezone: namaz.timezone })}
        </p>
        {geoTarget && <p className="mt-1 px-4 label-text leading-relaxed text-muted">{geoTarget}</p>}

        <div className="mt-3 space-y-3 border-t border-line px-4 py-4">
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('namaz.settings.city')}</span>
            <select
              value={namaz.cityId}
              onChange={(event) => pickCity(event.target.value)}
              className={inputClass('h-10')}
              aria-label={t('namaz.settings.city')}
            >
              {CITIES.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}, {city.state}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('namaz.settings.latitude')}</span>
              <Input
                inputMode="decimal"
                value={manualLat}
                onChange={(event) => setManualLat(event.target.value)}
                aria-label={t('namaz.settings.latitude')}
                className="h-10 tabular-nums"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('namaz.settings.longitude')}</span>
              <Input
                inputMode="decimal"
                value={manualLng}
                onChange={(event) => setManualLng(event.target.value)}
                aria-label={t('namaz.settings.longitude')}
                className="h-10 tabular-nums"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="block flex-1">
              <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('namaz.settings.timezone')}</span>
              <select
                value={namaz.timezone}
                onChange={(event) => patch({ timezone: event.target.value })}
                className={inputClass('h-10')}
                aria-label={t('namaz.settings.timezone')}
              >
                {timezones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
            </label>
            <Button variant="ghost" size="sm" onClick={saveManual}>
              {t('namaz.settings.manualSave')}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-line px-4 py-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('namaz.settings.method')}</span>
            <select
              value={namaz.method}
              onChange={(event) => patch({ method: event.target.value as CalculationMethodKey })}
              className={inputClass('h-10')}
              aria-label={t('namaz.settings.method')}
            >
              {CALCULATION_METHODS.map((method) => (
                <option key={method.key} value={method.key}>
                  {method.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('namaz.settings.asr')}</span>
            <select
              value={namaz.madhab}
              onChange={(event) => patch({ madhab: event.target.value as NamazMadhab })}
              className={inputClass('h-10')}
              aria-label={t('namaz.settings.asr')}
            >
              <option value="hanafi">Hanafi</option>
              <option value="shafi">Shafi</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('namaz.settings.timeFormat')}</span>
            <select
              value={namaz.timeFormat}
              onChange={(event) => patch({ timeFormat: event.target.value === '24h' ? '24h' : '12h' })}
              className={inputClass('h-10')}
              aria-label={t('namaz.settings.timeFormat')}
            >
              <option value="12h">{t('namaz.settings.twelveHour')}</option>
              <option value="24h">{t('namaz.settings.twentyFourHour')}</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">
              {t('namaz.settings.icsReminder')}
            </span>
            <Input
              type="number"
              min={0}
              max={120}
              value={namaz.icsReminderMinutes}
              onChange={(event) => {
                const value = Number(event.target.value)
                patch({ icsReminderMinutes: Number.isFinite(value) ? Math.min(120, Math.max(0, value)) : 0 })
              }}
              aria-label={t('namaz.settings.icsReminder')}
              className="h-10 tabular-nums"
            />
          </label>
        </div>

        <div className="border-t border-line">
          <p className="px-4 pt-3 label-text font-semibold uppercase tracking-label text-muted">
            {t('namaz.settings.adjustHeading')}
          </p>
          <ul className="mt-1 divide-y divide-line">
            {PRAYERS.map((prayer) => (
              <AdjustRow
                key={prayer}
                prayer={prayer}
                value={namaz.adjustments[prayer]}
                onChange={(value) =>
                  patch({ adjustments: { ...namaz.adjustments, [prayer]: value } })
                }
              />
            ))}
          </ul>
          <p className="px-4 pb-3 pt-2 label-text leading-relaxed text-muted">
            {t('namaz.settings.adjustHint')}
          </p>
        </div>

        <div className="divide-y divide-line border-t border-line">
          <Toggle
            label={t('namaz.settings.extrasToggle')}
            description={t('namaz.settings.extrasToggleHint')}
            checked={namaz.showExtras}
            onChange={(value) => patch({ showExtras: value })}
          />
          <Toggle
            label={t('namaz.settings.autoPause')}
            description={t('namaz.settings.autoPauseHint')}
            checked={namaz.autoPauseFocus}
            onChange={(value) => patch({ autoPauseFocus: value })}
          />
          <Toggle
            label={t('namaz.settings.includeSummary')}
            description={t('namaz.settings.includeSummaryHint')}
            checked={namaz.includeInSummary}
            onChange={(value) => patch({ includeInSummary: value })}
          />
        </div>
      </Card>

      <Card>
        <div className="px-4 py-4">
          <SectionLabel>{t('namaz.settings.calendarSection')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('namaz.settings.calendarHeading')}</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('namaz.settings.calendarBody')}</p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3"
            onClick={() => downloadPrayerIcs(namaz, todayKey(), 30)}
          >
            {t('namaz.settings.download')}
          </Button>
        </div>
      </Card>
    </>
  )
}
