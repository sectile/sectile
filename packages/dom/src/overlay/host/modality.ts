import { acquireModalEffects, type ModalEffects } from '../modal/effects.js'
import { focusElement } from '../focus.js'
import { firstFocusable, lastFocusable } from './focusable.js'
import type { CreateOverlayModality, OverlayModalBehavior, OverlayModality, OverlayModalityContext } from './capability.contracts.js'

export const createModality: CreateOverlayModality = (context) => new Modality(context)

class Modality implements OverlayModality {
  readonly #context: OverlayModalityContext
  #start: HTMLElement | undefined
  #end: HTMLElement | undefined
  #effects: ModalEffects | undefined
  #unobserve: (() => void) | undefined
  #direction: 'forward' | 'backward' = 'forward'
  readonly #tab = (event: KeyboardEvent): void => {
    if (event.key === 'Tab' && this.#context.behavior().trapFocus && this.#context.open()) {
      this.#direction = event.shiftKey ? 'backward' : 'forward'
      this.#ensureGuards()
    }
  }
  readonly #guard = (): void => {
    if (!this.#context.open() || !this.#context.behavior().trapFocus) return
    const surface = this.#context.surface
    focusElement((this.#direction === 'backward' ? lastFocusable(surface) : firstFocusable(surface)) ?? surface)
  }

  public constructor(context: OverlayModalityContext) { this.#context = context }

  public bind(): void { this.#context.surface.ownerDocument?.addEventListener?.('keydown', this.#tab, true) }
  public unbind(): void { this.#context.surface.ownerDocument?.removeEventListener?.('keydown', this.#tab, true) }

  public enter(): void {
    this.#ensureGuards()
    this.#syncEffects()
  }

  public update(previous: OverlayModalBehavior): void {
    const next = this.#context.behavior()
    if (this.#context.engaged()) this.#ensureGuards()
    else if (!next.trapFocus) this.#removeGuards(true)
    const before = previous.interactOutsideExclusions ?? []
    const after = next.interactOutsideExclusions ?? []
    if (previous.modal !== next.modal || previous.trapFocus !== next.trapFocus
      || before.length !== after.length || before.some((branch, index) => branch !== after[index])) this.#syncEffects()
  }

  public leave(): ModalEffects | undefined {
    const effects = this.#detachEffects()
    this.#removeGuards()
    return effects
  }

  public dispose(): void {
    let failed = false, failure: unknown
    try { this.#detachEffects()?.release() } catch (error) { failed = true; failure = error }
    try { this.#removeGuards(true) } catch (error) { if (!failed) { failed = true; failure = error } }
    if (failed) throw failure
  }

  public observesOutsidePointer(): boolean {
    const behavior = this.#context.behavior()
    return behavior.modal && behavior.trapFocus
  }

  public guardOutsidePointer(event: PointerEvent): void {
    if (this.observesOutsidePointer() && this.#context.layers.guardsOutsidePointerFocus(this.#context.layerID, event)) event.preventDefault()
  }

  #ensureGuards(): void {
    if (!this.#context.behavior().trapFocus) { this.#removeGuards(true); return }
    const surface = this.#context.surface
    if (this.#start === undefined) {
      this.#start = createGuard(surface, 'start')
      this.#start?.addEventListener('focus', this.#guard)
    }
    if (this.#end === undefined) {
      this.#end = createGuard(surface, 'end')
      this.#end?.addEventListener('focus', this.#guard)
    }
    const parent = surface.parentNode
    if (parent === null || this.#start === undefined || this.#end === undefined) return
    if (this.#start.parentNode !== parent || this.#start.nextSibling !== surface) parent.insertBefore(this.#start, surface)
    if (this.#end.parentNode !== parent || surface.nextSibling !== this.#end) parent.insertBefore(this.#end, surface.nextSibling)
  }

  #removeGuards(dispose = false): void {
    this.#start?.remove()
    this.#end?.remove()
    if (!dispose) return
    this.#start?.removeEventListener('focus', this.#guard)
    this.#end?.removeEventListener('focus', this.#guard)
    this.#start = undefined
    this.#end = undefined
  }

  #syncEffects(): void {
    const context = this.#context
    if (!context.engaged() || !context.behavior().modal) { this.#detachEffects()?.release(); return }
    if (this.#effects !== undefined) { this.#effects.update(this.#branches()); return }
    this.#effects = acquireModalEffects(context.surface, this.#branches(), () => context.layers.getOrder(context.layerID))
    this.#unobserve = context.layers.observeLayers(() => {
      // Once this layer has left the stack, its own release decides the order of isolation and focus return.
      if (context.layers.getOrder(context.layerID) !== null) this.#effects?.update(this.#branches())
    })
  }

  #branches(): readonly HTMLElement[] {
    const { backdrop, behavior, layers, layerID } = this.#context
    const painted = backdrop()
    return [
      ...(painted === undefined ? [] : [painted]), ...(behavior().interactOutsideExclusions ?? []), ...layers.getDescendantElements(layerID),
      ...(this.#start === undefined ? [] : [this.#start]),
      ...(this.#end === undefined ? [] : [this.#end]),
    ]
  }

  #detachEffects(): ModalEffects | undefined {
    const effects = this.#effects
    this.#effects = undefined
    this.#unobserve?.()
    this.#unobserve = undefined
    return effects
  }
}

function createGuard(surface: HTMLElement, edge: 'start' | 'end'): HTMLElement | undefined {
  const createElement = surface.ownerDocument?.createElement
  if (typeof createElement !== 'function') return undefined
  const guard = createElement.call(surface.ownerDocument, 'span')
  guard.tabIndex = 0
  guard.setAttribute('aria-hidden', 'true')
  guard.setAttribute('data-sectile-focus-guard', edge)
  Object.assign(guard.style, {
    position: 'fixed', width: '1px', height: '1px', padding: '0', margin: '-1px', overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', border: '0',
  })
  return guard
}
