import { createSemanticController, type SemanticController } from './adapter-runtime.js'
import { fail, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'

export interface TimerPolicies {
  readonly countdown?: boolean
  readonly startMs?: number
  /** Where the timer ends. `null` lets a timer that counts up go on without an end. A countdown ends at zero by default. */
  readonly targetMs?: number | null
}

export interface TimerState {
  readonly valueMs: number
  readonly running: boolean
  readonly completed: boolean
}

export type TimerAction = 'start' | 'pause' | 'resume' | 'reset' | 'restart' | 'toggle'

export type TimerEvent = TimerAction | { readonly type: 'tick'; readonly elapsedMs: number }

export type TimerCommand = { readonly type: 'timer-completed'; readonly valueMs: number }

export type TimerUpdate = MachineUpdate<TimerState, TimerCommand>

export interface TimerParts {
  readonly days: number
  readonly hours: number
  readonly minutes: number
  readonly seconds: number
  readonly milliseconds: number
}

const ACTIONS: readonly unknown[] = ['start', 'pause', 'resume', 'reset', 'restart', 'toggle'] satisfies readonly TimerAction[]

export function createTimerState(
  policies: TimerPolicies = {},
  valueMs: number = policies.startMs ?? 0,
  running = false,
): TimerState {
  return unwrap(tryCreateTimerState(policies, valueMs, running))
}

export function tryCreateTimerState(
  policies: TimerPolicies = {},
  valueMs: number = policies.startMs ?? 0,
  running = false,
): Result<TimerState> {
  const span = resolvePolicies(policies)
  if (!span.ok) return span
  const { countdown, targetMs } = span.value
  if (!isTime(valueMs)) return invalidValue()
  if (typeof running !== 'boolean') return fail('construction', 'timer-running-invalid', 'A timer is running or not.')
  if (countdown && valueMs < (targetMs as number)) {
    return fail('construction', 'timer-value-before-target', 'Countdown value must not be below its target.')
  }
  if (!countdown && targetMs !== null && valueMs > targetMs) {
    return fail('construction', 'timer-value-after-target', 'Elapsed timer value must not exceed its target.')
  }
  const completed = valueMs === targetMs
  return ok(Object.freeze({ valueMs, running: running && !completed, completed }))
}

/** Whether the action does something now, as a button for it has to tell. */
export function canApplyTimerAction({ running, completed }: Pick<TimerState, 'running' | 'completed'>, action: TimerAction): boolean {
  if (action === 'pause') return running
  if (action === 'toggle') return !completed
  return action === 'reset' || action === 'restart' || !(running || completed)
}

export function applyTimerEvent(state: TimerState, event: TimerEvent, policies: TimerPolicies = {}): Result<TimerUpdate> {
  if (event === 'reset' || event === 'restart') return update(state, tryCreateTimerState(policies, undefined, event === 'restart'))
  // Whether the timer is at its end follows from the present policies, not from the ones that the state was made with.
  const valid = tryCreateTimerState(policies, state.valueMs, state.running)
  if (!valid.ok) return update(state, valid)
  const { valueMs, running } = valid.value
  if (typeof event !== 'object') {
    return ACTIONS.includes(event)
      ? update(state, tryCreateTimerState(policies, valueMs, event === 'toggle' ? !running : event !== 'pause'))
      : fail('transition-rejection', 'invalid-timer-event', 'Timer event must be an action or a time that passed.', { event })
  }
  if (event.type !== 'tick') {
    return fail('transition-rejection', 'invalid-timer-event', 'Timer event must be an action or a time that passed.', { event })
  }
  if (!isTime(event.elapsedMs)) {
    return fail('transition-rejection', 'timer-elapsed-invalid', 'Timer elapsed time must be finite and non-negative.')
  }
  if (!running) return update(state, valid)
  const { countdown = false, targetMs } = policies
  const reached = countdown
    ? Math.max(targetMs ?? 0, valueMs - event.elapsedMs)
    : Math.min(targetMs ?? Number.POSITIVE_INFINITY, valueMs + event.elapsedMs)
  const next = tryCreateTimerState(policies, reached, true)
  return update(state, next, next.ok && next.value.completed ? [{ type: 'timer-completed', valueMs: reached }] : [])
}

export function getTimerParts(valueMs: number): Result<TimerParts> {
  if (!isTime(valueMs)) return invalidValue()
  const whole = Math.floor(valueMs)
  return ok(Object.freeze({
    days: Math.floor(whole / 86_400_000),
    hours: Math.floor(whole / 3_600_000) % 24,
    minutes: Math.floor(whole / 60_000) % 60,
    seconds: Math.floor(whole / 1_000) % 60,
    milliseconds: whole % 1_000,
  }))
}

/** How much of the way is done, from 0 to 100, or null for a timer without an end. */
export function getTimerProgress(state: TimerState, policies: TimerPolicies = {}): Result<number | null> {
  const span = resolvePolicies(policies)
  if (!span.ok) return span
  const valid = tryCreateTimerState(policies, state.valueMs, state.running)
  if (!valid.ok) return valid
  const { startMs, targetMs } = span.value
  if (targetMs === null) return ok(null)
  if (targetMs === startMs) return ok(100)
  return ok(Math.max(0, Math.min(100, (state.valueMs - startMs) / (targetMs - startMs) * 100)))
}

/** The action that started or stopped the timer, or `complete` when it reached its end. */
export type TimerRunningChangeCause = TimerAction | 'complete'

export interface TimerControllerOptions extends TimerPolicies {
  readonly autoStart?: boolean
  /** Runs for each time that passed while the timer was running. */
  readonly onTick?: (valueMs: number, parts: TimerParts) => void
  readonly onRunningChange?: (running: boolean, cause: TimerRunningChangeCause) => void
  /** Runs once the timer reached its end, after the other callbacks. It may start the timer again. */
  readonly onComplete?: (valueMs: number) => void
}

/** A timer without a screen. Its host counts the time and sends it as `tick`. */
export interface TimerController extends Pick<SemanticController<TimerState, TimerEvent, TimerCommand>, 'getSnapshot' | 'follow'> {
  readonly handleEvent: SemanticController<TimerState, TimerEvent, TimerCommand>['handle']
  getParts(): TimerParts
  getProgress(): number | null
}

export function createTimerController(options: TimerControllerOptions = {}): Result<TimerController> {
  const { countdown = false, startMs = 0, targetMs, autoStart, onTick, onRunningChange, onComplete } = options
  const policies: TimerPolicies = { countdown, startMs, ...(targetMs === undefined ? {} : { targetMs }) }
  const created = createSemanticController<TimerState, TimerEvent, TimerCommand, TimerCommand>({
    initial: tryCreateTimerState(policies, startMs, autoStart),
    reducer: (state, event) => applyTimerEvent(state, event, policies),
    toEffect: (command) => command,
    notify: [
      (previous, { valueMs }, event) => {
        if (typeof event === 'object' && valueMs !== previous.valueMs) onTick?.(valueMs, unwrap(getTimerParts(valueMs)))
      },
      (previous, { running }, event) => {
        if (running !== previous.running) onRunningChange?.(running, typeof event === 'object' ? 'complete' : event)
      },
    ],
    report: ({ valueMs }) => { onComplete?.(valueMs) },
  })
  if (!created.ok) return created
  const { getSnapshot, follow, handle: handleEvent } = created.value
  return ok(Object.freeze({
    getSnapshot, follow, handleEvent,
    getParts: () => unwrap(getTimerParts(getSnapshot().state.valueMs)),
    getProgress: () => unwrap(getTimerProgress(getSnapshot().state, policies)),
  }))
}

function resolvePolicies(
  { countdown = false, startMs = 0, targetMs = countdown ? 0 : null }: TimerPolicies,
): Result<Required<TimerPolicies>> {
  if (!isTime(startMs)) return fail('construction', 'timer-start-invalid', 'Timer start must be finite and non-negative.')
  if (targetMs === null ? countdown : !isTime(targetMs)) {
    return fail('construction', 'timer-target-invalid', 'Timer target must be finite and non-negative, or null for a timer that counts up.')
  }
  if (targetMs !== null && countdown && startMs < targetMs) {
    return fail('construction', 'timer-countdown-order-invalid', 'Countdown start must not be below its target.')
  }
  if (targetMs !== null && !countdown && startMs > targetMs) {
    return fail('construction', 'timer-countup-order-invalid', 'Elapsed timer start must not exceed its target.')
  }
  return ok({ countdown, startMs, targetMs })
}

function isTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function invalidValue(): Result<never> {
  return fail('construction', 'timer-value-invalid', 'Timer value must be finite and non-negative.')
}

/** The update to the next state, which stays the same one when nothing changes. */
function update(state: TimerState, next: Result<TimerState>, commands: readonly TimerCommand[] = []): Result<TimerUpdate> {
  if (!next.ok) return { ok: false, error: { ...next.error, class: 'transition-rejection' } }
  const { valueMs, running, completed } = next.value
  const same = valueMs === state.valueMs && running === state.running && completed === state.completed
  return createMachineUpdate(same ? state : next.value, commands)
}
