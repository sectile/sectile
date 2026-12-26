# Algorithm reuse inventory

> Generated from `verification/algorithm-reuse/manifest.json` and all 10 package source trees.

Findings: 760; migration owners: UI-AUDIT, WI-020, WI-027, WI-040.

## Classifications

| Classification | Count |
|---|---:|
| bounded-small | 52 |
| migration-required | 160 |
| result-proportional | 246 |
| reuse | 302 |

## Categories

| Category | Count |
|---|---:|
| controller-connection-rebuild | 11 |
| discarded-canonical-index | 93 |
| measurement-authority | 88 |
| private-algorithm-bypass | 19 |
| raw-full-domain-scan | 515 |
| repeated-immutable-view | 13 |
| whole-domain-validation | 21 |

## Migration-required findings

| Owner | Rule | Source | Detector |
|---|---|---|---|
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/cascade-choice.composite.ts:311` | linear-membership |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/cascade-choice.composite.ts:354` | linear-membership |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/grid-control.composite.ts:105` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/menu.composite.ts:79` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/menu.composite.ts:82` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/menu.composite.ts:331` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/menu.composite.ts:351` | linear-membership |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-grid.composite.ts:318` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-grid.composite.ts:356` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-grid.composite.ts:376` | immutable-view-construction |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-select.composite.ts:330` | linear-membership |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-selection.composite.ts:122` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-view.composite.ts:219` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/files.ts:78` | linear-membership |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/construction/path.construction.ts:139` | linear-membership |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/create.ts:83` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/create.ts:152` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/create.ts:182` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/create.ts:231` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/projection.ts:12` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/projection.ts:39` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/projection.ts:94` | linear-membership |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/projection.ts:116` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/state.query.ts:31` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/state.query.ts:125` | raw-identity-lookup |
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
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:713` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:898` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/canvas/ruler-labels.ts:22` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/canvas/ruler-labels.ts:26` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/canvas/ruler-labels.ts:35` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/cartesian-series.ts:56` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-data.ts:88` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-emphasis.ts:98` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:75` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:76` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:101` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:172` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:362` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:499` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1101` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1109` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1119` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1337` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1376` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1436` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1464` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:1799` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-tooltip.ts:319` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-tooltip.ts:320` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:99` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:101` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:102` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:171` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:172` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:175` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:231` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:386` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:386` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:392` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:393` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:540` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:542` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:627` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:628` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:629` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:630` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:786` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart.motion.ts:820` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/clear/clear-focus.ts:14` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/clear/clearable.composition.ts:84` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/collection/collection-actions.ts:16` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:37` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:43` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:66` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/hierarchical/cascade-select.composition.ts:48` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/hierarchical/tree-choice.composition.ts:56` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/navigation-menu.ts:89` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:19` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:24` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:33` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:52` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:52` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:229` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:244` | linear-membership |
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
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/select/combobox.composition.ts:68` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:40` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:41` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:54` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:64` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection.composition.ts:86` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/link-component.ts:78` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/ordered-transition-group.ts:63` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/policy-props.ts:45` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/data-view.ts:100` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:30` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:59` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-columns.ts:145` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-columns.ts:166` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-view.ts:79` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-view.ts:103` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-view.ts:113` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-view.ts:158` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:98` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:139` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:141` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:161` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:265` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.query.ts:88` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-day.ts:19` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-page.motion.ts:33` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-page.motion.ts:33` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-page.motion.ts:76` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-page.motion.ts:76` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:43` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:128` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:129` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:138` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal.runtime.ts:370` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal.runtime.ts:698` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/text-input/number-format.ts:14` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/text-input/text-field.composition.ts:25` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/utils/element-geometry.ts:33` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/utils/element-resize.ts:24` | raw-identity-lookup |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/cascade-list.ts:202` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/combobox.ts:286` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/internal/choice-control.ts:122` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/overlay/overlay-root.ts:542` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/overlay/overlay-root.ts:642` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/pagination.ts:156` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/reorder.ts:359` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/reorder.ts:640` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tabular/source.ts:71` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toolbar.ts:103` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/virtual/virtual-core.runtime.ts:330` | controller-rebuild |
