import { attemptAll } from '@sectile/core/adapter-runtime'
import {
  applyLayerStackEvent,
  createLayerStackState,
  getTopLayer,
  type LayerCloseReason,
  type LayerDismissReason,
  type LayerInput,
  type LayerStackState,
  type LayerStackCommand,
} from '@sectile/core/layer-stack'
import type { Result } from '@sectile/core/result'

export interface TerminalLayerRegistration {
  readonly layer: LayerInput<string>
  /**
   * Runs once the layer is closed: with the reason of a dismissal, or with `ancestor-closed` for a layer that closes
   * with the one it was opened from. A caller of `close` knows of that layer itself, so it does not run for that one.
   */
  readonly close: (reason: LayerCloseReason) => void
}

export interface TerminalLayerScope {
  readonly state: LayerStackState<string>
  open(registration: TerminalLayerRegistration): boolean
  close(id: string): boolean
  /** Closes the topmost layer when it takes the reason. A tooltip that does not take it lets it through to the layer below. */
  dismissTop(reason: LayerDismissReason): boolean
  isTop(id: string): boolean
}

export function createLayerStack(): TerminalLayerScope {
  return new ManagedTerminalLayerScope()
}

export function tryCreateLayerStack(): Result<TerminalLayerScope> {
  return { ok: true, value: createLayerStack() }
}

class ManagedTerminalLayerScope implements TerminalLayerScope {
  #state = createLayerStackState<string>()
  readonly #close = new Map<string, TerminalLayerRegistration['close']>()
  public get state(): LayerStackState<string> { return this.#state }

  public open(registration: TerminalLayerRegistration): boolean {
    const result = applyLayerStackEvent(this.#state, {
      type: 'open-layer',
      layer: registration.layer,
    })
    if (!result.ok) return false
    this.#state = result.value.state
    this.#close.set(registration.layer.id, registration.close)
    return true
  }

  public close(id: string): boolean {
    const result = applyLayerStackEvent(this.#state, { type: 'close-layer', id })
    if (!result.ok) return false
    this.#state = result.value.state
    this.#execute(result.value.commands, id)
    return true
  }

  public dismissTop(reason: LayerDismissReason): boolean {
    const result = applyLayerStackEvent(this.#state, { type: 'dismiss-top', reason })
    if (!result.ok || result.value.commands.length === 0) return false
    this.#state = result.value.state
    this.#execute(result.value.commands)
    return true
  }

  public isTop(id: string): boolean { return getTopLayer(this.#state)?.id === id }

  #execute(commands: readonly LayerStackCommand<string>[], initiatingID?: string): void {
    // Detach the entire committed generation before application code can reuse an ID.
    const callbacks = commands.map((command) => {
      const close = this.#close.get(command.id)
      this.#close.delete(command.id)
      return command.type === 'layer-opened' || command.id === initiatingID ? undefined : () => { close?.(command.reason) }
    })
    attemptAll((attempt) => {
      for (const callback of callbacks) if (callback !== undefined) attempt(callback)
    })
  }
}
