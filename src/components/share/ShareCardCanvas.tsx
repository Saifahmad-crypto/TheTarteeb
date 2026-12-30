import { useCallback, useEffect, useRef } from 'react'
import { buildShareCardLayout, type ShareCardOptions } from '../../lib/shareCard'
import { useSettings } from '../../hooks/useSettings'
import { isDemoMode } from '../../lib/demo'

interface ShareCardCanvasProps {
  options: ShareCardOptions
  onClose: () => void
}

export function ShareCardCanvas({ options, onClose }: ShareCardCanvasProps) {
  const { settings } = useSettings()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const startedRef = useRef(false)

  const cardTheme = settings.shareCard.cardTheme
  const cardStyle = settings.shareCard.cardStyle ?? 'classic'
  // The share card is an outward-facing artifact: it always uses the
  // caller's language (English), never the app's UI language.
  const language = options.language

  const downloadFile = useCallback((file: File) => {
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = file.name
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }, [])

  const generate = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    if (document.fonts) await document.fonts.ready

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    for (const draw of buildShareCardLayout({ ...options, cardTheme, cardStyle, language })) {
      if (draw.type === 'rect') {
        ctx.fillStyle = draw.fill ?? 'transparent'
        ctx.fillRect(draw.x, draw.y, draw.width ?? 0, draw.height ?? 0)
      } else {
        ctx.font = draw.font ?? '16px DM Sans'
        ctx.fillStyle = draw.fill ?? 'transparent'
        ctx.fillText(draw.text ?? '', draw.x, draw.y)
      }
    }

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'))
    if (blob) {
      const file = new File([blob], `tarteeb-week-${options.weekStart}.png`, { type: 'image/png' })
      const canShare =
        !isDemoMode() &&
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        typeof navigator.share === 'function' &&
        navigator.canShare({ files: [file] })
      if (canShare) {
        try {
          await navigator.share({ files: [file], title: file.name })
        } catch {
          downloadFile(file)
        }
      } else {
        downloadFile(file)
      }
    }
    onClose()
  }, [options, cardTheme, cardStyle, language, downloadFile, onClose])

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    void generate()
  }, [generate])

  return <canvas ref={canvasRef} width={1080} height={1350} style={{ display: 'none' }} aria-hidden="true" />
}
