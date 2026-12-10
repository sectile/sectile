# Algorithm reuse inventory

> Generated from `verification/algorithm-reuse/manifest.json` and all 9 package source trees.

Findings: 545; migration owners: WI-020, WI-027, WI-040.

## Classifications

| Classification | Count |
|---|---:|
| bounded-small | 39 |
| migration-required | 71 |
| result-proportional | 189 |
| reuse | 246 |

## Categories

| Category | Count |
|---|---:|
| controller-connection-rebuild | 43 |
| discarded-canonical-index | 62 |
| measurement-authority | 47 |
| private-algorithm-bypass | 4 |
| raw-full-domain-scan | 338 |
| repeated-immutable-view | 13 |
| whole-domain-validation | 38 |

## Migration-required findings

| Owner | Rule | Source | Detector |
|---|---|---|---|
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/cascade-choice.composite.ts:249` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/menu.composite.ts:22` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-grid.composite.ts:435` | immutable-view-construction |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-select.composite.ts:243` | linear-membership |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-select.composite.ts:338` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-selection.composite.ts:119` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/files.ts:78` | linear-membership |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/construction/path.construction.ts:139` | linear-membership |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/create.ts:148` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/create.ts:178` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/create.ts:226` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/projection.ts:12` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/projection.ts:39` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/state.query.ts:26` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/state.query.ts:120` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/fields.ts:187` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/fields.ts:188` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/issues.ts:111` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/issues.ts:129` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/issues.ts:136` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:262` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:271` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:271` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:296` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:327` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:415` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:697` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:882` | raw-identity-lookup |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/accordion.ts:189` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/carousel.ts:194` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/cascade-list.ts:232` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/checkbox.ts:151` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/color-picker.ts:225` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/combobox.ts:332` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/combobox.ts:335` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/disclosure.ts:120` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/editable.ts:208` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/editable.ts:215` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/feed.ts:76` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/feed.ts:77` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/grid.ts:197` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/input/native-field.ts:290` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/input/native-range-field.ts:247` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/listbox.ts:341` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/multi-thumb-slider.ts:225` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/multi-thumb-slider.ts:283` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/overlay/popup.ts:461` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/overlay/popup.ts:519` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/pagination.ts:141` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/pin-input.ts:192` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/quantity-field.ts:132` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/quantity-field.ts:165` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/radio-group.ts:157` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/reorder.ts:250` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/reorder.ts:503` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/reorder.ts:507` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/slider.ts:273` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/spin-button.ts:218` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/switch.ts:133` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tabs.ts:144` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tags-input.ts:209` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/temporal/picker.ts:719` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/temporal/picker.ts:725` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/text.ts:339` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toast.ts:220` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toggle-button.ts:83` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toggle-group.ts:98` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toolbar.ts:84` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tree-grid.ts:275` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tree-view.ts:169` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/virtual/virtual-core.runtime.ts:319` | controller-rebuild |
