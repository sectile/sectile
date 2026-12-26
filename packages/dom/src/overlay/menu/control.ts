/** The page side of every menu: it shows Core's menu on its elements, and turns keys, presses and the focus into events. */
import type { CoreErrorCode, Result, StableID } from '@sectile/core'
import { attemptAll, ControllerView } from '@sectile/core/adapter-runtime'
import {
  createMenuController, resolveMenuHorizontalArrow, tryCreateMenuModel,
  type MenuCommand, type MenuConfiguration, type MenuController, type MenuEvent, type MenuModel, type MenuPolicies, type MenuState,
} from '@sectile/core/menu'
import { failResult, okResult } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TreeNodeInput } from '@sectile/core/tree'
import type { TypeaheadOptions } from '@sectile/core/typeahead'
import { DOMCompositeFocusEntry } from '../../composite/focus-entry.js'
import { pointerRests } from '../../interaction/gesture.js'
import {
  createDisabledOwner, createDOMAttributeBinding, isTriggerDisabled, projectAccessibleLabel, writeAttributes, type DOMAttributeBinding,
} from '../../interaction/interaction.attributes.js'
import {
  horizontalArrow, ownsKey, printableKey, takesKey, unsupportedKey, usesKey, type ReadingDirection,
} from '../../interaction/keyboard.js'
import { createHiddenBinding, type HiddenBinding } from '../../interaction/visibility.js'
import { ConnectionListeners } from '../../internal/connection-listeners.js'
import { focusedElementOf, focusIsNowhere, FocusPresence } from '../../internal/focus-loss.js'
import { topLayerOf } from '../../internal/layer-order.js'
import type { AnchorElement, PositionOptions, PositionRect } from '../../position.js'
import { isFocusReturnTarget, isLibraryFocus } from '../focus.js'
import type { AnchoredPopupPort } from '../host/anchored-popup.js'
import type { OverlayCloseRequest } from '../host/capability.contracts.js'
import type {
  DOMLayerPresentationListener, DOMLayerPresentationSubscription, DOMLayerReparentErrorCode, LayerHostConnection,
} from '../layer/manager.js'
import {
  closingInputMethod, OpenChangeCause, requestOpenChange,
  type LayerCloseReason, type PopupEventCause, type PopupInputMethod, type PopupOpenChangeHandler, type PopupOpenChangeRequestHandler,
} from '../open-change.js'
import { createPosition, snapshotPositionRect } from '../position/position.connection.js'
import { captureSurfaceMoveFocus, restoreSurfaceMoveFocus, type SurfaceMoveFocus } from '../surface-move.js'
import {
  getMenuItemAttributes, getMenuRootAttributes, getMenuSubmenuPlacement, getMenuTriggerAttributes, isMenuFallbackEligible,
  isMenuItemCheckable, isMenuRow, type MenuItemAttributesOptions, type MenuKind,
} from './menu.attributes.js'
import type { CreateMenuPopup, MenuPopup } from './menu-popup.js'
import { readMenuOpenIntent } from './open-intent.js'

export type {
  LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler, PopupOpenChangeRequestDetails,
  PopupOpenChangeRequestHandler,
} from '../open-change.js'

export type MenuConstructionErrorCode = CoreErrorCode | 'dom.menu-definition-ambiguous'

type MenuDefinition<ID extends StableID> =
  | { readonly items: readonly TreeNodeInput<ID>[]; readonly model?: never }
  | { readonly model: MenuModel<ID>; readonly items?: never }

interface MenuControlRules<ID extends StableID> {
  readonly disabled?: boolean
  readonly direction?: ReadingDirection
  /** The name of the menu, unless its author gave it one. */
  readonly label?: string
  readonly disabledItems?: readonly ID[]
  readonly policies?: MenuPolicies<ID>
  /** Finds an item of the open row by the text that a person types. */
  readonly typeahead?: TypeaheadOptions<ID>
}

/** The items of a menu and the rules for them, which `configure` puts in the place of the ones before. */
export type MenuControlConfiguration<ID extends StableID> = MenuControlRules<ID> & MenuDefinition<ID>

/** What stays the same as long as the menu is connected. */
interface MenuControlHost<ID extends StableID> {
  readonly root: HTMLElement
  readonly baseID?: string
  /** False when a renderer shows and hides the menu and its submenus itself. Default true. */
  readonly manageVisibility?: boolean
  readonly defaultHighlightedValue?: ID | null
  /** The items whose submenus are open at the start, from a root item down. */
  readonly defaultOpenPath?: readonly ID[]
  readonly onInvoke?: (id: ID) => void
  readonly onUpdate?: () => void
}

interface PopupMenuControlHost<ID extends StableID> extends MenuControlHost<ID> {
  readonly trigger: AnchorElement
  /** Null while the host of the popup is not available yet; the popup then ignores input. */
  readonly layerHost?: LayerHostConnection | null
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly onOpenChange?: PopupOpenChangeHandler
  /** Asked before the menu changes its open state for an input; `cancel` keeps it. */
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
}

/** A menu that is a part of the page. It is always open, and only its submenus close. */
export type InlineMenuControlOptions<ID extends StableID> = MenuControlHost<ID> & MenuControlConfiguration<ID>
export type PopupMenuControlOptions<ID extends StableID> = PopupMenuControlHost<ID> & MenuControlConfiguration<ID>

/** Given by the entries of the popup kinds; inline menus carry no layer or placement code. */
interface PopupParts {
  readonly kind: 'menu-button'
  /** The popup surface around the menu element, which is shown, layered and positioned. */
  readonly surface: HTMLElement
  readonly popup: CreateMenuPopup
}
interface ContextParts extends PopupParts {
  readonly triggerMode: 'context-menu'
  readonly anchorRect?: PositionRect | undefined
  readonly opening?: ContextMenuOpenOptions
}

interface ResolvedOptions<ID extends StableID> extends MenuControlHost<ID>, Partial<Omit<ContextParts, 'kind'>>,
  Partial<Omit<PopupMenuControlHost<ID>, keyof MenuControlHost<ID> | 'trigger' | 'layerHost'>> {
  readonly kind: MenuKind
  readonly trigger?: AnchorElement | undefined
  readonly layerHost?: LayerHostConnection | null | undefined
}

/** Where an open menu still has to move focus: to an end of its items, or to the current one. */
export type MenuFocusRequest = 'first' | 'last' | 'current'

export interface MenuItemRegistration extends Pick<MenuItemAttributesOptions, 'checked' | 'radio'> { readonly disabled?: boolean }

export interface MenuControl<ID extends StableID> {
  getActive(): boolean
  suspend(): void
  resume(): void
  getSnapshot(): RevisionSnapshot<MenuState<ID>>
  /**
   * Takes other items and rules. A person whose item is gone goes to the one beside it, and the focus goes along when it
   * was in the menu. Elements of items that are gone are released.
   */
  configure(configuration: MenuControlConfiguration<ID>): Result<RevisionSnapshot<MenuState<ID>>, MenuConstructionErrorCode>
  /** Shows an item on an element, or what has changed about it. `disabled` marks only this item unavailable. */
  setItemAttributes(element: HTMLElement, id: ID, attributes?: MenuItemRegistration): void
  /** Lets go of an element. Nothing happens when another one shows the item by now. */
  releaseItem(element: HTMLElement, id: ID): void
  setSubmenuAttributes(element: HTMLElement, parentID: ID): void
  /** Lets go of a submenu, unless another one has taken its place. */
  releaseSubmenu(element: HTMLElement, parentID: ID): void
  /** ID of the currently registered submenu surface, if any. */
  getSubmenuID(parentID: ID): string | undefined
  handleEvent(event: MenuEvent<ID>): boolean
  refresh(parentID?: ID | null): void
  /** Focus the current item of an open menu, or its first one, once it can take focus. */
  focusCurrent(): void
  /** Hand over a focus request this menu has not carried out yet, for the connection that replaces it. */
  takeFocusRequest(): MenuFocusRequest | undefined
  /** Capture existing focus before moving the same retained surface. */
  prepareMove(): void
  /** Refresh native geometry and restore only the captured focus. False cancels. */
  completeMove(restoreFocus?: boolean): void
  disconnect(): void
}

export interface PopupMenuControl<ID extends StableID> extends MenuControl<ID> {
  getLayerOrder(): number | null
  subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription
  syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode>
  /** An owner that holds the open state passes it along. */
  configure(
    configuration: MenuControlConfiguration<ID>, open?: boolean,
  ): Result<RevisionSnapshot<MenuState<ID>>, MenuConstructionErrorCode>
  syncControlledValue(open: boolean): Result<RevisionSnapshot<MenuState<ID>>>
  /** `cause` says what asked the menu to open or close; false when the change was refused. */
  handleEvent(event: MenuEvent<ID>, cause?: PopupEventCause): boolean
}

export interface ContextMenuOpenOptions {
  /** Viewport CSS pixels. A zero-size rectangle is a point. */
  readonly anchorRect?: PositionRect
  readonly restoreFocusTarget?: AnchorElement
}

export interface ContextMenuControl<ID extends StableID> extends PopupMenuControl<ID> {
  /** Borrowed immutable viewport snapshot; undefined means live element geometry. */
  getAnchorRect(): PositionRect | undefined
  /** Borrow the active or pending invocation for reconnection. */
  getOpening(): ContextMenuOpenOptions | undefined
  /** Open an uncontrolled, closed ContextMenu. */
  openAt(opening: ContextMenuOpenOptions): boolean
  /** An explicit opening replaces any pending native invocation; null uses the trigger. */
  syncControlledValue(open: boolean, opening?: ContextMenuOpenOptions | null): Result<RevisionSnapshot<MenuState<ID>>>
}

/** Where a context menu opens and what takes the focus after it. */
interface Invocation {
  /** Absent for the place that the menu was made with, which nobody asked to open at. */
  readonly opening?: ContextMenuOpenOptions
  readonly anchorRect?: PositionRect | undefined
}
const NO_INVOCATION: Invocation = /* @__PURE__ */ Object.freeze({})

interface Submenu {
  readonly element: HTMLElement
  readonly visibility: HiddenBinding | undefined
  /** What the menu writes on the element for its styles. */
  readonly marks: DOMAttributeBinding
  /** The ID that the menu gave to an element without one, and what stood there. */
  readonly givenID: { readonly previous: string | null; readonly applied: string } | undefined
  /** What `aria-controls` of the parent item said before the menu wrote it. */
  control?: { readonly previous: string | null; readonly applied: string } | undefined
  position?: SubmenuPosition | undefined
}
interface SubmenuPlace { readonly side: PositionOptions['side']; readonly align: PositionOptions['align'] }
interface SubmenuPosition extends SubmenuPlace {
  update(): void
  /** Shows a submenu that was hidden with its item. */
  reset(): void
  disconnect(): void
}

const LABELS = /* @__PURE__ */ new WeakMap<HTMLElement, string>()
const INACTIVE = 'Inline menu has no popup presentation.'
let instances = 0

export function createMenuControl<ID extends StableID>(
  options: InlineMenuControlOptions<ID> & { readonly kind: Exclude<MenuKind, 'menu-button'> },
): Result<MenuControl<ID>, MenuConstructionErrorCode>
export function createMenuControl<ID extends StableID>(
  options: PopupMenuControlOptions<ID> & ContextParts,
): Result<ContextMenuControl<ID>, MenuConstructionErrorCode>
export function createMenuControl<ID extends StableID>(
  options: PopupMenuControlOptions<ID> & PopupParts,
): Result<PopupMenuControl<ID>, MenuConstructionErrorCode>
export function createMenuControl<ID extends StableID>(
  given: ResolvedOptions<ID> & MenuControlConfiguration<ID>,
): Result<ContextMenuControl<ID>, MenuConstructionErrorCode> {
  const model = modelOf(given)
  if (!model.ok) return model
  const persistent = given.kind !== 'menu-button'
  const { root, trigger, layerHost, open, defaultOpen, defaultHighlightedValue, defaultOpenPath, surface = root } = given
  const invocation: Invocation = given.opening === undefined ? { anchorRect: given.anchorRect } : invocationOf(given.opening)
  const popup = given.popup === undefined || trigger === undefined || layerHost === null ? undefined : given.popup({
    surface, trigger, layerHost, manageVisibility: given.manageVisibility !== false, anchorRect: invocation.anchorRect,
  })
  const cause = new OpenChangeCause(), itemDisabled = new Set<ID>()
  let control: DOMMenuControl<ID> | undefined
  const controller = createMenuController<ID, KeyboardEvent>({
    ...configurationOf(given, model.value, itemDisabled),
    persistent,
    ...(open === undefined ? {} : { open }),
    ...(defaultOpen === undefined ? {} : { defaultOpen }),
    ...(defaultHighlightedValue === undefined ? {} : { defaultHighlightedValue }),
    ...(defaultOpenPath === undefined ? {} : { defaultOpenPath }),
    onOpenChange: (value) => { given.onOpenChange?.(value, cause.told(value)) },
    onInvoke: (id) => { given.onInvoke?.(id) },
  }, {
    toEvent: (event) => control?.eventOf(event) ?? null,
    toText: printableKey,
    unsupported: unsupportedKey,
    // Layer capacity is checked before the state that needs the layer is accepted.
    admit: popup === undefined ? undefined : (value) => popup.admit(value),
    complete: (commands) => { control?.complete(commands) },
  })
  if (!controller.ok) return controller
  // A menu that is a part of the page has no trigger and no layer, whatever an untyped caller says.
  const options = persistent ? { ...given, trigger: undefined, layerHost: undefined } : given
  return okResult(control = new DOMMenuControl<ID>(options, { controller: controller.value, popup, cause, itemDisabled, invocation }))
}

interface MenuControlParts<ID extends StableID> {
  readonly controller: MenuController<ID, KeyboardEvent>
  readonly popup: MenuPopup | undefined
  readonly cause: OpenChangeCause
  /** The items that their elements were registered as disabled with. */
  readonly itemDisabled: Set<ID>
  readonly invocation: Invocation
}

class DOMMenuControl<ID extends StableID> implements ContextMenuControl<ID> {
  readonly #options: ResolvedOptions<ID>
  readonly #controller: MenuController<ID, KeyboardEvent>
  readonly #view: ControllerView
  readonly #popup: MenuPopup | undefined
  /** False until the popup host can be asked to project. */
  #popupConnected = false
  readonly #surface: HTMLElement
  readonly #instanceID: string
  readonly #listeners = new ConnectionListeners()
  #active = true
  #disconnected = false

  #configuration: MenuControlRules<ID>
  /** Whether new items or rules come with the state, so that every element can show something else. */
  #configured = false
  #projected: MenuState<ID>
  readonly #rootAttributes: DOMAttributeBinding
  readonly #triggerAttributes: DOMAttributeBinding | undefined
  readonly #disableTrigger: (disabled: boolean) => void
  readonly #rootVisibility: HiddenBinding | undefined
  #pausedRootVisibility: HiddenBinding | undefined

  readonly #entry: DOMCompositeFocusEntry<ID>
  readonly #elements = new Map<ID, HTMLElement>()
  readonly #owners = new WeakMap<EventTarget, ID>()
  readonly #itemDisabled: Set<ID>
  readonly #checks = new Map<ID, Pick<MenuItemRegistration, 'checked' | 'radio'>>()
  /** The items that show that they open a submenu. */
  readonly #branches = new Set<ID>()
  readonly #submenus = new Map<ID, Submenu>()
  readonly #submenuOwners = new WeakMap<Node, ID>()
  #nextSubmenuID = 0

  /** Whether the menu listens to the page around it, as long as a submenu is open. */
  #watchesPage = false
  /** The overlay that was on top as the last submenu opened. One above it was opened later, so it closes first. */
  #layerBelow = 0
  /** The item whose submenu a passing pointer has opened. A click there keeps it open. */
  #passed: ID | undefined

  readonly #cause: OpenChangeCause
  #nativeEvent: Event | undefined
  #invocation: Invocation

  readonly #presence: FocusPresence
  /** The item that takes the focus as soon as it can. */
  #pendingFocus: ID | undefined
  /** The end that a person asked for. Other items may be there once another connection carries it out. */
  #edge: 'first' | 'last' | undefined
  #moveFocus: SurfaceMoveFocus | undefined
  /** What had the focus as a pointer opened the menu, until the trigger takes it. */
  #pointerOpenFocus: Element | null | undefined

  public constructor(
    options: ResolvedOptions<ID> & MenuControlConfiguration<ID>,
    { controller, popup, cause, itemDisabled, invocation }: MenuControlParts<ID>,
  ) {
    const { root, trigger, surface = root, kind, triggerMode } = options, { state } = controller.getSnapshot()
    this.#options = options
    this.#configuration = options
    this.#controller = controller
    this.#popup = popup
    this.#cause = cause
    this.#itemDisabled = itemDisabled
    this.#invocation = invocation
    this.#surface = surface
    this.#projected = state
    this.#instanceID = options.baseID ?? String(instances += 1)
    this.#presence = new FocusPresence(root)
    this.#entry = new DOMCompositeFocusEntry({
      mode: 'item', root, current: state.cursor.current, rank: (id) => controller.tree.roots.indexOf(id),
    })
    this.#rootAttributes = createDOMAttributeBinding(root)
    // The trigger of a context menu keeps its own purpose, and so its own state.
    const button = triggerMode === 'context-menu' ? undefined : trigger
    // Nothing is open once the menu is gone, also where a renderer already showed the button of an open one.
    if (button?.getAttribute('aria-expanded') === 'true') button.setAttribute('aria-expanded', 'false')
    this.#triggerAttributes = button === undefined ? undefined : createDOMAttributeBinding(button)
    this.#disableTrigger = createDisabledOwner(button)
    // A popup without a host yet has no binding that would hide its surface.
    this.#rootVisibility = popup !== undefined || options.manageVisibility === false || kind !== 'menu-button' ? undefined : createHiddenBinding(surface)
    this.#view = new ControllerView(controller, () => { this.#show() }, () => { options.onUpdate?.() })
    this.#bindNative()
    this.#refresh()
    if (popup === undefined) return
    popup.connect(this.#port())
    this.#popupConnected = true
    this.#focusPending()
  }

  public getActive(): boolean {
    const host = this.#options.layerHost
    return this.#active && !this.#disconnected && host !== null && host?.active !== false && (this.#popup?.getActive() ?? true)
  }
  public getLayerOrder(): number | null { return this.#popup?.getLayerOrder() ?? null }
  public subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription {
    return this.#popup?.subscribeLayerPresentation(listener) ?? failResult('transition-rejection', 'dom.layer-inactive', INACTIVE)
  }
  public syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode> {
    return this.#popup?.syncLayerParent(parent) ?? failResult('transition-rejection', 'dom.layer-parent-inactive', INACTIVE)
  }

  public suspend(): void {
    if (!this.getActive()) return
    if (this.#popup !== undefined) this.#popup.suspend(); else this.#suspendResources()
  }
  public resume(): void {
    if (this.#disconnected || this.getActive()) return
    if (this.#popup !== undefined) { this.#popup.resume(); return }
    try { this.#resumeResources() }
    catch (error) {
      try { this.#suspendResources() } catch { /* Preserve the initiating resumption failure. */ }
      throw error
    }
  }

  public getSnapshot(): RevisionSnapshot<MenuState<ID>> { return this.#controller.getSnapshot() }

  public getAnchorRect(): PositionRect | undefined { return this.#invocation.anchorRect }
  public getOpening(): ContextMenuOpenOptions | undefined { return this.#invocation.opening }
  public openAt(opening: ContextMenuOpenOptions): boolean {
    if (this.#options.triggerMode !== 'context-menu' || this.#options.open !== undefined
      || this.#controller.getInteraction().disabled || !this.getActive() || this.getSnapshot().state.open) return false
    return this.#openContext(opening)
  }

  public syncControlledValue(open: boolean, opening?: ContextMenuOpenOptions | null): Result<RevisionSnapshot<MenuState<ID>>> {
    const kept = this.#invocation
    if (this.#options.triggerMode === 'context-menu' && open && !this.getSnapshot().state.open && opening !== undefined) {
      this.#invocation = opening === null ? NO_INVOCATION : invocationOf(opening)
    }
    const result = this.#view.run(() => this.#controller.syncControlledValues(this.#valuesOf(open)))
    if (result.ok) this.#answered(); else this.#invocation = kept
    return result
  }

  public configure(
    configuration: MenuControlConfiguration<ID>, open?: boolean,
  ): Result<RevisionSnapshot<MenuState<ID>>, MenuConstructionErrorCode> {
    const model = modelOf(configuration)
    if (!model.ok) return model
    const kept = this.#configuration, before = this.getSnapshot().state, coming = this.#pendingFocus !== undefined
    const edge = coming || before.cursor.current === null ? this.#edge : undefined, there = coming || this.#holdsPlace(before)
    return this.#view.run(() => {
      this.#configuration = configuration
      this.#configured = true
      const result = this.#controller.configure(
        configurationOf(configuration, model.value, this.#itemDisabled), open === undefined ? {} : this.#valuesOf(open),
      )
      if (!result.ok) {
        this.#configuration = kept
        this.#configured = false
        return result
      }
      if (kept.direction !== configuration.direction) this.#popup?.turn(configuration.direction)
      // An owner that brings only other items has not answered yet.
      if (open !== undefined && open !== before.open) this.#answered()
      if (before.open) this.#keepPlace(before.cursor.current, edge, there)
      return okResult(this.getSnapshot())
    })
  }
  /** Takes a person who is in the menu, or on the way there, to an item that is still there. */
  #keepPlace(before: ID | null, edge: 'first' | 'last' | undefined, there: boolean): void {
    const { open, cursor: { current } } = this.getSnapshot().state
    if (!open || this.#controller.tree.size === 0 || this.#controller.getInteraction().disabled) return
    // The person asked for an end of the menu, whichever item stands there now.
    if (edge !== undefined) this.#dispatch(edge)
    else if (there && current === null) this.#dispatch('first')
    else if (there && current !== null && current !== before) this.#focusCursor(current)
  }

  public setItemAttributes(element: HTMLElement, id: ID, attributes: MenuItemRegistration = {}): void {
    if (this.#disconnected || !this.#controller.tree.has(id)) return
    const current = this.#elements.get(id)
    const { disabled = false, checked, radio = false } = attributes, held = this.#checks.get(id)
    if (current === element && this.#itemDisabled.has(id) === disabled && held?.checked === checked && (held?.radio ?? false) === radio) return
    // The focus goes along when another element shows the current item.
    const { state } = this.getSnapshot(), follows = current !== element && state.cursor.current === id && this.#holdsPlace(state)
    if (current !== element) {
      this.#releaseItem(id)
      const former = this.#owners.get(element)
      if (former !== undefined) this.#releaseItem(former)
    }
    if (disabled) this.#itemDisabled.add(id); else this.#itemDisabled.delete(id)
    if (checked === undefined && !radio) this.#checks.delete(id); else this.#checks.set(id, { checked, radio })
    this.#elements.set(id, element)
    this.#owners.set(element, id)
    this.#projectItem(id, element, state)
    this.#entry.bind(element, id, this.#entryOf(id))
    if (current === element) return
    const submenu = this.#submenus.get(id)
    if (submenu !== undefined) this.#connectSubmenu(id, submenu)
    if (follows) this.#pendingFocus = id
    this.#focusPending()
  }
  public releaseItem(element: HTMLElement, id: ID): void {
    if (!this.#disconnected && this.#elements.get(id) === element) this.#releaseItem(id)
  }

  public setSubmenuAttributes(element: HTMLElement, parentID: ID): void {
    if (this.#disconnected || this.#submenus.get(parentID)?.element === element) return
    this.#releaseSubmenu(parentID)
    if (this.#controller.tree.isLeaf(parentID) !== false) return
    const former = this.#submenuOwners.get(element)
    if (former !== undefined) this.#releaseSubmenu(former)
    const submenu: Submenu = {
      element,
      visibility: this.#options.manageVisibility === false ? undefined : createHiddenBinding(element),
      marks: createDOMAttributeBinding(element),
      givenID: this.#identifySubmenu(element),
    }
    this.#submenus.set(parentID, submenu)
    this.#submenuOwners.set(element, parentID)
    submenu.marks.apply({ 'data-placement': 'anchored' })
    if (this.#active) this.#bindSurface(element)
    const { state } = this.getSnapshot(), item = this.#elements.get(parentID)
    if (item !== undefined) this.#projectItem(parentID, item, state)
    this.#projectSubmenu(parentID, submenu, state)
    this.#connectSubmenu(parentID, submenu)
    this.#focusPending()
  }
  public releaseSubmenu(element: HTMLElement, parentID: ID): void {
    if (!this.#disconnected && this.#submenus.get(parentID)?.element === element) this.#releaseSubmenu(parentID)
  }

  public getSubmenuID(parentID: ID): string | undefined { return this.#submenus.get(parentID)?.element.id }

  public prepareMove(): void {
    if (this.#popup !== undefined) { this.#popup.prepareMove(); return }
    this.#moveFocus = this.getActive() ? captureSurfaceMoveFocus(this.#surface, this.getSnapshot().revision) : undefined
  }
  public completeMove(restoreFocus = true): void {
    const held = this.#moveFocus
    this.#moveFocus = undefined
    if (this.#popup !== undefined) {
      this.#popup.completeMove(restoreFocus)
      if (this.getActive()) this.#updateSubmenus()
      return
    }
    if (!restoreFocus || !this.getActive() || (held !== undefined && held.scope !== this.#surface.getRootNode())) return
    this.#updateSubmenus()
    if (this.getActive()) restoreSurfaceMoveFocus(this.#surface, held, this.getSnapshot().revision)
  }

  public handleEvent(event: MenuEvent<ID>, cause?: PopupEventCause): boolean {
    if (this.#disconnected) return false
    const type = typeOf(event), reason = cause?.reason ?? (type === 'invoke' ? 'select' : type === 'escape' ? 'escape' : undefined)
    return this.#view.run(() => this.#cause.run(cause?.inputMethod, reason, () => this.#request(event, cause)))
  }

  public refresh(parentID?: ID | null): void {
    if (this.#disconnected) return
    if (parentID === undefined) { this.#refresh(); return }
    if (!this.getActive()) return
    // Renderer presence changes only this surface's geometry and focus readiness.
    if (parentID === null) this.#popup?.update()
    else this.#submenus.get(parentID)?.position?.update()
    this.#focusPending()
  }

  public focusCurrent(): void {
    const { open, cursor: { current } } = this.getSnapshot().state
    if (!this.getActive() || !open) return
    if (current === null) this.handleEvent('first'); else this.#focusCursor(current)
  }
  public takeFocusRequest(): MenuFocusRequest | undefined {
    // A closed menu still has a request when its owner has not answered the opening yet.
    const request = this.#pendingFocus !== undefined ? this.#edge ?? 'current' : this.getSnapshot().state.open ? undefined : this.#edge
    this.#forgetFocus()
    return request
  }

  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    attemptAll((attempt) => {
      attempt(() => { this.#popup?.disconnect() })
      if (this.#active) attempt(() => { this.#suspendResources() })
      attempt(() => { this.#rootVisibility?.disconnect() })
      attempt(() => { this.#pausedRootVisibility?.disconnect() })
      for (const parentID of [...this.#submenus.keys()]) attempt(() => { this.#releaseSubmenu(parentID) })
      this.#listeners.remove()
      this.#disableTrigger(false)
      this.#entry.disconnect()
      projectAccessibleLabel(this.#options.root, LABELS, () => undefined)
      attempt(() => { this.#rootAttributes.disconnect() })
      attempt(() => { this.#triggerAttributes?.disconnect() })
      this.#view.disconnect()
      this.#forgetFocus()
      this.#moveFocus = undefined
      this.#invocation = NO_INVOCATION
      this.#elements.clear()
    })
  }

  /** The event of a key in the present state. */
  public eventOf(event: KeyboardEvent): Extract<MenuEvent, string> | null {
    const { kind } = this.#options, { tree } = this.#controller, { state } = this.getSnapshot()
    const { key } = event, { current } = state.cursor
    if (event.altKey || event.ctrlKey || event.metaKey) return null
    if (key === 'Escape') return 'escape'
    if (key === 'Home') return 'first'
    if (key === 'End') return 'last'
    if (key === 'Enter' || key === ' ') return 'invoke'
    const inRow = isMenuRow(kind) && (current === null || tree.parentOf(current) === null)
    if (key === 'ArrowDown') return inRow ? 'open-submenu' : 'next'
    if (key === 'ArrowUp') return inRow && kind === 'navigation-menu' ? 'previous-root' : 'previous'
    const arrow = horizontalArrow(key, this.#configuration.direction)
    if (arrow === null) return null
    // Direction maps the physical key; Core resolves the arrow of a row from the place in the tree.
    if (isMenuRow(kind)) return resolveMenuHorizontalArrow(tree, state, kind, arrow)
    return arrow === 'next' ? 'open-submenu' : 'close-submenu'
  }

  /** Everyone has heard of a change, so the focus goes along now. Another event may have led somewhere else since. */
  public complete(commands: readonly MenuCommand<ID>[]): void {
    const { open, cursor: { current } } = this.getSnapshot().state
    if (!this.getActive() || !open || current === null) return
    if (!commands.some((command) => command.type === 'focus' && command.id === current)) return
    this.#pendingFocus = current
    this.#focusPending()
  }

  #port(): AnchoredPopupPort {
    return {
      readOpen: () => this.getSnapshot().state.open,
      revision: () => this.getSnapshot().revision,
      requestClose: (reason, event) => this.#requestClose(reason, event),
      focusTarget: () => this.#focusTarget(),
      moved: () => { this.#updateSubmenus() },
      ancestorClosed: () => { this.#ancestorClosed() },
      returnsFocus: () => this.#cause.returnsFocus(),
      restoreFocusTarget: () => this.#invocation.opening?.restoreFocusTarget,
      positioned: () => { this.#focusPending() },
      suspend: () => { this.#suspendResources() },
      resume: () => { this.#resumeResources() },
    }
  }
  #focusTarget(): HTMLElement | undefined {
    const { current } = this.getSnapshot().state.cursor
    const element = current === null ? undefined : this.#elements.get(current)
    if (element !== undefined) return element
    for (const id of this.#controller.tree.roots.ids) if (this.#controller.isDisabled(id) === false && this.#elements.has(id)) return this.#elements.get(id)
    return undefined
  }
  #requestClose(reason: OverlayCloseRequest, event: Event | undefined): boolean {
    // A refused request still consumes its input.
    this.#cause.run(closingInputMethod(reason, event), reason, () => this.handleEvent(reason === 'escape' ? 'escape' : 'close-popup', { event }))
    return true
  }
  #ancestorClosed(): void {
    const reason = 'ancestor-closed', isOpen = (): boolean => this.getSnapshot().state.open
    this.#view.run(() => this.#cause.run('programmatic', reason, () => {
      attemptAll((attempt) => {
        attempt(() => { if (isOpen()) requestOpenChange(this.#options.onOpenChangeRequest, false, { reason }) })
        attempt(() => { this.#controller.handleEvent('close-popup') })
        // A refused close keeps its model, not the right to show a branch whose ancestor closed.
        attempt(() => { if (isOpen()) this.#popup!.quarantine() })
      })
    }))
  }

  /** Asks before a popup menu opens or closes; events that keep the open state make no request. */
  #request(event: MenuEvent<ID>, cause: PopupEventCause | undefined): boolean {
    const asks = this.#options.onOpenChangeRequest
    if (this.#popup === undefined || asks === undefined) return this.#dispatch(event)
    const lead = this.#controller.preview(event), { revision, state } = this.getSnapshot()
    if (!lead.ok || lead.value.open === state.open) return this.#dispatch(event)
    const { open } = lead.value, { inputMethod, reason } = this.#cause.details(open), active = this.getActive()
    const accepted = requestOpenChange(asks, open, {
      inputMethod, reason, event: cause?.event ?? this.#nativeEvent,
      trigger: cause?.trigger ?? (open || reason === 'trigger' ? this.#options.trigger : undefined),
    })
    // A kept-open menu still carries out the chosen command.
    if (!accepted) return typeOf(event) === 'invoke' && this.#dispatch({ type: 'invoke', close: false })
    // The handler may have changed or released this menu itself.
    return this.getSnapshot().revision === revision && this.getActive() === active && this.#dispatch(event)
  }
  #dispatch(event: MenuEvent<ID>): boolean {
    const edge = this.#edge
    if (typeof event === 'string' || event.type !== 'open-popup' || event.focus !== false) this.#pointerOpenFocus = undefined
    this.#edge = edgeOf(event)
    this.#passed = undefined
    const { ok } = this.#controller.handleEvent(event)
    if (!ok) this.#edge = edge
    return ok
  }

  /** What an owner holds. A menu that a person asked for at a place starts at its first item. */
  #valuesOf(open: boolean): { readonly open: boolean; readonly focused?: true } {
    return open && this.#invocation.opening !== undefined ? { open, focused: true } : { open }
  }
  /** The owner has answered what the person asked for. */
  #answered(): void {
    if (this.getSnapshot().state.open) { this.#focusPointerOpener(); return }
    this.#forgetFocus()
    this.#pointerOpenFocus = undefined
    this.#invocation = NO_INVOCATION
  }

  #bindNative(): void {
    const { root, trigger, triggerMode } = this.#options
    this.#bindSurface(root)
    for (const { element } of this.#submenus.values()) this.#bindSurface(element)
    this.#listeners.add(root, 'focusin', (event) => { this.#presence.enter(event) })
    this.#listeners.add(root, 'focusout', (event) => { this.#presence.leave(event) })
    if (triggerMode === 'context-menu') this.#listeners.add(trigger, 'contextmenu', (event) => { this.#triggerContextMenu(event) })
    else this.#listeners.add(trigger, 'click', (event) => { this.#input(event, clickMethod(event), 'trigger', () => { this.#triggerClick(event) }) })
    this.#listeners.add(trigger, 'keydown', (event) => { this.#input(event, 'keyboard', undefined, () => { this.#triggerKeydown(event) }) })
  }
  /** Listens to the menu, and to a submenu that stands somewhere else in the page. */
  #bindSurface(surface: HTMLElement): void {
    this.#listeners.add(surface, 'keydown', (event) => {
      if (this.#hears(surface)) this.#input(event, 'keyboard', undefined, () => { this.#keydown(event) })
    })
    this.#listeners.add(surface, 'click', (event) => {
      if (this.#hears(surface)) this.#input(event, clickMethod(event), undefined, () => { this.#click(event) })
    })
    this.#listeners.add(surface, 'focusout', (event) => { if (this.#hears(surface)) this.#followFocus(event) })
  }

  /**
   * Listens to the page as long as a submenu is open, so that a person can leave the menu for something beside it. A
   * popup hears of that from its layer, which a menu in the page has none of.
   */
  #watchPage(): void {
    const { root, kind } = this.#options, { openPath } = this.getSnapshot().state, { ownerDocument: page } = root
    const watches = kind !== 'menu-button' && this.#active && !this.#disconnected && openPath.length > 0
    if (watches === this.#watchesPage) return
    this.#watchesPage = watches
    if (watches) {
      this.#layerBelow = topLayerOf(root)
      page?.addEventListener?.('pointerdown', this.#pressPage, true)
      if (isMenuRow(kind)) root.addEventListener('pointerover', this.#passItem)
    } else {
      page?.removeEventListener?.('pointerdown', this.#pressPage, true)
      root.removeEventListener('pointerover', this.#passItem)
    }
  }
  readonly #pressPage = (event: Event): void => {
    if (!this.#belongs((event.composedPath?.()[0] ?? event.target) as Node | null)) this.#leaveSubmenus()
  }
  /** A person who moves the focus out of the menu has left it. Without a next element the window or an element went away. */
  #followFocus({ relatedTarget }: FocusEvent): void {
    if (this.#watchesPage && relatedTarget !== null && !isLibraryFocus() && !this.#belongs(relatedTarget as Node)) this.#leaveSubmenus()
  }
  #leaveSubmenus(): void {
    if (!this.getActive() || topLayerOf(this.#options.root) > this.#layerBelow) return
    this.#presence.forget()
    this.handleEvent({ type: 'close-popup', focus: false })
  }
  /** Whether something is a part of an item or of a submenu. The free space beside the items is a part of the page. */
  #belongs(target: Node | null): boolean {
    for (let node = target; node != null; node = node.parentNode ?? (node as ShadowRoot).host) {
      if (this.#owners.has(node) || this.#submenuOwners.has(node)) return true
    }
    return false
  }
  /** A pointer that passes along the row shows the submenu of each item on its way, once one of them is open. */
  readonly #passItem = (event: Event): void => {
    const id = pointerRests(event) && this.getActive() ? this.#findItem(event) : undefined
    if (id === undefined || this.#controller.tree.parentOf(id) !== null || this.getSnapshot().state.openPath[0] === id || !this.#focusIsFree()) return
    this.#input(event, 'pointer', undefined, () => { this.handleEvent({ type: 'switch-submenu', id }) })
    if (this.getSnapshot().state.openPath[0] === id) this.#passed = id
  }
  /** Whether the menu may take the focus. A control elsewhere, or one of the application in a submenu, keeps it. */
  #focusIsFree(): boolean {
    const { root } = this.#options, focused = focusedElementOf(root)
    return focusIsNowhere(root.ownerDocument)
      || focused !== null && (focused === root || this.#owners.has(focused) || this.#submenuOwners.has(focused))
  }
  /** Whether no other surface of the menu around this one hears its events as well. */
  #hears(surface: HTMLElement): boolean {
    const { root } = this.#options
    if (surface === root) return true
    for (let node: Node | null | undefined = surface.parentNode; node != null; node = node.parentNode ?? (node as ShadowRoot).host) {
      if (node === root || this.#submenuOwners.has(node)) return false
    }
    return true
  }
  #input(event: Event, inputMethod: PopupInputMethod, reason: LayerCloseReason | undefined, action: () => void): void {
    const previous = this.#nativeEvent
    this.#nativeEvent = event
    try { this.#cause.run(inputMethod, reason, action) }
    finally { this.#nativeEvent = previous }
  }

  #keydown(event: KeyboardEvent): void {
    const { state } = this.getSnapshot()
    if (!this.getActive() || !state.open || !takesKey(event)) return
    const leaves = event.key === 'Escape' || event.key === 'Tab'
    // A menu in the page closes only its submenus.
    if (event.key === 'Escape' && this.#options.kind !== 'menu-button' && state.openPath.length === 0) return
    const id = this.#findItem(event)
    if (!leaves) {
      if (!ownsKey(event, this.#options.root, id === undefined ? undefined : this.#elements.get(id))) return
      if (this.eventOf(event) === null && (this.#configuration.typeahead === undefined || printableKey(event) === null)) return
    }
    // The page can move the focus itself, and the key starts from the item that holds it.
    if (id !== undefined && id !== state.cursor.current && !this.handleEvent({ type: 'focus', id }) && !leaves) return
    if (!this.getActive()) return
    if (leaves) {
      // A popup's host owns Escape and Tab: it dismisses the layer and moves on in the order of the page.
      if (this.#popup !== undefined) return
      if (event.key === 'Tab') {
        if (!event.altKey && !event.ctrlKey && !event.metaKey) this.handleEvent('close-popup')
        return
      }
    }
    const found = this.#controller.search(event), meant = this.eventOf(event)
    if (found !== null ? found.ok ? this.handleEvent(found.value) : usesKey(found, event)
      : meant === 'invoke' ? this.#press(event) : meant !== null && this.handleEvent(meant)) event.preventDefault()
  }
  /** Enter or Space on the current item. False leaves the key to the browser. */
  #press(event: KeyboardEvent): boolean {
    const { kind } = this.#options, { current } = this.getSnapshot().state.cursor
    if (current === null) return this.handleEvent('invoke')
    const branch = this.#controller.tree.isLeaf(current) === false, element = this.#elements.get(current)
    if (!branch && element?.localName === 'a') {
      const disabled = this.#isDisabled(current)
      // The links of a navigation menu keep the keys that browsers activate links with.
      if (kind === 'navigation-menu') return disabled
      // Any other link acts on Enter and Space through its click, which follows the link and invokes the item.
      if (element.hasAttribute('href') && !event.shiftKey) {
        if (!disabled && !event.repeat) element.click()
        return true
      }
    }
    // A key that is held does not choose the item that it led to, nor the same one again.
    if (event.repeat) return true
    // Space changes a checkable item and leaves the menu open.
    const stays = event.key === ' ' && isMenuItemCheckable({ kind, branch, ...this.#checks.get(current) })
    return this.handleEvent(stays ? { type: 'invoke', close: false } : 'invoke')
  }
  #click(event: MouseEvent): void {
    if (!this.getActive()) return
    const id = this.#findItem(event)
    if (id === undefined) return
    const disabled = this.#isDisabled(id)
    // A disabled link must not follow its href in any menu kind.
    if (disabled && this.#elements.get(id)?.localName === 'a') {
      event.preventDefault()
      if (this.#options.kind === 'navigation-menu') return
    }
    const wasOpen = this.getSnapshot().state.openPath.includes(id)
    if (wasOpen && this.#passed === id) { this.#passed = undefined; return }
    if (!this.handleEvent({ type: 'focus', id }) || disabled) return
    if (this.#controller.tree.isLeaf(id) !== false) this.handleEvent('invoke')
    else if (!wasOpen) this.handleEvent(event.detail > 0 ? { type: 'open-submenu', focus: false } : 'open-submenu')
  }

  #triggerClick(event: MouseEvent): void {
    const { trigger } = this.#options
    if (!this.getActive() || event.defaultPrevented || isTriggerDisabled(trigger)) return
    if (this.getSnapshot().state.open) { this.handleEvent('close-popup'); return }
    const pointer = readMenuOpenIntent(event, 'menu-button')?.focus === 'trigger'
    if (pointer && trigger !== undefined) this.#pointerOpenFocus = focusedElementOf(trigger)
    if (!this.handleEvent(pointer ? { type: 'open-popup', focus: false } : 'open-popup')) this.#pointerOpenFocus = undefined
    this.#focusPointerOpener()
  }
  #triggerContextMenu(event: MouseEvent): void {
    const intent = readMenuOpenIntent(event, 'context-menu')
    if (intent === null || !this.getActive() || this.#controller.getInteraction().disabled) return
    this.#input(event, intent.inputMethod, undefined, () => {
      event.preventDefault()
      this.#openContext(intent.anchorRect === undefined ? {} : { anchorRect: intent.anchorRect })
    })
  }
  #triggerKeydown(event: KeyboardEvent): void {
    if (!this.getActive() || this.#controller.getInteraction().disabled || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    this.#pointerOpenFocus = undefined
    const context = this.#options.triggerMode === 'context-menu', { open } = this.getSnapshot().state
    if (!context && event.key === 'Tab' && open) { this.#popup?.leaveFromTrigger(this.#options.trigger!, event); return }
    const intent = readMenuOpenIntent(event, context ? 'context-menu' : 'menu-button')
    if (intent === null) return
    event.preventDefault()
    if (context) { if (!event.repeat) this.#openContext({}); return }
    const focus = intent.focus === 'last' ? 'last' : 'first'
    this.handleEvent(open ? focus : { type: 'open-popup', focus })
  }
  #openContext(opening: ContextMenuOpenOptions): boolean {
    const wasOpen = this.getSnapshot().state.open
    this.#invocation = invocationOf(opening)
    if (wasOpen) this.#popup?.place(this.#invocation.anchorRect)
    if (!this.handleEvent('open-popup')) { this.#invocation = NO_INVOCATION; return false }
    const { open, cursor: { current } } = this.getSnapshot().state
    // Reinvocation requests focus, not a different cursor or submenu path.
    if (wasOpen && open && current !== null && this.getActive()) this.#focusCursor(current)
    return true
  }
  #focusPointerOpener(): void {
    const active = this.#pointerOpenFocus
    if (active === undefined || !this.getSnapshot().state.open) return
    this.#pointerOpenFocus = undefined
    const { trigger } = this.#options
    if (this.getActive() && trigger !== undefined && focusedElementOf(trigger) === active && trigger !== active) trigger.focus()
  }

  #isDisabled(id: ID): boolean { return this.#controller.getInteraction().disabled || this.#controller.isDisabled(id) === true }

  /** The item that an event came from, also when a tree of its own hides the target from the menu. */
  #findItem(event: Event): ID | undefined {
    const { root } = this.#options, path = event.composedPath?.()
    if (path !== undefined && path.length > 0) {
      for (const target of path) {
        const id = this.#owners.get(target)
        if (id !== undefined || target === root) return id
      }
      return undefined
    }
    // Minimal event hosts may omit composedPath; parentNode also covers text targets.
    for (let target = event.target as Node | null | undefined; target != null; target = target.parentNode) {
      const id = this.#owners.get(target)
      if (id !== undefined || target === root) return id
    }
    return undefined
  }

  #suspendResources(): void {
    this.#active = false
    this.#forgetFocus()
    this.#moveFocus = undefined
    this.#pointerOpenFocus = undefined
    this.#listeners.remove()
    this.#watchPage()
    attemptAll((attempt) => {
      for (const { position } of this.#submenus.values()) attempt(() => { position?.disconnect() })
      if (!this.#disconnected) {
        attempt(() => { this.#rootVisibility?.setHidden(true) })
        if (this.#popup === undefined && this.#rootVisibility === undefined && this.#options.manageVisibility !== false) {
          attempt(() => { (this.#pausedRootVisibility ??= createHiddenBinding(this.#surface)).setHidden(true) })
        }
        for (const { visibility } of this.#submenus.values()) attempt(() => { visibility?.setHidden(true) })
      }
      attempt(() => { this.#view.tell(true) })
    })
  }
  #resumeResources(): void {
    this.#active = true
    this.#pausedRootVisibility?.disconnect()
    this.#pausedRootVisibility = undefined
    this.#bindNative()
    this.#refresh()
    this.#view.tell(true)
  }

  /** Shows a new state, before a callback of the application hears of it. */
  #show(): void {
    this.#cause.show()
    if (this.#disconnected) return
    const { state } = this.getSnapshot(), { open, openPath } = state, previous = this.#projected, configured = this.#configured
    this.#projected = state
    this.#configured = false
    this.#entry.setCurrent(state.cursor.current)
    let shared = 0
    while (shared < openPath.length && openPath[shared] === previous.openPath[shared]) shared += 1
    // Core's open path contains one branch at each depth from the root.
    const closed = previous.openPath.slice(shared), opened = openPath.slice(shared)
    this.#watchPage()
    if (opened.length > 0 && this.#watchesPage) this.#layerBelow = topLayerOf(this.#options.root)
    if (configured) this.#projectAll(state)
    else {
      for (const id of closed) this.#projectBranch(id, false)
      for (const id of opened) this.#projectBranch(id, true)
    }
    if (previous.open !== open) {
      if (!open) { this.#forgetFocus(); this.#moveFocus = undefined }
      this.#rootVisibility?.setHidden(!this.getActive() || !open)
      this.#projectTrigger(open)
      if (open && this.#options.triggerMode === 'context-menu') this.#popup?.place(this.getAnchorRect())
      if (this.#popupConnected) this.#popup!.reconcile(previous.open)
      // The popup may have moved the focus, and a listener for that may have led on.
      if (this.#projected !== state) return
      // Forgotten after the close is projected, which returns focus to the opening's target.
      if (!open) this.#invocation = NO_INVOCATION
    }
    // Finish attribute publication before positioning can synchronously deliver focus.
    if (!this.getActive()) return
    if (configured) this.#updateSubmenus()
    else for (const id of [...closed, ...opened]) this.#submenus.get(id)?.position?.update()
  }

  /** Writes everything again, after something other than the state of the menu has changed it. */
  #refresh(): void {
    const { state } = this.getSnapshot()
    this.#projected = state
    this.#watchPage()
    this.#projectAll(state)
    this.#rootVisibility?.setHidden(!this.getActive() || !state.open)
    if (this.#popupConnected) this.#popup!.reconcile(undefined)
    if (this.getActive()) {
      if (this.#popupConnected) this.#popup!.update()
      this.#updateSubmenus()
    }
    this.#focusPending()
  }
  #projectAll(state: MenuState<ID>): void {
    const { root, kind } = this.#options, { direction, label } = this.#configuration, { tree } = this.#controller
    const { disabled } = this.#controller.getInteraction()
    const attributes = getMenuRootAttributes({ kind, disabled, ...(direction === undefined ? {} : { direction }) })
    this.#rootAttributes.apply({ role: attributes['role'], dir: attributes['dir'], 'aria-disabled': attributes['aria-disabled'] })
    projectAccessibleLabel(root, LABELS, () => label)
    this.#disableTrigger(disabled)
    this.#projectTrigger(state.open)
    for (const [id, element] of this.#elements) {
      if (tree.has(id)) this.#projectItem(id, element, state); else this.#releaseItem(id)
    }
    this.#entry.update((id) => this.#entryOf(id))
    for (const [parentID, submenu] of this.#submenus) {
      if (tree.isLeaf(parentID) !== false) { this.#releaseSubmenu(parentID); continue }
      this.#projectSubmenu(parentID, submenu, state)
      const place = this.#placeOf(parentID), { position } = submenu
      if (position !== undefined && (position.side !== place.side || position.align !== place.align)) this.#connectSubmenu(parentID, submenu)
    }
  }
  #projectTrigger(open: boolean): void {
    const { 'aria-haspopup': popup, 'aria-expanded': expanded } = getMenuTriggerAttributes({ open })
    this.#triggerAttributes?.apply({ 'aria-haspopup': popup, 'aria-expanded': expanded })
  }
  #projectItem(id: ID, element: HTMLElement, state: MenuState<ID>): void {
    const { kind } = this.#options, { tree } = this.#controller, depth = tree.depthOf(id) ?? 0, branch = tree.isLeaf(id) === false
    // The focus entry owns the tab stop; the helper's tabindex is for server rendering.
    const { role, 'aria-checked': checked, 'aria-disabled': disabled, 'aria-haspopup': popup, 'aria-expanded': expanded } = getMenuItemAttributes({
      kind, branch, expanded: state.openPath[depth] === id, ...this.#checks.get(id),
      disabled: this.#controller.isDisabled(id) === true, current: false, currentAvailable: false, fallback: false,
    })
    element.dataset['level'] = String(depth)
    writeAttributes(element, {
      'aria-disabled': disabled,
      // The items of a navigation menu keep the roles of the links and buttons that they are.
      ...(kind === 'navigation-menu' ? {} : { role, 'aria-checked': checked }),
      // An item without a submenu may open something else, unless it had a submenu here.
      ...(branch || this.#branches.has(id) ? { 'aria-haspopup': popup, 'aria-expanded': expanded } : {}),
    })
    if (branch) this.#branches.add(id); else this.#branches.delete(id)
    const submenu = this.#submenus.get(id)
    if (submenu === undefined) return
    const current = element.getAttribute('aria-controls'), applied = submenu.element.id
    submenu.control = { previous: submenu.control?.applied === current ? submenu.control.previous : current, applied }
    if (current !== applied) element.setAttribute('aria-controls', applied)
  }
  #projectSubmenu(parentID: ID, { element, visibility }: Submenu, state: MenuState<ID>): void {
    const depth = this.#controller.tree.depthOf(parentID) ?? 0
    element.dataset['level'] = String(depth + 1)
    if (this.#options.kind !== 'navigation-menu') writeAttributes(element, { role: 'menu' })
    visibility?.setHidden(!this.getActive() || !state.open || state.openPath[depth] !== parentID)
  }
  #projectBranch(id: ID, open: boolean): void {
    const submenu = this.#submenus.get(id)
    if (!open) submenu?.position?.reset()
    this.#elements.get(id)?.setAttribute('aria-expanded', String(open))
    submenu?.visibility?.setHidden(!this.getActive() || !open)
  }
  #entryOf(id: ID): { readonly available: boolean; readonly fallbackEligible: boolean } {
    return { available: !this.#isDisabled(id), fallbackEligible: isMenuFallbackEligible(this.#options.kind, this.#controller.tree, id) }
  }

  /**
   * Whether the person is at the current item. An application may remove its element before it tells the menu that the
   * item is gone. A control of the application beside the items keeps the focus.
   */
  #holdsPlace({ open, cursor: { current } }: MenuState<ID>): boolean {
    const { root } = this.#options, element = current === null ? undefined : this.#elements.get(current)
    return open && (element?.contains(focusedElementOf(root)) === true || this.#presence.holds() && focusIsNowhere(root.ownerDocument))
  }
  #focusCursor(current: ID): void {
    this.#pendingFocus = current
    this.#edge = undefined
    this.#focusPending()
  }
  #focusPending(): void {
    const id = this.#pendingFocus
    if (id === undefined || !this.getActive()) return
    const { open, cursor: { current } } = this.getSnapshot().state
    if (!open || current !== id) { this.#pendingFocus = undefined; return }
    const element = this.#elements.get(id)
    if (element === undefined) return
    const parentID = this.#controller.tree.parentOf(id)
    const surface = parentID === null ? this.#surface : this.#submenus.get(parentID)?.element
    // Asking the popup may place it, which can deliver the focus already.
    if (surface === undefined || this.#popup?.acceptsFocus() === false || isUnseen(this.#surface) || isUnseen(surface) || this.#pendingFocus !== id) return
    this.#forgetFocus()
    element.focus()
  }
  #forgetFocus(): void {
    this.#pendingFocus = undefined
    this.#edge = undefined
  }

  #releaseItem(id: ID): void {
    const element = this.#elements.get(id), submenu = this.#submenus.get(id)
    if (element === undefined) return
    if (submenu !== undefined) this.#disconnectSubmenu(submenu, element)
    this.#entry.release(id, element)
    this.#elements.delete(id)
    this.#owners.delete(element)
    this.#itemDisabled.delete(id)
    this.#checks.delete(id)
    this.#branches.delete(id)
  }

  #identifySubmenu(element: HTMLElement): Submenu['givenID'] {
    if (element.id.length > 0) return undefined
    const previous = element.getAttribute('id'), applied = `sectile-menu-${this.#instanceID}-submenu-${this.#nextSubmenuID += 1}`
    element.id = applied
    element.setAttribute('id', applied)
    return { previous, applied }
  }
  #releaseSubmenu(parentID: ID): void {
    const submenu = this.#submenus.get(parentID)
    if (submenu === undefined) return
    const { element, givenID, marks, visibility } = submenu
    this.#submenus.delete(parentID)
    this.#submenuOwners.delete(element)
    this.#listeners.remove(element)
    attemptAll((attempt) => {
      attempt(() => { this.#disconnectSubmenu(submenu, this.#elements.get(parentID)) })
      attempt(() => { visibility?.disconnect() })
      attempt(() => { marks.disconnect() })
      if (givenID === undefined || element.id !== givenID.applied) return
      element.id = givenID.previous ?? ''
      if (givenID.previous === null) element.removeAttribute('id')
      else element.setAttribute('id', givenID.previous)
    })
  }
  /** Lets a submenu go from its item, which gets back what it said to control. */
  #disconnectSubmenu(submenu: Submenu, item: HTMLElement | undefined): void {
    const { control, position } = submenu
    submenu.control = undefined
    submenu.position = undefined
    if (control !== undefined && item?.getAttribute('aria-controls') === control.applied) writeAttributes(item, { 'aria-controls': control.previous ?? undefined })
    position?.disconnect()
  }
  /** Places a submenu beside its item, once both have an element. */
  #connectSubmenu(parentID: ID, submenu: Submenu): void {
    const item = this.#elements.get(parentID)
    submenu.position?.disconnect()
    submenu.position = undefined
    if (item === undefined) return
    const place = this.#placeOf(parentID)
    const hiding = this.#popup?.createSubmenuHiding({ submenu: submenu.element, item, remeasure: () => { submenu.position?.update() } })
    const position = createPosition({
      ...place, root: submenu.element, reference: item, onPositioned: () => { this.#focusPending() },
      ...(hiding === undefined ? {} : { onAnchorVisibility: (visibility) => { hiding.visibility(visibility) } }),
    })
    submenu.position = {
      ...place,
      update: () => { position.update() },
      reset: () => { hiding?.reset() },
      disconnect: () => { hiding?.reset(); position.disconnect() },
    }
    if (this.getActive()) submenu.position.update()
  }
  #placeOf(parentID: ID): SubmenuPlace {
    const rtl = this.#configuration.direction === 'rtl', level = this.#controller.tree.depthOf(parentID) ?? 0
    return getMenuSubmenuPlacement(this.#options.kind, level) === 'below'
      ? { side: 'bottom', align: rtl ? 'end' : 'start' }
      : { side: rtl ? 'left' : 'right', align: 'start' }
  }
  #updateSubmenus(): void { for (const { position } of this.#submenus.values()) position?.update() }
}

function modelOf<ID extends StableID>({ items, model }: MenuDefinition<ID>): Result<MenuModel<ID>, MenuConstructionErrorCode> {
  if (model === undefined) return tryCreateMenuModel(items)
  return items === undefined ? okResult(model) : failResult('construction', 'dom.menu-definition-ambiguous', 'Specify menu items or a Core menu model, not both.')
}

function configurationOf<ID extends StableID>(
  { disabled, disabledItems, policies, typeahead }: MenuControlRules<ID>, model: MenuModel<ID>, itemDisabled: ReadonlySet<ID>,
): MenuConfiguration<ID> {
  return {
    model,
    policies: { disabled: (id) => itemDisabled.has(id) || policies?.disabled?.(id) === true },
    ...(disabled === undefined ? {} : { disabled }),
    ...(disabledItems === undefined ? {} : { disabledItems }),
    ...(typeahead === undefined ? {} : { typeahead }),
  }
}

function invocationOf(opening: ContextMenuOpenOptions): Invocation {
  if (opening == null || typeof opening !== 'object') throw new TypeError('ContextMenu opening requires an options object.')
  const anchorRect = snapshotPositionRect(opening.anchorRect), { restoreFocusTarget } = opening
  if (!isFocusReturnTarget(restoreFocusTarget)) throw new TypeError('ContextMenu focus return requires an element reference.')
  return { anchorRect, opening: Object.freeze({
    ...(anchorRect === undefined ? {} : { anchorRect }),
    ...(restoreFocusTarget == null ? {} : { restoreFocusTarget }),
  }) }
}

function typeOf<ID extends StableID>(event: MenuEvent<ID>): string { return typeof event === 'object' ? event.type : event }

function edgeOf<ID extends StableID>(event: MenuEvent<ID>): 'first' | 'last' | undefined {
  if (typeof event === 'object') return event.type === 'open-popup' && event.focus !== false ? event.focus : undefined
  return event === 'open-popup' ? 'first' : event === 'first' || event === 'last' ? event : undefined
}

/** Keyboard activation reports a click without a pointer detail. */
function clickMethod(event: MouseEvent): PopupInputMethod { return event.detail > 0 ? 'pointer' : 'keyboard' }

function isUnseen({ hidden, inert, style }: HTMLElement): boolean { return hidden !== false || inert || style?.visibility === 'hidden' }
