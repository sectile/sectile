# Tabular with Vue

The Vue Tabular API is split by profile across `@sectile/vue/data-table`, `@sectile/vue/data-grid`, and `@sectile/vue/data-tree-grid`. Install the optional `@sectile/tabular` peer when using one of these entry points.

```sh
pnpm add @sectile/vue @sectile/tabular vue
```

Open **Code → Vue** to see controller creation, typed compound components, Provider, and source composition in one file.

## Choose a profile

- [DataTable](./data-table.md) includes a live directory with sorting, filtering, explicit and all-matching selection, grouped disclosure, native forms, and edit intent.
- [DataGrid](./data-grid.md) includes live two-dimensional navigation, row selection, editing, commit/cancel, and recovery behavior.
- [DataTreeGrid](./data-tree-grid.md) includes live hierarchy disclosure, leaf selection, editing, and collapse recovery.

Each page includes the complete source of its running example plus focused patterns for individual features.

## Provider and injection

Create the controller in `setup`, then call `createData*Components` once to obtain the schema-typed component namespace. Its Provider injects the bound controller through the subtree and takes no controller prop.

```vue
<script setup lang="ts">
import {
  useDataGrid,
  createDataGridComponents,
} from '@sectile/vue/data-grid'

const grid = useDataGrid({
  source: (request, { signal }) => resolveUsers(request, signal),
})
const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="Users">
      <!-- Header, Body, Row, Cell, and controls inject grid here. -->
    </DataGrid.Root>
  </DataGrid.Provider>

  <button v-if="grid.status.value === 'error-initial'" @click="grid.reload">Retry</button>
</template>
```

Nested Providers form nested scopes and each part resolves the nearest matching Provider. A part used outside a matching Provider fails immediately. Body renders accepted source rows and exposes each schema-typed `row` to its slot. Nested cells and controls inherit the current row ID; arbitrary local IDs that are absent from the current projection cannot be registered as interactive rows or cells.

## Public API by profile

| Profile | Creation and context | Structure | Controls and editing |
| --- | --- | --- | --- |
| DataTable | `useDataTable`, `createDataTableComponents`, `useDataTableContext` | `DataTable.Caption`, `Header`, `HeaderRow`, `ColumnHeader`, `Body`, `Row`, `Cell` | `SortTrigger`, `FilterControl`, `SelectionControl`, `BulkSelectionControl`, `Disclosure`, `ColumnResizeHandle`, `Editor` |
| DataGrid | `useDataGrid`, `createDataGridComponents`, `useDataGridContext` | `DataGrid.Header`, `HeaderRow`, `ColumnHeader`, `Body`, `Row`, `Cell` | `SortTrigger`, `FilterControl`, `RowSelectionControl`, `BulkSelectionControl`, `ColumnResizeHandle`, `Editor` |
| DataTreeGrid | `useDataTreeGrid`, `createDataTreeGridComponents`, `useDataTreeGridContext` | `DataTreeGrid.Header`, `HeaderRow`, `ColumnHeader`, `Body`, `Row`, `Cell` | `SortTrigger`, `FilterControl`, `RowSelectionControl`, `BulkSelectionControl`, `RowDisclosure`, `ColumnResizeHandle`, `Editor` |

Every profile entry point exports its own parts, `Props`, `SlotProps`, controller contracts, source contracts, and helpers. The Vue package root does not export these APIs.

## Source execution and UI states

`useData*` owns exactly one source executor and starts it after mount. The returned controller exposes a reactive `status` (one of `not-loaded`, `loading-initial`, `refetching`, `ready`, `stale`, `empty-no-data`, `empty-no-matches`, `error-initial`, `error-refetch`) and `error`, cancels replaced work, and ignores stale completion. `timeoutMs` fails a request that stays pending with a retryable `TimeoutError`. Its resolver owns transport only. The automatic `Body` renders `#loading`, `#empty="{ status }"`, and `#error="{ error, retryable, retry, status }"` slots in place of rows; the Root sets `data-state` and `aria-busy`, and keeps a live region when given `announce`. The application owns cache and suspense presentation.

A table knows its columns only from its first answer, unless something names them earlier. A query, a column state, or a header that exists before that answer needs them. `initialView` brings the columns together with the first answer, so the source is not read. A source that has `columnSchema: { columns, headers }`, such as `Object.assign(read, { columnSchema })`, brings the columns alone: the table starts with them, shows `loading-initial`, and reads once after mount. When a later answer no longer names a column, the rules of the query on it stay until the application removes them, and only a new rule on that column is refused.

SSR does not execute a source resolver. Hydration must begin from the same accepted view. `sourceKey` replaces a semantic source generation; `replaceResolver` changes transport logic without changing the controller.

The [async data source](./data-source.md) guide includes a working sort, search, and pagination request plus loading, stale, error, and retry presentation.

## Type inference

The source response is the schema owner. `useData*` infers leaf and group cell types from `rows[].cells`, and `createData*Components(controller)` carries them into every part and Body slot. `column` accepts inferred nested paths, including array indexes. A direct cell key wins over path traversal, so an existing flat key such as `"profile.name"` remains valid.

Do not copy that schema into a second client-side `columns` configuration. Declare stable presentation directly with Compound parts. If the server truly returns a dynamic schema, iterate the accepted source schema in the template instead.

```ts
const inferred = useDataTable({
  source: async (request) => ({
    ...request,
    viewRevision: 1,
    matchingLeafCount: { kind: 'known', value: 1 },
    visibleRowCount: { kind: 'known', value: 1 },
    rows: [{
      kind: 'leaf',
      id: 'user-1',
      cells: { profile: { name: 'Ada' }, items: [{ price: 10 }] },
    }],
    columnSchema: {
      revision: request.columnSchemaRevision,
      columns: [{ id: 'profile.name' }, { id: 'items[0].price' }],
      headers: [],
    },
    removedRowIDs: [],
  }),
})
const InferredTable = createDataTableComponents(inferred)
// accepted: profile.name, items[0].price
```

```vue
<InferredTable.Body v-slot="{ row }">
  <InferredTable.Cell column="profile.name">{{ row.cells.profile.name }}</InferredTable.Cell>
  <InferredTable.Cell column="items[0].price">{{ row.cells.items[0]?.price }}</InferredTable.Cell>
</InferredTable.Body>
```

There is no separate broad component API. The namespace created for a controller is the single public component API for its schema and Provider scope.

## Controlled state and slots

Pass a ref for controlled ownership or a `default*` value for uncontrolled ownership. A controlled callback proposes a value; synchronize the ref before its source request starts.

```ts
const query = ref(createTabularQuery())
const selection = ref<DataTableRowSelection>({ kind: 'explicit-rows', rowIDs: [] })

const table = useDataTable({
  source: resolveUsers,
  query,
  onQueryChange: (next) => { query.value = next },
  rowSelection: selection,
  onRowSelectionChange: (next) => { selection.value = next },
})
```

Root and part slots expose the source and interaction state near the template that renders it.

```vue
<DataGrid.Root v-slot="{ acceptedViewState, requestState, cursor, editState }">
  <p v-if="requestState.kind === 'pending'" aria-live="polite">Updating…</p>
  <p v-if="acceptedViewState.kind === 'stale'">Showing the previous result.</p>
  <span>Cell: {{ cursor.current?.rowID }} / {{ cursor.current?.columnID }}</span>
  <span>Mode: {{ editState.kind }}</span>
</DataGrid.Root>
```

Use `useData*Context()` when a descendant component needs the same values in script. Calling it outside a matching Provider fails immediately.

## Select a remote group's leaves

Render `BulkSelectionControl` with `target` set to `{ kind: 'group-leaves', groupID }` and pass `groupSelection` to opt in to remote group selection. Pass `null` while counts are unavailable. A current aggregate supplies `totalLeafCount`, `selectedLeafCount`, and a `scope` containing `groupID`, `sourceGeneration`, `matchRevision`, `rowSelectionRevision`, and `membershipRevision`. Count distinct eligible leaves across all pages, including collapsed descendants. Count selection against the controller's accepted `rowSelection`.

1. Dispatch `sync-group-membership-revision` for the current source and query when the adapter knows the membership revision. Derive each aggregate's scope from the accepted controller state and the membership revision used by the count request.
2. In `Root`'s `onCommand`, handle `request-bulk-selection` with a group target and `target.intent`. Use the intent's `rowSelection` and `selected` flag to resolve only the eligible leaf IDs whose membership in the selection changes. The intent provides `changedRowCount` for this response. Selection outside the group is preserved.
3. Dispatch `resolve-group-leaf-selection` with the same `requestID` and `scope`, and `changedRowIDs`. On adapter failure, dispatch `fail-group-leaf-selection` with the same identity. Read `state.groupSelection.error` for a current failure. Refresh counts for the new `rowSelectionRevision` after applying a delta.

Missing or stale counts, or a group with no leaves, disable the control. While a request is in progress every group control carries `aria-disabled` and stays in the tab order, and only the control whose request it is sets `aria-busy`; an indeterminate control projects `aria-checked="mixed"`. A source, query, accepted selection, or membership change invalidates an in-flight reply. Paging and collapse leave a valid aggregate usable when its scope is current.

## Rendering contracts

- `as` selects the rendered element; `asChild` adopts exactly one valid child.
- Body repeats accepted rows by default. Its slot exposes `{ row, rowIndex, isGroup }`; `manual` enables explicit low-level Row composition.
- Cells and leaf headers use `column="name"`. Explicit `rowId` is needed only outside automatic Body composition.
- Only a nested group header uses `header="employment"` to identify its schema node. `HeaderRow` has no depth prop; the schema determines depth, spans, and ARIA metadata.
- `DataTable.Header` renders a `<colgroup>` of the visible columns before its `<thead>`, because a fixed table reads its widths there when the first header row holds groups. A grid's `Header` carries the visible columns as `grid-template-columns` and each `ColumnHeader` its place in them; the page or theme gives `Header` `display: grid` and `HeaderRow` `display: contents`.
- Body slot rows preserve the leaf or group cell schema inferred from the source response. Compound `column` props accept its nested object and array paths.
- Name a native DataTable with `Caption` or `aria-labelledby`. Grid and TreeGrid use `aria-label` or `aria-labelledby`.
- Native DataTable markup retains table semantics and form submission.
- DataGrid and DataTreeGrid project grid/treegrid ARIA, a roving tab stop, cursor, and edit state.
- Controlled ownership is fixed for the mounted Provider.
- Column sizes, measurement, scroll, and resize remain host state, not semantic state.

## `as` and `asChild`

`as` changes the default element. `asChild` merges a part's attributes, events, and ref into one valid child, so an existing design-system input or button can adopt Tabular behavior without recreating its styling.

```vue
<DataTable.FilterControl as-child scope="column" column="name" id="name-search" predicate="contains">
  <TextField type="search" aria-label="Search users" />
</DataTable.FilterControl>

<DataGrid.Editor as-child column="quota">
  <NumberField aria-label="Quota" />
</DataGrid.Editor>
```

The adopted child must resolve to one element. When replacing a structural part, the application remains responsible for satisfying the native or ARIA host contract.
