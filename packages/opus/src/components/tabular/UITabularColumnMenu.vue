<script setup lang="ts">
import { canMoveTabularColumn } from '@sectile/tabular/model'
import { computed, nextTick, useTemplateRef } from 'vue'
import { UIMenuButton } from '../menu/menu.composition'
import { useMessages } from '../shared/opus.messages'
import UITabularColumnAction from './UITabularColumnAction.vue'
import { readColumnPartitions, readColumnState, readSort, readSortRemovable, SELECTION_COLUMN, type TabularProjectionController } from './tabular.query'
import { tabularMessages } from './tabular.messages'

type ColumnMoveTarget = 'start' | 'end' | 'previous' | 'next' | { readonly before: string }
type ColumnPinRegion = 'start' | 'center' | 'end'

const { column, controller, filtered, filterID, groupable, grouped, label, sortable, unmountOnExit } = defineProps<{
  /** The column the menu acts on. */
  column: string
  /**
   * Not read: the menu takes the order and the pin regions from the controller's projection, which is the order the
   * table displays, so a state passed here no longer changes what the menu offers.
   */
  columnState?: unknown
  /** The Table, Grid or TreeGrid controller that receives the column events. */
  controller: TabularProjectionController
  /** The column's name, used to label the button; defaults to its id. */
  label?: string
  /** Offers "Sort ascending" and "Sort descending"; set it for a column that declares the `sort` capability. */
  sortable?: boolean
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

/**
 * The columns of the visible region this one sits in, in the order Tabular displays them. The selection column
 * leads its region without taking part in a move, so it is neither an edge nor a neighbour: `led` says it is there.
 */
const region = computed(() => {
  const { start, center, end } = readColumnPartitions(controller)
  const pinned: ColumnPinRegion = start.includes(column) ? 'start' : end.includes(column) ? 'end' : 'center'
  const members = pinned === 'start' ? start : pinned === 'end' ? end : center
  return { pinned, ids: members.filter(id => id !== SELECTION_COLUMN), led: members.includes(SELECTION_COLUMN) }
})

const sortRules = computed(() => readSort(controller.snapshot?.value))
// A column that cannot be removed keeps its rule, so clearing it would offer an action that does nothing.
const clearable = computed(() => sortRules.value.some(rule => rule.columnID === column) && readSortRemovable(controller.snapshot?.value, column))

const items = computed(() => {
  const text = messages.value
  const leading = sortable || filtered
  return [
    ...sortable ? [
      { id: 'sort-ascending', parentID: null, label: text.sortAscending },
      { id: 'sort-descending', parentID: null, label: text.sortDescending },
      ...clearable.value ? [{ id: 'clear-sort', parentID: null, label: text.clearSort }] : [],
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

/** Whether the column is the first data column of a region the selection column leads, where it has no earlier place to go. */
const atLead = computed(() => region.value.led && region.value.ids[0] === column)

/**
 * What each move item asks Tabular for. The selection column leads its region without being a sibling, so "to start"
 * names the first data column instead of Tabular's `start`, which reaches the selection column.
 */
const moveTargets = computed<Readonly<Record<string, ColumnMoveTarget>>>(() => {
  const { ids, led } = region.value
  return { 'move-start': led && ids[0] !== undefined ? { before: ids[0] } : 'start', 'move-earlier': 'previous', 'move-later': 'next', 'move-end': 'end' }
})

// Tabular judges a move against the header groups, the pin region and the edges, so the menu asks it instead of
// counting positions; a move that would change nothing (the column is already at that edge) stays disabled.
const disabledItems = computed(() => {
  const state = readColumnState(controller.snapshot?.value)
  const targets = moveTargets.value
  const can = (item: string) => state !== undefined && canMoveTabularColumn(state, { columnID: column, target: targets[item]! })
  const earlier = !atLead.value && can('move-earlier')
  const later = can('move-later')
  return [
    ...earlier && can('move-start') ? [] : ['move-start'],
    ...earlier ? [] : ['move-earlier'],
    ...later ? [] : ['move-later'],
    ...later && can('move-end') ? [] : ['move-end'],
  ]
})

const dispatch = (event: object) => (controller as { dispatch(event: object): unknown }).dispatch(event)

const pins: Readonly<Record<string, ColumnPinRegion>> = { 'pin-start': 'start', 'pin-end': 'end', 'unpin': 'center' }

/**
 * The selection column leads the table, and a pinned region sticks to the edge, so it is pinned with the first column
 * pinned to the start and goes back to the centre with the last one; otherwise a pinned data column would sit before it.
 */
function pin(target: ColumnPinRegion) {
  const result = dispatch({ type: 'pin-column', columnID: column, region: target }) as { readonly ok?: boolean }
  if (result.ok === false) return
  const { start, center } = readColumnPartitions(controller)
  if (target === 'start' && center.includes(SELECTION_COLUMN)) dispatch({ type: 'pin-column', columnID: SELECTION_COLUMN, region: 'start' })
  else if (target !== 'start' && start.length > 0 && start.every(id => id === SELECTION_COLUMN)) dispatch({ type: 'pin-column', columnID: SELECTION_COLUMN, region: 'center' })
}

function invoke(id: string) {
  const target = moveTargets.value[id]
  const pinRegion = pins[id]
  if (target !== undefined) dispatch({ type: 'move-column', columnID: column, target })
  else if (pinRegion !== undefined) pin(pinRegion)
  // Tabular builds the rule from the column's own comparator and cycle, so the menu only states the outcome.
  else if (id === 'sort-ascending' || id === 'sort-descending') {
    // An explicit direction replaces the other rules, as a plain activation of a sort trigger does.
    dispatch({ type: 'toggle-column-sort', columnID: column, mode: 'replace', direction: id === 'sort-ascending' ? 'ascending' : 'descending' })
  } else if (id === 'clear-sort') dispatch({ type: 'toggle-column-sort', columnID: column, mode: 'append', direction: null })
  else if (id === 'clear-filter') dispatch({ type: 'remove-filter', id: filterID ?? column })
  else if (id === 'group') dispatch({ type: 'toggle-column-group', columnID: column })
  else if (id === 'hide') void hide()
}

const anchor = useTemplateRef<HTMLElement>('anchor')

/**
 * The header leaves with its column, and focus with it, so focus moves on to the menu button of the
 * neighbouring header, or to the table's scroll region when no other header is left.
 */
async function hide() {
  const header = anchor.value?.closest('[data-part="column-header"]') ?? null
  const region = anchor.value?.closest<HTMLElement>('[data-opus-tabular-scroll]') ?? null
  const neighbours = [header?.nextElementSibling, header?.previousElementSibling]
  dispatch({ type: 'set-column-visibility', columnID: column, visible: false })
  await nextTick()
  if (header?.isConnected !== false) return
  const next = neighbours.find(candidate => candidate?.isConnected && candidate.matches('[data-part="column-header"]'))
  const target = next?.querySelector<HTMLElement>('[aria-haspopup="menu"]') ?? next?.querySelector<HTMLElement>('button') ?? region
  target?.focus()
}
</script>

<template>
  <span ref="anchor" class="opus-tabular-column-menu">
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
  </span>
</template>

<style>
@layer opus.sectile {
  /* The wrapper only finds the header for the focus that hiding the column leaves behind. */
  .opus-tabular-column-menu {
    display: contents;
  }
}
</style>
