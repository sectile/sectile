# Algorithm reuse inventory

> Generated from `verification/algorithm-reuse/manifest.json` and all 10 package source trees.

Findings: 720; migration owners: UI-AUDIT, WI-020, WI-027, WI-040.

## Classifications

| Classification | Count |
|---|---:|
| bounded-small | 59 |
| migration-required | 174 |
| result-proportional | 222 |
| reuse | 265 |

## Categories

| Category | Count |
|---|---:|
| controller-connection-rebuild | 47 |
| discarded-canonical-index | 86 |
| measurement-authority | 70 |
| private-algorithm-bypass | 13 |
| raw-full-domain-scan | 453 |
| repeated-immutable-view | 13 |
| whole-domain-validation | 38 |

## Migration-required findings

| Owner | Rule | Source | Detector |
|---|---|---|---|
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/cascade-choice.composite.ts:249` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/menu.composite.ts:22` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-grid.composite.ts:435` | immutable-view-construction |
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
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/cartesian-series.ts:55` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-data.ts:77` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-emphasis.ts:98` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:73` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:74` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:99` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:195` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:365` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:506` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1108` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1116` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1126` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1344` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1383` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1443` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1471` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1801` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-tooltip.ts:279` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-tooltip.ts:280` | raw-identity-lookup |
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
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/clear/clearable.composition.ts:99` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/collection/collection-actions.ts:16` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/file/file-list.motion.ts:66` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:37` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:43` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:66` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/hierarchical/cascade-select.composition.ts:42` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/hierarchical/tree-choice.composition.ts:39` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/menu/menu.composition.ts:23` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/navigation-menu.ts:86` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:19` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:24` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:33` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:52` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:52` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:200` | derived-index-construction |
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
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-area.controller.ts:154` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-spy.ts:51` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-spy.ts:88` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/select/combobox.composition.ts:52` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:40` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:41` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:54` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:64` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection.composition.ts:67` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/link-component.ts:77` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/policy-props.ts:44` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:189` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:213` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:235` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:255` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:304` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:384` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:397` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:425` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:68` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:109` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:111` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-day.ts:18` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:41` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:124` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:125` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:134` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal.runtime.ts:612` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/text-input/text-field.composition.ts:15` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/utils/element-geometry.ts:23` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/utils/element-resize.ts:24` | raw-identity-lookup |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/accordion.ts:191` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/carousel.ts:196` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/cascade-list.ts:232` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/checkbox.ts:151` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/color-picker.ts:225` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/combobox.ts:337` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/combobox.ts:340` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/disclosure.ts:122` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/editable.ts:211` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/editable.ts:218` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/feed.ts:77` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/feed.ts:78` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/grid.ts:200` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/input/native-field.ts:290` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/input/native-range-field.ts:247` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/input/validated-text.ts:97` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/listbox.ts:352` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/multi-thumb-slider.ts:228` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/multi-thumb-slider.ts:286` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/overlay/popup.ts:470` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/overlay/popup.ts:528` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/pagination.ts:141` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/password-field.ts:103` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/pin-input.ts:192` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/quantity-field.ts:132` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/quantity-field.ts:165` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/radio-group.ts:159` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/reorder.ts:330` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/reorder.ts:600` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/search-field.ts:60` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/slider.ts:275` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/spin-button.ts:218` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/switch.ts:133` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tabs.ts:145` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tabular/source.ts:62` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tags-input.ts:214` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tel-field.ts:119` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/temporal/picker.ts:726` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/temporal/picker.ts:732` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/text.ts:339` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toast.ts:220` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toggle-button.ts:83` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toggle-group.ts:98` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toolbar.ts:89` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tree-grid.ts:275` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tree-view.ts:184` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/virtual/virtual-core.runtime.ts:319` | controller-rebuild |
