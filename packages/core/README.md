# @sectile/core

[![npm](https://img.shields.io/npm/v/@sectile/core)](https://www.npmjs.com/package/@sectile/core)
[![license](https://img.shields.io/npm/l/@sectile/core)](https://github.com/sectile/sectile/blob/main/packages/core/LICENSE)

Renderer-neutral structures and deterministic interaction state transitions.

```sh
npm install @sectile/core
```

## Highlights

- **No renderer required**: the same rules run under Vue, the DOM, a terminal, a server, or tests.
- **Ordered identity**: sequences, grids, trees, selection, and cursor state keyed by stable IDs.
- **Exact values**: ranges, decimals, and units without floating-point drift.
- **Predictable failures**: transitions return typed results and leave state unchanged on failure.

## Entry points

| Area | Entries |
| --- | --- |
| Structures | `sequence`, `grid`, `tree`, `selection`, `range`, `geometry`, `json` |
| Values | `units`, `color`, `text`, `revision`, `result` |
| Components | `listbox`, `combobox`, `menu`, `dialog`, `slider`, `tabs`, `tree-view`, and more |

## Learn more

- [Documentation](https://github.com/sectile/sectile/blob/main/docs/packages/core.md)
- [Changelog](https://github.com/sectile/sectile/blob/main/packages/core/CHANGELOG.md)
