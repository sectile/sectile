# @sectile/tabular

[![npm](https://img.shields.io/npm/v/@sectile/tabular)](https://www.npmjs.com/package/@sectile/tabular)
[![license](https://img.shields.io/npm/l/@sectile/tabular)](https://github.com/sectile/sectile/blob/main/packages/tabular/LICENSE)

Renderer-neutral table and grid queries, row selection, cell editing, and hierarchy.

```sh
npm install @sectile/tabular
```

## Highlights

- **Three surfaces**: read-oriented tables, editable grids, and hierarchical tree grids.
- **Queries**: sorting, filtering, grouping, and aggregation on local or server data.
- **Remote sources**: paging, cancellation, loading, failure, and retry.
- **Optional virtualization**: add `@sectile/virtual` only when the accepted view is large.

## Entry points

| Area | Entries |
| --- | --- |
| Surfaces | `data-table`, `data-grid`, `data-tree-grid` |
| Data | `model`, `query`, `params`, `source` |
| Virtualization | `virtual` |

Browser and Vue hosts: `@sectile/dom/tabular` and `@sectile/vue/data-table`, `data-grid`, and `data-tree-grid`.

## Learn more

- [Documentation](https://github.com/sectile/sectile/blob/main/docs/packages/tabular.md)
- [Changelog](https://github.com/sectile/sectile/blob/main/packages/tabular/CHANGELOG.md)
