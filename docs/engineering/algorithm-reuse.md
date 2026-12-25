# Algorithm reuse inventory

> Generated from `verification/algorithm-reuse/manifest.json` and all 10 package source trees.

Findings: 781; migration owners: UI-AUDIT, WI-020, WI-027, WI-040.

## Classifications

| Classification | Count |
|---|---:|
| bounded-small | 68 |
| migration-required | 185 |
| result-proportional | 225 |
| reuse | 303 |

## Categories

| Category | Count |
|---|---:|
| controller-connection-rebuild | 44 |
| discarded-canonical-index | 90 |
| measurement-authority | 84 |
| private-algorithm-bypass | 16 |
| raw-full-domain-scan | 494 |
| repeated-immutable-view | 13 |
| whole-domain-validation | 40 |

## Migration-required findings

| Owner | Rule | Source | Detector |
|---|---|---|---|
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/cascade-choice.composite.ts:249` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/menu.composite.ts:22` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-grid.composite.ts:445` | immutable-view-construction |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-select.composite.ts:244` | linear-membership |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-select.composite.ts:340` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-selection.composite.ts:119` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/files.ts:78` | linear-membership |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/construction/path.construction.ts:139` | linear-membership |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/create.ts:148` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/create.ts:178` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/create.ts:226` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/projection.ts:12` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/projection.ts:39` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/projection.ts:94` | linear-membership |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/projection.ts:116` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/state.query.ts:26` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/state.query.ts:120` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/fields.ts:312` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/fields.ts:313` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/issues.ts:120` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/issues.ts:150` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/issues.ts:156` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:267` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:276` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:276` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:301` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:332` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:425` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:707` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:892` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/canvas/ruler-labels.ts:22` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/canvas/ruler-labels.ts:26` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/canvas/ruler-labels.ts:35` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/cartesian-series.ts:56` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-data.ts:81` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-emphasis.ts:98` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:73` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:74` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:99` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:195` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:368` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:509` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1111` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1119` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1129` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1347` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1386` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1446` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1474` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1804` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-tooltip.ts:282` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-tooltip.ts:283` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:95` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:97` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:98` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:165` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:166` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:169` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:225` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:380` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:380` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:386` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:387` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:534` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:536` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:619` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:620` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:621` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:622` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:778` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:812` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/clear/clear-focus.ts:14` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/clear/clearable.composition.ts:97` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/collection/collection-actions.ts:16` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:37` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:43` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:66` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/hierarchical/cascade-select.composition.ts:48` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/hierarchical/tree-choice.composition.ts:56` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/navigation-menu.ts:88` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:19` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:24` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:33` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:52` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:52` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:225` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:240` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overflow-text/overflow-reveal.ts:8` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overflow-text/overflow-reveal.ts:11` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-drag-position.ts:22` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-drag-position.ts:30` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:120` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:122` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:141` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:143` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:205` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:219` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:223` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:329` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:331` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/reorder/reorder-transition-group.ts:99` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-area.controller.ts:154` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-spy.ts:51` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-spy.ts:88` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/select/combobox.composition.ts:60` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:40` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:41` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:54` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:64` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection.composition.ts:86` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/link-component.ts:78` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/ordered-transition-group.ts:63` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/policy-props.ts:44` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:84` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:143` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/remote-data.ts:109` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-columns.ts:149` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-columns.ts:170` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-view.ts:76` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-view.ts:100` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-view.ts:110` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-view.ts:155` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:98` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:139` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:141` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:161` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:272` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.query.ts:98` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-day.ts:19` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-page.motion.ts:33` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-page.motion.ts:33` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-page.motion.ts:76` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-page.motion.ts:76` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:42` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:127` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:128` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:137` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal.runtime.ts:687` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/text-input/text-field.composition.ts:25` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/utils/element-geometry.ts:33` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/utils/element-resize.ts:24` | raw-identity-lookup |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/accordion.ts:191` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/carousel.ts:197` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/cascade-list.ts:233` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/checkbox.ts:151` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/color-picker.ts:235` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/combobox.ts:297` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/combobox.ts:300` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/disclosure.ts:123` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/editable.ts:211` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/editable.ts:218` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/feed.ts:78` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/feed.ts:79` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/grid.ts:201` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/input/native-field.ts:314` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/input/native-range-field.ts:275` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/listbox.ts:352` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/multi-thumb-slider.ts:229` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/multi-thumb-slider.ts:287` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/overlay/overlay-root.ts:499` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/overlay/overlay-root.ts:596` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/pagination.ts:142` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/pin-input.ts:203` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/quantity-field.ts:173` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/quantity-field.ts:209` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/radio-group.ts:161` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/reorder.ts:343` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/reorder.ts:623` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/slider.ts:276` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/spin-button.ts:246` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/switch.ts:133` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tabs.ts:164` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tabular/source.ts:71` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tags-input.ts:224` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/temporal/picker.ts:744` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/temporal/picker.ts:748` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/text.ts:339` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toast.ts:224` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toggle-button.ts:83` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toggle-group.ts:98` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toolbar.ts:90` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tree-grid.ts:276` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tree-select.ts:246` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tree-view.ts:185` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/virtual/virtual-core.runtime.ts:330` | controller-rebuild |
