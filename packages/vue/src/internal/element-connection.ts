/** Connects a control to the element that shows it, and gives it the elements of its items. */
import { onBeforeUnmount, onBeforeUpdate, onMounted, onUpdated, shallowRef, watch, type ComputedRef, type ShallowRef } from 'vue'
import { replaceConnection } from '@sectile/dom/connection'
import { holdsFocus } from '@sectile/dom/interaction'
import { useHostActive } from '../host-provider.js'
import { resolvePresenceElement } from '../presence/conditional-presence.js'

interface ElementConnection {
  focusCurrent(options?: FocusOptions): void
  disconnect(): void
}

/**
 * The elements that show one kind of item. They stay known while the control has no connection. What names an item is
 * compared by identity, so an object that names one is the same for as long as the element shows that item.
 */
export interface ElementRegistry<ID = string> {
  readonly register: (element: HTMLElement, id: ID) => void
  readonly release: (element: HTMLElement, id: ID) => void
  /** Gives every element to the connection again, after something changed that the control does not know of. */
  readonly refresh: () => void
}

/** Keeps the elements of one kind of item, and gives them to the connection that is there. */
export function createElementRegistry<Connection, ID = string>(
  current: () => Connection | undefined,
  bind: (connection: Connection, element: HTMLElement, id: ID) => void,
  free: (connection: Connection, element: HTMLElement, id: ID) => void,
): ElementRegistry<ID> {
  const elements = new Map<HTMLElement, ID>()
  return {
    refresh: () => {
      const connection = current()
      if (connection !== undefined) for (const [element, id] of elements) bind(connection, element, id)
    },
    register: (element, id) => {
      elements.set(element, id)
      const connection = current()
      if (connection !== undefined) bind(connection, element, id)
    },
    release: (element, id) => {
      if (elements.get(element) !== id) return
      elements.delete(element)
      const connection = current()
      if (connection !== undefined) free(connection, element, id)
    },
  }
}

/** What a component gives to the one that renders it. */
export interface ElementHandle {
  readonly element: HTMLElement | null
  /** Moves the focus to where the person is in the control. */
  focus(options?: FocusOptions): void
}

export interface ConnectedElements<Connection> {
  /** False while the component is kept alive without being shown. It has no connection then. */
  readonly active: ComputedRef<boolean>
  current(): Connection | undefined
  /** Puts a new connection in the place of the present one, for a control that was made again or that shows another element. */
  reconnect(): void
  registry<ID = string>(
    bind: (connection: Connection, element: HTMLElement, id: ID) => void,
    free: (connection: Connection, element: HTMLElement, id: ID) => void,
  ): ElementRegistry<ID>
}

/** Keeps a connection while the component shows all elements that `read` waits for, and none without them. */
export function useConnectedElements<Connection extends Pick<ElementConnection, 'disconnect'>, Elements>(
  read: () => Elements | undefined, connect: (elements: Elements) => Connection | undefined,
): ConnectedElements<Connection> {
  const active = useHostActive()
  const registries: (() => void)[] = []
  let connection: Connection | undefined, alive = true, mounted = false
  const reconnect = (): void => replaceConnection(() => {
    connection?.disconnect()
    connection = undefined
    const elements = alive && mounted && active.value ? read() : undefined
    if (elements === undefined) return
    connection = connect(elements)
    for (const refresh of registries) refresh()
  })
  onMounted(() => { mounted = true; reconnect() })
  watch([active, read], reconnect, { flush: 'sync' })
  onBeforeUnmount(() => { alive = false; reconnect() })
  return {
    active, reconnect,
    current: () => connection,
    registry: (bind, free) => {
      const registry = createElementRegistry(() => connection, bind, free)
      registries.push(registry.refresh)
      return registry
    },
  }
}

/** Brings the focus back to an element that is rendered as another one, since it belongs to the control all the same. */
export function useKeptFocus(element: Readonly<ShallowRef<HTMLElement | undefined>>, focus: () => void): void {
  let left: HTMLElement | undefined
  onBeforeUpdate(() => { left = element.value !== undefined && holdsFocus(element.value) ? element.value : undefined })
  onUpdated(() => {
    if (left !== undefined && left !== element.value) focus()
    left = undefined
  })
}

export interface ConnectedElement<Connection> extends ConnectedElements<Connection> {
  readonly handle: ElementHandle
  readonly element: Readonly<ShallowRef<HTMLElement | undefined>>
  readonly setElement: (node: unknown) => void
}

export function useConnectedElement<Connection extends ElementConnection>(
  connect: (root: HTMLElement) => Connection | undefined,
): ConnectedElement<Connection> {
  const element = shallowRef<HTMLElement>()
  const connected = useConnectedElements(() => element.value, connect), { current } = connected
  useKeptFocus(element, () => { current()?.focusCurrent() })
  onBeforeUnmount(() => { element.value = undefined })
  return {
    ...connected, element,
    handle: {
      get element() { return element.value ?? null },
      focus: (options) => { current()?.focusCurrent(options) },
    },
    setElement: (node) => { element.value = resolvePresenceElement(node) },
  }
}

/** Follows the element of a rendered item, and lets go of it once it shows another item or nothing. */
export function useItemElement<ID = string>(
  id: () => ID, { register, release }: Pick<ElementRegistry<ID>, 'register' | 'release'>,
): (node: unknown) => void {
  let element: HTMLElement | undefined, shown: ID | undefined
  const leave = (): void => {
    if (element !== undefined && shown !== undefined) release(element, shown)
    element = shown = undefined
  }
  onBeforeUnmount(leave)
  return (node) => {
    const next = resolvePresenceElement(node)
    if (next !== element || id() !== shown) leave()
    if (next === undefined) return
    element = next
    shown = id()
    register(next, shown)
  }
}
