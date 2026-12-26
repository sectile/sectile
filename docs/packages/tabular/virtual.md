# Optional Tabular virtualization

Tabular does not virtualize by default. Install `@sectile/virtual` only when a table or grid is large enough that rendering every row or column is the bottleneck. The base entry points of `@sectile/tabular`, `@sectile/dom/tabular` and `@sectile/vue` never import it, so windowing stays an explicit opt-in through optional peers.

```sh
pnpm add @sectile/vue @sectile/tabular @sectile/virtual vue
```

## What is laid out

The adapters in `@sectile/tabular/virtual` lay out the entries of a projection, not its cells.

- A table is one vertical Linear layout with an entry for each loaded row, each open detail and each unloaded range.
- A grid is that row layout plus one horizontal Linear layout over its columns (start, center and end in projection order). A cell sits where its row and its column meet, so memory follows the loaded entries plus the columns. It does not follow the number of cells, and there is no cell ceiling to raise.
- A detail row is an ordinary variable-extent row keyed `detail:${parentRowID}`. It scrolls with its parent, is measured like any row, and is not a separate layer.
- An unloaded or evicted range of a window is one entry keyed `gap:${start}:${count}`, as tall as the rows it stands for (an open range of unknown total counts a fixed number of rows). Appending a block replaces the gap with its rows, and the scroll position of the rows below follows their keys.
- A row is keyed by its ID. A row whose ID itself starts with `detail:`, `gap:` or `row:` is keyed `row:${rowID}`, so it cannot be taken for one of the entries above. `getTabularVirtualRowKey(entry)` gives the key of an entry, and the locators take row IDs.
- Merged cells are one region over their tracks and there are no covered cells to render. A merged cell reaching into the window keeps its owner row rendered, and its block size is the sum of the extents of the rows and details it covers.
- Pinned start and end columns are never windowed. They stay sticky inside the scrollport, and only the center columns are windowed, with the room left out standing in as a margin.

## Vue

`@sectile/vue/virtual/tabular` is the Vue binding. It is a separate subpath so the table, grid and tree grid entries stay free of Virtual.

```vue
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useDataGrid, createDataGridComponents } from '@sectile/vue/data-grid'
import { useTabularVirtual } from '@sectile/vue/virtual/tabular'

const grid = useDataGrid({ source })
const DataGrid = createDataGridComponents(grid)
const scrollport = useTemplateRef<HTMLElement>('scrollport')
const virtual = useTabularVirtual({ controller: grid, scrollport, rowExtent: 40 })
</script>

<template>
  <div ref="scrollport" style="block-size: 24rem; overflow: auto">
    <DataGrid.Provider>
      <DataGrid.Root :on-command="virtual.onCommand">
        <DataGrid.Header>...</DataGrid.Header>
        <DataGrid.Body :virtual="virtual" v-slot="{ row, columns }">...</DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>
```

`useTabularVirtual` lays the projected entries out, measures rows as they render, and asks the controller for the rows the viewport reaches through window access. The body renders the rows of the window with spacers for the rest, and a grid body renders the start pins, the center columns in view and the end pins. Rows keep what they measured for as long as their keys stay in the projection, so a row that is measured, scrolled away and back does not jump. The header height is the top inset of the scrollport and the pinned widths are its column insets, so reveals never leave a cell under a pin.

### Reveal and retention

- `request-reveal-cell` and `request-reveal-row` commands, which keyboard movement emits when its target is projected but not mounted, are handled by passing `virtual.onCommand` to the root. The binding scrolls the row, and the center column, into the window, and registering the mounted cell completes DOM focus.
- `virtual.scrollToRow(rowID, alignment)` scrolls a loaded row into view and reports whether it was loaded.
- The row of the cursor and the row being edited are always rendered, wherever the viewport is. Focus therefore stays on a real element and a cell being edited keeps its editor mounted and its draft. Scrolling an editing row out of the window does not settle or cancel the edit. The row leaves the DOM only after the edit settles and the cursor moves on.
- A merged cell whose owner is above the window keeps that owner rendered too, so a merge never loses its top at the edge.

### Options

| Option | Meaning |
|---|---|
| `controller` | The table, grid or tree grid controller. |
| `scrollport` | The element that scrolls. Its sticky header and body are found inside it. |
| `rowExtent` | Block size of a row before it is measured (required). |
| `detailExtent` | Block size of an open detail before it is measured. Defaults to `rowExtent`. |
| `columnExtent` | Inline size of a column that declares no size. Defaults to 120. |
| `overscan`, `columnOverscan` | Rows and center columns kept beyond the viewport on each side. |
| `columns` | Whether center columns are windowed. Defaults to true; a table lays columns out natively. |
| `blockSize` | Window requests align to this many rows. Match the controller's `windowBlockSize`. |

## DOM and raw adapters

To drive another host, use the adapters directly and pass their layouts to `@sectile/dom/virtual`.

```ts
import {
  createDataGridVirtualAdapter,
  planTabularVirtualAccess,
  planTabularVirtualWindow,
  measureTabularVirtualSpan,
  reconcileDataGridVirtualAdapter,
} from '@sectile/tabular/virtual'

const adapter = createDataGridVirtualAdapter({
  projection: grid.getProjection(),
  rowExtents: { kind: 'entries', row: { kind: 'estimated', value: 40 } },
  columnExtents: { kind: 'uniform', extent: { kind: 'estimated', value: 120 } },
})

adapter.locateRow('user-42')
adapter.locateColumn('name')
adapter.locateCell({ rowID: 'user-42', columnID: 'name' })
```

- `adapter.state.rows` and `adapter.state.columns` with `adapter.rowStrategy` and `adapter.columnStrategy` are the two layouts a Virtual host consumes. A table adapter exposes `state` and `strategy` for its single row layout. The cross extent of each layout is unbounded, because each layout plans only its own axis.
- `reconcile*VirtualAdapter` carries measured extents across a projection change by key and returns the mutations to apply.
- `planTabularVirtualWindow` turns the two plans and the `layouts` they came from into the rows to render (plan rows, retained rows and merged-cell owners) and the room around the center columns. A retained row brings only itself; between a merged cell's owner and the row it reaches, a table also renders the rows in between. `planTabularVirtualAccess` aligns that plan to window blocks, and `measureTabularVirtualSpan` gives a merged cell its block extent.
- `locateCell` finds a covered cell at its owner and answers null when the row or column is not projected.

## Cost

Layout memory is proportional to the loaded entries plus the columns. The rendered node count is proportional to the viewport, the overscan and the retained rows, and does not grow with the total row count, as the 100,000 row by several hundred column benchmark records. Window access keeps at most `limits.maxRetainedWindowRows` rows loaded, and `@sectile/virtual` is required only by the subpaths named above.
