import {
  Fragment, computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, provide, shallowRef, watch,
  type Component, type ComputedRef, type PropType, type ShallowRef, type SlotsType, type VNodeChild,
} from 'vue'
import { getToastInputs } from '@sectile/core/toast'
import {
  connectToast, createToastController, isToastCountdownPaused,
  type ToastConfiguration, type ToastConnection, type ToastControlledValues, type ToastController, type ToastEvent, type ToastInput,
  type ToastItem, type ToastPersistentOverflow, type ToastState, type ToastSwipeDirection,
} from '@sectile/dom/toast'
import { HostPortal } from './host-provider.js'
import { keepIDs } from './internal/collection.js'
import { ownedValue, useOwnedControl } from './internal/composite-control.js'
import { useConnectedElement, useItemElement, type ElementRegistry } from './internal/element-connection.js'
import { renderNamedPart } from './internal/part-contract.js'
import { resolvePresenceElement } from './presence/conditional-presence.js'
import { usePresence } from './presence/presence.js'
import { Primitive, type PrimitiveAs } from './primitive.js'

export interface ToastProviderProps {
  /** The toasts, for an owner that takes each change from `update:toasts`. */
  readonly toasts?: readonly ToastInput<string>[]
  /** The toasts that are there at first, for a provider that keeps the list itself. */
  readonly defaultToasts?: readonly ToastInput<string>[]
  /** How long a toast stays that names no duration, or `null` to keep it until it is dismissed. Default 5000. */
  readonly defaultDurationMs?: number | null
  /** The most toasts shown at a time. A new one beyond it removes the oldest visible toast that has a duration. */
  readonly maxVisible?: number
  /** Which toast leaves when no visible one has a duration. Default `oldest`; with `newest` the new toast is not shown. */
  readonly persistentOverflow?: ToastPersistentOverflow
  readonly closeLabel?: string
  readonly hotkey?: readonly string[] | false
  readonly pauseOnWindowBlur?: boolean
  readonly closeOnEscape?: boolean
  readonly swipeDirection?: ToastSwipeDirection
  readonly swipeThreshold?: number
}

interface ToastCommands {
  toast(input: ToastInput<string>): void
  update(id: string, toast: Partial<Omit<ToastInput<string>, 'id'>>): void
  dismiss(id: string): void
  dismissAll(): void
}
export interface ToastProviderSlotProps extends ToastCommands {
  readonly toasts: readonly ToastItem<string>[]
  /** Whether the time of the toasts stands still, as it does while a person is among them. */
  readonly paused: boolean
}
export interface UseToastReturn extends ToastCommands {
  readonly toasts: ComputedRef<readonly ToastItem<string>[]>
  readonly paused: ComputedRef<boolean>
}
export interface ToastPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface ToastPortalProps { readonly to?: string | HTMLElement; readonly disabled?: boolean; readonly defer?: boolean }
export interface ToastRootProps extends ToastPartProps { readonly value: string }
export interface ToastRootSlotProps { readonly toast: ToastItem<string> | null; readonly open: boolean }

interface ToastContext {
  /** The toasts that are there, and the ones among them that still move out. */
  readonly shown: ShallowRef<{ readonly items: readonly ToastItem<string>[]; readonly paused: boolean }>
  readonly active: ShallowRef<ReadonlyMap<string, ToastItem<string>>>
  readonly exiting: ReadonlyMap<string, ToastItem<string>>
  readonly closeLabel: ComputedRef<string>
  readonly swipeDirection: ComputedRef<ToastSwipeDirection>
  readonly commands: ToastCommands
  /** Shows the toasts in a viewport, in the place of the one that showed them before. */
  connect(root: HTMLElement): ToastConnection<string>
  disconnect(connection: ToastConnection<string>): void
  finishExit(id: string): void
}
interface ToastViewportContext { readonly toasts: ElementRegistry; readonly closes: ElementRegistry }
interface ToastRootContext { readonly id: ComputedRef<string>; readonly item: ComputedRef<ToastItem<string> | null> }

const providerKey = Symbol('SectileToastProvider')
const viewportKey = Symbol('SectileToastViewport')
const rootKey = Symbol('SectileToastRoot')

export const ToastProvider = /* @__PURE__ */ defineComponent({
  name: 'SectileToastProvider',
  inheritAttrs: false,
  props: {
    toasts: { type: Array as PropType<readonly ToastInput<string>[]>, default: undefined },
    defaultToasts: { type: Array as PropType<readonly ToastInput<string>[]>, default: () => [] },
    defaultDurationMs: { type: Number as PropType<number | null>, default: 5_000 },
    maxVisible: { type: Number, default: 3 },
    persistentOverflow: { type: String as PropType<ToastPersistentOverflow>, default: 'oldest' },
    closeLabel: { type: String, default: 'Dismiss notification' },
    hotkey: { type: [Array, Boolean] as PropType<readonly string[] | false>, default: () => ['F8'] },
    pauseOnWindowBlur: { type: Boolean, default: true }, closeOnEscape: { type: Boolean, default: true },
    swipeDirection: { type: String as PropType<ToastSwipeDirection>, default: 'right' },
    swipeThreshold: { type: Number, default: 50 },
  },
  emits: { 'update:toasts': (_items: readonly ToastInput<string>[]): boolean => true },
  slots: Object as SlotsType<{ default: (props: ToastProviderSlotProps) => VNodeChild }>,
  setup(props, { emit, slots }) {
    type State = ToastState<string>
    const hotkey = computed<readonly string[] | false>((previous) =>
      props.hotkey === false ? false : keepIDs(previous === false ? undefined : previous, props.hotkey))
    /** What the owner of the list was asked for and has not answered yet. */
    let pending: readonly ToastInput<string>[] | undefined
    const toasts = ownedValue<State, ToastConfiguration, readonly ToastInput<string>[]>({
      name: ['ToastProvider', 'toasts'], initial: props.defaultToasts, read: () => props.toasts,
      tell: (items) => {
        const proposed = getToastInputs(items as readonly ToastItem<string>[])
        if (toasts.controlled) pending = proposed
        emit('update:toasts', proposed)
        control.awaitAnswer()
      },
    })
    let viewport: ToastConnection<string> | undefined
    const control = useOwnedControl<
      State, ToastConfiguration, ToastControlledValues<string>, ToastController<string>, ToastConnection<string>
    >({
      configuration: computed<ToastConfiguration>(() => ({
        defaultDurationMs: props.defaultDurationMs, maxVisible: props.maxVisible, persistentOverflow: props.persistentOverflow,
        hotkey: hotkey.value, pauseOnWindowBlur: props.pauseOnWindowBlur, closeOnEscape: props.closeOnEscape,
        swipeDirection: props.swipeDirection, swipeThreshold: props.swipeThreshold, manageVisibility: false,
      })),
      values: { items: { ...toasts, take: (update) => { pending = undefined; return toasts.take(update) } } },
      create: (options) => createToastController<string>(options),
      connection: () => viewport,
    })

    const exiting = new Map<string, ToastItem<string>>()
    const active = shallowRef<ReadonlyMap<string, ToastItem<string>>>(new Map())
    const shown = shallowRef<ToastContext['shown']['value']>({ items: Object.freeze([]), paused: false })
    let items: readonly ToastItem<string>[] = shown.value.items
    const show = (state: State): void => {
      const paused = isToastCountdownPaused(state)
      if (state.items === items) {
        if (shown.value.paused !== paused) shown.value = { items: shown.value.items, paused }
        return
      }
      const next = new Map(state.items.map((item) => [item.id, item] as const))
      for (const item of items) if (!next.has(item.id) && viewport?.getToastElement(item.id) !== undefined) exiting.set(item.id, item)
      for (const id of next.keys()) exiting.delete(id)
      items = state.items
      active.value = next
      // A toast that moves out keeps its place between the others.
      const ordered: ToastItem<string>[] = []
      let index = 0
      for (const { id } of shown.value.items) {
        const leaving = exiting.get(id)
        if (leaving !== undefined) ordered.push(leaving)
        else if (next.has(id) && index < items.length) ordered.push(items[index++]!)
      }
      shown.value = { items: Object.freeze([...ordered, ...items.slice(index)]), paused }
    }
    show(control.state.value)
    watch(control.state, show, { flush: 'sync' })
    const endExits = (): void => {
      if (exiting.size === 0) return
      exiting.clear()
      shown.value = { ...shown.value, items }
    }

    const receiver: ToastReceiver = {
      receive: (event) => {
        const target = viewport ?? control.controller
        // An owner answers at the next render, so another command until then goes on from what it was asked for.
        if (pending !== undefined) target.syncControlledValues({ items: pending })
        target.handleEvent(event)
      },
    }
    onBeforeUnmount(() => { receiver.receive = undefined })
    const commands = createToastCommands(receiver)
    provide<ToastContext>(providerKey, {
      shown, active, exiting, commands,
      closeLabel: computed(() => props.closeLabel), swipeDirection: computed(() => props.swipeDirection),
      connect: (root) => {
        viewport?.disconnect()
        endExits()
        return viewport = connectToast({ controller: control.controller, root })
      },
      disconnect: (connection) => {
        connection.disconnect()
        if (viewport !== connection) return
        viewport = undefined
        endExits()
      },
      finishExit: (id) => {
        if (exiting.delete(id)) shown.value = { ...shown.value, items: Object.freeze(shown.value.items.filter((item) => item.id !== id)) }
      },
    })
    return (): VNodeChild => h(Fragment as Component, null, slots['default']?.({
      toasts: shown.value.items, paused: shown.value.paused, ...commands,
    }) ?? [])
  },
})

interface ToastReceiver { receive: ((event: ToastEvent<string>) => void) | undefined }

/** An application may keep these for longer than the provider lives, so they hold nothing of it but the receiver. */
function createToastCommands(receiver: ToastReceiver): ToastCommands {
  return {
    toast: (toast) => { receiver.receive?.({ type: 'push', toast }) },
    update: (id, toast) => { receiver.receive?.({ type: 'update', id, toast }) },
    dismiss: (id) => { receiver.receive?.({ type: 'dismiss', id }) },
    dismissAll: () => { receiver.receive?.('dismiss-all') },
  }
}

export function useToast(): UseToastReturn {
  const { shown, commands } = useProvider('useToast')
  return Object.freeze({ toasts: computed(() => shown.value.items), paused: computed(() => shown.value.paused), ...commands })
}

export const ToastPortal = /* @__PURE__ */ defineComponent({
  name: 'SectileToastPortal',
  inheritAttrs: false,
  props: {
    to: { type: [String, Object] as PropType<string | HTMLElement>, default: undefined },
    disabled: { type: Boolean, default: false },
    defer: { type: Boolean, default: false },
  },
  setup(props, { slots }) { useProvider('ToastPortal'); return (): VNodeChild => h(HostPortal as Component, props, slots) },
})

export const ToastViewport = /* @__PURE__ */ defineComponent({
  name: 'SectileToastViewport', inheritAttrs: false,
  props: {
    label: { type: String, default: 'Notifications' },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'section' }, asChild: { type: Boolean, default: false },
  },
  setup(props, { attrs, slots }) {
    const provider = useProvider('ToastViewport')
    const connected = useConnectedElement((root) => {
      const connection = provider.connect(root)
      return {
        connection,
        // An element that takes the place of the viewport takes over the focus that was in it.
        focusCurrent: (options?: FocusOptions) => { root.focus(options) },
        disconnect: () => { provider.disconnect(connection) },
      }
    })
    provide<ToastViewportContext>(viewportKey, {
      toasts: connected.registry(({ connection }, element, id) => { connection.setToastAttributes(element, id) },
        ({ connection }, element, id) => { connection.releaseToast(element, id) }),
      closes: connected.registry(({ connection }, element, id) => {
        if (element instanceof HTMLButtonElement) connection.setCloseButtonAttributes(element, id)
      }, ({ connection }, element, id) => {
        if (element instanceof HTMLButtonElement) connection.releaseCloseButton(element, id)
      }),
    })
    // The region owns the live announcement; its list keeps item semantics because `region` is not allowed on `ol`.
    // An `asChild` viewport supplies its own element, so its slot provides the list markup.
    const list = (): VNodeChild => h('ol', { 'data-scope': 'toast', 'data-part': 'list' }, slots['default']?.())
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: connected.setElement, tabindex: -1,
      role: 'region', 'aria-label': props.label, 'aria-live': 'polite',
      'data-scope': 'toast', 'data-part': 'viewport', 'data-paused': String(provider.shown.value.paused),
    }), props.asChild ? slots : { default: list })
  },
})

export const ToastRoot = /* @__PURE__ */ defineComponent({
  name: 'SectileToastRoot', inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'li' }, asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: ToastRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const provider = useProvider('ToastRoot'), viewport = useViewport('ToastRoot')
    const id = computed(() => props.value)
    const item = computed(() => {
      const current = provider.active.value.get(id.value)
      if (current !== undefined) return current
      void provider.shown.value
      return provider.exiting.get(id.value) ?? null
    })
    const open = computed(() => provider.active.value.has(id.value))
    const element = shallowRef<HTMLElement>(), present = usePresence(open, element)
    const register = useItemElement(() => id.value, viewport.toasts)
    const setElement = (node: unknown): void => {
      element.value = resolvePresenceElement(node)
      register(node)
    }
    watch([open, present], ([active, rendered]) => {
      if (!active && !rendered) provider.finishExit(id.value)
    }, { flush: 'post' })
    provide<ToastRootContext>(rootKey, { id, item })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: setElement, hidden: !present.value,
      ...(!open.value && present.value ? { inert: true, 'aria-hidden': 'true' } : {}),
      'data-scope': 'toast', 'data-part': 'root', 'data-state': open.value ? 'open' : 'closed',
      'data-swipe-direction': provider.swipeDirection.value, 'data-kind': item.value?.kind,
    }), { default: () => slots['default']?.({ toast: item.value, open: open.value }) })
  },
})

export const ToastTitle = /* @__PURE__ */ toastTextPart('SectileToastTitle', 'title')
export const ToastDescription = /* @__PURE__ */ toastTextPart('SectileToastDescription', 'description')
export const ToastClose = /* @__PURE__ */ defineComponent({
  name: 'SectileToastClose', inheritAttrs: false,
  props: {
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false },
  },
  setup(props, { attrs, slots }) {
    const provider = useProvider('ToastClose'), root = useToastRoot('ToastClose')
    const elementRef = useItemElement(() => root.id.value, useViewport('ToastClose').closes)
    return (): VNodeChild => renderNamedPart(props, mergeProps(attrs, {
      elementRef, type: props.as === 'button' ? 'button' : undefined, 'data-scope': 'toast', 'data-part': 'close',
    }), slots, () => provider.closeLabel.value)
  },
})

function toastTextPart(name: string, part: 'title' | 'description') {
  return defineComponent({
    name, inheritAttrs: false,
    props: {
      as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: part === 'title' ? 'h2' : 'p' },
      asChild: { type: Boolean, default: false },
    },
    setup(props, { attrs, slots }) {
      const root = useToastRoot(name)
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, 'data-scope': 'toast', 'data-part': part,
      }), { default: () => slots['default']?.() ?? root.item.value?.[part] })
    },
  })
}

function useProvider(part: string): ToastContext {
  const context = inject<ToastContext>(providerKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside ToastProvider.`)
  return context
}

function useViewport(part: string): ToastViewportContext {
  const context = inject<ToastViewportContext>(viewportKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside ToastViewport.`)
  return context
}

function useToastRoot(part: string): ToastRootContext {
  const context = inject<ToastRootContext>(rootKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside ToastRoot.`)
  return context
}
