import { freezeArray } from '../kernel/foundation.js'

/** Why something that goes on by time waits for now. It goes on by itself once every reason is gone. */
export type PauseReason = 'focus' | 'hover' | 'visibility'

export interface PauseState {
  /** Whether a person or the application stopped it. The reasons to wait for a while are kept in `pauseReasons`. */
  readonly paused: boolean
  readonly pauseReasons: readonly PauseReason[]
}

export type PauseEvent =
  | 'pause'
  | 'resume'
  | { readonly type: 'pause-for'; readonly reason: PauseReason }
  | { readonly type: 'resume-for'; readonly reason: PauseReason }

const REASONS: readonly unknown[] = ['focus', 'hover', 'visibility'] satisfies readonly PauseReason[]

/** The pause that these values make, or null when they are none. */
export function createPauseState(paused: boolean, reasons: readonly PauseReason[]): PauseState | null {
  return typeof paused === 'boolean' && Array.isArray(reasons) && reasons.every((reason) => REASONS.includes(reason))
    ? Object.freeze({ paused, pauseReasons: freezeArray([...new Set(reasons)]) })
    : null
}

export function isPaused({ paused, pauseReasons }: PauseState): boolean {
  return paused || pauseReasons.length > 0
}

export function isPauseEvent(event: unknown): event is PauseEvent {
  if (typeof event !== 'object' || event === null) return event === 'pause' || event === 'resume'
  return 'type' in event && (event.type === 'pause-for' || event.type === 'resume-for')
    && 'reason' in event && REASONS.includes(event.reason)
}

/** The pause after an event. An event that changes nothing leaves both of its parts as they are. */
export function applyPauseEvent({ paused, pauseReasons }: PauseState, event: PauseEvent): PauseState {
  if (typeof event !== 'object') return { paused: event === 'pause', pauseReasons }
  const held = pauseReasons.includes(event.reason)
  if (held === (event.type === 'pause-for')) return { paused, pauseReasons }
  return {
    paused,
    pauseReasons: freezeArray(held ? pauseReasons.filter((reason) => reason !== event.reason) : [...pauseReasons, event.reason]),
  }
}
