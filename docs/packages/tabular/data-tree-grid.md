# DataTreeGrid

DataTreeGrid adds parent and child rows to DataGrid's cell cursor and editing model. Use it for service ownership, file-like inventory, and grouped permissions where users work on leaf cells while retaining **parent context**.

## Expand and collapse branches

A group disclosure changes expansion state and requests a new view. Tabular does not hide an arbitrary nested DOM subtree. The source returns a flat list of currently visible rows plus hierarchy metadata for the active expansion.

Rows can carry `level`, `positionInSet`, `setSize`, and parent/group IDs. A parent that does not match a filter may remain as `contextOnly` so its matching descendants keep meaningful location. It is navigation context, not a selectable or editable record.

## Select leaf rows

Checkbox selection applies to leaves. A Shift range follows visible leaf order, skipping group rows and collapsed descendants. The header control represents every leaf matched by the current query revision.

For group-level selection, pass a group-leaves target to `BulkSelectionControl`. It stores source-resolvable intent instead of enumerating every descendant ID.

## Navigate, edit, and recover

Arrow-key navigation and edit mode follow DataGrid. Left and Right may move columns or collapse and expand a branch according to product policy. If collapse hides the cursor or editor, recovery targets a nearby visible cell or the owning group row.

An edit commit is a command; the application persists it. A view arriving after persistence or expansion is accepted atomically only after its request, source, and view revisions match.

## Preserve parent context during query

Sort and filter descriptors can be sent directly to a server. The server returns matching leaves and any ancestors required for navigation as `contextOnly`, so users can still understand which branch contains a result.

The [async source](./data-source.md) shows request serialization, loading, errors, and stale-response rejection in a live UI.

## Group rows by a column

Grouping is part of the query: a group descriptor names a column and a grouping policy, and the source returns group rows with the leaves under expanded groups. DataTable and DataGrid stay flat.

`GroupTrigger` (or the Opus column menu item "Group by this column") dispatches `toggle-column-group { columnID }`. Tabular builds the descriptor from the column's `groupPolicy` (default `equals`) and requires the `group` capability on the column. A client source needs `policies.grouping`; `createTabularGroupings()` ships the `equals` policy, with group IDs of the form `${parentGroupID ?? 'group'}/${column}=${value}`. A server reads `request.query.groups` and answers with the same row shape.

## Aggregate group rows

An aggregate descriptor (`{ id, columnID, policy }`, capability `aggregate`) fills the group row's cell for that column. Aggregates are only query descriptors: set them with `set-aggregates` or `defaultQuery.aggregates`, because nothing derives them from the schema. `createTabularAggregations()` ships `sum`, `average`, `min`, `max` and `count`; non-numeric values are skipped and a column with no numeric value yields `null`. Opus only displays the group row's cells and never computes an aggregate.

## Detail rows

Leaf rows can open a detail row, tracked by `detailExpansion` and kept apart from group expansion. Opening a detail issues no source request. See [DataTable](./data-table.md#show-a-detail-row-under-a-row) for the projection and ARIA rules.

## Pivot (advanced)

Pivot descriptors (`set-pivots`) and the client pivot policy remain available headlessly, but there is no Opus pivot interface. A pivot rewrites the column schema and header tree, so a host that uses it must supply its own column and header rendering and take on the column-state, pinning and sizing consequences.

## Large treegrids

Tabular computes hierarchy semantics for visible rows but does not measure DOM or scroll. Install and compose `@sectile/virtual` only when a large treegrid is a measured bottleneck. See [optional virtualization](./virtual.md).

## Find a public part

| Goal | Vue part | Primary state or behavior |
| --- | --- | --- |
| Treegrid boundary | `Root` | cursor, edit mode, tree metadata |
| Hierarchical rows | `Body`, `Row`, `Cell` | level, position, contextOnly |
| Expansion | `RowDisclosure` | expansion query and new request |
| Grouping | `GroupTrigger` | `toggle-column-group` and a new request |
| Details | `DetailDisclosure`, `DetailRow`, `DetailCell` | `detailExpansion`, no request |
| Selection | `RowSelectionControl`, `BulkSelectionControl` | visible leaf range, group leaves |
| Editing | `Editor` | leaf-cell commit/cancel/restore |
| Columns | `ColumnHeader`, `ColumnResizeHandle` | query and host size |

Import Core from `@sectile/tabular/data-tree-grid`, and DOM or Vue bindings from `@sectile/dom/tabular` and `@sectile/vue/data-tree-grid`.
