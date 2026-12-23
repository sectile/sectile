/** The availability of a control that is part of the page: it follows its host and holds no layer of its own. */
import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type ComputedRef, type ShallowRef } from 'vue'
import { provideHostActive, useHostActive, useHostLayerParent } from '../host-provider.js'

interface InlineConnection {
  getActive(): boolean
  suspend(): void
  resume(): void
}

export interface InlineLifecycle {
  readonly active: Readonly<ShallowRef<boolean>>
  readonly availability: ComputedRef<boolean>
  /** Reads whether the connection became inactive by itself. */
  update(): void
  /** Runs `connect` now, or once the host is available again. */
  reconnect(): void
  /** Has the next resumption make a new connection. */
  invalidate(): void
}

export function useInlineLifecycle<Connection extends InlineConnection>(options: {
  readonly connection: ShallowRef<Connection | undefined>
  /** Replaces the connection. */
  readonly connect: () => void
  readonly refresh: () => void
}): InlineLifecycle {
  const host = useHostActive()
  const parent = useHostLayerParent()
  const availability = computed(() => host.value && (parent?.available.value ?? true))
  const active = shallowRef(availability.value)
  let dirty = false, mounted = false, disposed = false
  provideHostActive(active)

  const update = (): void => { if (options.connection.value?.getActive() === false) active.value = false }
  const suspend = (): void => {
    const current = options.connection.value
    try { current?.suspend() }
    finally { if (!current || !current.getActive()) active.value = false }
  }
  /** Leaves the control inactive after a failure, and keeps that failure. */
  const attempt = (work: () => void): void => {
    try {
      work()
      update()
    } catch (error) {
      dirty = true
      try { suspend() } catch { /* Preserve the initiating failure. */ }
      throw error
    }
  }
  const reconnect = (): void => {
    if (disposed) return
    if (!availability.value) { dirty = true; return }
    dirty = false
    attempt(() => {
      options.connect()
      active.value = options.connection.value?.getActive() ?? availability.value
    })
  }
  onMounted(() => { mounted = true })
  onBeforeUnmount(() => { disposed = true; mounted = false })
  watch(host, (next) => { if (!next && !disposed) suspend() }, { flush: 'sync' })
  watch(availability, (next) => {
    if (!mounted || disposed) return
    const current = options.connection.value
    if (!next) suspend()
    else if (dirty || current === undefined) reconnect()
    else attempt(() => {
      current.resume()
      active.value = current.getActive()
      options.refresh()
    })
  }, { flush: 'post' })
  return { active, availability, update, reconnect, invalidate: () => { dirty = true } }
}
