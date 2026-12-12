<script setup lang="ts">
import { computed } from 'vue'
import { UIMenuButton } from '../menu/menu.composition'
import { useMessages } from '../shared/opus.messages'
import UITabularColumnAction from './UITabularColumnAction.vue'
import { readSort } from './tabular.query'
import { tabularMessages } from './tabular.messages'

type ColumnMoveTarget = 'start' | 'end' | 'previous' | 'next'
type ColumnPinRegion = 'start' | 'center' | 'end'

interface ColumnMenuState {
  readonly order: readonly string[]
  readonly hidden: readonly string[]
  readonly pinnedStart: readonly string[]
  readonly pinnedEnd: readonly string[]
}

const { column, columnState, controller, filtered, filterID, groupable, grouped, label, sortable, sortComparator, unmountOnExit } = defineProps<{
  /** The column the menu acts on. */
  column: string
  /** The column state of the table, from the root's slot. */
  columnState: ColumnMenuState
  /** The Table, Grid or TreeGrid controller that receives the column events. */
  controller: { readonly snapshot?: { readonly value: unknown }; dispatch(event: never): unknown }
  /** The column's name, used to label the button; defaults to its id. */
  label?: string
  /** Offers "Sort ascending" and "Sort descending"; set it for a column that declares the `sort` capability. */
  sortable?: boolean
  /** The comparator policy the menu's sort rule names; defaults to `text`. Set it to the column's `sortComparator`. */
  sortComparator?: string
  /** Offers "Clear filter" while the column is filtered. */
  filtered?: boolean
  /** The id of the column's filter descriptor; defaults to the column. */
  filterID?: string
  /** Offers "Group by this column"; set it for a column that declares the `group` capability, in a TreeGrid. */
  groupable?: boolean
  /** The column already groups the rows, so the item stops grouping instead. */
  grouped?: boolean
  unmountOnExit?: boolean
}>()

const messages = useMessages('tabular', tabularMessages)

/** The columns of the visible region this one sits in, in their order. */
const region = computed(() => {
  const { order, hidden, pinnedStart, pinnedEnd } = columnState
  const visible = (ids: readonly string[]) => ids.filter(id => !hidden.includes(id))
  const start = visible(pinnedStart)
  const end = visible(pinnedEnd)
  const center = visible(order).filter(id => !start.includes(id) && !end.includes(id))
  const pinned = start.includes(column) ? 'start' : end.includes(column) ? 'end' : 'center'
  return { pinned: pinned as ColumnPinRegion, ids: pinned === 'start' ? start : pinned === 'end' ? end : center }
})

const sortRules = computed(() => readSort(controller.snapshot?.value))
const sorted = computed(() => sortRules.value.some(rule => rule.columnID === column))

const items = computed(() => {
  const text = messages.value
  const leading = sortable || filtered
  return [
    ...sortable ? [
      { id: 'sort-ascending', parentID: null, label: text.sortAscending },
      { id: 'sort-descending', parentID: null, label: text.sortDescending },
      ...sorted.value ? [{ id: 'clear-sort', parentID: null, label: text.clearSort }] : [],
    ] : [],
    ...filtered ? [{ id: 'clear-filter', parentID: null, label: text.clearFilter }] : [],
    { id: 'move-start', parentID: null, label: text.moveToStart, ...leading ? { separatorBefore: true } : {} },
    { id: 'move-earlier', parentID: null, label: text.moveEarlier },
    { id: 'move-later', parentID: null, label: text.moveLater },
    { id: 'move-end', parentID: null, label: text.moveToEnd },
    ...region.value.pinned === 'start' ? [] : [{ id: 'pin-start', parentID: null, label: text.pinToStart, separatorBefore: true }],
    ...region.value.pinned === 'end' ? [] : [{ id: 'pin-end', parentID: null, label: text.pinToEnd, separatorBefore: region.value.pinned === 'start' }],
    ...region.value.pinned === 'center' ? [] : [{ id: 'unpin', parentID: null, label: text.unpin }],
    ...groupable ? [{ id: 'group', parentID: null, label: grouped ? text.ungroupColumn : text.groupByColumn, separatorBefore: true }] : [],
    { id: 'hide', parentID: null, label: text.hideColumn, separatorBefore: true },
  ]
})

const disabledItems = computed(() => {
  const { ids } = region.value
  const index = ids.indexOf(column)
  return [
    ...index <= 0 ? ['move-start', 'move-earlier'] : [],
    ...index < 0 || index === ids.length - 1 ? ['move-later', 'move-end'] : [],
  ]
})

const dispatch = (event: object) => (controller as { dispatch(event: object): unknown }).dispatch(event)

const moves: Readonly<Record<string, ColumnMoveTarget>> = { 'move-start': 'start', 'move-earlier': 'previous', 'move-later': 'next', 'move-end': 'end' }
const pins: Readonly<Record<string, ColumnPinRegion>> = { 'pin-start': 'start', 'pin-end': 'end', 'unpin': 'center' }

function invoke(id: string) {
  const target = moves[id]
  const pin = pins[id]
  if (target !== undefined) dispatch({ type: 'move-column', columnID: column, target })
  else if (pin !== undefined) dispatch({ type: 'pin-column', columnID: column, region: pin })
  else if (id === 'sort-ascending' || id === 'sort-descending') {
    // An explicit direction replaces the other rules, as a plain activation of a sort trigger does.
    const direction = id === 'sort-ascending' ? 'ascending' : 'descending'
    dispatch({ type: 'set-sort', sort: [{ id: column, columnID: column, direction, comparator: sortComparator ?? 'text', nulls: 'last' }] })
  } else if (id === 'clear-sort') dispatch({ type: 'set-sort', sort: sortRules.value.filter(rule => rule.columnID !== column) })
  else if (id === 'clear-filter') dispatch({ type: 'remove-filter', id: filterID ?? column })
  else if (id === 'group') dispatch({ type: 'toggle-column-group', columnID: column })
  else if (id === 'hide') dispatch({ type: 'set-column-visibility', columnID: column, visible: false })
}
</script>

<template>
  <UIMenuButton
    :items="items"
    :disabled-items="disabledItems"
    :unmount-on-exit="unmountOnExit"
    @invoke="invoke"
  >
    <template #trigger>
      <UITabularColumnAction kind="menu" :label="messages.columnMenu(label ?? column)" />
    </template>
  </UIMenuButton>
</template>
