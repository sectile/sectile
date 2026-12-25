import type { Result, StableID, CoreErrorCode } from '@sectile/core'
import { failResult, okResult } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { Tree, TreeNodeInput } from '@sectile/core/tree'
import { applyMenuEvent, resolveMenuHorizontalArrow, tryCreateMenuModel, tryCreateMenuState, type MenuCommand, type MenuEvent, type MenuPolicies, type MenuState, type MenuModel } from '@sectile/core/menu'
import {
  createControlledComponentController,
  tryCreateDisabledIdentitySet,
  type ControlledComponentController,
} from '@sectile/core/adapter-runtime'
import { createDisabledOwner, isTriggerDisabled, setInteractionAttributes } from '../../interaction/interaction.attributes.js'
import { horizontalArrow, printableKey, repeatedTypeahead, type ReadingDirection } from '../../interaction/keyboard.js'
import type { DOMLayerReparentErrorCode, DOMLayerPresentationListener, DOMLayerPresentationSubscription, LayerHostConnection } from '../layer/manager.js'
import type { OverlayCloseRequest } from '../host/capability.contracts.js'
import type { PositionRect } from '../../position.js'
import { createPosition, snapshotPositionRect, type PositionConnection } from '../position/position.connection.js'
import { isFocusReturnTarget } from '../focus.js'
import { OpenChangeCause, requestOpenChange, type LayerCloseReason, type PopupEventCause, type PopupOpenChangeHandler, type PopupOpenChangeRequestHandler } from '../open-change.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '../open-change.js'
import { createHiddenBinding, type HiddenBinding } from '../../interaction/visibility.js'
import { DOMCompositeFocusEntry } from '../../composite/focus-entry.js'
import { ConnectionListeners } from '../../internal/connection-listeners.js'
import { captureSurfaceMoveFocus, restoreSurfaceMoveFocus, type SurfaceMoveFocus } from '../surface-move.js'
import { readMenuOpenIntent, type MenuOpenIntent } from './open-intent.js'
import type { AnchoredPopupPort } from '../host/anchored-popup.js'
import type { CreateMenuPopup, MenuPopup } from './menu-popup.js'

export type MenuKind = 'menu' | 'menubar' | 'navigation-menu' | 'menu-button'
export interface MenuTypeaheadOptions<ID extends StableID> { readonly textValue: (id: ID) => string; readonly timeout?: number; readonly now?: () => number; readonly normalize?: (text: string) => string }
interface MenuControlBaseOptions<ID extends StableID> {
  readonly root: HTMLElement
  /** Null while the host of a popup is not available yet; the popup then ignores input. */
  readonly layerHost?: LayerHostConnection | null
  readonly disabled?: boolean
  readonly trigger?: HTMLElement
  readonly kind: MenuKind
  readonly direction?: ReadingDirection
  readonly baseID?: string
  readonly policies?: MenuPolicies<ID>
  readonly disabledItems?: readonly ID[]
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly defaultHighlightedValue?: ID | null
  /** Initial submenu branch chain, validated by Core/menu. */
  readonly defaultOpenPath?: readonly ID[]
  readonly typeahead?: MenuTypeaheadOptions<ID>
  readonly label?: string
  readonly onOpenChange?: PopupOpenChangeHandler
  /** Asked before a popup menu changes its open state for an input; `cancel` keeps it. */
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
  readonly onInvoke?: (id: ID) => void
  readonly onUpdate?: () => void
}
type MenuDefinition<ID extends StableID> =
  | { readonly items: readonly TreeNodeInput<ID>[]; readonly model?: never }
  | { readonly model: MenuModel<ID>; readonly items?: never }
export type MenuConstructionErrorCode = CoreErrorCode | 'dom.menu-definition-ambiguous'
export type MenuControlOptions<ID extends StableID> = MenuControlBaseOptions<ID> & MenuDefinition<ID>
export type MenuHostOptions<ID extends StableID, Omitted extends keyof MenuControlBaseOptions<ID> = 'kind'> = Omit<MenuControlBaseOptions<ID>, Omitted> & MenuDefinition<ID>
type MenuControlPopupOptions = {
  readonly triggerMode?: 'context-menu'; readonly anchorRect?: PositionRect | undefined; readonly opening?: ContextMenuOpenOptions
  /** The popup surface around the menu element: it is shown, layered and positioned. Omit when the menu element is its own surface. */
  readonly surface?: HTMLElement
  /** Given by the popup kinds; inline menus carry no layer or placement code. */
  readonly popup?: CreateMenuPopup
}
type ResolvedMenuControlOptions<ID extends StableID> = MenuControlOptions<ID> & Omit<MenuControlPopupOptions, 'anchorRect' | 'opening' | 'popup'> & {
  readonly manageVisibility?: boolean
}
/** Where an open menu still has to move focus: to an end of its items, or to the current one. */
export type MenuFocusRequest = 'first' | 'last' | 'current'
export interface MenuControl<ID extends StableID> {
  getActive(): boolean
  getLayerOrder(): number | null
  subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription
  syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode>
  suspend(): void
  resume(): void
  getSnapshot(): RevisionSnapshot<MenuState<ID>>
  syncControlledValue(open: boolean): Result<RevisionSnapshot<MenuState<ID>>>
  /** Register or update one item; `disabled` marks only this item unavailable. Pass undefined to release it. */
  setItemAttributes(element: HTMLElement | undefined, id: ID, attributes?: MenuItemRegistration): void
  setSubmenuAttributes(element: HTMLElement | undefined, parentID: ID): void
  /** ID of the currently registered submenu surface, if any. */
  getSubmenuID(parentID: ID): string | undefined
  /** `cause` says what asked a popup menu to open or close; false when the change was refused. */
  handleEvent(event: MenuEvent<ID>, cause?: PopupEventCause): boolean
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

export interface ContextMenuOpenOptions {
  /** Viewport CSS pixels. A zero-size rectangle is a point. */
  readonly anchorRect?: PositionRect
  readonly restoreFocusTarget?: HTMLElement
}

export interface ContextMenuControl<ID extends StableID> extends MenuControl<ID> {
  /** Borrowed immutable viewport snapshot; undefined means live element geometry. */
  getAnchorRect(): PositionRect | undefined
  /** Borrow the active or pending invocation for reconnection. */
  getOpening(): ContextMenuOpenOptions | undefined
  /** Open an uncontrolled, closed ContextMenu. */
  openAt(opening: ContextMenuOpenOptions): boolean
  /** An explicit opening replaces any pending native invocation; null uses the trigger. */
  syncControlledValue(open: boolean, opening?: ContextMenuOpenOptions | null): Result<RevisionSnapshot<MenuState<ID>>>
}

/** One submenu's placement, with what follows from its parent item being unseen. */
type SubmenuPosition = Pick<PositionConnection, 'update' | 'disconnect'> & { reset(): void }
type MenuAttributeRecord = Readonly<Record<string, string | number | undefined>>
export interface MenuRootAttributesOptions {
  readonly kind: MenuKind
  readonly label?: string
  readonly direction?: ReadingDirection
  readonly disabled?: boolean
}
export interface MenuTriggerAttributesOptions { readonly open: boolean; readonly disabled?: boolean }
export interface MenuItemAttributesOptions {
  readonly kind: MenuKind
  readonly branch: boolean
  /** Whether this branch's submenu is on the open path. */
  readonly expanded: boolean
  /** Item-level disabled state from disabled items or the disabled policy. */
  readonly disabled?: boolean
  /** A boolean makes an item without a submenu checkable and is its state. Navigation menus have no such items. */
  readonly checked?: boolean | undefined
  /** The checkable item is one of a set in which one is checked. */
  readonly radio?: boolean
  /** Whether this item is the menu cursor. */
  readonly current: boolean
  /** Whether the cursor item is open, visible, and available; otherwise the fallback item is the Tab entry. */
  readonly currentAvailable: boolean
  /** Whether this item is the result of `getMenuFallbackItem`. */
  readonly fallback: boolean
}
export interface MenuFallbackItemOptions<ID extends StableID> {
  readonly kind: MenuKind
  readonly model: MenuModel<ID>
  /** Whether the menu and the item accept focus. */
  readonly isAvailable: (id: ID) => boolean
}
/** Accessibility attributes the menu connection projects on its root or popup surface, for server rendering and hydration. */
export function getMenuRootAttributes(options: MenuRootAttributesOptions): MenuAttributeRecord {
  return Object.freeze({
    role: options.kind === 'navigation-menu' ? 'navigation' : options.kind === 'menubar' ? 'menubar' : 'menu',
    dir: options.direction ?? 'ltr', 'aria-label': options.label,
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    // Menus use item focus entry: the root itself is never a Tab stop.
    tabindex: -1,
  })
}
/** Accessibility attributes the menu-button connection projects on its trigger. */
export function getMenuTriggerAttributes(options: MenuTriggerAttributesOptions): MenuAttributeRecord {
  return Object.freeze({
    'aria-haspopup': 'menu', 'aria-expanded': String(options.open),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
  })
}
/** Accessibility attributes the menu connection projects on one item, for server rendering and hydration. */
export function getMenuItemAttributes(options: MenuItemAttributesOptions): MenuAttributeRecord {
  const navigation = options.kind === 'navigation-menu'
  const checkable = !navigation && !options.branch && (options.radio === true || options.checked !== undefined)
  return Object.freeze({
    role: navigation ? undefined : !checkable ? 'menuitem' : options.radio === true ? 'menuitemradio' : 'menuitemcheckbox',
    'aria-checked': checkable ? String(options.checked === true) : undefined,
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-haspopup': options.branch && !navigation ? 'menu' : undefined,
    'aria-expanded': options.branch ? String(options.expanded) : undefined,
    tabindex: (options.currentAvailable ? options.current : options.fallback) ? 0 : -1,
  })
}
function isMenuFallbackEligible<ID extends StableID>(kind: MenuKind, tree: Tree<ID>, id: ID): boolean {
  return kind !== 'menu-button' && tree.parentOf(id) === null
}
/** The Tab entry used when the cursor is unavailable: the first available top-level item in preorder; popup menus have none. */
export function getMenuFallbackItem<ID extends StableID>(options: MenuFallbackItemOptions<ID>): ID | null {
  const tree = options.model.tree
  if (options.kind === 'menu-button') return null
  for (const id of tree.roots.ids) if (isMenuFallbackEligible(options.kind, tree, id) && options.isAvailable(id)) return id
  return null
}

function snapshotContextOpening(opening: ContextMenuOpenOptions): ContextMenuOpenOptions {
  if (opening == null || typeof opening !== 'object') throw new TypeError('ContextMenu opening requires an options object.')
  const anchorRect = snapshotPositionRect(opening.anchorRect)
  const { restoreFocusTarget } = opening
  if (!isFocusReturnTarget(restoreFocusTarget)) throw new TypeError('ContextMenu focus return requires an element reference.')
  return Object.freeze({
    ...(anchorRect === undefined ? {} : { anchorRect }),
    ...(restoreFocusTarget == null ? {} : { restoreFocusTarget }),
  })
}

export interface MenuItemRegistration extends Pick<MenuItemAttributesOptions, 'checked' | 'radio'> { readonly disabled?: boolean }
type SyncOpen<ID extends StableID> = (open: boolean, focusOpening: boolean) => Result<RevisionSnapshot<MenuState<ID>>>

export function createMenuControl<ID extends StableID>(options: MenuControlOptions<ID> & MenuControlPopupOptions & { readonly triggerMode: 'context-menu' }): Result<ContextMenuControl<ID>, MenuConstructionErrorCode>
export function createMenuControl<ID extends StableID>(options: MenuControlOptions<ID> & MenuControlPopupOptions): Result<MenuControl<ID>, MenuConstructionErrorCode>
export function createMenuControl<ID extends StableID>({ anchorRect, opening, popup: createPopup, ...options }: MenuControlOptions<ID> & MenuControlPopupOptions): Result<MenuControl<ID>, MenuConstructionErrorCode> {
  if (options.model !== undefined && options.items !== undefined) return failResult('construction', 'dom.menu-definition-ambiguous', 'Specify menu items or a Core menu model, not both.')
  const model = options.model === undefined ? tryCreateMenuModel(options.items!) : okResult(options.model); if (!model.ok) return model
  const disabledResult = tryCreateDisabledIdentitySet(
    { contains: (id: ID) => model.value.tree.has(id) },
    options.disabledItems,
  )
  if (!disabledResult.ok) return disabledResult
  const disabled = disabledResult.value
  const suppliedDisabled = options.policies?.disabled
  const itemDisabled = new Set<ID>()
  const policies: MenuPolicies<ID> = { ...options.policies, disabled: (id) => disabled.has(id) || itemDisabled.has(id) || (suppliedDisabled?.(id) ?? false) }
  const openControlled = options.kind === 'menu-button' && options.open !== undefined
  const initialOpen = options.kind === 'menu-button' ? options.open ?? options.defaultOpen ?? false : true
  let pendingOpenState: MenuState<ID> | undefined
  const cause = new OpenChangeCause()
  const snapshot = opening === undefined ? undefined : snapshotContextOpening(opening)
  const popup = createPopup === undefined || options.trigger === undefined || options.layerHost === null ? undefined : createPopup({
    surface: options.surface ?? options.root, trigger: options.trigger, layerHost: options.layerHost,
    manageVisibility: (options as ResolvedMenuControlOptions<ID>).manageVisibility !== false,
    anchorRect: snapshot === undefined ? anchorRect : snapshot.anchorRect,
  })
  // Layer capacity is checked before the state that needs the layer is accepted.
  const admit = <State extends { readonly open: boolean }>(state: Result<State>): Result<State> => {
    popup?.clearAdmission()
    if (!state.ok || popup === undefined) return state
    const admitted = popup.admit(state.value.open)
    return admitted.ok ? state : admitted
  }
  const runtime = createControlledComponentController<MenuState<ID>, MenuEvent<ID>, MenuCommand<ID>, boolean>({
    controlled: openControlled,
    initial: admit(tryCreateMenuState(model.value.tree, initialOpen, initialOpen ? options.defaultHighlightedValue ?? null : null, initialOpen ? options.defaultOpenPath ?? [] : [])),
    reducer: (state, event) => applyMenuEvent(model.value.tree, state, event, policies),
    create: (requestedOpen, proposed) => {
      const open = options.kind === 'menu-button' ? requestedOpen : true
      const reference = open && !proposed.open ? pendingOpenState ?? proposed : proposed
      const result = tryCreateMenuState(model.value.tree, open, open ? reference.cursor.current : null, open ? reference.openPath : [])
      // Keep the canonical opening proposal until the owner accepts or rejects it.
      if (result.ok) pendingOpenState = !open && proposed.open ? proposed : undefined
      return admit(result)
    },
    read: (state) => state.open,
    onChange: (open) => options.onOpenChange?.(open, cause.details(open)),
    interaction: options,
  })
  if (!runtime.ok) return runtime
  const syncOpen: SyncOpen<ID> = (open, focusOpening) => {
    if (focusOpening) {
      const proposal = applyMenuEvent(model.value.tree, runtime.value.getSnapshot().state, 'open-popup', policies)
      if (!proposal.ok) return proposal
      pendingOpenState = proposal.value.state
    }
    return runtime.value.syncControlledValue(open)
  }
  return okResult(new DOMMenuControl(options as ResolvedMenuControlOptions<ID>, model.value.tree, runtime.value, policies, itemDisabled, syncOpen, anchorRect, snapshot, cause, popup))
}

class DOMMenuControl<ID extends StableID> implements MenuControl<ID> {
  readonly #options: ResolvedMenuControlOptions<ID>; readonly #tree: Tree<ID>; readonly #runtime: ControlledComponentController<MenuState<ID>, MenuEvent<ID>, MenuCommand<ID>, boolean>; readonly #policies: MenuPolicies<ID>; readonly #elements = new Map<ID, HTMLElement>(); readonly #elementOwners = new WeakMap<HTMLElement, ID>(); readonly #submenus = new Map<ID, HTMLElement>(); readonly #submenuOwners = new WeakMap<HTMLElement, ID>()
  readonly #surface: HTMLElement
  readonly #popup: MenuPopup | undefined
  readonly #rootVisibility: HiddenBinding | undefined
  /** False until the popup host can be asked to project. */
  #popupConnected = false
  #closeReason: LayerCloseReason = 'programmatic'
  #nativeEvent: Event | undefined
  readonly #submenuVisibility = new Map<ID, HiddenBinding>(); readonly #submenuIDs = new Map<ID, { readonly element: HTMLElement; readonly previous: string | null; readonly applied: string }>(); readonly #submenuControlIDs = new Map<ID, { readonly previous: string | null; applied: string }>()
  readonly #focusEntry: DOMCompositeFocusEntry<ID>
  #nextSubmenuID = 0
  #pendingFocus: ID | undefined
  /** What asked for `#pendingFocus`; other items may be at that end once another connection carries it out. */
  #focusRequest: MenuFocusRequest = 'current'
  #moveFocus: SurfaceMoveFocus | undefined
  #projectedState: MenuState<ID> | undefined
  readonly #keydown: (event: KeyboardEvent) => void; readonly #click: (event: MouseEvent) => void; readonly #triggerClick: (event: MouseEvent) => void; readonly #instanceID: string; readonly #submenuPositions = new Map<ID, SubmenuPosition>()
  readonly #triggerKeydown: (event: KeyboardEvent) => void
  readonly #disableTrigger: (disabled: boolean) => void
  readonly #listeners = new ConnectionListeners()
  readonly #triggerContextMenu: ((event: MouseEvent) => void) | undefined
  #initialAnchorRect: PositionRect | undefined
  #contextOpening: ContextMenuOpenOptions | undefined
  readonly #syncOpen: SyncOpen<ID>
  #pointerOpenFocus: Element | null | undefined
  #typeaheadBuffer = ''; #lastTypeaheadAt = Number.NEGATIVE_INFINITY
  #active = true
  #disconnected = false
  #pausedRootVisibility: HiddenBinding | undefined
  readonly #itemDisabled: Set<ID>
  /** The checkable items with their state. */
  readonly #checks = new Map<ID, Pick<MenuItemRegistration, 'checked' | 'radio'>>()
  readonly #cause: OpenChangeCause
  public constructor(options: ResolvedMenuControlOptions<ID>, tree: Tree<ID>, runtime: ControlledComponentController<MenuState<ID>, MenuEvent<ID>, MenuCommand<ID>, boolean>, policies: MenuPolicies<ID>, itemDisabled: Set<ID>, syncOpen: SyncOpen<ID>, anchorRect: PositionRect | undefined, opening: ContextMenuOpenOptions | undefined, cause: OpenChangeCause, popup: MenuPopup | undefined) {
    this.#cause = cause
    this.#popup = popup
    this.#options = options; this.#tree = tree; this.#runtime = runtime; this.#policies = policies; this.#itemDisabled = itemDisabled; this.#syncOpen = syncOpen
    this.#initialAnchorRect = anchorRect
    this.#contextOpening = opening
    const order = tree.preorder()
    this.#focusEntry = new DOMCompositeFocusEntry({
      mode: 'item', root: options.root, current: runtime.getSnapshot().state.cursor.current,
      rank: (id) => order.indexOf(id),
    })
    const surface = options.surface ?? options.root
    this.#surface = surface
    // A popup without a host yet has no binding that would hide its surface.
    this.#rootVisibility = popup !== undefined || options.manageVisibility === false || options.kind !== 'menu-button' ? undefined : createHiddenBinding(surface)
    setInteractionAttributes(options.root, options)
    this.#disableTrigger = createDisabledOwner(options.triggerMode === 'context-menu' ? undefined : options.trigger)
    this.#disableTrigger(options.disabled === true)
    this.#instanceID = options.baseID ?? String(nextMenuControlID += 1)
    const keydown = (event: KeyboardEvent): void => {
      if (!this.getActive() || event.defaultPrevented) return
      let kind = options.kind
      // Browser focus is input; Core remains the owner of the accepted cursor.
      const before = this.getSnapshot().state
      if (event.key === 'Escape' && (event.isComposing || !before.open || (kind !== 'menu-button' && before.openPath.length === 0))) return
      const target = this.#findItemTarget(event)
      if (target !== undefined && target !== before.cursor.current && !this.handleEvent({ type: 'focus', id: target })) return
      if (!this.getActive()) return
      // A popup's host owns Escape and Tab: it dismisses the layer and moves on in the order of the page.
      if (this.#popup !== undefined && (event.key === 'Escape' || event.key === 'Tab')) return
      if (kind === 'menubar' || kind === 'navigation-menu') {
        const current = this.getSnapshot().state.cursor.current
        if (current !== null && this.#tree.parentOf(current) !== null) kind = 'menu'
      }
      if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
        this.handleEvent('close-popup')
        return
      }
      if (this.#handleTypeahead(event)) { event.preventDefault(); return }
      if (event.key === 'Enter' || event.key === ' ') {
        const current = this.getSnapshot().state.cursor.current
        const element = current === null || !this.#tree.isLeaf(current) ? undefined : this.#elements.get(current)
        if (current !== null && element?.localName === 'a') {
          const disabled = options.disabled === true || this.#policies.disabled?.(current) === true
          // Navigation links keep native activation keys. A menuitem link
          // activates on Enter and Space through its click, which follows
          // the link and invokes the item.
          if (options.kind === 'navigation-menu') { if (disabled) event.preventDefault(); return }
          if (element.hasAttribute('href') && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
            event.preventDefault()
            if (!disabled && !event.repeat) element.click()
            return
          }
        }
      }
      let semantic = toMenuEvent(event, kind, options.direction)
      // Any other menu key ends a search, so Space right after an arrow activates the item.
      if (semantic !== null) this.#typeaheadBuffer = ''
      const current = this.getSnapshot().state.cursor.current
      if (semantic === 'invoke' && event.key === ' ' && current !== null && this.#checks.has(current)) {
        // Space changes a checkable item and leaves the menu open; holding it does not change it again.
        event.preventDefault()
        if (!event.repeat) this.handleEvent({ type: 'invoke', close: false })
        return
      }
      if (semantic === 'invoke' && current !== null && this.#tree.isLeaf(current) === false) semantic = 'open-submenu'
      if ((options.kind === 'menubar' || options.kind === 'navigation-menu') && semantic !== null) {
        // Direction maps the physical key; Core resolves the arrow from the tree position.
        // ArrowUp on a navigation menu's root row also moves to the previous root.
        const horizontal = horizontalArrow(event.key, options.direction)
          ?? (options.kind === 'navigation-menu' && kind === 'navigation-menu' && semantic === 'previous' ? 'previous' : null)
        if (horizontal !== null) semantic = resolveMenuHorizontalArrow(this.#tree, this.getSnapshot().state, options.kind, horizontal)
      }
      if (semantic !== null && this.handleEvent(semantic)) event.preventDefault()
    }
    const click = (event: MouseEvent): void => {
      if (!this.getActive()) return
      const id = this.#findItemTarget(event)
      if (id === undefined) return
      // A disabled link must not follow its href in any menu kind.
      if (this.#elements.get(id)?.localName === 'a' && (options.disabled === true || this.#policies.disabled?.(id) === true)) {
        event.preventDefault()
        if (options.kind === 'navigation-menu') return
      }
      const wasOpen = this.getSnapshot().state.openPath.includes(id)
      this.handleEvent({ type: 'focus', id })
      if (this.#policies.disabled?.(id) === true) return
      if (this.#tree.isLeaf(id)) this.handleEvent('invoke')
      else if (!wasOpen) this.handleEvent(event.detail > 0 ? { type: 'open-submenu', focus: false } : 'open-submenu')
    }
    const triggerClick = (event: MouseEvent): void => {
      if (!this.getActive() || event.defaultPrevented || isTriggerDisabled(options.trigger)) return
      if (this.getSnapshot().state.open) { this.handleEvent('close-popup'); return }
      const trigger = this.#options.trigger
      const pointer = readMenuOpenIntent(event, 'menu-button')?.focus === 'trigger'
      if (pointer && trigger !== undefined) this.#pointerOpenFocus = trigger.ownerDocument?.activeElement
      if (!this.handleEvent(pointer ? { type: 'open-popup', focus: false } : 'open-popup')) this.#pointerOpenFocus = undefined
      this.#focusPointerOpener()
    }
    const triggerContextMenu = (event: MouseEvent, { anchorRect }: MenuOpenIntent): void => {
      if (!this.getActive() || options.disabled === true) return
      event.preventDefault()
      this.#openContext(anchorRect === undefined ? {} : { anchorRect })
    }
    const triggerKeydown = (event: KeyboardEvent): void => {
      if (!this.getActive() || options.disabled === true || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      this.#pointerOpenFocus = undefined
      const context = options.triggerMode === 'context-menu'
      if (!context && event.key === 'Tab' && this.getSnapshot().state.open) {
        if (this.#popup === undefined) this.handleEvent('close-popup')
        else this.#popup.leaveFromTrigger(options.trigger!, event)
        return
      }
      const intent = readMenuOpenIntent(event, context ? 'context-menu' : 'menu-button')
      if (intent === null) return
      event.preventDefault()
      if (context) {
        if (!event.repeat) this.#openContext({})
        return
      }
      this.handleEvent('open-popup')
      const edge = intent.focus === 'last' ? 'last' : 'first'
      // A controlled owner may refuse opening. Its closed cursor stays, and the menu it opens starts at this end.
      if (this.getSnapshot().state.open) this.handleEvent(edge); else this.#focusRequest = edge
    }
    // Keyboard activation reports a click without a pointer detail.
    const clickMethod = (event: MouseEvent) => event.detail > 0 ? 'pointer' as const : 'keyboard' as const
    const input = (event: Event, inputMethod: 'keyboard' | 'pointer', reason: LayerCloseReason | undefined, action: () => void): void => {
      const previous = this.#nativeEvent
      this.#nativeEvent = event
      try { this.#cause.run(inputMethod, reason, action) }
      finally { this.#nativeEvent = previous }
    }
    this.#keydown = (event) => { input(event, 'keyboard', undefined, () => { keydown(event) }) }
    this.#click = (event) => { input(event, clickMethod(event), undefined, () => { click(event) }) }
    this.#triggerClick = (event) => { input(event, clickMethod(event), 'trigger', () => { triggerClick(event) }) }
    this.#triggerContextMenu = options.triggerMode !== 'context-menu' ? undefined : (event) => {
      const intent = readMenuOpenIntent(event, 'context-menu')
      if (intent !== null) input(event, intent.inputMethod, undefined, () => { triggerContextMenu(event, intent) })
    }
    this.#triggerKeydown = (event) => { input(event, 'keyboard', undefined, () => { triggerKeydown(event) }) }
    this.#bindNative(); this.#refresh()
    if (popup !== undefined) {
      popup.connect(this.#port())
      this.#popupConnected = true
      this.#focusPending()
    }
  }
  #port(): AnchoredPopupPort {
    return {
      readOpen: () => this.getSnapshot().state.open,
      revision: () => this.getSnapshot().revision,
      requestClose: (reason, event) => this.#requestClose(reason, event),
      focusTarget: () => this.#focusTarget(),
      moved: () => { for (const position of this.#submenuPositions.values()) position.update() },
      ancestorClosed: () => { this.#ancestorClosed() },
      // Focus that left, or that a closing ancestor owns, stays where it is.
      returnsFocus: () => this.#closeReason !== 'ancestor-closed' && this.#closeReason !== 'focus-leave',
      restoreFocusTarget: () => this.#contextOpening?.restoreFocusTarget,
      positioned: () => { this.#focusPending() },
      suspend: () => { this.#suspendResources() },
      resume: () => { this.#resumeResources() },
    }
  }
  #focusTarget(): HTMLElement | undefined {
    const { current } = this.getSnapshot().state.cursor
    const element = current === null ? undefined : this.#elements.get(current)
    if (element !== undefined) return element
    for (const id of this.#tree.roots.ids) if (this.#policies.disabled?.(id) !== true && this.#elements.has(id)) return this.#elements.get(id)
    return undefined
  }
  #requestClose(reason: OverlayCloseRequest, event: Event | undefined): boolean {
    const inputMethod = reason === 'escape' || event?.type === 'keydown' ? 'keyboard' : reason === 'interact-outside' || reason === 'swipe' ? 'pointer' : 'programmatic'
    // A refused request still consumes its input.
    this.#cause.run(inputMethod, reason, () => this.handleEvent(reason === 'escape' ? 'escape' : 'close-popup', { event }))
    return true
  }
  #ancestorClosed(): void {
    this.#cause.run('programmatic', 'ancestor-closed', () => {
      const previous = this.#closeReason
      this.#closeReason = 'ancestor-closed'
      try {
        if (this.#options.disabled !== true && this.getSnapshot().state.open) requestOpenChange(this.#options.onOpenChangeRequest, false, { reason: 'ancestor-closed' })
        this.#runtime.handle('close-popup')
        // A refused close keeps its model, not the right to show a branch whose ancestor closed.
        if (this.getSnapshot().state.open) this.#popup!.quarantine()
        else { this.#projectTransition(); this.#options.onUpdate?.() }
      } finally { this.#closeReason = previous }
    })
  }
  public getActive(): boolean {
    const host = this.#options.layerHost
    return this.#active && !this.#disconnected && host !== null && host?.active !== false && (this.#popup?.getActive() ?? true)
  }
  public getLayerOrder(): number | null { return this.#popup?.getLayerOrder() ?? null }
  public subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription {
    return this.#popup?.subscribeLayerPresentation(listener) ?? failResult('transition-rejection', 'dom.layer-inactive', 'Inline menu has no popup presentation.')
  }
  public syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode> {
    return this.#popup?.syncLayerParent(parent) ?? failResult('transition-rejection', 'dom.layer-parent-inactive', 'Inline menu has no popup presentation.')
  }
  public suspend(): void {
    if (!this.getActive()) return
    if (this.#popup !== undefined) this.#popup.suspend(); else this.#suspendResources()
  }
  public resume(): void {
    if (this.#disconnected || this.getActive()) return
    if (this.#popup !== undefined) this.#popup.resume()
    else {
      try { this.#resumeResources() }
      catch (error) { try { this.#suspendResources() } catch { /* Preserve the initiating resumption failure. */ } throw error }
    }
  }
  public getSnapshot(): RevisionSnapshot<MenuState<ID>> { return this.#runtime.getSnapshot() }
  public getAnchorRect(): PositionRect | undefined {
    return this.#contextOpening === undefined ? this.#initialAnchorRect : this.#contextOpening.anchorRect
  }
  public getOpening(): ContextMenuOpenOptions | undefined { return this.#contextOpening }
  public openAt(opening: ContextMenuOpenOptions): boolean {
    if (this.#options.triggerMode !== 'context-menu' || this.#options.open !== undefined
      || this.#options.disabled === true || !this.getActive() || this.getSnapshot().state.open) return false
    return this.#openContext(opening)
  }
  public syncControlledValue(open: boolean, opening?: ContextMenuOpenOptions | null): Result<RevisionSnapshot<MenuState<ID>>> {
    const wasOpen = this.getSnapshot().state.open
    const replaceOpening = this.#options.triggerMode === 'context-menu' && (!open || (!wasOpen && opening !== undefined))
    const nextOpening = !replaceOpening ? this.#contextOpening : open && opening != null ? snapshotContextOpening(opening) : undefined
    const focusOpening = open && !wasOpen && nextOpening !== undefined
    const opensAtLast = open && !wasOpen && !focusOpening && this.#pendingFocus !== undefined && this.#focusRequest === 'last'
    const result = this.#syncOpen(open, focusOpening)
    if (result.ok) {
      if (replaceOpening && open) {
        this.#contextOpening = nextOpening
        this.#initialAnchorRect = undefined
      }
      if (!open) { this.#pendingFocus = undefined; this.#pointerOpenFocus = undefined }
      if (focusOpening) { this.#pendingFocus = result.value.state.cursor.current ?? undefined; this.#focusRequest = 'first' }
      this.#projectTransition()
      // A close keeps its opening until it is projected, which returns focus to the opening's target.
      if (replaceOpening && !open) { this.#contextOpening = undefined; this.#initialAnchorRect = undefined }
      this.#options.onUpdate?.()
      this.#focusPointerOpener()
      if (opensAtLast) this.handleEvent('last')
    }
    return result
  }
  public setItemAttributes(element: HTMLElement | undefined, id: ID, attributes?: MenuItemRegistration): void {
    if (this.#disconnected) return
    if (!this.#tree.has(id)) return
    const current = this.#elements.get(id)
    const disabled = element !== undefined && attributes?.disabled === true
    const radio = attributes?.radio === true, checked = attributes?.checked ?? (radio ? false : undefined)
    const checkable = element !== undefined && checked !== undefined && this.#options.kind !== 'navigation-menu' && this.#tree.isLeaf(id) === true
    const held = this.#checks.get(id)
    if (current === element && this.#itemDisabled.has(id) === disabled
      && (checkable ? held?.checked === checked && held.radio === radio : held === undefined)) return
    if (disabled) this.#itemDisabled.add(id); else this.#itemDisabled.delete(id)
    if (checkable) this.#checks.set(id, { checked, radio }); else this.#checks.delete(id)
    if (current === element && element !== undefined) {
      // Only the item's own availability or checked state changed: re-project it without releasing the binding.
      this.#projectItem(id, element, this.getSnapshot().state)
      this.#focusEntry.bind(element, id, {
        available: this.#options.disabled !== true && this.#policies.disabled?.(id) !== true,
        fallbackEligible: isMenuFallbackEligible(this.#options.kind, this.#tree, id),
      })
      return
    }
    if (current !== undefined) {
      this.#focusEntry.release(id, current)
      this.#clearSubmenuControl(id, current)
      this.#elements.delete(id)
      if (this.#elementOwners.get(current) === id) this.#elementOwners.delete(current)
      this.#disconnectSubmenuPosition(id)
    }
    if (element !== undefined) {
      const candidate = this.#elementOwners.get(element)
      if (candidate !== undefined && candidate !== id && this.#elements.get(candidate) === element) {
        this.#focusEntry.release(candidate, element)
        this.#clearSubmenuControl(candidate, element)
        this.#elements.delete(candidate)
        this.#checks.delete(candidate)
        this.#disconnectSubmenuPosition(candidate)
      }
      this.#elements.set(id, element)
      this.#elementOwners.set(element, id)
      this.#connectSubmenuPosition(id)
      this.#projectItem(id, element, this.getSnapshot().state)
      this.#focusEntry.bind(element, id, {
        available: this.#options.disabled !== true && this.#policies.disabled?.(id) !== true,
        fallbackEligible: isMenuFallbackEligible(this.#options.kind, this.#tree, id),
      })
      if (this.getActive()) this.#submenuPositions.get(id)?.update()
    }
    this.#focusPending()
  }
  public setSubmenuAttributes(element: HTMLElement | undefined, parentID: ID): void {
    if (this.#disconnected) return
    if (!this.#tree.has(parentID) || this.#tree.isLeaf(parentID)) return
    const current = this.#submenus.get(parentID)
    if (current === element) return
    if (current !== undefined) this.#releaseSubmenu(parentID, current)
    if (element !== undefined) {
      const candidate = this.#submenuOwners.get(element)
      if (candidate !== undefined && candidate !== parentID && this.#submenus.get(candidate) === element) {
        this.#releaseSubmenu(candidate, element)
      }
      this.#submenus.set(parentID, element)
      element.setAttribute('data-placement', 'anchored')
      this.#submenuOwners.set(element, parentID)
      if (this.#options.manageVisibility !== false) this.#submenuVisibility.set(parentID, createHiddenBinding(element))
      if (element.id.length === 0) {
        const previous = element.getAttribute('id')
        const applied = `sectile-menu-${this.#instanceID}-submenu-${this.#nextSubmenuID += 1}`
        element.id = applied
        element.setAttribute('id', applied)
        this.#submenuIDs.set(parentID, { element, previous, applied })
      }
      const state = this.getSnapshot().state
      const anchor = this.#elements.get(parentID)
      if (anchor !== undefined) this.#projectItem(parentID, anchor, state)
      this.#projectSubmenu(parentID, element, state)
      this.#connectSubmenuPosition(parentID)
      if (this.getActive()) this.#submenuPositions.get(parentID)?.update()
    }
    this.#focusPending()
  }
  public getSubmenuID(parentID: ID): string | undefined { return this.#submenus.get(parentID)?.id }
  public prepareMove(): void {
    if (this.#popup !== undefined) { this.#popup.prepareMove(); return }
    this.#moveFocus = this.getActive() && this.getSnapshot().state.open
      ? captureSurfaceMoveFocus(this.#surface, this.getSnapshot().revision) : undefined
  }
  public completeMove(restoreFocus = true): void {
    const held = this.#moveFocus; this.#moveFocus = undefined
    if (this.#popup !== undefined) {
      this.#popup.completeMove(restoreFocus)
      if (this.getActive()) for (const position of this.#submenuPositions.values()) position.update()
      return
    }
    if (!restoreFocus || !this.getActive() || !this.getSnapshot().state.open) return
    if (held && held.scope !== this.#surface.getRootNode()) return
    this.#updatePositions()
    if (this.getActive() && this.getSnapshot().state.open) restoreSurfaceMoveFocus(this.#surface, held, this.getSnapshot().revision)
  }
  public handleEvent(event: MenuEvent<ID>, cause?: PopupEventCause): boolean {
    const reason = cause?.reason ?? (event === 'invoke' ? 'select' : event === 'escape' ? 'escape' : undefined)
    return this.#cause.run(cause?.inputMethod, reason, () => this.#request(event, cause))
  }
  /** Asks before a popup menu opens or closes; events that keep the open state make no request. */
  #request(event: MenuEvent<ID>, cause: PopupEventCause | undefined): boolean {
    const type = typeof event === 'string' ? event : event.type
    if (this.#popup === undefined || this.#options.disabled === true
      || (type !== 'open-popup' && type !== 'close-popup' && type !== 'escape' && type !== 'close-submenu' && type !== 'invoke')) return this.#dispatch(event)
    const before = this.getSnapshot().state
    const preview = applyMenuEvent(this.#tree, before, event, this.#policies)
    if (!preview.ok || preview.value.state.open === before.open) return this.#dispatch(event)
    const open = preview.value.state.open
    // ArrowLeft at the root level leaves the menu as Escape does.
    return this.#cause.run(undefined, type === 'close-submenu' ? 'escape' : undefined, () => {
      const { inputMethod, reason } = this.#cause.details(open)
      const revision = this.getSnapshot().revision, active = this.getActive()
      const accepted = requestOpenChange(this.#options.onOpenChangeRequest, open, {
        inputMethod, reason, event: cause?.event ?? this.#nativeEvent,
        trigger: cause?.trigger ?? (open || reason === 'trigger' ? this.#options.trigger : undefined),
      })
      if (!accepted) {
        // A kept-open menu still carries out the chosen command.
        return type === 'invoke' && this.#dispatch({ type: 'invoke', close: false })
      }
      // The handler may have changed or released this menu itself.
      if (this.getSnapshot().revision !== revision || this.getActive() !== active) return false
      const previous = this.#closeReason
      this.#closeReason = reason ?? 'programmatic'
      try { return this.#dispatch(event) }
      finally { this.#closeReason = previous }
    })
  }
  #dispatch(event: MenuEvent<ID>): boolean {
    if (typeof event === 'string' || event.type !== 'open-popup' || event.focus !== false) this.#pointerOpenFocus = undefined
    const before = this.getSnapshot().state, result = this.#runtime.handle(event)
    if (!result.ok) return false
    this.#projectTransition()
    for (const effect of result.commands) {
      if (!this.getActive()) continue
      if (effect.type === 'invoke') this.#options.onInvoke?.(effect.id)
      if (effect.type === 'focus') {
        this.#pendingFocus = effect.id
        this.#focusRequest = event === 'last' ? 'last' : event === 'first' || event === 'open-popup' ? 'first' : 'current'
        this.#focusPending()
      }
      if (effect.type === 'restore-focus') {
        this.#pendingFocus = undefined
        // A popup's host returns focus when it projects the close.
        if (this.#options.kind === 'menu-button') continue
        if (this.#options.kind === 'menubar' || this.#options.kind === 'navigation-menu' || this.#options.trigger === undefined) {
          const target = before.openPath[0] ?? before.cursor.current
          // Resolve the visual return owner from Core's existing path, then ask
          // Core to admit that focus rather than writing a second cursor state.
          if (target !== null && this.#elements.has(target)) this.handleEvent({ type: 'focus', id: target })
        } else this.#options.trigger?.focus()
      }
    }
    this.#options.onUpdate?.()
    return true
  }
  public refresh(parentID?: ID | null): void {
    if (this.#disconnected) return
    if (parentID === undefined) { this.#refresh(); return }
    if (!this.getActive()) return
    // Renderer presence changes only this surface's geometry and focus readiness.
    if (parentID === null) this.#popup?.update()
    else this.#submenuPositions.get(parentID)?.update()
    this.#focusPending()
  }
  public focusCurrent(): void {
    const { open, cursor: { current } } = this.getSnapshot().state
    if (!this.getActive() || !open) return
    if (current === null) this.handleEvent('first'); else this.#focusCursor(current)
  }
  public takeFocusRequest(): MenuFocusRequest | undefined {
    const pending = this.#pendingFocus
    this.#pendingFocus = undefined
    return pending === undefined ? undefined : this.#focusRequest
  }
  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    let failed = false, failure: unknown
    const drain = (operation: () => void): void => { try { operation() } catch (error) { if (!failed) { failed = true; failure = error } } }
    drain(() => this.#popup?.disconnect())
    if (this.#active) drain(() => this.#suspendResources())
    drain(() => this.#rootVisibility?.disconnect())
    drain(() => this.#pausedRootVisibility?.disconnect()); this.#pausedRootVisibility = undefined
    for (const [parentID, submenu] of [...this.#submenus]) drain(() => this.#releaseSubmenu(parentID, submenu))
    for (const position of this.#submenuPositions.values()) drain(() => position.disconnect())
    this.#submenuPositions.clear()
    this.#listeners.remove()
    this.#disableTrigger(false)
    this.#pendingFocus = undefined
    this.#contextOpening = undefined
    this.#initialAnchorRect = undefined
    this.#moveFocus = undefined
    this.#projectedState = undefined
    this.#focusEntry.disconnect()
    this.#elements.clear()
    this.#submenuControlIDs.clear()
    if (failed) throw failure
  }
  #bindNative(): void {
    const { root, trigger } = this.#options
    this.#listeners.add(root, 'keydown', this.#keydown)
    this.#listeners.add(root, 'click', this.#click)
    if (this.#triggerContextMenu === undefined) this.#listeners.add(trigger, 'click', this.#triggerClick)
    else this.#listeners.add(trigger, 'contextmenu', this.#triggerContextMenu)
    this.#listeners.add(trigger, 'keydown', this.#triggerKeydown)
  }
  #openContext(opening: ContextMenuOpenOptions): boolean {
    const wasOpen = this.getSnapshot().state.open
    this.#contextOpening = snapshotContextOpening(opening)
    this.#initialAnchorRect = undefined
    if (wasOpen) this.#popup?.place(this.#contextOpening.anchorRect)
    if (!this.handleEvent('open-popup')) { this.#contextOpening = undefined; return false }
    if (wasOpen && this.getActive()) {
      const current = this.getSnapshot().state
      // Reinvocation requests focus, not a different cursor or submenu path.
      if (current.open) this.#focusCursor(current.cursor.current)
    }
    return true
  }
  #focusCursor(current: ID | null): void {
    this.#pendingFocus = current ?? undefined
    this.#focusRequest = 'current'
    this.#focusPending()
  }
  #suspendResources(): void {
    this.#active = false; this.#pendingFocus = undefined; this.#moveFocus = undefined
    this.#pointerOpenFocus = undefined
    this.#typeaheadBuffer = ''; this.#lastTypeaheadAt = Number.NEGATIVE_INFINITY
    this.#listeners.remove()
    let failed = false, failure: unknown
    const drain = (operation: () => void): void => { try { operation() } catch (error) { if (!failed) { failed = true; failure = error } } }
    for (const position of this.#submenuPositions.values()) drain(() => position.disconnect())
    if (!this.#disconnected) {
      drain(() => this.#rootVisibility?.setHidden(true))
      if (this.#popup === undefined && this.#rootVisibility === undefined && this.#options.manageVisibility !== false) {
        this.#pausedRootVisibility ??= createHiddenBinding(this.#surface)
        drain(() => this.#pausedRootVisibility?.setHidden(true))
      }
      for (const visibility of this.#submenuVisibility.values()) drain(() => visibility.setHidden(true))
    }
    drain(() => this.#options.onUpdate?.())
    if (failed) throw failure
  }
  #resumeResources(): void {
    this.#active = true
    this.#pausedRootVisibility?.disconnect(); this.#pausedRootVisibility = undefined
    this.#bindNative(); this.#refresh(); this.#options.onUpdate?.()
  }
  #focusPointerOpener(): void {
    const active = this.#pointerOpenFocus
    if (active === undefined || !this.getSnapshot().state.open) return
    this.#pointerOpenFocus = undefined
    const trigger = this.#options.trigger
    if (this.getActive() && trigger !== undefined && trigger.ownerDocument?.activeElement === active && trigger !== active) trigger.focus()
  }
  #findItemTarget(event: Event): ID | undefined {
    const path = event.composedPath?.()
    if (path !== undefined && path.length > 0) {
      for (const target of path) {
        const id = this.#registeredItem(target)
        if (id !== undefined) return id
        if (target === this.#options.root) break
      }
      return undefined
    }
    // Minimal event hosts may omit composedPath; parentNode also covers text targets.
    let target = event.target as Node | null
    while (target != null) {
      const id = this.#registeredItem(target)
      if (id !== undefined) return id
      if (target === this.#options.root) break
      target = target.parentNode
    }
    return undefined
  }
  #registeredItem(target: EventTarget): ID | undefined {
    const element = target as HTMLElement
    const id = this.#elementOwners.get(element)
    // The forward registry is authoritative after replacement or disconnect.
    return id !== undefined && this.#elements.get(id) === element ? id : undefined
  }
  #projectItem(id: ID, element: HTMLElement, state: MenuState<ID>): void {
    const depth = this.#tree.depthOf(id) ?? 0
    element.dataset['level'] = String(depth)
    const branch = this.#tree.isLeaf(id) === false
    // Tab entry is owned by the focus entry; the helper's tabindex is for server rendering.
    const attributes = getMenuItemAttributes({
      kind: this.#options.kind, branch, expanded: state.openPath[depth] === id, ...this.#checks.get(id),
      disabled: this.#policies.disabled?.(id) === true, current: false, currentAvailable: false, fallback: false,
    })
    const role = attributes['role']
    // Navigation does not replace the native control owner's role, e.g. a
    // disabled Anchor without href. Remove only this menu owner's role.
    if (role !== undefined) {
      element.setAttribute('role', String(role))
      const checked = attributes['aria-checked']
      if (checked !== undefined) element.setAttribute('aria-checked', String(checked))
      else if (element.getAttribute('aria-checked') != null) element.removeAttribute('aria-checked')
    } else if (element.getAttribute('role') === 'menuitem') element.removeAttribute('role')
    const disabled = attributes['aria-disabled']
    if (disabled !== undefined) element.setAttribute('aria-disabled', String(disabled)); else element.removeAttribute('aria-disabled')
    if (branch) {
      const popup = attributes['aria-haspopup']
      if (popup === undefined) element.removeAttribute('aria-haspopup'); else element.setAttribute('aria-haspopup', String(popup))
      element.setAttribute('aria-expanded', String(attributes['aria-expanded']))
      const submenu = this.#submenus.get(id)
      if (submenu !== undefined) {
        const current = element.getAttribute('aria-controls'), owned = this.#submenuControlIDs.get(id)
        if (owned === undefined || current !== owned.applied) this.#submenuControlIDs.set(id, { previous: current, applied: submenu.id })
        else owned.applied = submenu.id
        if (current !== submenu.id) element.setAttribute('aria-controls', submenu.id)
      }
    }
  }
  #projectTransition(): void {
    if (this.#disconnected) return
    const state = this.getSnapshot().state
    const previous = this.#projectedState
    if (previous === undefined) { this.#refresh(); return }
    // Compare with the last host publication, including reentrant controlled sync.
    this.#projectedState = state
    if (state.open && this.#pendingFocus !== undefined && state.cursor.current !== this.#pendingFocus) this.#pendingFocus = undefined
    if (previous.cursor.current !== state.cursor.current) this.#focusEntry.setCurrent(state.cursor.current)
    const before = previous.openPath
    const after = state.openPath
    let shared = 0
    while (shared < before.length && shared < after.length && before[shared] === after[shared]) shared += 1
    for (let index = shared; index < before.length; index += 1) this.#projectBranch(before[index] as ID, false)
    for (let index = shared; index < after.length; index += 1) this.#projectBranch(after[index] as ID, true)
    if (previous.open !== state.open) {
      if (!state.open) this.#moveFocus = undefined
      this.#rootVisibility?.setHidden(!this.getActive() || !state.open)
      const context = this.#options.triggerMode === 'context-menu'
      if (!context) this.#options.trigger?.setAttribute('aria-expanded', String(state.open))
      else if (state.open) this.#popup?.place(this.getAnchorRect())
      if (this.#popupConnected) this.#popup!.reconcile(previous.open)
      // Cleared after the close is projected, which returns focus to the opening's target.
      if (context && !state.open) { this.#contextOpening = undefined; this.#initialAnchorRect = undefined }
    }
    // Finish attribute publication before positioning can synchronously deliver focus.
    if (this.getActive()) {
      for (let index = shared; index < before.length; index += 1) this.#submenuPositions.get(before[index] as ID)?.update()
      for (let index = shared; index < after.length; index += 1) this.#submenuPositions.get(after[index] as ID)?.update()
    }
    this.#focusPending()
  }
  #projectBranch(id: ID, open: boolean): void {
    if (!open) this.#submenuPositions.get(id)?.reset()
    this.#elements.get(id)?.setAttribute('aria-expanded', String(open))
    this.#submenuVisibility.get(id)?.setHidden(!this.getActive() || !open)
  }
  #refresh(): void {
    if (this.#disconnected) return
    const state = this.getSnapshot().state
    this.#projectedState = state
    if (state.open && this.#pendingFocus !== undefined && state.cursor.current !== this.#pendingFocus) this.#pendingFocus = undefined
    const rootAttributes = getMenuRootAttributes({
      kind: this.#options.kind,
      ...(this.#options.direction === undefined ? {} : { direction: this.#options.direction }),
      ...(this.#options.label === undefined ? {} : { label: this.#options.label }),
    })
    for (const name of ['role', 'dir', 'aria-label'] as const) {
      const value = rootAttributes[name]; if (value !== undefined) this.#options.root.setAttribute(name, String(value))
    }
    this.#rootVisibility?.setHidden(!this.getActive() || !state.open)
    const trigger = this.#options.trigger
    if (trigger !== undefined && this.#options.triggerMode !== 'context-menu') {
      const triggerAttributes = getMenuTriggerAttributes({ open: state.open })
      trigger.setAttribute('aria-haspopup', String(triggerAttributes['aria-haspopup'])); trigger.setAttribute('aria-expanded', String(triggerAttributes['aria-expanded']))
    }
    for (const [id, element] of this.#elements) this.#projectItem(id, element, state)
    for (const [parentID, submenu] of this.#submenus) this.#projectSubmenu(parentID, submenu, state)
    if (this.#popupConnected) this.#popup!.reconcile(undefined)
    this.#updatePositions()
    this.#focusPending()
  }
  #updatePositions(): void {
    if (!this.getActive()) return
    if (this.#popupConnected) this.#popup!.update()
    for (const position of this.#submenuPositions.values()) position.update()
  }
  #projectSubmenu(parentID: ID, submenu: HTMLElement, state: MenuState<ID>): void {
    const depth = this.#tree.depthOf(parentID) ?? 0
    // Core's open path contains one branch at each depth from the root.
    const open = state.open && state.openPath[depth] === parentID
    submenu.dataset['level'] = String(depth + 1)
    if (this.#options.kind === 'navigation-menu') submenu.removeAttribute('role'); else submenu.setAttribute('role', 'menu')
    this.#submenuVisibility.get(parentID)?.setHidden(!this.getActive() || !open)
  }
  #focusPending(): void {
    const id = this.#pendingFocus
    if (!this.getActive() || id === undefined || !this.getSnapshot().state.open) return
    const element = this.#elements.get(id)
    if (element === undefined) return
    const parentID = this.#tree.parentOf(id)
    const surface = parentID === null ? this.#surface : this.#submenus.get(parentID)
    const root = this.#surface
    if (surface === undefined || this.#popup?.acceptsFocus() === false || root.hidden || root.inert || root.style?.visibility === 'hidden'
      || surface.hidden || surface.inert || surface.style?.visibility === 'hidden' || this.#pendingFocus !== id) return
    this.#pendingFocus = undefined
    element.focus()
  }
  #clearSubmenuControl(parentID: ID, element: HTMLElement): void {
    const owned = this.#submenuControlIDs.get(parentID)
    if (owned !== undefined && element.getAttribute('aria-controls') === owned.applied && owned.previous !== owned.applied) {
      if (owned.previous === null) element.removeAttribute('aria-controls')
      else element.setAttribute('aria-controls', owned.previous)
    }
    this.#submenuControlIDs.delete(parentID)
  }
  #disconnectSubmenuPosition(parentID: ID): void {
    try { this.#submenuPositions.get(parentID)?.disconnect() }
    finally { this.#submenuPositions.delete(parentID) }
  }
  #releaseSubmenu(parentID: ID, element: HTMLElement): void {
    const anchor = this.#elements.get(parentID)
    if (anchor !== undefined) this.#clearSubmenuControl(parentID, anchor)
    else this.#submenuControlIDs.delete(parentID)
    let failed = false, failure: unknown
    try { this.#disconnectSubmenuPosition(parentID) } catch (error) { failed = true; failure = error }
    try { this.#submenuVisibility.get(parentID)?.disconnect() } catch (error) { if (!failed) { failed = true; failure = error } }
    this.#submenuVisibility.delete(parentID)
    element.removeAttribute('data-placement')
    const ownedID = this.#submenuIDs.get(parentID)
    if (ownedID !== undefined && ownedID.element === element && element.id === ownedID.applied) {
      if (ownedID.previous === null) {
        element.id = ''
        element.removeAttribute('id')
      } else {
        element.id = ownedID.previous
        element.setAttribute('id', ownedID.previous)
      }
    }
    this.#submenuIDs.delete(parentID)
    if (this.#submenus.get(parentID) === element) this.#submenus.delete(parentID)
    if (this.#submenuOwners.get(element) === parentID) this.#submenuOwners.delete(element)
    if (failed) throw failure
  }
  #connectSubmenuPosition(parentID: ID): void {
    const anchor = this.#elements.get(parentID); const submenu = this.#submenus.get(parentID)
    if (anchor === undefined || submenu === undefined) return
    this.#submenuPositions.get(parentID)?.disconnect()
    const opensFromMenubar = (this.#options.kind === 'menubar' || this.#options.kind === 'navigation-menu') && this.#tree.parentOf(parentID) === null
    const hiding = this.#popup?.createSubmenuHiding({
      submenu, item: anchor, remeasure: () => this.#submenuPositions.get(parentID)?.update(),
    })
    const position = createPosition({
      root: submenu,
      reference: anchor,
      onPositioned: () => this.#focusPending(),
      ...(hiding === undefined ? {} : { onAnchorVisibility: (visibility) => hiding.visibility(visibility) }),
      side: opensFromMenubar ? 'bottom' : this.#options.direction === 'rtl' ? 'left' : 'right',
      align: opensFromMenubar && this.#options.direction === 'rtl' ? 'end' : 'start',
    })
    this.#submenuPositions.set(parentID, {
      update: () => position.update(),
      reset: () => hiding?.reset(),
      disconnect: () => { hiding?.reset(); position.disconnect() },
    })
  }
  #handleTypeahead(event: KeyboardEvent): boolean {
    const config = this.#options.typeahead, typed = printableKey(event)
    if (config === undefined || typed === null) return false
    const now = config.now?.() ?? Date.now()
    const searching = this.#typeaheadBuffer !== '' && now - this.#lastTypeaheadAt <= (config.timeout ?? 500)
    // Space activates the item unless it belongs to a name that is being typed.
    if (typed === ' ' && !searching) return false
    this.#typeaheadBuffer = searching ? repeatedTypeahead(this.#typeaheadBuffer, typed) : typed; this.#lastTypeaheadAt = now
    const normalize = config.normalize ?? ((text: string) => text.normalize('NFKC').toLowerCase())
    const current = this.getSnapshot().state.cursor.current
    const siblings = current === null || this.#tree.parentOf(current) === null ? this.#tree.roots.ids : this.#tree.childrenOf(this.#tree.parentOf(current) as ID)?.ids ?? []
    if (siblings.length === 0) return true
    // One letter moves on to the next match; a longer query keeps the current item while it still matches.
    const start = current === null ? 0 : siblings.indexOf(current) + (this.#typeaheadBuffer === typed ? 1 : 0)
    const query = normalize(this.#typeaheadBuffer)
    for (let offset = 0; offset < siblings.length; offset += 1) { const id = siblings[(start + offset) % siblings.length] as ID; if (normalize(config.textValue(id)).startsWith(query)) { this.handleEvent({ type: 'focus', id }); break } }
    return true
  }
}

let nextMenuControlID = 0

function toMenuEvent(event: KeyboardEvent, kind: MenuKind, direction: ReadingDirection = 'ltr'): Extract<MenuEvent, string> | null {
  if (event.altKey || event.ctrlKey || event.metaKey) return null
  if (event.key === 'Escape') return 'escape'
  if (event.key === 'Home') return 'first'
  if (event.key === 'End') return 'last'
  if (event.key === 'Enter' || event.key === ' ') return 'invoke'
  if (event.key === 'ArrowDown') return kind === 'menubar' || kind === 'navigation-menu' ? 'open-submenu' : 'next'
  if (event.key === 'ArrowUp') return 'previous'
  const horizontal = horizontalArrow(event.key, direction)
  if (horizontal === null) return null
  if (kind === 'menubar' || kind === 'navigation-menu') return horizontal
  return horizontal === 'next' ? 'open-submenu' : 'close-submenu'
}
