import { createGrid } from '@sectile/core/grid'
import { createGridControl, createGridController, type GridConnection } from '@sectile/dom/grid'
import type { TreeGridConnection } from '@sectile/dom/tree-grid'
import type { DataGridEditorOptions, DataTreeGridEditorOptions } from '@sectile/dom/tabular'
import { createReorder, type SequenceReorderConnection, type TreeReorderConnection, type SequenceReorderOptions, type TreeReorderOptions, type TreeReorderDropTarget } from '@sectile/dom/reorder'

declare const root: HTMLElement
declare const cell: HTMLElement
const grid: GridConnection<'a' | 'b'> = createGridControl<'a' | 'b'>({ root, rows: [['a', 'b']] })
grid.setCellAttributes(cell, 'a')
grid.releaseCell(cell, 'a')
// @ts-expect-error Cell release keeps the grid's stable identity type.
grid.releaseCell(cell, 0)
// @ts-expect-error A cell is released by its element, which another cell may have taken over.
grid.releaseCell(undefined, 'a')
// @ts-expect-error A cell that leaves is released, not set to nothing.
grid.setCellAttributes(undefined, 'a')
grid.configure({ grid: grid.grid, disabledItems: ['b'], direction: 'rtl' }, { value: 'a' })
// @ts-expect-error Disabled cells belong to the grid.
grid.configure({ grid: grid.grid, disabledItems: ['missing'] })
const cells = createGrid([['a', 'b']])
createGridController({ grid: cells, value: 'a', disabledItems: ['b'], policies: { editValid: id => id === 'a' } })
// @ts-expect-error Values cannot widen the identities of the grid.
createGridController({ grid: cells, value: 'missing' })

declare const treeGrid: TreeGridConnection<'row', 'cell'>
treeGrid.configure({ model: treeGrid.model, disabledItems: ['cell'] }, { expandedValues: ['row'] })
// @ts-expect-error Open branches are rows, not cells.
treeGrid.configure({ model: treeGrid.model }, { expandedValues: ['cell'] })
treeGrid.setRowAttributes(cell, 'row'); treeGrid.releaseRow(cell, 'row')
treeGrid.setCellAttributes(cell, 'cell'); treeGrid.releaseCell(cell, 'cell')
declare const editor: HTMLInputElement
const tabularChange: DataGridEditorOptions = { cell: { rowID: 'row', columnID: 'name' }, commitOn: 'change' }
const tabularBlur: DataTreeGridEditorOptions = { ...tabularChange, blur: 'keep' }
// @ts-expect-error The commit policy names when an editor commits, not a boolean.
const invalidTabularChange: DataGridEditorOptions = { ...tabularChange, commitOn: true }
void [tabularChange, tabularBlur, invalidTabularChange]
treeGrid.bindEditor(editor, { id: 'cell' })
treeGrid.unbindEditor(editor)
// @ts-expect-error Editor release requires the actual input, not a cell identity.
treeGrid.unbindEditor('cell')

declare const sequenceReorder: SequenceReorderConnection<'a' | 'b'>
declare const treeReorder: TreeReorderConnection<'a' | 'b'>
sequenceReorder.removeItem(cell)
treeReorder.removeItem(cell)
// @ts-expect-error Release requires the mounted host, not its stable identity.
sequenceReorder.removeItem('a')
// @ts-expect-error Release requires the mounted host, not its stable identity.
treeReorder.removeItem('b')
const controlledSequence: SequenceReorderOptions<'a'> = { root, ids: ['a'], controlled: true, handleOnly: true, label: 'Order', roleDescription: 'sortable', keyboardMode: 'preview',
  onInteractionChange: change => { const exact: 'a' | null = change.interaction.sourceID; void exact } }
const preview = sequenceReorder.getPreviewState(); if (preview.ok) { const ids: readonly ('a'|'b')[] = preview.value.ids; void ids }
sequenceReorder.cancelInteraction(); treeReorder.refreshDropTarget()
const controlledTree: TreeReorderOptions<'a'> = { root, nodes: [{ id: 'a', parentID: null }], controlled: true, handleOnly: true, label: 'Hierarchy', roleDescription: 'sortable' }
void [controlledSequence, controlledTree]
const board: TreeReorderOptions<'column' | 'card'> = { root, nodes: [{ id:'column',parentID:null },{ id:'card',parentID:'column' }], layout:'columns',direction:'rtl',readOnly:false,
  policies:{canMove:move=>move.id === 'card',capacity:parent=>parent === 'column' ? 4 : undefined} }; void board
const target: TreeReorderDropTarget<'a'|'b'> = {parentID:'a',beforeID:'b'}; treeReorder.setDropTarget(cell,target); treeReorder.removeDropTarget(cell)
const available: boolean = treeReorder.canMove('a', { parentID: 'b' }); void available
// @ts-expect-error Availability preserves the connected source identity domain.
treeReorder.canMove('missing', { parentID: 'a' })
// @ts-expect-error Availability destinations cannot widen source identities.
treeReorder.canMove('a', { parentID: 'missing' })
// @ts-expect-error Virtual anchors retain the canonical identifier domain.
treeReorder.setDropTarget(cell,{parentID:'missing'})
// @ts-expect-error Release takes the actual host, not its logical parent.
treeReorder.removeDropTarget('a')
const titled = createReorder({ root, nodes: [{ id: 'a', parentID: null, title: 'A' }, { id: 'b', parentID: 'a', title: 'B' }],
  onOrderChange: nodes => { const title: string | undefined = nodes[0]?.title; void title } })
const title: string | undefined = titled.getSnapshot().state.nodes[0]?.title; void title
// @ts-expect-error A synchronized record has the fields of the others.
titled.syncOrder([{ id: 'a', parentID: null }])
// @ts-expect-error Column structural guards cannot be weakened through application permissions.
const weakBoard: TreeReorderOptions<'column'> = {root,nodes:[],layout:'columns',policies:{preserveRoots:false}}; void weakBoard
