/**
 * The popup side of the menu button and context menu: one overlay host with anchored placement. Inline menus do not
 * import this module, so they carry no layer or placement code.
 */
import type { LayerPolicy } from '@sectile/core/layer-stack'
import type { Result } from '@sectile/core/result'
import type { PositionOptions, PositionRect } from '../../position.js'
import type { DOMLayerDismissReason, LayerHostConnection } from '../layer/manager.js'
import { createAnchorFocus } from '../host/anchor-focus.js'
import { createAnchoredPlacement, type AnchoredPlacement, type AnchorHiddenPolicy } from '../host/anchored-placement.js'
import { createFocusLeave } from '../host/focus-leave.js'
import { createFocusReturn } from '../host/focus-return.js'
import { OverlayHost } from '../host/overlay-host.js'
import { createTabExit } from '../host/tab-exit.js'
import { surfaceMoveFocus } from '../surface-move.js'

/** Dismissal and placement options a popup menu adds to the menu options. */
export interface MenuPopupOptions extends Omit<PositionOptions, 'hideWhenDetached' | 'arrowPadding'> {
  readonly position?: boolean
  /** `keep` leaves it in place, `hide` (default) hides it until the trigger returns, `close` asks to close it. */
  readonly whenAnchorHidden?: AnchorHiddenPolicy
  /** Default true. */
  readonly closeOnEscape?: boolean
  /** Default true. */
  readonly closeOnInteractOutside?: boolean
  /** Default true. Tab out of the menu moves on in the order of the page. */
  readonly closeOnFocusLeave?: boolean
}

export interface MenuPopupContext {
  readonly surface: HTMLElement
  readonly trigger: HTMLElement
  readonly layerHost: LayerHostConnection | null | undefined
  readonly manageVisibility: boolean
  readonly anchorRect: PositionRect | undefined
}

/** What the host asks of the menu that owns the open state. */
export interface MenuPopupPort {
  readOpen(): boolean
  revision(): number
  /** True when the menu took the request, which includes refusing it. */
  requestClose(reason: DOMLayerDismissReason | 'anchor-hidden', event: Event | undefined): boolean
  ancestorClosed(): void
  /** False when the current close leaves focus where it went. */
  returnsFocus(): boolean
  restoreFocusTarget(): HTMLElement | undefined
  positioned(): void
  suspend(): void
  resume(): void
}

export interface MenuPopup {
  getActive(): boolean
  getLayerOrder(): number | null
  subscribeLayerPresentation: OverlayHost['subscribeLayerPresentation']
  syncLayerParent: OverlayHost['syncLayerParent']
  /** Checks layer capacity before the menu accepts an open state. */
  admit(open: boolean): Result<void>
  clearAdmission(): void
  /** Connects once the menu can answer the port. */
  connect(port: MenuPopupPort): void
  /** Projects an accepted change of the open state. */
  reconcile(previous: boolean | undefined): void
  place(rect: PositionRect | undefined): void
  update(): void
  prepareMove(): void
  completeMove(restoreFocus?: boolean): void
  suspend(): void
  resume(): void
  disconnect(): void
}

export type CreateMenuPopup = (context: MenuPopupContext) => MenuPopup

export function createMenuPopup(options: MenuPopupOptions): CreateMenuPopup {
  return (context) => new MenuPopupHost(context, options)
}

class MenuPopupHost extends OverlayHost implements MenuPopup {
  readonly #surface: HTMLElement
  readonly #trigger: HTMLElement
  readonly #placement: AnchoredPlacement
  #port: MenuPopupPort | undefined

  public constructor(context: MenuPopupContext, options: MenuPopupOptions) {
    const { surface, trigger } = context
    const holder: { host?: MenuPopupHost } = {}
    const placement = createAnchoredPlacement({
      root: surface, trigger,
      open: () => holder.host?.readOpen() === true,
      whenAnchorHidden: 'hide',
      focus: createAnchorFocus,
      onPositioned: () => { holder.host?.positioned() },
    }, { ...options, ...(context.anchorRect === undefined ? {} : { anchorRect: context.anchorRect }) })
    super({
      surface, trigger, backdrop: undefined, placement,
      policy: {
        mode: 'non-modal',
        dismissOnEscape: options.closeOnEscape !== false,
        dismissOnInteractOutside: options.closeOnInteractOutside !== false,
        dismissOnFocusLeave: options.closeOnFocusLeave !== false,
      } as LayerPolicy,
      retainExit: false,
      manageVisibility: context.manageVisibility,
      layerHost: context.layerHost ?? undefined,
      reservation: undefined,
    })
    holder.host = this
    this.#surface = surface
    this.#trigger = trigger
    this.#placement = placement
  }

  public connect(port: MenuPopupPort): void {
    this.#port = port
    const behavior = () => ({ modal: false, trapFocus: false, restoreFocus: true, restoreFocusTarget: port.restoreFocusTarget() })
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

  public positioned(): void { this.#port?.positioned() }
  protected readOpen(): boolean { return this.#port?.readOpen() === true }
  protected revision(): number { return this.#port?.revision() ?? 0 }
  protected requestClose(reason: DOMLayerDismissReason | 'anchor-hidden', input: Event | undefined): boolean {
    return this.#port!.requestClose(reason, input)
  }
  protected ancestorClosed(): void { this.#port!.ancestorClosed() }
  protected exclusions(): undefined { return undefined }
  protected transition(): boolean { return this.#port!.returnsFocus() }
  protected project(): void {}
  protected bindFamily(): void {}
  protected unbindFamily(): void {}
  protected suspended(): void { this.#port!.suspend() }
  protected resumed(): void { this.#port!.resume() }

  public override admit(open: boolean): Result<void> { return super.admit(open) }
  public override clearAdmission(): void { super.clearAdmission() }
  public override reconcile(previous: boolean | undefined): void {
    super.reconcile(previous)
    this.#placement.reconcile()
  }
  public place(rect: PositionRect | undefined): void { this.#placement.place(rect) }
  public update(): void { this.#placement.reconcile() }
}
