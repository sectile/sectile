import type { GridEdgeEvent, GridEvent } from '@sectile/core/grid-control'
const edges: readonly GridEdgeEvent[] = ['row-start', 'row-end', 'first', 'last']
const events: readonly GridEvent[] = edges
void events
// @ts-expect-error An edge event is one of the four edge moves.
const middle: GridEdgeEvent = 'middle'
void middle
