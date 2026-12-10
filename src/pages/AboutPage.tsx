import { DeviceMobile, DownloadSimple, LockSimple, ShieldCheck } from '@phosphor-icons/react'
import { Card, SectionLabel } from '../components/ui/Card'
import { LocalNote } from './HomePage'

const NOT_COLLECTED = [
  'Naam, email, phone ya koi login',
  'Tasks, habits, namaz marks ya accounts ka data',
  'Location history ya contacts',
  'Ads, fingerprinting ya third-party tracking'
]

export function AboutPage() {
  return (
    <div className="space-y-4">
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>About</SectionLabel>
          <h1 className="mt-2 font-display text-[26px] leading-tight">Tarteeb kya hai</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Tarteeb ek local-first daily planner hai: brain dump, Aaj ke 3, deadlines, habits, focus timer, hafte ka
            summary aur namaz tracker — sab ek jagah, bina account ke.
          </p>
        </div>
        <div className="mt-4 flex items-start gap-2.5 border-t border-line px-4 py-4">
          <LockSimple size={16} className="mt-0.5 shrink-0 text-success" />
          <p className="text-[12px] leading-relaxed text-muted">
            Saara data aapke browser ki IndexedDB me rehta hai. Koi server, koi cloud, koi login nahi. Internet band
            ho to bhi app pehli load ke baad chalta hai.
          </p>
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>Privacy</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Kya collect nahi hota</h2>
          <ul className="mt-3 space-y-2">
            {NOT_COLLECTED.map((line) => (
              <li key={line} className="flex items-start gap-2 text-[12px] leading-relaxed text-muted">
                <ShieldCheck size={14} className="mt-0.5 shrink-0 text-success" />
                {line}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            Analytics default me band hai. Agar owner env flag se cookieless Cloudflare analytics on kare, to sirf
            anonymous page visits count hoti hain — task, namaz ya account data kabhi nahi bhejta.
          </p>
        </div>
        <div className="px-4 py-4">
          <LocalNote />
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>Backup</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Data apne paas rakho</h2>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            Settings → Export backup ek versioned JSON file banata hai. Import se wahi data wapas aata hai. Import se
            pehle app ek snapshot rakhta hai, isliye ek baar “Undo import” kar sakte ho.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <DownloadSimple size={13} /> tarteeb-backup-YYYY-MM-DD.json
            </span>
            <span className="inline-flex items-center gap-1.5">
              <DeviceMobile size={13} /> Device badle to file se restore karo
            </span>
          </div>
        </div>
      </Card>

      <p className="px-1 text-center text-[10px] uppercase tracking-[0.18em] text-muted">
        Tarteeb · local-first · v5.0.0
      </p>
    </div>
  )
}
