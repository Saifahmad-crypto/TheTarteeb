import type { VoiceSettings } from '../types'

export type VoiceState = 'idle' | 'listening' | 'error' | 'unsupported'

export interface VoiceResult {
  state: VoiceState
  transcript: string
  errorMessage: string | null
}

export interface SpeechResultAlternative {
  transcript: string
}
export interface SpeechResult {
  isFinal: boolean
  length: number
  [index: number]: SpeechResultAlternative
}
export interface SpeechResultEvent {
  resultIndex: number
  results: { length: number; [index: number]: SpeechResult }
}
export interface SpeechErrorEvent {
  error: string
}
export interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  continuous: boolean
  start(): void
  stop(): void
  onstart: (() => void) | null
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: ((event: SpeechErrorEvent) => void) | null
  onend: (() => void) | null
}
type RecognitionConstructor = new () => SpeechRecognitionLike

function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** Feature-detects the Web Speech API. */
export function voiceSupported(): boolean {
  return recognitionConstructor() != null
}

/** Builds a SpeechRecognition instance or null when unsupported. */
export function createRecognition(): SpeechRecognitionLike | null {
  const Constructor = recognitionConstructor()
  return Constructor ? new Constructor() : null
}

/**
 * Voice state machine. All side effects (starting/stopping recognition,
 * updating the transcript) are driven by the caller; this module only
 * derives the next state and transcript from events.
 */
export function voiceTransition(
  state: VoiceState,
  event: 'start' | 'stop' | 'result' | 'error' | 'end' | 'unsupported',
  payload: { transcript?: string; error?: string } = {}
): { next: VoiceState; transcript: string; errorMessage: string | null } {
  const transcript = payload.transcript ?? ''
  const errorMessage = payload.error ?? null

  switch (state) {
    case 'idle':
      if (event === 'unsupported') return { next: 'unsupported', transcript: '', errorMessage: null }
      if (event === 'start') return { next: 'listening', transcript: '', errorMessage: null }
      return { next: 'idle', transcript: '', errorMessage: null }

    case 'listening':
      if (event === 'stop') return { next: 'idle', transcript, errorMessage: null }
      if (event === 'result') return { next: 'listening', transcript, errorMessage: null }
      if (event === 'error') return { next: 'idle', transcript, errorMessage }
      if (event === 'end') return { next: 'idle', transcript, errorMessage: null }
      return { next: 'listening', transcript, errorMessage: null }

    case 'error':
      if (event === 'start') return { next: 'listening', transcript: '', errorMessage: null }
      if (event === 'stop') return { next: 'idle', transcript: '', errorMessage: null }
      return { next: 'error', transcript: '', errorMessage }

    case 'unsupported':
      return { next: 'unsupported', transcript: '', errorMessage: null }

    default:
      return { next: 'idle', transcript: '', errorMessage: null }
  }
}

/** Human-readable error messages for common recognition failures. */
export function voiceErrorMessage(error: string | null, lang: VoiceSettings['lang']): string {
  if (!error) return ''
  switch (error) {
    case 'not-allowed':
    case 'permission-denied':
      return lang === 'hi-IN' ? 'माइक्रोफ़ोन की अनुमति नहीं मिली।' : 'Microphone permission not granted.'
    case 'no-speech':
      return lang === 'hi-IN' ? 'कोई आवाज़ नहीं सुनाई दी।' : 'No speech detected.'
    case 'network':
      return lang === 'hi-IN' ? 'नेटवर्क त्रुटि। इंटरनेट चेक करें।' : 'Network error. Check your internet connection.'
    case 'aborted':
      return lang === 'hi-IN' ? 'रिकॉर्डिंग रोक दी गई।' : 'Recording aborted.'
    case 'audio-capture':
      return lang === 'hi-IN' ? 'माइक्रोफ़ोन नहीं मिला।' : 'No microphone found.'
    case 'not-supported':
      return lang === 'hi-IN' ? 'भाषा पहचान समर्थित नहीं है।' : 'Speech recognition not supported.'
    default:
      return lang === 'hi-IN' ? 'आवाज़ पहचान में दिक्कत आई।' : 'Speech recognition error.'
  }
}
