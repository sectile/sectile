import { applyAccordionEvent, createAccordionState } from '@sectile/core/accordion'
import { applyCascadeListEvent, createCascadeListState } from '@sectile/core/cascade-list'
import { applyCascadeSelectEvent, createCascadeSelectState } from '@sectile/core/cascade-select'
import { applyCheckboxGroupEvent, createCheckboxGroupState } from '@sectile/core/checkbox-group'
import { createFeedState } from '@sectile/core/feed'
import { applyGridEvent, createGridState } from '@sectile/core/grid-control'
import { createGrid } from '@sectile/core/grid'
import { applyListboxEvent, createListboxState, type ListboxEvent, type ListboxState } from '@sectile/core/listbox'
import { applyMenuEvent, createMenuState } from '@sectile/core/menu'
import { applyRadioGroupEvent, createRadioGroupState } from '@sectile/core/radio-group'
import { applySelectEvent, createSelectState } from '@sectile/core/select'
import { createSelectionState } from '@sectile/core/selection'
import { createSequence } from '@sectile/core/sequence'
import { applyTabsEvent, createTabsState } from '@sectile/core/tabs'
import { applyToggleGroupEvent, createToggleGroupState } from '@sectile/core/toggle-group'
import { createTree } from '@sectile/core/tree'
import { applyTreeViewEvent, createTreeViewState } from '@sectile/core/tree-view'

// The list of items alone decides which ids exist. A state, an event or an input that names another one is an error,
// and does not make the result wider.
const items = createSequence(['a', 'b'])
const tree = createTree([{ id: 'a', parentID: null }, { id: 'b', parentID: 'a' }])
const grid = createGrid([['a', 'b']])

let listbox: ListboxState<'a' | 'b'> = createListboxState(items, { current: 'a' })
const moved = applyListboxEvent(items, listbox, { type: 'focus', id: 'b' })
if (moved.ok) listbox = moved.value.state
const text = createSequence<string>(['a', 'b'])
declare const event: ListboxEvent<string>
const known = applyListboxEvent(text, createListboxState(text), event)
if (known.ok) known.value.state satisfies ListboxState<string>
// @ts-expect-error An event of any text does not fit a list of known ids.
applyListboxEvent(items, listbox, event)

// @ts-expect-error
createListboxState(items, { current: 'z' })
// @ts-expect-error
applyListboxEvent(items, listbox, { type: 'focus', id: 'z' })
// @ts-expect-error
createSelectionState(items, 'multiple', { selected: ['z'] })
// @ts-expect-error
createFeedState(items, 'z')
// @ts-expect-error
createAccordionState(items, { selected: ['z'] })
// @ts-expect-error
applyAccordionEvent(items, createAccordionState(items), { type: 'focus', id: 'z' })
// @ts-expect-error
createCheckboxGroupState(items, { current: 'z' })
// @ts-expect-error
applyCheckboxGroupEvent(items, createCheckboxGroupState(items), { type: 'focus', id: 'z' })
// @ts-expect-error
createRadioGroupState(items, { current: 'z' })
// @ts-expect-error
applyRadioGroupEvent(items, createRadioGroupState(items), { type: 'focus', id: 'z' })
// @ts-expect-error
createTabsState(items, { current: 'z' })
// @ts-expect-error
applyTabsEvent(items, createTabsState(items), { type: 'focus', id: 'z' })
// @ts-expect-error
createToggleGroupState(items, { current: 'z' })
// @ts-expect-error
applyToggleGroupEvent(items, createToggleGroupState(items), { type: 'focus', id: 'z' })
// @ts-expect-error
createSelectState(items, { value: 'z' })
// @ts-expect-error
applySelectEvent(items, createSelectState(items), { type: 'focus', id: 'z' })
// @ts-expect-error
createCascadeListState(tree, { value: 'z' })
// @ts-expect-error
applyCascadeListEvent(tree, createCascadeListState(tree), { type: 'focus', id: 'z' })
// @ts-expect-error
createCascadeSelectState(tree, { value: 'z' })
// @ts-expect-error
applyCascadeSelectEvent(tree, createCascadeSelectState(tree), { type: 'focus', id: 'z' })
// @ts-expect-error
createMenuState(tree, true, 'z')
// @ts-expect-error
applyMenuEvent(tree, createMenuState(tree), { type: 'focus', id: 'z' })
// @ts-expect-error
createTreeViewState(tree, { current: 'z' })
// @ts-expect-error
applyTreeViewEvent(tree, createTreeViewState(tree), { type: 'focus', id: 'z' })
// @ts-expect-error
createGridState(grid, { current: 'z' })
// @ts-expect-error
applyGridEvent(grid, createGridState(grid), { type: 'focus', id: 'z' })
