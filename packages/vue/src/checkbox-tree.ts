import { computed, defineComponent, h, mergeProps, watch,
  type DefineSetupFnComponent, type EmitsToProps, type PropType, type PublicProps, type SlotsType, type VNodeChild } from 'vue'
import type { CheckboxValue } from '@sectile/core/checkbox'
import { tryCreateTree, type TreeNodeInput } from '@sectile/core/tree'
import type { TreeViewState, TreeViewValues } from '@sectile/core/tree-view'
import type { TypeaheadRules } from '@sectile/core/typeahead'
import {
  connectCheckboxTree, createCheckboxTreeController, getCheckboxTreeItemAttributes,
  type CheckboxTreeConfiguration, type CheckboxTreeConnection, type CheckboxTreeController,
} from '@sectile/dom/checkbox-tree'
import { getTreeViewRootAttributes } from '@sectile/dom/tree-view'
import { useHostDirection } from './host-provider.js'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { captureCollectionSlot, expect, keepIDs, useAccepted } from './internal/collection.js'
import { keepNodes, useCompositeControl } from './internal/composite-control.js'
import { createTreeGroup, createTreeItem, createTreeDisclosure, ownedTreeValues, provideTreeParts, treeRowPlace, treeSlotAccess } from './internal/tree-parts.js'
import { useNamedTypeahead } from './internal/typeahead.js'
import type { TreeViewRootSlotProps, TreeViewItemSlotProps, TreeViewPartProps, TreeViewGroupProps } from './tree-view.js'
export type { TypeaheadRules } from '@sectile/core/typeahead'

export interface CheckboxTreeRootProps<ID extends string = string> {
  readonly nodes: readonly TreeNodeInput<ID>[]
  /** The checked rows without children. One that is not there yet stays in the value and shows once it comes. */
  readonly modelValue?: readonly NoInfer<ID>[]
  readonly defaultValue?: readonly NoInfer<ID>[]
  readonly expandedValues?: readonly NoInfer<ID>[]
  readonly defaultExpandedValues?: readonly NoInfer<ID>[]
  readonly highlightedValue?: NoInfer<ID> | null
  readonly defaultHighlightedValue?: NoInfer<ID> | null
  readonly disabledItems?: readonly NoInfer<ID>[]
  readonly disabledPropagation?: 'self' | 'subtree'
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  /** The name of a row as a person reads it. Typed letters find rows only when it is given. */
  readonly textValue?: (id: NoInfer<ID>) => string
  /** How typed letters are compared with the names, and how long they wait for the next one. */
  readonly typeahead?: TypeaheadRules
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export type CheckboxTreeTextValueResolver<ID extends string = string> = NonNullable<CheckboxTreeRootProps<ID>['textValue']>
export type CheckboxTreeRootSlotProps<ID extends string = string> = Omit<TreeViewRootSlotProps, 'value' | 'expandedValues' | 'highlightedValue'> & {
  readonly value: readonly ID[]; readonly expandedValues: readonly ID[]; readonly highlightedValue: ID | null
}
export interface CheckboxTreeItemProps extends TreeViewPartProps { readonly value: string; readonly disabled?: never }
export interface CheckboxTreeItemSlotProps extends TreeViewItemSlotProps { readonly checked: CheckboxValue }
export type CheckboxTreeGroupProps = TreeViewGroupProps
export interface CheckboxTreeDisclosureProps extends TreeViewPartProps { readonly for: string }
export type CheckboxTreeEmits<ID extends string = string> = {
  'update:modelValue': [value: readonly NoInfer<ID>[]]
  'update:expandedValues': [value: readonly NoInfer<ID>[]]
  'update:highlightedValue': [value: NoInfer<ID> | null]
}
export interface CheckboxTreeSlots<ID extends string = string> { default?: (state: CheckboxTreeRootSlotProps<ID>) => VNodeChild }
export interface CheckboxTreeExpose { readonly element: HTMLElement | null; focus(options?: FocusOptions): void }

const empty: readonly string[] = /* @__PURE__ */ Object.freeze([])

const CheckboxTreeRootImplementation = /* @__PURE__ */ defineComponent({
  name: 'SectileCheckboxTreeRoot', inheritAttrs: false,
  props: {
    nodes: { type: Array as PropType<readonly TreeNodeInput<string>[]>, required: true },
    modelValue: { type: Array as PropType<readonly string[]>, default: undefined }, defaultValue: { type: Array as PropType<readonly string[]>, default: () => empty },
    expandedValues: { type: Array as PropType<readonly string[]>, default: undefined }, defaultExpandedValues: { type: Array as PropType<readonly string[]>, default: () => empty },
    highlightedValue: { type: String as PropType<string | null>, default: undefined }, defaultHighlightedValue: { type: String as PropType<string | null>, default: null },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => empty }, disabledPropagation: { type: String as PropType<'self' | 'subtree'>, default: 'subtree' },
    disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false }, label: String,
    textValue: { type: Function as PropType<CheckboxTreeTextValueResolver>, default: undefined }, typeahead: { type: Object as PropType<TypeaheadRules>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_value: readonly string[]): boolean => true, 'update:expandedValues': (_value: readonly string[]): boolean => true, 'update:highlightedValue': (_value: string | null): boolean => true },
  slots: Object as SlotsType<CheckboxTreeSlots>,
  setup(props, { attrs, emit, slots, expose }) {
    type Configuration = CheckboxTreeConfiguration<string>
    const direction = useHostDirection()
    const nodes = computed<readonly TreeNodeInput<string>[]>((previous) => keepNodes(previous, props.nodes))
    const tree = useAccepted(() => expect(tryCreateTree(nodes.value)))
    const disabledItems = computed<readonly string[]>((previous) => keepIDs(previous, props.disabledItems.filter((id) => tree.value.has(id))))
    const typeahead = useNamedTypeahead(props)
    const { controller, state: accepted, configuration, connected } = useCompositeControl<TreeViewState<string>, Configuration, TreeViewValues<string>, CheckboxTreeController<string>, CheckboxTreeConnection<string>>({
      configuration: computed<Configuration>(() => ({
        tree: tree.value, disabledItems: disabledItems.value, disabledPropagation: props.disabledPropagation,
        disabled: props.disabled, readOnly: props.readonly, direction: direction.value,
        ...(typeahead.value === undefined ? {} : { typeahead: typeahead.value }),
      })),
      values: ownedTreeValues<TreeViewState<string>, Configuration>('CheckboxTreeRoot', props, {
        emit, current: (state) => state.cursor.current, holds: (rows, id) => rows.isLeaf(id) === true,
      }),
      create: createCheckboxTreeController<string>,
      connect: (control, root) => {
        const connection = connectCheckboxTree({ controller: control, root })
        connection.setTreeAttributes(props.label)
        return connection
      },
    })
    watch(() => props.label, (label) => { connected.current()?.setTreeAttributes(label) })

    const disabled = computed(() => configuration.value.disabled === true || !connected.active.value)
    const access = treeSlotAccess(() => configuration.value.tree)
    const state = computed<TreeViewRootSlotProps>(() => ({
      value: accepted.value.selection.selected, expandedValues: accepted.value.expansion.ids,
      highlightedValue: accepted.value.cursor.current, disabled: disabled.value, readonly: props.readonly, ...access,
    }))
    const slot = captureCollectionSlot(() => state.value)
    const selection = computed(() => accepted.value.selection)
    const vacant = computed(() => accepted.value.cursor.current === null)
    /** A person still goes to a row whose checkbox cannot be changed, and opens its branch. */
    const isLocked = (id: string): boolean => { void configuration.value; return controller.isDisabled(id) !== false }
    provideTreeParts({
      scope: 'checkbox-tree', state, slot: () => slot.value,
      isDisabled: (id) => disabled.value || isLocked(id),
      isFixed: () => disabled.value,
      getChecked: (id) => { void selection.value; void configuration.value; return controller.getChecked(id) ?? false },
      itemAttributes: (id, { highlighted, checked = false, expanded }) => getCheckboxTreeItemAttributes({
        ...treeRowPlace(configuration.value.tree, id), checked, expanded, current: highlighted, disabled: isLocked(id), rootDisabled: disabled.value,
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
          selectionMode: 'multiple', direction: direction.value, disabled: disabled.value, readOnly: props.readonly, currentAvailable: !vacant.value,
          ...(label === undefined ? {} : { label }),
        }),
        'data-scope': 'checkbox-tree', 'data-part': 'root',
      }), { default: () => slots.default?.(slot.live) })
    }
  },
})

type RootProps<ID extends string> = CheckboxTreeRootProps<ID> & PublicProps & EmitsToProps<CheckboxTreeEmits<ID>>
type RootInstance<ID extends string> = InstanceType<DefineSetupFnComponent<CheckboxTreeRootProps<ID>, CheckboxTreeEmits<ID>, SlotsType<CheckboxTreeSlots<ID>>>> & CheckboxTreeExpose
export const CheckboxTreeRoot: new <const ID extends string = string>(props: RootProps<ID>) => Omit<RootInstance<ID>, '$props'> & { readonly $props: RootProps<ID> } = CheckboxTreeRootImplementation as unknown as new <const ID extends string = string>(props: RootProps<ID>) => Omit<RootInstance<ID>, '$props'> & { readonly $props: RootProps<ID> }
export const CheckboxTreeGroup = /* @__PURE__ */ createTreeGroup('SectileCheckboxTreeGroup', 'checkbox-tree')
export const CheckboxTreeItem: DefineSetupFnComponent<CheckboxTreeItemProps, {}, SlotsType<{ default?: (state: CheckboxTreeItemSlotProps) => VNodeChild }>> = /* @__PURE__ */ createTreeItem('SectileCheckboxTreeItem', 'checkbox-tree') as unknown as DefineSetupFnComponent<CheckboxTreeItemProps, {}, SlotsType<{ default?: (state: CheckboxTreeItemSlotProps) => VNodeChild }>>
export const CheckboxTreeDisclosure: DefineSetupFnComponent<CheckboxTreeDisclosureProps, {}, SlotsType<{ default?: (state: CheckboxTreeItemSlotProps) => VNodeChild }>> = /* @__PURE__ */ createTreeDisclosure('SectileCheckboxTreeDisclosure', 'checkbox-tree') as unknown as DefineSetupFnComponent<CheckboxTreeDisclosureProps, {}, SlotsType<{ default?: (state: CheckboxTreeItemSlotProps) => VNodeChild }>>
