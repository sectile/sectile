/** Parts beside the content of a surface. Each has its own factory, so that a bundler can drop the ones an app leaves out. */
import { defineComponent, h, mergeProps, onBeforeUnmount, shallowRef, type DefineSetupFnComponent, type PropType, type SlotsType, type VNodeChild } from 'vue'
import type { SwipeToDismiss } from '@sectile/dom/placement'
import { Primitive, type PrimitiveAs } from '../primitive.js'
import { usePresence } from '../presence/presence.js'
import type { OverlayContext } from './overlay-root.js'

export interface PopupPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export type PopupPartComponent = DefineSetupFnComponent<PopupPartProps, {}, SlotsType<{ default?: () => VNodeChild }>>
/** Reads the root of a part; undefined where the content is part of the page and has no overlay. */
export type UseOverlayRootPart = (part: string) => OverlayContext | undefined

const partProps = {
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
  asChild: { type: Boolean, default: false },
}
export const buttonPartProps = {
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' },
  asChild: { type: Boolean, default: false },
}

/** The side of a surface that is always at an edge; a sheet gets its own from the connection. */
export function edgeSideAttributes({ side: { value: side } }: OverlayContext): Record<string, string | undefined> {
  return { 'data-side': side, 'data-swipe-direction': side === 'top' ? 'up' : side === 'bottom' ? 'down' : side }
}

/** The backdrop. With `sheetOnly` it renders only while the overlay is a sheet. */
export function createOverlayPart(name: string, useRoot: UseOverlayRootPart, sheetOnly = false): PopupPartComponent {
  return defineComponent({
    name, inheritAttrs: false, props: partProps,
    setup(props, { attrs, slots }) {
      const root = useRoot('Overlay')
      if (root === undefined) return (): VNodeChild => null
      const element = shallowRef<HTMLElement>()
      const present = usePresence(root.shown, element, undefined, root.active)
      onBeforeUnmount(root.registerPresence('overlay', present))
      return (): VNodeChild => {
        if (sheetOnly && !root.sheet.value || root.unmountOnExit.value && !present.value) return null
        const exiting = !root.shown.value && present.value
        return h(Primitive, mergeProps(attrs, {
          as: props.as, asChild: props.asChild,
          elementRef: (candidate: unknown) => {
            element.value = candidate instanceof HTMLElement ? candidate : undefined
            root.registerElement('overlay', element.value)
          },
          hidden: !root.active.value || !present.value, 'aria-hidden': 'true',
          ...(exiting || !root.active.value ? { inert: true } : {}),
          'data-placement': root.placement.value,
          'data-scope': root.scope, 'data-part': 'overlay', 'data-state': root.shown.value ? 'open' : 'closed',
          'data-input-method': root.inputMethod.value,
          ...edgeSideAttributes(root),
        }), slots)
      }
    },
  }) as unknown as PopupPartComponent
}

export function createClosePart(name: string, useRoot: UseOverlayRootPart): PopupPartComponent {
  return defineComponent({
    name, inheritAttrs: false, props: buttonPartProps,
    setup(props, { attrs, slots }) {
      const root = useRoot('Close')
      if (root === undefined) return (): VNodeChild => null
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        'data-scope': root.scope, 'data-part': 'close', onClick: root.close,
      }), slots)
    },
  }) as unknown as PopupPartComponent
}

/** With `swipe` it belongs to a sheet: it renders only there, and a swipe closes that sheet while the part is mounted. */
export function createHandlePart(name: string, useRoot: UseOverlayRootPart, swipe?: () => SwipeToDismiss): PopupPartComponent {
  return defineComponent({
    name, inheritAttrs: false, props: partProps,
    setup(props, { attrs, slots }) {
      const root = useRoot('Handle')
      if (root === undefined) return (): VNodeChild => null
      if (swipe !== undefined) onBeforeUnmount(root.registerSwipe(swipe()))
      return (): VNodeChild => swipe !== undefined && !root.sheet.value ? null : h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild,
        elementRef: (candidate: unknown) => { root.registerElement('handle', candidate instanceof HTMLElement ? candidate : undefined) },
        'aria-hidden': 'true', 'data-scope': root.scope, 'data-part': 'handle',
        'data-state': root.shown.value ? 'open' : 'closed',
        ...edgeSideAttributes(root),
      }), slots)
    },
  }) as unknown as PopupPartComponent
}
