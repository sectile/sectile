# Audit: Connextable UI responsibility and boundaries

Status: being resolved in `packages/opus` after P5 of
[ui-consolidation.md](ui-consolidation.md). The findings below are the original
investigation; [Resolution](#resolution) records each item's outcome.

- UI snapshot: `connextable/ui` `e20c987ec` (2026-12-10, release 0.12.1; frozen).
- Sectile snapshot: `main` `204981ae4`.
- Method: read-only reading of the UI tarball, compared against each Sectile
  owner's source and public `exports`. Nothing from the UI was built or run.
- Status values: **confirmed** means both the UI code and the Sectile owner (or
  the absence of one, with the search stated) were read. **Candidate** means
  only one side was read, or equivalence was not fully traced.

The authority being checked is the Opus tier in
`docs/agents/rules/architecture.md` and `docs/engineering/package-boundary.md`.
Opus owns visual composition, styles, tokens, themes and its Vite/Nuxt
integration. It decides no state that Core, a domain, DOM or Vue decides, and it
reaches owners only through public subpaths of Vue, Core and the domains.

UI paths are relative to `packages/ui/src` unless they start with `apps/`.

## Summary

| Group | Items | Meaning |
| --- | --- | --- |
| A. Owner already covers it | 36 | Delete the UI logic and compose the owner. |
| B. Owner exists but lacks the capability | 53 | Extend the Sectile owner first, then delete the UI logic. |
| C. No owner | 23 | Decide an owner, or keep it in Opus as explicitly presentation-only. |
| D. Boundary and private surface | 7 | Imports or tooling that cross a package boundary. |
| E. Locale | 1 (cross-cutting) | Hardcoded Korean text and inconsistent locale fallbacks. |
| F. Unreleased `main` changes | 3 | Sectile changes since the UI's pinned releases that the UI conflicts with. |

API presence is not a problem: the UI imports 117 `@sectile/*` subpaths and 755
named bindings. All of them resolve against `main`'s built declarations except
`@sectile/vue/rating` and `@sectile/vue/stepper` (D1). There are no DOM, Terminal,
`internal` or `dist` imports in `packages/ui/src`.

Recurring patterns account for most items:

- **Model mirroring.** `shared/control.model.ts` `useControlValue` and the
  wrappers in `clear/with.clearable.ts` make Sectile roots controlled and keep
  their own uncontrolled value, default and reset (A9).
- **Form re-implementation.** `form/composite.value.ts` and
  `shared/control.attrs.ts` redo form participation, flags and required
  handling (A1, A2, A3, A4).
- **ARIA and focus written onto Sectile parts** instead of being projected by
  DOM (A4, A5, B14, B24, B47).
- **Raw platform observers** (`ResizeObserver`, `IntersectionObserver`,
  `MutationObserver`, `matchMedia`) where DOM has the capability but Vue does
  not expose it (B48).

## A. Owner already covers it

| ID | UI | Owner | Change | Status |
| --- | --- | --- | --- | --- |
| A1 | `form/composite.value.ts` and its callers: ToggleButton, the ToggleGroup selection composition, TagsInput, PinInput, tree choice, temporal time column | Vue form participation in each root (`vue/src/tags-input.ts`, `pin-input.ts`, …); ToggleGroup intentionally has none (F1) | Delete; use the root's `name`/`form`/`required` | confirmed |
| A2 | `shared/control.attrs.ts:29-37` `useInputState`; callers drop `required` when not editable (`UICheckbox.vue:51`, `UISwitch.vue:50`, `UIRadioGroup.vue:63`, `UISelect.vue:138`, `UITransfer.vue:61`, `UITreeSelect.vue:74`, …) | `useFormControlFlags` (`vue/src/form/control.ts:194-208`), required projection (`vue/src/form/field.ts:169-195`) | Use the Vue flags | confirmed |
| A3 | `temporal/temporal.composition.ts:315-349`, `form/UIFormFieldGroup.vue:31-34` compute submission names | `vue/src/temporal/picker.ts:1078-1090`, FormField relative paths (`vue/src/form/field.ts:283-299`) | Rely on the owner's names | confirmed |
| A4 | Field ARIA written by UI: `UIFileInput.vue:241,262,276-277,301`, `UISelectTrigger.vue:25-35`, `select.context.ts:19-25`, `UITagsInput.vue:123-125`, `UITreeSelect.vue:78-88` | FormField metadata projection (`vue/src/form/field.ts:182-195`, `control.ts:42-51`) | Delete | confirmed |
| A5 | Selector-based `focus()` calls: `clear/clear.focus.ts:14-35`, calendar navigation and period header, `temporal.ts:265-268`, `UIFileInput.vue:121-133`, `UITagChips.vue:47-60`, `editable.ts:58-63` | Owner `focus()` exposes (`FileInputRootExpose.focus`, `TimePickerExpose.focus`) and owner parts that keep the tab stop | Use the owner APIs and parts | confirmed |
| A6 | `text-input/UIInput.vue:39-50`, `UINumberField.vue:26-32,61-68` keep shadow text to show the clear button | `TextFieldExpose.getTextSnapshot`/`clear` (`vue/src/text.ts:51-57`), `NumberFieldExpose.getText` | Read from the owner | confirmed |
| A7 | `text-input/QuantityFieldComposition.vue:66-102` duplicates the display unit and its reset; renders UISelect | `vue/src/quantity-field.ts:68-138`, `QuantityFieldUnitSelect`, `getQuantityFieldDisplayUnits` (`core/src/quantity-field.ts:70`) | Use the owner's unit state and part | confirmed |
| A8 | `temporal/calendar.navigation.ts:23-39`, `UICalendarNavigationButton.vue`, `temporal.composition.ts:226-261`: own previous/next period targets, raw `<button>` with Sectile `data-part` | `findCalendarPeriodTarget`, `browse-period` (`temporal/src/calendar.ts:138-240`), `period.navigation.ts`, Vue `*Previous*/*Next*` parts | Render the owner's move parts | confirmed |
| A9 | `shared/control.model.ts:3-24` `useControlValue` and `clear/with.clearable.ts:136-214`; mirrors in `UISelect.vue:67-88`, `UIRadioGroup.vue:46-51`, `UITreeSelect.vue:96-128`, `UITagsInput.vue:45-46`, `UIToggleButton.vue:20`, `combobox.composition.ts:93-98`, `temporal.composition.ts:194-210`, `overlay/panel.composition.ts:112-113`, `UICommandPalette.vue:48`. Ownership can switch at runtime. | Each Vue root owns `modelValue`/`default*` and reset; `vue/src/internal/controlled-state.ts` forbids switching | Bind the owner's model and defaults directly | confirmed |
| A10 | `temporal/UIInlineCalendarPeriod.vue:28-67`, `UICalendarPeriodHeader.vue:35-62`: nested Month/Year pickers with own open, highlight and month clamp | Calendar `set-view-mode`/`select-month` (`temporal/src/calendar.ts:146-164`), Vue `*YearViewTrigger`/`*MonthViewTrigger` | Drive the view mode through the owner | confirmed |
| A11 | `button/UIIntervalActionButton.vue:38-168`: countdown state machine on `performance.now` | `@sectile/core/timer`, `@sectile/vue/timer` | Compose Timer | confirmed |
| A12 | `hierarchical/tree.choice-rows.ts:77-85` rebuilds a children index | `Tree.childrenOf` (`core/src/structures/tree.ts:38`); slot exposure is B | Use the owner tree | confirmed |
| A13 | `menu/UICommandPalette.vue:90-150,162,170-176`: hand-rolled combobox (roles, `aria-activedescendant`, arrows, Enter, IME guard, `scrollIntoView`) | `@sectile/vue/combobox` with `policies.matches`, `@sectile/vue/listbox` | Render the Vue Combobox | confirmed |
| A14 | `navigation/navigation.menu.ts:57-116`, `menu/menu.composition.ts:80-92` rebuild parent/child maps | `MenuRootSlotProps.model.tree` (`vue/src/menu.ts:61`), `Tree.ancestorsOf` | Use `model.tree` | confirmed |
| A15 | `menu/UIMenuItem.vue:43-45`, `UIMenuButtonTrigger.vue`: write `aria-busy`, derive `disabled` from UI action state | `@sectile/vue/menu` disabled policy | Feed disabled through the policy | confirmed |
| A16 | `overlay/panel.composition.ts:63-64,193-203,248-252`: module `WeakSet<PointerEvent>` so one outside pointerdown dismisses one layer | DOM layer manager `#outsidePointerInputs`, `ownsOutsidePointer` (`dom/src/overlay/layer/manager.ts:174,210,507`) | Delete | confirmed |
| A17 | `overlay/panel.composition.ts:66-76,169,209-216`: chooses the eligible focus-return target | `dom/src/overlay/focus.ts`, Vue `restoreFocusTarget` (`vue/src/overlay/popup.ts:358-375`) | Pass only the author's target | confirmed |
| A18 | `lightbox/UILightbox.vue:84-86,119-120,242-249,412-417`: index clamp, loop wrap, thumbnail roving tabindex | Core carousel (`core/src/carousel.ts:34-65`), Vue Carousel parts | Compose Carousel in the Dialog | confirmed |
| A19 | `lightbox/UILightbox.vue:139-144`: watcher forces focus on close although `initial-focus` is passed | `@sectile/vue/dialog` `initialFocus` | Delete the watcher | confirmed |
| A20 | `dashboard/UIDashboardNavItem.vue:77-96,118-119`: `aria-expanded`/`aria-controls` on a TooltipTrigger | `DisclosureTrigger` (already imported there) | Compose the owner triggers | confirmed |
| A21 | Default overrides: document tabs `activationMode: "manual"` (`navigation/tabbed.composition.ts:85-90`); splitter `step`/`pageStep` (`splitter/window.splitter.ts:34-36`) | `@sectile/vue/tabs` (automatic), `@sectile/vue/window-splitter` | Pass author values; keep owner defaults | confirmed |
| A22 | `component.transitions.ts:7-75`, `scoped.dispatch.ts`: public `transition` prop and `useComponentTransition` used in ~17 files | Vue emits (`interaction-change`, `tick`/`complete`, `stateChange`) | Remove; pass Vue emits through, add missing emits in Vue | confirmed |
| A23 | `component.events.ts:53-125`: renames owner events (`onEditStart` → `onStartEdit`) and wraps payloads in `{value}` | `vue/src/grid.ts:72`, `vue/src/tabular/tabular.parts.ts:301` | Keep Vue names and payloads | confirmed |
| A24 | `component.registration.ts:20-81`, `shared/component.owner.ts`, `component.contract.ts:59-90`: own provide/inject owner checks, patches `__vccOpts`; exported | Vue part contexts (`useDisclosureContext`, `vue/src/overlay/popup.ts:212`) | Remove | confirmed |
| A25 | `reorder/UITreeReorder.vue:35-55`, `UISequenceReorder.vue:30-42`, `UIReorderFeedback.vue:127`: focus repair after moves | `vue/src/reorder.ts:328-354` `repairFocus`, `dom/src/reorder.ts:591-627` | Delete; fix gaps in the owner | confirmed |
| A26 | `reorder/UIReorderFeedback.vue:61,94`: writes `data-ui-reorder-source`, measures blocked drop | DOM `data-sectile-reorder-dragging`/`-drop*` (`dom/src/reorder.ts:410-440`) | Style the DOM attributes | confirmed |
| A27 | `tabular/local.data.ts:95-126,153-157`: own pagination, page clamp, slice, duplicate-ID check | `createClientTabularSource` (`tabular/src/source/source.ts:151`), `@sectile/core/pagination` | Always use the client source | confirmed |
| A28 | `tabular/UITabularEditTrigger.vue:10-19`, `UIGridEditor.vue:19-25`: focus and select the editor | `focusCurrent` (`dom/src/tabular/grid/data-grid.connection.ts:459-475`) | Delete; editor part is B | confirmed |
| A29 | `tabular/editor.cancellation.ts:16-64`: dispatches `cancel-edit` with `focus-transfer` on focusout | `tabular/src/profiles/grid.ts:539-559` already emits `focus-transfer` cancels | Delete; draft restore is B | confirmed |
| A30 | `scroll/scroll.section-tracking.ts:25-193`, `UIScrollSpy.vue`: full scroll spy | `@sectile/vue/scroll-spy` over `dom/src/scroll-spy.ts`; section progress is B | Use the owner | confirmed |
| A31 | `scroll/infinite.scroll-loading.ts:35-130`: load state machine with generations | `@sectile/core/collection-window`, `@sectile/vue/feed` `requestWindow` | Compose the owner | confirmed |
| A32 | `chart/chart.tooltip.ts:96-159`: tooltip flip and clamp | `@sectile/core/anchored-layout`, `@sectile/core/geometry` `clampRect` | Compose; hysteresis stays visual | confirmed |
| A33 | `chart/chart.renderer.ts:164-208,826-872`, `UIHeatmapChart.vue`: heatmap ramp and normalization | `createContinuousColorScale` (`chart/src/scale.ts:180-233`) | Opus supplies token colors only | confirmed |
| A34 | `chart/UICalendarHeatmap.vue:25-66`: ISO parse by regex, week start, day bucketing | `@sectile/temporal/date-field`, `createCalendarWeek`, heatmap `reduction: 'sum'` | Use the temporal exports (reduction equivalence: candidate) | confirmed |
| A35 | Chart data silently clamped or dropped: `cartesian.series.ts:43-78`, `UIPieChart.vue:22-31`, Interval, Band, Scatter | Definition resolver rejects them (`chart/src/internal/definition/resolve.ts:269,282`) | Pass data through, surface owner errors | confirmed (pie); candidate (others) |
| A36 | `chart/UIChartViewToolbar.vue:49-57,90-104` duplicates the axis click guard and `aria-disabled`; `chart.renderer.ts:1093-1171`, `UIChartTooltip.vue:375-383` match raw chart keys | `vue/src/chart.ts:602-609,1195-1229`, DOM chart keymap and `ChartCommand` | React to commands and state, not keys | confirmed |

## B. Owner exists but lacks the capability

Each item needs a Sectile change in the named owner before the UI logic can go.

### Chart

| ID | UI | Missing in owner | Status |
| --- | --- | --- | --- |
| B1 | `chart/chart.tooltip.ts:218-252` `pickChartColumnDatum` with hysteresis, overriding `activeDatum` | Column/axis hit mode in `@sectile/chart/query` | confirmed |
| B2 | `chart/chart.tooltip.ts:431-533` shared tooltip: groups marks by axis value, midpoint bands, binary search | Axis-group query in `@sectile/chart/query` | confirmed |
| B3 | `chart/UIChartTooltip.vue:297-386`: tooltip mode machine, outside/Escape dismissal, writes `aria-describedby` onto DOM-created `[role=option]` nodes | Chart tooltip/describedby part in DOM and `@sectile/vue/chart` | confirmed |
| B4 | `chart/UIChartSelectionPreview.vue:27-95`: re-tracks pointer drags for the selection rectangle | Pending drag region from DOM chart navigation through Vue | confirmed |
| B5 | `chart/chart.motion.ts:41-98` `alignChartTimeTicks` | Nice temporal ticks in `@sectile/chart/scale` | confirmed |
| B6 | `chart/chart.treemap.ts:26-105`: wraps the controller and rewrites rectangles | Treemap padding and header options in `@sectile/chart/hierarchy` | confirmed |
| B7 | `chart/UICandlestickChart.vue:26-47`, `chart.candlesticks.ts`: rebuilds candles from paint coordinates | Vue candlestick layer over `@sectile/chart/candlestick` | confirmed |
| B8 | `chart/chart.renderer.ts:149-154,284-288,401-411`: tick labels in fixed `en-US`/`en-CA`/`en-GB` at UTC | Locale-aware tick formatter reachable through Vue | confirmed |
| B9 | `chart/chart.renderer.ts:79-143` `stackedBarJoins` infers stacks from float geometry | Stack membership in `@sectile/chart/projection` | candidate |
| B10 | `chart/chart.renderer.ts` (1,655 lines) replaces the DOM renderer through `dom.renderer` | Acceptable as presentation once B5, B8, B9 and A33 move | candidate |

### Overlay, menu and navigation

| ID | UI | Missing in owner | Status |
| --- | --- | --- | --- |
| B11 | `overlay/overlay.controller.ts:78-262` `useOverlay`: async open with accepted/failed/canceled/busy outcomes, retry, port attach | Vue overlay controller on `HostPopupBinding` (`vue/src/host-provider.ts:79-108`) | confirmed |
| B12 | `overlay/popover.hover.ts`, `panel.composition.ts:26-31,112-121,257-261`: popover hover mode with delays | Hover trigger mode in DOM/Vue popover (only `triggerMode: 'click'`) | confirmed |
| B13 | `overlay/tooltip.ts:15-40,67-132`: close on non-`:focus-visible` focus, close on click, one pointer tooltip per document, group force-close | Those policies in `dom/src/overlay/tooltip-interaction.ts` | confirmed |
| B14 | `overlay/shared.overlay-triggers.ts`, `anchored.overlay.ts`, `UISharedPopover.vue`, `UISharedTooltip.vue`: one popup, many triggers; UI writes trigger ARIA | Multi-trigger anchors in DOM/Vue | confirmed |
| B15 | `navigation/UINavigationMenuPopover.vue:46-165,203`: parallel navigation menu with hover intent and own ARIA | Build on `NavigationMenuRoot`; hover intent in DOM | confirmed |
| B16 | `navigation/navigation.menu.ts`: writes `aria-current="page"` and `data-ui-selected` on MenuItem | Current-item concept in navigation-menu | confirmed |
| B17 | `menu/menu.item-link.ts:33-52`: Enter/Space on anchors calls `anchor.click()`; blocks `aria-disabled` clicks | Link activation for every menu kind (`dom/src/overlay/menu/control.ts:300-305,856`) | confirmed |
| B18 | `lightbox/UILightbox.vue:312-358`: swipe classification with axis lock, resistance, thresholds, RTL | Swipe navigation in the carousel owner | confirmed |
| B19 | `navigation/DocumentTabList.vue:35-43,210`: strips SequenceReorder ARIA to nest it in tabs | Reorder-inside-tabs option in `@sectile/vue/reorder` | confirmed |
| B20 | `navigation/DocumentTabList.vue:81,150-163`: reverses item order for RTL | `direction` on `SequenceReorderRoot` (only tree/columns have it) | confirmed |
| B21 | `overlay/overlay.trigger.ts`: trigger registry choosing anchor, focus return and action source | Possibly Vue popup trigger handling; not fully traced | candidate |

### Reorder, tabular, timer and presence

| ID | UI | Missing in owner | Status |
| --- | --- | --- | --- |
| B22 | `reorder/reorder.selection.ts:31-63`, `reorder.item.ts:38-55`: multi-selection and its gestures | Selection input to DOM/Vue reorder (compose `@sectile/core/selection`) | confirmed |
| B23 | `reorder/reorder.handle-activation.ts`, `ReorderEdgeScroll.vue`: 5px threshold, scroll cancel, ±16px drop zone, edge auto-scroll | Activation distance and auto-scroll in DOM reorder | confirmed |
| B24 | `reorder/reorder.item.ts:29-33,66`: writes `disabled`/`aria-disabled` on items | `disabled` prop on Vue reorder items (root only today) | confirmed |
| B25 | `reorder/UIReorderGridItem.vue:13-19`: grid insertion `beforeId` | Grid drop-target resolution in DOM/Core reorder | candidate |
| B26 | `tabular/editor.cancellation.ts`: restores editor value and `aria-invalid` after cancel | Draft restore in tabular/DOM | confirmed |
| B27 | `tabular/UIGridEditor.vue:32`: fake `data-scope="grid" data-part="editor"` on a UI input | Grid editor part in Vue/DOM | confirmed |
| B28 | `progress/status.composition.ts:60-65,97-162`: reads TimerRoot `data-state`, picks start/resume/restart | Running-state emit in `@sectile/vue/timer` | confirmed |
| B29 | `shared/exit.content.ts`, `UIDisclosureContent.vue:10-19`, `disclosure.presence.ts`: observes `hidden`, adds lazy mount/unmount | Presence state and unmount option exposed from Vue | confirmed |
| B30 | `tabular/UIDataGrid.vue:16`: rethrows source errors without an `error` listener | Error policy in Vue data-grid | candidate |
| B31 | `tabular/UITabularFilterPopover.vue:15-22`: captures Escape before a radio group | Verify which part clears on Escape | candidate |
| B32 | `collection/collection.actions.ts:176-228`, `UIToolbarItem.vue`: writes `aria-busy`, `aria-pressed`, overrides disabled on ToolbarItem | See C5; pressed state needs a Toolbar or toggle owner | confirmed |

### Inputs, temporal and files

| ID | UI | Missing in owner | Status |
| --- | --- | --- | --- |
| B33 | `temporal/temporal.input.ts:87-144,201-250`: lenient parsing (년/월/일, compact digits, NFKC) with synthetic input events | Lenient parse in `@sectile/temporal`, applied by the DOM binding | confirmed |
| B34 | `temporal/temporal.ts:315-409`: time-range picker with endpoint drafts | Time-range picker in temporal and Vue | confirmed |
| B35 | `temporal/temporal.composition.ts:100-109`: datetime bounds projected onto the date grid | Bound projection in temporal date-time pickers | confirmed |
| B36 | `temporal/temporal.input-format.ts:292-323,370-394`: time format and precision derivation | Format-option derivation in temporal | candidate |
| B37 | `temporal/temporal.ts:621-639`: MutationObserver reveals the active option; disabled choices filtered without `renderedChoices` | Active-descendant reveal in the DOM listbox; pass `renderedChoices` | confirmed |
| B38 | `text-input/editable.ts:58-99`: dry-runs `commit` for validity, writes `aria-invalid` and a live region | Validity and its ARIA in Vue Editable | confirmed |
| B39 | `text-input/pin.input.ts:57-74`: multi-character paste | Paste event in Core pin-input | confirmed |
| B40 | `tags-input/UITagsInput.vue:69-97`: delimiter split, batch add, rejection count | Batch/paste add in Core tags-input | confirmed |
| B41 | `hierarchical/UITreeSelect.vue:141-167`: open on typing, close by indicator hit test | Open-on-query in Core tree-select, translated by DOM | confirmed |
| B42 | `file/UIFileInput.vue:121-126,155-183`: drag depth, paste source, remove one file | Drag state, `paste` source and remove-at in DOM/Vue file-input | confirmed |
| B43 | `file/file.upload-events.ts:32-66`, `FileUploadAttempt.vue`, `UIFileUploadQueue.vue`: transitions, auto-start, start/cancel gates | Transition events and auto-start in form/uploads and Vue | confirmed |
| B44 | `selection/UITransfer.vue:114-128`: move-all eligibility from `disabledItems` only | Move-all in Core transfer | confirmed |
| B45 | `slider/slider.ts:16-19`, `multi.thumb-slider.ts:53-63`: read host direction | Vue sliders default to `'ltr'` and ignore the host direction (`vue/src/slider.ts:82`) | confirmed |
| B46 | `slider/UIMultiThumbSliderThumb.vue:14-23`: thumb precedence at shared edges | DOM `#nearestThumb` | candidate |
| B47 | ARIA and roles on owner parts: file dropzone `role=group`/`tabindex`, `aria-disabled`/`aria-readonly` on time column and calendar grid, day-cell `aria-label`, "읽기 전용" descriptions; Escape capture in `temporal.controls.ts:86-93`; forced close on readonly; `@invalid.capture.prevent` in `UIFormField.vue:18` | DOM projections and owner close/validation policies | candidate |

Also in B, from the observation utilities:

| ID | UI | Missing in owner | Status |
| --- | --- | --- | --- |
| B48 | `utils/element.resize.ts`, `element.intersection.ts`, `reduced.motion.ts`, `UICarouselViewport.vue`; `dashboard/UIDashboard.vue:26-53`, `UIDashboardSidebar.vue:41-57`, `workspace/UIWorkspaceToolRail.vue:11-26` derive semantic state (collapsible, orientation) from CSS variables | Vue bridge for `@sectile/dom/layout-basis`, layout motion and reduced motion | confirmed |
| B49 | `overlay/overlay.layout-motion.ts:19-60,137-320`: document rAF loop re-measuring positioner geometry | `connectLayoutMotion` through Vue | candidate |
| B50 | `collection/layout.collections.ts:19-30,121-130`: infers the feed scrollport, selects internal `[data-sectile-feed-item]` | Scrollport resolution in DOM/Vue feed; a public item attribute | confirmed |
| B51 | `virtual/virtual.events.ts:65-74`: writes `role="region"`/`tabindex=0` on virtual roots | Scrollport accessibility in DOM virtual | confirmed |
| B52 | `scroll/scroll.section-tracking.ts`: section progress and non-heading sections | Extension of `@sectile/vue/scroll-spy` | confirmed |
| B53 | `hierarchical/tree.choice-rows.ts`: needs children per node | Children in CheckboxTree/TreeView slot props | confirmed |

## C. No owner

Decide an owner, or keep the item in Opus and state that it is presentation-only.

| ID | UI | Semantics held | Status |
| --- | --- | --- | --- |
| C1 | `chart/chart.emphasis.ts`, `UIChartLegend.vue:96-106`: series focus/recede, an inspected datum that overrides `activeDatum` | Chart emphasis state (candidate owner: chart interaction) | confirmed |
| C2 | `chart/UIHistogramChart.vue:18-45`: histogram binning | Chart domain | confirmed |
| C3 | `canvas/canvas.viewport-view.ts:26-159`: pan/zoom state, fit, anchor zoom, pinch, arrow pan | Viewport transform (Core, or the chart view transform) | confirmed |
| C4 | `canvas/ruler.options.ts:58-113`, `ruler.labels.ts:119-167`: nice ticks, label culling; `canvas/scale.geometry.ts:94-227`: angular, path and 3D projection | Tick generation owner; geometry may stay as Opus graphics | confirmed |
| C5 | Action system: `headless/actions.ts`, `action.binding`, `button/UIButton.vue:73-129`, `collection/collection.actions.ts` (pending, canInvoke, busy, disabled links) | Async action state | confirmed (UIButton: candidate) |
| C6 | `utils/search.text.ts:13-23` `isSearchMatch` (NFC, case folding, Hangul initial consonants); default matcher in combobox, command palette and tree select; exported | Core text-match policy, or an explicit Opus-supplied `matches` policy | confirmed |
| C7 | `preferences.ts:47-143`: persisted preference store; exported | Outside Opus scope | confirmed |
| C8 | `tabular/source.ts:36-77`: builds `TabularViewResponse` for remote reads; exported | Remote response builder in tabular | candidate |
| C9 | `scroll/scroll.area-controller.ts:30-168`: scroll state, RTL offsets, scroll into view | DOM scroll-area capability (internal equivalents exist in `dom/src/virtual/scroll-host.ts`) | confirmed |
| C10 | `overlay/overlay.drag-position.ts`, `OverlayMoveControls.vue`: movable dialog with drag threshold, clamp, keyboard nudge, hand-written disclosure | DOM/Vue surface move using `clampRect` | confirmed |
| C11 | `overlay/OverlayFeedbackRegion.vue`: own live region, top-modal detection by selector, body-wide MutationObserver | Announcement owner; topmost from the layer manager | confirmed |
| C12 | `menu/command.search.ts`, `headless/data.source-controller.ts`, `async.request-owner.ts`: latest-wins requests, abort, retry | Async source owner (Vue tabular has a private equivalent) | confirmed |
| C13 | `headless/keyboard.shortcuts.ts`: shortcut grammar, platform modifiers, IME guards | DOM utility (DOM toast has a private matcher) | confirmed |
| C14 | `dashboard/UIDashboardSidebar.vue:59-121`: responsive navigation drawer (Escape, close on navigate, focus, `inert`) | Navigation drawer owner | confirmed |
| C15 | `navigation/DocumentTabList.vue:165-195,222`: closable tabs, Delete to close, focus after close | Tabs close concept | confirmed |
| C16 | `headless/confirm.ts`, `UIConfirmProvider.vue`: promise confirm | `HostPopupBinding`, or app glue | confirmed |
| C17 | `headless/UICopyToClipboard.vue`: clipboard status machine | Clipboard owner | confirmed |
| C18 | `headless/UIInView.vue`, `utils/element.intersection.ts` | Visibility observation owner | confirmed |
| C19 | `menu/CommandPaletteFrame.vue:17-44`: fits to the visual viewport with an on-screen keyboard | DOM `internal/viewport.ts` has no public subpath | candidate |
| C20 | `file/file.upload-adapter.ts`: XHR upload transport | Outside Opus (the host owns transport, `form/src/uploads.ts:49`) | confirmed |
| C21 | `file/UIFileList.vue`, `FileListTextPreview.vue`, `file.list-text.ts`: text preview fetch, search, byte formatting (duplicated in `UIFileRow.vue`) | Preview and byte-format owner | confirmed |
| C22 | `lightbox/UILightbox.vue:288-297`: arrow/Home/End/RTL keys | Carousel keyboard (with A18) | confirmed |
| C23 | `tags-input/UITagChips.vue:35`: left/right arrows across chips | Tags-input chip navigation | confirmed |

## D. Boundary and private surface

| ID | Location | Problem | Status |
| --- | --- | --- | --- |
| D1 | `selection/rating.ts`, `navigation/tabbed.composition.ts` | `@sectile/vue/rating` and `@sectile/vue/stepper` were removed by `1e04eec74`; already planned in P4 | confirmed |
| D2 | `__sectileFormLabelMode` (25 uses), `__sectileSubmissionPart` (6 uses), e.g. `temporal/temporal.input.ts:77-80`, `clear/with.clearable.ts:141,235` | Private Vue metadata keys (`formLabelModeKey` in `vue/src/form/control.ts:26` is not exported) | confirmed |
| D3 | `chart/UIChartTooltip.vue` | Depends on DOM-created `[role=option]` nodes (with B3) | confirmed |
| D4 | `collection/layout.collections.ts` | Depends on internal `[data-sectile-feed-item]` (with B50) | confirmed |
| D5 | `apps/docs/build/public-api-types.ts` | Names `@sectile/vue/dist/…` and `@sectile/form/dist/…`; already planned in P4 | confirmed |
| D6 | `apps/docs/build/ui-package.ts:8-12`, `public-api-project.ts:9-10`, `public-api-module.ts:14`, `nuxt.config.ts:12-13,68,88,101-103` | Docs app reads the UI package's `src/` and `tsconfig.build.json`, aliases into `.cache/`, watches the root lockfile | confirmed |
| D7 | `apps/docs/nuxt.config.ts:97` | Lists `@sectile/vue`, `@sectile/temporal`, `@sectile/chart` in `optimizeDeps.exclude` without declaring them | confirmed |

D6 and D7 violate the tooling ownership rule in `AGENTS.md`: cross-package
inspection belongs to root `scripts/`, and a package references only its local
files and the public exports of declared dependencies.

## E. Locale

- 201 non-comment source lines in 65 files contain hardcoded Korean text. The
  largest areas are file (61 lines), temporal (30), overlay (14), chart (11) and
  navigation (11), for example validation messages in
  `file/UIFileInput.vue:100-106`, required messages in `temporal/temporal.ts:236`,
  and the "(필수)" marker in `form/UIFormField.vue:21`.
- Locale branching: 13 `locale.startsWith("ko")` branches and 16
  `useLabelLanguage`/`resolveLabelLanguage` calls whose fallback differs by file
  (`"ko"` in most chart components, `"en"` in `UIChartViewToolbar`).
- Hardcoded defaults: `ko-KR-u-hc-h23` with `Asia/Seoul`
  (`temporal/temporal.display.ts:14`), `Intl.NumberFormat("ko-KR")`
  (`file/UIFileRow.vue:13`), and fixed English chart tick formatters (B8).
- Strings built by concatenation, such as `UIChartViewToolbar.vue:79`.

Direction: one Opus message layer keyed by locale with a single fallback and no
Korean default, or labels required as props where the owner already takes them.

## F. Unreleased `main` changes that affect the UI

The UI pins the latest releases. These `main` changes since those releases
conflict with UI code.

| ID | `main` change | UI conflict |
| --- | --- | --- |
| F1 | `1e04eec74` removes form participation from ToggleGroup and treats pressed state as command state | `selection/selection.composition.ts` and `UIToggleButton.vue` re-add it through `composite.value.ts` (A1) |
| F2 | `ff2974fdb` closes Disclosure and Accordion panels with `hidden="until-found"` | `styles/sectile.controls.css:3` `:where([data-scope][data-part])[hidden] { display: none; }` blocks find-in-page reveal; exclude `until-found` |
| F3 | `2a1d8f47c` wraps toast items in `<ol data-part="list">` | `.ui-toast-stack` list styles (`styles/overlay.surface.css:335-360`) apply to the viewport, not the list; check visually |

## Coverage

- Read fully: chart (scripts of every chart component and the tooltip,
  emphasis, navigation, data, series, treemap, candlestick and definition
  modules), canvas (outline only for the scale-graphic template and geometry
  body), collection, virtual, scroll, overlay (most files), menu, navigation,
  splitter, headless (most files), form, text-input, tags-input, select,
  selection, hierarchical, clear, slider, color-picker, tabular, reorder,
  progress, disclosure, providers, shared, utils, and the top-level `src` files.
- Sampled: `chart/chart.renderer.ts`, `chart/chart.motion.ts`, temporal (six
  value components unread), file (`file.list-motion.ts` partly), dashboard,
  workspace, status-bar, lightbox styles, `library.exports.ts`,
  `public.registry.ts`, `styles/style.*.ts`.
- Not assessed: CSS beyond F2/F3, `apps/docs` beyond the boundary scan, and
  UI tests.
- Visual-only, no findings: overflow-text, card, badge, description-list, image
  (apart from A22).

## Resolution

Outcomes recorded so far, with the commit on `main` or the reason an item
moved. "Moved to B" means reading the owner showed a capability gap, so the
owner is extended before the Opus code goes. Items not listed are open.

| ID | Outcome | Evidence |
| --- | --- | --- |
| A1 | Moved to B | No Vue composite root (TagsInput, PinInput, CheckboxGroup) applies a native `required` constraint for an empty value, which the Opus constraint `select` supplies. The TreeView and CheckboxTree roots have no form participation, and TimePickerRoot submits only through TimePickerInput, which the inline time column does not render. |
| A2 | Moved to B | The Vue checkbox keeps `required` on its hidden input while readonly (`vue/src/checkbox.ts` `inputAttributes`), so a readonly unchecked box blocks submission. Native readonly controls are barred from constraint validation; Opus drops `required` until the owner does the same. |
| A4 | Mostly kept in Opus (C); two parts moved to B | UISelect and UITreeSelect only route author attributes to the focusable element; with none, the Vue trigger and input get the field metadata themselves. UIFileInput points its trigger at Opus's own hint and rejection message. Gaps: Vue FileInput and TagsInput put field metadata on the hidden input or root, not on the focused trigger or input, and TreeSelectInput sets no `aria-required`. Follow-up: TreeSelectInput now renders `aria-required` from the required flag, because its field uses `for` labelling, which leaves `aria-required` to the control, and the text input must not carry native `required` while the hidden select owns submission validity; UITreeSelect drops its own. The other two gaps stay in Opus. Vue FileInput registers the native file input as the labelled control, which is focusable in the owner's model; Opus removes it from the tab order and focuses the trigger instead. Vue composite fields, TagsInput and PinInput, deliberately label and describe their group, and the owner tests assert it; Opus forwards the metadata to the text input it focuses. |
| A3 | Moved to B | Without a FormField, nothing derives `start.date`-style part names from `name`; the Vue picker roots need a `name` prop first. |
| A5 | Moved to B | No shared "focus the main control" API reaches a sibling clear button; TimePickerExpose.focus has no inline target; SequenceReorderRoot and EditableRoot expose no focus. UIFileInput already focuses the owner trigger's element, and the owner `focus()` would reach the hidden native input instead. |
| A6 | Resolved for UIInput; UINumberField moved to B | `33459f815` reads `getTextSnapshot()` on `snapshotChange`. The number field has no draft change signal. |
| A7 | Moved to B | `QuantityFieldUnitSelect` registers only a native select, and the DOM connection has no `setDisplayUnit`, so a styled unit picker cannot drive the owner's display unit; there is no display-unit subset policy either. |
| A8 | Moved to B | Vue `browsePeriods` and period-based disabling exist only for the plain calendar, and month or year page targets have no owner API. For the plain calendar, the DOM calendar focuses the grid on every highlight change (`dom/src/temporal/calendar.ts` `handleEvent`), so activating a previous or next button moves focus off it, unlike the APG date picker. |
| A9 | Partly resolved | `5bbf47463` removes the mirrors of UIRadioGroup, UIListbox, UIToggleGroup and UIEditable. The rest wait on owner commands: Select, Combobox, TreeSelect, the temporal pickers and TagsInput have no set or clear command, Popover has no `requestOpen`, and the checkbox group, pin input and checkbox tree keep the mirror with A1. |
| A10 | Moved to B | The date calendar has no year list view, and `select-month` always switches the view to `month`, which would drop the week view. Opus already uses `DatePickerYearViewTrigger` and `DatePickerMonthCell` where they fit. |
| A11 | Kept in Opus (C) | The outline ring is a CSS animation that must end at a wall-clock deadline, and the countdowns never pause; they are discarded when the button is blocked. Core Timer accumulates tick deltas with pause and resume, and no owner models an interval-triggered action with a cooldown. |
| A12 | Resolved | `61d977651` exposes `getChildren`/`isBranch` on the TreeView and CheckboxTree root slots; `5216b5cdc` uses them. |
| A13 | Moved to B | The Vue Combobox has no controlled or first-row highlight (Opus highlights and accepts the first result), never scrolls the active option into view, and does not highlight on pointer move. |
| A14 | Resolved | `9b3c23a33` reads structure from `MenuRootSlotProps.model.tree`. |
| A15 | No change | The DOM menu adds item-level `disabled` to `policies.disabled` (`dom/src/overlay/menu/control.ts:186`), so Opus already feeds the owner. `aria-busy` shows a pending action, which no owner models. |
| A16 | Resolved | `41241c0e8`. |
| A17 | Moved to B | The DOM popup restores focus to one target or its trigger (`dom/src/overlay/focus.ts` `restoreOutsideFocus`) and does not remember what was focused before opening. A panel opened by a controller has no trigger, so the Opus fallback to the action source and the pre-open focus is the only return target. |
| A18 | Partly resolved | `597672296` moves slides with `applyCarouselEvent`. The Vue Carousel parts take one orientation per root and do not move focus with the selected indicator, which the vertical thumbnail strip needs. |
| A19 | Moved to B | The watcher covers a real gap: the close button mounts with the content, so the DOM popup applies its fallback focus first and then treats the late `initialFocus` as configuration (`popup.connection.ts:492`). |
| A20 | Resolved | `b66328eaa`. |
| A21 | Resolved | `511e57b9c`. Stepper keeps manual activation on purpose. |
| A22 | Resolved; three observers moved to B | `9b9fbcd93`, `395898bb1`, `a99052a55`, `460d3f91d` and `e08af1406` pass the Vue `planChange`, `stateChange`, `highlight`, `interactionChange` and `complete` emits through; `75c208f4a` removes `useComponentTransition`, the scoped dispatcher and the transition types. State that only Opus tracks is an ordinary `<state>Change` event carrying `StateChange` (`93cc45539`, `22065f8f6`, `abadfa2bd`, `b72c4c870`). Gaps: TimerRoot emits no running change (B28), so UITimer still reads `data-state`; the Vue FileInput reports no drag state and has no paste source (B42), so a paste reports `programmatic`; and the upload status changes are still derived in Opus (B43). |
| A23 | Resolved | `67d84c4fd`, `b40f162b0`, `12877c466`, `c3f624f34`, `9b9fbcd93`, `a060ae077`, `a948a96d7`, `c03ff9f94` and `60da463b8` keep the owner event names and raw payloads; `a3beab318` removes the `{ value }` and `{ error }` context helpers. Events only Opus owns keep their names and pass raw values. |
| A24 | Resolved | `c02964838` relies on the Vue part guards; `573c54b72` removes the component owner kit and its exports. |
| A25 | Resolved | `38e3b1254`; checked in the docs build. |
| A27 | Resolved | `c737814e0`. Every request resolves through the client source, and pagination follows the owner's access state, which also fixes a stale page after a query. The page still moves back when rows are removed because the owner rejects a page past the end. |
| A26 | Moved to B | The DOM marks only a pointer drag's source with `data-sectile-reorder-dragging`; the keyboard source and the moving cohort have no attribute. |
| A28, A29 | Moved to B | The DOM grid focuses an editor only when grid-owned focus precedes the update, so a late-mounted editor or a begin-edit from a cell action is missed, and it has no cancel on blur or draft restore. |
| A30 | Moved to B | The DOM scroll spy discovers only `h1`–`h6` by selector, takes no explicit sections, only writes the hash, and has no target pinning; section progress is already in B. |
| A31 | Moved to B | `collection-window` has no failed state, completion needs a window replacement that an edge loader cannot supply, and the feed requests only through its load parts or keys, with no distance trigger or start and end edges. |
| A32 | Partly resolved | `d01284307` clamps point tooltips with `clampRect`. Side selection stays in Opus: the anchored layout solver tries all four sides and shifts only on the cross axis, while the chart tooltip flips only to the opposite side and stays inside the plot. |
| A33 | No change | The chart's heatmap projection colors cells with fixed stops (`chart/src/internal/projection/project.ts` `heatmapColors`), and both it and Opus normalize over the visible cells. Passing token stops into the layer definition was examined and rejected. Opus resolves the `--ui-chart-heatmap-*` tokens from computed style at paint time, and a theme change only repaints the current projection (`refreshAppearance`). Stops in the definition would make every theme switch re-project the data, and a server render, which has no computed style, would project with the wrong colors. The token ramp mixes in oklab, which numeric RGBA stops cannot express without sampling. The projected colors stay the default for renderers without a theme. |
| A34 | Resolved | `90de13929` parses date text with temporal. Week math stays numeric, and `reduction: 'sum'` would drop the day identity the tooltip reads. |
| A35 | Resolved | `b903fa9c3` for pie, band, scatter, and interval. |
| A36 | Resolved | `6153f95dc`. The Vue chart controls already disable pointer-owned axes; the renderer settles on `focus-datum`, and the tooltip follows the focus the chart moves. |
| B28 | Resolved | The DOM timer reports `onRunningChange(running, cause)` and TimerRoot emits it as `runningChange`; UITimer forwards it and no longer reads `data-state` or captures trigger clicks. A timer that starts with `autoStart` reports no change, because its first state is already running. |
| B42 | Resolved | The DOM file input counts file drags through nested drop-target elements and reports `onDragChange(dragging, cause)`, accepts pasted files on the drop target as the `paste` source, and removes one file with `removeFile(index)` as the `remove` source. FileInputRoot emits `dragChange`, adds `dragging` to its slot state and `data-dragging` to the dropzone. UIFileInput forwards these and drops its drag depth, paste and remove code. The Opus `cancel` reason is gone: an OS file drag fires no `dragend` in the page, and a cancelled drag fires `dragleave` on the target. |
| B43 | Partly resolved | `useFileUpload` takes `autoStart` and starts each ready, queued attempt after render, including after `reset()`; FileUploadAttempt passes it instead of watching the snapshot. The status events stay in Opus: `useFileUpload` and `useFileUploadGroup` are composables that publish state through a reactive snapshot and have no emits, so UIFileUpload and UIFileUploadQueue are the first components that report the change. The start and cancel gates also stay: they apply the component's `disabled` and `readonly`, which the upload owners do not have, and the owners already reject commands while not ready. |
| B44 | Resolved | Core transfer takes a `move-all` event that moves every item `eligible` and `canMove` allow as one move, and `canMoveAllTransferItems` tells whether one would move anything. The DOM controller applies its disabled items and interaction state through `canMoveAll` and `moveAll`; the Vue `TransferMove` part takes `all`, and TransferRoot exposes `moveAll`. UITransfer uses `TransferMove all`, so the bulk buttons now also respect `eligible` and `canMove` instead of filtering `disabledItems` alone. |
| B39 | Resolved | Core pin input takes a `paste` event that ignores whitespace and fills from the current cell, or from the first when the text fills every cell, rejecting the paste whole when a character that fits is refused. The DOM pin input translates each cell's `paste` into it. UIPinInput drops its paste handler and forwards the root's `complete`, which now covers pasted codes, so a complete `v-model` value no longer emits `complete`. |
| B40 | Resolved | Core tags input takes an `add-all` event that adds every value a single `add` would accept and reports the added and skipped values in one `announce-tags` command. The DOM tags input takes `splitPaste`, splits a paste that contains a comma or line break together with the draft around the caret, and reports `onPaste(added, skipped)`; TagsInputRoot takes `splitPaste` and emits `paste`. UITagsInput passes `split-paste` through, forwards `@paste`, and builds its status message from it instead of replaying Core events itself. |
| B41 | Resolved; click handling kept in Opus (C) | A changed Core tree-select `query` opens the popup, as a combobox text edit already does (`editComboboxText` sets `popupOpen`), and focuses the current or first selected row once results exist. `synchronizeTreeSelectState` keeps the popup state, so a controlled query set from outside does not open it. UITreeSelect drops its `input` and `compositionend` listeners. Opening on a click in the input and closing on a click over the chevron stay in Opus: the chevron is an Opus decoration with `pointer-events: none`, and UICombobox opens on an editor click the same way. |
| B46 | Resolved | When thumbs share one tick, the DOM multi-thumb slider now resolves a press to a thumb whose Core bounds (`getMultiThumbSliderThumbBounds`) leave room to move, so a stack at either end no longer pins the press to the thumb that cannot leave it. UIMultiThumbSliderThumb existed only to raise that thumb with `z-index`; it and its rule are removed, and the composition renders MultiThumbSliderThumb directly. |
| B51 | Resolved | VirtualizerRoot, which every Vue virtual collection renders, projects `role="region"` on a `div` root named by `aria-label` or `aria-labelledby`, and `tabindex="0"` when the root is its own scrollport, so keyboard users can scroll it. An authored role or tab index wins, and other element types keep their own semantics. Opus drops `virtual.events.ts`, and UIVirtualizer and UIVirtualSpatial are the Vue roots. |
| B24 | Resolved | SequenceReorderItem and TreeReorderItem take `disabled`, project `aria-disabled="true"` and `data-disabled`, and report `disabled` in their slots. The DOM reorder already refused moves from an item with a `disabled` attribute and now also refuses one marked `aria-disabled="true"`. The Opus reorder items pass `disabled` instead of writing both attributes. |
| B50 | Resolved | The DOM feed's `scrollport` now defaults to the anchor item's nearest scrolling ancestor, or the page, resolved when an earlier window is requested; `null` turns compensation off. FeedRoot restores the anchor after every accepted window. Compensation still runs only when nothing else moved the scrollport, so native scroll anchoring keeps precedence. UIFeed drops its inference, which ran `getComputedStyle` up the tree after every update and selected the internal `[data-sectile-feed-item]` attribute, so no public item attribute is needed. |
| B20 | Resolved | The DOM sequence reorder takes `direction`. In a horizontal `rtl` sequence a drop on an item's right half lands before it, and ArrowLeft and ArrowRight swap, so items keep their logical order. SequenceReorderRoot takes `direction`, defaults it to the host direction, and projects `dir`. DocumentTabList passes its tabs in logical order and drops its three reversals of the items, the committed order and the preview. |
| B29 | Resolved | DisclosureContent, AccordionContent, TabsContent, CarouselSlide and the tree groups pass `present` to their slots. It stays true through the exit transition. Opus disclosure, accordion, tab, carousel and tree-group bodies unmount on exit from that value instead of observing `hidden` with a MutationObserver. Lazy mount stays in Opus because it is a styled-tier option over `open`. The animated overlay parts keep the observer: popup owners already unmount the whole content with root `unmountOnExit`, and the Opus frame that stays mounted is a styled-tier element. |
| B1 | Resolved | `@sectile/chart/query` exports `queryChartColumn`: the line vertex in the x column nearest the point, then the closest series in that column, keeping a previous series until another is `hysteresis` pixels closer (default 14), with `slack` pixels outside the plot (default 12). The hit carries identity, layer, batch and primitive indices. `UIChartTooltip` calls it in place of `pickChartColumnDatum`. Choosing between the column pick and the owner's `activeDatum` stays in the tooltip, because only the tooltip knows that a bar or point under the pointer wins in a combined chart. |
| B2 | Resolved | `createChartAxisBands` in `@sectile/chart/query` groups marks by key, centers each group between its extreme marks, splits the extent at the midpoints and answers `at(position)` by binary search. The shared tooltip still builds its groups and items from tooltip marks, then takes bands and lookup from the owner. |
| B3 | Resolved; the tooltip mode machine and dismissal kept in Opus (C) | The DOM chart takes `cursorDescription` and `setCursorDescription(elementID)`, which add an element ID to the `aria-describedby` tokens of the chart root and of the option for the current cursor. The owner moves the token when the cursor moves or its options are rebuilt, keeps other tokens, and removes its own on clear and disconnect. ChartRoot forwards `dom.cursorDescription`. UIChartTooltip reports its ID while it is open for focus, and the Opus chart passes it on, so Opus no longer writes attributes on DOM-created options (D3). Showing, hiding and dismissing the tooltip stay in Opus: the DOM chart has no tooltip surface, and those choices depend on the styled tooltip's pointer, touch and focus modes. |
| B4 | Resolved | The DOM chart's pointer navigation carries `region` for a `select` or `zoom-region` drag: the pending rectangle in viewport coordinates, clamped to the plot and spanning it along an orientation without a dragged axis. It is republished as the pointer moves and cleared with the drag, from the same start and current positions the commit uses. UIChartSelectionPreview drops its pointer listeners and draws that region, mapped into its host, so the preview and the committed selection can no longer disagree. |
| B5 | Resolved | Temporal scales in `@sectile/chart/scale` now place ticks on whole multiples of a clock step, from 1 ms to 90 days. The step is the finest one that keeps the count within the requested maximum. The marks stay on the same instants while the visible domain pans or zooms. A single tick, or a span beyond the coarsest step, keeps uniform ticks. Opus drops `alignChartTimeTicks`, which had realigned ticks only while a frame animated, so static temporal axes now use the same clock marks. |
| B6 | Resolved | `ChartHierarchyDefinition` takes `treemap: { gap, header, padding }`. The treemap projection then nests each shown parent's children inside its header and padding and insets every rectangle by the gap. Each value shrinks on small rectangles (6%, 28% of height and half the width, 8%), so no size turns negative. `chartTreemapHeader` exposes the header rule for labels. Because the owner draws the nested rectangles, its hit test now matches what is painted; the Opus wrapper had rewritten only the painted copy. Opus passes its spacing and keeps a wrapper that attaches only branch colors and group flags. Top-level rectangles now use the same 3px gap as nested ones instead of 5px. |
| B7 | Resolved | Chart definitions take a `candlestick` layer on a linear or temporal X axis. It reads open, high, low and close (fields by default, or `getOpen`/`getHigh`/`getLow`/`getClose`), requires increasing X values and open and close within low and high, and exposes the prices through `getChartDatumInfo(...).prices`. Like the box layer, its projection emits a body rectangle and wick segments for each datum. Body width is `body.ratio` (default 0.64) of the distance to the nearer neighbor, capped at `body.maximum` pixels (default 14). `@sectile/vue/chart` adds `ChartCandlestick`, and Opus re-exports it. `UICandlestickChart` and the docs example now use one candle datum instead of four hidden scatter layers, so keyboard navigation and the accessible list visit each candle once, and hit testing follows the painted body and wicks. The renderer only colors the owner geometry by direction. The UIChart `candlesticks` prop and the paint-coordinate rebuild are removed. Candle style `widthRatio` and `maxWidth` become the layer's body option, so a per-datum width override no longer applies. Candles whose open or close falls outside the low–high range are dropped instead of drawn. |
| B8 | Resolved | The DOM chart renderer draws no text, so tick labels belong to the Opus canvas renderer, which replaces it (B10). The locale and zone already reach Vue through `TemporalProvider`, so no owner API was added. The renderer builds its date, time and number formatters from the provider's `locale` and `timeZone`, and caches them per pair. It falls back to the English and UTC default (D8), and picks the year-spanning format by the zone's calendar year. Number ticks no longer follow the host locale, which could differ between server and client. Tooltip and data-label formatters still use the host locale; they move with the D8 locale work. |
| B9 | No change | Stack membership is not inferred. The renderer groups segments by the definition's `barPlacement.stack` and axes. Geometry decides only which visible segments touch, so that inner corners stay square and outer corners round. That depends on paint-only state: the reveal progress, mark opacity during transitions, and per-datum style opacity that hides a segment. The projection cannot know these, so the join stays at paint time. The 0.001 px tolerance covers Float32 edges that round separately. |
| B10 | No change | The Opus canvas renderer stays as the styled presentation over the projection. B5 and B8 moved the clock-tick and locale logic out of it. B9 and A33 stay because they depend on paint-time state and theme tokens. |
| B52 | Resolved | `connectScrollSpy` gains a `selector` option. It tracks non-heading sections, which take their nesting depth among the matches and a label from `aria-label`, `aria-labelledby`, their first heading, or their text. Without an explicit `offset`, the owner reads the scroll root's `scroll-padding-top`. Each row starts at its section's `scroll-margin-top`, so navigation lands the section on the reading line. Transform-scaled scroll roots are measured in layout pixels. `getScrollSpyActiveProgress` and the Vue `activeProgress` report how far the reading line has moved through the active section. Opus `useScrollSpy` composes the Vue owner and drops its own geometry. It keeps one presentation policy: a section chosen from the outline or the URL hash stays active while it is in view. |
| B12 | Resolved | `createPopoverHover({ openDelay, closeDelay })` from `@sectile/dom/popover` (re-exported by `@sectile/vue/popover`) returns validated timing that the DOM popover `hover` option and the Vue `PopoverRoot` `hover` prop accept. With it a click popover also opens after the pointer rests on the trigger; touch does not hover. A hover opening closes after `closeDelay` once the pointer has left the trigger and the popover and focus is not inside, takes no initial focus, and returns focus only when focus moved inside. A click or key opening keeps the click behavior and is not closed by the pointer leaving, and a press cancels a pending hover opening. The binder is reached only through a created timing, so popovers without hover add 397 bytes instead of 1.8 KB. Opus `mode="hover"` passes a timing reused while its delays are unchanged and keeps its 180 ms close grace; `popover-hover.ts` and the trigger and panel hover handlers are removed. |
| B13 | Resolved | The DOM tooltip connection now owns the four Opus policies. A trigger focused without a visible focus, which is how a press focuses it, closes the tooltip rather than opening it, and a later pointer leave closes it as for any hover. A click with a pointer (`detail > 0`) closes it at once. One pointer-opened tooltip is kept per document: entering another trigger closes the previous one, since a neighbor can lie inside its hover corridor. Opening a tooltip retires the open member of its group, and of the document when both were opened by a pointer. A retired tooltip gets `data-replaced` until it opens again, so a stylesheet can skip its exit motion. Opus drops `TooltipHoverTrigger` and its interaction component, uses the Vue `TooltipTrigger`, and keys its instant exit on `data-replaced` instead of `data-ui-tooltip-replaced`. |
| B17 | Resolved | The DOM menu activates an `a[href]` menuitem on unmodified Enter and Space through its click, which follows the link and invokes the item, and cancels the default action of a disabled link in every menu kind. Navigation menu links keep the native link keys, as the owner already specified, so Space no longer activates an Opus navigation link. MenuItemLink drops its keydown handler and keeps its capture guard, which stops the Opus link component's own navigation handler for a disabled link. |
| B14 | Resolved; keyboard focus into an open popover kept in Opus (C) | `createPopupTriggerGroup`, exported from `@sectile/dom/popover` and `@sectile/dom/tooltip`, shares one popup across triggers that each carry a value. A popover trigger opens on click or ArrowDown, closes when clicked again and switches the target from another trigger; it projects `aria-haspopup`, `aria-expanded` and `aria-controls`. A tooltip trigger opens after `openDelay` on hover or at once on visible focus, switches at once while open, closes on a press, and closes after `closeDelay` once the pointer and focus have left every trigger and the content; it adds the content ID to the active trigger's `aria-describedby`. Unavailable triggers do not open, a removed active trigger closes the popup, and unbinding restores the trigger's attributes. Vue `usePopoverTriggers` and `useTooltipTriggers` expose it with the open state, the active target and template refs. UISharedPopover and UISharedTooltip use them; Opus keeps only the move of focus into a popover opened from the keyboard, which waits for its positioner to show the panel. |
| B15 | Resolved on the popover trigger group rather than `NavigationMenuRoot` | The popover presentation is a disclosure rail of branch buttons sharing one link panel, not a menu with roving focus, and the DOM menu control has no hover intent, so it builds on the B14 trigger group instead. `createPopupTriggerGroup` takes a `hover` from `createPopoverHover` for a popover group: a resting pointer opens after `openDelay` or switches at once while open, a hover opening closes after `closeDelay` once the pointer has left every trigger and the content and focus is not inside, a click on its trigger keeps it as a click opening, focus inside the content blocks hover switching, and touch does not hover. Vue `usePopoverTriggers(hover)` passes it, and its trigger bindings render the closed `aria-haspopup` and `aria-expanded` so server output carries them before the group mounts. UINavigationMenuPopover drops its hover timers, rail and panel pointer handlers, ArrowDown handler and branch ARIA; it keeps the presentation decisions: moving focus to the first link after a keyboard opening, closing when the active trigger scrolls out of the rail or focus leaves the panel, and returning focus after Escape. The same change replaced a global `Node` check in the B12 popover hover focus handling, which threw where the global is absent. |
| B48 | Resolved for layout basis; resize, intersection, reduced-motion and carousel measurement kept in Opus (C) | `@sectile/vue/layout-basis` adds `useLayoutBasis(source)`, a subpath-only bridge like scroll-spy and fullscreen. It connects `connectLayoutBasis` while the source getter returns elements, reconnects when the source changes, and disconnects when it returns `undefined`, when the scope ends, or when the host has no `ResizeObserver`. UIDashboard reads the stacked mode and the inset sidebar border box from one connection; UIDashboardSidebar reads the narrow mode; UIWorkspaceToolRail reads the row layout from a numeric `--ui-workspace-tool-horizontal` that replaces the keyword `--ui-workspace-tool-orientation`. Each component renders a clipped probe whose inline size follows its projection, so a container-query flip is observed even when the observed box does not resize. The tool rail no longer observes the whole workspace. Opus bundles grow by about 2.2KB gzip for the DOM owner, which also validates its inputs and reports the root font size; the Vue namespace bundle is unchanged. DOM has no public resize, intersection or reduced-motion capability: the Opus helpers gate Opus's own presentation animations and observers, and a reactive reduced-motion ref would keep a media listener per instance where the helpers listen only while an animation runs. UICarouselViewport measures the active slide's size for presentation, with no projection, and no Opus component animates flow children through DOM layout motion, so neither gets a Vue bridge now. |
| B47 | Resolved for read-only projection and the time-column Escape; the rest kept in Opus (C) | `getListboxRootAttributes` now returns `aria-disabled` and `aria-readonly`, which the DOM listbox connection previously set only after connecting and Vue ListboxRoot never rendered, so time columns and other listboxes carry them in server output. `getCalendarGridAttributes` takes `readOnly`, and every Vue picker grid renders it. Vue ListboxRoot takes `clearOnEscape` (default `true`, as before); TimePickerColumn passes `false`, because Escape cleared the selected time part and stopped the event before the picker popup could close. Opus drops its grid and time-column ARIA and the capture-phase Escape handler in the time field, time range field and date picker popups; Escape now reaches the popup, which closes with reason `escape`, returns focus to its trigger and keeps the selected time. Owners project disabled and read-only independently, so a disabled read-only grid now also reports `aria-readonly`. Kept in Opus: the read-only file dropzone focus stop with its localized description, because Opus hides the picker trigger in that state and the copy is Opus text; the full-date day-cell label, which depends on the locale formatting that D8 settles; closing an open picker when it becomes read-only, which follows Opus hiding the trigger while the owner still lets a read-only picker open; and `@invalid.capture.prevent` on UIFormField, which hides the native validation bubble while the DOM form still records the `invalid` event. |
| B16 | Resolved | NavigationMenuRoot takes `current`. The current leaf item gets `aria-current="page"`, and it and its ancestors get `data-current`, resolved from the owner's own menu tree. UINavigationMenu passes `current` and drops its `aria-current`, its `data-ui-selected` and the ancestor walk; its stylesheet selects `[data-current]`. The popover presentation keeps its own markup until B15. |
| B27 | Resolved | Vue Grid gains GridEditor, as TreeGrid already has TreeGridEditor. It takes its cell from the enclosing GridCell and is present while that cell is highlighted in editing mode. When editing begins it takes focus with its text selected. Its clicks do not select the cell again, and it projects the `grid` `editor` part. UIGridEditor wraps its input in GridEditor and drops its own mount-time focus, its click guard and the part attributes. It must now render inside a grid cell. |
| A28 | Resolved | The DOM data grid moves focus to the editor when an edit begins while focus is inside a cell, or from a click inside the cell, because some browsers do not focus a clicked button. UITabularEditTrigger only emits its click. UIGridEditor is covered by B27. |
| A29 | Resolved | The grid editor binding takes `cancelOnBlur`. When focus leaves the editor for anything other than another cell, it cancels the edit with reason `focus-transfer`. The Vue Editor part forwards it. Opus grid editors turn it on by default, and the editor-cancellation wrapper is deleted. |
| B26 | Resolved | The DOM grid editor binding records the editor's value and `aria-invalid` when its edit begins and restores them when the edit is canceled. |
| B30 | No change | The Vue tabular root already rethrows a source error when no `error` listener is attached (`vue/src/tabular/tabular.parts.ts`). UIDataGrid only forwards `onError`, so the policy lives in the owner. |
| B31 | Resolved | Vue RadioGroupRoot built its listbox controller with the default `clearOnEscape`, so Escape on a radio was consumed and never reached an enclosing popup. A radio group has no Escape action, and it now turns `clearOnEscape` off. UITabularFilterPopover drops its Escape capture. |
| B18 | Resolved; touch input and the drag visual kept in Opus (C) | `@sectile/core/carousel` adds `resolveCarouselSwipe` and `resolveCarouselSwipeEnd`. They lock a swipe to the horizontal axis once it leads by 10 pixels and 1.2 times the vertical distance, reject a vertical start, cap the drag at 45% of the slide width with 20% resistance where the carousel cannot move, follow `rtl`, and commit past 16% of the width clamped to 36–72 pixels. UILightbox keeps reading touch through the DOM media gesture and painting the offset, and takes every decision from these functions. The DOM carousel has no pointer input, so a shared swipe connection is left until a carousel needs one. |
| B19 | Resolved | DOM `SequenceReorderOptions.semantics: 'none'` and the matching Vue SequenceReorderRoot prop leave the roles to a host such as TabsList. The root and items render and project no list ARIA, items stay out of the Tab sequence, and a keyboard move refocuses the item's handle. The Opus wrapper only stripped the rendered attributes: after mount, the DOM owner still wrote `aria-roledescription` onto the root and `tabindex="0"`, `aria-keyshortcuts` and position attributes onto every tab wrapper. Each wrapper was therefore an extra Tab stop that bounced focus to its tab. DocumentTabList now passes `semantics="none"`; in the browser, Tab leaves the strip in one step and focus stays on a tab after Alt+Arrow moves it. UISequenceReorder also forwards `direction`, which it had dropped since B20. |
| B22 | Resolved | DOM `onSelectionToggle` translates the selection gestures: Ctrl or Meta with a primary press on an enabled item body, or Shift+Space on a focused item. Handles, native controls, labels and scripted checkboxes keep their own presses. The connection keeps no selection, and a cohort now leaves out disabled items. Vue SequenceReorderRoot and TreeReorderRoot own the selection through `multiple` and `v-model:selected`, and a move from a selected item carries the selection. Items render `data-selected`, a multiselectable tree adds `aria-multiselectable` and `aria-selected`, and the item slot gives `selected`, `selectable` and `toggleSelected` for an item's own checkbox. A list item has no ARIA selected state, so the sequence keeps selection as data. Opus drops `reorder-selection.ts` and the item gesture handlers, and styles `[data-selected]`. In the browser, Ctrl+click and item checkboxes select, and a drag moves the selection together. BREAKING for Opus: `data-ui-reorder-selected` becomes `data-selected`. |
| B23 | Resolved | DOM `SequenceReorderOptions.activationDistance` and the matching Vue prop leave a press to the platform until it travels that many CSS pixels along the orientation axis. A still press stays a native click, and a press that first travels as far across the axis is released to scrolling. A move without the primary button, Escape, pointer cancel and interaction cancel all drop a waiting press. The drag then starts from the press point. DocumentTabList passes `activation-distance="5"` and drops `reorder-handle-activation.ts`, which held moves back from the owner and re-dispatched clicks to tabs under pointer capture. It keeps two presentation policies: the press point that anchors the lifted tab, taken from the owner's `start` change, and the rule that a drop more than 16px above or below the strip does not commit. Edge auto-scroll stays in `ReorderEdgeScroll`, which scrolls its own viewport and calls the owner's `refreshDropTarget`, the hook the owner exposes for consumer scrolling. In the browser, a click selects a tab, a drag reorders without selecting, a vertical start never lifts, and a release below the strip cancels. UISequenceReorder now forwards `activationDistance`. |
| B21 | Merged into B11 and B14 | Traced: `overlay-trigger.ts` records which trigger started an Opus overlay action and which anchor the popup follows. It serves the action controller of B11 and the many-trigger popups of B14 and moves with them. |
| B25 | No change | The Vue TreeReorderDropTarget already takes the exact placement as `parentID` and `beforeID`, where `beforeID` names the following item in the order without the source. UIReorderGridItem maps a cell to that contract: when the source precedes the cell, the reference shifts by one so the source takes the cell's slot. This is a presentation mapping onto the owner's API, not a second placement policy. |
| B49 | No change | `connectLayoutMotion` animates the direct flow children of one container when they reflow. The overlay layout motion animates a positioned popup's own frame between sizes and placements, which is styled-tier motion with no DOM owner counterpart. |
| B32 | Resolved for the pressed state; busy and the disabled override kept in Opus with C5 | `getToolbarItemAttributes` takes `pressed` and projects `aria-pressed`, and the Vue ToolbarItem takes `pressed`, which also projects `data-pressed`; an item without it stays an ordinary button. UIToolbarItem forwards `pressed` instead of writing `aria-pressed`. `aria-busy` and the disabled override come from the Opus action system's pending and `canInvoke` state (C5), which no owner has. |
| B33 | Resolved | `@sectile/temporal` exports `parseLenientDateFieldValue`, `parseLenientTimeFieldValue` and `parseLenientDateTimeFieldValue`. They read NFKC-normalized text in the field format, eight compact digits, year-first digit groups with any separators, and 24-hour `H:M[:S[.f]]` or compact clock digits. The separators are locale-neutral, so `년`, `월` and `일` need no Korean rule. A date, time or date-time field commit falls back to them when its draft misses the format, keeping the format error when the reading would lose precision. Range fields get the same fallback through their endpoint fields. Typing already caps a draft at the format length, so the DOM field binding also takes a paste over the whole value. Text in the format stays a native draft, and other text that names a value commits it. Opus drops its normalizer, its synthetic input events and its capture handlers. In the browser, pasting `2026년 1월 5일` and committing a typed `20260315` both settle in the Korean field format. |
| B34 | Resolved | `@sectile/temporal/time-picker` gains `createTimeRangePicker`, a part-choice model for both endpoints. `draft` admits endpoints, dropping one outside the policies and an end before the start. `endpoint` returns the `TimePicker` for one side, bounded by the policies and the other endpoint, and reuses it while that endpoint is unchanged. `select` returns the next draft and the range once both endpoints are chosen. The Vue time-picker column context already renders any `TimePicker` model, so no Vue part was added. Opus drops its bounds filter, its cross-endpoint bounds and its range assembly, and keeps only the uncommitted draft between choices. |
| B35 | Resolved | `@sectile/temporal/date-time-picker` exports `dateTimeCalendarPolicies`. It narrows a date-time picker's date policies to the days its `min` and `max` reach, and disjoint bounds leave no day. The scalar and range date-time pickers use it for calendar navigation and date selection. The DOM connections compute it once for cell and grid-entry availability. Vue computes it for day cells and day-granularity period cells. Before this, the period cells read the date-time bounds as date bounds. Opus drops `withDateTimeCalendarBounds`, passes the policies unchanged, and reads the same projection for its navigation targets. |
| B36 | No change | The owner rejects a format that would drop nonzero components (`time-field-format-precision-loss`). Opus widens the editing precision when a value carries seconds or milliseconds, and builds its input formats from `createTimeFieldFormat` and `createDateTimeFieldFormat`. Both are choices of the styled tier: they pick which public format to show, and the owner neither loses data nor needs the option shape. |
| B37 | Resolved | Vue ListboxRoot now keeps the active option in view. When the highlight moves while focus is on the root, it scrolls the active descendant to the nearest edge, because the browser scrolls only focused elements. Every listbox gains this, not just the time column. Vue TimePickerColumn gains `hideDisabled`: it leaves disabled choices out of the slot and passes the enabled choices as the rendered set. The active descendant then never names an option that is not in the DOM, and positions still count the full column. UITimePickerColumn passes `hideDisabled` and drops its MutationObserver and its own filtering. |
| B38 | Resolved | EditableRoot passes `invalid` to its slot: true while editing an enabled, writable value whose draft the Core `commit` transition would reject under the policies. UIEditable reads it instead of running the Core reducer itself. Showing the message while typing, through `aria-invalid`, `aria-errormessage` and a polite live region, stays an Opus presentation choice; the DOM owner still marks `aria-invalid` after a rejected commit. |
| B45 | Resolved | SliderRoot and MultiThumbSliderRoot default `direction` to the host reading direction instead of `'ltr'`, so arrow keys follow an RTL host without a prop. UISlider and UIMultiThumbSlider still resolve the direction themselves, because they also write it to the `dir` attribute that orients the styled track and fill. |
| B53 | Resolved | `61d977651` gives TreeView and CheckboxTree slots `getChildren` and `isBranch`; `5216b5cdc` renders the Opus tree rows from them. |
| C6 | Kept in Opus | `6a005b606`: search matching is the caller's policy in every Sectile owner. |
| C7 | Removed | `e20035d60`. |
| C20 | Removed | `66270a796`. |
| C21 | Resolved | `48075117d`. |
| D7 | Resolved | `fbfef0e61`. |
| E | Partly resolved | `3808ff1ef` and `8353a99b7` remove the Korean defaults; the message layer is open. |
| F1 | Resolved | `338d9bebd`. |
