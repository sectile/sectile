import {
  Fragment,
  defineComponent,
  h,
  inject,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  provide,
  shallowRef,
  type Component,
  type DefineSetupFnComponent,
  type EmitsToProps,
  type PropType,
  type PublicProps,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import type { TooltipGroup } from '@sectile/dom/tooltip'
import type { PopoverHover } from '@sectile/dom/popover'
import { positionProps } from '../internal/position-options.js'
import type { AnchoredPositionOptions, AnchorHiddenPolicy } from '@sectile/dom/popover'
import type { DOMLayerPresentationSnapshot } from '@sectile/dom/dialog'
// Positioned popups say what happens to an unseen anchor instead.
const { hideWhenDetached: _, ...popupPositionProps } = positionProps
import type {
  LayerCloseReason, PopupInputMethod, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler,
} from '@sectile/dom/dialog'
import { Primitive, renderPrimitive, type PrimitiveAs } from '../primitive.js'
import { HostPortal, useHostDirection, type HostPortalProps } from '../host-provider.js'
import { usePresence } from '../presence/presence.js'
import { overlayTriggerAttributes, useOverlayContent, useOverlayRoot, type OverlayContext, type PopupComponentConfig } from './overlay-root.js'
export type { PopupComponentConfig, PopupConnection, PopupFactoryOptions } from './overlay-root.js'

export interface PopupRootSlotProps {
  readonly open: boolean
  readonly disabled: boolean
  readonly inputMethod: PopupInputMethod
  /** Canonical paint generation; absent before DOM admission, including SSR. */
  readonly presentation: DOMLayerPresentationSnapshot | undefined
}
export interface PopupRootExpose {
  /**
   * Asks the popup to close; `openChangeRequest` reports `reason`, which defaults to `'programmatic'` and then
   * cannot be cancelled.
   */
  requestClose(reason?: LayerCloseReason): void
}
export interface PopupRootProps extends AnchoredPositionOptions {
  /** Positioned roots prefer this element over a rendered Anchor or Trigger. */
  readonly anchor?: HTMLElement | null
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly disabled?: boolean
  readonly modal?: boolean
  readonly label?: string
  /** Omit to reference the mounted Description part. */
  readonly describedBy?: string
  readonly initialFocus?: HTMLElement
  readonly autoFocus?: boolean
  readonly restoreFocus?: boolean
  /** Explicit initiating element; null uses the ordinary Trigger fallback. */
  readonly restoreFocusTarget?: HTMLElement | null
  readonly trapFocus?: boolean
  readonly closeOnEscape?: boolean
  readonly closeOnInteractOutside?: boolean
  /** Close once focus moves elsewhere. Acts only while the popup is not modal. */
  readonly closeOnFocusLeave?: boolean
  readonly unmountOnExit?: boolean
  readonly position?: boolean
}
export interface PopupPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export type PopupPortalProps = HostPortalProps

export type PopupRootEmits = { openChangeRequest: [details: PopupOpenChangeRequestDetails]; 'update:open': [open: boolean]; afterClose: [] }
export type PositionedPopupRootEmits = PopupRootEmits & { anchorPositioned: [anchor: HTMLElement] }
type PopupRootSlots = SlotsType<{ default: (props: PopupRootSlotProps) => VNodeChild }>
export type PopupRootComponent<Props extends Record<string, any> = PopupRootProps, Events extends PopupRootEmits = PopupRootEmits> =
  DefineSetupFnComponent<Props, Events, PopupRootSlots> & {
    new(): InstanceType<DefineSetupFnComponent<Props, Events, PopupRootSlots>>
      & PopupRootExpose & { readonly $props: Props & PublicProps & EmitsToProps<Events> }
  }
type PopupPartComponent = DefineSetupFnComponent<PopupPartProps, {}, SlotsType<{ default?: () => VNodeChild }>>
interface PopupComponents<Events extends PopupRootEmits = PopupRootEmits> {
  readonly Root: PopupRootComponent<PopupRootProps, Events>
  readonly Trigger: PopupPartComponent
  readonly Anchor: PopupPartComponent
  readonly Portal: typeof HostPortal
  readonly Overlay: PopupPartComponent
  readonly Handle: PopupPartComponent
  readonly Content: PopupPartComponent
  readonly Title: PopupPartComponent
  readonly Description: PopupPartComponent
  readonly Close: PopupPartComponent
  readonly Arrow: PopupPartComponent
}

export function createPopupComponents(config: PopupComponentConfig & { readonly positioned: true }): PopupComponents<PositionedPopupRootEmits>
export function createPopupComponents(config: PopupComponentConfig): PopupComponents
export function createPopupComponents(config: PopupComponentConfig): PopupComponents | PopupComponents<PositionedPopupRootEmits> {
  const contextKey = Symbol(`Sectile${config.scope}Root`)
  const useRoot = (part: string): OverlayContext => {
    const context = inject<OverlayContext>(contextKey)
    if (context === undefined) throw new TypeError(`${part} must be used inside ${config.scope} Root.`)
    return context
  }
  const primitiveProps = {
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  }
  const buttonProps = {
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' },
    asChild: { type: Boolean, default: false },
  }

  const Root = defineComponent({
    name: `Sectile${pascal(config.scope)}Root`,
    inheritAttrs: false,
    props: {
      openDelay: { type: Number, default: 0 },
      closeDelay: { type: Number, default: 0 },
      group: { type: Object as PropType<TooltipGroup>, default: undefined },
      open: { type: Boolean, default: undefined },
      defaultOpen: { type: Boolean, default: false },
      disabled: { type: Boolean, default: false },
      modal: { type: Boolean, default: config.modal },
      label: { type: String, default: undefined },
      describedBy: { type: String, default: undefined },
      initialFocus: { type: Object as PropType<HTMLElement>, default: undefined },
      restoreFocusTarget: { type: Object as PropType<HTMLElement | null>, default: undefined },
      anchor: { type: Object as PropType<HTMLElement | null>, default: undefined },
      autoFocus: { type: Boolean, default: true },
      restoreFocus: { type: Boolean, default: true },
      // Unset follows the modality.
      trapFocus: { type: Boolean, default: undefined },
      closeOnEscape: { type: Boolean, default: config.closeOnEscape ?? true },
      closeOnInteractOutside: { type: Boolean, default: config.closeOnInteractOutside ?? false },
      closeOnFocusLeave: { type: Boolean, default: false },
      interactOutsideExclusions: { type: Array as PropType<readonly HTMLElement[]>, default: undefined },
      ...popupPositionProps,
      // Unset follows the family.
      whenAnchorHidden: { type: String as PropType<AnchorHiddenPolicy>, default: undefined },
      side: { ...positionProps.side, default: config.defaultSide ?? 'bottom' },
      swipeToDismiss: { type: Boolean, default: true },
      swipeThreshold: { type: Number, default: 80 },
      swipeVelocityThreshold: { type: Number, default: 0.5 },
      arrowPadding: { type: Number, default: 8 },
      unmountOnExit: { type: Boolean, default: false },
      inline: { type: Boolean, default: false },
      hover: { type: Object as PropType<PopoverHover>, default: undefined },
    },
    emits: {
      openChangeRequest: (_details: PopupOpenChangeRequestDetails): boolean => true,
      'update:open': (_open: boolean): boolean => true,
      afterClose: (): boolean => true,
      anchorPositioned: (_anchor: HTMLElement): boolean => true,
    },
    slots: Object as SlotsType<{ default: (props: PopupRootSlotProps) => VNodeChild }>,
    setup(props, { emit, slots, expose }) {
      const overlay = useOverlayRoot(config, props, emit)
      expose({ requestClose: overlay.requestClose } satisfies PopupRootExpose)
      provide<OverlayContext>(contextKey, overlay.context)
      return (): VNodeChild => h(Fragment as Component, null, slots['default']?.(overlay.slotProps() as unknown as PopupRootSlotProps) ?? [])
    },
  })

  const Trigger = defineComponent({
    name: `Sectile${pascal(config.scope)}Trigger`, inheritAttrs: false, props: buttonProps,
    setup(props, { attrs, slots }) {
      const root = useRoot('Trigger')
      return (): VNodeChild => {
        const elementRef = (element: unknown): void => { root.registerElement('trigger', element instanceof HTMLElement ? element : undefined) }
        const attributes = mergeProps(attrs, {
          ...(config.triggerMode === 'click'
            ? { onClick: root.activateTrigger }
            : { onFocus: root.activateTrigger, onBlur: root.deactivateTrigger, onMouseenter: root.activateTrigger, onMouseleave: root.deactivateTrigger }),
          ...(config.role === 'tooltip' && props.asChild ? {} : { type: props.as === 'button' ? 'button' : undefined }),
          // A disabled root disables the trigger; otherwise the caller's or adopted child's own `disabled` stays in effect.
          ...(root.disabled.value ? { disabled: true } : {}),
          ...overlayTriggerAttributes(root.open.value, config.role === 'tooltip' ? undefined
            : { haspopup: root.inline.value ? undefined : 'dialog', controls: root.controls.value }),
          'data-scope': config.scope, 'data-part': 'trigger',
        })
        if (!config.describeTrigger) return h(Primitive, { ...attributes, as: props.as, asChild: props.asChild, elementRef }, slots)
        // Project after adoption merges the caller's child attributes; slots are invoked once.
        return h(Primitive, { asChild: true, elementRef }, { default: () => renderPrimitive(props, attributes, slots, adopted => ({
          ...adopted, 'aria-describedby': config.describeTrigger!(typeof adopted['aria-describedby'] === 'string' ? adopted['aria-describedby'] : undefined,
            root.contentID, root.controls.value !== undefined),
        })) })
      }
    },
  })

  const Content = defineComponent({
    name: `Sectile${pascal(config.scope)}Content`, inheritAttrs: false, props: primitiveProps,
    setup(props, { attrs, slots }) {
      const root = useRoot('Content')
      const direction = useHostDirection()
      const { element, present, elementRef } = useOverlayContent(root)
      return (): VNodeChild => {
        if (root.unmountOnExit.value && !present.value) return null
        const retiring = !root.active.value || (!root.inline.value && !root.open.value && present.value)
        const labelledBy = root.labelledBy.value, describedBy = root.describedBy.value
        return h(Primitive, mergeProps(attrs, {
          as: props.as, asChild: props.asChild,
          elementRef: (candidate: unknown) => { elementRef(candidate) },
          id: root.contentID, role: root.inline.value ? undefined : config.role, hidden: !root.active.value || !present.value, dir: direction.value,
          ...(retiring ? { inert: true, 'aria-hidden': 'true' } : {}),
          'data-placement': root.placement.value,
          style: config.positioned === true && root.position.value
            ? { position: root.strategy.value, ...(element.value === undefined ? { visibility: 'hidden' as const } : {}) }
            : undefined,
          'aria-modal': root.inline.value || config.role === 'tooltip' ? undefined : String(root.modal.value),
          // Without a label, a Title or a Description, what the caller wrote on Content stays in effect.
          ...(config.role === 'tooltip' ? {} : {
            'aria-label': root.inline.value ? undefined : root.label.value,
            ...(root.inline.value || root.label.value !== undefined ? { 'aria-labelledby': undefined }
              : labelledBy === undefined ? {} : { 'aria-labelledby': labelledBy }),
            ...(root.inline.value ? { 'aria-describedby': undefined }
              : describedBy === undefined ? {} : { 'aria-describedby': describedBy }),
          }),
          'data-scope': config.scope, 'data-part': 'content', 'data-state': root.open.value ? 'open' : 'closed',
          'data-input-method': root.inputMethod.value,
          'data-side': config.directional === true ? root.side.value : undefined,
          'data-swipe-direction': config.directional === true ? swipeDirection(root.side.value) : undefined,
        }), slots)
      }
    },
  })

  const Anchor = defineComponent({
    name: `Sectile${pascal(config.scope)}Anchor`, inheritAttrs: false, props: primitiveProps,
    setup(props, { attrs, slots }) {
      const root = useRoot('Anchor')
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild,
        elementRef: (element: unknown) => { root.registerElement('anchor', element instanceof HTMLElement ? element : undefined) },
        'data-scope': config.scope, 'data-part': 'anchor',
      }), slots)
    },
  })

  const Arrow = defineComponent({
    name: `Sectile${pascal(config.scope)}Arrow`, inheritAttrs: false, props: primitiveProps,
    setup(props, { attrs, slots }) {
      const root = useRoot('Arrow')
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild,
        elementRef: (element: unknown) => { root.registerElement('arrow', element instanceof HTMLElement ? element : undefined) },
        'aria-hidden': 'true', 'data-scope': config.scope, 'data-part': 'arrow',
      }), slots)
    },
  })

  const Overlay = defineComponent({
    name: `Sectile${pascal(config.scope)}Overlay`, inheritAttrs: false, props: primitiveProps,
    setup(props, { attrs, slots }) {
      const root = useRoot('Overlay')
      const element = shallowRef<HTMLElement>()
      const present = usePresence(root.open, element, undefined, root.active)
      onBeforeUnmount(root.registerPresence('overlay', present))
      return (): VNodeChild => {
        if (root.unmountOnExit.value && !present.value) return null
        const exiting = !root.open.value && present.value
        return h(Primitive, mergeProps(attrs, {
          as: props.as, asChild: props.asChild, elementRef: (candidate: unknown) => { const node = candidate instanceof HTMLElement ? candidate : undefined; element.value = node; root.registerElement('overlay', node) }, hidden: !root.active.value || !present.value, 'aria-hidden': 'true',
          ...(exiting || !root.active.value ? { inert: true } : {}),
          'data-placement': root.placement.value,
          'data-scope': config.scope, 'data-part': 'overlay', 'data-state': root.open.value ? 'open' : 'closed',
          'data-input-method': root.inputMethod.value,
          'data-side': config.directional === true ? root.side.value : undefined,
          'data-swipe-direction': config.directional === true ? swipeDirection(root.side.value) : undefined,
        }), slots)
      }
    },
  })

  const Handle = defineComponent({
    name: `Sectile${pascal(config.scope)}Handle`, inheritAttrs: false, props: primitiveProps,
    setup(props, { attrs, slots }) {
      const root = useRoot('Handle')
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild,
        elementRef: (candidate: unknown) => { root.registerElement('handle', candidate instanceof HTMLElement ? candidate : undefined) },
        'aria-hidden': 'true', 'data-scope': config.scope, 'data-part': 'handle',
        'data-state': root.open.value ? 'open' : 'closed',
        'data-side': config.directional === true ? root.side.value : undefined,
        'data-swipe-direction': config.directional === true ? swipeDirection(root.side.value) : undefined,
      }), slots)
    },
  })

  const Title = createLabelPart('Title', 'title')
  const Description = createLabelPart('Description', 'description')
  const Close = defineComponent({
    name: `Sectile${pascal(config.scope)}Close`, inheritAttrs: false, props: buttonProps,
    setup(props, { attrs, slots }) {
      const root = useRoot('Close')
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        'data-scope': config.scope, 'data-part': 'close', onClick: root.close,
      }), slots)
    },
  })
  const Portal = HostPortal

  function createLabelPart(name: string, part: 'title' | 'description') {
    return defineComponent({
      name: `Sectile${pascal(config.scope)}${name}`, inheritAttrs: false, props: primitiveProps,
      setup(props, { attrs, slots }) {
        const root = useRoot(name)
        let release: (() => void) | undefined
        onMounted(() => { release = root.registerLabel(part) })
        onBeforeUnmount(() => { release?.() })
        return (): VNodeChild => h(Primitive, mergeProps(attrs, {
          as: props.as, asChild: props.asChild, id: part === 'title' ? root.titleID : root.descriptionID,
          'data-scope': config.scope, 'data-part': part,
        }), slots)
      },
    })
  }

  const parts = {
    Root, Trigger, Anchor, Portal, Overlay, Content, Handle, Title, Description, Close, Arrow,
  } satisfies Record<keyof PopupComponents, Component>
  return Object.freeze(parts) as unknown as PopupComponents
}

export type { LayerCloseReason, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler }

function pascal(value: string): string {
  return value.split('-').map((part) => part[0]?.toUpperCase() + part.slice(1)).join('')
}

function swipeDirection(side: 'top' | 'right' | 'bottom' | 'left'): 'up' | 'right' | 'down' | 'left' {
  return side === 'top' ? 'up' : side === 'bottom' ? 'down' : side
}
