import {
  createTransferState, applyTransferEvent, canMoveTransferItems, createTransferController, getTransferItems, synchronizeTransferState,
  type TransferEvent, type TransferHost, type TransferPolicies,
} from '@sectile/core/transfer'
const nodes = [{ id: 'left', parentID: null }, { id: 'right', parentID: null }, { id: 'a', parentID: 'left' }] as const
const state = createTransferState(nodes, { sourceID: 'left', targetID: 'right', source: { selected: ['a'] } })
const domain: readonly ('left' | 'right' | 'a')[] = getTransferItems(state, 'source').ids; void domain
const policies: TransferPolicies<'left' | 'right' | 'a'> = { eligible: id => id === 'a', canMove: (id, from, to) => id === 'a' && from !== to, capacity: { target: 2 } }
const event: TransferEvent<'left' | 'right' | 'a'> = { type: 'move', from: 'source', ids: ['a'] }
const next = applyTransferEvent(state, event, policies)
if (next.ok) { const possible: boolean = canMoveTransferItems(next.value.state, { type: 'move-all', from: 'target' }, policies); void possible }
synchronizeTransferState(state, { source: { selected: ['a'], current: 'a' } })
// @ts-expect-error Only a move can be asked for.
canMoveTransferItems(state, { type: 'listbox', side: 'source', event: 'next' })

const records = [{ id: 1, parentID: null, label: 'Left' }, { id: 2, parentID: null, label: 'Right' }, { id: 3, parentID: 1, label: 'Item' }]
declare const host: TransferHost<number, string, string, (typeof records)[number]>
const controller = createTransferController({
  defaultNodes: records, sourceID: 1, targetID: 2,
  onMove: ({ nodes: moved, ids }) => { const labels: readonly string[] = moved.map(({ label }) => label); void [labels, ids] },
  onSourceValueChange: ({ value, previousValue }) => { const exact: readonly number[] = value; void [exact, previousValue] },
}, host)
if (controller.ok) {
  controller.value.handleKeyboardInput('source', 'ArrowDown')
  // @ts-expect-error The owner gives records of the same kind.
  controller.value.syncControlledValues({ nodes: [{ id: 1, parentID: null }] })
}
// @ts-expect-error Constructor bucket identities cannot widen the source node IDs.
createTransferState(nodes, { sourceID: 'missing', targetID: 'right' })
// @ts-expect-error Event identities cannot widen the owning state.
applyTransferEvent(state, { type: 'move', from: 'source', ids: ['missing'] })
// @ts-expect-error Nested Listbox events retain the owning identity domain.
applyTransferEvent(state, { type: 'listbox', side: 'source', event: { type: 'toggle', id: 'missing' } })
// @ts-expect-error Accepted selection snapshots retain the identity domain.
synchronizeTransferState(state, { source: { selected: ['missing'] } })
// @ts-expect-error Capacity is a count, not a CSS length.
const invalid: TransferPolicies = { capacity: { source: '10px' } }; void invalid
