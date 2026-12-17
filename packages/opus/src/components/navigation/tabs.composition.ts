import { tryCreateSequence } from '@sectile/core/sequence'
import { applyTabsEvent, tryCreateTabsState } from '@sectile/core/tabs'
import { TabsContent, TabsList, TabsRoot, TabsTrigger, type TabsContentSlotProps, type TabsRootSlotProps } from '@sectile/vue/tabs'
import {
  computed, defineComponent, h, inject, mergeProps, nextTick, provide, shallowRef, watch,
  type Component, type ComponentPublicInstance, type InjectionKey, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import { interactionStyleAttributes } from '../../styles/interaction.state'
import UIButton from '../button/UIButton.vue'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import UIItemIcon from '../shared/UIItemIcon.vue'
import DocumentTabList from './DocumentTabList.vue'
import TabRailIndicator from './TabRailIndicator.vue'
import TabStrip, { type TabsDistribute, type TabsOverflow } from './TabStrip.vue'
import { navigationMessages } from './navigation.messages'

type StepperActionSlotProps = { readonly targetValue: string | null }

interface StepperContext {
  value(): string
  blocked(): boolean
  items(): readonly string[]
  disabledItems(): readonly string[]
  activate(value: string): void
}
const stepperKey: InjectionKey<StepperContext> = Symbol('SectileOpusStepper')

/**
 * Steps are tabs with manual activation. Opus keeps the value so its previous and
 * next actions can select a step through the public tabs API.
 */
const StepperRoot = defineComponent({
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true },
    modelValue: { type: String, default: undefined },
    defaultValue: { type: String, default: '' },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: Boolean,
    readonly: Boolean,
    orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'horizontal' },
    as: { type: [String, Object, Function] as PropType<string | Component>, default: 'div' },
  },
  emits: {
    'update:modelValue': (_value: string) => true,
    activate: (_value: string) => true,
  },
  slots: Object as SlotsType<{ default: (props: TabsRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const controlled = props.modelValue !== undefined
    const current = shallowRef(controlled ? props.modelValue! : props.defaultValue
      || props.items.find(item => !props.disabledItems.includes(item)) || '')
    watch(() => props.modelValue, value => { if (value !== undefined) current.value = value })
    const root = shallowRef<ComponentPublicInstance>()
    const update = (value: string) => {
      if (!controlled) current.value = value
      emit('update:modelValue', value)
    }
    provide(stepperKey, {
      value: () => current.value,
      blocked: () => props.disabled || props.readonly,
      items: () => props.items,
      disabledItems: () => props.disabledItems,
      activate(value) {
        update(value)
        emit('activate', value)
        // The action sits in the panel that closes, so focus follows the newly selected step.
        void nextTick(() => (root.value?.$el as HTMLElement | undefined)
          ?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus())
      },
    })
    return () => h(TabsRoot as Component, mergeProps(attrs, {
      ref: root,
      class: 'opus-stepper',
      items: props.items,
      modelValue: current.value,
      disabledItems: props.disabledItems,
      disabled: props.disabled,
      readonly: props.readonly,
      orientation: props.orientation,
      as: props.as,
      activationMode: 'manual',
      role: 'group',
      'aria-roledescription': 'stepper',
      'onUpdate:modelValue': update,
      onActivate: (value: string) => emit('activate', value),
    }), slots)
  },
})

/** Previous or next step, as Core tabs moves to the nearest eligible item without wrapping. */
const StepperAction = defineComponent({
  inheritAttrs: false,
  props: {
    direction: { type: Number as PropType<-1 | 1>, required: true },
  },
  slots: Object as SlotsType<{ default: (props: StepperActionSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = inject(stepperKey)
    if (root === undefined) throw new TypeError('Stepper actions must be used inside UIStepper.')
    const targetValue = computed(() => {
      if (root.blocked()) return null
      const domain = tryCreateSequence(root.items())
      if (!domain.ok) throw new TypeError(domain.error.message)
      const selected = root.value() || null
      const state = tryCreateTabsState(domain.value, { current: selected, selected: selected === null ? [] : [selected] })
      if (!state.ok) throw new TypeError(state.error.message)
      const disabledItems = new Set(root.disabledItems())
      const moved = applyTabsEvent(domain.value, state.value, props.direction < 0 ? 'previous' : 'next', {
        eligible: id => !disabledItems.has(id),
      })
      if (!moved.ok) throw new TypeError(moved.error.message)
      const candidate = moved.value.state.cursor.current
      return candidate === selected ? null : candidate
    })
    return () => {
      const target = targetValue.value
      return h(UIButton, mergeProps(attrs, {
        class: 'opus-stepper__action',
        'aria-disabled': target === null ? 'true' : undefined,
        'data-disabled': target === null ? '' : undefined,
        'data-target-value': target ?? undefined,
        onClick: (event: MouseEvent) => {
          if (event.defaultPrevented) return
          if (target === null) event.preventDefault()
          else root.activate(target)
        },
      }), () => slots.default?.({ targetValue: target }))
    }
  },
})

/** Adds an Opus class to a tabs part, so the stepper keeps its own styles. */
function stepperPart(part: Component, className: string): Component {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => h(part, mergeProps(attrs, { class: className }), slots)
    },
  })
}

type TabbedItem = { value: string; label: string; description?: string; disabled?: boolean; icon?: Component; closeLabel?: string }
type TabbedRoot = typeof TabsRoot | typeof StepperRoot
type PanelSlots = { panel?(state: { item: TabbedItem }): VNodeChild }
type NextLabelSlot = { 'next-label'?(state: Pick<StepperActionSlotProps, 'targetValue'>): VNodeChild }
type BarState = Pick<TabsRootSlotProps, 'disabled' | 'readonly'>
type TabSlot = { tab?(state: { item: TabbedItem; selected: boolean; disabled: boolean }): VNodeChild }
// `start` and `end` belong to the horizontal tab bar; `actions` is the document variant's end slot and an alias of `end`.
type DocumentSlots = {
  start?(state: BarState): VNodeChild
  end?(state: BarState): VNodeChild
  actions?(state: BarState): VNodeChild
  empty?(): VNodeChild
}
type DocumentProps = {
  variant?: 'segmented' | 'document'
  /** What a horizontal tab list does when its tabs do not fit: scroll with faded edges, or wrap into rows (the row of the selected tab last). */
  overflow?: TabsOverflow
  /** Adds previous and next buttons to a scrolling tab list; the list still scrolls and fades. */
  scrollButtons?: boolean
  /** How the tabs share the width, as `justify-content` does, or `equal` and `grow` to fill it. */
  distribute?: TabsDistribute
}
// The document tab strip is Opus presentation, so these two requests are Opus events.
type DocumentEvents = {
  onCloseRequest?: (value: string) => void
  onReorderRequest?: (values: readonly string[]) => void
}
type ComposedTabs<Root extends TabbedRoot> = new () => Omit<InstanceType<Root>, '$props' | '$slots'> & {
  $props: Omit<InstanceType<Root>['$props'], 'items' | 'asChild'> & (Root extends typeof StepperRoot ? object : DocumentEvents) & {
    items: readonly (string | TabbedItem)[]
    label?: string
    size?: ControlSize
    unmountOnExit?: boolean
  } & (Root extends typeof StepperRoot ? object : DocumentProps)
  $slots: PanelSlots & (Root extends typeof StepperRoot ? NextLabelSlot : DocumentSlots & TabSlot)
}

const TabbedPanel = defineComponent({
  inheritAttrs: false,
  props: { part: { type: Object as PropType<Component>, required: true }, unmountOnExit: Boolean },
  setup(props, { attrs, slots }) {
    return () => h(props.part, attrs, {
      default: ({ present }: TabsContentSlotProps) => !props.unmountOnExit || present ? slots['default']?.() : undefined,
    })
  },
})

function withTabbedComposition<Root extends TabbedRoot>(root: Root, parts: {
  list: Component
  trigger: Component
  content: Component
  document?: boolean
  actions?: boolean
}): ComposedTabs<Root> {
  return defineComponent({
    inheritAttrs: false,
    props: {
      items: { type: Array as PropType<readonly (string | TabbedItem)[]>, required: true },
      size: controlSizeProp,
      unmountOnExit: Boolean,
      overflow: { type: String as PropType<TabsOverflow>, default: 'scroll' },
      scrollButtons: Boolean,
      distribute: { type: String as PropType<TabsDistribute>, default: 'start' },
    },
    slots: Object as SlotsType<PanelSlots & TabSlot & NextLabelSlot & DocumentSlots>,
    setup(props, { attrs, slots }) {
      const messages = useMessages('navigation', navigationMessages)
      return () => {
        // The root's highlight event stays in the bindings and reaches the author unchanged.
        const { label, variant, onCloseRequest: onClose, onReorderRequest: onReorder, ...bindings } = attrs
        const documentTabs = parts.document && variant === 'document'
        const items = props.items.map(item => typeof item === 'string' ? { value: item, label: item } : item)
        const values = items.map(item => item.value)
        const disabled = (bindings['disabledItems'] ?? bindings['disabled-items']) as readonly string[] | undefined
        const disabledItems = [...new Set([...(disabled ?? []), ...items.filter(item => item.disabled).map(item => item.value)])]
        delete bindings['disabled-items']
        return h(root as Component, {
          ...bindings,
          ...(documentTabs ? { class: [bindings['class'], 'opus-document-tabs'], orientation: 'horizontal' } : {}),
          asChild: false,
          items: values,
          disabledItems,
        }, {
          default: (state: TabsRootSlotProps) => {
            // A vertical list has no bar: its tabs stack beside the panel.
            const barred = parts.document && bindings['orientation'] !== 'vertical'
            // Wrapped rows are held apart by a break after each tab, which the strip switches on where a row ends.
            const rowBreaks = barred && props.overflow === 'wrap'
            // A vertical list marks its selected tab with one rule that slides, as the horizontal bar's underline does.
            const rail = parts.document && bindings['orientation'] === 'vertical'
            const tabList = () => h(parts.list, { label, ...(props.size && controlRecipe({ size: props.size }).root) }, () => [...items.flatMap((item, index) => [
              h(parts.trigger, {
                key: item.value, value: item.value,
                // A step before the selected one is complete; the stylesheet reads this marker instead of looking ahead to the selected sibling.
                'data-opus-complete': parts.actions && index < values.indexOf(state.value) ? '' : undefined,
                ...interactionStyleAttributes({ selected: state.value === item.value, readonly: state.readonly, disabled: state.disabled }),
              }, () => slots.tab
                ? slots.tab({ item, selected: state.value === item.value, disabled: state.disabled || disabledItems.includes(item.value) })
                : item.icon
                  ? h('span', { class: 'opus-tabbed-item__label' }, [h(UIItemIcon, { icon: item.icon }), item.label]) : item.label),
              ...(rowBreaks ? [h('span', { key: `${item.value}:break`, class: 'opus-tabs__break', 'aria-hidden': 'true' })] : []),
            ]), ...(rail ? [h(TabRailIndicator, { key: 'rail-indicator', active: state.value })] : [])])
            const bar: BarState = { disabled: state.disabled, readonly: state.readonly }
            return [
            documentTabs ? h(DocumentTabList, {
              items, active: state.value, label: label as string | undefined, disabledItems, size: props.size,
              disabled: state.disabled, readonly: state.readonly,
              onClose: onClose as ((value: string) => void) | undefined,
              onReorder: onReorder as ((values: readonly string[]) => void) | undefined,
            }, { actions: slots.actions }) : barred ? h(TabStrip, {
              overflow: props.overflow, distribute: props.distribute, scrollButtons: props.scrollButtons,
              active: state.value, count: items.length, size: props.size,
            }, {
              default: tabList,
              ...(slots.start ? { start: () => slots.start?.(bar) } : {}),
              ...(slots.end || slots.actions ? { end: () => (slots.end ?? slots.actions)?.(bar) } : {}),
            }) : tabList(),
            ...(documentTabs && !items.length ? [h('div', { class: 'opus-document-tabs__empty' }, [slots.empty?.()])] : []),
            ...items.map(item => h(TabbedPanel, {
              key: item.value, value: item.value, class: documentTabs ? 'opus-document-tabs__panel' : undefined,
              part: parts.content, unmountOnExit: props.unmountOnExit,
            }, () => [
              slots.panel ? slots.panel({ item }) : item.description && h('p', item.description),
              parts.actions && h('div', { class: 'opus-stepper__actions' }, [
                h(StepperAction, { direction: -1, size: props.size ?? 'sm', variant: 'ghost' }, () => messages.value.previousStep),
                h(StepperAction, { direction: 1, size: props.size ?? 'sm' }, {
                  default: ({ targetValue }: StepperActionSlotProps) => slots['next-label']?.({ targetValue }) ?? messages.value.nextStep,
                }),
              ]),
            ])),
            ]
          },
        })
      }
    },
  }) as unknown as ComposedTabs<Root>
}

export const UITabs = withTabbedComposition(TabsRoot, {
  list: TabsList,
  trigger: TabsTrigger,
  content: TabsContent,
  document: true,
})

export const UIStepper = withTabbedComposition(StepperRoot, {
  list: stepperPart(TabsList, 'opus-stepper__list'),
  trigger: stepperPart(TabsTrigger, 'opus-stepper__step'),
  content: stepperPart(TabsContent, 'opus-stepper__content'),
  actions: true,
})
