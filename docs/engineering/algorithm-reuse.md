# Algorithm reuse inventory

> Generated from `verification/algorithm-reuse/manifest.json` and all 10 package source trees.

Findings: 807; migration owners: UI-AUDIT, WI-020, WI-027, WI-040.

## Classifications

| Classification | Count |
|---|---:|
| bounded-small | 72 |
| migration-required | 142 |
| result-proportional | 285 |
| reuse | 308 |

## Categories

| Category | Count |
|---|---:|
| controller-connection-rebuild | 11 |
| discarded-canonical-index | 103 |
| measurement-authority | 82 |
| private-algorithm-bypass | 18 |
| raw-full-domain-scan | 560 |
| repeated-immutable-view | 13 |
| whole-domain-validation | 20 |

## Migration-required findings

| Owner | Rule | Source | Detector |
|---|---|---|---|
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/cascade-choice.composite.ts:308` | linear-membership |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/cascade-choice.composite.ts:351` | linear-membership |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/grid-control.composite.ts:103` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/menu.composite.ts:86` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/menu.composite.ts:89` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/menu.composite.ts:359` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/menu.composite.ts:379` | linear-membership |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-grid.composite.ts:318` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-grid.composite.ts:354` | raw-identity-lookup |
| WI-020 | core-composite-derived-views | `packages/core/src/internal/composites/tree-grid.composite.ts:374` | immutable-view-construction |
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
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/projection.ts:97` | linear-membership |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/projection.ts:117` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/state.query.ts:31` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/state.query.ts:125` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/fields.ts:312` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/fields.ts:313` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/issues.ts:113` | derived-index-construction |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/issues.ts:143` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/storage/issues.ts:149` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:265` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:274` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:274` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:299` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:330` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:419` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:703` | raw-identity-lookup |
| WI-027 | form-indexed-field-state | `packages/form/src/internal/state/transitions.ts:905` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/canvas/ruler-labels.ts:22` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/canvas/ruler-labels.ts:26` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/canvas/ruler-labels.ts:35` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/cartesian-series.ts:56` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-data.ts:72` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-emphasis.ts:98` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-mark-details.ts:62` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-paint.style.ts:9` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:38` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:127` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:135` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:145` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-renderer.ts:376` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-tooltip.ts:291` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/chart-tooltip.ts:292` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/painters/bars.ts:16` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/painters/bars.ts:17` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/painters/bars.ts:44` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/painters/bars.ts:113` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/painters/bars.ts:118` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/painters/lines.ts:214` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/painters/lines.ts:214` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/chart/painters/plot-guides.ts:146` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/clear/clear-focus.ts:17` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/clear/clearable.composition.ts:80` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/collection/collection-actions.ts:17` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:38` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:44` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/headless/keyboard-shortcuts.ts:71` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/hierarchical/cascade-select.composition.ts:50` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/hierarchical/tree-choice.composition.ts:50` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/navigation-menu.ts:92` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:19` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:24` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/pagination.motion.ts:33` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:53` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:53` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:240` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/navigation/tabs.composition.ts:256` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-drag-position.ts:35` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-drag-position.ts:41` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:120` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:122` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:141` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:143` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:205` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:219` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:223` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/overlay/overlay-layout.motion.ts:336` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/reorder/reorder-transition-group.ts:99` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-area.controller.ts:154` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-spy.ts:51` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/scroll/scroll-spy.ts:88` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/select/combobox.composition.ts:70` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:43` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:44` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:58` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection-thumb.ts:68` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/selection/selection.composition.ts:93` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/link-component.ts:78` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/ordered-transition-group.ts:63` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/shared/policy-props.ts:45` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/data-view.ts:103` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:35` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:66` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:66` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/local-data.ts:68` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-columns.ts:165` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-view.ts:80` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-view.ts:104` | derived-index-construction |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-view.ts:114` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/table-view.ts:159` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:99` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:140` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:142` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:162` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.components.ts:268` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/tabular/tabular.query.ts:93` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-day.ts:19` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-page.motion.ts:35` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-page.motion.ts:35` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-page.motion.ts:83` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/calendar-page.motion.ts:83` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:43` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:128` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:129` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal-input-format.ts:138` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal.runtime.ts:374` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/temporal/temporal.runtime.ts:703` | raw-identity-lookup |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/text-input/number-format.ts:14` | serialization-signature |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/components/text-input/text-field.composition.ts:25` | linear-membership |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/utils/element-geometry.ts:33` | geometry-measurement |
| UI-AUDIT | opus-audit-migration | `packages/opus/src/utils/element-resize.ts:24` | raw-identity-lookup |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/cascade-list.ts:207` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/combobox.ts:295` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/internal/choice-control.ts:159` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/overlay/overlay-root.ts:554` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/overlay/overlay-root.ts:656` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/pagination.ts:156` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/reorder.ts:370` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/reorder.ts:651` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/tabular/source.ts:71` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/toolbar.ts:107` | controller-rebuild |
| WI-040 | vue-controller-reconfiguration | `packages/vue/src/virtual/virtual-core.runtime.ts:330` | controller-rebuild |
