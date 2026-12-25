import {
  computed, defineComponent, h, inject, mergeProps, provide, watch,
  type InjectionKey, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import { tryCreateGrid, type GridPosition } from '@sectile/core/grid'
import type { GridState } from '@sectile/core/grid-control'
import {
  connectGrid, createGridController, getGridCellAttributes, getGridRootAttributes,
  type GridConfiguration, type GridConnection, type GridController, type GridControlledValues, type GridEditMode, type GridPolicies,
} from '@sectile/dom/grid'
import { useHostDirection } from './host-provider.js'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { captureCollectionSlot, expect, keepIDs, projectActiveItem, useAccepted } from './internal/collection.js'
import { keepCells, keepRules, ownedCellValues, useCompositeControl } from './internal/composite-control.js'
import { useItemElement, type ElementRegistry } from './internal/element-connection.js'
import { conditionalPresenceProps, useConditionalPresence, type ConditionalPresenceProps } from './presence/conditional-presence.js'

export interface GridRootProps {
  readonly rows: readonly (readonly (string | null)[])[]
  /** A cell that is not there yet stays in the value and shows once it comes, until a person chooses another one. */
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly highlightedValue?: string | null
  readonly defaultHighlightedValue?: string | null
  readonly editMode?: GridEditMode
  readonly defaultEditMode?: GridEditMode
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  /** New functions are asked for every cell, so keep the same ones while their answers stay the same. */
  readonly policies?: GridPolicies<string>
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface GridRootSlotProps { readonly value: string | null; readonly highlightedValue: string | null; readonly editMode: GridEditMode; readonly disabled: boolean; readonly: boolean }
export interface GridCellSlotProps extends GridRootSlotProps { readonly value: string; readonly selected: boolean; readonly highlighted: boolean; readonly disabled: boolean }
export interface GridPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface GridCellProps extends GridPartProps {
  readonly value: string
  /** Name the cell in `disabledItems` of the root, so the keys pass it as well. */
  readonly disabled?: never
}
export interface GridEditorProps extends GridPartProps, ConditionalPresenceProps {}

interface Context {
  readonly slot: ReturnType<typeof captureCollectionSlot<GridRootSlotProps>>
  readonly cells: ElementRegistry
  isSelected(id: string): boolean
  isHighlighted(id: string): boolean
  isDisabled(id: string): boolean
  positionOf(id: string): GridPosition | null
}
const key: InjectionKey<Context> = Symbol('SectileGridRoot')
const cellKey: InjectionKey<() => string> = Symbol('SectileGridCell')
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } }

export const GridRoot = defineComponent({
  name: 'SectileGridRoot', inheritAttrs: false,
  props: {
    rows: { type: Array as PropType<readonly (readonly (string | null)[])[]>, required: true },
    modelValue: { type: String as PropType<string | null>, default: undefined }, defaultValue: { type: String as PropType<string | null>, default: null },
    highlightedValue: { type: String as PropType<string | null>, default: undefined }, defaultHighlightedValue: { type: String as PropType<string | null>, default: null },
    editMode: { type: String as PropType<GridEditMode>, default: undefined }, defaultEditMode: { type: String as PropType<GridEditMode>, default: 'navigation' },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] }, disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false },
    label: { type: String, default: undefined }, policies: { type: Object as PropType<GridPolicies<string>>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: string | null): boolean => true, 'update:highlightedValue': (_value: string | null): boolean => true,
    'update:editMode': (_value: GridEditMode): boolean => true, editStart: (_value: string): boolean => true,
    editCommit: (_value: string): boolean => true, editCancel: (_value: string): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: GridRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots, expose }) {
    type Configuration = GridConfiguration<string>
    const direction = useHostDirection()
    const rows = computed<GridRootProps['rows']>((previous) => keepCells(previous, props.rows))
    const grid = useAccepted(() => expect(tryCreateGrid(rows.value)))
    const disabledItems = computed<readonly string[]>((previous) =>
      keepIDs(previous, props.disabledItems.filter((id) => grid.value.positionOf(id) !== null)))
    const policies = computed<GridPolicies<string> | undefined>((previous) => keepRules(previous, props.policies))
    const { state: accepted, configuration, connected } = useCompositeControl<GridState<string>, Configuration, Omit<GridControlledValues<string>, 'focused'>, GridController<string>, GridConnection<string>>({
      configuration: computed<Configuration>(() => ({
        grid: grid.value, disabledItems: disabledItems.value, disabled: props.disabled, readOnly: props.readonly, direction: direction.value,
        ...(policies.value === undefined ? {} : { policies: policies.value }),
      })),
      values: ownedCellValues<GridState<string>, Configuration>('GridRoot', props, {
        emit, has: ({ grid: cells }, id) => cells.positionOf(id) !== null,
      }),
      create: (options) => createGridController<string>({
        ...options,
        onEditStart: (id) => { emit('editStart', id) },
        onEditCommit: (id) => { emit('editCommit', id) },
        onEditCancel: (id) => { emit('editCancel', id) },
      }),
      connect: (controller, root, onUpdate) =>
        connectGrid({ controller, root, onUpdate, ...(props.label === undefined ? {} : { label: props.label }) }),
    })
    watch(() => props.label, (label) => { connected.current()?.setLabel(label) })

    const disabled = computed(() => configuration.value.disabled === true || !connected.active.value)
    const disabledSet = computed(() => new Set(configuration.value.disabledItems))
    const isDisabled = (id: string): boolean => disabled.value || disabledSet.value.has(id) || configuration.value.policies?.eligible?.(id) === false
    const state = computed<GridRootSlotProps>(() => ({
      value: accepted.value.selection.selected[0] ?? null, highlightedValue: accepted.value.cursor.current,
      editMode: accepted.value.editMode, disabled: disabled.value, readonly: props.readonly,
    }))
    // A boolean keeps root rendering independent of ordinary highlight movement.
    const currentAvailable = computed(() => {
      const current = state.value.highlightedValue
      return current !== null && !isDisabled(current)
    })
    const slot = captureCollectionSlot(() => state.value)
    provide(key, {
      slot, isDisabled,
      isSelected: projectActiveItem(() => state.value.value),
      isHighlighted: projectActiveItem(() => state.value.highlightedValue),
      positionOf: (id) => configuration.value.grid.positionOf(id),
      cells: connected.registry((connection, element, id) => { connection.setCellAttributes(element, id) },
        (connection, element, id) => { connection.releaseCell(element, id) }),
    })
    expose(connected.handle)
    return (): VNodeChild => {
      const label = props.label ?? attrs['aria-label'] as string | undefined
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: connected.setElement,
        ...getGridRootAttributes({
          rowCount: configuration.value.grid.rowCount, columnCount: configuration.value.grid.columnCount,
          direction: direction.value, disabled: disabled.value, readOnly: props.readonly, currentAvailable: currentAvailable.value,
          ...(label === undefined ? {} : { label }),
        }),
        'data-scope': 'grid', 'data-part': 'root', 'data-edit-mode': slot.live.editMode,
      }), { default: () => slots['default']?.(slot.live) })
    }
  },
})

export type GridValueChangeHandler = (value: string | null) => void
export type GridHighlightedValueChangeHandler = (value: string | null) => void
export type GridEditModeChangeHandler = (value: GridEditMode) => void
export type GridEditStartHandler = (value: string) => void
export type GridEditCommitHandler = (value: string) => void
export type GridEditCancelHandler = (value: string) => void

export const GridRow = defineComponent({
  name: 'SectileGridRow', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: GridRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('GridRow')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, role: 'row', 'data-scope': 'grid', 'data-part': 'row',
    }), { default: () => slots['default']?.(root.slot.live) })
  },
})

type CellState = Pick<GridCellSlotProps, 'value' | 'selected' | 'highlighted' | 'disabled'>

export const GridCell = defineComponent({
  name: 'SectileGridCell', inheritAttrs: false,
  props: { value: { type: String, required: true }, disabled: { type: null as unknown as PropType<never> }, ...partProps },
  slots: Object as SlotsType<{ default: (props: GridCellSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('GridCell')
    const elementRef = useItemElement(() => props.value, root.cells)
    provide(cellKey, () => props.value)
    const state = computed<CellState>((previous) => {
      const { value } = props
      const next = { value, selected: root.isSelected(value), highlighted: root.isHighlighted(value), disabled: root.isDisabled(value) }
      return previous !== undefined && previous.value === value && previous.selected === next.selected
        && previous.highlighted === next.highlighted && previous.disabled === next.disabled ? previous : next
    })
    const position = computed<GridPosition | null>((previous) => {
      const next = root.positionOf(props.value)
      return previous != null && previous.row === next?.row && previous.column === next.column ? previous : next
    })
    return (): VNodeChild => {
      const { value, selected, highlighted, disabled } = state.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef,
        ...(position.value === null
          ? { role: 'gridcell', 'aria-selected': 'false' }
          : getGridCellAttributes({ ...position.value, selected, current: highlighted, disabled })),
        'data-sectile-grid-cell': value, 'data-scope': 'grid', 'data-part': 'cell', 'data-selected': selected ? '' : undefined,
        'data-highlighted': highlighted ? '' : undefined, 'data-disabled': disabled ? '' : undefined,
      }), { default: () => slots['default']?.(root.slot.with(state.value)) })
    }
  },
})

/**
 * The input that edits its cell. It is present while its cell is highlighted in editing mode, and takes the focus with
 * its text selected when a person begins to edit.
 */
export const GridEditor = defineComponent({
  name: 'SectileGridEditor', inheritAttrs: false,
  props: { ...partProps, as: { ...partProps.as, default: 'input' }, ...conditionalPresenceProps },
  slots: Object as SlotsType<{ default: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('GridEditor')
    const cell = inject(cellKey, undefined)
    if (cell === undefined) throw new TypeError('GridEditor must be used inside GridCell.')
    const editing = computed(() => root.isHighlighted(cell()) && root.slot.live.editMode === 'editing')
    const presence = useConditionalPresence(editing, computed(() => props.forcePresent))
    return (): VNodeChild => {
      const inactivePresent = !editing.value && presence.present.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: presence.register,
        hidden: presence.hidden.value,
        ...(inactivePresent ? { inert: true, 'aria-hidden': 'true', tabindex: -1 } : {}),
        'data-scope': 'grid', 'data-part': 'editor', 'data-state': editing.value ? 'editing' : 'idle',
      }), { default: slots['default'] })
    }
  },
})

function useRoot(part: string): Context { const root = inject(key, undefined); if (root === undefined) throw new TypeError(`${part} must be used inside GridRoot.`); return root }

export type { GridEditMode, GridPolicies }
