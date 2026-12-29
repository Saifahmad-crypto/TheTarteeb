import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import creatorImg from '../assets/creator.jpg'
import { Check, DeviceMobile, DownloadSimple, LockSimple, ShareNetwork, ShieldCheck } from '@phosphor-icons/react'
import { Card, SectionLabel } from '../components/ui/Card'
import { analyticsEnabled } from '../lib/analytics'
import { versionLabel } from '../lib/version'
import { LocalNote } from './HomePage'
import { DemoStartButton } from '../features/demo/DemoStartButton'
import { isDemoMode } from '../lib/demo'

const NOT_COLLECTED_KEYS = ['identity', 'items', 'location', 'tracking'] as const

const LANDING_URL = 'https://tarteeblanding.vercel.app'

export function AboutPage() {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  async function shareTarteeb() {
    const shareData = { title: 'Tarteeb', text: t('about.shareText'), url: LANDING_URL }
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share(shareData)
        return
      } catch {
        // User dismissed the sheet or share failed; fall through to copy.
      }
    }
    try {
      await navigator.clipboard.writeText(LANDING_URL)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      // Clipboard unavailable; nothing else to do.
    }
  }
  return (
    <div className="space-y-5">
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('about.section')}</SectionLabel>
          <h1 className="mt-2 font-display text-[1.625rem] leading-tight">{t('about.heading')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{t('about.body')}</p>
        </div>
        <div className="mt-4 flex items-start gap-2.5 border-t border-line px-4 py-4">
          <LockSimple size={16} className="mt-0.5 shrink-0 text-success" />
          <p className="text-xs leading-relaxed text-muted">{t('about.localBody')}</p>
        </div>
        <div className="flex items-center gap-3 border-t border-line px-4 py-3">
          <button
            type="button"
            onClick={() => void shareTarteeb()}
            className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line px-3.5 text-sm font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent-text"
          >
            {copied ? (
              <Check size={15} className="text-success" aria-hidden="true" />
            ) : (
              <ShareNetwork size={15} aria-hidden="true" />
            )}
            {copied ? t('about.copied') : t('about.share')}
          </button>
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('about.privacySection')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('about.privacyHeading')}</h2>
          <ul className="mt-3 space-y-2">
            {NOT_COLLECTED_KEYS.map((key) => (
              <li key={key} className="flex items-start gap-2 text-xs leading-relaxed text-muted">
                <ShieldCheck size={14} className="mt-0.5 shrink-0 text-success" />
                {t(`about.notCollected.${key}`)}
              </li>
            ))}
          </ul>
          <p className="mt-3 label-text leading-relaxed text-muted">
            {analyticsEnabled() ? t('about.analyticsOn') : t('about.analyticsOff')}
          </p>
          <p className="mt-3 label-text leading-relaxed text-muted">{t('settings.lock.honest')}</p>
          <p className="mt-3 label-text leading-relaxed text-muted">{t('about.voicePrivacy')}</p>
          <p className="mt-3 label-text leading-relaxed text-muted">{t('about.soundLocal')}</p>
          {!isDemoMode() && (
            <div className="mt-3">
              <DemoStartButton />
            </div>
          )}
          <a
            href="#/whatsnew"
            className="focus-ring mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] border border-line px-3 label-text font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent-text"
          >
            {t('whatsNew.history')}
          </a>
        </div>
        <div className="px-4 py-4">
          <LocalNote />
          <p className="mt-3 label-text leading-relaxed text-muted">{t('share.installNote')}</p>
        </div>
      </Card>

      <Card>
        <div className="px-4 pb-4 pt-4">
          <SectionLabel>{t('about.backupSection')}</SectionLabel><h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('about.backupHeading')}</h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">{t('about.backupBody')}</p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 label-text text-muted">
            <span className="inline-flex items-center gap-1.5">
              <DownloadSimple size={13} /> {t('about.backupFile')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <DeviceMobile size={13} /> {t('about.backupRestore')}
            </span>
          </div>
        </div>
      </Card>

      <Card>
        <div className="px-4 py-4">
          <SectionLabel>Creator &amp; Links</SectionLabel>
          <div className="mt-3 flex items-center gap-3">
            <img
              src={creatorImg}
              alt="Saif Ahmad"
              className="h-12 w-12 shrink-0 rounded-full border border-line object-cover"
            />
            <div>
              <p className="text-sm font-bold text-ink">Saif Ahmad</p>
              <p className="text-xs text-muted">Creator of Tarteeb</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { label: 'Portfolio', href: 'https://saifahmad-portfolio.vercel.app/' },
              { label: 'GitHub', href: 'https://github.com/Saifahmad-crypto/TheTarteeb' },
              { label: 'LinkedIn', href: 'https://www.linkedin.com/in/saif-ahmad-tech?utm_source=share_via&utm_content=profile&utm_medium=member_android' },
              { label: 'X', href: 'https://x.com/Saif4hmad' },
              { label: 'Instagram', href: 'https://www.instagram.com/saif_4hmad?utm_source=qr&bqrl=dDJ5emFpNGRwY2V2' }
            ].map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[36px] items-center rounded-full border border-line bg-surface-2 px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-accent/50 hover:text-accent-text"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </Card>

      <p className="px-1 text-center label-text uppercase tracking-label text-label">
        {t('about.footer')} · {versionLabel()}
      </p>
    </div>
  )
}
