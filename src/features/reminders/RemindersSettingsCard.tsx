import { Bell, DeviceMobile, Info } from '@phosphor-icons/react'
import { isStandalone } from '../../lib/storage'
import { Card, SectionLabel } from '../../components/ui/Card'

function isIos(): boolean {
  try {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  } catch {
    return false
  }
}

export function RemindersSettingsCard() {
  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>Reminders</SectionLabel>
        <h2 className="mt-2 font-display text-[19px] leading-tight">App khuli ho tab yaad dilana</h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
          Tarteeb har 30 second me due reminders check karta hai jab app khuli ho. Screen band ya app closed ho to
          koi notification nahi aayega — ye browser ki limit hai.
        </p>
        <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-muted">
          <li className="flex gap-2">
            <Bell size={14} className="mt-0.5 shrink-0 text-accent" />
            In-app toast + (permission ho to) system notification, dono app khula hone par.
          </li>
          <li className="flex gap-2">
            <Info size={14} className="mt-0.5 shrink-0 text-muted" />
            Reliable alert ke liye kisi bhi task/habit par “Add to calendar (.ics)” use karo — phone ka calendar
            app band hone par bhi yaad dilata hai.
          </li>
        </ul>
        {isIos() && !isStandalone() && (
          <p className="mt-3 flex gap-2 rounded-[2px] border border-line bg-field px-3 py-2.5 text-[11px] leading-relaxed text-muted">
            <DeviceMobile size={14} className="mt-0.5 shrink-0 text-muted" />
            iPhone par system notification tabhi milega jab Tarteeb Home Screen par install ho. Share → Add to
            Home Screen.
          </p>
        )}
      </div>
    </Card>
  )
}
