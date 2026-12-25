import {
  computed, defineComponent, h, inject, mergeProps, provide, watch,
  type ComputedRef, type InjectionKey, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import { tryCreateTreeGridModelFromRows, type TreeGridState, type TreeGridValues } from '@sectile/core/tree-grid'
import {
  connectTreeGrid,
  createTreeGridController,
  getDisclosureAccessibilityAttributes,
  getTreeGridCellAttributes,
  getTreeGridRootAttributes,
  getTreeGridRowAttributes,
  type TreeGridConfiguration,
  type TreeGridConnection,
  type TreeGridController,
  type TreeGridEditMode,
  type TreeGridPolicies,
  type TreeGridRowInput,
} from '@sectile/dom/tree-grid'
import { useHostDirection } from './host-provider.js'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { captureCollectionSlot, expect, keepIDs, projectActiveItem, projectItemMembership, useAccepted } from './internal/collection.js'
import { keepCells, keepNodes, keepRules, ownedCellValues, ownedIDs, useCompositeControl } from './internal/composite-control.js'
import { useItemElement, type ElementRegistry } from './internal/element-connection.js'
import {
  conditionalPresenceProps,
  useConditionalPresence,
  type ConditionalPresenceProps,
} from './presence/conditional-presence.js'

export interface TreeGridRootProps {
  /** The rows in any order. They are shown in the order of the tree. */
  readonly rows: readonly TreeGridRowInput<string, string>[]
  /** Column labels rendered by TreeGridHeader, which counts as the first row of the grid. */
  readonly headers?: readonly string[]
  /** The text of a cell, which fills its TreeGridEditor and comes back when an edit is cancelled. */
  readonly getCellValue?: (id: string) => string
  /** Saves what is typed in a TreeGridEditor. */
  readonly setCellValue?: (id: string, value: string) => void
  /** A cell that is not there yet stays in the value and shows once it comes, until a person chooses another one. */
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly expandedValue?: readonly string[]
  readonly defaultExpandedValue?: readonly string[]
  readonly highlightedValue?: string | null
  readonly defaultHighlightedValue?: string | null
  readonly editMode?: TreeGridEditMode
  readonly defaultEditMode?: TreeGridEditMode
  /** The cells that nobody can use. The keys pass them. */
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  /** New functions are asked for every cell, so keep the same ones while their answers stay the same. */
  readonly policies?: TreeGridPolicies<string>
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export type TreeGridCellValueResolver = NonNullable<TreeGridRootProps['getCellValue']>
export type TreeGridCellValueSetter = NonNullable<TreeGridRootProps['setCellValue']>
/** A row as the tree shows it now. */
export interface TreeGridShownRow {
  readonly id: string
  /** One-based depth in the tree. */
  readonly level: number
  /** Whether the row has rows under it. */
  readonly expandable: boolean
  readonly expanded: boolean
}
export interface TreeGridRootSlotProps {
  /** The rows whose parents are all open, in the order in which they are shown. */
  readonly rows: readonly TreeGridShownRow[]
  readonly value: string | null; readonly expandedValue: readonly string[]; readonly highlightedValue: string | null; readonly editMode: TreeGridEditMode; readonly disabled: boolean; readonly: boolean
}
export interface TreeGridRowSlotProps extends TreeGridRootSlotProps { readonly value: string; readonly level: number; readonly expandable: boolean; readonly expanded: boolean }
export interface TreeGridCellSlotProps extends TreeGridRootSlotProps { readonly value: string; readonly selected: boolean; readonly highlighted: boolean; readonly editing: boolean; readonly disabled: boolean }
export interface TreeGridPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface TreeGridHeaderCellProps extends TreeGridPartProps { readonly columnIndex: number }
export interface TreeGridHeaderCellSlotProps { readonly columnIndex: number; readonly label: string }
export interface TreeGridGroupProps extends TreeGridPartProps, ConditionalPresenceProps { readonly for: string }
export interface TreeGridEditorProps extends ConditionalPresenceProps { readonly for: string; readonly label?: string }

interface Context {
  readonly slot: ReturnType<typeof captureCollectionSlot<TreeGridRootSlotProps>>
  isSelected(id: string): boolean
  isHighlighted(id: string): boolean
  isExpanded(id: string): boolean
  isDisabled(id: string): boolean
  /** The place of a row among the shown ones, which the header row comes before. */
  rowIndexOf(id: string): number | undefined
  placeOf(id: string): Pick<TreeGridShownRow, 'level' | 'expandable'>
  columnIndexOf(id: string): number | null
  textOf(id: string): string | undefined
  readonly headers: ComputedRef<readonly string[]>
  readonly rows: ElementRegistry
  readonly cells: ElementRegistry
  readonly disclosures: ElementRegistry
  readonly editors: ElementRegistry
}
const key: InjectionKey<Context> = Symbol('SectileTreeGridRoot')
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } }

export const TreeGridRoot = defineComponent({
  name: 'SectileTreeGridRoot', inheritAttrs: false,
  props: {
    rows: { type: Array as PropType<readonly TreeGridRowInput<string, string>[]>, required: true },
    headers: { type: Array as PropType<readonly string[]>, default: () => [] },
    getCellValue: { type: Function as PropType<TreeGridCellValueResolver>, default: undefined }, setCellValue: { type: Function as PropType<TreeGridCellValueSetter>, default: undefined },
    modelValue: { type: String as PropType<string | null>, default: undefined }, defaultValue: { type: String as PropType<string | null>, default: null },
    expandedValue: { type: Array as PropType<readonly string[]>, default: undefined }, defaultExpandedValue: { type: Array as PropType<readonly string[]>, default: () => [] },
    highlightedValue: { type: String as PropType<string | null>, default: undefined }, defaultHighlightedValue: { type: String as PropType<string | null>, default: null },
    editMode: { type: String as PropType<TreeGridEditMode>, default: undefined }, defaultEditMode: { type: String as PropType<TreeGridEditMode>, default: 'navigation' },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] }, disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false },
    label: { type: String, default: undefined }, policies: { type: Object as PropType<TreeGridPolicies<string>>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_value: string | null): boolean => true, 'update:expandedValue': (_value: readonly string[]): boolean => true, 'update:highlightedValue': (_value: string | null): boolean => true, 'update:editMode': (_value: TreeGridEditMode): boolean => true },
  slots: Object as SlotsType<{ default: (props: TreeGridRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots, expose }) {
    type State = TreeGridState<string, string>
    type Configuration = TreeGridConfiguration<string, string>
    const direction = useHostDirection()
    const nodes = computed<ReturnType<typeof keepNodes>>((previous) => keepNodes(previous, props.rows))
    const cells = computed<ReturnType<typeof keepCells>>((previous) => keepCells(previous, props.rows.map((row) => row.cells)))
    const created = computed(() => tryCreateTreeGridModelFromRows(
      nodes.value.map((node, index) => ({ ...node, cells: cells.value[index]! }))))
    const headers = computed<readonly string[]>((previous) => keepIDs(previous, props.headers))
    const headerRows = computed(() => headers.value.length === 0 ? 0 : 1)
    const model = useAccepted(() => {
      const next = expect(created.value)
      if (headerRows.value > 0 && headers.value.length < next.grid.columnCount) throw new TypeError('TreeGrid headers must label every data column.')
      return next
    })
    const columnCount = computed(() => Math.max(model.value.grid.columnCount, headers.value.length))
    const disabledItems = computed<readonly string[]>((previous) =>
      keepIDs(previous, props.disabledItems.filter((id) => model.value.grid.positionOf(id) !== null)))
    const policies = computed<TreeGridPolicies<string> | undefined>((previous) => keepRules(previous, props.policies))
    const { controller, state: accepted, configuration, connected } = useCompositeControl<State, Configuration, TreeGridValues<string, string>, TreeGridController<string, string>, TreeGridConnection<string, string>>({
      configuration: computed<Configuration>(() => ({
        model: model.value, disabledItems: disabledItems.value, disabled: props.disabled, readOnly: props.readonly, direction: direction.value,
        ...(policies.value === undefined ? {} : { policies: policies.value }),
      })),
      values: {
        ...ownedCellValues<State, Configuration>('TreeGridRoot', props, {
          emit, has: ({ model: { grid } }, id) => grid.positionOf(id) !== null,
        }),
        expandedValue: ownedIDs<State, Configuration>({
          name: ['TreeGridRoot', 'expandedValue'], read: () => props.expandedValue, initial: props.defaultExpandedValue,
          kept: (state) => state.expansion.ids, has: ({ model: { tree } }, id) => tree.isLeaf(id) === false,
          tell: (value) => { emit('update:expandedValue', value) },
        }),
      },
      create: (options) => createTreeGridController<string, string>({
        ...options,
        ...(props.getCellValue === undefined ? {} : { getCellValue: (id) => props.getCellValue?.(id) ?? '' }),
        ...(props.setCellValue === undefined ? {} : { setCellValue: (id, value) => { props.setCellValue?.(id, value) } }),
      }),
      connect: (control, root, onUpdate) => {
        const connection = connectTreeGrid({ controller: control, root, onUpdate })
        connection.setGridAttributes(gridAttributes.value)
        return connection
      },
    })
    const gridAttributes = computed(() => ({
      headerRows: headerRows.value, columnCount: columnCount.value, ...(props.label === undefined ? {} : { label: props.label }),
    }))
    watch(gridAttributes, (attributes) => { connected.current()?.setGridAttributes(attributes) })

    const disabled = computed(() => configuration.value.disabled === true || !connected.active.value)
    const disabledSet = computed(() => new Set(configuration.value.disabledItems))
    const isDisabled = (id: string): boolean => disabled.value || disabledSet.value.has(id) || configuration.value.policies?.eligible?.(id) === false
    const placeOf = (id: string): Pick<TreeGridShownRow, 'level' | 'expandable'> => {
      const { tree } = configuration.value.model
      return { level: (tree.depthOf(id) ?? 0) + 1, expandable: tree.isLeaf(id) === false }
    }
    // Core gives the same sequence for as long as neither the rows nor the open branches change.
    const shown = computed(() => { void configuration.value; void accepted.value; return controller.rows() })
    const rows = computed(() => {
      const { expansion } = controller.getSnapshot().state
      return Object.freeze(shown.value.ids.map((id): TreeGridShownRow => Object.freeze({ id, ...placeOf(id), expanded: expansion.has(id) })))
    })
    const state = computed<TreeGridRootSlotProps>(() => ({
      rows: rows.value, value: accepted.value.selection.selected[0] ?? null, expandedValue: accepted.value.expansion.ids,
      highlightedValue: accepted.value.cursor.current, editMode: accepted.value.editMode, disabled: disabled.value, readonly: props.readonly,
    }))
    const slot = captureCollectionSlot(() => state.value)
    // A boolean keeps root rendering independent of ordinary highlight movement.
    const currentAvailable = computed(() => {
      const current = state.value.highlightedValue
      return current !== null && !isDisabled(current)
    })
    provide(key, {
      slot, headers, isDisabled, placeOf,
      isSelected: projectActiveItem(() => state.value.value),
      isHighlighted: projectActiveItem(() => state.value.highlightedValue),
      isExpanded: projectItemMembership(() => state.value.expandedValue),
      rowIndexOf: (id) => {
        const index = shown.value.indexOf(id)
        return index === null ? undefined : index + 1 + headerRows.value
      },
      columnIndexOf: (id) => {
        const position = configuration.value.model.grid.positionOf(id)
        return position === null ? null : position.column + 1
      },
      textOf: (id) => props.getCellValue?.(id),
      rows: connected.registry((connection, element, id) => { connection.setRowAttributes(element, id) },
        (connection, element, id) => { connection.releaseRow(element, id) }),
      cells: connected.registry((connection, element, id) => { connection.setCellAttributes(element, id) },
        (connection, element, id) => { connection.releaseCell(element, id) }),
      disclosures: connected.registry((connection, element, id) => { connection.setDisclosureAttributes(element, id) },
        (connection, element, id) => { connection.releaseDisclosure(element, id) }),
      editors: connected.registry((connection, element, id) => { connection.bindEditor(element as HTMLInputElement, { id }) },
        (connection, element) => { connection.unbindEditor(element as HTMLInputElement) }),
    })
    expose(connected.handle)
    return (): VNodeChild => {
      const label = props.label ?? attrs['aria-label'] as string | undefined
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: connected.setElement,
        ...getTreeGridRootAttributes({
          rowCount: shown.value.size + headerRows.value, columnCount: columnCount.value, direction: direction.value,
          disabled: disabled.value, readOnly: props.readonly, currentAvailable: currentAvailable.value,
          ...(label === undefined ? {} : { label }),
        }),
        'data-column-count': columnCount.value,
        'data-scope': 'tree-grid', 'data-part': 'root', 'data-edit-mode': slot.live.editMode,
      }), { default: () => slots['default']?.(slot.live) })
    }
  },
})

export type TreeGridValueChangeHandler = (value: string | null) => void
export type TreeGridExpandedValueChangeHandler = (value: readonly string[]) => void
export type TreeGridHighlightedValueChangeHandler = (value: string | null) => void
export type TreeGridEditModeChangeHandler = (value: TreeGridEditMode) => void

/** The row of column labels, authored beside the data rows. */
export const TreeGridHeader = defineComponent({
  name: 'SectileTreeGridHeader', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: { readonly headers: readonly string[] }) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TreeGridHeader')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, role: 'row', 'aria-rowindex': 1, hidden: root.headers.value.length === 0,
      'data-scope': 'tree-grid', 'data-part': 'header',
    }), { default: () => slots['default']?.({ headers: root.headers.value })
      ?? root.headers.value.map((_label, index) => h(TreeGridHeaderCell, { key: index, columnIndex: index + 1 })) })
  },
})

export const TreeGridHeaderCell = defineComponent({
  name: 'SectileTreeGridHeaderCell', inheritAttrs: false,
  props: { columnIndex: { type: Number, required: true }, ...partProps },
  slots: Object as SlotsType<{ default: (props: TreeGridHeaderCellSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TreeGridHeaderCell')
    return (): VNodeChild => {
      const label = root.headers.value[props.columnIndex - 1] ?? ''
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, role: 'columnheader', 'aria-colindex': props.columnIndex,
        'data-scope': 'tree-grid', 'data-part': 'headerCell',
      }), { default: () => slots['default']?.({ columnIndex: props.columnIndex, label }) ?? label })
    }
  },
})

/** What a row says of itself, and the same object while that does not change. */
function useRow(root: Context, id: () => string): ComputedRef<TreeGridShownRow> {
  return computed<TreeGridShownRow>((previous) => {
    const next = { id: id(), ...root.placeOf(id()), expanded: root.isExpanded(id()) }
    return previous !== undefined && previous.id === next.id && previous.level === next.level
      && previous.expandable === next.expandable && previous.expanded === next.expanded ? previous : next
  })
}
const rowSlot = (root: Context, { id, ...row }: TreeGridShownRow): TreeGridRowSlotProps => root.slot.with({ ...row, value: id })

export const TreeGridRow = defineComponent({
  name: 'SectileTreeGridRow', inheritAttrs: false,
  props: { value: { type: String, required: true }, ...partProps },
  slots: Object as SlotsType<{ default: (props: TreeGridRowSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TreeGridRow'), row = useRow(root, () => props.value)
    const rowIndex = computed(() => root.rowIndexOf(props.value))
    const elementRef = useItemElement(() => props.value, root.rows)
    return (): VNodeChild => {
      const { level, expandable, expanded } = row.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef,
        ...getTreeGridRowAttributes({
          level, ...(rowIndex.value === undefined ? {} : { rowIndex: rowIndex.value }), ...(expandable ? { expanded } : {}),
        }),
        'data-sectile-tree-grid-row': props.value, 'data-level': level, 'data-expandable': expandable ? '' : undefined,
        'data-expanded': expanded ? '' : undefined, 'data-scope': 'tree-grid', 'data-part': 'row',
      }), { default: () => slots['default']?.(rowSlot(root, row.value)) })
    }
  },
})

/** Rowgroup visibility borrows the root expansion owner and the shared Presence lifecycle. */
export const TreeGridGroup = defineComponent({
  name: 'SectileTreeGridGroup', inheritAttrs: false,
  props: { for: { type: String, required: true }, ...partProps, ...conditionalPresenceProps },
  slots: Object as SlotsType<{ default: (props: TreeGridRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TreeGridGroup'), expanded = computed(() => root.isExpanded(props.for))
    const presence = useConditionalPresence(expanded, computed(() => props.forcePresent))
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: presence.register, role: 'rowgroup', hidden: presence.hidden.value,
      ...(!expanded.value && presence.present.value ? { inert: true, 'aria-hidden': 'true' } : {}),
      'data-scope': 'tree-grid', 'data-part': 'group', 'data-state': expanded.value ? 'open' : 'closed',
    }), { default: () => slots['default']?.(root.slot.value) })
  },
})

type CellState = Pick<TreeGridCellSlotProps, 'value' | 'selected' | 'highlighted' | 'editing' | 'disabled'>

export const TreeGridCell = defineComponent({
  name: 'SectileTreeGridCell', inheritAttrs: false,
  props: { value: { type: String, required: true }, ...partProps },
  slots: Object as SlotsType<{ default: (props: TreeGridCellSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TreeGridCell')
    const elementRef = useItemElement(() => props.value, root.cells)
    const state = computed<CellState>((previous) => {
      const { value } = props, highlighted = root.isHighlighted(value)
      const next = {
        value, highlighted, selected: root.isSelected(value), disabled: root.isDisabled(value),
        editing: highlighted && root.slot.live.editMode === 'editing',
      }
      return previous !== undefined && previous.value === value && previous.selected === next.selected && previous.highlighted === highlighted
        && previous.editing === next.editing && previous.disabled === next.disabled ? previous : next
    })
    const columnIndex = computed(() => root.columnIndexOf(props.value))
    return (): VNodeChild => {
      const { value, selected, highlighted, editing, disabled } = state.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef,
        ...(columnIndex.value === null
          ? { role: 'gridcell', 'aria-selected': 'false' }
          : getTreeGridCellAttributes({ columnIndex: columnIndex.value, selected, current: highlighted, disabled })),
        'data-sectile-tree-grid-cell': value, 'data-scope': 'tree-grid', 'data-part': 'cell',
        'data-selected': selected ? '' : undefined, 'data-highlighted': highlighted ? '' : undefined,
        'data-editing': editing ? '' : undefined, 'data-disabled': disabled ? '' : undefined,
      }), { default: () => slots['default']?.(root.slot.with(state.value)) })
    }
  },
})

export const TreeGridDisclosure = defineComponent({
  name: 'SectileTreeGridDisclosure', inheritAttrs: false,
  props: { for: { type: String, required: true }, as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: TreeGridRowSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TreeGridDisclosure'), row = useRow(root, () => props.for)
    const elementRef = useItemElement(() => props.for, root.disclosures)
    return (): VNodeChild => {
      const { expanded } = row.value, { disabled } = root.slot.live, button = props.as === 'button'
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: button ? 'button' : undefined, disabled: button ? disabled : undefined, elementRef,
        ...getDisclosureAccessibilityAttributes({ button, expanded, disabled }),
        'data-sectile-tree-grid-disclosure': props.for, 'data-scope': 'tree-grid', 'data-part': 'disclosure',
        'data-state': expanded ? 'open' : 'closed',
      }), { default: () => slots['default']?.(rowSlot(root, row.value)) })
    }
  },
})

/**
 * The input that edits the text of its cell. It is present while its cell is highlighted in editing mode, takes the
 * focus when a person begins to edit, and keeps text that an input method still composes.
 */
export const TreeGridEditor = defineComponent({
  name: 'SectileTreeGridEditor', inheritAttrs: false,
  props: { for: { type: String, required: true }, label: { type: String, default: undefined }, ...conditionalPresenceProps },
  setup(props, { attrs }) {
    const root = useRoot('TreeGridEditor')
    const editing = computed(() => root.isHighlighted(props.for) && root.slot.live.editMode === 'editing')
    const presence = useConditionalPresence(editing, computed(() => props.forcePresent))
    const bind = useItemElement(() => props.for, root.editors)
    const register = (node: unknown): void => {
      const element = presence.register(node)
      bind(element?.tagName === 'INPUT' ? element : null)
    }
    return (): VNodeChild => {
      const inactivePresent = !editing.value && presence.present.value, { disabled, readonly } = root.slot.live
      // Every render fills the input again, so a new text of the cell has to cause one.
      void root.textOf(props.for)
      return h('input', mergeProps(attrs, {
        ref: register,
        hidden: presence.hidden.value,
        tabindex: inactivePresent ? -1 : undefined,
        ...(inactivePresent ? { inert: true, 'aria-hidden': 'true' } : {}),
        disabled, readonly,
        ...(attrs['aria-labelledby'] === undefined
          ? { 'aria-label': props.label ?? attrs['aria-label'] ?? `Edit ${props.for}` } : {}),
        'data-sectile-tree-grid-editor': props.for,
        'data-scope': 'tree-grid', 'data-part': 'editor', 'data-state': editing.value ? 'editing' : 'idle',
      }))
    }
  },
})

function useRoot(part: string): Context { const root = inject(key, undefined); if (root === undefined) throw new TypeError(`${part} must be used inside TreeGridRoot.`); return root }
export type { TreeGridEditMode, TreeGridPolicies, TreeGridRowInput }
