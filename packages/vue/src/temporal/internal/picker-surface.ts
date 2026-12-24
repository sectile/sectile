/**
 * Where a picker shows its calendar. The picker owns the value, the inputs and what a connection is made from; its
 * surface decides when there is a connection and what the calendar is mounted in. This one is part of the page.
 */
import { onBeforeUnmount, onMounted, shallowRef, watch, type Ref, type ShallowRef } from 'vue'
import { replaceConnection } from '@sectile/dom/connection'
import type { LayerCloseReason } from '@sectile/dom/temporal/date-picker'
import type { Result } from '@sectile/core/result'
import { provideHostLayerParent } from '../../host-provider.js'
import { useEditHold } from '../../internal/edit-hold.js'
import { useInlineLifecycle } from '../../internal/inline-lifecycle.js'
import { useNextTickTask } from '../../internal/scheduled-task.js'
import type { OverlayContext } from '../../overlay/overlay-root.js'
import type { PickerCapabilityConnection } from '../temporal.capability.js'

export interface PickerSurfaceFamily {
  readonly scope: string
  readonly disabled: () => boolean
  /** Runs as soon as a change is taken over, before the connection it replaces goes. A failure keeps that connection. */
  prepare(): void
  /** Reads what the next connection takes over from this one. */
  retire(connection: PickerCapabilityConnection): void
  /** Adds the options of its surface; undefined while a needed part is not mounted. */
  connect(options: Readonly<Record<string, unknown>>): PickerCapabilityConnection | undefined
  syncOpen(connection: PickerCapabilityConnection, open: boolean): Result<unknown, string>
  /** Takes over what the connection now holds. */
  publish(connection: PickerCapabilityConnection): void
}

export type PickerSurfacePart = 'anchor' | 'content' | 'grid' | 'trigger'

export interface PickerContentBinding {
  /** False while the content is not rendered. */
  rendered(): boolean
  readonly elementRef: (node: HTMLElement | undefined) => void
  /** Read while rendering. */
  attributes(): Record<string, unknown>
}

export interface PickerSurface {
  readonly active: Readonly<ShallowRef<boolean>>
  readonly open: Readonly<Ref<boolean>>
  /** Absent for a calendar that is part of the page. */
  readonly overlay?: OverlayContext
  connection(): PickerCapabilityConnection | undefined
  /** Whether the overlay root passes on a controlled open state. */
  attached(): boolean
  /** Whether a new connection is due that reads the current options. */
  stale(): boolean
  /** Replaces the connection for options it cannot take over, once no input is being edited. */
  rebuild(): void
  /** As `rebuild`, for an input that came, went or changed. */
  rebindInputs(): void
  setEditing(editing: boolean): void
  /** Drops the connection, runs `restore`, and connects again with this open state. */
  reset(open: boolean, restore: () => void): void
  register(part: PickerSurfacePart, element: HTMLElement | undefined): void
  /** Call during the setup of the Content part. */
  useContent(): PickerContentBinding
  /** Opens or closes from a trigger that no connection listens to. */
  toggle(event: MouseEvent): void
  requestClose(reason?: LayerCloseReason): void
}

export function useInlinePicker(family: PickerSurfaceFamily): PickerSurface {
  const connection = shallowRef<PickerCapabilityConnection>()
  const open = shallowRef(true)
  let content: HTMLElement | undefined, grid: HTMLElement | undefined
  const release = (): void => {
    const current = connection.value
    // Releasing it can publish a last snapshot, which says nothing about the picker.
    connection.value = undefined
    current?.disconnect()
  }
  const lifecycle = useInlineLifecycle({
    connection,
    connect: () => replaceConnection(() => {
      family.prepare()
      if (connection.value !== undefined) family.retire(connection.value)
      release()
      const next = family.connect({
        // A grid without a content part is a surface of its own, inside whatever its owner drew around it.
        ...(grid === undefined ? {} : { root: content ?? grid, grid }),
        onUpdate: () => {
          if (connection.value === undefined) return
          family.publish(connection.value)
          lifecycle.update()
        },
      })
      connection.value = next
      if (next !== undefined) family.publish(next)
    }),
    refresh: () => { if (connection.value !== undefined) family.publish(connection.value) },
  })
  const hold = useEditHold(lifecycle.reconnect)
  const parts = useNextTickTask(hold.request)
  let mounted = false
  onMounted(() => { mounted = true; lifecycle.reconnect() })
  onBeforeUnmount(() => { mounted = false; release() })
  watch(lifecycle.active, (active) => { if (!active && hold.end()) lifecycle.invalidate() }, { flush: 'sync' })
  return {
    active: lifecycle.active, open,
    connection: () => connection.value,
    attached: () => false,
    stale: () => false,
    rebuild: hold.request,
    rebindInputs: () => { if (mounted) parts.schedule() },
    setEditing: hold.set,
    reset: (_open, restore) => {
      hold.end()
      release()
      restore()
      lifecycle.reconnect()
    },
    register: (part, element) => {
      if (part === 'content') content = element
      else if (part === 'grid') grid = element
      else return
      if (mounted) parts.schedule()
    },
    useContent: () => {
      const element = shallowRef<HTMLElement>()
      provideHostLayerParent({ element, open, inline: open, presentation: shallowRef(), active: lifecycle.active })
      return {
        rendered: () => true,
        elementRef: (node) => { element.value = node },
        attributes: () => ({
          role: 'group', hidden: !lifecycle.active.value,
          ...(lifecycle.active.value ? {} : { inert: true, 'aria-hidden': 'true' }),
          'data-scope': family.scope, 'data-part': 'content', 'data-state': 'open',
        }),
      }
    },
    toggle: () => {},
    requestClose: () => {},
  }
}
