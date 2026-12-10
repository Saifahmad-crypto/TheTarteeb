import { useState } from 'react'
import { GraduationCap } from '@phosphor-icons/react'
import { useSettings } from '../../hooks/useSettings'
import type { AcademicsSettings } from '../../types'
import { Card, SectionLabel } from '../ui/Card'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { cn } from '../../lib/cn'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function AcademicsSettingsCard() {
  const { settings, updateSettings } = useSettings()
  const academics = settings.academics
  const [target, setTarget] = useState(String(academics.defaultAttendanceTarget))
  const [showSunday, setShowSunday] = useState(academics.showSunday)
  const [multiplier, setMultiplier] = useState(String(academics.percentageMultiplier))

  async function save() {
    const next: AcademicsSettings = {
      ...academics,
      defaultAttendanceTarget: clamp(Number(target) || academics.defaultAttendanceTarget, 1, 100),
      showSunday,
      percentageMultiplier: clamp(Number(multiplier) || academics.percentageMultiplier, 1, 20)
    }
    await updateSettings({ academics: next })
  }

  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>
          <GraduationCap size={14} className="shrink-0" /> { 'Academics' }
        </SectionLabel>
        <h2 className="mt-2 font-display text-[19px] leading-tight">Timetable aur attendance</h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
          Default attendance target aur CGPA se percentage ka multiplier set karo.
        </p>
      </div>
      <div className="px-4 py-4 space-y-3">
        <label className="block space-y-1">
          <span className="text-[11px] uppercase tracking-[0.16em] text-muted">
            Default attendance target
          </span>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={1}
              max={100}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="w-20"
            />
            <span className="text-xs text-muted">%</span>
          </div>
        </label>
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showSunday}
            onChange={(e) => setShowSunday(e.target.checked)}
            className="rounded border-line text-accent focus-ring"
          />
          <span className="text-[11px] text-ink/90">Sunday bhi timetable me dikhao</span>
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] uppercase tracking-[0.16em] text-muted">
            CGPA se percentage multiplier
          </span>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={1}
              max={20}
              step="0.1"
              value={multiplier}
              onChange={(e) => setMultiplier(e.target.value)}
              className="w-20"
            />
            <span className="text-xs text-muted">x — estimate label</span>
          </div>
        </label>
        <div className="flex justify-end">
          <Button size="sm" onClick={save}>
            {cn('text-[11px]')} Save
          </Button>
        </div>
      </div>
    </Card>
  )
}
