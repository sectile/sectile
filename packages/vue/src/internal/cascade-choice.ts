import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  provide,
  shallowRef,
  type ComputedRef,
  type InjectionKey,
  type PropType,
  type ShallowRef,
  type SlotsType,
  type VNode,
  type VNodeChild,
} from 'vue'
import {
  createCascadeListState, getCascadeListColumns, getCascadeListValuePath, isCascadeListSelectable, synchronizeCascadeListState,
  type CascadeListPolicies, type CascadeListState,
} from '@sectile/core/cascade-list'
import { tryCreateTree, type Tree, type TreeNodeInput } from '@sectile/core/tree'
import { Primitive, type PrimitiveAs } from '../primitive.js'
import { expect, keepIDs, projectActiveItem, projectItemMembership, useAccepted } from './collection.js'
import { followHighlight, type OwnedHighlight } from './highlight.js'
import {
  conditionalPresenceProps,
  type ConditionalPresenceProps,
  type ConditionalPresenceRegistry,
} from '../presence/conditional-presence.js'

export interface CascadeChoiceRootState {
  readonly value: string | null
  readonly valuePath: readonly string[]
  readonly highlightedValue: string | null
  readonly path: readonly string[]
  readonly columns: readonly (readonly string[])[]
  readonly disabled: boolean
  readonly readonly: boolean
}

export interface CascadeChoiceColumnProps {
  readonly depth: number
  readonly label?: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface CascadeChoiceColumnSlotProps {
  readonly depth: number
  readonly items: readonly string[]
  readonly parentValue: string | null
}

export interface CascadeChoiceItemProps {
  readonly value: string
  readonly disabled?: never
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface CascadeChoiceItemSlotProps {
  readonly value: string
  readonly selected: boolean
  readonly highlighted: boolean
  readonly expanded: boolean
  readonly branch: boolean
  readonly disabled: boolean
}

export interface CascadeChoicePartProps {
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface CascadeChoiceItemIndicatorProps extends CascadeChoicePartProps, ConditionalPresenceProps {}

/** What an item asks about itself. A step reaches only the items it changes. */
export interface CascadeChoiceItemAccess {
  readonly isSelected: (id: string) => boolean
  readonly isHighlighted: (id: string) => boolean
  readonly isExpanded: (id: string) => boolean
}

export interface CascadeChoiceRootContext<State extends CascadeChoiceRootState = CascadeChoiceRootState> {
  readonly state: ComputedRef<State>
  /** The same state, of which a reader follows only the fields it reads. */
  readonly slot: () => Readonly<State>
  readonly item: CascadeChoiceItemAccess
  readonly label: ComputedRef<string | undefined>
  readonly textValue: ComputedRef<(id: string) => string>
  readonly disabledItems: ComputedRef<ReadonlySet<string>>
  readonly branchItems: ComputedRef<ReadonlySet<string>>
  readonly indicatorPresence: ConditionalPresenceRegistry
  registerColumn(element: HTMLElement, depth: number, label?: string): void
  registerItem(element: HTMLElement, id: string): void
}

export interface CascadeChoiceItemContext {
  readonly state: ComputedRef<CascadeChoiceItemSlotProps>
}

export const cascadeChoicePartProps = {
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' },
  asChild: { type: Boolean, default: false },
}

export function createCascadeChoiceParts<State extends CascadeChoiceRootState>(options: {
  readonly scope: 'cascade-list' | 'cascade-select'
  readonly componentName: 'CascadeList' | 'CascadeSelect'
  readonly itemAttribute: 'data-sectile-cascade-list-id' | 'data-sectile-cascade-select-id'
  readonly rootKey: InjectionKey<CascadeChoiceRootContext<State>>
  readonly itemKey: InjectionKey<CascadeChoiceItemContext>
  /** The owning DOM subpath's item projection, rendered on the server and before hydration. */
  readonly itemAttributes: (options: {
    readonly selected: boolean; readonly highlighted: boolean; readonly branch: boolean; readonly disabled: boolean
  }) => Readonly<Record<string, string | number | undefined>>
}) {
  const useRoot = (part: string): CascadeChoiceRootContext<State> => {
    const root = inject(options.rootKey)
    if (root === undefined) throw new TypeError(`${part} must be used inside ${options.componentName}Root.`)
    return root
  }
  const useItem = (part: string): CascadeChoiceItemContext => {
    const item = inject(options.itemKey)
    if (item === undefined) throw new TypeError(`${part} must be used inside ${options.componentName}Item.`)
    return item
  }

  const Column = defineComponent({
    name: `Sectile${options.componentName}Column`,
    inheritAttrs: false,
    props: {
      depth: { type: Number, required: true },
      label: { type: String, default: undefined },
      as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
      asChild: { type: Boolean, default: false },
    },
    slots: Object as SlotsType<{ default: (props: CascadeChoiceColumnSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(`${options.componentName}Column`)
      const state = computed<CascadeChoiceColumnSlotProps>(() => ({
        depth: props.depth,
        items: root.slot().columns[props.depth] ?? [],
        parentValue: props.depth === 0 ? null : root.slot().path[props.depth - 1] ?? null,
      }))
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: (node: unknown) => {
          if (node instanceof HTMLElement) root.registerColumn(node, props.depth, props.label)
        },
        role: 'listbox',
        ...((props.label ?? root.label.value) === undefined ? {} : { 'aria-label': props.label ?? root.label.value }),
        'aria-orientation': 'vertical',
        hidden: state.value.items.length === 0,
        'data-scope': options.scope,
        'data-part': 'column',
        'data-depth': String(props.depth),
      }), { default: () => slots['default']?.(state.value) })
    },
  })

  const Item = defineComponent({
    name: `Sectile${options.componentName}Item`,
    inheritAttrs: false,
    props: {
      value: { type: String, required: true },
      disabled: { type: null as unknown as PropType<never> },
      as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
      asChild: { type: Boolean, default: false },
    },
    slots: Object as SlotsType<{ default: (props: CascadeChoiceItemSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(`${options.componentName}Item`)
      const state = computed<CascadeChoiceItemSlotProps>(() => ({
        value: props.value,
        selected: root.item.isSelected(props.value),
        highlighted: root.item.isHighlighted(props.value),
        expanded: root.item.isExpanded(props.value),
        branch: root.branchItems.value.has(props.value),
        disabled: root.slot().disabled || root.disabledItems.value.has(props.value),
      }))
      provide<CascadeChoiceItemContext>(options.itemKey, { state })
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: (node: unknown) => {
          if (node instanceof HTMLElement) root.registerItem(node, props.value)
        },
        ...options.itemAttributes(state.value),
        'aria-expanded': undefined,
        [options.itemAttribute]: props.value,
        'data-scope': options.scope,
        'data-part': 'item',
        'data-state': state.value.selected ? 'checked' : 'unchecked',
        'data-selected': state.value.selected ? '' : undefined,
        'data-highlighted': state.value.highlighted ? '' : undefined,
        'data-expanded': state.value.expanded ? '' : undefined,
        'data-disabled': state.value.disabled ? '' : undefined,
      }), { default: () => slots['default']?.(state.value) })
    },
  })

  const ItemIndicator = defineComponent({
    name: `Sectile${options.componentName}ItemIndicator`,
    inheritAttrs: false,
    props: { ...cascadeChoicePartProps, ...conditionalPresenceProps },
    slots: Object as SlotsType<{ default: (props: CascadeChoiceItemSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(`${options.componentName}ItemIndicator`)
      const item = useItem(`${options.componentName}ItemIndicator`)
      return (): VNodeChild => {
        const state = item.state.value
        return h(Primitive, mergeProps(attrs, {
          as: props.as,
          asChild: props.asChild,
          elementRef: (element: unknown) => root.indicatorPresence.register(state.value, element),
          hidden: !root.indicatorPresence.isPresent(state.value, state.selected, props.forcePresent),
          'aria-hidden': 'true',
          'data-scope': options.scope,
          'data-part': 'item-indicator',
          'data-state': state.selected ? 'checked' : 'unchecked',
        }), { default: () => slots['default']?.(state) })
      }
    },
  })

  const ItemChevron = defineComponent({
    name: `Sectile${options.componentName}ItemChevron`,
    inheritAttrs: false,
    props: cascadeChoicePartProps,
    slots: Object as SlotsType<{ default: (props: CascadeChoiceItemSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const item = useItem(`${options.componentName}ItemChevron`)
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        hidden: !item.state.value.branch,
        'aria-hidden': 'true',
        'data-scope': options.scope,
        'data-part': 'item-chevron',
      }), { default: () => slots['default']?.(item.state.value) })
    },
  })

  return Object.freeze({ Column, Item, ItemIndicator, ItemChevron })
}

export interface CascadeChoiceOwnerOptions {
  readonly nodes: () => readonly TreeNodeInput<string>[]
  readonly disabledItems: () => readonly string[]
  /** What the owner holds, or undefined for a control that keeps the value itself. */
  readonly owned: () => string | null | undefined
  readonly initial: string | null
  readonly highlight: OwnedHighlight
  readonly policies: () => CascadeListPolicies<string> | undefined
}

/** What the owner of a cascade holds, as a connection takes it. */
export interface CascadeOwnerValues {
  readonly value?: string | null
  readonly highlightedValue?: string | null
}

/** What a new connection starts from. */
export interface CascadeSeed extends CascadeOwnerValues {
  readonly defaultValue?: string | null
  readonly defaultHighlightedValue?: string | null
  readonly defaultPath?: readonly string[]
}

export interface CascadeChoiceOwner {
  readonly controlled: boolean
  /** Equal nodes that a wrapper builds in each render count as one tree. */
  readonly nodes: ComputedRef<readonly TreeNodeInput<string>[]>
  readonly tree: ComputedRef<Tree<string>>
  readonly disabledItems: ComputedRef<readonly string[]>
  readonly disabledIDs: ComputedRef<ReadonlySet<string>>
  readonly branchItems: ComputedRef<ReadonlySet<string>>
  readonly state: Readonly<ShallowRef<CascadeListState<string>>>
  readonly item: CascadeChoiceItemAccess
  /** The open path and its columns stay the same objects while a step only moves the highlight. */
  readonly path: ComputedRef<readonly string[]>
  readonly columns: ComputedRef<readonly (readonly string[])[]>
  readonly valuePath: ComputedRef<readonly string[]>
  /** The value to show. What an owner gave shows also while its item is not there yet. */
  readonly value: ComputedRef<string | null>
  /** The value for a connection and for a form. A value whose item is not there yet waits for it. */
  known(): string | null
  /** `opening` says that a person enters with the connection, so it starts without a highlight that nobody named. */
  seed(opening?: boolean): CascadeSeed
  /** The values that the application holds, for a connection that has the nodes of now. */
  ownerValues(): CascadeOwnerValues
  /** Shows what a connection holds. */
  accept(state: CascadeListState<string>): void
  /** Shows what the application holds now, while there is no connection. */
  renew(): void
  /** Puts the highlight and the columns where a visit starts. */
  rest(): void
  /** Starts again from the value of the owner, or from the first value. */
  reset(): void
  /** Takes over changed nodes, and says what left with them and has to be told. `focused` keeps a new value from moving the highlight. */
  follow(previous: Tree<string>, focused: boolean): { readonly value: boolean; readonly highlight: boolean }
  /** The options of the native select that submits the value: every item a person can pick, and the value itself. */
  submissionOptions(textValue: ((id: string) => string) | undefined): VNode[]
  /** Writes the value into that select. A browser that comes back to a page restores what the select held before. */
  submit(select: HTMLSelectElement | null): void
}

/** The value, the open columns and the highlight of a cascade. They stay while its nodes and its connection change. */
export function useCascadeChoiceOwner(options: CascadeChoiceOwnerOptions): CascadeChoiceOwner {
  const { highlight } = options
  const nodes = computed<readonly TreeNodeInput<string>[]>((previous) => {
    const next = options.nodes()
    return previous !== undefined && sameNodes(previous, next)
      ? previous
      : Object.freeze(next.map(({ id, parentID }) => ({ id, parentID })))
  })
  const tree = useAccepted(() => expect(tryCreateTree(nodes.value)))
  const local = shallowRef(options.initial)
  const controlled = options.owned() !== undefined
  const held = computed(() => controlled ? options.owned() as string | null : local.value)
  const chosen = computed(() => held.value !== null && tree.value.has(held.value) ? held.value : null)
  const value = computed(() => controlled ? held.value : chosen.value)
  const known = (id: string | null): string | null => id !== null && tree.value.has(id) ? id : null
  // Where the first visit starts, if the application says so. Later ones start at the value.
  let entry = highlight.initial
  const start = (): CascadeListState<string> => createCascadeListState(tree.value, {
    value: chosen.value,
    ...(highlight.controlled ? { highlighted: known(highlight.held()) } : entry === undefined ? {} : { highlighted: known(entry) }),
  })
  const state = shallowRef(start())
  const rest = (): void => {
    entry = undefined
    state.value = start()
    highlight.rest(chosen.value)
  }
  const path = computed<readonly string[]>((previous) => keepIDs(previous, state.value.path))
  const disabledItems = computed<readonly string[]>((previous) => keepIDs(previous, options.disabledItems().filter((id) => tree.value.has(id))))
  const disabledIDs = computed(() => new Set(disabledItems.value))
  const selectable = computed(() => new Set(nodes.value.map(({ id }) => id)
    .filter((id) => isCascadeListSelectable(tree.value, id, options.policies()))))
  return {
    controlled, nodes, tree, value, state, path, disabledItems, disabledIDs,
    item: {
      isSelected: projectActiveItem(() => value.value),
      isHighlighted: projectActiveItem(() => state.value.highlighted),
      isExpanded: projectItemMembership(() => path.value),
    },
    branchItems: computed(() => new Set(nodes.value.filter(({ id }) => tree.value.isLeaf(id) === false).map(({ id }) => id))),
    submissionOptions: (textValue) => [
      h('option', { value: '', selected: chosen.value === null }),
      ...nodes.value.filter(({ id }) => id === chosen.value || selectable.value.has(id)).map(({ id }) => h('option', {
        // The value counts for the form also when nobody can choose it any more.
        value: id, selected: id === chosen.value, disabled: id !== chosen.value && disabledIDs.value.has(id),
      }, textValue?.(id) ?? id)),
    ],
    columns: computed(() => getCascadeListColumns(tree.value, { value: null, highlighted: null, path: path.value })),
    valuePath: computed(() => getCascadeListValuePath(tree.value, chosen.value)),
    submit: (select) => { if (select !== null) select.value = chosen.value ?? '' },
    known: () => chosen.value,
    seed: (opening = false) => {
      const { highlighted, path } = state.value, value = chosen.value, unnamed = opening && !highlight.controlled && entry === undefined
      return {
        ...(controlled ? { value } : { defaultValue: value }),
        ...(highlight.controlled ? { highlightedValue: highlighted } : { defaultHighlightedValue: unnamed ? null : highlighted }),
        ...(unnamed ? {} : { defaultPath: path }),
      }
    },
    ownerValues: () => ({
      ...(controlled ? { value: chosen.value } : {}),
      ...(highlight.controlled ? { highlightedValue: known(highlight.held()) } : {}),
    }),
    accept: (next) => {
      state.value = next
      // A value that waits for its item stays until a person or the owner replaces it.
      if (next.value !== null || chosen.value !== null) local.value = next.value
    },
    renew: () => {
      state.value = expect(synchronizeCascadeListState(tree.value, state.value, {
        value: chosen.value, ...(highlight.controlled ? { highlighted: known(highlight.held()) } : {}),
      }))
    },
    rest,
    reset: () => {
      local.value = options.initial
      rest()
    },
    follow: (previous, focused) => {
      const followed = followHighlight(highlight.held(), { has: (id) => tree.value.has(id), had: (id) => previous.has(id) }, null)
      // The cascade itself knows best what takes the place of a highlighted item that left.
      state.value = expect(synchronizeCascadeListState(tree.value, state.value, {
        value: chosen.value, focused, ...(highlight.controlled && !followed.left ? { highlighted: followed.current } : {}),
      }))
      const left = held.value !== null && chosen.value === null && previous.has(held.value)
      if (left) local.value = null
      return { value: left && controlled, highlight: followed.left }
    },
  }
}

function sameNodes(left: readonly TreeNodeInput<string>[], right: readonly TreeNodeInput<string>[]): boolean {
  return left.length === right.length
    && left.every((node, index) => node.id === right[index]!.id && node.parentID === right[index]!.parentID)
}
