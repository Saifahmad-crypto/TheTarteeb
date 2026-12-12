import { describe, expect, it } from 'vitest'
import { voiceTransition, voiceSupported } from './voice'

describe('voiceTransition state machine', () => {
  it('idle -> listening on start', () => {
    const { next } = voiceTransition('idle', 'start')
    expect(next).toBe('listening')
  })

  it('listening -> idle on stop', () => {
    const { next, transcript } = voiceTransition('listening', 'stop', { transcript: 'hello world' })
    expect(next).toBe('idle')
    expect(transcript).toBe('hello world')
  })

  it('listening accumulates interim results', () => {
    const first = voiceTransition('idle', 'start')
    expect(first.next).toBe('listening')

    const second = voiceTransition(first.next, 'result', { transcript: 'hello' })
    expect(second.next).toBe('listening')
    expect(second.transcript).toBe('hello')

    const third = voiceTransition(second.next, 'result', { transcript: 'hello world' })
    expect(third.next).toBe('listening')
    expect(third.transcript).toBe('hello world')
  })

  it('listening -> idle on error, errorMessage set', () => {
    const { next, errorMessage } = voiceTransition('listening', 'error', { error: 'not-allowed' })
    expect(next).toBe('idle')
    expect(errorMessage).toBe('not-allowed')
  })

  it('listening -> idle on end (auto-stop)', () => {
    const { next } = voiceTransition('listening', 'end', { transcript: 'final' })
    expect(next).toBe('idle')
  })

  it('unsupported state is absorbing', () => {
    const { next } = voiceTransition('idle', 'unsupported')
    expect(next).toBe('unsupported')

    const again = voiceTransition('unsupported', 'start')
    expect(again.next).toBe('unsupported')
  })

  it('error state allows restart', () => {
    const { next } = voiceTransition('error', 'start', { error: 'no-speech' })
    expect(next).toBe('listening')
  })

  it('returns empty transcript and null error on idle', () => {
    const { next, transcript, errorMessage } = voiceTransition('idle', 'stop')
    expect(next).toBe('idle')
    expect(transcript).toBe('')
    expect(errorMessage).toBe(null)
  })
})

describe('voiceSupported', () => {
  it('returns a boolean', () => {
    expect(typeof voiceSupported()).toBe('boolean')
  })
})
