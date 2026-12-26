import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createTimerController,
  type TimerCommand,
  type TimerController,
  type TimerControllerOptions,
  type TimerEvent,
  type TimerParts,
  type TimerState,
} from '@sectile/core/timer'
import { TerminalControl } from './composite/terminal-control.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { TimerAction, TimerRunningChangeCause } from '@sectile/core/timer'

export interface TimerOptions extends TimerControllerOptions {
  readonly onUpdate?: () => void
}

export type TimerTickHandler = NonNullable<TimerOptions['onTick']>
export type TimerRunningChangeHandler = NonNullable<TimerOptions['onRunningChange']>
export type TimerCompleteHandler = NonNullable<TimerOptions['onComplete']>
export type TimerUpdateHandler = NonNullable<TimerOptions['onUpdate']>

/** A timer whose time the application counts: it calls `tick` with the time that passed. */
export interface TimerConnection {
  getSnapshot(): RevisionSnapshot<TimerState>
  handleEvent(event: TimerEvent): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
  start(): boolean
  pause(): boolean
  resume(): boolean
  reset(): boolean
  restart(): boolean
  tick(elapsedMs: number): boolean
  getParts(): TimerParts
  getProgress(): number | null
}

export function createTimer(options: TimerOptions = {}): FacadeConnection<TimerConnection> {
  return unwrap(tryCreateTimer(options))
}

export function tryCreateTimer(options: TimerOptions = {}): Result<FacadeConnection<TimerConnection>> {
  return createFacadeConnection(options, (connected: TimerOptions): Result<TimerConnection> => {
    const controller = createTimerController(connected)
    return controller.ok
      ? { ok: true, value: new TerminalTimer({ ...connected, controller: controller.value }, (input, state) =>
          toTimerEvent(input, state.running || state.valueMs !== (connected.startMs ?? 0))) }
      : controller
  })
}

/** An Escape in a timer that has not begun is left to what is around it. */
function toTimerEvent({ key, altKey, ctrlKey }: TerminalKeyboardInput, begun: boolean): TimerEvent | null {
  if (altKey === true || ctrlKey === true) return null
  return key === 'space' ? 'toggle' : key === 'r' ? 'restart' : key === 'escape' && begun ? 'reset' : null
}

class TerminalTimer extends TerminalControl<TimerEvent, TimerState, TimerCommand, TimerController> implements TimerConnection {
  public start(): boolean { return this.handleEvent('start') }
  public pause(): boolean { return this.handleEvent('pause') }
  public resume(): boolean { return this.handleEvent('resume') }
  public reset(): boolean { return this.handleEvent('reset') }
  public restart(): boolean { return this.handleEvent('restart') }
  public tick(elapsedMs: number): boolean { return this.handleEvent({ type: 'tick', elapsedMs }) }
  public getParts(): TimerParts { return this.controller.getParts() }
  public getProgress(): number | null { return this.controller.getProgress() }
}
