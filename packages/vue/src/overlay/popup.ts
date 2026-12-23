import {
  Fragment,
  defineComponent,
  h,
  inject,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  provide,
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
import type {
  LayerCloseReason, PopupInputMethod, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler,
} from '@sectile/dom/dialog'
import { Primitive, renderPrimitive, type PrimitiveAs } from '../primitive.js'
import { HostPortal, type HostPortalProps } from '../host-provider.js'
import { overlayTriggerAttributes, useOverlayContent, useOverlayRoot, type OverlayContext, type PopupComponentConfig } from './overlay-root.js'
import type { SheetRootProps, SheetRootSlotProps } from './sheet.js'
import { buttonPartProps, createClosePart, createOverlayPart, edgeSideAttributes, type PopupPartComponent } from './surface-parts.js'
export type { PopupPartProps } from './surface-parts.js'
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
/** For a popup that can also be presented as a sheet. */
export interface SwitchingPopupRootProps extends PopupRootProps, SheetRootProps {}
export interface SwitchingPopupRootSlotProps extends PopupRootSlotProps, SheetRootSlotProps {}
export type PopupPortalProps = HostPortalProps

export type PopupRootEmits = { openChangeRequest: [details: PopupOpenChangeRequestDetails]; 'update:open': [open: boolean]; afterClose: [] }
export type PositionedPopupRootEmits = PopupRootEmits & { anchorPositioned: [anchor: HTMLElement] }
type PopupRootSlots<SlotProps> = SlotsType<{ default: (props: SlotProps) => VNodeChild }>
export type PopupRootComponent<
  Props extends Record<string, any> = PopupRootProps, Events extends PopupRootEmits = PopupRootEmits, SlotProps = PopupRootSlotProps,
> =
  DefineSetupFnComponent<Props, Events, PopupRootSlots<SlotProps>> & {
    new(): InstanceType<DefineSetupFnComponent<Props, Events, PopupRootSlots<SlotProps>>>
      & PopupRootExpose & { readonly $props: Props & PublicProps & EmitsToProps<Events> }
  }
interface PopupComponents<Events extends PopupRootEmits = PopupRootEmits> {
  readonly Root: PopupRootComponent<PopupRootProps, Events>
  readonly Trigger: PopupPartComponent
  readonly Anchor: PopupPartComponent
  readonly Portal: typeof HostPortal
  readonly Overlay: PopupPartComponent
  readonly Content: PopupPartComponent
  readonly Title: PopupPartComponent
  readonly Description: PopupPartComponent
  readonly Close: PopupPartComponent
  readonly Arrow: PopupPartComponent
  /** For a part with its own factory; throws outside the Root. */
  useRoot(part: string): OverlayContext
}

export function createPopupComponents(config: PopupComponentConfig & { readonly positioned: true }): PopupComponents<PositionedPopupRootEmits>
export function createPopupComponents(config: PopupComponentConfig): PopupComponents
export function createPopupComponents(config: PopupComponentConfig): PopupComponents | PopupComponents<PositionedPopupRootEmits> {
  const parts = createPopupParts(config)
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
      ...positionProps,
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
      ...(config.sheet === undefined ? {} : { sheet: Boolean }) as { sheet: BooleanConstructor },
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
      parts.provideRoot(overlay.context)
      return (): VNodeChild => h(Fragment as Component, null, slots['default']?.(overlay.slotProps() as unknown as PopupRootSlotProps) ?? [])
    },
  })
  const { provideRoot: _, ...components } = parts
  return Object.freeze({ Root, ...components }) as unknown as PopupComponents
}

export interface PopupParts extends Omit<PopupComponents, 'Root'> {
  /** Call in the setup of the Root the parts belong to. */
  provideRoot(context: OverlayContext): void
}

/** The parts without a Root, for a family whose Root does more than open and close. */
export function createPopupParts(config: PopupComponentConfig): PopupParts {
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

  const Trigger = defineComponent({
    name: `Sectile${pascal(config.scope)}Trigger`, inheritAttrs: false, props: buttonPartProps,
    setup(props, { attrs, slots }) {
      const root = useRoot('Trigger')
      // The DOM connection follows the pointer; these serve a tooltip whose content is not mounted yet.
      const enter = (event: PointerEvent): void => { if (event.pointerType !== 'touch') root.activateTrigger(event) }
      const leave = (event: PointerEvent): void => { if (event.pointerType !== 'touch') root.deactivateTrigger(event) }
      return (): VNodeChild => {
        const elementRef = (element: unknown): void => { root.registerElement('trigger', element instanceof HTMLElement ? element : undefined) }
        const attributes = mergeProps(attrs, {
          ...(config.triggerMode === 'click'
            ? { onClick: root.activateTrigger }
            : { onFocus: root.activateTrigger, onBlur: root.deactivateTrigger, onPointerenter: enter, onPointerleave: leave }),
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
      const { present, elementRef, attributes } = useOverlayContent(root)
      return (): VNodeChild => {
        if (root.unmountOnExit.value && !present.value) return null
        const labelledBy = root.labelledBy.value, describedBy = root.describedBy.value
        return h(Primitive, mergeProps(attrs, {
          as: props.as, asChild: props.asChild,
          elementRef: (candidate: unknown) => { elementRef(candidate) },
          role: root.inline.value ? undefined : config.role, ...attributes(),
          'aria-modal': root.inline.value || config.role === 'tooltip' ? undefined : String(root.modal.value),
          // Without a label, a Title or a Description, what the caller wrote on Content stays in effect.
          ...(config.role === 'tooltip' ? {} : {
            'aria-label': root.inline.value ? undefined : root.label.value,
            ...(root.inline.value || root.label.value !== undefined ? { 'aria-labelledby': undefined }
              : labelledBy === undefined ? {} : { 'aria-labelledby': labelledBy }),
            ...(root.inline.value ? { 'aria-describedby': undefined }
              : describedBy === undefined ? {} : { 'aria-describedby': describedBy }),
          }),
          ...edgeSideAttributes(root),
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
        // A sheet points at nothing.
        ...(root.sheet.value ? { hidden: true } : {}),
        'aria-hidden': 'true', 'data-scope': config.scope, 'data-part': 'arrow',
      }), slots)
    },
  })

  const Overlay = createOverlayPart(`Sectile${pascal(config.scope)}Overlay`, useRoot, config.positioned === true)
  const Title = createLabelPart('Title', 'title')
  const Description = createLabelPart('Description', 'description')
  const Close = createClosePart(`Sectile${pascal(config.scope)}Close`, useRoot)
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

  return {
    provideRoot: (context: OverlayContext) => { provide(contextKey, context) },
    useRoot, Trigger, Anchor, Portal, Overlay, Content, Title, Description, Close, Arrow,
  } satisfies Record<keyof PopupParts, unknown> as unknown as PopupParts
}

export type { LayerCloseReason, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler }

function pascal(value: string): string {
  return value.split('-').map((part) => part[0]?.toUpperCase() + part.slice(1)).join('')
}
