import { computed, defineComponent, h, inject, mergeProps, provide,
  type ComputedRef, type PropType, type SlotsType, type VNodeChild } from 'vue'
import type { CheckboxValue } from '@sectile/core/checkbox'
import type { Tree } from '@sectile/core/tree'
import type { TreeViewState } from '@sectile/core/tree-view'
import { getDisclosureAccessibilityAttributes } from '@sectile/dom/tree-view'
import { Primitive, type PrimitiveAs } from '../primitive.js'
import type { TreeViewGroupSlotProps, TreeViewRootSlotProps, TreeViewItemSlotProps } from '../tree-view.js'
import { conditionalPresenceProps, useConditionalPresence } from '../presence/conditional-presence.js'
import { projectActiveItem, projectItemMembership } from './collection.js'
import { ownedCursor, ownedIDs } from './composite-control.js'
import { useItemElement, type ElementRegistry } from './element-connection.js'
import { selectionIDs, selectionValue, type SelectionMode, type SelectionValue } from './selection-value.js'

export interface TreePartContext {
  readonly scope: 'tree-view' | 'checkbox-tree' | 'tree-select'
  readonly state: ComputedRef<TreeViewRootSlotProps>
  slot(): TreeViewRootSlotProps
  readonly items: ElementRegistry
  readonly disclosures: ElementRegistry
  /** Whether the row cannot be used, by itself or with the whole tree. */
  isDisabled(id: string): boolean
  /** Whether the branch of the row cannot be opened or closed. Defaults to {@link isDisabled}. */
  isFixed?(id: string): boolean
  /** The state of its checkbox, for a tree whose rows have one. */
  getChecked?(id: string): CheckboxValue
  /** What the row shows, from the DOM owner of these attributes. */
  itemAttributes(id: string, state: TreeItemState): Readonly<Record<string, unknown>>
}

const key = /* @__PURE__ */ Symbol('SectileTreeParts')
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } }
interface ProjectedTreeParts extends TreePartContext {
  isHighlighted(id: string): boolean
  isSelected(id: string): boolean
  isExpanded(id: string): boolean
}
export function provideTreeParts(context: TreePartContext): void {
  provide<ProjectedTreeParts>(key, {
    ...context,
    isHighlighted: projectActiveItem(() => context.state.value.highlightedValue),
    isSelected: projectItemMembership(() => selectionIDs(context.state.value.value)),
    isExpanded: projectItemMembership(() => context.state.value.expandedValues),
  })
}
function useRoot(part: string, scope: TreePartContext['scope']): ProjectedTreeParts {
  const root = inject<ProjectedTreeParts>(key)
  if (!root || root.scope !== scope) throw new TypeError(`${part.replace(/^Sectile/u, '')} must be used inside ${scope === 'tree-view' ? 'TreeViewRoot' : scope === 'checkbox-tree' ? 'CheckboxTreeRoot' : 'TreeSelectRoot'}.`)
  return root
}

const noChildren: readonly string[] = /* @__PURE__ */ Object.freeze([])

/** What a tree tells its own slot of its rows. The functions stay the same ones while the rows change. */
export function treeSlotAccess(read: () => Tree<string> | undefined): Pick<TreeViewRootSlotProps, 'getChildren' | 'isBranch'> {
  return {
    getChildren: (parent) => (parent === null ? read()?.roots.ids : read()?.childrenOf(parent)?.ids) ?? noChildren,
    isBranch: (id) => read()?.isLeaf(id) === false,
  }
}

/** The place of a row in its tree. A row that the tree does not have shows as one without children. */
export function treeRowPlace(tree: Tree<string>, id: string): { readonly level: number; readonly leaf: boolean } {
  return { level: (tree.depthOf(id) ?? 0) + 1, leaf: tree.isLeaf(id) !== false }
}

interface TreeValueProps<Mode extends SelectionMode> {
  readonly modelValue?: SelectionValue<Mode> | undefined; readonly defaultValue?: SelectionValue<Mode> | undefined
  readonly expandedValues?: readonly string[] | undefined; readonly defaultExpandedValues: readonly string[]
  readonly highlightedValue?: string | null | undefined; readonly defaultHighlightedValue: string | null
}
type TreeValueEmit<Mode extends SelectionMode> =
  & ((event: 'update:modelValue', value: SelectionValue<Mode>) => void)
  & ((event: 'update:expandedValues', value: readonly string[]) => void)
  & ((event: 'update:highlightedValue', value: string | null) => void)

/** The values that the owner of a tree may hold: what is chosen, which branches are open and where the person is. */
export function ownedTreeValues<
  State extends Pick<TreeViewState<string>, 'selection' | 'expansion'>, Configuration extends { readonly tree: Tree<string> }, Mode extends SelectionMode,
>(
  component: string, props: TreeValueProps<Mode>,
  { emit, current, mode, holds = (tree, id) => tree.has(id) }: {
    readonly emit: TreeValueEmit<Mode>
    /** The row where the person is. */
    readonly current: (state: State) => string | null
    readonly mode: () => Mode
    /** Whether the row has a value of its own. */
    readonly holds?: (tree: Tree<string>, id: string) => boolean
  },
) {
  return {
    value: ownedIDs<State, Configuration>({
      name: [component, 'modelValue'], read: () => props.modelValue === undefined ? undefined : selectionIDs(props.modelValue),
      initial: selectionIDs(props.defaultValue), single: () => mode() === 'single',
      kept: (state) => state.selection.selected, has: ({ tree }, id) => holds(tree, id), tell: (ids) => { emit('update:modelValue', selectionValue(ids, mode())) },
    }),
    expandedValues: ownedIDs<State, Configuration>({
      name: [component, 'expandedValues'], read: () => props.expandedValues, initial: props.defaultExpandedValues,
      kept: (state) => state.expansion.ids, has: ({ tree }, id) => tree.isLeaf(id) === false, tell: (value) => { emit('update:expandedValues', value) },
    }),
    highlightedValue: ownedCursor<State, Configuration>({
      name: [component, 'highlightedValue'], read: () => props.highlightedValue, initial: props.defaultHighlightedValue,
      kept: current, has: ({ tree }, id) => tree.has(id), tell: (value) => { emit('update:highlightedValue', value) },
    }),
  }
}

export interface TreeItemState {
  readonly value: string
  readonly selected: boolean
  readonly expanded: boolean
  readonly highlighted: boolean
  readonly disabled: boolean
  readonly checked?: CheckboxValue
}

function itemSlot(root: ProjectedTreeParts, local: TreeItemState): TreeViewItemSlotProps {
  const state = root.slot()
  return {
    get expandedValues() { return state.expandedValues },
    get highlightedValue() { return state.highlightedValue },
    get readonly() { return state.readonly },
    get selectedValues() { return selectionIDs(state.value) },
    ...local,
  }
}

function projectTreeItem(root: ProjectedTreeParts, readID: () => string): ComputedRef<TreeItemState> {
  return computed<TreeItemState>((previous) => {
    const id = readID()
    const next: TreeItemState = {
      value: id, selected: root.isSelected(id), expanded: root.isExpanded(id), highlighted: root.isHighlighted(id),
      disabled: root.isDisabled(id), ...(root.getChecked === undefined ? {} : { checked: root.getChecked(id) }),
    }
    return previous !== undefined
      && previous.value === next.value && previous.selected === next.selected && previous.expanded === next.expanded
      && previous.highlighted === next.highlighted && previous.disabled === next.disabled && previous.checked === next.checked
      ? previous : next
  })
}

export function createTreeGroup(name: string, scope: TreePartContext['scope']) {
  return defineComponent({
    name, inheritAttrs: false,
    props: { for: { type: String, required: true }, ...partProps, ...conditionalPresenceProps },
    slots: Object as SlotsType<{ default: (props: TreeViewGroupSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name, scope)
      const expanded = computed(() => root.isExpanded(props.for))
      const presence = useConditionalPresence(expanded, computed(() => props.forcePresent))
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: presence.register,
        role: 'group', hidden: presence.hidden.value,
        ...(!expanded.value && presence.present.value ? { inert: true, 'aria-hidden': 'true' } : {}),
        'data-scope': scope, 'data-part': 'group', 'data-state': expanded.value ? 'open' : 'closed',
      }), { default: () => slots['default']?.({ ...root.slot(), present: presence.present.value }) })
    },
  })
}

export function createTreeItem(name: string, scope: TreePartContext['scope']) {
  return defineComponent({
    name, inheritAttrs: false,
    props: { value: { type: String, required: true }, disabled: { type: null as unknown as PropType<never> }, ...partProps },
    slots: Object as SlotsType<{ default: (props: TreeViewItemSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name, scope), state = projectTreeItem(root, () => props.value)
      const elementRef = useItemElement(() => props.value, root.items)
      return (): VNodeChild => {
        const { checked, selected, expanded, highlighted, disabled } = state.value
        return h(Primitive, mergeProps(attrs, {
          as: props.as, asChild: props.asChild, elementRef,
          [`data-sectile-${scope}-item`]: props.value, 'data-scope': scope, 'data-part': 'item',
          'data-selected': selected ? '' : undefined, 'data-expanded': expanded ? '' : undefined,
          'data-highlighted': highlighted ? '' : undefined, 'data-disabled': disabled ? '' : undefined,
          ...root.itemAttributes(props.value, state.value),
          ...(checked === undefined ? {} : { 'data-state': checked === 'mixed' ? 'indeterminate' : checked ? 'checked' : 'unchecked' }),
        }), { default: () => slots['default']?.(itemSlot(root, state.value)) })
      }
    },
  })
}

export function createTreeDisclosure(name: string, scope: TreePartContext['scope']) {
  return defineComponent({
    name, inheritAttrs: false,
    props: { for: { type: String, required: true }, as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' }, asChild: { type: Boolean, default: false } },
    slots: Object as SlotsType<{ default: (props: TreeViewItemSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name, scope), state = projectTreeItem(root, () => props.for)
      const elementRef = useItemElement(() => props.for, root.disclosures)
      return (): VNodeChild => {
        const { expanded } = state.value, button = props.as === 'button'
        const disabled = root.isFixed?.(props.for) ?? state.value.disabled
        return h(Primitive, mergeProps(attrs, {
          as: props.as, asChild: props.asChild, type: button ? 'button' : undefined, disabled: button ? disabled : undefined,
          elementRef,
          [`data-sectile-${scope}-disclosure`]: props.for, 'data-scope': scope, 'data-part': 'disclosure',
          'data-state': expanded ? 'open' : 'closed',
          ...getDisclosureAccessibilityAttributes({ button, expanded, disabled }),
        }), { default: () => slots['default']?.(itemSlot(root, state.value)) })
      }
    },
  })
}
