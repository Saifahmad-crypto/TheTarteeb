import { DownloadSimple, ShareNetwork, X } from '@phosphor-icons/react'

interface PhotoLightboxProps {
  src: string | null
  title?: string
  onClose: () => void
}

export function PhotoLightbox({ src, title = 'Task Photo', onClose }: PhotoLightboxProps) {
  if (!src) return null

  const handleShare = async () => {
    try {
      if (navigator.share) {
        const res = await fetch(src)
        const blob = await res.blob()
        const file = new File([blob], 'tarteeb-photo.jpg', { type: 'image/jpeg' })
        await navigator.share({ title, files: [file] })
      }
    } catch {
      // User cancelled or unsupported
    }
  }

  const handleDownload = () => {
    const a = document.createElement('a')
    a.href = src
    a.download = `${title.replace(/\s+/g, '-').toLowerCase() || 'tarteeb-photo'}.jpg`
    a.click()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-scrim/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="mb-3 flex w-full max-w-md items-center justify-between text-on-accent">
        <span className="truncate text-sm font-semibold">{title}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Share photo"
            className="grid h-10 w-10 place-items-center rounded-full bg-surface/20 text-on-accent"
          >
            <ShareNetwork size={18} />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            aria-label="Download photo"
            className="grid h-10 w-10 place-items-center rounded-full bg-surface/20 text-on-accent"
          >
            <DownloadSimple size={18} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-10 w-10 place-items-center rounded-full bg-surface/20 text-on-accent"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <img src={src} alt={title} className="max-h-[75svh] max-w-full rounded-2xl object-contain shadow-xl" />
    </div>
  )
}
