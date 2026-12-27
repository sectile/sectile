import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  provide,
  shallowRef,
  type ComputedRef,
  type PropType,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import type { AccordionEvent } from '@sectile/core/accordion'
import {
  createAccordionController,
  getAccordionPanelAttributes,
  getAccordionRootAttributes,
  getAccordionTriggerAttributes,
} from '@sectile/dom/accordion'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useHostID } from './host-provider.js'
import { useChoiceControl, useRovingChoice } from './internal/choice-control.js'
import { projectItemMembership } from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import {
  conditionalPresenceProps,
  presenceHidden,
  useConditionalPresence,
  useFoundReveal,
  type ConditionalPresenceProps,
} from './presence/conditional-presence.js'
import type { HiddenValue } from '@sectile/dom/presence'

export type AccordionType = 'single' | 'multiple'
export type AccordionValue = string | readonly string[]

export interface AccordionRootProps {
  readonly items: readonly string[]
  readonly type?: AccordionType
  readonly modelValue?: AccordionValue
  readonly defaultValue?: AccordionValue
  readonly collapsible?: boolean
  readonly disabled?: boolean
  readonly?: boolean
  readonly disabledItems?: readonly string[]
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface AccordionRootSlotProps {
  readonly value: AccordionValue
  readonly disabled: boolean
  readonly: boolean
}

/** A section is disabled through `disabledItems` of the root, which the arrow keys follow as well. */
export interface AccordionItemProps {
  readonly value: string
  readonly disabled?: never
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface AccordionItemSlotProps {
  readonly value: string
  readonly open: boolean
  readonly disabled: boolean
}
/** `present` stays true through an exit transition, so content can unmount once it ends. */
export interface AccordionContentSlotProps extends AccordionItemSlotProps { readonly present: boolean }

export interface AccordionPartProps {
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface AccordionContentProps extends AccordionPartProps, ConditionalPresenceProps {
  /** Close with `hidden="until-found"` so find-in-page can request opening. */
  readonly hiddenUntilFound?: boolean
}

interface AccordionRootContext {
  readonly disabled: ComputedRef<boolean>
  readonly readonly: ComputedRef<boolean>
  readonly disabledItems: ComputedRef<ReadonlySet<string>>
  isOpen(id: string): boolean
  /** Opens a section without going to it. */
  open(id: string): void
  enter(id: string): void
  press(id: string, event: MouseEvent): void
}

interface AccordionItemContext {
  readonly triggerID: string
  readonly panelID: string
  readonly slotProps: ComputedRef<AccordionItemSlotProps>
}

const accordionRootContextKey = Symbol('SectileAccordionRoot')
const accordionItemContextKey = Symbol('SectileAccordionItem')
const parts = Object.freeze({ item: 'data-accordion-id', root: '[data-scope="accordion"][data-part="root"]' } as const)
const accordionHeaderProps = accordionPartProps('h3')
const accordionTriggerProps = accordionPartProps('button')
const accordionContentProps = {
  ...accordionPartProps('div'),
  ...conditionalPresenceProps,
  hiddenUntilFound: { type: Boolean, default: false },
}

export const AccordionRoot = defineComponent({
  name: 'SectileAccordionRoot',
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true },
    type: { type: String as PropType<AccordionType>, default: 'single' },
    modelValue: { type: [String, Array] as PropType<AccordionValue>, default: undefined },
    defaultValue: { type: [String, Array] as PropType<AccordionValue>, default: undefined },
    collapsible: { type: Boolean, default: true },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: AccordionValue): boolean => true,
  },
  slots: Object as SlotsType<{
    default: (props: AccordionRootSlotProps) => VNodeChild
  }>,
  setup(props, { attrs, emit, slots }) {
    useControlledStateInvariant('AccordionRoot', 'modelValue', () => props.modelValue)
    const rootElement = shallowRef<HTMLElement | null>(null)
    const disabled = computed(() => props.disabled)
    const readonly = computed(() => props.readonly)
    const control = useChoiceControl({
      root: rootElement,
      items: () => props.items,
      disabledItems: () => props.disabledItems,
      multiple: () => props.type === 'multiple',
      owned: () => props.modelValue === undefined ? undefined : toIDs(props.modelValue, props.type),
      initial: toIDs(props.defaultValue, props.type),
      configuration: [disabled, readonly, () => props.collapsible],
      create: ({ controlled, items, disabledItems, selected, highlight, report }) => createAccordionController<string>({
        items, disabledItems,
        expansion: props.type, collapsible: props.collapsible,
        disabled: disabled.value, readOnly: readonly.value,
        ...(controlled ? { value: selected } : { defaultValue: selected }),
        ...highlight,
        onValueChange: ({ value }) => { emit('update:modelValue', fromIDs(report(value), props.type)) },
      }),
      sync: (controller, value, rest) => controller.syncControlledValues({ ...rest, ...(value === undefined ? {} : { value }) }),
      propose: (selected) => { emit('update:modelValue', fromIDs(selected, props.type)) },
    })
    const roving = useRovingChoice<AccordionEvent<string>>({
      control, parts,
      press: (id) => ({ type: 'toggle', id }),
      enter: (id) => ({ type: 'focus', id }),
    })
    const openIDs = computed(() => control.snapshot.value.state.selection.selected)
    provide<AccordionRootContext>(accordionRootContextKey, {
      disabled, readonly, disabledItems: control.disabledItems,
      isOpen: projectItemMembership(() => openIDs.value),
      open: (id) => {
        try { control.controller.value.handleEvent({ type: 'set-open', id, open: true }) }
        finally { control.accept() }
      },
      enter: roving.enter, press: roving.press,
    })
    const slotProps = computed<AccordionRootSlotProps>(() => Object.freeze({
      value: fromIDs(openIDs.value, props.type),
      disabled: disabled.value,
      readonly: readonly.value,
    }))
    const attributes = computed(() => getAccordionRootAttributes({ disabled: disabled.value, readOnly: readonly.value }))
    return (): VNodeChild => {
      const primitiveProps = mergeProps(attrs, attributes.value as Record<string, unknown>, {
        as: props.as, asChild: props.asChild, ...roving.listeners,
        elementRef: (element: unknown) => { rootElement.value = element as HTMLElement | null },
      })
      // The application owns group naming, so an absent label must not erase the one of an adopted host.
      if (attrs['aria-label'] === undefined) delete primitiveProps['aria-label']
      return h(Primitive, primitiveProps, { default: () => slots['default']?.(slotProps.value) })
    }
  },
})

export type AccordionValueChangeHandler = (value: AccordionValue) => void

export const AccordionItem = defineComponent({
  name: 'SectileAccordionItem',
  inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    disabled: { type: null as unknown as PropType<never> },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{
    default: (props: AccordionItemSlotProps) => VNodeChild
  }>,
  setup(props, { attrs, slots }) {
    const root = useAccordionRootContext('AccordionItem')
    const generatedID = useHostID()
    const slotProps = computed<AccordionItemSlotProps>(() => Object.freeze({
      value: props.value,
      open: root.isOpen(props.value),
      disabled: root.disabled.value || root.disabledItems.value.has(props.value),
    }))
    provide<AccordionItemContext>(accordionItemContextKey, {
      triggerID: `sectile-accordion-trigger-${generatedID}`,
      panelID: `sectile-accordion-panel-${generatedID}`,
      slotProps,
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      'data-scope': 'accordion',
      'data-part': 'item',
      'data-state': slotProps.value.open ? 'open' : 'closed',
      'data-disabled': slotProps.value.disabled ? '' : undefined,
    }), {
      default: () => slots['default']?.(slotProps.value),
    })
  },
})

export const AccordionHeader = defineComponent({
  name: 'SectileAccordionHeader',
  inheritAttrs: false,
  props: accordionHeaderProps,
  slots: Object as SlotsType<{ default: (props: AccordionItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const item = useAccordionItemContext('AccordionHeader')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      'data-scope': 'accordion',
      'data-part': 'header',
      'data-state': item.slotProps.value.open ? 'open' : 'closed',
    }), { default: () => slots['default']?.(item.slotProps.value) })
  },
})

export const AccordionTrigger = defineComponent({
  name: 'SectileAccordionTrigger',
  inheritAttrs: false,
  props: accordionTriggerProps,
  slots: Object as SlotsType<{ default: (props: AccordionItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useAccordionRootContext('AccordionTrigger')
    const item = useAccordionItemContext('AccordionTrigger')
    const attributes = computed(() => {
      const { value, open, disabled } = item.slotProps.value
      return getAccordionTriggerAttributes({
        id: value, open, disabled,
        triggerID: item.triggerID,
        panelID: item.panelID,
        readOnly: root.readonly.value,
        native: props.as === 'button' && !props.asChild,
      })
    })
    const handleFocus = (event: FocusEvent): void => {
      // A preceding application handler may already have redirected focus.
      if ((event.currentTarget as Element | null)?.matches(':focus')) root.enter(item.slotProps.value.value)
    }
    return (): VNodeChild => {
      const primitiveProps = mergeProps(
        attrs,
        attributes.value as Record<string, unknown>,
        {
          as: props.as,
          asChild: props.asChild,
          onClick: (event: MouseEvent) => { root.press(item.slotProps.value.value, event) },
          onFocus: handleFocus,
        },
      )
      // Reuse the owned VNode projection; an absent native prop must not erase
      // an adopted component's Boolean prop. No second attribute map is needed.
      if (props.asChild && primitiveProps['disabled'] === undefined) delete primitiveProps['disabled']
      return h(Primitive, primitiveProps, { default: () => slots['default']?.(item.slotProps.value) })
    }
  },
})

export const AccordionContent = defineComponent({
  name: 'SectileAccordionContent',
  inheritAttrs: false,
  props: accordionContentProps,
  slots: Object as SlotsType<{ default: (props: AccordionContentSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useAccordionRootContext('AccordionContent')
    const item = useAccordionItemContext('AccordionContent')
    const active = computed(() => item.slotProps.value.open)
    const forcePresent = computed(() => props.forcePresent)
    const presence = useConditionalPresence(active, forcePresent)
    const attributes = computed(() => getAccordionPanelAttributes({
      open: active.value, panelID: item.panelID, triggerID: item.triggerID, hiddenUntilFound: props.hiddenUntilFound,
    }))
    useFoundReveal(presence.element, () => props.hiddenUntilFound, () => root.open(item.slotProps.value.value), () => item.slotProps.value.open)
    return (): VNodeChild => {
      const inactivePresent = !active.value && presence.present.value
      return h(Primitive, mergeProps(
        attrs,
        attributes.value as Record<string, unknown>,
        {
          as: props.as,
          asChild: props.asChild,
          elementRef: presence.register,
          hidden: presenceHidden(presence.present.value, attributes.value['hidden'] as HiddenValue),
          ...(inactivePresent ? { inert: true, 'aria-hidden': 'true' } : {}),
        },
      ), { default: () => slots['default']?.({ ...item.slotProps.value, present: presence.present.value }) })
    }
  },
})

function accordionPartProps(defaultAs: PrimitiveAs) {
  return {
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: defaultAs },
    asChild: { type: Boolean, default: false },
  }
}

function useAccordionRootContext(part: string): AccordionRootContext {
  const context = inject<AccordionRootContext>(accordionRootContextKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside AccordionRoot.`)
  return context
}

function useAccordionItemContext(part: string): AccordionItemContext {
  const context = inject<AccordionItemContext>(accordionItemContextKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside AccordionItem.`)
  return context
}

function toIDs(value: AccordionValue | undefined, type: AccordionType): readonly string[] {
  if (value === undefined || value === '') return []
  if (Array.isArray(value)) return type === 'single' ? value.slice(0, 1) : value
  return [value as string]
}

function fromIDs(value: readonly string[], type: AccordionType): AccordionValue {
  return type === 'single' ? value[0] ?? '' : value
}
