/** The menus that open from a control: one shared overlay root around the menu items of `internal/menu-context`. */
import {
  Fragment, defineComponent, h, inject, mergeProps, onBeforeUnmount, provide, watch,
  type Component, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import { getMenuRootAttributes, readMenuOpenIntent, type MenuOpenIntent } from '@sectile/dom/menu'
import { tryCreateMenuButton, type MenuButtonConnection, type MenuButtonOptions } from '@sectile/dom/menu-button'
import { tryCreateContextMenu, type ContextMenuConnection, type ContextMenuOpenOptions, type ContextMenuOptions } from '@sectile/dom/context-menu'
import type { AnchoredPositionOptions, AnchorHiddenPolicy } from '@sectile/dom/popover'
import type { LayerCloseReason, PopupEventCause, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '@sectile/dom/dialog'
import { okResult, type Result } from '@sectile/core/result'
import { Primitive, type PrimitiveAs } from '../primitive.js'
import { positionProps, positionSources } from '../internal/position-options.js'
import {
  menuModelProps, menuPartProps, useMenuModel, type MenuModelOwner, type MenuModelProps, type MenuRootSlotProps,
} from '../internal/menu-context.js'
import {
  overlayTriggerAttributes, useOverlayContent, useOverlayRoot,
  type OverlayContext, type OverlayRootEmit, type OverlayRootProps, type PopupConnection, type PopupFactoryOptions,
} from './overlay-root.js'

export type { LayerCloseReason, PopupOpenChangeRequestDetails }

export interface MenuButtonRootProps extends MenuModelProps, Omit<AnchoredPositionOptions, 'arrowPadding'> {
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly position?: boolean
  /** Default true. */
  readonly closeOnEscape?: boolean
  /** Default true. */
  readonly closeOnInteractOutside?: boolean
  /** Default true. Tab out of the menu moves on in the order of the page. */
  readonly closeOnFocusLeave?: boolean
}
export interface ContextMenuRootProps extends MenuButtonRootProps {
  /** Supply with accepted open state. Null discards a pending invocation. */
  readonly opening?: ContextMenuOpenOptions | null
}
export interface MenuButtonRootExpose {
  /**
   * Asks the menu to close; `openChangeRequest` reports `reason`, which defaults to `'programmatic'` and then cannot be
   * cancelled.
   */
  requestClose(reason?: LayerCloseReason): void
}
export interface ContextMenuRootExpose extends MenuButtonRootExpose {
  openAt(opening: ContextMenuOpenOptions): boolean
}
export type MenuButtonOpenChangeRequestHandler = PopupOpenChangeRequestHandler
export type ContextMenuOpenChangeRequestHandler = PopupOpenChangeRequestHandler

type PopupMenuKind = 'menu-button' | 'context-menu'
type Connection = MenuButtonConnection<string> | ContextMenuConnection<string>
type PopupMenuOptions = MenuButtonOptions<string> & Pick<ContextMenuOptions<string>, 'opening'>

// The connection resolves placement defaults, so an unset prop stays unset.
const menuButtonProps = {
  ...menuModelProps,
  open: { type: Boolean, default: undefined },
  defaultOpen: { type: Boolean, default: false },
  position: { type: Boolean, default: undefined },
  side: { ...positionProps.side, default: undefined },
  align: { ...positionProps.align, default: undefined },
  sideOffset: positionProps.sideOffset,
  collisionPadding: { ...positionProps.collisionPadding, default: undefined },
  collisionBoundary: positionProps.collisionBoundary,
  avoidCollisions: { type: Boolean, default: undefined },
  flip: positionProps.flip,
  shift: positionProps.shift,
  strategy: { ...positionProps.strategy, default: undefined },
  tracking: { ...positionProps.tracking, default: undefined },
  whenAnchorHidden: { type: String as PropType<AnchorHiddenPolicy>, default: undefined },
  closeOnEscape: { type: Boolean, default: true },
  closeOnInteractOutside: { type: Boolean, default: true },
  closeOnFocusLeave: { type: Boolean, default: true },
} as const
const contextMenuProps = {
  ...menuButtonProps,
  opening: { type: Object as PropType<ContextMenuOpenOptions | null>, default: undefined },
} as const
const menuEmits = {
  openChangeRequest: (_details: PopupOpenChangeRequestDetails): boolean => true,
  'update:open': (_open: boolean): boolean => true,
  afterClose: (): boolean => true,
  invoke: (_value: string): boolean => true,
}

interface PopupMenuContext {
  readonly menu: MenuModelOwner
  readonly overlay: OverlayContext
  readonly triggerID: string
  /** Opens from a trigger event while no connection listens, as for content that mounts only when it opens. */
  openFromTrigger(event: Event): void
}
const contextKey = Symbol('SectilePopupMenuRoot')

function usePopupMenu(part: string): PopupMenuContext {
  const root = inject<PopupMenuContext>(contextKey)
  if (root === undefined) throw new TypeError(`${part} must be used inside a menu root.`)
  return root
}

const families = { 'menu-button': 'MenuButton', 'context-menu': 'ContextMenu' } as const

/** `construct` arrives as a value so that one menu does not carry the other's connection. */
function createPopupMenuRoot<Props extends typeof menuButtonProps | typeof contextMenuProps, Code extends string>(
  kind: PopupMenuKind,
  rootProps: Props,
  construct: (options: PopupMenuOptions) => Result<Connection, Code>,
) {
  const family = families[kind]
  return defineComponent({
    name: `Sectile${family}Root`,
    inheritAttrs: false,
    props: rootProps,
    emits: menuEmits,
    slots: Object as SlotsType<{ default: (props: MenuRootSlotProps) => VNodeChild }>,
    setup(rawProps, { emit, expose, slots }) {
      const props = rawProps as unknown as OverlayRootProps & ContextMenuRootProps
      let owner: Connection | undefined
      // The opening a new connection takes over: the one its predecessor held, or the one supplied with `open`.
      let opening = props.open === true ? props.opening ?? undefined : undefined
      // What a trigger asked for while there was no connection; the one its opening creates carries it out.
      let intent: { readonly focus: MenuOpenIntent['focus']; readonly focused: Element | null } | undefined
      const propose = (focus: MenuOpenIntent['focus'], cause: PopupEventCause, next?: ContextMenuOpenOptions): boolean => {
        const previous = { intent, opening }
        intent = { focus, focused: document.activeElement }
        opening = next
        if (overlay.proposeOpen(cause)) return true
        ;({ intent, opening } = previous)
        return false
      }
      // A caller may still hold the trigger of a released root.
      let unmounted = false
      onBeforeUnmount(() => { unmounted = true })
      const openFromTrigger = (event: Event): void => {
        if (unmounted || owner !== undefined || props.disabled || !overlay.context.active.value) return
        const next = readMenuOpenIntent(event, kind)
        if (next === null) return
        if (event.type !== 'click') event.preventDefault()
        if (overlay.context.open.value) {
          if (event.type === 'click') overlay.context.deactivateTrigger(event)
          return
        }
        if (kind === 'context-menu' && (event as KeyboardEvent).repeat) return
        const { focus, inputMethod, anchorRect } = next
        propose(focus, { inputMethod, event, ...(event.currentTarget instanceof HTMLElement ? { trigger: event.currentTarget } : {}) },
          kind === 'context-menu' ? anchorRect === undefined ? {} : { anchorRect } : undefined)
      }
      const carryOut = (connection: Connection, trigger: HTMLElement): void => {
        const pending = intent
        intent = undefined
        if (pending === undefined || !connection.getSnapshot().state.open) return
        if (pending.focus !== 'trigger') connection.handleEvent(pending.focus)
        // Some browsers leave a clicked button unfocused, and the menu keys start from it.
        else if (trigger.ownerDocument.activeElement === pending.focused) trigger.focus()
      }
      const create = (options: PopupFactoryOptions): PopupConnection | undefined => {
        // Menus have no anchor event of their own.
        const { trigger, list, onAnchorPositioned: _, ...popup } = options
        if (trigger === undefined) return undefined
        if (list === undefined) throw new TypeError(`${family}Content requires a ${family}List around its items.`)
        const connection = menu.connect(popup.root, (base) => construct({
          ...popup, ...base, trigger, list,
          ...(opening === undefined ? {} : { opening }),
          onInvoke: (id) => { emit('invoke', id) },
          // A connection also reports its own release, which says nothing about the root.
          onUpdate: () => { if (owner !== undefined) { menu.publish(); options.onUpdate() } },
        }))
        owner = connection
        opening = undefined
        carryOut(connection, trigger)
        return {
          getActive: () => connection.getActive(),
          suspend: () => { connection.suspend() },
          resume: () => { connection.resume() },
          getSnapshot: () => connection.getSnapshot(),
          getLayerOrder: () => connection.getLayerOrder(),
          subscribeLayerPresentation: (listener) => connection.subscribeLayerPresentation(listener),
          completeLayerExit: (generation) => connection.completeLayerExit(generation),
          syncLayerHost: (host) => connection.syncLayerHost(host),
          syncLayerParent: (parent) => connection.syncLayerParent(parent),
          syncDismissal: (dismissal) => connection.syncDismissal(dismissal),
          syncControlledValue: (open) => syncOpen(connection, open),
          handleEvent: (event, cause) => {
            const closes = event === 'close' || (event === 'toggle' && connection.getSnapshot().state.open)
            return connection.handleEvent(closes ? 'close-popup' : 'open-popup', cause)
          },
          // Presence changes only this surface's geometry and focus readiness, not every item.
          refresh: () => { connection.refresh(null) },
          prepareMove: () => { connection.prepareMove() },
          completeMove: (restoreFocus) => { connection.completeMove(restoreFocus) },
          disconnect: () => {
            opening = 'getOpening' in connection ? connection.getOpening() : undefined
            owner = undefined
            menu.release()
            connection.disconnect()
          },
        }
      }
      const syncOpen = (connection: Connection, open: boolean): Result<unknown> => {
        const result = 'getOpening' in connection ? connection.syncControlledValue(open, props.opening) : connection.syncControlledValue(open)
        return result.ok ? okResult(undefined) : result
      }
      const overlay = useOverlayRoot({
        scope: kind, triggerMode: 'click', positioned: true, list: true, create,
        ...(kind === 'context-menu' ? { defaultStrategy: 'fixed' as const } : {}),
      }, props, emit as unknown as OverlayRootEmit)
      const menu = useMenuModel(props, {
        kind, active: overlay.context.active,
        open: () => overlay.context.open.value,
        presentation: () => overlay.context.presentation.value,
      })
      const requestClose = overlay.requestClose
      expose(kind === 'context-menu' ? {
        requestClose,
        openAt: (next: ContextMenuOpenOptions): boolean => {
          if (owner !== undefined) return 'openAt' in owner && owner.openAt(next)
          // The connection validates it; the copy keeps the values it was asked with.
          return props.open === undefined
            && propose('first', { inputMethod: 'programmatic' }, next.anchorRect === undefined ? next : { ...next, anchorRect: { ...next.anchorRect } })
        },
      } satisfies ContextMenuRootExpose : { requestClose } satisfies MenuButtonRootExpose)
      provide<PopupMenuContext>(contextKey, {
        menu, overlay: overlay.context, openFromTrigger, triggerID: `sectile-menu-${menu.baseID}-trigger`,
      })
      watch(overlay.context.open, (open) => { if (!open) intent = undefined })

      watch([...menu.sources, ...positionSources(props), () => props.whenAnchorHidden], () => {
        menu.project()
        overlay.reconnect()
      })
      if (kind === 'context-menu') {
        watch(() => props.open, (open) => {
          // Without a connection the supplied opening waits for the next one.
          if (owner === undefined) opening = open !== true || props.opening === null ? undefined : props.opening ?? opening
        })
        watch(() => props.opening, (next) => {
          if (next !== null || props.open !== false) return
          opening = intent = undefined
          if (owner !== undefined) syncOpen(owner, false)
        })
      }
      return (): VNodeChild => h(Fragment as Component, null, slots['default']?.(menu.state) ?? [])
    },
  })
}

const MenuButtonRootImplementation = /* @__PURE__ */ createPopupMenuRoot('menu-button', menuButtonProps, tryCreateMenuButton)
export const MenuButtonRoot = MenuButtonRootImplementation as typeof MenuButtonRootImplementation & {
  new(): InstanceType<typeof MenuButtonRootImplementation> & MenuButtonRootExpose
}
const ContextMenuRootImplementation = /* @__PURE__ */ createPopupMenuRoot('context-menu', contextMenuProps, tryCreateContextMenu)
export const ContextMenuRoot = ContextMenuRootImplementation as typeof ContextMenuRootImplementation & {
  new(): InstanceType<typeof ContextMenuRootImplementation> & ContextMenuRootExpose
}

function createPopupMenuTrigger(kind: PopupMenuKind) {
  const part = `${families[kind]}Trigger`
  return defineComponent({
    name: `Sectile${part}`, inheritAttrs: false,
    props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
    slots: Object as SlotsType<{ default: (props: MenuRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const { menu, overlay, triggerID, openFromTrigger } = usePopupMenu(part)
      const listeners = kind === 'context-menu' ? { onContextmenu: openFromTrigger, onKeydown: openFromTrigger }
        : { onClick: openFromTrigger, onKeydown: openFromTrigger }
      return (): VNodeChild => {
        const borrowed = kind === 'context-menu' && props.asChild
        if (borrowed && !overlay.label.value?.trim()) throw new TypeError('ContextMenuRoot requires a nonempty label when its trigger borrows a child.')
        const open = overlay.open.value, disabled = overlay.disabled.value
        return h(Primitive, mergeProps(attrs, {
          as: props.as, asChild: props.asChild,
          elementRef: (node: unknown) => { overlay.registerElement('trigger', node instanceof HTMLElement ? node : undefined) },
          ...listeners,
          // A borrowed child keeps its own purpose; the menu is a second action on it.
          ...(borrowed ? overlayTriggerAttributes(open) : {
            type: props.as === 'button' ? 'button' : undefined, ...(disabled ? { disabled: true } : {}),
            id: triggerID,
            ...overlayTriggerAttributes(open, { haspopup: 'menu', controls: overlay.controls.value }),
            // The context-menu connection leaves its trigger's interaction state to the author.
            'aria-disabled': kind === 'menu-button' && disabled ? 'true' : undefined,
            'data-scope': kind, 'data-part': 'trigger',
          }),
        }), { default: () => slots['default']?.(menu.state) })
      }
    },
  })
}
export const MenuButtonTrigger = /* @__PURE__ */ createPopupMenuTrigger('menu-button')
export const ContextMenuTrigger = /* @__PURE__ */ createPopupMenuTrigger('context-menu')

function createPopupMenuContent(kind: PopupMenuKind) {
  const part = `${families[kind]}Content`
  return defineComponent({
    name: `Sectile${part}`, inheritAttrs: false, props: menuPartProps,
    slots: Object as SlotsType<{ default: (props: MenuRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const { menu, overlay } = usePopupMenu(part)
      const { present, elementRef, attributes } = useOverlayContent(overlay)
      return (): VNodeChild => overlay.unmountOnExit.value && !present.value ? null : h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { elementRef(node) },
        ...attributes(),
      }), { default: () => slots['default']?.(menu.state) })
    },
  })
}
export const MenuButtonContent = /* @__PURE__ */ createPopupMenuContent('menu-button')
export const ContextMenuContent = /* @__PURE__ */ createPopupMenuContent('context-menu')

function createPopupMenuList(kind: PopupMenuKind) {
  const part = `${families[kind]}List`
  return defineComponent({
    name: `Sectile${part}`, inheritAttrs: false, props: menuPartProps,
    slots: Object as SlotsType<{ default: (props: MenuRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const { menu, overlay, triggerID } = usePopupMenu(part)
      return (): VNodeChild => {
        const label = overlay.label.value
        // An absent label stays absent so an authored name survives.
        const { 'aria-label': _label, ...attributes } = getMenuRootAttributes({
          kind: 'menu-button', direction: menu.context.direction.value, disabled: overlay.disabled.value,
        })
        return h(Primitive, mergeProps(attrs, {
          as: props.as, asChild: props.asChild,
          elementRef: (node: unknown) => { overlay.registerElement('list', node instanceof HTMLElement ? node : undefined) },
          ...attributes,
          id: overlay.listID, ...(label === undefined ? {} : { 'aria-label': label }),
          'aria-labelledby': label === undefined ? triggerID : undefined,
          'data-scope': kind, 'data-part': 'list',
        }), { default: () => slots['default']?.(menu.state) })
      }
    },
  })
}
export const MenuButtonList = /* @__PURE__ */ createPopupMenuList('menu-button')
export const ContextMenuList = /* @__PURE__ */ createPopupMenuList('context-menu')
