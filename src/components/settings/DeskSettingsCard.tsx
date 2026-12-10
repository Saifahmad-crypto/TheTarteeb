import { useSettings } from '../../hooks/useSettings'
import { Card, SectionLabel } from '../ui/Card'
import { Toggle } from '../ui/Toggle'

export function DeskSettingsCard() {
  const { settings, updateSettings } = useSettings()

  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>Ghar</SectionLabel>
        <h2 className="mt-2 font-display text-[19px] leading-tight">Desk ya simple list</h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
          Desk view me illustration ke objects se seedha navigate karo. Simple view purana list homepage hai.
        </p>
      </div>
      <div className="mt-3 divide-y divide-line border-t border-line">
        <Toggle
          label="Desk view"
          description="Ghar par interactive desk scene dikhao."
          checked={settings.deskView}
          onChange={(value) => void updateSettings({ deskView: value })}
        />
        <Toggle
          label="Labels dikhao"
          description="Desk ke saare objects ke naam ek saath dikhao."
          checked={settings.showDeskLabels}
          onChange={(value) => void updateSettings({ showDeskLabels: value })}
        />
      </div>
    </Card>
  )
}
