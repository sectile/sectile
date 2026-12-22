/**
 * The popup side of the menu button and context menu: one overlay host with anchored placement. Inline menus do not
 * import this module, so they carry no layer or placement code.
 */
import type { LayerPolicy } from '@sectile/core/layer-stack'
import { failResult, type Result } from '@sectile/core/result'
import type { CoreErrorCode } from '@sectile/core'
import type { PositionOptions, PositionRect } from '../../position.js'
import type { DOMLayerDismissReason, LayerHostConnection, LayerHostTransferErrorCode } from '../layer/manager.js'
import { createAnchorFocus } from '../host/anchor-focus.js'
import { createAnchoredPlacement, type AnchoredPlacement, type AnchorHiddenPolicy } from '../host/anchored-placement.js'
import { resolveAnchorVisibility, type AnchorVisibilityState } from '../host/anchor-visibility.js'
import type { AnchorVisibility } from '../position/anchor-measurement.js'
import { acquireConcealment, type ConcealmentLease } from '../position/concealment.js'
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
  /** Keeps a closed layer until `completeLayerExit`, for an exit the renderer paints. */
  readonly retainExit?: boolean
}

export interface MenuDismissalOptions {
  readonly closeOnEscape: boolean
  readonly closeOnInteractOutside: boolean
  readonly closeOnFocusLeave: boolean
}

/** What a menu that opens from a control offers next to the menu itself. */
export interface MenuPopupLayer {
  completeLayerExit(generation: number): Result<void, MenuLayerErrorCode>
  syncLayerHost(host: LayerHostConnection | undefined): Result<void, LayerHostTransferErrorCode | MenuLayerErrorCode>
  syncDismissal(options: MenuDismissalOptions): Result<void, MenuLayerErrorCode>
}

export type MenuLayerErrorCode = CoreErrorCode | 'dom.layer-inactive'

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

export interface MenuPopup extends MenuPopupLayer {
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
  /** Hiding of one submenu with its parent item; undefined when the menu keeps hidden anchors. */
  createSubmenuHiding(context: SubmenuHidingContext): SubmenuHiding | undefined
  prepareMove(): void
  completeMove(restoreFocus?: boolean): void
  suspend(): void
  resume(): void
  disconnect(): void
}

export interface SubmenuHidingContext {
  readonly submenu: HTMLElement
  /** The parent item the submenu is placed against. */
  readonly item: HTMLElement
  /** Measures again; the answer arrives through `visibility`. */
  readonly remeasure: () => void
}

export interface SubmenuHiding {
  visibility(value: AnchorVisibility): void
  /** Shows a hidden submenu and forgets what was seen, as for a close or a released placement. */
  reset(): void
}

export type CreateMenuPopup =(context: MenuPopupContext) => MenuPopup

export interface MenuPopupBinding {
  /** Handed to the menu control, which decides whether it has a popup at all. */
  readonly create: CreateMenuPopup
  /** The layer methods of the connection; they fail while the menu has no popup. */
  readonly layer: MenuPopupLayer
}

export function createMenuPopup(options: MenuPopupOptions): MenuPopupBinding {
  let popup: MenuPopup | undefined
  const inactive = (): Result<never, MenuLayerErrorCode> => failResult('transition-rejection', 'dom.layer-inactive', 'Menu has no popup presentation.')
  return {
    create: (context) => popup = new MenuPopupHost(context, options),
    layer: {
      completeLayerExit: (generation) => popup?.completeLayerExit(generation) ?? inactive(),
      syncLayerHost: (host) => popup?.syncLayerHost(host) ?? inactive(),
      syncDismissal: (next) => popup?.syncDismissal(next) ?? inactive(),
    },
  }
}

/**
 * A submenu only ever hides: closing belongs to the root menu. Focus the user can see keeps it shown, and focus a
 * pointer left inside moves to the parent item and back.
 */
function createSubmenuHiding(root: HTMLElement, { submenu, item, remeasure }: SubmenuHidingContext): SubmenuHiding {
  const focus = createAnchorFocus({ surfaces: () => [submenu], fallback: () => item })
  let state: AnchorVisibilityState | undefined
  let concealment: ConcealmentLease | undefined
  let watched: Document | undefined

  const reveal = (): boolean => {
    if (concealment === undefined) return false
    submenu.removeAttribute('data-anchor-concealed')
    concealment.release()
    concealment = undefined
    return true
  }
  // Focus decides whether it may hide, and moving focus does not move the item.
  const watch = (needed: boolean): void => {
    if (needed === (watched !== undefined)) return
    for (const type of ['focusin', 'focusout']) {
      if (needed) submenu.ownerDocument.addEventListener(type, remeasure, true)
      else watched!.removeEventListener(type, remeasure, true)
    }
    watched = needed ? submenu.ownerDocument : undefined
  }

  return {
    visibility(value) {
      // Under a hidden root the item inherits the hiding; it is judged again when the root returns.
      if (submenu.hidden || root.hidden || root.hasAttribute('data-anchor-concealed')) return
      const visibility = value === 'visible' ? value : 'hidden'
      const decision = resolveAnchorVisibility(state, {
        anchor: item, visibility, policy: 'hide',
        blockers: { focus: visibility !== 'visible' && focus.blocks(), modal: false, modalDescendant: false },
      })
      state = decision.state
      if (decision.action === 'hide') {
        focus.handOff()
        submenu.setAttribute('data-anchor-concealed', '')
        concealment = acquireConcealment(submenu)
        concealment.set(true)
      } else if (decision.action === 'show' && reveal()) focus.restore()
      watch(visibility !== 'visible')
    },
    reset() {
      watch(false)
      state = undefined
      reveal()
    },
  }
}

class MenuPopupHost extends OverlayHost implements MenuPopup {
  readonly #surface: HTMLElement
  readonly #trigger: HTMLElement
  readonly #placement: AnchoredPlacement
  readonly #keepsHiddenAnchor: boolean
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
      retainExit: options.retainExit === true,
      manageVisibility: context.manageVisibility,
      layerHost: context.layerHost ?? undefined,
      reservation: undefined,
    })
    holder.host = this
    this.#surface = surface
    this.#trigger = trigger
    this.#placement = placement
    this.#keepsHiddenAnchor = options.whenAnchorHidden === 'keep'
  }

  public createSubmenuHiding(context: SubmenuHidingContext): SubmenuHiding | undefined {
    return this.#keepsHiddenAnchor ? undefined : createSubmenuHiding(this.#surface, context)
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
  public syncDismissal(options: MenuDismissalOptions): Result<void> {
    const result = this.configure({
      mode: 'non-modal', dismissOnEscape: options.closeOnEscape,
      dismissOnInteractOutside: options.closeOnInteractOutside, dismissOnFocusLeave: options.closeOnFocusLeave,
    } as LayerPolicy)
    if (result.ok) this.syncOutside()
    return result
  }
  public place(rect: PositionRect | undefined): void { this.#placement.place(rect) }
  public update(): void { this.#placement.reconcile() }
}
