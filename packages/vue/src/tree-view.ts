import { computed, defineComponent, h, mergeProps, watch, type PropType, type SlotsType, type VNodeChild } from 'vue'
import { tryCreateTree } from '@sectile/core/tree'
import type { TreeViewState, TreeViewValues } from '@sectile/core/tree-view'
import type { TypeaheadRules } from '@sectile/core/typeahead'
import {
  connectTreeView,
  createTreeViewController,
  getTreeViewItemAttributes,
  getTreeViewRootAttributes,
  type TreeNodeInput,
  type TreeViewConfiguration,
  type TreeViewConnection,
  type TreeViewController,
  type TreeViewSelectionMode,
} from '@sectile/dom/tree-view'
import { useHostDirection } from './host-provider.js'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { captureCollectionSlot, expect, keepIDs, useAccepted } from './internal/collection.js'
import { keepNodes, useCompositeControl } from './internal/composite-control.js'
import { selectionValue, selectionValueProp, type SelectionValue, type TypedInstance, type TypedProps } from './internal/selection-value.js'
import { createTreeGroup, createTreeItem, createTreeDisclosure, ownedTreeValues, provideTreeParts, treeRowPlace, treeSlotAccess } from './internal/tree-parts.js'
import { useNamedTypeahead } from './internal/typeahead.js'
import type { ConditionalPresenceProps } from './presence/conditional-presence.js'
export type { TypeaheadRules } from '@sectile/core/typeahead'

/** The chosen item or null, and a list for a tree of several choices. */
export type TreeViewValue<Mode extends TreeViewSelectionMode = TreeViewSelectionMode> = SelectionValue<Mode>

export interface TreeViewRootProps<Mode extends TreeViewSelectionMode = TreeViewSelectionMode> {
  readonly nodes: readonly TreeNodeInput<string>[]
  /** Whether one item can be chosen or several. Defaults to `single`. */
  readonly selectionMode?: Mode
  /** A value whose item is not there yet shows as not chosen and stays, until a person chooses another single one. */
  readonly modelValue?: TreeViewValue<Mode>
  readonly defaultValue?: TreeViewValue<Mode>
  readonly expandedValues?: readonly string[]
  readonly defaultExpandedValues?: readonly string[]
  readonly highlightedValue?: string | null
  readonly defaultHighlightedValue?: string | null
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  /** The name of an item as a person reads it. Typed letters find items only when it is given. */
  readonly textValue?: (id: string) => string
  /** How typed letters are compared with the names, and how long they wait for the next one. */
  readonly typeahead?: TypeaheadRules
  readonly policies?: TreeViewPolicies<string>
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
/** A new function is asked for every item, so keep the same one while its answers stay the same. */
export interface TreeViewPolicies<ID extends string = string> { readonly eligible?: (id: ID) => boolean }

export type TreeViewEligiblePredicate<ID extends string = string> = NonNullable<TreeViewPolicies<ID>['eligible']>
export type TreeViewTextValueResolver = NonNullable<TreeViewRootProps['textValue']>
export interface TreeViewRootSlotProps<Mode extends TreeViewSelectionMode = TreeViewSelectionMode> {
  readonly value: TreeViewValue<Mode>; readonly expandedValues: readonly string[]; readonly highlightedValue: string | null; readonly disabled: boolean; readonly: boolean
  /** Children of `parent`, or the roots for `null`, from the root's own tree index. */
  getChildren(parent: string | null): readonly string[]
  isBranch(id: string): boolean
}
export interface TreeViewItemSlotProps extends Omit<TreeViewRootSlotProps, 'value' | 'getChildren' | 'isBranch'> { readonly value: string; readonly selectedValues: readonly string[]; readonly selected: boolean; readonly expanded: boolean; readonly highlighted: boolean; readonly disabled: boolean }
export interface TreeViewPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface TreeViewItemProps extends TreeViewPartProps {
  readonly value: string
  /** Name the item in `disabledItems` of the root, so the keys pass it as well. */
  readonly disabled?: never
}
export interface TreeViewGroupProps extends TreeViewPartProps, ConditionalPresenceProps { readonly for: string }
/** `present` stays true through an exit transition, so a group can unmount once it ends. */
export interface TreeViewGroupSlotProps extends TreeViewRootSlotProps { readonly present: boolean }
type TreeViewRootEmits<Mode extends TreeViewSelectionMode> = {
  'update:modelValue': [value: TreeViewValue<Mode>]; 'update:expandedValues': [value: readonly string[]]; 'update:highlightedValue': [value: string | null]
}
interface TreeViewRootExpose { readonly element: HTMLElement | null; focus(options?: FocusOptions): void }

const TreeViewRootImplementation = /* @__PURE__ */ defineComponent({
  name: 'SectileTreeViewRoot', inheritAttrs: false,
  props: {
    nodes: { type: Array as PropType<readonly TreeNodeInput<string>[]>, required: true },
    selectionMode: { type: String as PropType<TreeViewSelectionMode>, default: 'single' },
    modelValue: selectionValueProp, defaultValue: selectionValueProp,
    expandedValues: { type: Array as PropType<readonly string[]>, default: undefined }, defaultExpandedValues: { type: Array as PropType<readonly string[]>, default: () => [] },
    highlightedValue: { type: String as PropType<string | null>, default: undefined }, defaultHighlightedValue: { type: String as PropType<string | null>, default: null },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] }, disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false },
    label: { type: String, default: undefined }, policies: { type: Object as PropType<TreeViewPolicies<string>>, default: undefined },
    textValue: { type: Function as PropType<TreeViewTextValueResolver>, default: undefined }, typeahead: { type: Object as PropType<TypeaheadRules>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_value: TreeViewValue): boolean => true, 'update:expandedValues': (_value: readonly string[]): boolean => true, 'update:highlightedValue': (_value: string | null): boolean => true },
  slots: Object as SlotsType<{ default: (props: TreeViewRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots, expose }) {
    type Configuration = TreeViewConfiguration<string>
    const direction = useHostDirection()
    const nodes = computed<readonly TreeNodeInput<string>[]>((previous) => keepNodes(previous, props.nodes))
    const tree = useAccepted(() => expect(tryCreateTree(nodes.value)))
    const disabledItems = computed<readonly string[]>((previous) => keepIDs(previous, props.disabledItems.filter((id) => tree.value.has(id))))
    const eligible = computed(() => props.policies?.eligible)
    const typeahead = useNamedTypeahead(props)
    const control = useCompositeControl<TreeViewState<string>, Configuration, TreeViewValues<string>, TreeViewController<string>, TreeViewConnection<string>>({
      configuration: computed<Configuration>(() => ({
        tree: tree.value, selectionMode: props.selectionMode, disabledItems: disabledItems.value,
        disabled: props.disabled, readOnly: props.readonly, direction: direction.value,
        ...(eligible.value === undefined ? {} : { policies: { eligible: eligible.value } }),
        ...(typeahead.value === undefined ? {} : { typeahead: typeahead.value }),
      })),
      values: ownedTreeValues<TreeViewState<string>, Configuration, TreeViewSelectionMode>('TreeViewRoot', props, {
        emit, mode: () => props.selectionMode, current: (state) => state.cursor.current,
      }),
      create: createTreeViewController<string>,
      connect: (controller, root) => {
        const connection = connectTreeView({ controller, root })
        connection.setTreeAttributes(props.label)
        return connection
      },
    })
    const { configuration, connected } = control
    watch(() => props.label, (label) => { connected.current()?.setTreeAttributes(label) })

    const disabled = computed(() => configuration.value.disabled === true || !connected.active.value)
    const disabledSet = computed(() => new Set(configuration.value.disabledItems))
    const isDisabled = (id: string): boolean => disabled.value || disabledSet.value.has(id) || configuration.value.policies?.eligible?.(id) === false
    const access = treeSlotAccess(() => configuration.value.tree)
    const state = computed<TreeViewRootSlotProps>(() => ({
      value: selectionValue(control.state.value.selection.selected, props.selectionMode), expandedValues: control.state.value.expansion.ids,
      highlightedValue: control.state.value.cursor.current, disabled: disabled.value, readonly: props.readonly, ...access,
    }))
    // A boolean keeps root rendering independent of ordinary highlight movement.
    const currentAvailable = computed(() => {
      const { current } = control.state.value.cursor
      return current !== null && !isDisabled(current)
    })
    const slot = captureCollectionSlot(() => state.value)
    provideTreeParts({
      scope: 'tree-view', state, slot: () => slot.value, isDisabled,
      itemAttributes: (id, { highlighted, ...item }) => getTreeViewItemAttributes({
        ...treeRowPlace(configuration.value.tree, id), ...item, current: highlighted,
      }),
      items: connected.registry((connection, element, id) => { connection.setItemAttributes(element, { id }) },
        (connection, element, id) => { connection.releaseItem(element, id) }),
      disclosures: connected.registry((connection, element, id) => { connection.setDisclosureAttributes(element, id) },
        (connection, element, id) => { connection.releaseDisclosure(element, id) }),
    })
    expose(connected.handle)
    return (): VNodeChild => {
      const label = props.label ?? attrs['aria-label'] as string | undefined
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: connected.setElement,
        ...getTreeViewRootAttributes({
          selectionMode: props.selectionMode, direction: direction.value, disabled: disabled.value, readOnly: props.readonly, currentAvailable: currentAvailable.value,
          ...(label === undefined ? {} : { label }),
        }),
        'data-scope': 'tree-view', 'data-part': 'root',
      }), { default: () => slots['default']?.(slot.live) })
    }
  },
})

type TreeViewRootSlots<Mode extends TreeViewSelectionMode> = { default: (props: TreeViewRootSlotProps<Mode>) => VNodeChild }
type TreeViewRootComponent = new <Mode extends TreeViewSelectionMode = 'single'>(props: TypedProps<TreeViewRootProps<Mode>, TreeViewRootEmits<Mode>>) =>
  TypedInstance<TreeViewRootProps<Mode>, TreeViewRootEmits<Mode>, TreeViewRootSlots<Mode>, TreeViewRootExpose>
export const TreeViewRoot: TreeViewRootComponent = TreeViewRootImplementation as unknown as TreeViewRootComponent

export type TreeViewValueChangeHandler<Mode extends TreeViewSelectionMode = TreeViewSelectionMode> = (value: TreeViewValue<Mode>) => void
export type TreeViewExpandedValuesChangeHandler = (value: readonly string[]) => void
export type TreeViewHighlightedValueChangeHandler = (value: string | null) => void

export const TreeViewGroup = /* @__PURE__ */ createTreeGroup('SectileTreeViewGroup', 'tree-view')
export const TreeViewItem = /* @__PURE__ */ createTreeItem('SectileTreeViewItem', 'tree-view')
export const TreeViewDisclosure = /* @__PURE__ */ createTreeDisclosure('SectileTreeViewDisclosure', 'tree-view')
export type { TreeNodeInput, TreeViewSelectionMode }
