import {
  computed, defineComponent, h, inject, mergeProps, nextTick, onBeforeUnmount, onMounted, provide,
  shallowReactive, shallowReadonly, shallowRef, toRaw, watch, type InjectionKey, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import { tryCreateGrid, type Grid, type GridPosition } from '@sectile/core/grid'
import {
  createGridControl, getGridCellAttributes, getGridRootAttributes,
  type GridConnection, type GridEditMode, type GridPolicies,
} from '@sectile/dom/grid'
import { replaceConnection } from '@sectile/dom/connection'
import { Primitive, type PrimitiveAs } from './primitive.js'
import {
  invalidateItemProjection,
  reconcileCollectionState,
  sameIDs,
  type ItemProjection,
} from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { conditionalPresenceProps, useConditionalPresence, type ConditionalPresenceProps } from './presence/conditional-presence.js'

export interface GridRootProps {
  readonly rows: readonly (readonly (string | null)[])[]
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
  readonly policies?: GridPolicies<string>
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface GridRootSlotProps { readonly value: string | null; readonly highlightedValue: string | null; readonly editMode: GridEditMode; readonly disabled: boolean; readonly: boolean }
export interface GridCellSlotProps extends GridRootSlotProps { readonly value: string; readonly selected: boolean; readonly highlighted: boolean; readonly disabled: boolean }
export interface GridPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface GridEditorProps extends GridPartProps, ConditionalPresenceProps {}

interface Context {
  readonly state: GridRootSlotProps
  readonly itemProjection: ItemProjection
  isItemDisabled(id: string): boolean
  positionOf(id: string): GridPosition | null
  registerCell(element: HTMLElement | undefined, id: string, disabled: boolean): void
}
interface GridConnectionOwner {
  readonly rows: readonly (readonly (string | null)[])[]
  readonly disabledItems: readonly string[]
  readonly disabled: boolean
  readonly readonly: boolean
  readonly label: string | undefined
  readonly eligible: GridPolicies<string>['eligible']
  readonly boundary: GridPolicies<string>['boundary']
  readonly maxScan: number | undefined
}
const key = Symbol('SectileGridRoot')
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
  setup(props, { attrs, emit, slots }) {
    const element = shallowRef<HTMLElement>(); const connection = shallowRef<GridConnection<string>>()
    let connectionOwner: GridConnectionOwner | undefined
    let disabledItemSet = new Set(props.disabledItems)
    const itemProjection = shallowReactive(new Map<string, true>())
    const mutableState = shallowReactive({
      value: props.modelValue !== undefined ? props.modelValue : props.defaultValue,
      highlightedValue: props.highlightedValue !== undefined ? props.highlightedValue : props.defaultHighlightedValue,
      editMode: props.editMode ?? props.defaultEditMode,
      disabled: props.disabled,
      readonly: props.readonly,
    })
    const state: GridRootSlotProps = shallowReadonly(mutableState)
    // One position index per rows identity keeps server-rendered cell coordinates O(1) per cell.
    const structure = computed((): Grid<string> | undefined => {
      const result = tryCreateGrid(props.rows)
      return result.ok ? result.value : undefined
    })
    // A boolean keeps root rendering independent of ordinary highlight movement.
    const currentAvailable = computed(() => {
      const current = mutableState.highlightedValue
      // Track the prop identity; the pre-flush connection watcher replaces disabledItemSet when it changes.
      void props.disabledItems
      return current !== null && structure.value?.positionOf(current) != null
        && !mutableState.disabled && !disabledItemSet.has(current)
    })
    const controlled = {
      value: useControlledStateInvariant('GridRoot', 'modelValue', () => props.modelValue),
      highlighted: useControlledStateInvariant('GridRoot', 'highlightedValue', () => props.highlightedValue),
      editMode: useControlledStateInvariant('GridRoot', 'editMode', () => props.editMode),
    }
    const invalidateIdentityChange = (previous: string | null, next: string | null): void => {
      if (previous === next) return
      invalidateItemProjection(itemProjection, previous)
      invalidateItemProjection(itemProjection, next)
    }
    const updateValue = (value: string | null): void => {
      const previous = mutableState.value
      if (previous === value) return
      mutableState.value = value
      invalidateIdentityChange(previous, value)
    }
    const updateHighlight = (value: string | null): void => {
      const previous = mutableState.highlightedValue
      if (previous === value) return
      mutableState.highlightedValue = value
      invalidateIdentityChange(previous, value)
    }
    const updateEditMode = (value: GridEditMode): void => {
      if (mutableState.editMode !== value) mutableState.editMode = value
    }
    const updateOwnerProjection = (owner: GridConnectionOwner): void => {
      const nextDisabledItems = new Set(owner.disabledItems)
      if (mutableState.disabled === owner.disabled) {
        for (const id of disabledItemSet) if (!nextDisabledItems.has(id)) invalidateItemProjection(itemProjection, id)
        for (const id of nextDisabledItems) if (!disabledItemSet.has(id)) invalidateItemProjection(itemProjection, id)
      } else mutableState.disabled = owner.disabled
      disabledItemSet = nextDisabledItems
      mutableState.readonly = owner.readonly
    }
    const publishSnapshot = (snapshot: ReturnType<GridConnection<string>['getSnapshot']>['state']): void => {
      updateValue(snapshot.selection.selected[0] ?? null)
      updateHighlight(snapshot.cursor.current)
      updateEditMode(snapshot.editMode)
    }
    const refreshParts = (): void => { if (element.value === undefined || connection.value === undefined) return; element.value.querySelectorAll<HTMLElement>('[data-sectile-grid-cell]').forEach((node) => { const id = node.dataset['sectileGridCell']; if (id !== undefined) connection.value?.setCellAttributes(node, id, { disabled: node.dataset['sectileGridItemDisabled'] !== undefined }) }) }
    const refresh = (): void => { const snapshot = connection.value?.getSnapshot().state; if (snapshot !== undefined) publishSnapshot(snapshot) }
    const connect = (): void => replaceConnection(() => {
      const nextOwner = snapshotGridConnectionOwner(props)
      if (
        connection.value !== undefined
        && connectionOwner !== undefined
        && sameGridConnectionOwner(connectionOwner, nextOwner)
      ) return
      connection.value?.disconnect()
      updateOwnerProjection(nextOwner)
      if (element.value === undefined) return
      const items = nextOwner.rows.flatMap((row) => row.filter((id): id is string => id !== null))
      const requestedValue = controlled.value ? props.modelValue as string | null : mutableState.value
      const requestedHighlight = controlled.highlighted ? props.highlightedValue as string | null : mutableState.highlightedValue
      const reconciled = reconcileCollectionState(
        items,
        requestedValue === null ? [] : [requestedValue],
        requestedHighlight,
        nextOwner.disabledItems,
        'single',
        { preserveNullCurrent: true },
      )
      const value = reconciled.selected[0] ?? null
      const requestedEditMode = controlled.editMode ? props.editMode as GridEditMode : mutableState.editMode
      const editMode = reconciled.current === null && requestedEditMode === 'editing'
        ? 'navigation'
        : requestedEditMode
      updateValue(value)
      updateHighlight(reconciled.current)
      updateEditMode(editMode)
      if (controlled.value && requestedValue !== value) emit('update:modelValue', value)
      if (controlled.highlighted && requestedHighlight !== reconciled.current) emit('update:highlightedValue', reconciled.current)
      if (controlled.editMode && props.editMode !== editMode) emit('update:editMode', editMode)
      connection.value = createGridControl({
        root: element.value, rows: nextOwner.rows,
        ...(controlled.value ? { value } : { defaultValue: value }),
        ...(controlled.highlighted ? { highlightedValue: reconciled.current } : { defaultHighlightedValue: reconciled.current }),
        ...(controlled.editMode ? { editMode } : { defaultEditMode: editMode }),
        disabledItems: nextOwner.disabledItems, disabled: nextOwner.disabled, readOnly: nextOwner.readonly,
        ...(nextOwner.label === undefined ? {} : { label: nextOwner.label }), ...(props.policies === undefined ? {} : { policies: props.policies }),
        onValueChange: (value) => { updateValue(value); emit('update:modelValue', value) }, onHighlightedValueChange: (value) => { updateHighlight(value); emit('update:highlightedValue', value) },
        onEditModeChange: (value) => { updateEditMode(value); emit('update:editMode', value) }, onEditStart: (id) => emit('editStart', id),
        onEditCommit: (id) => emit('editCommit', id), onEditCancel: (id) => emit('editCancel', id), onUpdate: refresh,
      })
      connectionOwner = nextOwner
      refreshParts(); refresh()
    })
    provide<Context>(key, {
      state,
      itemProjection,
      isItemDisabled: (id) => disabledItemSet.has(id),
      positionOf: (id) => structure.value?.positionOf(id) ?? null,
      registerCell: (node, id, disabled) => connection.value?.setCellAttributes(node, id, { disabled }),
    })
    onMounted(connect); onBeforeUnmount(() => connection.value?.disconnect())
    watch([() => props.rows, () => props.disabledItems, () => props.disabled, () => props.readonly, () => props.label, () => props.policies], connect)
    watch([() => props.modelValue, () => props.highlightedValue, () => props.editMode], () => {
      if (connection.value === undefined) return
      const result = connection.value.syncControlledValues({ ...(controlled.value ? { value: props.modelValue } : {}), ...(controlled.highlighted ? { highlightedValue: props.highlightedValue } : {}), ...(controlled.editMode ? { editMode: props.editMode } : {}) })
      if (!result.ok) throw new TypeError(result.error.message)
      publishSnapshot(result.value.state)
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { element.value = node instanceof HTMLElement ? node : undefined },
      ...(structure.value === undefined ? { role: 'grid' } : getGridRootAttributes({
        rowCount: structure.value.rowCount, columnCount: structure.value.columnCount,
        disabled: state.disabled, readOnly: state.readonly, currentAvailable: currentAvailable.value,
      })),
      'aria-label': props.label ?? attrs['aria-label'],
      'aria-disabled': state.disabled ? 'true' : undefined, 'aria-readonly': state.readonly ? 'true' : undefined,
      'data-scope': 'grid', 'data-part': 'root', 'data-edit-mode': state.editMode,
    }), { default: () => slots['default']?.(state) })
  },
})

export type GridValueChangeHandler = (value: string | null) => void
export type GridHighlightedValueChangeHandler = (value: string | null) => void
export type GridEditModeChangeHandler = (value: GridEditMode) => void
export type GridEditStartHandler = (value: string) => void
export type GridEditCommitHandler = (value: string) => void
export type GridEditCancelHandler = (value: string) => void

export const GridRow = defineComponent({ name: 'SectileGridRow', inheritAttrs: false, props: partProps, slots: Object as SlotsType<{ default: (props: GridRootSlotProps) => VNodeChild }>, setup(props, { attrs, slots }) { const root = useRoot('GridRow'); return (): VNodeChild => h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, role: 'row', 'data-scope': 'grid', 'data-part': 'row' }), { default: () => slots['default']?.(root.state) }) } })

export const GridCell = defineComponent({
  name: 'SectileGridCell', inheritAttrs: false,
  props: { value: { type: String, required: true }, disabled: { type: Boolean, default: false }, ...partProps },
  slots: Object as SlotsType<{ default: (props: GridCellSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('GridCell')
    let registeredID = props.value
    const register = (node: unknown): void => {
      if (registeredID !== props.value) {
        root.registerCell(undefined, registeredID, false)
        registeredID = props.value
      }
      root.registerCell(node instanceof HTMLElement ? node : undefined, registeredID, props.disabled)
    }
    onBeforeUnmount(() => root.registerCell(undefined, registeredID, false))
    provide(cellKey, () => props.value)
    const state: GridCellSlotProps = Object.freeze({
      get value() { return props.value },
      get selected() { root.itemProjection.get(props.value); return toRaw(root.state).value === props.value },
      get highlighted() { root.itemProjection.get(props.value); return toRaw(root.state).highlightedValue === props.value },
      get disabled() { root.itemProjection.get(props.value); return root.state.disabled || props.disabled || root.isItemDisabled(props.value) },
      get highlightedValue() { return root.state.highlightedValue },
      get editMode() { return root.state.editMode },
      get readonly() { return root.state.readonly },
    })
    return (): VNodeChild => {
      const position = root.positionOf(props.value)
      const disabled = props.disabled || root.isItemDisabled(props.value)
      return h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: register,
      ...(position === null
        ? { role: 'gridcell', 'aria-selected': String(state.selected), 'aria-disabled': disabled ? 'true' : undefined }
        : getGridCellAttributes({
          row: position.row, column: position.column, selected: state.selected,
          current: state.highlighted, disabled, rootDisabled: root.state.disabled,
        })),
      'data-sectile-grid-cell': props.value, 'data-sectile-grid-item-disabled': props.disabled ? '' : undefined, 'data-scope': 'grid', 'data-part': 'cell', 'data-selected': state.selected ? '' : undefined,
      'data-highlighted': state.highlighted ? '' : undefined, 'data-disabled': state.disabled ? '' : undefined,
    }), { default: () => slots['default']?.(state) })
    }
  },
})

/**
 * The input that edits its cell. It is present while its cell is highlighted
 * in editing mode, takes focus with its text selected when editing begins, and
 * keeps its clicks from selecting the cell again.
 */
export const GridEditor = defineComponent({
  name: 'SectileGridEditor', inheritAttrs: false,
  props: { ...partProps, as: { ...partProps.as, default: 'input' }, ...conditionalPresenceProps },
  slots: Object as SlotsType<{ default: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('GridEditor')
    const cell = inject(cellKey, undefined)
    if (cell === undefined) throw new TypeError('GridEditor must be used inside GridCell.')
    const editing = computed(() => root.state.editMode === 'editing' && root.state.highlightedValue === cell())
    const presence = useConditionalPresence(editing, computed(() => props.forcePresent))
    const reveal = (): void => {
      const element = presence.element.value
      if (!editing.value || element === undefined) return
      element.focus({ preventScroll: true })
      ;(element as Partial<HTMLInputElement>).select?.()
    }
    // The grid moves focus to the cell while it handles the edit key; take it after that.
    watch(editing, value => { if (value) void nextTick(reveal) }, { flush: 'post' })
    onMounted(() => { if (editing.value) void nextTick(reveal) })
    return (): VNodeChild => {
      const inactivePresent = !editing.value && presence.present.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: presence.register,
        hidden: presence.hidden.value,
        ...(inactivePresent ? { inert: true, 'aria-hidden': 'true', tabindex: -1 } : {}),
        onClick: (event: MouseEvent) => event.stopPropagation(),
        'data-scope': 'grid', 'data-part': 'editor', 'data-state': editing.value ? 'editing' : 'idle',
      }), { default: slots['default'] })
    }
  },
})

function useRoot(part: string): Context { const root = inject<Context>(key); if (root === undefined) throw new TypeError(`${part} must be used inside GridRoot.`); return root }

function snapshotGridConnectionOwner(
  props: Readonly<{
    rows: readonly (readonly (string | null)[])[]
    disabledItems: readonly string[]
    disabled: boolean
    readonly: boolean
    label: string | undefined
    policies: GridPolicies<string> | undefined
  }>,
): GridConnectionOwner {
  return Object.freeze({
    rows: Object.freeze(props.rows.map((row) => Object.freeze([...row]))),
    disabledItems: Object.freeze([...props.disabledItems]),
    disabled: props.disabled,
    readonly: props.readonly,
    label: props.label,
    eligible: props.policies?.eligible,
    boundary: props.policies?.boundary,
    maxScan: props.policies?.maxScan,
  })
}

function sameGridConnectionOwner(
  left: GridConnectionOwner,
  right: GridConnectionOwner,
): boolean {
  if (
    left.rows.length !== right.rows.length
    || !sameIDRows(left.rows, right.rows)
    || !sameIDs(left.disabledItems, right.disabledItems)
    || left.disabled !== right.disabled
    || left.readonly !== right.readonly
    || left.label !== right.label
    || left.eligible !== right.eligible
    || left.boundary !== right.boundary
    || left.maxScan !== right.maxScan
  ) return false
  return true
}

function sameIDRows(
  left: readonly (readonly (string | null)[])[],
  right: readonly (readonly (string | null)[])[],
): boolean {
  for (let row = 0; row < left.length; row += 1) {
    const leftRow = left[row]!
    const rightRow = right[row]!
    if (leftRow.length !== rightRow.length) return false
    for (let column = 0; column < leftRow.length; column += 1) {
      if (leftRow[column] !== rightRow[column]) return false
    }
  }
  return true
}
export type { GridEditMode, GridPolicies }
