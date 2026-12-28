import { tryCreateSequence } from '@sectile/core/sequence'
import { applyTabsEvent, tryCreateTabsState } from '@sectile/core/tabs'
import { TabsContent, TabsList, TabsRoot, TabsTrigger, type TabsContentSlotProps, type TabsRootSlotProps } from '@sectile/vue/tabs'
import {
  computed, defineComponent, h, inject, mergeProps, nextTick, provide, shallowRef, watch,
  type Component, type ComponentPublicInstance, type FunctionalComponent, type InjectionKey, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import { interactionStyleAttributes } from '../../styles/interaction.state'
import UIButton from '../button/UIButton.vue'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import { laterPart } from '../shared/later-part'
import { useMessages } from '../shared/opus.messages'
import UIItemIcon from '../shared/UIItemIcon.vue'
import type ReorderableTabs from './ReorderableTabs.vue'
import TabStrip, { type TabsDistribute, type TabsOverflow, type TabsVariant } from './TabStrip.vue'
import { navigationMessages } from './navigation.messages'

type StepperActionSlotProps = { readonly targetValue: string | null }

interface StepperContext {
  value(): string | null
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
    modelValue: { type: String as PropType<string | null>, default: undefined },
    defaultValue: { type: String as PropType<string | null>, default: null },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: Boolean,
    readonly: Boolean,
    orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'horizontal' },
    as: { type: [String, Object, Function] as PropType<string | Component>, default: 'div' },
  },
  emits: {
    'update:modelValue': (_value: string | null) => true,
    activate: (_value: string) => true,
  },
  slots: Object as SlotsType<{ default: (props: TabsRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const controlled = props.modelValue !== undefined
    const current = shallowRef(props.modelValue !== undefined ? props.modelValue : props.defaultValue
      || (props.items.find(item => !props.disabledItems.includes(item)) ?? null))
    watch(() => props.modelValue, value => { if (value !== undefined) current.value = value })
    const root = shallowRef<ComponentPublicInstance>()
    const update = (value: string | null) => {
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
      // Steps have a first and a last, so the arrow keys do not go round.
      boundary: 'stop',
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
      // A selected step that is not there yet, or that just left, has no neighbours until the owner names another.
      if (selected !== null && !domain.value.contains(selected)) return null
      const state = tryCreateTabsState(domain.value, { current: selected, selected: selected === null ? [] : [selected] })
      if (!state.ok) throw new TypeError(state.error.message)
      const disabledItems = new Set(root.disabledItems())
      const moved = applyTabsEvent(domain.value, state.value, props.direction < 0 ? 'previous' : 'next', {
        eligible: id => !disabledItems.has(id), boundary: 'stop',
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

type TabbedItem = { value: string; label: string; description?: string; disabled?: boolean; icon?: Component }
type TabbedRoot = typeof TabsRoot | typeof StepperRoot
type PanelSlots = { panel?(state: { item: TabbedItem }): VNodeChild }
type NextLabelSlot = { 'next-label'?(state: Pick<StepperActionSlotProps, 'targetValue'>): VNodeChild }
type BarState = Pick<TabsRootSlotProps, 'disabled' | 'readonly'>
type TabState = { item: TabbedItem; selected: boolean; disabled: boolean }
type TabSlot = {
  tab?(state: TabState): VNodeChild
  /** Content beside a tab, outside its trigger: a close button, a badge, a menu. The tab does not close itself; the application decides. */
  'tab-end'?(state: TabState): VNodeChild
}
// The bar's own slots: content before and after the tabs, and what shows when there are no tabs.
type BarSlots = {
  start?(state: BarState): VNodeChild
  end?(state: BarState): VNodeChild
  empty?(): VNodeChild
}
type BarProps = {
  /** The look of the bar: an underline under the selected tab, or tabs on a soft surface. */
  variant?: TabsVariant
  /** Lets the user drag a tab, or move it with the keyboard, to a new place. The new order arrives as `reorder-request`; the application applies it. */
  reorderable?: boolean
  /** What a horizontal tab list does when its tabs do not fit: scroll with faded edges, or wrap into rows (the row of the selected tab last). */
  overflow?: TabsOverflow
  /** Adds previous and next buttons to a scrolling tab list; the list still scrolls and fades. */
  scrollButtons?: boolean
  /** How the tabs share the width, as `justify-content` does, or `equal` and `grow` to fill it. */
  distribute?: TabsDistribute
}
// Reordering is Opus presentation, so its request is an Opus event.
type BarEvents = {
  onReorderRequest?: (values: readonly string[]) => void
}
type ComposedTabs<Root extends TabbedRoot> = new () => Omit<InstanceType<Root>, '$props' | '$slots'> & {
  $props: Omit<InstanceType<Root>['$props'], 'items' | 'asChild'> & (Root extends typeof StepperRoot ? object : BarEvents) & {
    items: readonly (string | TabbedItem)[]
    label?: string
    size?: ControlSize
    unmountOnExit?: boolean
  } & (Root extends typeof StepperRoot ? object : BarProps)
  $slots: PanelSlots & (Root extends typeof StepperRoot ? NextLabelSlot : BarSlots & TabSlot)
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

/** A tab in an item of its own, which also holds the content beside it. */
function tabItem(value: string, trigger: VNodeChild, end?: () => VNodeChild) {
  return h('div', { key: value, class: 'opus-tabs__item' }, [trigger, end ? h('span', { class: 'opus-tabs__item-end' }, [end()]) : null])
}

/** The tabs of a bar whose order can change, until what moves them has loaded. */
const WaitingTabs: FunctionalComponent<InstanceType<typeof ReorderableTabs>['$props'], {}, InstanceType<typeof ReorderableTabs>['$slots']> =
  ({ list, listProps, items }, { slots }) => h(list, listProps, () => items.map(item =>
    tabItem(item.value, slots.trigger({ item }), slots.end && (() => slots.end?.({ item })))))

function withTabbedComposition<Root extends TabbedRoot>(root: Root, parts: {
  list: Component
  trigger: Component
  content: Component
  /** Draws the tabs in a bar with overflow, distribution, side content and reordering. */
  bar?: { strip: typeof TabStrip; reorderable: typeof ReorderableTabs }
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
      variant: { type: String as PropType<TabsVariant>, default: 'underline' },
      reorderable: Boolean,
    },
    slots: Object as SlotsType<PanelSlots & TabSlot & NextLabelSlot & BarSlots>,
    setup(props, { attrs, slots }) {
      const messages = useMessages('navigation', navigationMessages)
      return () => {
        // The highlight model stays in the bindings and reaches the root unchanged.
        const { label, onReorderRequest: onReorder, ...bindings } = attrs
        const items = props.items.map(item => typeof item === 'string' ? { value: item, label: item } : item)
        const values = items.map(item => item.value)
        const disabled = (bindings['disabledItems'] ?? bindings['disabled-items']) as readonly string[] | undefined
        const disabledItems = [...new Set([...(disabled ?? []), ...items.filter(item => item.disabled).map(item => item.value)])]
        delete bindings['disabled-items']
        return h(root as Component, {
          ...bindings,
          asChild: false,
          items: values,
          disabledItems,
        }, {
          default: (state: TabsRootSlotProps) => {
            // Tabs in either orientation are drawn by one bar; the orientation only sets the axis it runs along.
            const { bar } = parts
            const orientation = bindings['orientation'] === 'vertical' ? 'vertical' : 'horizontal'
            const reached = state.value === null ? -1 : values.indexOf(state.value)
            // Wrapped rows are held apart by a break after each tab, which the strip switches on where a row ends.
            const rowBreaks = bar !== undefined && props.overflow === 'wrap'
            const tabState = (item: TabbedItem): TabState =>
              ({ item, selected: state.value === item.value, disabled: state.disabled || disabledItems.includes(item.value) })
            const trigger = (item: TabbedItem) => h(parts.trigger, {
              key: item.value, value: item.value,
              // A step before the selected one is complete; the stylesheet reads this marker instead of looking ahead to the selected sibling.
              'data-opus-complete': parts.actions && values.indexOf(item.value) < reached ? '' : undefined,
              ...interactionStyleAttributes({ selected: state.value === item.value, readonly: state.readonly, disabled: state.disabled }),
            }, () => slots.tab
              ? slots.tab(tabState(item))
              : item.icon
                ? h('span', { class: 'opus-tabbed-item__label' }, [h(UIItemIcon, { icon: item.icon }), item.label]) : item.label)
            // The lifted copy of a reordered tab shows what the tab shows.
            const tabContent = slots.tab ? { content: ({ item }: { item: TabbedItem }) => slots.tab?.(tabState(item)) } : {}
            const tabEnd = (item: TabbedItem) => slots['tab-end']?.(tabState(item))
            const listProps = { label, ...controlRecipe({ size: props.size }).root }
            const itemized = bar !== undefined && !!slots['tab-end']
            const tabList = () => bar !== undefined && props.reorderable
              ? items.length ? h(bar.reorderable, {
                list: parts.list, listProps, items, active: state.value, orientation, wraps: props.overflow === 'wrap',
                disabledItems, locked: state.disabled || state.readonly,
                onReorder: onReorder as ((values: readonly string[]) => void) | undefined,
              }, {
                trigger: ({ item }: { item: TabbedItem }) => trigger(item),
                ...tabContent,
                ...(slots['tab-end'] ? { end: ({ item }: { item: TabbedItem }) => tabEnd(item) } : {}),
              }) : null
              : h(parts.list, listProps, () => items.flatMap(item => [
                itemized ? tabItem(item.value, trigger(item), () => tabEnd(item)) : trigger(item),
                ...(rowBreaks ? [h('span', { key: `${item.value}:break`, class: 'opus-tabs__break', 'aria-hidden': 'true' })] : []),
              ]))
            const barState: BarState = { disabled: state.disabled, readonly: state.readonly }
            return [
            bar !== undefined ? h(bar.strip, {
              orientation, overflow: props.overflow, distribute: props.distribute, scrollButtons: props.scrollButtons,
              variant: props.variant, active: state.value, order: values.join('\u0000'), size: props.size,
            }, {
              default: tabList,
              ...(slots.start ? { start: () => slots.start?.(barState) } : {}),
              ...(slots.end ? { end: () => slots.end?.(barState) } : {}),
            }) : tabList(),
            ...(bar !== undefined && !items.length && slots.empty ? [h('div', { class: 'opus-tabs__empty' }, [slots.empty()])] : []),
            ...items.map(item => h(TabbedPanel, {
              key: item.value, value: item.value,
              part: parts.content, unmountOnExit: props.unmountOnExit,
            }, () => [
              slots.panel ? slots.panel({ item }) : item.description && h('p', item.description),
              parts.actions && h('div', { class: 'opus-stepper__actions' }, [
                h(StepperAction, { direction: -1, size: props.size, variant: 'ghost' }, () => messages.value.previousStep),
                h(StepperAction, { direction: 1, size: props.size }, {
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
  bar: { strip: TabStrip, reorderable: laterPart(() => import('./ReorderableTabs.vue'), WaitingTabs) },
})

export const UIStepper = withTabbedComposition(StepperRoot, {
  list: stepperPart(TabsList, 'opus-stepper__list'),
  trigger: stepperPart(TabsTrigger, 'opus-stepper__step'),
  content: stepperPart(TabsContent, 'opus-stepper__content'),
  actions: true,
})
