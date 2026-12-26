/**
 * The open state of a choice popup between its family and the overlay host: what is asked before it changes, why it
 * closed, and which layer methods the connection offers.
 */
import type { CoreErrorCode, StableID } from '@sectile/core'
import { attemptAll } from '@sectile/core/adapter-runtime'
import type { PreviewedController } from '@sectile/core/owned-controller'
import { failResult, type Result } from '@sectile/core/result'
import type { LayerCloseReason } from '@sectile/core/layer-stack'
import { rejectRevisionInput, type RevisionResult, type RevisionSnapshot } from '@sectile/core/revision'
import { stableIDToken } from '../identity.js'
import { isTriggerDisabled } from '../interaction/interaction.attributes.js'
import { printableKey, takesKey } from '../interaction/keyboard.js'
import type { AnchorElement } from '../internal/anchor-element.js'
import { holdsFocus } from '../internal/focus-loss.js'
import type { DOMLayerPresentationListener, DOMLayerPresentationSubscription, DOMLayerReparentErrorCode, LayerHostConnection } from '../overlay/layer/manager.js'
import { AnchoredPopupHost, anchoredPopupLayer, type AnchoredPopupContext, type AnchoredPopupLayer, type AnchoredPopupOptions, type AnchoredPopupPort, type PopupPositionOptions } from '../overlay/host/anchored-popup.js'
import { closingInputMethod, OpenChangeCause, requestOpenChange, type PopupEventCause, type PopupInputMethod, type PopupOpenChangeRequestHandler } from '../overlay/open-change.js'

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

/** The popup of a field lines up with the start of its control unless told otherwise. */
export function aligned<Options extends { readonly align?: PopupPositionOptions['align'] }>(options: Options): Options {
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

/** The layer and placement methods of a connection whose popup may be absent; layer work fails while it is. */
export function attachedPopupLayer(popup: () => AnchoredPopupHost | undefined): Omit<ChoicePopupLayer, 'getActive' | 'suspend' | 'resume'> {
  const absent = 'The connection has no popup presentation.'
  return {
    ...anchoredPopupLayer(popup),
    getLayerOrder: () => popup()?.getLayerOrder() ?? null,
    subscribeLayerPresentation: (listener) => popup()?.subscribeLayerPresentation(listener) ?? failResult('transition-rejection', 'dom.layer-inactive', absent),
    syncLayerParent: (parent) => popup()?.syncLayerParent(parent) ?? failResult('transition-rejection', 'dom.layer-parent-inactive', absent),
    syncPosition: (options) => { popup()?.syncPosition(aligned(options)) },
    prepareMove: () => { popup()?.prepareMove() },
    completeMove: (restoreFocus) => { popup()?.completeMove(restoreFocus) },
  }
}

/** Options of the popup an editable control shows. */
export interface ChoicePopupOptions extends AnchoredPopupOptions {
  readonly layerHost?: LayerHostConnection
  readonly manageVisibility?: boolean
}

/** What an event on the control of a closed list asks for while no connection listens. */
export interface ChoiceOpenIntent {
  readonly inputMethod: Exclude<PopupInputMethod, 'programmatic'>
  /** The key to pass to the connection's `handleKey` once the list shows; absent when the event only opens it. */
  readonly key?: string
}

/** Null when the event does not open a choice list. It neither consumes the event nor changes state. */
export function readChoiceOpenIntent(event: Event, typeahead: boolean): ChoiceOpenIntent | null {
  if (!takesKey(event as KeyboardEvent) || isTriggerDisabled(event.currentTarget)) return null
  // Enter and Space activate the native button, which reports a click without a pointer detail.
  if (event.type === 'click') return { inputMethod: (event as MouseEvent).detail > 0 ? 'pointer' : 'keyboard' }
  if (event.type !== 'keydown') return null
  const { key, altKey, ctrlKey, metaKey } = event as KeyboardEvent
  const moves = !altKey && !ctrlKey && !metaKey && (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End')
  return moves || (typeahead && key !== ' ' && printableKey(event as KeyboardEvent) !== null) ? { inputMethod: 'keyboard', key } : null
}

/** Brings the control of a popup that is hidden with it back into view, for a key that moves within the options. */
export function revealControl(popup: HTMLElement, control: Element): void {
  if (popup.hasAttribute?.('data-anchor-concealed')) control.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
}

/** The first registered item of `ids`, or the first one that is enabled, for focus that has to be inside the popup. */
export function choiceFocusTarget(popup: HTMLElement, attribute: string, ids: readonly (StableID | null)[]): HTMLElement | undefined {
  const items = [...popup.querySelectorAll<HTMLElement>(`[${attribute}]`)]
  for (const id of ids) {
    const item = id === null ? undefined : items.find((element) => element.getAttribute(attribute) === stableIDToken(id))
    if (item !== undefined) return item
  }
  return items.find((element) => element.getAttribute('aria-disabled') !== 'true')
}

/** What the open state needs from the family that owns it. */
export interface ChoicePopupFamily {
  readOpen(): boolean
  revision(): number
  getActive(): boolean
  /** Asks to close, as for any other input. */
  close(cause: PopupEventCause): void
  /** Closes without asking, because an ancestor already did. */
  forceClose(): void
}

/**
 * What a controller made apart from its connection shares with the connection that shows its popup. The controller owns
 * the open state and asks before it changes; the connection names the events and lends its layer.
 */
export interface ChoiceControllerLink {
  readonly popup: ChoiceOpenState
  surface: ChoiceSurfaceLink | undefined
}
export interface ChoiceSurfaceLink {
  getActive(): boolean
  /** Checks layer capacity before the state that needs the layer is accepted. */
  admit(open: boolean): Result<void>
}

/** What a controller made apart from its connection does with an event that can change the open state. */
interface ChoiceController<State, Event, Effect, Code extends string> extends PreviewedController<State, Event, Code> {
  getSnapshot(): RevisionSnapshot<State>
  handleEvent(event: Event, expectedRevision?: number): RevisionResult<State, Effect, CoreErrorCode | Code>
}

/**
 * Sends an event to a controller made apart from its connection, and asks first when it would change the open state. A
 * change that is refused is dropped, or applied with the open state held when the rest of it stands.
 */
export function sendChoiceEvent<State, Event, Effect, Code extends string = CoreErrorCode>(
  link: ChoiceControllerLink,
  controller: ChoiceController<State, Event, Effect, Code>,
  event: Event,
  { expectedRevision, keepsRefused, readOpen }: {
    readonly expectedRevision: number | undefined
    readonly keepsRefused: boolean
    readonly readOpen: (state: State) => boolean
  },
): RevisionResult<State, Effect, CoreErrorCode | Code> {
  const preview = controller.preview(event), { state, revision } = controller.getSnapshot(), current = readOpen(state)
  const open = preview.ok && (expectedRevision === undefined || expectedRevision === revision) ? readOpen(preview.value) : current
  if (open === current) return controller.handleEvent(event, expectedRevision)
  let result: RevisionResult<State, Effect, CoreErrorCode | Code> | undefined
  link.popup.change({
    revision: () => controller.getSnapshot().revision,
    getActive: () => link.surface?.getActive() === true,
  }, open, {
    cause: undefined,
    apply: () => { result = controller.handleEvent(event, expectedRevision); return result.ok },
    keepsRefused,
  })
  return result ?? rejectRevisionInput(controller.getSnapshot(), {
    class: 'transition-rejection', code: 'interaction-disabled', message: 'The change of the open state was refused.',
  })
}

export class ChoiceOpenState {
  readonly cause: OpenChangeCause = new OpenChangeCause()
  /** The control a request names; a controller learns it from its connection. */
  trigger: AnchorElement | undefined
  readonly #handler: PopupOpenChangeRequestHandler | undefined
  #event: Event | undefined
  #held = false

  public constructor(trigger: AnchorElement | undefined, handler: PopupOpenChangeRequestHandler | undefined) {
    this.trigger = trigger
    this.#handler = handler
  }

  /** True while a refused change is applied: everything but the open state is accepted, and nothing reports it. */
  public get held(): boolean { return this.#held }

  /** Runs what a native event caused, so that a request can name the event. */
  public input<T>(event: Event | undefined, inputMethod: PopupInputMethod | undefined, reason: LayerCloseReason | undefined, action: () => T): T {
    const previous = this.#event
    this.#event = event
    try { return this.cause.run(inputMethod, reason, action) }
    finally { this.#event = previous }
  }

  /** Runs a click on the trigger; keyboard activation reports one without a pointer detail. */
  public press(event: MouseEvent, action: () => void): void {
    if (!isTriggerDisabled(this.trigger)) this.input(event, event.detail > 0 ? 'pointer' : 'keyboard', 'trigger', action)
  }

  /**
   * Asks before `apply` changes the open state. A refused change is dropped, or applied with the open state held when
   * the rest of it stands, such as a chosen value.
   */
  public change(family: Pick<ChoicePopupFamily, 'revision' | 'getActive'>, open: boolean, { cause, apply, keepsRefused }: {
    readonly cause: PopupEventCause | undefined
    readonly apply: () => boolean
    readonly keepsRefused: boolean
  }): boolean {
    const { inputMethod, reason } = this.cause.details(open)
    const revision = family.revision(), active = family.getActive()
    // A closing ancestor was already reported; it does not ask twice.
    const accepted = reason === 'ancestor-closed' || requestOpenChange(this.#handler, open, {
      inputMethod, reason, event: cause?.event ?? this.#event,
      trigger: cause?.trigger ?? (open || reason === 'trigger' ? this.trigger : undefined),
    })
    // The handler may have changed or released this control itself.
    if ((!accepted && !keepsRefused) || family.revision() !== revision || family.getActive() !== active) return false
    const held = this.#held
    this.#held = !accepted
    try { return apply() }
    finally { this.#held = held }
  }

  /** What the host asks of the family. */
  public port(family: ChoicePopupFamily, host: AnchoredPopupHost): Omit<AnchoredPopupPort, 'positioned' | 'suspend' | 'resume'> {
    return {
      readOpen: () => family.readOpen(),
      revision: () => family.revision(),
      requestClose: (reason, event) => {
        // A refused request still consumes its input.
        this.cause.run(closingInputMethod(reason, event), reason, () => { family.close({ event }) })
        return true
      },
      ancestorClosed: () => {
        const reason = 'ancestor-closed'
        this.cause.run('programmatic', reason, () => {
          attemptAll((attempt) => {
            attempt(() => { if (family.readOpen()) requestOpenChange(this.#handler, false, { reason }) })
            attempt(() => { family.forceClose() })
            // A refused close keeps its model, not the right to show a branch whose ancestor closed.
            attempt(() => { if (family.readOpen()) host.quarantine() })
          })
        })
      },
      returnsFocus: () => this.cause.returnsFocus(),
      restoreFocusTarget: () => undefined,
    }
  }
}

/** An editable control that keeps its text, listeners and composition while its popup comes and goes. */
export interface EditableChoiceControl extends ChoicePopupFamily {
  readonly input: HTMLElement
  readonly state: ChoiceOpenState
  readonly measureAnchor?: AnchoredPopupContext['measureAnchor']
  /** Escape then belongs to the input method. */
  isComposing(): boolean
  /** Releases and takes back the native work of the control, for a retired layer. */
  suspend(): void
  resume(): void
}

export class EditableChoicePopup {
  readonly #control: EditableChoiceControl
  #host: AnchoredPopupHost | undefined
  #projectedOpen = false

  public constructor(control: EditableChoiceControl) { this.#control = control }

  public get host(): AnchoredPopupHost | undefined { return this.#host }

  public attach(surface: HTMLElement, options: ChoicePopupOptions): void {
    const control = this.#control, { state } = control
    const host = createChoicePopupHost({
      surface, trigger: control.input, layerHost: options.layerHost, manageVisibility: options.manageVisibility !== false,
      measureAnchor: control.measureAnchor,
    }, options)
    const port = state.port(control, host)
    this.#host = host
    this.#projectedOpen = control.readOpen()
    try {
      host.connect({
        ...port,
        requestClose: (reason, event) => reason === 'escape' && control.isComposing() ? false : port.requestClose(reason, event),
        // Focus normally stays in the input; anywhere else outside the popup it is not this popup's to move.
        returnsFocus: () => port.returnsFocus() && holdsFocus(surface),
        positioned: () => {},
        suspend: () => { if (control.getActive()) control.suspend() },
        resume: () => { this.#projectedOpen = control.readOpen(); control.resume() },
      })
      if (!control.getActive()) host.suspend()
    } catch (error) {
      try { this.release() } catch { /* Preserve the connection failure. */ }
      throw error
    }
  }

  /** Lets the popup go; the control and an accepted open state stay. */
  public release(): void {
    const host = this.#host
    this.#host = undefined
    host?.disconnect()
  }

  /** Shows an accepted change of the open state, or places an open popup again after its content changed. */
  public project(): void {
    const open = this.#control.readOpen(), previous = this.#projectedOpen
    this.#projectedOpen = open
    if (open !== previous) this.#host?.reconcile(previous)
    else if (open) this.#host?.update()
  }

  public suspend(): void {
    if (this.#host === undefined) this.#control.suspend()
    else this.#host.suspend()
  }

  public resume(): void {
    if (this.#host !== undefined) { this.#host.resume(); return }
    try { this.#control.resume() }
    catch (error) {
      try { this.#control.suspend() } catch { /* Preserve the resumption failure. */ }
      throw error
    }
  }
}
