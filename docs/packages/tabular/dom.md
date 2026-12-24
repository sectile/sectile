# DOM composition

`@sectile/dom/tabular` connects semantic controllers to existing HTML elements. The application creates and styles elements; the connection owns native/ARIA attributes, events, focus, form values, and registration lifetimes.

```sh
pnpm add @sectile/dom @sectile/tabular
```

Open **Code → DOM** to see existing HTML elements registered for sorting, rows, cells, and source execution.

## Create or connect

`createDataTable` creates both a semantic controller and a DOM connection. `connectDataTable` attaches DOM behavior to an existing `@sectile/tabular` controller. DataGrid and DataTreeGrid expose the same `create*` and `connect*` pairs.

```ts
import { createDataTable } from '@sectile/dom/tabular'

const connection = createDataTable({
  table: document.querySelector<HTMLTableElement>('#users')!,
  columns,
  onCommand(command) {
    if (command.type === 'request-view') resolveView(command.request)
    if (command.type === 'request-value-commit') saveCells(command.requestID, command.changes)
  },
  onSnapshotChange() {
    render(connection.getProjection())
  },
})
```

## Run the source

`connectTabularSource(connection, resolver, { timeoutMs, onError })` answers every `request-view` for a connection and reports how each request ended. It owns at most one `AbortController` and one timer for the single pending request, so none remain after `dispose()`. It exposes `reload()` (also the retry), `cancel()`, `replaceResolver()`, and `dispose()`. A request that stays pending past `timeoutMs` is aborted and fails with a retryable `TimeoutError`; a late answer is dropped.

With `commitValue(request, { signal })` the same source also writes edits. Each `request-value-commit` command runs the handler once: returning saves every cell, and rejecting fails the request, or only the cells listed in the rejection's `cells`. Each pending commit owns one `AbortController`, and `commitTimeoutMs` adds one timer that aborts the request and fails it with a `TimeoutError`. Replacing the source, `cancel-value-commits` and `dispose()` abort pending commits, and a late answer is dropped. `onCommitError` hears each failure once. Without `commitValue` a commit stays pending until you call `connection.resolveValueCommit(requestID)` or `connection.failValueCommit(requestID, { error, cells })`.

The root projects `data-state` (the load status) and `aria-busy="true"` while loading or refetching. Pass `liveRegion: { message(announcement), throttleMs }` to keep a polite `role="status"` region after the root; you supply the text, and a 500 ms trailing throttle coalesces bursts. Without the option there is no region.

## Register elements

Only rows and cells in the current projection can be registered. Call each returned release function when rendering removes an element.

```ts
const releaseRow = connection.registerRow(rowElement, { rowID: row.id })
const releaseCell = connection.registerCell(cellElement, {
  cell: { rowID: row.id, columnID: 'name' },
})
connection.setHeaderCellAttributes(nameHeader, { columnID: 'name' })

if (!releaseRow.ok || !releaseCell.ok) throw new Error('DOM and projection do not match.')

onRowUnmount(() => {
  releaseCell.value()
  releaseRow.value()
})
```

DataTable keeps native table elements. Grid profiles project grid/treegrid roles, indices, selection, expansion, level, and position metadata to ordinary HTMLElements.

Bind a leaf header with `{ columnID: 'name' }`; the connection resolves its actual schema node. Only a nested group header uses `{ headerNodeID: 'employment' }`. The equivalent Vue props are `column="name"` and `header="employment"`.

Headers of several rows take the widths of the columns below them. What the page adds depends on the root:

- **DataTable.** A native table with `table-layout: fixed` reads widths from `<col>` elements or its first row only, and a group header takes that row. Render a `<colgroup>` with one `<col>` per visible column and give each the attributes of `getDataTableColumnAttributes(snapshot, { columnID })`; it then follows resizing. The root carries `--sectile-columns-size`, the inline size to give the table.
- **DataGrid and DataTreeGrid.** Mark the element that holds the header rows with `data-part="header"`. The connection writes the visible columns on it as `grid-template-columns` and places each header with `grid-column` and `grid-row`. Give that element `display: grid` and its rows `display: contents`; the rows keep their role. `getTabularGridHeaderAttributes(context)` states the same in server markup.

`data-first-column` marks the headers and cells of the first visible column at every header depth.

## Bind behavior

Every `bind*` function applies attributes and listeners together and returns a release function.

```ts
const releases = [
  connection.bindSortTrigger(nameSortButton, { columnID: 'name' }),
  connection.bindFilterControl(searchInput, {
    scope: 'global', id: 'user-search', predicate: 'search',
    parse: (text) => text.trim() === '' ? null : { text, columnIDs: ['name', 'team'] },
  }),
  connection.bindSelectionControl(rowCheckbox, { rowID: 'user-42' }),
  connection.bindBulkSelectionControl(allCheckbox, { target: { kind: 'all-matching' } }),
  connection.bindColumnResizeHandle(resizeButton, { columnID: 'name', step: 12 }), // limits come from the column definition
]

onUnmount(() => releases.forEach((release) => release()))
```

DataTable uses `bindDisclosure`; DataTreeGrid uses `bindRowDisclosure`. Grid profiles use `bindRowSelectionControl` to keep row selection independent from the cell cursor.

## Editors

```ts
const releaseEditor = connection.bindEditor(input, {
  cell: { rowID: 'user-42', columnID: 'quota' },
  parseValue: parseQuota,
  blur: 'commit',
  commitOn: 'settle',
})
```

- `parseValue(text)` turns the text into the value to commit. A failure keeps the edit open, sets `aria-invalid`, and is reported through `set-edit-error` as the edit's error.
- `readValue(element)` reads the value from the element instead, as a select or a custom control needs. A checkbox reads `checked` without it.
- `blur` is what leaving the editor does: `commit` (default; an invalid value is reverted and announced through `liveRegion`'s `editReverted`), `cancel` or `keep`. `ownsFocus(node)` names a popup node that still counts as inside the editor.
- `commitOn: 'change'` also commits when the control reports a change, as a select or a checkbox does.
- `connection.bindEditorError(element, { cell })` marks the element that explains a failed edit and links the editor to it with `aria-errormessage`. `connection.commitEditor(cell)` and `connection.cancelEditor(cell)` settle the edit of a cell from your own buttons.

Grid profiles start an edit with Enter, F2, a double click, a printable key (which replaces the value) or Backspace and Delete (which start from nothing), and they connect Escape, composition, focus transfer and recovery after removal. When the source changes the edited cell's value while the edit is open, the edit carries a `conflict` with the source's value; nothing is overwritten. A DataTable editor commits a value as soon as the control reports it. Where the value is written is the source's: a column's `commit` is `pessimistic` (default; the new value shows after the save) or `optimistic` (it shows at once and returns to the accepted value if the save fails). Cells report `saving`, `save-failed`, `loading`, `error` and `saved` through `data-state`, most urgent first. `liveRegion` also takes `commitFailed({ cell, count })`, which speaks when a save fails while the person is elsewhere.

## Column size and controlled state

```ts
const connection = connectDataGrid({
  controller: grid,
  root: gridElement,
  columnSizes: { name: 240, role: 180 },
  onColumnSizesChange(next) {
    persistedSizes = next
  },
})

connection.syncControlledValues({
  query,
  rowSelection,
  columnState,
  accessState,
  expansion,
  columnSizes: persistedSizes,
})
```

Pixel sizes are DOM host state and remain separate from semantic order, visibility, and pinning. Controlled ownership is fixed for the connection lifetime.

## Focus and reveal commands

Grid profiles keep one cell in the tab sequence and connect directional movement. If a target is projected but not mounted, the connection emits `request-reveal-cell`. Use scrolling or a virtualizer to mount it, then call `refresh()`.

## Cleanup

```ts
connection.refresh()    // Re-project current state to registered elements
connection.disconnect() // Release listeners and registrations
```

A connection created with `create*` also disposes its owned controller. A connection made with `connect*` leaves the external controller alive.
