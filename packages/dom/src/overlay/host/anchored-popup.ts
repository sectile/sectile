/**
 * The overlay half of a family that opens a non-modal popup against its control and keeps its own open state, such as
 * the menus and the choice popups.
 */
import type { LayerPolicy } from '@sectile/core/layer-stack'
import { failResult, type Result } from '@sectile/core/result'
import type { CoreErrorCode } from '@sectile/core'
import type { AnchorElement, PositionOptions, PositionRect } from '../../position.js'
import type { LayerHostConnection, LayerHostTransferErrorCode } from '../layer/manager.js'
import { surfaceMoveFocus } from '../surface-move.js'
import { createAnchorFocus } from './anchor-focus.js'
import { createAnchoredPlacement, type AnchoredPlacement, type AnchorHiddenPolicy, type PopupPositionOptions } from './anchored-placement.js'
import type { OverlayCloseRequest, OverlayModalBehavior, PlacementSwitchable } from './capability.contracts.js'
import { createFocusLeave } from './focus-leave.js'
import { createFocusReturn } from './focus-return.js'
import { OverlayHost } from './overlay-host.js'
import { createTabExit } from './tab-exit.js'

export type { AnchorHiddenPolicy, PopupPositionOptions } from './anchored-placement.js'

/** Dismissal and placement options a popup adds to the options of its family. */
export interface AnchoredPopupOptions extends Omit<PositionOptions, 'arrowPadding'> {
  readonly position?: boolean
  /** `keep` leaves it in place, `hide` (default) hides it until the trigger returns, `close` asks to close it. */
  readonly whenAnchorHidden?: AnchorHiddenPolicy
  /** Default true. */
  readonly closeOnEscape?: boolean
  /** Default true. */
  readonly closeOnInteractOutside?: boolean
  /** Default true. Tab out of the popup moves on in the order of the page. */
  readonly closeOnFocusLeave?: boolean
  /** Keeps a closed layer until `completeLayerExit`, for an exit the renderer paints. */
  readonly retainExit?: boolean
}

export interface AnchoredPopupDismissalOptions {
  readonly closeOnEscape: boolean
  readonly closeOnInteractOutside: boolean
  readonly closeOnFocusLeave: boolean
}

export type AnchoredPopupErrorCode = CoreErrorCode | 'dom.layer-inactive'

/** What a family that opens from a control offers next to its own connection. */
export interface AnchoredPopupLayer {
  completeLayerExit(generation: number): Result<void, AnchoredPopupErrorCode>
  syncLayerHost(host: LayerHostConnection | undefined): Result<void, LayerHostTransferErrorCode | AnchoredPopupErrorCode>
  syncDismissal(options: AnchoredPopupDismissalOptions): Result<void, AnchoredPopupErrorCode>
}

export interface AnchoredPopupContext {
  readonly surface: HTMLElement
  readonly trigger: AnchorElement
  readonly layerHost: LayerHostConnection | null | undefined
  readonly manageVisibility: boolean
  /** The element the popup is placed against and hides with. Default is the trigger. */
  readonly anchor?: AnchorElement | undefined
  readonly anchorRect?: PositionRect | undefined
  /** Live geometry inside the trigger, such as a text caret. */
  readonly measureAnchor?: (() => PositionRect) | undefined
}

/** What the host asks of the family that owns the open state. */
export interface AnchoredPopupPort {
  readOpen(): boolean
  revision(): number
  /** True when the family took the request, which includes refusing it. */
  requestClose(reason: OverlayCloseRequest, event: Event | undefined): boolean
  /** The item that takes focus when focus has to be inside, such as the current one. */
  focusTarget?(): HTMLElement | undefined
  /** The popup or a layer it was opened from has moved. */
  moved?(): void
  ancestorClosed(): void
  /** False when the current close leaves focus where it went. */
  returnsFocus(): boolean
  restoreFocusTarget(): AnchorElement | undefined
  positioned(): void
  suspend(): void
  resume(): void
}

const inactive = (): Result<never, AnchoredPopupErrorCode> => failResult('transition-rejection', 'dom.layer-inactive', 'The connection has no popup presentation.')

/** The placement method of a connection whose popup may be absent. */
export function switchablePlacement(popup: () => PlacementSwitchable | undefined): PlacementSwitchable {
  return { syncPlacement: (placement, options) => popup()?.syncPlacement(placement, options) ?? inactive() }
}

/** The layer methods of a connection whose popup may be absent; they fail while it is. */
export function anchoredPopupLayer(popup: () => AnchoredPopupLayer | undefined): AnchoredPopupLayer {
  return {
    completeLayerExit: (generation) => popup()?.completeLayerExit(generation) ?? inactive(),
    syncLayerHost: (host) => popup()?.syncLayerHost(host) ?? inactive(),
    syncDismissal: (options) => popup()?.syncDismissal(options) ?? inactive(),
  }
}

function dismissalPolicy(options: Partial<AnchoredPopupDismissalOptions>): LayerPolicy {
  return {
    mode: 'non-modal',
    dismissOnEscape: options.closeOnEscape !== false,
    dismissOnInteractOutside: options.closeOnInteractOutside !== false,
    dismissOnFocusLeave: options.closeOnFocusLeave !== false,
  } as LayerPolicy
}

export class AnchoredPopupHost extends OverlayHost implements AnchoredPopupLayer {
  readonly #surface: HTMLElement
  readonly #trigger: AnchorElement
  /** The placement it was made with; `placement` is the current one. */
  readonly #anchored: AnchoredPlacement
  #port: AnchoredPopupPort | undefined
  /** The current opening has been placed. */
  #placed = false

  public constructor(context: AnchoredPopupContext, options: AnchoredPopupOptions) {
    const { surface, trigger } = context
    const holder: { host?: AnchoredPopupHost } = {}
    const placement = createAnchoredPlacement({
      root: surface, trigger,
      open: () => holder.host?.readOpen() === true,
      whenAnchorHidden: 'hide',
      focus: createAnchorFocus,
      onPositioned: () => { holder.host?.positioned() },
      measure: context.measureAnchor,
    }, { ...options, ...(context.anchor === undefined ? {} : { anchor: context.anchor }), ...(context.anchorRect === undefined ? {} : { anchorRect: context.anchorRect }) })
    super({
      surface, trigger, backdrop: undefined, placement,
      policy: dismissalPolicy(options),
      retainExit: options.retainExit === true,
      manageVisibility: context.manageVisibility,
      layerHost: context.layerHost ?? undefined,
      reservation: undefined,
    })
    holder.host = this
    this.#surface = surface
    this.#trigger = trigger
    this.#anchored = placement
  }

  /** Connects once the family can answer the port. */
  public connect(port: AnchoredPopupPort): void {
    this.#port = port
    const behavior = () => ({ ...this.behavior(), restoreFocus: true, restoreFocusTarget: port.restoreFocusTarget() })
    const focus = { surface: this.#surface, trigger: this.#trigger, layers: this.layers, layerID: this.layerID, behavior }
    const returnFocus = createFocusReturn({ surface: this.#surface, trigger: this.#trigger, behavior })
    this.attach({
      focusReturn: returnFocus,
      moveFocus: surfaceMoveFocus,
      focusLeave: createFocusLeave(focus),
      tabExit: createTabExit(focus),
    })
    this.bind()
    this.reconcile(false)
  }

  /**
   * False while the popup is hidden, retired or not placed yet, when focusing an item would do nothing. A popup its
   * renderer has just shown is placed first: it is concealed until then, which would take the focus away again.
   */
  public acceptsFocus(): boolean {
    if (!this.#placed) this.#place()
    const { hidden, inert, style } = this.#surface
    return !hidden && inert !== true && style?.visibility !== 'hidden'
  }

  protected positioned(): void {
    this.#placed = true
    this.#port?.positioned()
  }
  #place(): void {
    if (this.placement === this.#anchored) { this.#anchored.reconcile(); return }
    if (!this.readOpen() || !this.getActive()) return
    // Styles alone place any other popup, so it is ready as soon as it is shown.
    this.placement.update?.()
    this.positioned()
    this.present()
  }

  public readOpen(): boolean { return this.#port?.readOpen() === true }
  public revision(): number { return this.#port?.revision() ?? 0 }
  public requestClose(reason: OverlayCloseRequest, input: Event | undefined): boolean {
    return this.#port!.requestClose(reason, input)
  }
  public behavior(): OverlayModalBehavior {
    const modal = this.presentedModal === true
    return { modal, trapFocus: modal }
  }
  public focusTarget(): HTMLElement | undefined { return this.#port!.focusTarget?.() }
  public override follow(): void {
    this.#place()
    this.#port!.moved?.()
  }
  protected ancestorClosed(): void { this.#port!.ancestorClosed() }
  protected exclusions(): undefined { return undefined }
  protected transition(): boolean { return this.#port!.returnsFocus() }
  protected project(): void {}
  protected bindFamily(): void {}
  protected unbindFamily(): void {}
  protected suspended(): void {
    this.#placed = false
    this.#port!.suspend()
  }
  protected resumed(): void { this.#port!.resume() }

  /** Checks layer capacity before the family accepts an open state. */
  public override admit(open: boolean): Result<void> { return super.admit(open) }
  public override clearAdmission(): void { super.clearAdmission() }
  /** Projects an accepted change of the open state. */
  public override reconcile(previous: boolean | undefined): void {
    if (!this.readOpen()) this.#placed = false
    super.reconcile(previous)
    this.#place()
  }
  public syncDismissal(options: AnchoredPopupDismissalOptions): Result<void> {
    const result = this.configure({ ...dismissalPolicy(options), mode: this.policy.mode } as LayerPolicy)
    if (result.ok) this.syncOutside()
    return result
  }
  public syncPosition(options: PopupPositionOptions): void { this.#anchored.sync(options) }
  public place(rect: PositionRect | undefined): void { this.#anchored.place(rect) }
  public update(): void { this.#place() }
}
