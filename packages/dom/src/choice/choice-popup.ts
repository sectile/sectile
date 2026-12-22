/**
 * The open state of a choice popup between its family and the overlay host: what is asked before it changes, why it
 * closed, and which layer methods the connection offers.
 */
import type { Result } from '@sectile/core/result'
import type { LayerCloseReason } from '@sectile/core/layer-stack'
import type { DOMLayerPresentationListener, DOMLayerPresentationSubscription, DOMLayerReparentErrorCode } from '../overlay/layer/manager.js'
import { AnchoredPopupHost, type AnchoredPopupContext, type AnchoredPopupLayer, type AnchoredPopupOptions, type AnchoredPopupPort } from '../overlay/host/anchored-popup.js'
import type { PopupPositionOptions } from '../overlay/host/anchored-placement.js'
import { OpenChangeCause, requestOpenChange, type PopupEventCause, type PopupInputMethod, type PopupOpenChangeRequestHandler } from '../overlay/open-change.js'

/** The layer, placement and portal-move methods every choice popup connection offers. */
export interface ChoicePopupLayer extends AnchoredPopupLayer {
  getActive(): boolean
  getLayerOrder(): number | null
  subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription
  syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode>
  suspend(): void
  resume(): void
  /** Replaces the placement options; omitted ones return to their defaults. */
  syncPosition(options: PopupPositionOptions): void
  /** Capture existing focus before moving the same retained surface. */
  prepareMove(): void
  /** Refresh native geometry and restore only the captured focus. False cancels. */
  completeMove(restoreFocus?: boolean): void
}

/** The options of a choice list line up with the start of its control unless told otherwise. */
function aligned<Options extends { readonly align?: PopupPositionOptions['align'] }>(options: Options): Options {
  return options.align === undefined ? { ...options, align: 'start' } : options
}

export function createChoicePopupHost(context: AnchoredPopupContext, options: AnchoredPopupOptions): AnchoredPopupHost {
  return new AnchoredPopupHost(context, aligned(options))
}

export function choicePopupLayer(host: AnchoredPopupHost): ChoicePopupLayer {
  return {
    getActive: () => host.getActive(),
    getLayerOrder: () => host.getLayerOrder(),
    subscribeLayerPresentation: (listener) => host.subscribeLayerPresentation(listener),
    syncLayerParent: (parent) => host.syncLayerParent(parent),
    suspend: () => { host.suspend() },
    resume: () => { host.resume() },
    completeLayerExit: (generation) => host.completeLayerExit(generation),
    syncLayerHost: (next) => host.syncLayerHost(next),
    syncDismissal: (options) => host.syncDismissal(options),
    syncPosition: (options) => { host.syncPosition(aligned(options)) },
    prepareMove: () => { host.prepareMove() },
    completeMove: (restoreFocus) => { host.completeMove(restoreFocus) },
  }
}

/** What an event on the control of a closed list asks for while no connection listens. */
export interface ChoiceOpenIntent {
  readonly inputMethod: Exclude<PopupInputMethod, 'programmatic'>
  /** The key to pass to the connection's `handleKey` once the list shows; absent when the event only opens it. */
  readonly key?: string
}

/** Null when the event does not open a choice list. It neither consumes the event nor changes state. */
export function readChoiceOpenIntent(event: Event, typeahead: boolean): ChoiceOpenIntent | null {
  if (event.defaultPrevented) return null
  // Enter and Space activate the native button, which reports a click without a pointer detail.
  if (event.type === 'click') return { inputMethod: (event as MouseEvent).detail > 0 ? 'pointer' : 'keyboard' }
  if (event.type !== 'keydown') return null
  const { key, altKey, ctrlKey, metaKey, isComposing } = event as KeyboardEvent
  if (altKey || ctrlKey || metaKey || isComposing) return null
  return key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End' || (typeahead && key.length === 1 && key !== ' ')
    ? { inputMethod: 'keyboard', key } : null
}

/** False while the popup is hidden, retired or not placed yet, when focusing an option would do nothing. */
export function acceptsFocus(popup: HTMLElement): boolean {
  return !popup.hidden && popup.inert !== true && popup.style?.visibility !== 'hidden'
}

/** Brings the control of a popup that is hidden with it back into view, for a key that moves within the options. */
export function revealControl(popup: HTMLElement, control: HTMLElement): void {
  if (popup.hasAttribute?.('data-anchor-concealed')) control.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
}

/** What the open state needs from the family that owns it. */
export interface ChoicePopupFamily {
  readonly disabled: boolean
  readOpen(): boolean
  revision(): number
  getActive(): boolean
  /** Asks to close, as for any other input. */
  close(cause: PopupEventCause): void
  /** Closes without asking, because an ancestor already did. */
  forceClose(): void
}

export class ChoiceOpenState {
  readonly cause: OpenChangeCause = new OpenChangeCause()
  readonly #trigger: HTMLElement
  readonly #handler: PopupOpenChangeRequestHandler | undefined
  #event: Event | undefined
  #closeReason: LayerCloseReason | undefined
  #held = false

  public constructor(trigger: HTMLElement, handler: PopupOpenChangeRequestHandler | undefined) {
    this.#trigger = trigger
    this.#handler = handler
  }

  /** True while a refused change is applied: everything but the open state is accepted, and nothing reports it. */
  public get held(): boolean { return this.#held }

  /** Runs what a native event caused, so that a request can name the event. */
  public input(event: Event, inputMethod: PopupInputMethod, reason: LayerCloseReason | undefined, action: () => void): void {
    const previous = this.#event
    this.#event = event
    try { this.cause.run(inputMethod, reason, action) }
    finally { this.#event = previous }
  }

  /**
   * Asks before `apply` changes the open state. A refused change is dropped, or applied with the open state held when
   * the rest of it stands, such as a chosen value.
   */
  public change(family: ChoicePopupFamily, open: boolean, { cause, apply, keepsRefused }: {
    readonly cause: PopupEventCause | undefined
    readonly apply: () => boolean
    readonly keepsRefused: boolean
  }): boolean {
    const { inputMethod, reason } = this.cause.details(open)
    const revision = family.revision(), active = family.getActive()
    const accepted = requestOpenChange(this.#handler, open, {
      inputMethod, reason, event: cause?.event ?? this.#event,
      trigger: cause?.trigger ?? (open || reason === 'trigger' ? this.#trigger : undefined),
    })
    // The handler may have changed or released this control itself.
    if ((!accepted && !keepsRefused) || family.revision() !== revision || family.getActive() !== active) return false
    const previous = { reason: this.#closeReason, held: this.#held }
    this.#closeReason = reason ?? 'programmatic'
    this.#held = !accepted
    try { return apply() }
    finally { this.#closeReason = previous.reason; this.#held = previous.held }
  }

  /** What the host asks of the family; focus that left, or that a closing ancestor owns, stays where it is. */
  public port(family: ChoicePopupFamily, host: AnchoredPopupHost): Omit<AnchoredPopupPort, 'positioned' | 'suspend' | 'resume'> {
    return {
      readOpen: () => family.readOpen(),
      revision: () => family.revision(),
      requestClose: (reason, event) => {
        const inputMethod = reason === 'escape' || event?.type === 'keydown' ? 'keyboard' : reason === 'interact-outside' ? 'pointer' : 'programmatic'
        // A refused request still consumes its input.
        this.cause.run(inputMethod, reason, () => { family.close({ event }) })
        return true
      },
      ancestorClosed: () => {
        this.cause.run('programmatic', 'ancestor-closed', () => {
          const previous = this.#closeReason
          this.#closeReason = 'ancestor-closed'
          try {
            if (!family.disabled && family.readOpen()) requestOpenChange(this.#handler, false, { reason: 'ancestor-closed' })
            family.forceClose()
            // A refused close keeps its model, not the right to show a branch whose ancestor closed.
            if (family.readOpen()) host.suspend()
          } finally { this.#closeReason = previous }
        })
      },
      returnsFocus: () => this.#closeReason !== 'ancestor-closed' && this.#closeReason !== 'focus-leave',
      restoreFocusTarget: () => undefined,
    }
  }
}
