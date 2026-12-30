import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Microphone, MicrophoneSlash } from '@phosphor-icons/react'
import { createRecognition, voiceErrorMessage, voiceSupported, type SpeechRecognitionLike, type VoiceState } from '../../lib/voice'
import { useSettings } from '../../hooks/useSettings'
import { isDemoMode } from '../../lib/demo'
import { getMeta, setMeta } from '../../db/actions'
import { cn } from '../../lib/cn'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'

interface VoiceInputButtonProps {
  /** Callback with the recognized transcript to append to the input. */
  onTranscript: (transcript: string) => void
  /** Whether voice input is currently disabled by settings. */
  disabled?: boolean
}

export function VoiceInputButton({ onTranscript, disabled = false }: VoiceInputButtonProps) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const [state, setState] = useState<VoiceState>('idle')
  const [transcript, setTranscript] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [noticeOpen, setNoticeOpen] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const listeningRef = useRef(false)

  const supported = voiceSupported() && !disabled && settings.voice.enabled && !isDemoMode()

  // Cleanup on unmount.
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop()
        recognitionRef.current = null
      }
      listeningRef.current = false
    }
  }, [])

  const reduceMotion =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const startListening = useCallback(() => {
    if (!supported || listeningRef.current) return
    const recognition = createRecognition()
    if (!recognition) {
      setState('unsupported')
      return
    }
    recognition.lang = settings.voice.lang
    recognition.interimResults = true
    recognition.continuous = false

    recognition.onstart = () => {
      listeningRef.current = true
      setState('listening')
      setErrorMessage('')
    }

    let lastFinal = ''
    recognition.onresult = (event) => {
      let final = ''
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) final += transcript
        else interim += transcript
      }
      setTranscript(interim)
      const cleanFinal = final.trim()
      if (cleanFinal && cleanFinal !== lastFinal) {
        lastFinal = cleanFinal
        onTranscript(cleanFinal)
        setTranscript('')
      }
    }

    recognition.onerror = (event) => {
      setErrorMessage(voiceErrorMessage(event.error, settings.voice.lang))
      setState('idle')
      listeningRef.current = false
      recognition.stop()
    }

    recognition.onend = () => {
      listeningRef.current = false
      if (state === 'listening') setState('idle')
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
    } catch {
      setState('idle')
      listeningRef.current = false
    }
  }, [supported, settings.voice.lang, onTranscript, state])

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      recognitionRef.current = null
    }
    listeningRef.current = false
    setState('idle')
  }, [])

  const handleToggle = useCallback(async () => {
    if (!supported) return
    if (state === 'listening') {
      stopListening()
      return
    }
    // One-time privacy notice before the first use.
    const seen = await getMeta('voiceNoticeSeen')
    if (seen !== 'true') {
      setNoticeOpen(true)
      return
    }
    startListening()
  }, [supported, state, startListening, stopListening])

  // Append interim transcript to input automatically as user speaks.
  useEffect(() => {
    if (transcript && state === 'listening') {
      onTranscript(transcript)
      setTranscript('')
    }
  }, [transcript, state, onTranscript])

  if (!supported) return null

  const isListening = state === 'listening'
  const hasError = state === 'error' && !!errorMessage

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={isListening}
        aria-label={isListening ? t('home.brainDump.voiceStop') : t('home.brainDump.voiceStart')}
        title={isListening ? t('home.brainDump.voiceStop') : t('home.brainDump.voiceStart')}
        className={cn(
          'grid h-10 w-10 shrink-0 place-items-center rounded-xs transition-colors duration-fast ease-out focus-ring',
          isListening
            ? 'bg-accent text-on-accent hover:bg-accent-hover active:translate-y-px'
            : 'bg-surface-2 text-ink hover:bg-surface-3 active:bg-surface-4'
        )}
      >
        {isListening ? (
          <MicrophoneSlash size={16} weight="bold" />
        ) : (
          <Microphone size={16} weight="bold" />
        )}
      </button>

      {isListening && !reduceMotion && (
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent motion-safe:animate-pulse"
          aria-hidden="true"
        />
      )}

      {hasError && (
        <span className="ml-1 label-text text-danger">{errorMessage}</span>
      )}

      <Modal
        open={noticeOpen}
        onClose={() => setNoticeOpen(false)}
        title={t('home.brainDump.voiceNoticeTitle')}
      >
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-muted">{t('about.voicePrivacy')}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setNoticeOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() => {
                void setMeta('voiceNoticeSeen', 'true')
                setNoticeOpen(false)
                startListening()
              }}
            >
              {t('home.brainDump.voiceAllow')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
