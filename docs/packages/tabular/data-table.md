# DataTable

DataTable is a table for reading and comparing rows. Use it for directories, search results, and audit logs where **native table semantics and row selection** matter. Choose [DataGrid](./data-grid.md) when every cell must support keyboard navigation and editing.

The **Code** tab switches the same UI between Vue compound components, DOM bindings for existing HTML, and renderer-free Core APIs.

## Search and sort

Repeatedly activate a sort trigger to cycle ascending, descending, and off. A plain activation replaces the sort with that column; Shift, Ctrl, or Meta appends it as a further sort rule. Search and sort update one query and request a new view instead of mutating mounted DOM rows. The same UI therefore works with both in-memory and server-backed data.

- `SortTrigger` dispatches `toggle-column-sort`; the column definition carries the comparator (`sortComparator`) and the sort cycle (`sortFirstDirection`, `sortRemovable`). Columns must declare the `sort` and `filter` capabilities for a query to be accepted.
- A menu or button that states the outcome instead of cycling sends the same event with a `direction`: `ascending` or `descending` sorts that column, and `null` removes only its rule, which a column with `sortRemovable: false` keeps.
- `FilterControl` records a global or column filter.
- A client source evaluates that query locally; a remote source serializes it for HTTP or RPC.

See [async data sources](./data-source.md) for a complete request, cancellation, failure, and retry flow.

## Select rows and all matching results

Individual checkboxes, Shift ranges, and selecting every row matched by the current query share one selection contract. The header checkbox exposes false, mixed, and true for none, some, and all matching rows.

`SelectionControl` inherits the current Body row. `BulkSelectionControl` with `all-matching` stores the query revision and exclusions rather than every unloaded ID. Selection controls do not submit form values, because a checkbox list cannot represent an all-matching selection or rows outside the rendered page. To submit a selection, read `rowSelection` from the table state and serialize it in the application.

## Multi-level headers and edit intent

Do not specify a header-row depth. Bind leaf headers with `column`, and only bind a spanning group with `header`. Tabular derives depth, colspan, rowspan, and accessibility metadata from the schema.

`Editor` does not persist data. It converts a native input commit into a typed command; the application owns validation, storage, and optimistic updates. Use DataGrid when a cell cursor and edit mode are central.

## Show a detail row under a row

`detailExpansion` lists the IDs of leaf rows whose detail is open. It follows the usual ownership: `controlled.detailExpansion`, `initialValues.detailExpansion` and `onDetailExpansionChange` (Vue: `detailExpansion`, `defaultDetailExpansion`, `onDetailExpansionChange`), with the events `set-detail-expansion` and `set-row-detail-expanded { rowID, open }`. Opening a detail changes the projection only: no request and no revision. Only leaf rows have details, and an ID whose row is not loaded is kept and shown when it loads.

The projection places `{ kind: 'detail', parentRowID }` after its parent. A detail has no row ID of its own. The Vue `Body` renders it only when you pass a `detail` slot, inside a `DetailRow` and `DetailCell`; `DetailDisclosure` is the toggle. A table detail is one `<td colspan>`, a grid detail is one `gridcell` with `aria-colindex="1"` and `aria-colspan` for all visible columns. The disclosure carries `aria-expanded` and, while open, `aria-controls`; the detail row never carries `aria-expanded`. `aria-rowcount` includes the open details of loaded rows and `aria-rowindex` counts a detail as the row after its parent.

In DataGrid and DataTreeGrid the arrow keys treat a detail as one row with one cell. Enter or F2 focuses its first focusable element, Escape returns to the detail cell, and Space does nothing. The same Enter, F2 and Escape rule moves focus into a widget inside an ordinary cell, which is how a row action menu works: place a menu button in a cell and pass the row ID from the `Body` slot to your callback. Tabular keeps no menu state.

## Column visibility, pinning, and size

Order, visibility, and start/end pinning are portable semantic state. Pixel width belongs to the DOM or Vue host. This keeps Core platform-independent while each rendered surface can use real measurements.

Column widths come from the column definition (`size`, `minSize`, `maxSize`, `grow`, `autoSize`). `ColumnResizeHandle` supports pointer and keyboard input (Arrow, Shift+Arrow, Home, End, Enter or double-click to auto-size, Escape to cancel a drag) and clamps to the definition's limits; resized widths live in `columnSizes`, which can be persisted or controlled with `columnSizeState`. Column visibility, order and pinning update controller `columnState`, so they can be persisted or controlled by the application too. Headers marked `reorderable` move with Alt+Arrow, Alt+Home, Alt+End or a pointer drag and announce the move; columns stay inside their pin region (start, center or end), and a header group may not straddle regions.

A column with `leading: true`, such as the one that selects rows, stays before every other column. No move or pin takes it from there, and it is pinned to the start while another column is. One column can lead, and it belongs to no header group.

## Connect data and render request states

`useDataTable({ source })` executes requests, and the returned controller exposes `status`, `error`, `reload`, and `cancel`. Tabular does not prescribe the spinner, empty state, error copy, or retry control. It keeps the last accepted view while exposing the new request separately.

| Situation | Read this state |
| --- | --- |
| Initial request | `status === 'loading-initial'` with no accepted view |
| Sorting request | `status === 'refetching'`; existing `rows` remain while a request is pending |
| Empty result | `status === 'empty-no-data'`, or `'empty-no-matches'` while a filter is enabled |
| Failure and retry | `'error-initial'` or `'error-refetch'`, `error`, `reload()` |

See [async data sources](./data-source.md) for the complete flow.

## Preserve row types in Vue

`createDataTableComponents(table)` creates a component namespace bound to the source response schema. A Body slot therefore preserves the inferred `rows[].cells` type, and Cell inherits the row ID from Body.

```vue
<DataTable.Body v-slot="{ row }">
  <DataTable.Cell column="name">{{ row.cells.name }}</DataTable.Cell>
  <DataTable.Cell column="role">{{ row.cells.role }}</DataTable.Cell>
</DataTable.Body>
```

Body owns normal row iteration. Use `<DataTable.Body manual>` and explicit `DataTable.Row` only for low-level rendering. To render only the rows in view, pass `useTabularVirtual` from `@sectile/vue/virtual/tabular` to the Body's `virtual` prop; see [optional virtualization](./virtual.md).

## Find a public part

| Goal | Vue part | DOM/Core equivalent |
| --- | --- | --- |
| Table and name | `Root`, `Caption` | native table / controller projection |
| Headers | `Header`, `HeaderRow`, `ColumnHeader` | header attributes / schema |
| Query | `SortTrigger`, `FilterControl` | bind functions / `set-query` event |
| Rows | `Body`, `Row`, `Cell` | element registration / projection rows |
| Selection | `SelectionControl`, `BulkSelectionControl` | checkbox binding / selection event |
| Groups | `Disclosure` | disclosure binding / `set-row-expanded` event |
| Details | `DetailDisclosure`, `DetailRow`, `DetailCell` | detail bindings / `set-row-detail-expanded` event |
| Editing | `Editor` | editor binding / commit command |
| Column size | `ColumnResizeHandle` | resize binding / host size state |

See [Vue composition](./vue.md), [DOM composition](./dom.md), and [shared contracts](./contracts.md) for installation paths and full state shapes.
