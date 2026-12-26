import {
  createPopupTriggerGroup, type PopoverHover, type PopupOpenChangeRequestHandler, type PopupTriggerGroup,
  type PopupTriggerMethod, type PopupTriggerTarget, type PopupTriggerTimingOptions,
} from '@sectile/dom/popover'
import type { AnchorElement } from '@sectile/dom/position'
import { onScopeDispose, readonly, shallowRef, watch, type Ref } from 'vue'
import { anchorElementOf } from '../internal/anchor-element.js'

export interface PopupTriggerBinding {
  /** Template ref for the trigger element or a component that renders it. */
  readonly ref: (element: unknown) => void
  /** A popover trigger renders closed; once mounted the trigger group projects these attributes. */
  readonly 'aria-haspopup'?: 'dialog'
  readonly 'aria-expanded'?: 'false'
}

export interface UsePopupTriggersReturn<Value> {
  /** Open state of the shared popup; bind it to the popup root's `open`. */
  readonly open: Readonly<Ref<boolean>>
  /** The most recent target, retained while the popup closes. Its element anchors the popup. */
  readonly active: Readonly<Ref<PopupTriggerTarget<Value> | undefined>>
  /** How the last open or close was requested. */
  readonly method: Readonly<Ref<PopupTriggerMethod | undefined>>
  /** Bindings for the trigger of one value. Each value names one trigger. */
  trigger(value: Value): PopupTriggerBinding
  /** Template ref for the popup content; it supplies the ID the triggers reference. */
  readonly content: (element: unknown) => void
  close(): void
  /** Whether an event started inside a trigger, such as an outside interaction that should not close the popup. */
  contains(event: Event): boolean
}

export interface PopupTriggerTiming {
  readonly openDelay?: number
  readonly closeDelay?: number
}

function element(value: unknown): AnchorElement | undefined {
  return anchorElementOf(value) ?? anchorElementOf((value as { $el?: unknown } | null)?.$el)
}

export interface PopupTriggersOptions {
  readonly open?: Ref<boolean>
  readonly timing?: () => PopupTriggerTiming
  readonly hover?: () => PopoverHover | undefined
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
}

export function usePopupTriggers<Value>(kind: 'popover' | 'tooltip', options: PopupTriggersOptions = {}): UsePopupTriggersReturn<Value> {
  const { timing = (): PopupTriggerTiming => ({}), hover = () => undefined, onOpenChangeRequest, open = shallowRef(false) } = options
  const active = shallowRef<PopupTriggerTarget<Value>>()
  const method = shallowRef<PopupTriggerMethod>()
  const triggers = new Map<Value, { binding: PopupTriggerBinding; element?: AnchorElement; unbind?: () => void }>()
  const presentTiming = (): PopupTriggerTimingOptions => {
    const { openDelay, closeDelay } = timing(), resting = hover()
    return {
      ...(openDelay === undefined ? {} : { openDelay }),
      ...(closeDelay === undefined ? {} : { closeDelay }),
      ...(resting === undefined ? {} : { hover: resting }),
    }
  }
  const group: PopupTriggerGroup<Value> = createPopupTriggerGroup<Value>({
    kind,
    ...presentTiming(),
    ...(onOpenChangeRequest === undefined ? {} : { onOpenChangeRequest }),
    onOpenChange(value, _target, requested) {
      method.value = requested
      open.value = value
      active.value = group.getActive()
    },
  })

  const project = (): void => { group.sync(open.value); active.value = group.getActive() }
  project()
  watch(open, project, { flush: 'sync' })
  watch([() => timing().openDelay, () => timing().closeDelay, hover], () => { group.syncTiming(presentTiming()) })
  onScopeDispose(() => { group.disconnect() })

  return {
    open: readonly(open),
    active: readonly(active) as Readonly<Ref<PopupTriggerTarget<Value> | undefined>>,
    method: readonly(method),
    trigger(value) {
      const existing = triggers.get(value)
      if (existing) return existing.binding
      const entry: { binding: PopupTriggerBinding; element?: AnchorElement; unbind?: () => void } = {
        binding: Object.freeze({
          ref: (instance: unknown) => {
            const next = element(instance)
            if (next === entry.element) return
            entry.unbind?.(); delete entry.unbind
            if (next === undefined) { delete entry.element; triggers.delete(value); active.value = group.getActive(); return }
            entry.element = next
            // The owner may keep a binding while its element leaves and comes back.
            if (!triggers.has(value)) triggers.set(value, entry)
            entry.unbind = group.register(next, value)
            active.value = group.getActive()
          },
          // Server and first render output; the values never change, so Vue does not patch over the group.
          ...(kind === 'popover' ? { 'aria-haspopup': 'dialog', 'aria-expanded': 'false' } as const : {}),
        }),
      }
      triggers.set(value, entry)
      return entry.binding
    },
    content(instance) { group.setContent(element(instance) as HTMLElement | undefined) },
    close() {
      open.value = false
    },
    contains: (event) => group.contains(event),
  }
}
