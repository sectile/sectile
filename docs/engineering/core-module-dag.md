# Core module DAG

> Generated from `verification/core-layers/manifest.json` and Core source imports.

Modules: 145; edges: 798; public subpaths: 78; cycles: 0; upward edges: 0.

## Layers

| Layer | Modules |
|---|---:|
| composites | 14 |
| editing | 8 |
| foundation | 3 |
| kernel | 10 |
| public | 67 |
| reference | 25 |
| runtime | 1 |
| state | 8 |
| structures | 9 |

## Highest public blast radius

| Module | Transitive dependents | Public subpaths |
|---|---:|---:|
| `src/error-code.ts` | 140 | 77 |
| `src/result.ts` | 138 | 77 |
| `src/shared.ts` | 139 | 77 |
| `src/internal/kernel/foundation.ts` | 133 | 72 |
| `src/internal/kernel/indexed-sequence.ts` | 90 | 54 |
| `src/structures/sequence.ts` | 88 | 54 |
| `src/internal/kernel/machine.ts` | 93 | 53 |
| `src/interaction.ts` | 55 | 47 |
| `src/identity.ts` | 52 | 44 |
| `src/internal/runtime/revision.runtime.ts` | 53 | 44 |
| `src/revision.ts` | 52 | 44 |
| `src/adapter-runtime.ts` | 51 | 43 |
| `src/internal/kernel/hangul.ts` | 53 | 43 |
| `src/internal/kernel/publication.ts` | 52 | 43 |
| `src/internal/editing/text.editing.ts` | 56 | 42 |
| `src/internal/kernel/typed-text.ts` | 51 | 42 |
| `src/typeahead.ts` | 50 | 42 |
| `src/owned-controller.ts` | 49 | 41 |
| `src/internal/state/cursor.state.ts` | 53 | 23 |
| `src/internal/state/selection.state.ts` | 35 | 16 |

## Public subpaths

| Subpath | Source | Layer | Direct facade targets |
|---|---|---|---|
| `.` | `src/index.ts` | public | `src/cascade-list.ts`, `src/cascade-select.ts`, `src/collection-window.ts`, `src/editable.ts`, `src/error-code.ts`, `src/interaction.ts`, `src/layer-stack.ts`, `src/number-field.ts`, `src/pin-input.ts`, `src/quantity-field.ts`, `src/reorder.ts`, `src/selection.ts`, `src/shared.ts`, `src/shared.ts`, `src/spin-button.ts`, `src/structures/sequence.ts`, `src/tags-input.ts`, `src/units.ts` |
| `./accordion` | `src/accordion.ts` | public | `src/choice-controller.ts`, `src/interaction.ts`, `src/internal/composites/listbox.composite.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/internal/state/choice.state.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/selection.state.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./adapter-runtime` | `src/adapter-runtime.ts` | public | `src/error-code.ts`, `src/identity.ts`, `src/interaction.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/publication.ts`, `src/revision.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./alert-dialog` | `src/alert-dialog.ts` | public | `src/internal/composites/popup.composite.ts`, `src/internal/kernel/machine.ts`, `src/popup-controller.ts`, `src/result.ts`, `src/shared.ts` |
| `./anchored-layout` | `src/structures/anchored-layout.ts` | structures | `src/internal/kernel/foundation.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/geometry.ts` |
| `./carousel` | `src/carousel.ts` | public | `src/interaction.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/pause.state.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./cascade-list` | `src/cascade-list.ts` | public | `src/interaction.ts`, `src/internal/composites/cascade-choice.composite.ts`, `src/internal/kernel/foundation.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/tree.ts` |
| `./cascade-select` | `src/cascade-select.ts` | public | `src/interaction.ts`, `src/internal/composites/cascade-choice.composite.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/tree.ts` |
| `./checkbox` | `src/checkbox.ts` | public | `src/interaction.ts`, `src/internal/state/checked.state.ts`, `src/internal/state/checked.state.ts`, `src/shared.ts`, `src/value-controller.ts` |
| `./checkbox-group` | `src/checkbox-group.ts` | public | `src/choice-controller.ts`, `src/interaction.ts`, `src/internal/composites/listbox.composite.ts`, `src/internal/kernel/foundation.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/selection.state.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./collection-window` | `src/collection-window.ts` | public | `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/result.ts`, `src/shared.ts` |
| `./color` | `src/structures/color.ts` | structures | `src/internal/kernel/foundation.ts`, `src/result.ts`, `src/shared.ts` |
| `./color-picker` | `src/color-picker.ts` | public | `src/editing/color-text.ts`, `src/interaction.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/color.ts` |
| `./color-text` | `src/editing/color-text.ts` | editing | `src/internal/kernel/foundation.ts`, `src/shared.ts`, `src/structures/color.ts` |
| `./combobox` | `src/combobox.ts` | public | `src/choice-controller.ts`, `src/interaction.ts`, `src/internal/composites/combobox.composite.ts`, `src/internal/composites/combobox.composite.ts`, `src/internal/editing/text.editing.ts`, `src/internal/state/cursor.state.ts`, `src/owned-controller.ts`, `src/shared.ts` |
| `./data-source` | `src/data-source.ts` | public | `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/shared.ts` |
| `./dialog` | `src/dialog.ts` | public | `src/internal/composites/popup.composite.ts`, `src/popup-controller.ts`, `src/result.ts`, `src/shared.ts` |
| `./disclosure` | `src/disclosure.ts` | public | `src/interaction.ts`, `src/internal/state/open.state.ts`, `src/internal/state/open.state.ts`, `src/popup-controller.ts`, `src/shared.ts` |
| `./drawer` | `src/drawer.ts` | public | `src/internal/composites/popup.composite.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/internal/state/open.state.ts`, `src/popup-controller.ts`, `src/result.ts`, `src/shared.ts` |
| `./editable` | `src/editable.ts` | public | `src/interaction.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/shared.ts` |
| `./feed` | `src/feed.ts` | public | `src/collection-window.ts`, `src/identity.ts`, `src/interaction.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/cursor.state.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/revision.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./geometry` | `src/structures/geometry.ts` | structures | `src/internal/kernel/foundation.ts`, `src/result.ts`, `src/shared.ts` |
| `./grid` | `src/structures/grid.ts` | structures | `src/internal/kernel/foundation.ts`, `src/internal/kernel/indexed-sequence.ts`, `src/result.ts`, `src/shared.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./grid-control` | `src/grid-control.ts` | public | `src/cell-controller.ts`, `src/internal/composites/grid-control.composite.ts`, `src/internal/composites/grid-control.composite.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/selection.state.ts`, `src/owned-controller.ts`, `src/shared.ts`, `src/shared.ts`, `src/structures/grid.ts`, `src/structures/grid.ts` |
| `./identity` | `src/identity.ts` | public | `src/internal/kernel/foundation.ts`, `src/shared.ts`, `src/shared.ts`, `src/shared.ts`, `src/shared.ts` |
| `./interaction` | `src/interaction.ts` | public | `src/result.ts`, `src/shared.ts`, `src/shared.ts` |
| `./json` | `src/structures/json.ts` | structures | `src/error-code.ts`, `src/result.ts`, `src/result.ts` |
| `./layer-stack` | `src/layer-stack.ts` | public | `src/internal/kernel/foundation.ts`, `src/internal/kernel/indexed-sequence.ts`, `src/internal/kernel/machine.ts`, `src/internal/state/open.state.ts`, `src/internal/state/open.state.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./listbox` | `src/listbox.ts` | public | `src/choice-controller.ts`, `src/internal/composites/listbox.composite.ts`, `src/internal/composites/listbox.composite.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/selection.state.ts`, `src/owned-controller.ts`, `src/shared.ts`, `src/structures/sequence.ts`, `src/typeahead.ts` |
| `./menu` | `src/menu.ts` | public | `src/adapter-runtime.ts`, `src/interaction.ts`, `src/internal/composites/menu.composite.ts`, `src/internal/composites/menu.composite.ts`, `src/internal/state/cursor.state.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/tree.ts`, `src/typeahead.ts` |
| `./menu-button` | `src/menu-button.ts` | public | `src/internal/composites/menu.composite.ts`, `src/menu.ts` |
| `./menubar` | `src/menubar.ts` | public | `src/internal/composites/menu.composite.ts`, `src/menu.ts` |
| `./meter` | `src/meter.ts` | public | `src/internal/composites/meter.composite.ts`, `src/internal/composites/meter.composite.ts`, `src/internal/kernel/bounded-scalar.ts`, `src/internal/kernel/foundation.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/range.ts` |
| `./meter-group` | `src/meter-group.ts` | public | `src/internal/composites/meter.composite.ts`, `src/internal/kernel/bounded-scalar.ts`, `src/internal/kernel/foundation.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/range.ts` |
| `./multi-thumb-slider` | `src/multi-thumb-slider.ts` | public | `src/interaction.ts`, `src/internal/composites/slider.composite.ts`, `src/internal/kernel/bounded-scalar.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/cursor.state.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/range.ts`, `src/structures/sequence.ts` |
| `./navigation-menu` | `src/navigation-menu.ts` | public | `src/internal/composites/menu.composite.ts`, `src/menu.ts`, `src/structures/tree.ts` |
| `./number-field` | `src/number-field.ts` | public | `src/editing/number-field-format.ts`, `src/editing/number-field-format.ts`, `src/interaction.ts`, `src/internal/editing/calculator.editing.ts`, `src/internal/editing/calculator.editing.ts`, `src/internal/editing/draft.editing.ts`, `src/internal/editing/number.editing.ts`, `src/internal/kernel/decimal.ts`, `src/internal/kernel/decimal.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/shared.ts`, `src/text.ts` |
| `./number-field-format` | `src/editing/number-field-format.ts` | editing | `src/internal/kernel/digit.ts`, `src/internal/kernel/foundation.ts`, `src/result.ts`, `src/shared.ts` |
| `./owned-controller` | `src/owned-controller.ts` | public | `src/adapter-runtime.ts`, `src/error-code.ts`, `src/interaction.ts`, `src/internal/editing/text.editing.ts`, `src/revision.ts`, `src/shared.ts`, `src/typeahead.ts` |
| `./package.json` | package metadata | metadata | none |
| `./page-source` | `src/page-source.ts` | public | `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/pagination.ts`, `src/result.ts`, `src/shared.ts` |
| `./pagination` | `src/pagination.ts` | public | `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/result.ts`, `src/shared.ts` |
| `./pin-input` | `src/pin-input.ts` | public | `src/interaction.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/shared.ts` |
| `./popover` | `src/popover.ts` | public | `src/internal/composites/popup.composite.ts`, `src/popup-controller.ts`, `src/result.ts`, `src/shared.ts` |
| `./progress` | `src/progress.ts` | public | `src/internal/kernel/bounded-scalar.ts`, `src/internal/kernel/foundation.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/range.ts` |
| `./quantity-field` | `src/quantity-field.ts` | public | `src/editing/number-field-format.ts`, `src/interaction.ts`, `src/internal/editing/calculator.editing.ts`, `src/internal/editing/draft.editing.ts`, `src/internal/editing/number.editing.ts`, `src/internal/kernel/decimal.ts`, `src/internal/kernel/decimal.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/number-field.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/shared.ts`, `src/text.ts`, `src/units.ts` |
| `./radio-group` | `src/radio-group.ts` | public | `src/choice-controller.ts`, `src/interaction.ts`, `src/internal/composites/linear-choice.composite.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/selection.state.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./range` | `src/structures/range.ts` | structures | `src/internal/kernel/bounded-scalar.ts`, `src/internal/kernel/decimal.ts`, `src/internal/kernel/exact-ratio.ts`, `src/internal/kernel/exact-ratio.ts`, `src/internal/kernel/foundation.ts`, `src/result.ts`, `src/shared.ts`, `src/shared.ts` |
| `./reorder` | `src/reorder.ts` | public | `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/sequence.ts`, `src/structures/tree.ts` |
| `./result` | `src/result.ts` | foundation | `src/error-code.ts`, `src/error-code.ts`, `src/shared.ts`, `src/shared.ts` |
| `./revision` | `src/revision.ts` | public | `src/internal/kernel/machine.ts`, `src/internal/runtime/revision.runtime.ts`, `src/internal/runtime/revision.runtime.ts` |
| `./select` | `src/select.ts` | public | `src/interaction.ts`, `src/internal/composites/linear-choice.composite.ts`, `src/internal/composites/linear-choice.composite.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/indexed-sequence.ts`, `src/internal/kernel/machine.ts`, `src/internal/state/choice.state.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/selection.state.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./selection` | `src/selection.ts` | public | `src/internal/state/selection.state.ts`, `src/result.ts`, `src/shared.ts` |
| `./selection-expression` | `src/structures/selection-expression.ts` | structures | `src/internal/kernel/foundation.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./sequence` | `src/structures/sequence.ts` | structures | `src/internal/kernel/foundation.ts`, `src/internal/kernel/indexed-sequence.ts`, `src/result.ts`, `src/shared.ts`, `src/shared.ts` |
| `./slider` | `src/slider.ts` | public | `src/interaction.ts`, `src/internal/composites/slider.composite.ts`, `src/internal/composites/slider.composite.ts`, `src/internal/kernel/bounded-scalar.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/owned-controller.ts`, `src/shared.ts`, `src/structures/range.ts` |
| `./spin-button` | `src/spin-button.ts` | public | `src/interaction.ts`, `src/internal/composites/slider.composite.ts`, `src/internal/kernel/bounded-scalar.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/range.ts` |
| `./switch` | `src/switch.ts` | public | `src/interaction.ts`, `src/internal/state/checked.state.ts`, `src/result.ts`, `src/shared.ts`, `src/value-controller.ts` |
| `./tabs` | `src/tabs.ts` | public | `src/choice-controller.ts`, `src/interaction.ts`, `src/internal/composites/linear-choice.composite.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/selection.state.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./tags-input` | `src/tags-input.ts` | public | `src/interaction.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/shared.ts` |
| `./tel-format` | `src/editing/tel-format.ts` | editing | `src/editing/tel-text.ts` |
| `./tel-text` | `src/editing/tel-text.ts` | editing | `src/internal/kernel/digit.ts`, `src/result.ts`, `src/shared.ts` |
| `./text` | `src/text.ts` | public | `src/interaction.ts`, `src/internal/editing/draft.editing.ts`, `src/internal/editing/text.editing.ts`, `src/internal/editing/text.editing.ts`, `src/internal/kernel/machine.ts`, `src/owned-controller.ts`, `src/shared.ts` |
| `./text-match` | `src/text-match.ts` | public | `src/internal/kernel/foundation.ts`, `src/internal/kernel/hangul.ts`, `src/result.ts`, `src/shared.ts` |
| `./timer` | `src/timer.ts` | public | `src/adapter-runtime.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/result.ts`, `src/shared.ts` |
| `./toast` | `src/toast.ts` | public | `src/interaction.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/internal/state/pause.state.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/shared.ts` |
| `./toggle-button` | `src/toggle-button.ts` | public | `src/interaction.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/result.ts`, `src/shared.ts`, `src/value-controller.ts` |
| `./toggle-group` | `src/toggle-group.ts` | public | `src/choice-controller.ts`, `src/interaction.ts`, `src/internal/composites/listbox.composite.ts`, `src/internal/kernel/foundation.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/selection.state.ts`, `src/internal/state/selection.state.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./toolbar` | `src/toolbar.ts` | public | `src/choice-controller.ts`, `src/internal/composites/linear-action.composite.ts`, `src/internal/composites/linear-action.composite.ts`, `src/internal/composites/linear-action.composite.ts`, `src/internal/state/cursor.state.ts`, `src/owned-controller.ts`, `src/revision.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./tooltip` | `src/tooltip.ts` | public | `src/internal/state/open.state.ts`, `src/internal/state/open.state.ts`, `src/popup-controller.ts`, `src/shared.ts` |
| `./transfer` | `src/transfer.ts` | public | `src/choice-controller.ts`, `src/identity.ts`, `src/interaction.ts`, `src/internal/composites/listbox.composite.ts`, `src/internal/composites/listbox.composite.ts`, `src/internal/kernel/foundation.ts`, `src/internal/kernel/machine.ts`, `src/internal/state/choice.state.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/selection.state.ts`, `src/owned-controller.ts`, `src/reorder.ts`, `src/result.ts`, `src/revision.ts`, `src/shared.ts`, `src/structures/sequence.ts`, `src/structures/tree.ts`, `src/typeahead.ts` |
| `./tree` | `src/structures/tree.ts` | structures | `src/internal/kernel/foundation.ts`, `src/internal/kernel/indexed-sequence.ts`, `src/result.ts`, `src/shared.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./tree-grid` | `src/tree-grid.ts` | public | `src/cell-controller.ts`, `src/identity.ts`, `src/internal/composites/tree-grid.composite.ts`, `src/internal/composites/tree-grid.composite.ts`, `src/internal/composites/tree-grid.composite.ts`, `src/internal/composites/tree-grid.composite.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/expansion.state.ts`, `src/internal/state/selection.state.ts`, `src/owned-controller.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/grid.ts`, `src/structures/sequence.ts`, `src/structures/tree.ts` |
| `./tree-select` | `src/tree-select.ts` | public | `src/internal/composites/tree-select.composite.ts`, `src/internal/composites/tree-select.composite.ts`, `src/internal/composites/tree-select.composite.ts`, `src/internal/composites/tree-view.composite.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/expansion.state.ts`, `src/internal/state/selection.state.ts` |
| `./tree-view` | `src/tree-view.ts` | public | `src/choice-controller.ts`, `src/identity.ts`, `src/interaction.ts`, `src/internal/composites/tree-selection.composite.ts`, `src/internal/composites/tree-selection.composite.ts`, `src/internal/composites/tree-view.composite.ts`, `src/internal/composites/tree-view.composite.ts`, `src/internal/composites/tree-view.composite.ts`, `src/internal/state/checked.state.ts`, `src/internal/state/cursor.state.ts`, `src/internal/state/expansion.state.ts`, `src/internal/state/selection.state.ts`, `src/owned-controller.ts`, `src/shared.ts`, `src/structures/sequence.ts`, `src/structures/tree.ts`, `src/typeahead.ts` |
| `./typeahead` | `src/typeahead.ts` | public | `src/internal/kernel/foundation.ts`, `src/internal/kernel/typed-text.ts`, `src/result.ts`, `src/shared.ts`, `src/structures/sequence.ts` |
| `./units` | `src/units.ts` | public | `src/internal/kernel/decimal.ts`, `src/internal/kernel/decimal.ts`, `src/internal/kernel/foundation.ts`, `src/result.ts`, `src/shared.ts` |
| `./window-splitter` | `src/window-splitter.ts` | public | `src/slider.ts` |
