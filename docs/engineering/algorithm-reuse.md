# Algorithm reuse inventory

> Generated from `verification/algorithm-reuse/manifest.json` and all 10 package source trees.

Findings: 674; migration owners: UI-AUDIT, WI-020, WI-027, WI-040.

## Classifications

| Classification | Count |
|---|---:|
| bounded-small | 58 |
| migration-required | 181 |
| result-proportional | 189 |
| reuse | 246 |

## Categories

| Category | Count |
|---|---:|
| controller-connection-rebuild | 43 |
| discarded-canonical-index | 82 |
| measurement-authority | 66 |
| private-algorithm-bypass | 10 |
| raw-full-domain-scan | 422 |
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
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/canvas/ruler-labels.ts:22` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/canvas/ruler-labels.ts:26` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/canvas/ruler-labels.ts:35` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/cartesian-series.ts:54` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-candlesticks.ts:24` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-data.ts:58` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-emphasis.ts:56` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:70` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:71` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:91` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:167` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:336` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:434` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:934` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:961` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:961` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:992` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1000` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1010` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1202` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1236` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1289` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1619` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-tooltip.ts:249` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-tooltip.ts:311` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-tooltip.ts:312` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:82` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:90` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:113` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:115` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:116` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:183` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:184` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:187` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:243` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:356` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:356` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:362` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:363` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:438` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:440` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:518` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:519` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:520` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:521` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:659` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:693` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/clear/clear-focus.ts:14` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/clear/clearable.composition.ts:97` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/collection/collection-actions.ts:16` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/collection/collection.components.ts:24` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/file/file-list.motion.ts:66` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:37` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:43` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:66` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/hierarchical/cascade-select.composition.ts:42` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/hierarchical/tree-choice.composition.ts:37` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/hierarchical/tree-groups.ts:44` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/menu/menu.composition.ts:22` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/menu/menu.composition.ts:93` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/navigation-menu.ts:101` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:19` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:24` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:33` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:55` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:55` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:213` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-drag-position.ts:22` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-drag-position.ts:30` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:120` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:122` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:132` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:134` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:193` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:207` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:211` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:296` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/shared-overlay-triggers.ts:78` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/progress/progress.composition.ts:124` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/reorder/reorder-handle-activation.ts:46` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-area.controller.ts:154` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-spy.ts:44` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-spy.ts:54` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-spy.ts:98` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-spy.ts:130` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-spy.ts:142` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/select/combobox.composition.ts:54` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:40` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:41` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:54` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:64` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection.composition.ts:78` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/link-component.ts:77` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/policy-props.ts:43` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:77` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:104` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:129` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-day.ts:18` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:41` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:124` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:125` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:134` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal.input.ts:206` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal.input.ts:207` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal.runtime.ts:656` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/text-input/pin-input.ts:66` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/utils/element-geometry.ts:23` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/utils/element-resize.ts:24` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/utils/search-text.ts:18` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/utils/search-text.ts:22` | linear-membership |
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
