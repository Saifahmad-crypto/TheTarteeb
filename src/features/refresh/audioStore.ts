/** Tiny subscribable "is anything playing" store shared by the Refresh screen and the desk. */

type Listener = () => void

let playing = false
const listeners = new Set<Listener>()

export function isPlaying(): boolean {
  return playing
}

export function setPlaying(value: boolean): void {
  if (playing === value) return
  playing = value
  for (const listener of listeners) listener()
}

export function subscribePlaying(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
