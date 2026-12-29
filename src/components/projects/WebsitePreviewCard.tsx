import { useState } from 'react'
import { ArrowSquareOut, Globe } from '@phosphor-icons/react'

interface WebsitePreviewCardProps {
  url: string
  title?: string
}

export function WebsitePreviewCard({ url, title }: WebsitePreviewCardProps) {
  const [imgError, setImgError] = useState(false)

  let hostname = url
  try {
    hostname = new URL(url).hostname
  } catch {
    // Keep raw url if invalid
  }

  const screenshotUrl = `https://api.microlink.io/?url=${encodeURIComponent(url)}&screenshot=true&meta=false&embed=screenshot.url`
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64`

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="paper group block overflow-hidden rounded-2xl border border-line transition hover:border-accent/50"
    >
      {!imgError ? (
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-surface-2">
          <img
            src={screenshotUrl}
            alt={title || hostname}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </div>
      ) : (
        <div className="flex aspect-[16/9] w-full items-center justify-center bg-surface-2">
          <Globe size={32} className="text-muted" />
        </div>
      )}

      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <img src={faviconUrl} alt="" className="h-5 w-5 shrink-0 rounded" />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink">{title || hostname}</p>
            <p className="truncate text-xs text-muted">{hostname}</p>
          </div>
        </div>
        <ArrowSquareOut size={16} className="shrink-0 text-muted group-hover:text-accent-text" />
      </div>
    </a>
  )
}
