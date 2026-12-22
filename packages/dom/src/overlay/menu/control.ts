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
import { setInteractionAttributes } from '../../interaction/interaction.attributes.js'
import { horizontalArrow, type ReadingDirection } from '../../interaction/keyboard.js'
import { createDOMLayerBinding, type DOMLayerBinding, type DOMLayerBindingOptions, type DOMLayerReparentErrorCode, type DOMLayerPresentationListener, type DOMLayerPresentationSubscription } from '../layer/binding.js'
import type { PositionOptions, PositionRect } from '../../position.js'
import { createPosition, manualPositionConnection, snapshotPositionRect, type PositionConnection } from '../position/position.connection.js'
import { isFocusReturnTarget, restoreOutsideFocus } from '../focus.js'
import { OpenChangeCause, type PopupOpenChangeHandler } from '../open-change.js'
export type { LayerCloseReason,PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler } from '../open-change.js'
import { createHiddenBinding, type HiddenBinding } from '../../interaction/visibility.js'
import { DOMCompositeFocusEntry } from '../../composite/focus-entry.js'
import { captureSurfaceMoveFocus, restoreSurfaceMoveFocus, type SurfaceMoveFocus } from '../surface-move.js'

export type MenuKind = 'menu' | 'menubar' | 'navigation-menu' | 'menu-button'
export interface MenuTypeaheadOptions<ID extends StableID> { readonly textValue: (id: ID) => string; readonly timeout?: number; readonly now?: () => number; readonly normalize?: (text: string) => string }
interface MenuControlBaseOptions<ID extends StableID> {
  readonly root: HTMLElement
  readonly layerHost?: DOMLayerBindingOptions['layerHost']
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
  readonly onInvoke?: (id: ID) => void
  readonly onUpdate?: () => void
}
type MenuDefinition<ID extends StableID> =
  | { readonly items: readonly TreeNodeInput<ID>[]; readonly model?: never }
  | { readonly model: MenuModel<ID>; readonly items?: never }
export type MenuConstructionErrorCode = CoreErrorCode | 'dom.menu-definition-ambiguous'
export type MenuControlOptions<ID extends StableID> = MenuControlBaseOptions<ID> & MenuDefinition<ID>
export type MenuHostOptions<ID extends StableID, Omitted extends keyof MenuControlBaseOptions<ID> = 'kind'> = Omit<MenuControlBaseOptions<ID>, Omitted> & MenuDefinition<ID>
type MenuControlPositionOptions = PositionOptions & {
  readonly position?: boolean; readonly triggerMode?: 'context-menu'; readonly anchorRect?: PositionRect | undefined; readonly opening?: ContextMenuOpenOptions
  /** The popup surface around the menu element: it is shown, layered and positioned. Omit when the menu element is its own surface. */
  readonly surface?: HTMLElement
}
type ResolvedMenuControlOptions<ID extends StableID> = MenuControlOptions<ID> & Omit<MenuControlPositionOptions, 'anchorRect' | 'opening'> & {
  readonly manageVisibility?: boolean
}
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
  handleEvent(event: MenuEvent<ID>): boolean
  refresh(parentID?: ID | null): void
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
  return Object.freeze({
    role: navigation ? undefined : 'menuitem',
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

export interface MenuItemRegistration { readonly disabled?: boolean }
type SyncOpen<ID extends StableID> = (open: boolean, focusOpening: boolean) => Result<RevisionSnapshot<MenuState<ID>>>

export function createMenuControl<ID extends StableID>(options: MenuControlOptions<ID> & MenuControlPositionOptions & { readonly triggerMode: 'context-menu' }): Result<ContextMenuControl<ID>, MenuConstructionErrorCode>
export function createMenuControl<ID extends StableID>(options: MenuControlOptions<ID> & MenuControlPositionOptions): Result<MenuControl<ID>, MenuConstructionErrorCode>
export function createMenuControl<ID extends StableID>({ anchorRect, opening, ...options }: MenuControlOptions<ID> & MenuControlPositionOptions): Result<MenuControl<ID>, MenuConstructionErrorCode> {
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
  const runtime = createControlledComponentController<MenuState<ID>, MenuEvent<ID>, MenuCommand<ID>, boolean>({
    controlled: openControlled,
    initial: tryCreateMenuState(model.value.tree, initialOpen, initialOpen ? options.defaultHighlightedValue ?? null : null, initialOpen ? options.defaultOpenPath ?? [] : []),
    reducer: (state, event) => applyMenuEvent(model.value.tree, state, event, policies),
    create: (requestedOpen, proposed) => {
      const open = options.kind === 'menu-button' ? requestedOpen : true
      const reference = open && !proposed.open ? pendingOpenState ?? proposed : proposed
      const result = tryCreateMenuState(model.value.tree, open, open ? reference.cursor.current : null, open ? reference.openPath : [])
      // Keep the canonical opening proposal until the owner accepts or rejects it.
      if (result.ok) pendingOpenState = !open && proposed.open ? proposed : undefined
      return result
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
  return okResult(new DOMMenuControl(options as ResolvedMenuControlOptions<ID>, model.value.tree, runtime.value, policies, itemDisabled, syncOpen, anchorRect, opening, cause))
}

class DOMMenuControl<ID extends StableID> implements MenuControl<ID> {
  readonly #options: ResolvedMenuControlOptions<ID>; readonly #tree: Tree<ID>; readonly #runtime: ControlledComponentController<MenuState<ID>, MenuEvent<ID>, MenuCommand<ID>, boolean>; readonly #policies: MenuPolicies<ID>; readonly #elements = new Map<ID, HTMLElement>(); readonly #elementOwners = new WeakMap<HTMLElement, ID>(); readonly #submenus = new Map<ID, HTMLElement>(); readonly #submenuOwners = new WeakMap<HTMLElement, ID>()
  readonly #surface: HTMLElement
  readonly #rootVisibility: HiddenBinding | undefined; readonly #submenuVisibility = new Map<ID, HiddenBinding>(); readonly #submenuIDs = new Map<ID, { readonly element: HTMLElement; readonly previous: string | null; readonly applied: string }>(); readonly #submenuControlIDs = new Map<ID, { readonly previous: string | null; applied: string }>()
  readonly #focusEntry: DOMCompositeFocusEntry<ID>
  #nextSubmenuID = 0
  #pendingFocus: ID | undefined
  #moveFocus: SurfaceMoveFocus | undefined
  #restoreRequested: { readonly target: HTMLElement | undefined } | undefined
  #allowTriggerRestore = true
  #projectedState: MenuState<ID> | undefined
  readonly #keydown: (event: KeyboardEvent) => void; readonly #click: (event: MouseEvent) => void; readonly #triggerClick: (event: MouseEvent) => void; readonly #instanceID: string; readonly #layer: DOMLayerBinding | undefined; readonly #popupPosition: PositionConnection | undefined; readonly #submenuPositions = new Map<ID, PositionConnection>()
  readonly #triggerKeydown: (event: KeyboardEvent) => void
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
  readonly #cause: OpenChangeCause
  public constructor(options: ResolvedMenuControlOptions<ID>, tree: Tree<ID>, runtime: ControlledComponentController<MenuState<ID>, MenuEvent<ID>, MenuCommand<ID>, boolean>, policies: MenuPolicies<ID>, itemDisabled: Set<ID>, syncOpen: SyncOpen<ID>, anchorRect: PositionRect | undefined, opening: ContextMenuOpenOptions | undefined, cause: OpenChangeCause) {
    this.#cause = cause
    this.#options = options; this.#tree = tree; this.#runtime = runtime; this.#policies = policies; this.#itemDisabled = itemDisabled; this.#syncOpen = syncOpen
    this.#initialAnchorRect = anchorRect
    this.#contextOpening = opening === undefined ? undefined : snapshotContextOpening(opening)
    const order = tree.preorder()
    this.#focusEntry = new DOMCompositeFocusEntry({
      mode: 'item', root: options.root, current: runtime.getSnapshot().state.cursor.current,
      rank: (id) => order.indexOf(id),
    })
    const surface = options.surface ?? options.root
    this.#surface = surface
    this.#rootVisibility = options.manageVisibility === false || options.kind !== 'menu-button' ? undefined : createHiddenBinding(surface)
    setInteractionAttributes(options.root, options); if (options.trigger !== undefined && options.triggerMode !== 'context-menu') setInteractionAttributes(options.trigger, options, true)
    this.#instanceID = options.baseID ?? String(nextMenuControlID += 1)
    this.#layer = options.kind === 'menu-button' && options.trigger !== undefined ? createDOMLayerBinding({ surface, owner: options.trigger, dismissOnInteractOutside: true, readOpen: () => this.getSnapshot().state.open, close: (reason) => this.#cause.runLayerClose(reason, () => {
      if (reason === 'escape') this.handleEvent('escape'); else this.#withoutTriggerRestore('close-popup')
    }),
      ...(options.layerHost === undefined ? {} : { layerHost: options.layerHost }),
      presentation: { suspend: () => this.#suspendResources(), resume: () => this.#resumeResources() },
    }) : undefined
    this.#popupPosition = options.kind === 'menu-button' && options.trigger !== undefined
      ? options.position === false
        ? manualPositionConnection
        : createPosition({
          root: surface,
          reference: options.trigger,
          anchorRect: runtime.getSnapshot().state.open ? this.getAnchorRect() : this.#initialAnchorRect,
          onPositioned: () => this.#focusPending(),
          ...(options.side === undefined ? {} : { side: options.side }),
          ...(options.align === undefined ? {} : { align: options.align }),
          ...(options.sideOffset === undefined ? {} : { sideOffset: options.sideOffset }),
          ...(options.collisionPadding === undefined ? {} : { collisionPadding: options.collisionPadding }),
          ...(options.collisionBoundary === undefined ? {} : { collisionBoundary: options.collisionBoundary }),
          ...(options.avoidCollisions === undefined ? {} : { avoidCollisions: options.avoidCollisions }),
          ...(options.flip === undefined ? {} : { flip: options.flip }),
          ...(options.shift === undefined ? {} : { shift: options.shift }),
          ...(options.hideWhenDetached === undefined ? {} : { hideWhenDetached: options.hideWhenDetached }),
          ...(options.strategy === undefined ? {} : { strategy: options.strategy }),
          ...(options.tracking === undefined ? {} : { tracking: options.tracking }),
        })
      : undefined
    const keydown = (event: KeyboardEvent): void => {
      if (!this.getActive() || event.defaultPrevented) return
      let kind = options.kind
      // Browser focus is input; Core remains the owner of the accepted cursor.
      const before = this.getSnapshot().state
      if (event.key === 'Escape' && (event.isComposing || !before.open || (kind !== 'menu-button' && before.openPath.length === 0))) return
      const target = this.#findItemTarget(event)
      if (target !== undefined && target !== before.cursor.current && !this.handleEvent({ type: 'focus', id: target })) return
      if (!this.getActive()) return
      if (event.key === 'Escape' && this.#layer?.hasEscapeInput(event)) return
      if (kind === 'menubar' || kind === 'navigation-menu') {
        const current = this.getSnapshot().state.cursor.current
        if (current !== null && this.#tree.parentOf(current) !== null) kind = 'menu'
      }
      if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
        this.#withoutTriggerRestore('close-popup')
        return
      }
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
      if (this.#handleTypeahead(event)) { event.preventDefault(); return }
      let semantic = toMenuEvent(event, kind, options.direction)
      const current = this.getSnapshot().state.cursor.current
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
      if (!this.getActive() || event.defaultPrevented) return
      if (this.getSnapshot().state.open) { this.handleEvent('close-popup'); return }
      const trigger = this.#options.trigger
      const pointer = event.detail > 0
      if (pointer && trigger !== undefined) this.#pointerOpenFocus = trigger.ownerDocument?.activeElement
      if (!this.handleEvent(pointer ? { type: 'open-popup', focus: false } : 'open-popup')) this.#pointerOpenFocus = undefined
      this.#focusPointerOpener()
    }
    const triggerContextMenu = options.triggerMode === 'context-menu' ? (event: MouseEvent): void => {
      if (!this.getActive() || options.disabled === true || event.defaultPrevented) return
      event.preventDefault()
      // Keyboard-generated contextmenu events have no pointer coordinates.
      const rect = event.button === 0 && event.clientX === 0 && event.clientY === 0
        ? undefined : { x: event.clientX, y: event.clientY, width: 0, height: 0 }
      this.#openContext(rect === undefined ? {} : { anchorRect: rect })
    } : undefined
    const triggerKeydown = (event: KeyboardEvent): void => {
      if (!this.getActive() || options.disabled === true || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      this.#pointerOpenFocus = undefined
      if (options.triggerMode === 'context-menu') {
        if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
        event.preventDefault()
        if (!event.repeat) this.#openContext({})
        return
      }
      if (event.key === 'Tab' && this.getSnapshot().state.open) {
        this.#withoutTriggerRestore('close-popup')
        return
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      event.preventDefault()
      this.handleEvent('open-popup')
      // A controlled owner may refuse opening. Do not move its closed cursor.
      if (this.getSnapshot().state.open) this.handleEvent(event.key === 'ArrowUp' ? 'last' : 'first')
    }
    // Keyboard activation reports a click without a pointer detail, and a keyboard context menu without coordinates.
    const clickMethod = (event: MouseEvent) => event.detail > 0 ? 'pointer' as const : 'keyboard' as const
    this.#keydown = (event) => { this.#cause.run('keyboard', undefined, () => { keydown(event) }) }
    this.#click = (event) => { this.#cause.run(clickMethod(event), undefined, () => { click(event) }) }
    this.#triggerClick = (event) => { this.#cause.run(clickMethod(event), undefined, () => { triggerClick(event) }) }
    this.#triggerContextMenu = triggerContextMenu === undefined ? undefined : (event) => {
      const keyboard = event.button === 0 && event.clientX === 0 && event.clientY === 0
      this.#cause.run(keyboard ? 'keyboard' : 'pointer', undefined, () => { triggerContextMenu(event) })
    }
    this.#triggerKeydown = (event) => { this.#cause.run('keyboard', undefined, () => { triggerKeydown(event) }) }
    this.#bindNative(); this.#refresh()
  }
  public getActive(): boolean { return this.#active && !this.#disconnected && (this.#layer?.getActive() ?? true) }
  public getLayerOrder(): number | null { return this.#layer?.getLayerOrder() ?? null }
  public subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription {
    return this.#layer?.subscribeLayerPresentation(listener) ?? failResult('transition-rejection', 'dom.layer-inactive', 'Inline menu has no popup presentation.')
  }
  public syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode> {
    return this.#layer?.syncLayerParent(parent) ?? failResult('transition-rejection', 'dom.layer-parent-inactive', 'Inline menu has no popup presentation.')
  }
  public suspend(): void {
    if (!this.getActive()) return
    if (this.#layer !== undefined) this.#layer.suspend(); else this.#suspendResources()
  }
  public resume(): void {
    if (this.#disconnected || this.getActive()) return
    if (this.#layer !== undefined) this.#layer.resume()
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
    if (open) this.#restoreRequested = undefined
    const result = this.#syncOpen(open, focusOpening)
    if (result.ok) {
      if (replaceOpening) {
        this.#contextOpening = nextOpening
        this.#initialAnchorRect = undefined
      }
      if (!open) { this.#pendingFocus = undefined; this.#pointerOpenFocus = undefined }
      if (focusOpening) this.#pendingFocus = result.value.state.cursor.current ?? undefined
      this.#projectTransition(); this.#options.onUpdate?.()
      this.#focusPointerOpener()
    }
    return result
  }
  public setItemAttributes(element: HTMLElement | undefined, id: ID, attributes?: MenuItemRegistration): void {
    if (this.#disconnected) return
    if (!this.#tree.has(id)) return
    const current = this.#elements.get(id)
    const disabled = element !== undefined && attributes?.disabled === true
    if (current === element && this.#itemDisabled.has(id) === disabled) return
    if (disabled) this.#itemDisabled.add(id); else this.#itemDisabled.delete(id)
    if (current === element && element !== undefined) {
      // Only the item's own availability changed: re-project it without releasing the binding.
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
    this.#moveFocus = this.getActive() && this.getSnapshot().state.open
      ? captureSurfaceMoveFocus(this.#surface, this.getSnapshot().revision) : undefined
  }
  public completeMove(restoreFocus = true): void {
    const held = this.#moveFocus; this.#moveFocus = undefined
    // The move removed the surface from the document, which hid its top-layer popover.
    if (this.getActive()) this.#layer?.repaintTopLayer()
    if (!restoreFocus || !this.getActive() || !this.getSnapshot().state.open) return
    if (held && held.scope !== this.#surface.getRootNode()) return
    this.#updatePositions()
    if (this.getActive() && this.getSnapshot().state.open) restoreSurfaceMoveFocus(this.#surface, held, this.getSnapshot().revision)
  }
  public handleEvent(event: MenuEvent<ID>): boolean {
    return this.#cause.run(undefined, event === 'invoke' ? 'select' : event === 'escape' ? 'escape' : undefined, () => this.#dispatch(event))
  }
  #dispatch(event: MenuEvent<ID>): boolean {
    if (typeof event === 'string' || event.type !== 'open-popup' || event.focus !== false) this.#pointerOpenFocus = undefined
    this.#restoreRequested = undefined
    const restoreTarget = this.#contextOpening?.restoreFocusTarget
    const before = this.getSnapshot().state, result = this.#runtime.handle(event)
    if (!result.ok) return false
    this.#projectTransition()
    for (const effect of result.commands) {
      if (!this.getActive()) continue
      if (effect.type === 'invoke') this.#options.onInvoke?.(effect.id)
      if (effect.type === 'focus') { this.#pendingFocus = effect.id; this.#focusPending() }
      if (effect.type === 'restore-focus') {
        this.#pendingFocus = undefined
        if (this.#options.kind === 'menu-button') {
          if (this.#allowTriggerRestore) this.#restoreRequested = { target: restoreTarget }
          this.#restoreTrigger()
          continue
        }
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
    if (parentID === null) this.#popupPosition?.update()
    else this.#submenuPositions.get(parentID)?.update()
    this.#focusPending()
  }
  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    let failed = false, failure: unknown
    const drain = (operation: () => void): void => { try { operation() } catch (error) { if (!failed) { failed = true; failure = error } } }
    drain(() => { if (this.#layer !== undefined) this.#layer.disconnect(); else this.#suspendResources() })
    drain(() => this.#rootVisibility?.disconnect())
    drain(() => this.#pausedRootVisibility?.disconnect()); this.#pausedRootVisibility = undefined
    for (const [parentID, submenu] of [...this.#submenus]) drain(() => this.#releaseSubmenu(parentID, submenu))
    for (const position of this.#submenuPositions.values()) drain(() => position.disconnect())
    this.#submenuPositions.clear()
    this.#unbindNative()
    this.#pendingFocus = undefined
    this.#restoreRequested = undefined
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
    this.#options.root.addEventListener('keydown', this.#keydown)
    this.#options.root.addEventListener('click', this.#click)
    if (this.#triggerContextMenu === undefined) this.#options.trigger?.addEventListener('click', this.#triggerClick)
    else this.#options.trigger?.addEventListener('contextmenu', this.#triggerContextMenu)
    this.#options.trigger?.addEventListener('keydown', this.#triggerKeydown)
  }
  #unbindNative(): void {
    this.#options.root.removeEventListener('keydown', this.#keydown)
    this.#options.root.removeEventListener('click', this.#click)
    this.#options.trigger?.removeEventListener('click', this.#triggerClick)
    if (this.#triggerContextMenu !== undefined) this.#options.trigger?.removeEventListener('contextmenu', this.#triggerContextMenu)
    this.#options.trigger?.removeEventListener('keydown', this.#triggerKeydown)
  }
  #openContext(opening: ContextMenuOpenOptions): boolean {
    const wasOpen = this.getSnapshot().state.open
    this.#contextOpening = snapshotContextOpening(opening)
    this.#initialAnchorRect = undefined
    if (wasOpen) this.#popupPosition?.syncAnchorRect(this.#contextOpening.anchorRect)
    if (!this.handleEvent('open-popup')) { this.#contextOpening = undefined; return false }
    if (wasOpen && this.getActive()) {
      const current = this.getSnapshot().state
      // Reinvocation requests focus, not a different cursor or submenu path.
      if (current.open) { this.#pendingFocus = current.cursor.current ?? undefined; this.#focusPending() }
    }
    return true
  }
  #suspendResources(): void {
    this.#active = false; this.#pendingFocus = undefined; this.#restoreRequested = undefined; this.#moveFocus = undefined
    this.#pointerOpenFocus = undefined
    this.#typeaheadBuffer = ''; this.#lastTypeaheadAt = Number.NEGATIVE_INFINITY
    this.#unbindNative()
    let failed = false, failure: unknown
    const drain = (operation: () => void): void => { try { operation() } catch (error) { if (!failed) { failed = true; failure = error } } }
    drain(() => this.#popupPosition?.disconnect())
    for (const position of this.#submenuPositions.values()) drain(() => position.disconnect())
    if (!this.#disconnected) {
      drain(() => this.#rootVisibility?.setHidden(true))
      if (this.#rootVisibility === undefined && this.#options.manageVisibility !== false) {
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
      kind: this.#options.kind, branch, expanded: state.openPath[depth] === id,
      disabled: this.#policies.disabled?.(id) === true, current: false, currentAvailable: false, fallback: false,
    })
    const role = attributes['role']
    // Navigation does not replace the native control owner's role, e.g. a
    // disabled Anchor without href. Remove only this menu owner's role.
    if (role !== undefined) element.setAttribute('role', String(role))
    else if (element.getAttribute('role') === 'menuitem') element.removeAttribute('role')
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
      if (this.#options.triggerMode !== 'context-menu') this.#options.trigger?.setAttribute('aria-expanded', String(state.open))
      else if (state.open) this.#popupPosition?.syncAnchorRect(this.getAnchorRect())
      else { this.#contextOpening = undefined; this.#initialAnchorRect = undefined }
      this.#restoreTrigger()
      this.#layer?.sync()
      if (this.getActive()) this.#popupPosition?.update()
    }
    // Finish attribute publication before positioning can synchronously deliver focus.
    if (this.getActive()) {
      for (let index = shared; index < before.length; index += 1) this.#submenuPositions.get(before[index] as ID)?.update()
      for (let index = shared; index < after.length; index += 1) this.#submenuPositions.get(after[index] as ID)?.update()
    }
    this.#focusPending()
  }
  #projectBranch(id: ID, open: boolean): void {
    this.#elements.get(id)?.setAttribute('aria-expanded', String(open))
    this.#submenuVisibility.get(id)?.setHidden(!this.getActive() || !open)
  }
  #withoutTriggerRestore(event: MenuEvent<ID>): boolean {
    const previous = this.#allowTriggerRestore
    this.#allowTriggerRestore = false
    try { return this.handleEvent(event) }
    finally { this.#allowTriggerRestore = previous }
  }
  #restoreTrigger(): void {
    const request = this.#restoreRequested
    if (request === undefined || !this.getActive() || this.getSnapshot().state.open) return
    this.#restoreRequested = undefined
    const { trigger } = this.#options, surface = this.#surface, document = surface.ownerDocument
    const active = document?.activeElement
    if (active && active !== document.body && active !== trigger && !surface.contains(active)) return
    restoreOutsideFocus(surface, request.target, trigger)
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
    this.#layer?.sync()
    this.#updatePositions()
    this.#focusPending()
  }
  #updatePositions(): void {
    if (!this.getActive()) return
    this.#popupPosition?.update()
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
    if (surface === undefined || root.hidden || root.inert || root.style?.visibility === 'hidden'
      || surface.hidden || surface.inert || surface.style?.visibility === 'hidden') return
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
    const position = createPosition({
      root: submenu,
      reference: anchor,
      onPositioned: () => this.#focusPending(),
      side: opensFromMenubar ? 'bottom' : this.#options.direction === 'rtl' ? 'left' : 'right',
      align: opensFromMenubar && this.#options.direction === 'rtl' ? 'end' : 'start',
    })
    this.#submenuPositions.set(parentID, position)
  }
  #handleTypeahead(event: KeyboardEvent): boolean {
    const config = this.#options.typeahead
    if (config === undefined || event.altKey || event.ctrlKey || event.metaKey || event.key.length !== 1) return false
    const now = config.now?.() ?? Date.now(); const timeout = config.timeout ?? 500
    this.#typeaheadBuffer = now - this.#lastTypeaheadAt > timeout ? event.key : `${this.#typeaheadBuffer}${event.key}`; this.#lastTypeaheadAt = now
    const normalize = config.normalize ?? ((text: string) => text.normalize('NFKC').toLowerCase())
    const current = this.getSnapshot().state.cursor.current
    const siblings = current === null || this.#tree.parentOf(current) === null ? this.#tree.roots.ids : this.#tree.childrenOf(this.#tree.parentOf(current) as ID)?.ids ?? []
    if (siblings.length === 0) return true
    const start = current === null ? 0 : ((siblings.indexOf(current) + 1) % siblings.length)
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
