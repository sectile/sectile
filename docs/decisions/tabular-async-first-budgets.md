---
title: Tabular async-first budgets
description: Package ceilings raised by the implementation units of the Tabular async-first contracts.
---

# Tabular async-first budgets

Status: Accepted
Date: 2026-12-12

## Context

[Tabular async-first contracts](tabular-async-first-contracts.md) adds code to packages whose ceilings had almost no headroom when the work started (measured on `fac96a716`: Core JavaScript 108 bytes, Tabular JavaScript 1,101 bytes, Virtual JavaScript 850 bytes). Each implementation unit records its own measured increase here, per `docs/agents/rules/packaging.md`: the previous ceiling, the measured delta, the contributors, the alternatives considered and the new ceiling. Package-local JavaScript ceilings are strict upper bounds on the unminified `dist` JavaScript of the package.

## Core text matching (Q9)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Core package JavaScript | 474,000 B | 473,891 B | 480,257 B | +6,366 B | 481,000 B |

Contributor: the new `@sectile/core/text-match` subpath (`createTextMatcher`, `tryCreateTextMatcher`), a single module with its jamo tables, the Knuth–Morris–Pratt scanner and its documentation comments. No existing module changed size apart from two error codes in the type-only `error-code` module.

Alternatives considered:

- Keeping matching in Opus, where it was before, fails the record's server requirement (A9): Tabular `contains`, `starts-with` and `search` must run without Vue, and a domain must not import a host.
- Placing it in Tabular would leave Opus Combobox, TreeSelect and the command palette with a second implementation of the same semantics, which `docs/agents/rules/architecture.md` treats as a blocker.
- Precomputed lookup strings instead of the arithmetic syllable decomposition would trade a few hundred bytes of code for larger tables and a per-call allocation, which the strict cost contract rules out.

Consumer impact: the subpath is focused, side-effect free and imported only by consumers that match text; root and other subpath closures are unchanged. Opus loses its own helper (`isSearchMatch`, about 1 KB of source) and imports the Core subpath instead.

## Built-in sort and filter policies (Q1–Q6)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 178,000 B | 176,898 B | 187,171 B | +10,273 B | 188,000 B |

Contributors: the `@sectile/tabular/policies` module (4.6 KB: four comparators, nine predicates, the compile step per frozen descriptor), the decorate-sort-undecorate client sort with null placement and comparator failure handling in `source/source.js`, the `toggle-column-sort` cycle and eviction rule in `profiles/table-state.js`, the `set-filter`, `remove-filter` and `clear-filters` events and the change-reason mapping in `profiles/data-table.js` and `source/query.js`, and capability enforcement in `model/model.js`.

Alternatives considered:

- Shipping the policies from the root or `./source` entry would raise no new subpath but would put them in every source consumer's closure; a separate subpath keeps the 4.6 KB out of consumers that supply their own policies, and the tree-shaking gate would not see the saving otherwise.
- Dropping the date fast path and the per-kind compile step would save a few hundred bytes but measured 8 times slower for 100,000 dates (314 ms against 37.5 ms) and re-parsed filter values per record, both of which the strict rigor rules out.
- Sorting with `getValue` inside the comparator, as before, is the smaller code but made 2,257,800 reads for 100,000 records; the read-once index sort is the contract in the record (Q5).
- Leaving the toggle in DOM would have duplicated the cycle in Vue and Terminal, which the architecture rule forbids; the profile owns it.

Consumer impact: root and other subpath closures grow only by the event handling in the profiles; the policies subpath is imported on demand. The ceiling keeps about 830 bytes of headroom.

The consumer install baseline (`verification/consumer-install/baseline.json`) was re-recorded after this unit, because its relative 5% payload allowance for `@sectile/tabular` (packed JavaScript 319,957 B to 335,304 B across the install categories) no longer held. The alternative of tightening the unit to fit the old allowance would have meant dropping the policies subpath or the read-once sort, both rejected above. The same recording also carries the Core text matcher recorded by the previous unit.

## Load status, failed requests and announcements (A1–A4)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 188,000 B | 187,171 B | 190,192 B | +3,021 B | 191,000 B |

Contributors: `getTabularLoadStatus` with its blank-search rule in `model/model.js`; the `failed` request state, `failRequest` and the settle path with `announceSettledLoad` and the stored dedupe key in `profiles/data-table.js` and `profiles/table-state.js`; the shared request-outcome path in `profiles/grid.js`, which serves DataGrid and DataTreeGrid.

Alternatives considered:

- Storing the status in `TabularState` would save the derivation function but add a field every transition must keep consistent with the request state and the accepted view; deriving it costs about 700 bytes and cannot disagree with the data.
- Leaving the announcement dedupe to each host would save about 500 bytes here and duplicate the rule in DOM, Vue and Terminal; the stored key keeps it portable and survives a retry after failure.
- Keeping failures out of Tabular, as the previous Vue-only `error` ref did, would drop the `failed` state and `failRequest`, but then the initial-versus-refetch distinction, the retryable flag and the announcement could not be portable, which the record requires (A2, A4).
- Sharing one outcome path between the table and grid profiles instead of two copies is already applied.

Consumer impact: the root closure grows by the status derivation and the failure path; subpath closures are unchanged. The ceiling keeps about 800 bytes of headroom. The consumer install baseline was re-recorded after this unit.

## Access modes for server-side processing (A5–A9)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 191,000 B | 190,192 B | 208,627 B | +18,435 B | 209,500 B |

Contributors: the window block cache in `model/window.js` (6,467 B: the planner, the block merge with eviction, the gap projection and the row offset and total readers); the cursor map and page navigation in `model/access.js` (5,513 B); page info and access normalization, the wire helpers `toTabularWireRequest`, `parseTabularWireRequest` and `validateTabularQuery`, and unknown totals in `source/source.js`; the planning, total synchronization and block merge path in `profiles/data-table.js` and `profiles/table-state.js`; `matchRevision` in the selection modules; gap rows in `profiles/grid.js` and `virtual.js`.

Alternatives considered:

- Keeping window access as one replaced view, as before, adds nothing, but a viewport that grows or moves re-requests every row it already holds, and an infinite list keeps every row it ever loaded or drops them all; the block cache is the retained-row bound the record requires (A7).
- Storing `{ start, rowIDs }` per block, as the record first proposed, was replaced by `{ start, count }` over the merged rows, which keeps one copy of the row IDs and needs no second index to keep consistent. Grouped windows stay on the existing replace path.
- Leaving the wire helpers out of `./source` would save their code, but `parseTabularWireRequest` and `validateTabularQuery` reuse the normalization and capability checks the controller already runs; a server that wrote its own would diverge from the client. They are separate exports and cost a consumer nothing unless imported.
- Leaving cursors to the host would drop the cursor map, but every cursor source would then implement its own eviction and its own refusal to guess a page, and Tabular could not report `hasPrevious` and `hasNext` from the response.
- Computing gap entries in each host instead of `projectTabularRows` would duplicate the position arithmetic in DOM, Vue and Terminal, which the architecture rule forbids.

Measured bounds (the window block benchmark in `benchmarks/tabular.mjs`: 1,000,000 source rows, block size 100, retained ceiling 2,000 rows, 5,000 accepted blocks): at most 2,000 retained rows and 2,002 projected entries, and 0.435 ms per accepted block including planning, merge, eviction and projection. One merge is O(retained rows) and allocates one merged rows array and one block array bounded by the ceiling, never an amount proportional to the source.

Consumer impact: the profile closures (`./data-table`, `./data-grid`, `./data-tree-grid`, `./virtual` and the root) grow by the window and cursor paths because the profiles use them; `./source` grows by the wire helpers and page info handling. The ceiling keeps about 870 bytes of headroom. The consumer install baseline was re-recorded after this unit.

## Per-cell and per-group display state (A10, A11)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 209,500 B | 208,627 B | 214,686 B | +6,059 B | 215,500 B |

Contributors: `model/display-status.js` (4,765 B: the writes `setTabularCellStatus` and `clearTabularCellStatus` with their copy-on-write row index, the ceiling and generation checks, `requestTabularCellReload`, `pruneTabularCellStatuses`, `groupsAwaitingChange` and the cached `getTabularGroupStatuses`); the three profile events, the source-replacement reset, the removal pruning and `failedGroups` in `profiles/data-table.js`; the shared pass-through in `profiles/grid.js`.

Alternatives considered:

- A composite `rowID + columnID` key in one flat map would save the second lookup and about 150 B of inner-map copying, but E1 rejected it by measurement: pruning a removed row would scan every entry instead of deleting one row key, and the DOM could not find the changed rows by comparing per-row entry maps.
- Storing a group status map in `TabularState` instead of deriving it would drop the cache and `groupsAwaitingChange`'s caller in the read path (about 350 B), but add a field every request transition must keep consistent with the pending request and the accepted view. `failedGroups` is the only stored part, because a failure must remember which groups it was waiting for after the pending request is gone.
- Stamping each entry with its source generation, as the record first proposed, would add a field per entry and a generation comparison on every read. Binding the whole map to the generation, by emptying it on `replace-source` and refusing events that carry an older `sourceGeneration`, costs one comparison per write and nothing per read.
- Leaving the display state to hosts, as with the commit records of E1, would drop the module, but then DOM, Vue and Terminal would each rebuild the row-then-column index, the ceiling and the pruning, which the architecture rule forbids.
- Splitting the module into its own subpath would keep the root closure unchanged for consumers that never report a cell status, but every profile reducer imports the writes, so the profile subpaths and the root would still contain it.

Measured bounds (the cell status benchmark in `benchmarks/tabular.mjs`: ceiling 1,024 statuses, a 60 by 30 visible window): a populated frame of 1,800 reads takes about 44 microseconds against about 8 microseconds with the map empty, a write at the ceiling about 9 microseconds, and the map retains about 368 KB of heap at the ceiling, bounded by `maxCellStatuses`. A write copies one outer map of at most 1,024 row keys and one row's entries, and never allocates in proportion to the source.

Consumer impact: the root and the profile closures grow by the module; `./source`, `./policies` and `./virtual` are unchanged. The ceiling keeps about 800 bytes of headroom. The consumer install baseline was re-recorded after this unit.

## Column widths, moves and pin offsets (C1, C2, C3)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 215,500 B | 214,686 B | 222,549 B | +7,863 B | 223,500 B |

Contributors: `model/columns.js` (13,784 B after the unit: `resolveTabularColumnExtents` with its water-filling pass, `getTabularPinOffsets`, `moveTabularColumn` with the region-bounded target resolution, `clampTabularColumnSize` and the header-group straddle check); the `move-column`, `set-column-visibility` and `pin-column` events, `applyColumnState` and the `announce-column-move` command in `profiles/data-table.js`; the column field validation in `model/model.js`.

Alternatives considered:

- Resolving widths in each host (DOM, Terminal) would keep the resolver out of the root closure, but every host would then rebuild the override, grow and `maxSize` rules, and the architecture rule puts portable semantics in the domain owner.
- A plain proportional split instead of water-filling would drop the second pass over columns with a `maxSize` (about 600 B), but a column that hits its maximum would leave width unallocated, so the table would not fill its viewport.
- Leaving `previous` and `next` targets to the hosts would save a few dozen bytes, but the keyboard handler and the column menu would each need an order lookup that Tabular already has.
- Splitting the column code into its own subpath would not help: every profile reducer imports the move and visibility events, so the profile subpaths and the root would still contain it.

Measured bounds: the resolver is O(C + M log M) for C columns and M growing columns with a `maxSize`, pin offsets are O(P) for P pinned columns, and a resize in the DOM writes only the root properties whose value changed, so a resize of one column writes at most its own property and the grower that absorbs it, and no cell. Dispose removes the scroll listener, the observer and the pending frame (tests in `packages/dom/tests/tabular-columns.test.mjs`).

Consumer impact: the root and the profile closures grow; `./source`, `./policies` and `./virtual` are unchanged. The ceiling keeps about 950 bytes of headroom. The consumer install and bundle baselines were re-recorded after this unit.

## Body cell spans (C4)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 223,500 B | 222,549 B | 233,911 B | +11,362 B | 235,000 B |

Contributors: `model/spans.js` (5,291 B: the per-view projection, the first-owner overlap rule, the diagnostics and the lookup helpers); the span-aware cursor in `profiles/grid.js` (owner resolution, the preferred column, `moveCell` over merged cells and the edit rules); the span regions and the covered-cell `locateCell` in `virtual.js`; and the span field and policy validation in `model/model.js`.

Alternatives considered:

- Computing spans in each host (DOM, Vue, Terminal) would keep the projection out of the root closure, but each host would then rebuild the overlap rule, the clipping and the cursor rules, which the architecture rule puts in the domain owner.
- Recomputing spans on every read instead of caching them per accepted view would drop the retained map, but a frame would then pay O(loaded rows × span columns) instead of one lookup.
- A sparse owner-only map would halve the retained cells, but covered cells need an owner lookup in O(1) for the cursor, the attributes and `locateCell`, and a scan per read would multiply the frame cost.
- A separate `./spans` subpath would not help: the profile reducers and the Virtual adapter import the projection, so the root and the profile closures would still contain it.

Measured bounds (Node 24, 100,000 loaded rows, five columns, `synchronizeView` plus the first projection, one process each): without a span column 286 ms and 98.7 MB retained; one `equal-adjacent` column (12,500 spans) 254 ms and 120.6 MB; five span columns 282 ms and 130.8 MB; five span columns with `maxCellSpan: 2` (250,000 spans) 292 ms and 151.1 MB. The projection time is below the noise of the view synchronization, a repeated read of the cached projection takes about 0.03 ms, and the span-free path adds one cached lookup per view. The retained cost is the per-row, per-column owner map: about 22 MB per 100,000 rows for the first span column, about 8 MB for each further column on rows already in the map, and about 20 MB more when every span is two cells. Both are bounded by `maxRows` and `maxCellSpan`, and a view without a declared span retains nothing (`tests/profiles/spans.test.mjs`).

Consumer impact: the root, the profile closures and `./virtual` grow; `./source` and `./policies` are unchanged. The ceiling keeps about 1,090 bytes of headroom. The consumer install and bundle baselines were re-recorded after this unit.

## Selection modes and keyboard moves (S1 to S3, S6)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 235,000 B | 233,911 B | 244,310 B | +10,399 B | 246,000 B |

Contributors: the selection rules and their validation in `model/selection.js` and `model/model.js` (mode and predicate checks, the rejection codes, the leaf-only range collector with its group endpoints, the visible-rows collector and its memoized state); the stored anchor, `extend-row-selection`, `clear-row-selection`, `set-visible-rows-selected` and the `announce-selection` command in `profiles/data-table.js`; and the keyboard cursor moves in `profiles/grid.js` (`row-start`, `row-end`, `first`, `last`, the page count scan that stops at the last available cell, and `set-cursor-row-expanded`). The grid profiles import the table reducer, so each profile closure carries the selection code once.

Alternatives considered:

- Keeping the anchor and the range walk in DOM (as before) would keep that code out of the root closure, but each host would then own a copy of the range rule and the unselectable-row skip, and the anchor could not survive a reload or reach Terminal. The architecture rule puts the transition in the domain owner.
- Folding `visible-rows` into `set-row-selection-range` over the first and last row would drop one event, but a window with gaps and unloaded rows has no single range, and the anchor-free form is the one the header checkbox needs.
- Implementing the page and edge moves in DOM by repeating `move-cell` would drop the grid additions, but the cursor then crosses merged cells and disabled cells one step at a time per dispatch, and an edge move would cost O(distance) dispatches instead of one scan.
- Splitting selection into a `./selection` subpath would not help: the table and grid reducers import it, so the profile closures and the root keep it.

Measured bounds (Node 24, one flat page of N rows, mean of repeated runs): `set-visible-rows-selected` takes 0.48 ms at 1,000 rows and 2.9 ms at 10,000, a range `extend-row-selection` over the whole page 0.25 ms and 2.3 ms, and a single toggle 0.004 to 0.008 ms at either size. On the grid, a `last` move takes 0.008 ms and a 20-row page move 0.004 ms at 1,000 rows and 0.05 ms at 10,000, because the page scan is bounded by the count and starts at the aim. The gestures are O(rows covered) bounded by `maxRows` and `maxSelectionIDs`, the toggle and the anchor lookup are O(1) in the retained selection (`tests/selection/selection-modes.test.mjs` SEL-13), and the anchor retains one small record.

Consumer impact: the root, the table and grid profile closures and `./virtual`'s importers grow; `./source` and `./policies` are unchanged. The ceiling keeps about 1,690 bytes of headroom. The DOM closure loses the anchor code and gains the keyboard map. The consumer install and bundle baselines were re-recorded after this unit.

## Detail rows, grouping and aggregation (R1, R2)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 246,000 B | 244,310 B | 255,753 B | +11,443 B | 256,500 B |

Contributors: the detail state and its events in `profiles/data-table.js`, the detail projection with its cache and the expanded-detail count in `model/window.js` and `profiles/table-state.js`, the detail cursor target and `focus-detail` in `profiles/grid.js`, the detail keys in `virtual.js`, the group-by gesture (`toggle-column-group`, `groupPolicy`), the `parentGroupID` detail for grouping policies, the group-path aware client grouping in `source/source.js`, and the built-in `equals` grouping and the five aggregations in `policies.js` (6,033 B for the whole module). The row-to-index lookup moved to `foundation.js` so that the model slices and the source view share one copy without a source import.

Alternatives considered:

- Emitting a detail as a second ID space (a `${rowID}:detail` row in `rows`) would need no projection kind, but every consumer would then special-case IDs, filtering and selection would have to skip them, and `rowByID` would answer for a row the source never returned. The separate projection entry keeps source rows untouched.
- Rendering details outside the projection (as MUI X does) would keep `aria-rowcount` and the virtual layout unchanged, but the ADR requires details to count as rows (R1), and keyboard movement across a detail would need a second cursor model in every host.
- Splitting details into a `./details` subpath does not help: the table and grid reducers and the projection read the state on every transition, so the root and both profile closures keep the code. Only the grouping and aggregation policies are on demand, and they already live in `./policies`.
- Computing aggregates in Opus from the loaded rows would save the policy code but computes totals over a page, not over the group, and violates "Opus never computes aggregates".
- Pivot support was not added (R2), which avoids the schema and header rewriting that would multiply the column layout cost.

Measured bounds (Node 24, 100,000 leaf rows with 5 columns, one flat page): with no detail open the projection costs nothing and `getProjection` takes 0.26 ms; opening one detail costs 0.43 ms to dispatch and 2.7 ms for the first projection, one pass over the rows; 1,000 open details cost 3.7 ms; 1,000 expanded IDs that match no loaded leaf cost 0.32 ms because the check is one index lookup per ID and the base projection is returned unchanged; a repeated read of the same expansion costs 0.007 ms from the cache. The projected array retains about 1.1 MB at 100,000 rows. The state is bounded by `maxSelectionIDs` (100,000; `selection-id-ceiling-exceeded` beyond it) and pruned on row removal, so retained state is O(open details). Client grouping and aggregation are O(records) per request, one visit per group and aggregate descriptor, as documented on the policies. Tests: `tests/profiles/detail-rows.test.mjs` (DET-01 to DET-17) and `tests/profiles/grouping-gesture.test.mjs` (GRP-01 to GRP-07).

Consumer impact: the root and the table and grid profile closures grow, and `./virtual` importers grow by the detail keys; `./policies` and `./source` closures change only by the grouping and aggregation code. DOM and Vue gain the detail and group-trigger projections, and Opus gains `TabularGroupPath` and the column menu item (consumer install and bundle baselines were re-recorded). The ceiling keeps about 750 bytes of headroom.

## Value commit lifecycle (E1 to E6)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 256,500 B | 255,753 B | 274,983 B | +19,230 B | 275,500 B |

Contributors: the commit index with its overlay, eviction and record queries in `model/commits.js` (8,820 B), the request, resolve, fail, cancel and clear protocol and the announcement command in `profiles/data-table.js`, and the grid edit session in `profiles/grid.js` (begin and settle rules, the base value and conflict check on each view synchronization, the editable cell rules for row spans and merged columns, and the unchanged value skip). The table profile closure holds the commit protocol, and the grid profiles import the table reducer, so each profile closure carries it once.

Alternatives considered:

- Keeping commit tracking in DOM and Vue would keep the code out of the root closure, but each host would repeat the request, rollback and overlay rules, DataTable would need a second copy, and Terminal could not reach them. The architecture rule puts the transition in the domain owner.
- Splitting the commit index into a `./commits` subpath does not help: the table reducer reads it on every dispatch and the projection reads the overlay on every frame, so the root and every profile closure keep it.
- Storing the optimistic value in the accepted rows would drop the overlay code, but a failure would then need an undo log; deriving the overlay at projection time makes rollback exact by construction.

Measured bounds (commit `180fe73f3`, Node 24, ceiling of 5,000 committed cells in 5,000 rows, `packages/tabular/benchmarks/tabular.mjs` valueCommits): a request near the ceiling costs 0.22 ms and an answer 0.57 ms because each copies the commit index (O(rows with commits)); filling to the ceiling takes 1,079 ms in total; a frame that reads 60 visible cells costs 66 microseconds against 17 with nothing committed; an optimistic overlay of 200 rows builds in 1.3 ms once per commits identity; the retained heap is 3.46 MB. The current `verification/benchmark.json` reads 0.22 ms, 0.581 ms, 3.39 MB, 69.8 microseconds and 1.15 ms; those figures were not remeasured after commit `3d9dadb9a` changed the commit comparison to the latest pending or saved commit. `maxCommitCells` rejects further requests with `commit-ceiling-exceeded`. Tests: `tests/profiles/value-commit.test.mjs`.

Consumer impact: the root and the table and grid profile closures grow; `./source`, `./policies` and `./virtual` are unchanged. DOM gains the commit executor in its source entry and the editor binding, Vue gains the editor slot state and Opus gains the five editors (consumer install and bundle baselines were re-recorded). The ceiling keeps about 520 bytes of headroom.

## Entry-based virtual layouts (C6)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 275,500 B | 274,983 B | 277,165 B | +2,182 B | 277,700 B |
| Tabular package declarations (consumer install absolute ceiling) | 100,000 B | 118,450 B | 125,203 B | +6,753 B | 126,000 B |

Contributors: `virtual.js` (21,149 B) now holds the row layout over projection entries (rows, details and gaps), the column layout, the entry extents policy, `planTabularVirtualWindow`, `planTabularVirtualAccess` and `measureTabularVirtualSpan`, and it no longer holds the partitioned track grid, its per-cell regions or the cell ceiling checks. The declaration growth is the new options and plan types. The previous absolute declaration ceiling of 100,000 B had already been below the recorded baseline of 118,450 B since the value commit lifecycle unit, which recorded the baseline without running the install check; this unit runs the check and moves the ceiling to the measured value plus about 800 B.

Alternatives considered:

- Keeping the partitioned track grid and adding spans and gaps to it would avoid the rewrite, but its memory is O(cells), it rejected 100,000 rows by 50 columns at the 1,000,000 cell ceiling, and it retained 383 to 401 bytes per cell (the ADR measurement), so the 20 MB target was out of reach.
- Adding a dense mode to `@sectile/virtual` (a row ID array and a typed-array extent index) would add code to every Virtual consumer, while the Linear layouts over the entry arrays reach 9.76 MB for 100,000 rows by 300 columns without it.
- Moving the window and access planning into Vue would keep it out of the Tabular JavaScript total, but every host (DOM, Terminal, Vue) would then repeat the merged-cell closure and the block alignment, and the architecture rule keeps portable layout math with its domain owner.
- Splitting the planners into a `./virtual-plan` subpath adds a second optional entry for code every `./virtual` importer needs, with no consumer that uses the adapters and not the planners.

Measured bounds (Node 24, `packages/tabular/benchmarks/tabular.mjs` virtualWindowing, 100,000 rows by 300 columns, 2 start pins and 1 end pin, 400 merged cells, 200 open details, 1,000 frames of a 1,600 by 800 viewport): creating the adapter takes about 27 ms and retains 9.76 MB, and a frame (row plan, column plan, window with retained rows and merged-cell owners, and access plan) takes 1.78 ms on average, renders at most 35 rows and 18 center columns, and allocates the slots of those rows. Browser frames, nodes and heap are recorded in `packages/vue/verification/tabular-virtual-browser.json`. Tests: `tests/virtual/adapter.test.mjs` (TAB-VIR-01 to 11).

Consumer impact: only importers of `./virtual` and `@sectile/vue/virtual/tabular` pay it; the root, `./source`, `./policies` and the profile closures are unchanged, so the base entries still never import `@sectile/virtual` (`check:package` reports `baseRuntimeImportsVirtual: false`). The consumer install and bundle baselines were re-recorded. The JavaScript ceiling keeps about 535 bytes of headroom.

## Import, export and clipboard interfaces (I1 to I4, S5)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 277,700 B | 277,165 B | 311,244 B | +34,079 B | 311,900 B |
| Tabular package declarations (consumer install absolute ceiling) | 126,000 B | 125,203 B | 149,410 B | +24,207 B | 150,200 B |

Contributors: the `./interchange` subpath (`text.js` 8,365 B, `export.js` 7,653 B, `range.js` 3,374 B, `import.js` 2,780 B, `csv.js` 2,269 B, `interchange.js` 1,166 B; about 25,600 B in total) and about 8,500 B in the grid profile (the cell range, its projection and events), the source (the `rows` access an export uses) and the model (`maxRangeCells`). The declaration growth is the export, import, codec and range types and the grid range contract. The source maps stay at 229,757 B, below their 260,000 B ceiling. Both ceilings keep about 650 to 800 B of headroom.

Alternatives considered:

- Keeping export and import in the base entries would remove a subpath but makes every Tabular consumer pay about 25 KB; as a separate subpath whose helpers are standalone functions, a consumer that never imports `./interchange` pays only the grid range code (the base entries do not import it; `check:package` and the package boundary test check this).
- Exporting through controller methods would shorten the call but cannot be tree-shaken out of a controller that does not export; standalone functions do not enter a bundle that does not import them.
- Reading `navigator.clipboard.read()` for paste would avoid parsing the `paste` event's `clipboardData` but needs a permission prompt in Chromium and Safari and cannot run from the grid's keyboard handling alone; the event's data needs neither.
- Holding every exported row (a plain array adapter) is simpler than one chunk of retained state, but costs 49.99 MB at 100,000 rows by 50 columns against about 0.3 to 0.6 MB measured for the streamed export (below).

Measured bounds (Node 24, `packages/tabular/benchmarks/tabular.mjs` `interchange`, written to `verification/benchmark.json`):

- Export of 100,000 rows by 50 columns in chunks of 500 through a window resolver (200 resolver calls, one chunk retained): a rows-only adapter takes 393 ms (1.97 ms per chunk) and the CSV adapter with a sink 588 ms (2.92 ms per chunk, 47.6 million characters written). The heap growth sampled after a forced collection every 40 writes peaks at 313 KB for the rows-only adapter and 592 KB for the CSV adapter; keeping every row costs 49,988,192 B. These are sampled peaks, not a continuous trace.
- Paste of 1,000,000 cells (20,000 rows by 50 columns, 9.24 million characters of text): parse 31.7 ms, mapping to changes 106.3 ms, and one `commit-values` request 460.4 ms with one `request-value-commit` command; the request fails whole at `commit-ceiling-exceeded` one cell over the ceiling in 260.3 ms and records no commit. After the commit, the heap holds 316.6 MB more than before the parse (the parsed matrix, the 1,000,000 changes and the commit records are all live in the measurement, so this is an upper bound on what a pending paste retains); a paste is bounded by `maxPasteCells` in DOM and the TSV codec (default 1,000,000) and by `maxCommitCells` in Tabular (it defaults to `maxProjectedCells`, 1,000,000; the benchmark raises `maxProjectedCells` to 2,000,000), so a larger matrix fails before it is stored.
- Range, with a range over the 1,000,000 cells: setting it costs 0.13 ms and each keyboard extension 0.01 ms (the range stores two cells and its bounds, not its cells); a frame that tests the 1,800 rendered cells (60 rows by 30 columns) with `cellRange.contains` costs 28.4 microseconds and the projection lookup while nothing changes 0.3 microseconds. A copy reads the whole range in 12.8 ms and serializes it to 5.45 million characters of TSV in 32.2 ms, once per copy gesture and never per frame.

Tests: `tests/interchange/text.test.mjs`, `range.test.mjs` and `export-import.test.mjs` (29 tests), `packages/dom/tests/tabular-clipboard.test.mjs` and `packages/vue/tests/tabular-interchange.test.mjs`.

Consumer impact: the root, `./source`, `./policies` and `./virtual` do not import `./interchange`; DOM gains the clipboard binding (`src/tabular/bindings/clipboard.ts`, loaded only by the grid connection) and the range attributes, Vue gains the `clipboard` root prop, `cellSelection` and the three `export*` functions, and Opus re-exports them. The consumer install and bundle baselines were re-recorded, and the absolute declaration ceiling in `scripts/consumer-install/check.mjs` (with its test in `scripts/consumer-install.test.mjs`) moves from 126,000 B to 150,200 B.

## Tabular review fixes (grouped window, commit comparison, formula guard)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 311,900 B | 311,244 B | 313,800 B | +2,556 B | 314,400 B |
| Tabular package declarations (consumer install absolute ceiling) | 150,200 B | 149,410 B | 150,091 B | +681 B | 150,200 B (unchanged) |

Contributors, from the source diffs of the two commits that touch the package runtime in this unit: the grouped window projection with leading and trailing gap items, the held-window check and the total settlement (`model/window.ts` +78 lines, `profiles/data-table.ts` +39, `virtual.ts` +30, commit `3d9dadb9a`), which also makes a commit compare against the latest pending or saved commit, and the formula guard that also neutralizes a formula behind leading whitespace or control characters (`interchange/text.ts` +21, commit `304e35f9d`). The measured total is the sum of both; the split per commit was not measured separately.

Alternatives considered:

- Leaving the grouped window as it was kept the smaller bundle but re-requested a held viewport in a loop and showed no placeholder for rows outside the accepted block (the reviewed defect); the fix belongs to the window owner so that DOM, Vue and Terminal all inherit it, not to each host.
- Moving the formula guard to the Vue or DOM export would keep it out of Tabular JavaScript but would leave `./interchange` callers that export without a host unguarded.

The declaration total stays under its existing ceiling, so only the JavaScript ceiling moves, and it sits 600 B above the measurement like the earlier units. Importers of `./interchange` and the profiles that use the grouped window pay the growth; the root, `./source` and `./policies` closures are unchanged.

## Opus tabular presentation (Q7, Q8, C3 to C5, A10)

No package ceiling moves in this unit: it changes only `@sectile/opus`, whose install payload stays inside the 5 % allowance of its baseline, and Core, Tabular, DOM, Vue and Virtual are untouched. The recorded baselines move instead, and the reason for each is below.

| Measure (Opus) | Before | Measured | Delta |
| --- | ---: | ---: | ---: |
| Packed tarball | 768,287 B | 792,318 B | +24,031 B (+3.1 %) |
| Unpacked payload | 3,364,084 B | 3,453,055 B | +88,971 B (+2.6 %) |
| Runtime JavaScript | 1,247,256 B | 1,282,057 B | +34,801 B |
| Declarations | 593,103 B | 610,208 B | +17,105 B |
| Source maps | 831,765 B | 858,371 B | +26,606 B |
| Whole package, namespace import (esbuild raw, gzip) | 2,703,241 B, 787,050 B | 2,724,211 B, 793,688 B | +20,970 B, +6,638 B |
| Stylesheet (esbuild raw) | 427,006 B | 432,355 B | +5,349 B |
| `./tabular` `DataGrid` and `DataTable` (esbuild raw, gzip, brotli) | 416,113 B, 117,664 B, 98,805 B | 735,294 B, 213,988 B, 175,234 B | +319,181 B, +96,324 B, +76,429 B |

Contributors: the five new components and two helpers (`UITabularFilterControl`, `UITabularFilterSummary`, `UITabularExportMenu`, `UITabularCopyButton`, `tabular.query.ts` and `tabular.download.ts`), the rewritten filter popover and column menu, the status and layout wiring in `tabular.components.ts`, the local data options, the messages, and 5 KB of CSS. The `./tabular` `DataGrid` and `DataTable` fixtures grow because local data now renders the column menu, the filter popover and the export menu, which stand on the menu and popover stacks of `@sectile/dom` and `@sectile/vue` (153 more modules: 72 Opus, 40 DOM, 21 Vue, 18 Core, 2 Tabular). The package dependency closure did not expand, and the stacks already ship in `./menu` and `./select` (about 230 KB each), so the whole-package import grows by 21 KB, not by 319 KB.

Tree-shaking evidence (esbuild, one export each, Opus `./tabular`): `TabularFilterSummary` 18.5 KB, `TabularCopyButton` 20.7 KB and `TabularTextEditor` 4.4 KB, so the new parts that do not use the overlay stacks do not pull them in; the `side-effect` fixture of the subpath still erases to 0 B. `TabularExportMenu` (226 KB) and `TabularFilterPopover` (404 KB) are the overlay-stack consumers.

Alternatives considered:

- Loading the column menu, filter popover and export menu with `defineAsyncComponent` in local data (each shows only when its prop is set). Built and measured with esbuild code splitting: the lazy chunks held 63 to 146 bytes and the entry still imported 739 KB statically, because the stacks are shared with what the entry reaches anyway; marking the calls pure kept the other exports small but changed no first-load number. Rejected, and reverted; a bundler that cannot split would also have inlined them.
- Native inputs, radios and a checkbox in the filter control instead of the Opus controls would remove `UITextField`, `UIRadioGroup`, `UICheckboxGroup` and `UISwitch`, but those were already inside the closure through the popover and menu stacks (the lazy-chunk measurement above), so it would have saved little and broken the Opus control styling.
- Making filters, the column menu and export separate opt-in entries (`@sectile/opus/tabular-filters`) would keep `DataGrid` at its old size for a consumer that only sorts, but it splits one component's props across two import paths; a consumer that wants that cost back composes the parts by hand (`DataTable` with its own header) as before.

Consumer impact: only importers of `@sectile/opus/tabular` (and the whole package) pay it; no other package's closure, ceiling or baseline changed. The consumer bundle baseline (`verification/consumer-bundles/baseline.json`, Opus entries) and the consumer install baseline were re-recorded after this unit, and `scripts/consumer-install/run.mjs check` passes against the new record. Absolute ceilings in `scripts/consumer-install/check.mjs` are unchanged.

## Opus tabular platform review fixes (findings 1 to 7)

The review fixes change only `@sectile/opus` (and one DOM mark in `column-reorder.ts` that adds no module); Core, Tabular, Vue and Virtual add nothing. Runtime frequencies, strict rigor first:

- Overflow reveal (finding 2): zero cost per cell. A table root registers one delegated listener set (`useOverflowReveal` of the Vue package, disposed on unmount); a cell has no listener, observer, title or state. A hover measures one element after the 300 ms pause, measured at 5.4 microseconds per synthetic hover event in the browser, so the work is proportional to hovers, never to loaded rows or window size. Text that fits costs nothing.
- Merged cell and hover rules (finding 3): static CSS selectors on the span attributes plus one `:has()` on the row hover. No script, no per-frame work and no per-cell attribute beyond the span attributes the projection already writes.
- Column drag marks (finding 4): the DOM adds three attributes on the drag's own elements (the source header, the root and one gap header) and removes them at drop or cancel; no allocation per pointer move beyond the existing connection.
- Column visibility and expand-all (finding 6): a projection read per render of the control, O(loaded rows) for `UITabularExpandAll` and O(columns) for the visibility list, mounted only when the popover opens.

| Measure (Opus) | Before | Measured | Delta |
| --- | ---: | ---: | ---: |
| Packed tarball | 792,318 B | 805,860 B | +13,542 B (+1.7 %) |
| Unpacked payload | 3,453,055 B | 3,506,570 B | +53,515 B (+1.5 %) |
| Runtime JavaScript | 1,282,057 B | 1,301,249 B | +19,192 B |
| Declarations | 610,208 B | 618,975 B | +8,767 B |
| Source maps | 858,371 B | 873,071 B | +14,700 B |
| Whole package, namespace import (esbuild raw, gzip) | 2,724,211 B, 793,688 B | 2,736,725 B, 798,728 B | +12,514 B, +5,040 B |
| Stylesheet (esbuild raw, gzip) | 432,355 B, 53,715 B | 440,370 B, 54,537 B | +8,015 B, +822 B |
| `./tabular` `DataGrid` (esbuild raw, gzip, brotli) | 735,294 B, 213,988 B, 175,234 B | 1,030,539 B, 296,111 B, 237,168 B | +295,245 B, +82,123 B, +61,934 B |
| `./tabular` `DataGrid` (Vite raw, gzip, brotli) | 729,294 B, 209,654 B, 171,567 B | 1,022,386 B, 289,789 B, 232,047 B | +293,092 B, +80,135 B, +60,480 B |

The install payload stays inside the 5 % allowance of its baseline. The `./tabular` fixture is the exception and the reason is one change: the number and date range filters and the date cell editor now use `UINumberField`, `UIDateField` and `UICalendar` instead of a native `type="number"` and `type="date"` input (finding 1). The temporal barrel (`components/temporal/temporal.runtime.ts`) builds every field and picker with calls that a bundler cannot drop, so importing one date component adds the whole temporal stack: 132 modules, among them the 26 Opus temporal modules, the DOM and Vue pickers, the Temporal field machines and the number field. The earlier closure already held the overlay and menu stacks, so those are not part of the growth. The `side-effect` fixture of the subpath still erases to 0 B and a consumer that already imports a date field or picker pays nothing extra.

Alternatives considered:

- Keeping the native date and number inputs in the filter and editors would hold the fixture at 735 KB, but it is the browser-drawn spinner and calendar the finding removes, with the browser's own locale instead of the provided one, so it was rejected.
- Loading the date filter and the date editor with `defineAsyncComponent` would move the temporal stack out of the first chunk for a consumer that code-splits, but the consumer-bundle fixtures build one output with the dynamic import inlined, so the recorded number would not change and the effect for a splitting consumer was not measured. It is recorded as a follow-up decision rather than done here, because the date filter then renders after a chunk load inside the open popover and the editor after the edit starts, which needs a loading state and a focus rule of its own.
- Splitting the temporal barrel so that one field imports only its own modules is the lasting fix and belongs to the Opus temporal owner, not to Tabular.

Consumer impact: importers of `@sectile/opus/tabular` and the whole package pay it; no other package's closure, ceiling or baseline changed. The consumer bundle baseline (Opus entries), the consumer surface record, the install baseline, the public signatures, the package structure manifest (four new modules: `tabular.connection.ts`, `overflow-reveal.ts` and the two new components) and the algorithm reuse inventory were re-recorded for this unit; the algorithm reuse record also carries the line shifts of the Tabular files the parallel Tabular work had changed at that moment, so it needs one more `update:algorithm-reuse` after that work lands.

## Opus tabular optional features (bundle regression)

Strict rigor: this unit changes the consumer bundle of `@sectile/opus/tabular`. It supersedes the two rejected alternatives above (lazy loading with an unsupported measurement, and the `./tabular` fixture growing with every feature).

Cause, measured on the shipped `dist` with esbuild and Vite (one entry, `external: vue`): `UIDataTable` and `UIDataGrid` imported the column menu, the filter popover, the export menu and the copy button statically, so every table carried the menu and popover stacks (190 KB) and the filter control, which reached the temporal barrel through the date field. Stubbing those five imports out of the shipped `local-data.js` and bundling `DataGrid` gave 434,551 B and 131 modules, so the features, not the tables, were the 596 KB.

Decision: the features are chosen by the consumer's imports.

- `DataTable` and `DataGrid` take the feature components as props, `columnMenu`, `filterPopover`, `exportMenu` and, on the grid, `copyButton`, each given `TabularColumnMenu`, `TabularFilterPopover`, `TabularExportMenu` or `TabularCopyButton` from the same `@sectile/opus/tabular` entry. They replace the booleans `columnMenu`, `filters`, `exportable` and `copyable` (a breaking change, no compatibility layer: the booleans could not tell a bundler which code to keep). A table without these props imports none of the feature code. The filter summary stays static (2.6 KB) and shows with `filterPopover`.
- The date range of the filter control is its own component, `UITabularFilterDateRange`, loaded with `defineAsyncComponent` the first time a date column's filter opens. It is the only dynamic import, and it exists because the temporal stack (274 KB) is a different cost class than the popover. A consumer whose bundler splits keeps it out of the first chunk; one that does not splits nothing and pays what it paid. `style.manifest.ts` now follows a chunk's dynamic imports so style selection keeps the rules of a component that loads on demand. Superseded for the date range by [Tabular date range loads statically](#tabular-date-range-loads-statically): the component stays, the dynamic import is gone.

| `./tabular` fixture (named export `DataGrid`) | Before this unit | After | Delta |
| --- | ---: | ---: | ---: |
| esbuild raw, gzip, brotli, modules | 1,030,539 B, 296,111 B, 237,168 B, 393 | 440,637 B, 126,066 B, 105,761 B, 137 | -589,902 B, -170,045 B, -131,407 B, -256 |
| Vite raw, gzip, brotli, modules | 1,022,386 B, 289,789 B, 232,047 B, 394 | 438,137 B, 123,809 B, 103,742 B, 135 | -584,249 B, -165,980 B, -128,305 B, -259 |
| Before the workstream (esbuild raw, gzip, brotli) | 416,113 B, 117,664 B, 98,805 B | | the table is now +24,524 B raw |

What a consumer pays for each feature on top of the table (esbuild raw, gzip; Vite within 1 %):

| Added import | Raw | Gzip | Modules |
| --- | ---: | ---: | ---: |
| `TabularColumnMenu` | 627,367 B | 182,559 B | 220 |
| `TabularExportMenu` | 627,760 B | 182,987 B | 223 |
| `TabularCopyButton` | 440,242 B | 125,939 B | 137 |
| `TabularFilterPopover`, esbuild (one output) | 987,390 B | 284,591 B | 392 |
| `TabularFilterPopover`, Vite (entry plus the date chunk) | 696,498 B plus 274,308 B | 274,646 B total | 388 |
| all four, Vite (entry plus the date chunk) | 759,880 B plus 268,397 B | 292,217 B total | 422 |

A table with the filter popover and the column menu together shares the overlay stack, so the menu adds about 190 KB once. Every number is the full closure including `@sectile/dom`, `@sectile/vue`, Tabular and Core; the measurements ran against the tree with the parallel Tabular, DOM and Vue edits uncommitted, so the recorded baseline (`verification/consumer-bundles/baseline.json`, Opus entries) needed a record run after that work landed. Resolved: "Tabular date range loads statically" records it (`scripts/consumer-bundles/run.mjs record opus`).

Alternatives considered:

- `defineAsyncComponent` for the menu, filter popover and export menu with the booleans kept would leave every consumer fixture and every non-splitting bundler at 1,030 KB, because the fixtures and an unsplit bundle inline a dynamic import; the repository's bundle and install footprint rule is measured on that output. Rejected for those three. It is used for the date range alone, where the saving (274 KB of a stack only date columns need) is large and the cost (a field that appears after one chunk load inside an open popover) is small. The date filter had no loading state before and gains none: the fields render when the chunk arrives.
- Splitting the filter control into one component per kind, selected by the popover, would not shrink the closure of a consumer that uses the popover, since the popover must reach every kind. Only the date kind is split, because it alone pulls a stack the other kinds do not share.
- Marking the temporal barrel's module-scope `with*` calls pure so that `UICalendar` or `UIDateField` alone leave the rest out is the lasting fix for the date editor and the date filter, and is not done here. Evidence for its size: `DateField` from `@sectile/opus/temporal` is 494,774 B and 256 modules, the headless date picker parts it is built from are 154,513 B and 64 modules, and the headless calendar parts are 57,926 B and 33 modules. The cause is the roughly one hundred module-scope calls in `temporal.runtime.ts` and `temporal.parts.ts` (`withTemporalEditing`, `withCalendarDefaults`, `withPolicyProps`, `withClearableModel` and the others), which each return a `defineComponent` result but carry no pure annotation, so a bundler must run all of them. Annotating them needs each wrapper checked for module effects; it belongs to the Opus temporal owner and is a separate work item.
- Removing the Dialog, AlertDialog and Drawer title parts from the shared overlay stack (`OverlayPanelSections` compares child vnodes against them by identity, which pulls `@sectile/dom` drawer and modal code into every popover and menu: about 25 KB of the 190 KB) needs a different way to recognize headings and touches every overlay, so it is left as a follow-up measured here and not changed.

Reuse exceptions (finding O9): the column menu once built its `set-sort` descriptors itself, which dropped the column's `sortComparator`, overwrote `nulls` and removed the rule of a column with `sortRemovable: false`. That exception is closed: `toggle-column-sort` takes an optional `direction` (a direction states the outcome, `null` removes only that column's rule), Tabular builds the descriptor, and the menu sends the event. The filter control owns a 250 ms trailing write (`useDebouncedWrite`) because DOM's `bindFilterControl` binds one native input and writes one string, while Opus writes ranges of number fields and date pickers and a draft that follows external changes; the constant matches DOM's default text delay. That one stays in Opus until a Tabular or DOM owner offers a binding for those shapes.

Consumer impact: only importers of `@sectile/opus/tabular` and the whole package are affected; the whole-package namespace import grows by one component. The consumer install check (`scripts/consumer-install/run.mjs check`) passes against the existing install baseline, so no install baseline or absolute ceiling moves. The package structure manifest gained `UITabularFilterDateRange.vue`.

## Tabular date range loads statically

Status: Accepted. Date: 2026-12-13. Strict rigor: this unit changes the consumer bundle of `@sectile/opus`, `@sectile/opus/tabular` and every root-named Opus fixture.

Symptom: `scripts/consumer-bundles/run.mjs record opus` and `check opus` stopped at `esbuild:opus:./chart:root-named: root named closure differs from direct subpath`, then at `./form`, `./overlay`, `./select` and `./temporal`. The U3 baseline of the text field family was recorded by a scratch script that reported the assertion instead of throwing it.

Cause, with evidence. The failure reproduces on `main` without any text field work: an esbuild bundle of `import { BandChart } from '@sectile/opus'` against `'@sectile/opus/chart'`, comparing the modules that keep bytes. The root bundle has one module more, `@sectile/core/dist/revision.js` (122 bytes), and 1,799 bytes more raw (380,214 against 378,415 once fixed). The metafile shows the mechanism:

- The package has one dynamic import, `UITabularFilterControl.vue` to `UITabularFilterDateRange.vue`. The control is exported from the root, so it is in the root graph, but nothing uses it for `BandChart`: the importer keeps 0 bytes and so does the target.
- esbuild decides which modules to wrap in a lazy `__esm` initializer before it tree-shakes. Without code splitting a dynamic import target and its static closure are wrapped, whether or not the importer survives. The root bundle has 51 `__esm` wrappers; the direct subpath has none.
- Modules that the lazy closure shares with retained code stay referenced through their `init_*` call. `core/dist/revision.js` is imported by the Temporal field machine (inside the lazy closure) and by the chart interaction controller (retained), so the wrapper stays. The other four subpaths keep up to five more shared modules the same way (form 39 against 33 modules, select 125 against 122, overlay 112 against 111, temporal 248 against 242).
- Vite (Rollup) drops the dead dynamic import, so its closures were equal.

The lazy loading predates the text field work (`30aab4ef5`). An opus build of the text-field baseline commit `8dcc33635` against today's other packages reproduces the same mismatch, so the field family is not the cause. Why the baselines recorded at `8269e2384` and `8dcc33635` showed equal closures was not established; they were probably recorded against a `dist` older than the lazy import. The mismatch was therefore not a defect of the check: it measured real bytes.

What the dynamic import costs, measured with the repository bundler (esbuild, then Vite; raw, gzip) and with esbuild code splitting:

| Fixture | Lazy (before) | Static (after) | Delta raw, gzip |
| --- | --- | --- | --- |
| `opus:.:namespace` esbuild | 2,796,961 B, 817,368 B | 2,773,507 B, 808,566 B | -23,454 B, -8,802 B |
| `opus:.:namespace` Vite | 2,710,729 B, 781,874 B | 2,708,700 B, 779,003 B | -2,029 B, -2,871 B |
| `opus:./tabular:named` (`DataGrid`) esbuild | 440,861 B, 126,159 B | 438,518 B, 125,250 B | -2,343 B, -909 B |
| `TabularFilterControl` esbuild | 715,940 B, 208,407 B | 702,585 B, 202,692 B | -13,355 B, -5,715 B |
| `TabularFilterControl` Vite | 569,206 B, 162,566 B | 565,419 B, 160,737 B | -3,787 B, -1,829 B |
| `TabularFilterPopover` esbuild | 720,380 B, 209,819 B | 706,860 B, 204,014 B | -13,520 B, -5,805 B |
| root `BandChart` esbuild | 380,214 B, 119,884 B | 378,415 B, 119,014 B | -1,799 B, -870 B |
| root `select`, `overlay`, `form`, `temporal` esbuild | 235,337, 188,961, 75,346, 507,102 B | 230,439, 184,958, 73,827, 494,810 B | -4,898, -4,003, -1,519, -12,292 B |

The lazy chunk also hurts an esbuild consumer who does split: esbuild turns the dynamic import target into an entry point even when its importer is dead, so the modules the date range shares with the rest move into a common chunk that the entry loads. Measured with `splitting: true`, entry plus statically imported chunks: `import { BandChart } from '@sectile/opus'` loaded 847,750 B (brotli 211,062 B) against 378,399 B for `@sectile/opus/chart`, and `DataGrid` from the root 902,933 B against 450,490 B from `@sectile/opus/tabular`. After the change the root `BandChart` is 378,403 B.

What the dynamic import saved: a consumer whose bundler splits and who uses `TabularFilterControl` or the filter popover. esbuild with splitting, first load of `TabularFilterControl` from `@sectile/opus/tabular`: 308,274 B (brotli 80,865 B) lazy, with a 396,789 B date chunk loaded on demand, against 702,573 B (brotli 164,919 B) static. That consumer now loads the Temporal stack with the filter control even when no date column exists.

Decision: `UITabularFilterControl` imports `UITabularFilterDateRange` statically. A static import of an unused component is tree-shaken by both bundlers, so a table without a filter pays nothing (the `DataGrid` named fixture falls by 0.5 % on esbuild and is unchanged on Vite), root imports equal their subpaths again, the one-output and non-splitting numbers fall, and the date fields render in the same pass as the rest of the popover, with no loading state or focus rule. The consumer-bundle check is unchanged and keeps guarding the invariant; `tests/tabular.filter-control.test.mjs` also asserts that the built control has no dynamic import.

Alternatives considered:

- Keeping the lazy chunk and teaching the check that an esbuild root bundle may hold the lazy closure of a dead dynamic import. Rejected: the extra bytes are real (23,454 B raw on the namespace, 1,799 B on `BandChart`), the rule would hide the 469 KB the root import costs an esbuild consumer who splits, and it would encode an esbuild scheduling detail into the contract that a root import costs what its subpath costs.
- Making the date range opt-in by import, as the column menu and the filter popover are (a `dateRange` component given to the control, the popover and the table, loaded statically or through the consumer's own `defineAsyncComponent`). It would give a splitting consumer the 394 KB first-load saving without any dynamic import in the package, but it adds a prop to the control, the popover, `DataTable` and `DataGrid`, the signatures, the documentation and the examples. It is the follow-up if first-load cost of the filter control matters; it is not done here.
- Splitting the temporal barrel so one field imports only its own modules (the earlier unit's lasting fix) would shrink the static cost directly and remains the Opus temporal owner's item.

Consumer impact: importers of `TabularFilterControl`, the filter popover or a table with the filter popover load the Temporal stack in their first chunk when their bundler splits (a one-output or non-splitting bundle is smaller, as the table shows). Every other importer is smaller or unchanged. `style.manifest.ts` still follows dynamic imports, which is general and now has no Opus caller. The consumer bundle baseline (Opus entries) was re-recorded by `scripts/consumer-bundles/run.mjs record opus`, and `check opus` passes.

## Tabular sort direction on `toggle-column-sort` (presentation review fix)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 314,400 B | 313,800 B | 314,181 B | +381 B | 314,400 B (unchanged) |
| Tabular package declarations (consumer install absolute ceiling) | 150,200 B | 150,091 B | 150,655 B | +564 B | 151,300 B |

The column menu stated a sort direction by building the descriptor itself, so a numeric column sorted as text. `toggle-column-sort` now takes an optional `direction`, and `toggleColumnSort` builds the rule from the column's comparator, nulls policy and cycle. The JavaScript growth is the direction check and the early return for an explicit clear; the declaration growth is the event field and the documentation of the event and of `toggleColumnSort`. Only the declaration ceiling moves, to 600 B above the measurement like the earlier units, and the JavaScript total stays under its ceiling. Importers of the data table profile pay the growth; Opus loses the descriptor code in `UITabularColumnMenu.vue`, so the Opus bundle does not grow (`check opus` passes).

## Tabular integrated review fixes (access, policies, pinned width)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 314,400 B | 314,181 B | 317,908 B | +3,727 B | 318,500 B |
| Tabular package declarations (consumer install absolute ceiling) | 151,300 B | 150,655 B | 152,018 B | +1,363 B | 152,400 B |

The integrated review of the Tabular units found defects whose fixes add code: a window block that repeats retained rows after a server-side shift replaces the retained blocks instead of failing, `reset` keeps counting request ids and advances the source generation, a cursor ceiling below 2 is rejected, a failed append settles when the viewport is covered again, a pinned grower without a size takes the fallback width (`resolveTabularPinnedExtents`), the `date` comparator is a total order when invalid and valid strings mix, a date-only `between` bound names its whole day, and capability rejections from events are transition rejections. The JavaScript growth is those paths and the declaration growth is the new function and the documentation of the date and cursor semantics. The ceilings stay about 600 B above the measurements like the earlier units. The date comparator validates a candidate on each comparison because the sort pipeline has no per-record key hook; sorting 100,000 random date strings measured about 28 ms before and 56 ms after for date-only strings, and about 33 ms before and 98 ms after for UTC date-time strings (Node 24, one run, not a baseline). A key extraction hook would remove the extra cost and needs a contract change that is not made here.

## Tabular integrated review fixes, round two (pinned fallback clamp, move helper, rejection mapping)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 318,500 B | 317,908 B | 318,479 B | +571 B | 318,500 B (unchanged) |
| Tabular package declarations (consumer install absolute ceiling) | 152,400 B | 152,018 B | 152,396 B | +378 B | 152,400 B (unchanged) |

Cause: the pinned fallback widths are held to the column bounds (`minSize` and `maxSize`) in `resolveTabularPinnedExtents`; the public read-only helper `canMoveTabularColumn(state, move)` judges a `move-column` against the header groups so that DOM and Opus stop repeating the check; and the rejections of column, access and expansion events are mapped to the `transition-rejection` class, with a header-breaking move named `invalid-column-move` (see C2 in the contracts record). The JavaScript growth is those three paths and the declaration growth is the helper and the documentation of the rejection rule. Opus changes only its column menu, which now imports the helper from `@sectile/tabular/model` (a subpath `local-data.ts` already imports) and drops its own position counting; the Opus consumer-bundle fixtures were not remeasured in this round, so the lead's baseline record run decides whether a bundle baseline moves.

Measurement: the figures above are the sums of the `.js` and `.d.ts` files of `packages/tabular/dist` after `pnpm run build`, added by hand, and the canonical packed numbers agree. `scripts/consumer-install/run.mjs check --report=<path>` (a read-only check, it passed) reports the Tabular tarball categories as runtime JavaScript 318,479 B, declarations 152,396 B and source maps 235,437 B, so no number differs and no ceiling moved. `check:package` could not run in this round because the generated group evidence was stale at the time (it is regenerated at the end of the round), so its own sum was not read; the ceiling it enforces is the unchanged 318,500 B.

The margins are 21 B for JavaScript (318,479 of 318,500) and 4 B for declarations (152,396 of 152,400). The next change that adds JavaScript or declarations to Tabular must raise the ceiling in the same unit with a measured number, in `packages/tabular/scripts/check-package.mjs` for JavaScript and in `scripts/consumer-install/check.mjs` with its test in `scripts/consumer-install.test.mjs` for declarations, and record it here; a change that stays inside the margin would be an accident of rounding, not a budget.

## Tabular integrated review fixes, round three (group toggle basis, group selection projection)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 318,500 B | 318,444 B | 318,463 B | +19 B | 318,500 B (unchanged) |
| Tabular package declarations (consumer install absolute ceiling) | 152,400 B | 152,376 B | 152,595 B | +219 B | 152,700 B |

Cause: `set-row-expanded` and `set-cursor-row-expanded` toggle, when `open` is omitted, the state the accepted view shows for the group row, which the profile already holds in its domain row, so the DOM disclosure and Enter no longer decide the next state and the profile no longer reads the requested expansion for it (the declaration growth of that change is one character, the optional `open`). `getGroupSelectionState` reports `disabled` (the group's own reasons), `pending` (this group's request) and `blocked` (any group's request) instead of one table-wide flag merged into `disabled`, so DOM and Vue disable a control natively only for its own reasons and show `aria-busy` only on the pressed one. The JavaScript growth is the group projection; the declaration growth is the `blocked` field, the documentation of the three facts and of the group status rule. The savings looked for in the same area were the removed requested-expansion read in the grid profile (about 40 B of JavaScript, already counted in the delta) and shorter documentation; no larger saving in the group selection or expansion code was found. Only the declaration ceiling moves, by the smallest 100 B step that leaves a margin (105 B), in `scripts/consumer-install/check.mjs` with its test. The margins are 37 B for JavaScript and 105 B for declarations. The sizes are the sums of the `.js` and `.d.ts` files of `packages/tabular/dist` after `pnpm run build`; `check:package` could not complete in this round because the generated group evidence is stale until the lead regenerates it, so its own sum was not read.

## Tabular recheck fixes (pending expansion, boolean `open`)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 318,500 B | 318,463 B | 318,347 B | -116 B | 318,500 B (unchanged) |
| Tabular package declarations (consumer install absolute ceiling) | 152,700 B | 152,595 B | 152,595 B | 0 B | 152,700 B (unchanged) |

Cause: `set-expansion` returns an update without a command when a request is pending for the same expansion, and `set-row-expanded` validates `open` in the shared `#setRowExpanded` instead of only on the cursor event. The first version of the pending rule measured 318,594 B and exceeded the ceiling by 94 B; the saving came from one helper, `withoutCommands(state)`, that replaces nine copies of `ok(Object.freeze({ state, commands: Object.freeze([]) }))` in the data table reducer, so no ceiling moved. The sizes are the sums of the `.js` and `.d.ts` files of `packages/tabular/dist` after `pnpm run build`.

## Tabular grid entry cell (`canFocusCell`)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 318,500 B | 318,347 B | 318,438 B | +91 B | 318,500 B (unchanged) |
| Tabular package declarations (consumer install absolute ceiling) | 152,700 B | 152,595 B | 152,690 B | +95 B | 152,700 B (unchanged) |

Cause: the grid profile projection answers `canFocusCell(cell)`, the test `focus-cell` applies (the cell, or the cell that covers it, is not disabled by the host's `isCellDisabled`), so that DOM names the one Tab stop of a grid without a cursor from a cell the cursor accepts and skips the cells it refuses (F1 follow-up 10). The first version, a method `entryCell()` with a long comment, measured 152,841 B of declarations and exceeded the ceiling by 141 B; it also scanned all cells on each call and allocated. Replacing it with the per-cell query removed the scan from Tabular (DOM scans its own rows, once per rows array, and reuses the projection's frozen addresses) and the short comment brought the declarations back under the ceiling without raising it. The public declaration change is one read-only method, `canFocusCell(cell: TabularCellAddress): boolean`, on `GridProfileProjection` (the matching one on `GridDOMProjection` is in `@sectile/dom`).

Measurement: the sums of the `.js` and `.d.ts` files of `packages/tabular/dist` after `pnpm run build`, added by hand with the same rule as `scripts/consumer-install/check.mjs`. The margins are 62 B for JavaScript (318,438 of 318,500) and 10 B for declarations (152,690 of 152,700), so the next change that adds either must raise its ceiling in the same unit with a measured number.

## Tabular window cache keeps the cursor block

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 318,500 B | 318,438 B | 319,272 B | +834 B | 319,400 B |
| Tabular package declarations (consumer install absolute ceiling) | 152,700 B | 152,690 B | 152,892 B | +202 B | 152,900 B |

Cause: the window block cache evicted the block farthest from the viewport even when it held the cursor row of a grid, so a block that arrived after a long scroll dropped the cursor's row, `fallbackCell` handed the cursor to the nearest loaded cell, and focus and scroll followed it (the scroll jump of the virtual DataGrid). `mergeTabularWindowBlock` now takes the row IDs to keep (`details.keep`), looks each up in the accepted view's row index and does not evict the block that holds it; the grid profile registers the cursor and edit rows through the internal `windowKeeps` map of `table-state.ts`, which the table reads when it merges. The rows of the kept blocks do not count against `maxRetainedWindowRows`: the other blocks obey the ceiling as before, so the retained rows are at most the ceiling plus the kept blocks (two blocks at most, the cursor block and the edit block), and a grid without a cursor, and every DataTable, evicts as before. The first version of this change took the kept rows into the count and only skipped the kept blocks as eviction candidates, so with a tight ceiling the loop went on evicting the viewport blocks and the block that had just arrived (a ceiling of 30 rows with blocks of 10, the cursor in block 80 and a viewport of blocks 10, 20 and 30, or a ceiling of one block): the planner passed such a viewport, the evicted block was requested again after every response, and the requests never settled. The tests count the requests of each answer and fail on a repeated block. Cost: O(k) index lookups for k kept rows (at most 2) and O(k times retained blocks) to mark them, inside the merge that is already O(retained rows). The public surface does not change: `windowKeeps` is exported from an internal module only, and the declaration growth is that module's declaration and the extra detail of the internal merge function. The sizes are the sums of the `.js` and `.d.ts` files of `packages/tabular/dist` after `pnpm run build`. The edit cell of a grid is always its cursor cell (a controlled edit on another cell is refused with `invalid-edit-target`), so in practice one block is kept; the code takes both rows so that it does not depend on that. A second fix in the same area: the planner asks for the block at `start` for a viewport of no rows (`windowEnd(start, size)` is `max(start + size, start + 1)`), but the merge measured distances against `start + size`, so on a block boundary the block that had just arrived was as far as the one before it and, as the later one, was evicted again and requested again (blocks of 10, a ceiling of 10, `set-access` at start 10 with size 0). The merge now takes the viewport size and uses the same `windowEnd` function as the planner; the test counts the requests and fails on a repeated block. The JavaScript ceiling moves from 319,200 B to 319,400 B for that function and for building the set of kept blocks only when a kept row is loaded (a DataTable allocates nothing extra). The margins are 128 B for JavaScript (319,272 of 319,400) and 8 B for declarations (152,892 of 152,900), so the next change that adds either must raise its ceiling in the same unit.

## Tabular virtual adapter replaces a gap with one splice

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 319,400 B | 319,272 B | 319,911 B | +639 B | 319,950 B |
| Tabular package declarations (consumer install absolute ceiling) | 152,900 B | 152,892 B | 152,892 B | 0 B | 152,900 B |
| Virtual package JavaScript | 189,000 B | 188,394 B | 188,664 B | +270 B | 189,000 B |
| Virtual package declarations | 59,000 B | 58,221 B | 58,598 B | +377 B | 59,000 B |

Cause: `sparseLinearPatches` removed every entry that left the layout first and then added the new ones one at a time, so a block that replaced a gap reached the host as a removal followed by insertions (or, past 32 patches, as one replacement of the whole layout). Separate patches lose the information that the removal and the insertion are one replacement: each patch moves the viewport anchor on its own, so the sparse path scrolled the list by what the new entries added beyond the gap (the open details at their estimated size) while the whole-layout path did not. `runPatches` now emits one splice for each run of removed and added entries when the entries both lists share keep their order (a gap that a block replaces is one splice, whatever number of rows it brings), and the earlier algorithm stays for moves. The sparse path and the whole-layout replacement then end at the same scroll position for the same entries. Reconciles that contain moves (a sort change) still use the removal-then-insert fallback and may end at a different position than the whole result.

Bytes. The measure is `pnpm run build` in each package, summing the `.js` and `.d.ts` files of `dist`. The dist strips comments, so the +639 B is code only: the run function (about 480 B of body), its extra parameters and the call sites in `sparseLinearPatches`, and the freezing that keeps the public patches immutable. Both packages use `85cd7feca` as the baseline. The Virtual +270 B of JavaScript is the replaced-anchor rule with the survivor's own viewport offset; the +377 B of declarations is the optional `anchor` field of `VirtualLayoutMutation` with its JSDoc, which the declaration files keep. Remaining Virtual headroom is 336 B of JavaScript and 402 B of declarations. The remaining Tabular JavaScript headroom is 39 B (it was 16 B before this change); the 319,950 B ceiling is the measured size plus that margin.

Behavior change. A run of patches that mixes removals and additions at the same position and contains the anchor now follows the surviving entry before the run, like one replacement of the whole layout, where the sparse patches used to follow the entry after it. Example: replacing r3..r5 by one 10 px row, with the anchor on r5 and a scroll offset of 50, now stays at 50; it used to move to 30. Consecutive mutations of one frame carry the anchor the previous one named, and a mutation that leaves no entry to follow ends the pending correction, as one replacement does at the physical top end. The DOM connection keeps that "none" in its unsettled correction (a `none` mark on the correction, which also schedules the settle frame that clears it), so the next mutation of the same frame does not pick the entry the physical viewport starts at: a run that replaces r0..r5 by one row and then adds a 96 px row above r10 ends at 50 like one whole replacement, where it ended at 146.

Cost. Reconcile of the table adapter at 100,000 rows (Node v24, `--expose-gc`), three builds of Tabular run interleaved in rotating order: 15 measured rounds after 3 warm-up rounds, median with min to max in parentheses; the heap is the `heapUsed` growth of one reconcile after a collection. `previous` is `85cd7feca` (before this unit), `first run` is the run function with two sets (`2d88dc3ed`), and `now` hands the target set on and asks the layout's index.

| Scenario | previous | first run | now |
| --- | ---: | ---: | ---: |
| Block replaces a gap (one patch) | 51.3 ms (50.7 to 53.6), 63.5 MB | 14.7 ms (14.4 to 15.5), 14.6 MB | 9.0 ms (8.9 to 9.5), 5.8 MB |
| Block appended at the end (one patch) | 47.7 ms (46.9 to 49.2), 63.5 MB | 14.4 ms (14.3 to 14.7), 14.6 MB | 8.9 ms (8.8 to 9.3), 5.8 MB |
| One row inserted in the middle | 11.5 ms (11.4 to 11.9), 7.7 MB | 14.6 ms (14.3 to 15.3), 14.6 MB | 8.9 ms (8.7 to 10.4), 5.8 MB |
| Sort change, all rows reversed (fallback) | 50.4 ms (49.5 to 51.3), 62.4 MB | 60.8 ms (59.4 to 61.9), 76.1 MB | 50.3 ms (49.7 to 52.4), 62.4 MB |

The first run made the fallback pay two extra 100,000-entry sets (+10 ms, +14 MB); handing the target set on removes them, so the fallback is back at the previous cost and every scenario that takes the run path is at or below the previous time and heap. The benchmark script is a scratch file of the work session, not part of the repository.

## Integrated performance and memory evidence at HEAD

Date 2026-12-13, commit `23f1c4bc4` (all Tabular implementation and review fixes committed; the working tree held only an unrelated uncommitted Core telephone-text edit). This measures the baselines that the entry-based virtual layouts unit (C6) and the value commit unit left stale: both were recorded before `3d9dadb9a` rewrote the access planner. Rigor is strict (virtualized windows at 100,000 rows, retained state), so the evidence is a Node benchmark, a retained-heap check and a Chromium scroll run. Ceilings were not changed.

Method. Node benchmark: `pnpm run benchmark` in `packages/tabular` (production build, then `node --expose-gc benchmarks/tabular.mjs`, which rewrites `verification/benchmark.json`), Node v24.22.1, linux x64, run twice; the committed file is the second run. Lifecycle: `pnpm run check:lifecycle-retention` (read-only). Chromium: the fixture `packages/vue/tests/browser/tabular-virtual-fixture.mjs` through `packages/vue/scripts/serve-browser-verification.mjs`, driven by Playwright Chromium 159 headless with `--enable-precise-memory-info` (the recorded run used Chromium 158 and no stated flag), three runs. There is no command that writes `tabular-virtual-browser.json`: the file is assembled by hand from `window.__SECTILE_BROWSER_RESULT__.tabularVirtual`, so it was not rewritten. As a control, the same fixture was built and run at `62fb6dcce` (the commit that recorded the browser baseline) in a scratch tree on the same machine, to separate the environment from the code.

Node results against the recorded values (run 1 / run 2 at HEAD):

| Measurement (100,000 rows by 300 columns unless stated) | Recorded | At HEAD | Bound or target |
|---|---|---|---|
| Layout heap retained | 9,762,216 B | 9,763,840 B / 9,742,272 B | 20 MB target |
| Frame plan mean (1,000 frames) | 1.703 ms | 0.135 ms / 0.121 ms | n/a |
| Create adapter | 26.5 ms | 29.4 ms / 31.1 ms | n/a |
| Max rendered rows and center columns | 35 and 18 | 35 and 18 | unchanged |
| Generation churn tail growth (10,000 generations) | 9,520 B | 9,808 B / 5,360 B | 8,388,608 B |
| Window blocks, per accepted block (1,000,000 rows) | 0.425 ms | 0.523 ms / 0.521 ms | at most 2,000 retained rows, 2,002 entries (met) |
| Grouped window, per move (new record) | none | 0.132 ms / 0.124 ms | at most 123 entries |
| Cell statuses retained heap | 365,464 B | 350,008 B / 348,064 B | `maxCellStatuses` |
| Value commits retained heap | 3,386,744 B | 3,391,416 B / 3,394,328 B | `maxCommitCells` |
| Query scale 100,000 records: resolve | 133.0 ms | 162.3 ms / 165.9 ms | informational |
| Query scale 100,000 records: query invalidation | 69.2 ms | 93.3 ms / 122.5 ms | informational |

The deterministic operation counts of all three query scales are identical to the recorded ones. Retained heap and every bound hold, and the frame plan is about ten times cheaper than recorded. Three timings are slower than recorded on this machine: the window block merge by about 23 % (0.425 to 0.52 ms; the 0.435 ms in the window block unit above is the same measurement), and the 100,000-record resolve and invalidation by about 22 % to 77 %, while the 1,000 and 10,000 scales are 5 % faster. The benchmark declares `timingPolicy: informational-no-threshold`, so these are classified as diagnostic, not as ceiling violations; the cause was not isolated and the block merge and the query pipeline both changed since the recording (`16ca1d43c`, `7151e4e27`, `d0c05f000`). The lifecycle retention check passed: the heap median of the early and late batches differed by 0.26 % (21,010,680 B to 21,064,824 B, band 5 %), and the 400 retired references were all collected. That check covers Core, DOM, Virtual and Terminal resources and has no Tabular workload; Tabular retention is covered by `generationChurn`, the window block, cell status and value commit rows above.

Chromium results (`tabular-virtual-scale`, 100,000 rows by 303 columns, 480 scroll frames; frame intervals are `requestAnimationFrame` deltas, the floor is 16.7 ms):

| Measurement | Recorded (`62fb6dcce`) | Control at `62fb6dcce`, this machine | At HEAD, three runs | Bound |
|---|---|---|---|---|
| Max DOM nodes, max rendered rows | 548, 21 | 548, 21 | 548, 21 | fewer than 800 nodes, fewer than 60 rows (met) |
| Idle p50 and p95 | 16.7, 17.3 ms | 16.7, 17.0 ms | 16.7, 16.9 to 17.0 ms | n/a |
| Wheel p50 and p95 | 17.8, 22.4 ms | 16.8 to 16.9, 22.1 to 24.1 ms | 37.0 to 38.4, 51.7 to 54.7 ms | target p95 below 16.7 ms is not shown by this measurement |
| Jump p50 and p95 | 38.6, 64.8 ms | 38.5 to 38.7, 63.0 to 64.1 ms | 36.0 to 37.4, 48.5 to 50.6 ms | n/a |
| Heap before and after, no collection | 52.3 MB, 119.9 MB | 45.5 to 55.0 MB, 152.0 to 239.8 MB | 44.7 MB, 139.8 to 161.3 MB | none; the after value is uncollected garbage |

Nodes, rows, pins, reveal and editor survival hold. The jump p95 improved. The wheel frame interval doubled: the control run reproduces the recorded values, so the cause is code, not the environment. A bisection over the Tabular, DOM and Vue commits between `62fb6dcce` and HEAD (each step rebuilt the scratch tree at that commit) puts it at `2e43ae193`: the tree at `325bfb820` measures 17.0 to 18.9 ms p50, and the same tree with only the `#focusLeft` hunk of `2e43ae193` applied measures 37.1 and 39.4 ms p50 (52.4 and 52.8 ms p95). In `packages/dom/src/tabular/grid/data-grid.connection.ts` (`#focusLeft`), a focus that left to nowhere is now re-checked in a microtask, and when the element is gone `#restoreFocus` runs; `#focusCurrent(true)` then calls `requestRevealCell` for the cursor cell, which is outside the window. With a counter added in the scratch tree, one run issued 471 restores and 471 `request-reveal-cell` commands over the page, about one for each of the 480 scroll frames of the two walks. The fixture sets an absolute scroll position every frame, so the walk finishes, but each frame renders twice (the scroll, then the reveal). The p50 sits at two frame intervals for that reason. The cause is established by the bisection and the counter; whether a person's wheel gesture away from a focused cell is pulled back toward the cursor was not observed on a real page (see below), and is the question the fix has to answer. The fix belongs to the DOM grid connection: a cell removed because the window moved must not request a reveal. It was not made in this unit.

Resolution (`e8e3737c8`, same day): the restore no longer runs when the removed element belongs to the cursor cell that the window moved away from, and the restore path never requests a reveal. On the docs 100,000 row grid the unfixed code stopped a horizontal wheel at scrollLeft 310 instead of 2026 because every wheel step was pulled back to the cursor column; after the fix it reaches 2026. The same harness after the fix measures wheel p50 16.9, 17.0 and 16.7 ms and p95 21.4, 20.4 and 21.1 ms, which is the control level (16.8 ms, 22 ms); the Vue browser record was updated with these numbers. The wheel row of the table above records the regression, not the current state.

Not measured: Firefox, WebKit and Safari; mobile and touch scrolling; a GPU-accelerated browser (the run is software rendering); a continuous heap trace or a collected heap in the browser (the browser heap is read without a collection, as recorded); the 300-column benchmark shape (2 start pins, 400 merged cells, 200 open details) in a browser; and real wheel input on the 100,000-row shape, because the documentation example `data-grid-virtual` holds 600 rows and the browser host tool was unreachable when this was run. `performance:check` and `performance:certify` (statistical certification) were not run: they are release evidence, not part of this unit. The scale browser scenario also reports an unrelated failure, `conditional-presence-combobox-empty-live-region`, that the control run at `62fb6dcce` shows as well.

Matched jump measurement (2026-12-13, Chromium 159, same machine under other agents' load, seven interleaved runs per arm, each arm a scratch copy of the tree built separately). One earlier run read a jump p50 of about 40.7 ms against 36.0 to 37.4 ms recorded above. The arms were HEAD `caff7e423` and the same tree with only `data-grid.connection.ts` taken from `9c46ccfa2`, the parent of `b7fdc5f56` (so without `revealFromPins`). Jump p50 at HEAD: 49.4, 46.5, 40.7, 40.0, 50.7, 40.6, 45.1 ms (median 45.1); control: 46.8, 43.9, 40.1, 46.2, 41.6, 43.1, 39.4 ms (median 43.1). Jump p95 median 74.4 ms against 74.0 ms; wheel p50 median 18.9 ms against 18.1 ms and wheel p95 median 30.4 ms against 29.3 ms; idle p50 16.7 ms in every run, nodes 548 in every run. The run-to-run spread inside one arm (40.0 to 50.7 ms) is larger than the difference of the medians (2.0 ms), and the best run of each arm differs by 0.6 ms, so the difference is noise from the shared machine. A counter on `getBoundingClientRect` and `scrollIntoView` over the whole verification page, deterministic across two runs, reads 4,863 and 4 at HEAD and 4,847 and 4 in the control: `revealFromPins` adds 16 layout reads in total, not one per scroll frame. No code change was made. The absolute values in this paragraph are higher than the table above because of the machine load during the runs; only the paired comparison is meaningful.

Core footprint after the static Grid edge keys (`2642aa1d9`). The four events `row-start`, `row-end`, `first` and `last` of `GridEvent` and `TreeGridEvent`, with `isGridEdgeEvent` and `findGridEdge`, grew the Core JavaScript from 483,618 to 484,645 bytes (ceiling moved from 484,000 to 485,000, which a later removal of two locale comparisons in `units.ts` brought to 484,598) and the Core declarations from 199,947 to 200,841 bytes, which is above the absolute declaration ceiling of 200,000 that the consumer install check enforces. The ceiling is now 201,000 (`scripts/consumer-install/check.mjs` and its test). The growth is the declarations of two exported helpers shared by the grid and tree grid composites and the widened event unions, 894 bytes for a keyboard contract that the DataGrid already had. Exporting the type `GridEdgeEvent` from `@sectile/core/grid-control`, which the public `GridEvent` union already names, adds 20 bytes of declarations (200,861 measured, ceiling unchanged at 201,000) and no JavaScript (484,598).

Integrated performance and memory evidence re-run at `6dfe5355b` (2026-12-14, Node v24.22.1 and Chromium 159 on the same quiet machine, clean worktree, `dist` identical to a scratch build of that commit). The question was whether the changes after the measurement above (Grid edge events in the Core composites, the `en-US` default collator, the unit dimension ordering, `groupsAwaitingChange`, the toggle basis taken from the view, the group selection `blocked` fact and the DOM disclosure and focus changes) cost time or memory. Each comparison is matched: both arms were built in separate scratch trees from `git archive`, run alternately in the same session, and reported as median with the range of the runs. No ceiling moved and nothing was recorded into `verification/benchmark.json`, which was not rewritten.

- Benchmark (`packages/tabular/benchmarks/tabular.mjs`, ten alternating pairs, `23f1c4bc4` against `6dfe5355b`): the deterministic operation counts equal the recorded ones in all 20 runs. At 100,000 records resolve takes 126.9 ms [120.7 to 131.4] against 127.1 ms [122.6 to 132.8] and query invalidation 69.4 ms against 70.3 ms. Layout heap at 100,000 rows by 300 columns is 9,768,464 B in both arms (one head run read 10,031,784 B, one of ten), at most 35 rendered rows and 18 center columns, frame plan 0.123 ms in both, adapter creation 26.2 ms against 26.1 ms. The window block merge is 0.435 ms in both (2,000 retained rows, 2,002 entries), the grouped move 0.113 ms in both (123 entries). Cell statuses retain 348,064 B against 347,536 B with a populated frame of 61.9 against 60.2 microseconds; value commits retain 3,393,504 B in both, a request costs 0.208 against 0.207 ms, an answer 0.544 against 0.539 ms and a populated frame 63.8 against 61.9 microseconds. The pasted 1,000,000 cells retain 316.64 MB in both. The only ratio above 1.05 is the empty cell status frame (6.3 against 7.1 microseconds, ranges overlapping, an absolute difference below one microsecond). The recorded file reads slower than both arms for the 100,000-record query (resolve 165.9 ms, invalidation 122.5 ms), and `23f1c4bc4` itself now reads 127 and 69 ms, so the slowdown reported against the earlier recording was the state of the machine during that run, not the code.
- Built-in policies at 100,000 records (the open item of the contracts record; no earlier measurement existed, so only the matched comparison is available; `createTabularComparators`, `createTabularPredicates`, `createTabularGroupings` and `createTabularAggregations` through `resolveClientTabularRequest`, window of 100 rows, eleven alternating pairs in one process, `23f1c4bc4` against `6dfe5355b`, medians in ms): text sort 368.9 against 369.3, number sort 175.4 against 174.5, date-only sort 220.9 against 216.1, UTC date-time sort 269.8 against 258.0, boolean sort 142.0 against 142.3; filters `contains` 138.6 against 137.0, `starts-with` 34.5 against 34.7, `equals` 15.6 against 15.8, `one-of` 47.6 against 47.7, `between` number 84.7 against 85.4 and date 68.0 against 67.3, `search` over two columns and two terms 69.8 against 68.5; `contains` with a text and a number sort 385.9 against 386.1; grouping by region with five aggregations 51.4 against 51.9, by region and team 78.2 against 79.3, by team with a number sort and a filter 107.6 against 107.5. The median of the paired head to base ratio is between 0.960 and 1.005 for all 16 workloads and every range of the pairs includes 1. The `en-US` collator default cannot show up here, because the host locale is `en-US`; it changes only which collator is created, once per factory call. Retained heap after one resolved request on a source of 100,000 records (four alternating processes) differs by less than 0.1 % in every workload: text sort 20.86 MB, number and date sorts 25.5 MB, `contains` 25.65 MB, `between` number 17.3 MB, `search` 10.8 MB, grouping 6.8 to 7.7 MB.
- Virtualization in Chromium (`tabular-virtual-scale`, 100,000 rows by 303 columns, 480 scroll frames, eight alternating pairs, `caff7e423` against `6dfe5355b`, all of core, virtual, temporal, form, chart, tabular, dom and vue rebuilt per arm): 548 nodes and 21 rows at most in all 16 runs, pins, reveal and editor survival hold, and the scenario flags and node counts are identical. Idle p50 and p95 are 16.7 and 16.8 ms in both arms, wheel p50 16.6 against 16.7 ms and p95 20.8 [20.5 to 21.2] against 21.0 [19.8 to 21.6] ms, jump p50 36.7 in both and p95 61.9 [59.8 to 63.8] against 61.6 [60.2 to 65.8] ms. The recorded values of `tabular-virtual-browser.json` (wheel 16.9 and 21.4, jump 38.4 and 65.0 ms) lie within or just above these ranges. The browser heap before the run is 45.0 MB [44.9 to 48.1] against 47.6 MB [44.9 to 47.7], and after it 152 against 147 MB with a range of 79 to 209 MB, which is uncollected garbage as recorded. The lifecycle retention check (`scripts/lifecycle-retention.mjs`) passed with the heap median growing 0.26 % (21,026,072 B to 21,080,144 B, band 5 %) and all 400 retired and 400 pending references collected. The scenario `conditional-presence-combobox-empty-live-region` still fails in both arms as before.

Not measured: Firefox, WebKit and Safari, touch scrolling, a GPU-accelerated browser, a continuous or collected browser heap, the 300-column benchmark shape in a browser, real wheel input on the 100,000-row shape, a non-`en-US` host locale for the collator default, and statistical certification (`performance:check`, `performance:certify`). The "built-in policies" figures are absolute for this machine and have no ceiling; they are the baseline for later comparisons.

Integrated performance and memory evidence re-run at `daa1b4ed7` (2026-12-14, Node v24.22.1 and Chromium 159 on the same quiet machine, clean worktree, `dist` of core, virtual and tabular byte-identical to the scratch build of that commit). The question was whether the Tabular changes after `6dfe5355b` (the `set-expansion` reducer returning no command for a pending request with the same expansion, the `withoutCommands` helper, `open` validation) and the later Opus, DOM and Vue fixes (group selection `blocked`, pagination `aria-disabled`, status row following) cost time or memory. The method is the one of the paragraph above, with `23f1c4bc4` as the base arm again and `daa1b4ed7` as the head arm; no ceiling moved and `verification/benchmark.json` was not rewritten.

- Benchmark (ten alternating pairs): the deterministic operation counts equal the recorded ones in all 20 runs. At 100,000 records resolve takes 126.0 ms [120.7 to 128.8] against 123.4 ms [119.0 to 129.8] and query invalidation 69.3 against 67.0 ms. Layout heap at 100,000 rows by 300 columns is 9,765,104 B against 9,762,544 B (one run of each arm read 10.05 and 10.24 MB), at most 35 rendered rows and 18 center columns, frame plan 0.122 ms in both, adapter creation 25.5 against 25.1 ms. The window block merge is 0.432 against 0.434 ms (2,000 retained rows, 2,002 entries) and the grouped move 0.111 ms in both (123 entries). Cell statuses retain 348,064 B against 351,592 B (ranges 347,536 to 352,336 and 350,592 to 355,480 B, a difference of 3.5 KB) with a populated frame of 63.5 against 57.8 microseconds; value commits retain 3,392,688 against 3,392,568 B, a request costs 0.207 ms in both, an answer 0.543 ms in both and a populated frame 63.0 against 63.4 microseconds. The pasted 1,000,000 cells retain 316.64 MB in both. The largest head to base ratios of the medians are 1.036 (overlay of 200 rows, 1.21 against 1.26 ms) and 1.032 (1,000 record construction, 1.53 against 1.58 ms); both are below 0.05 ms in absolute terms and the ranges overlap.
- Built-in policies at 100,000 records (the 16 workloads of the previous paragraph, eleven alternating pairs in one process): the median of the paired head to base ratio is between 0.985 and 1.016 for all 16 workloads and every range of the pairs includes 1. Medians in ms, base against head: text sort 358.4 against 359.5, number sort 161.7 against 162.2, `contains` 126.5 against 127.6, `search` 67.5 against 66.1, grouping by region and team with five aggregations 76.5 against 76.2. The retained heap after one resolved request (four alternating processes per arm) differs by at most 0.12 % in every workload.
- Virtualization in Chromium (`tabular-virtual-scale`, eight alternating pairs, control `caff7e423` against `daa1b4ed7`, all packages rebuilt per arm and the sources checked against the commits): 548 nodes and 21 rows at most in all 16 runs, the scenario flags and node counts of the start, far and right positions are identical, and pins, reveal and editor survival hold. Idle p50 and p95 are 16.7 and 16.8 ms in both arms, wheel p50 16.6 ms in both and p95 20.8 [20.1 to 22.6] against 20.8 [19.3 to 22.4] ms, jump p50 36.7 [36.3 to 37.0] against 37.0 [36.3 to 37.3] ms and p95 61.7 [60.2 to 62.4] against 61.9 [60.6 to 63.5] ms. The browser heap before the run is 47.6 MB [44.9 to 47.6] against 45.0 MB [44.9 to 47.6], and after it 177 MB [92 to 196] against 139 MB [73 to 169], which is uncollected garbage as recorded. The lifecycle retention check passed with the heap median growing 0.26 % (21,025,552 B to 21,079,696 B, band 5 %) and all 400 retired and 400 pending references collected. The scenario `conditional-presence-combobox-empty-live-region` still fails in both arms as before.

Everything is within the baseline and the run-to-run noise, so nothing was changed. Not measured: the same list as above (Firefox, WebKit and Safari, touch scrolling, a GPU-accelerated browser, a collected browser heap, the 300-column benchmark shape in a browser, real wheel input on the 100,000-row shape, a non-`en-US` host locale, statistical certification), and the status row and pagination changes in a browser at scale, because the scale fixture has neither a status row nor pagination.

Integrated performance and memory evidence re-run at `74f5a74ec` (2026-12-14, Node v24.22.1 and Chromium 159 on the same quiet machine, clean worktree, `dist` of core, virtual, tabular, dom and vue byte-identical to the scratch builds of that commit). The question was whether the grid Tab stop work after `daa1b4ed7` cost time or memory: the read-only `canFocusCell` of the grid profile, the DOM connection owning one Tab stop (`#stop` and `#applyStop`, the entry cell kept per rows array by `gridEntryCell`, a stand-in scan over the registered cells while the cursor is null or not mounted), the first-render tab index of the Vue Cell, DetailCell and Root, and the Root connecting again when its element changes. The method is that of the two paragraphs above: base `23f1c4bc4` and head `74f5a74ec` in the Node arms, control `caff7e423` and head in Chromium (before the stop owner), every arm built separately from `git archive`; no ceiling moved and `verification/benchmark.json` was not rewritten.

- Benchmark (ten alternating pairs) and built-in policies (eleven alternating pairs, 16 workloads, four alternating processes for the retained heap): the deterministic operation counts equal the recorded ones in all 20 runs. At 100,000 records resolve takes 126.3 ms [120.4 to 130.3] against 127.1 ms [122.5 to 133.2] and query invalidation 65.9 against 66.9 ms; layout heap is 9,768,464 B in both arms, the window block merge 0.433 against 0.434 ms, the grouped move 0.109 against 0.111 ms, value commits retain 3,394,160 against 3,392,456 B, and the pasted 1,000,000 cells retain 316.64 MB in both. The largest ratios of the medians are 1.070 (1,000 record construction, 1.55 against 1.65 ms, ranges overlapping) and 1.039 (100,000 record warm read, 0.103 against 0.107 ms). The policy medians of the paired head to base ratio are between 0.978 and 1.031 and every range includes 1 (text sort 369.2 against 367.2 ms, number sort 170.5 against 166.5, `contains` 130.2 against 129.3, grouping by region and team 77.4 against 77.6); the retained heap after one resolved request differs by at most 0.24 %. The lifecycle retention check passed with the heap median growing 0.26 % (21,022,080 B to 21,076,152 B, band 5 %) and all 400 retired and 400 pending references collected.
- Virtualization in Chromium (`tabular-virtual-scale`, eight alternating pairs): 548 nodes and 21 rows at most in all 16 runs, identical scenario flags, idle p50 and p95 16.7 and 16.8 ms in both arms, wheel p50 16.6 against 16.7 ms and p95 20.8 [20.2 to 21.1] against 21.0 [20.1 to 21.6] ms, jump p50 37.0 against 37.1 ms and p95 61.7 [60.8 to 62.9] against 62.5 [60.6 to 63.1] ms; the browser heap before the run is 45.0 against 45.1 MB. The scenario `conditional-presence-combobox-empty-live-region` still fails in both arms as before. That scenario's cursor is set before the walks, so it does not show the case of a grid without a cursor.
- A grid without a cursor, measured in a scratch page outside the repository (Vue `DataGrid`, virtual body, 100,000 rows by 24 columns, no cursor, no editor; the 420 px wide viewport mounts at most 195 to 208 cells and 254 nodes; eight alternating pairs, control `caff7e423`; a wheel walk of 120 frames starting at row 50,000, which unmounts the entry cell, and a jump walk of 60 frames across all rows, each frame loading a block of at most 400 retained rows). Frame intervals with the stop owner against without it: wheel p50 16.6 to 16.7 against 16.6 to 16.7 ms, p95 21.9 against 21.0 ms (ranges 21.1 to 22.3 and 20.4 to 22.1), mean 16.94 ms in both; jump p50 19.4 against 19.5 ms, mean 21.48 against 21.44 ms. The jump p95 is the third largest of 60 frames and moves with the machine: 38.4 against 32.2 ms in this mode and 35.5 against 36.3 ms in the mode with the first column disabled, every range overlapping. Nodes (240 and 254), mounted cells and cell elements added per frame (77.2) are identical, tab index writes per frame are 231.8 against 228.5, and the heap after a collection is 15.87 against 15.76 MB loaded and 15.05 against 14.99 MB after unmounting (no retention). Exactly one element holds `tabindex="0"` in every run: the entry cell with the stop owner, the root before it. The cold mount stalls the event loop for 56.4 ms [55.3 to 59.2] against 55.9 ms [55.1 to 57.3] (twelve alternating pairs, a message ping loop); the long task entry of about 62 ms that appears only in the head arm is the same stall split at the 50 ms threshold, not an additional cost.
- The stand-in scan and the entry cell scan, counted with a host `isCellDisabled` that counts its calls (same pages, head arm; the control never asks the predicate while scrolling). With the first column disabled the entry cell is the second cell and the predicate is asked 28 times in the busiest wheel frame (268 times over 120 frames) and 66 times in the busiest jump frame. The worst case of the stand-in scan is a grid in which every mounted cell is disabled except one far to the right (all columns but the last): the scan asks once for every mounted cell that precedes the first enabled one, at most 734 calls in one wheel frame (about 3.7 times the 195 mounted cells, 161 calls a frame on average) and 672 in one jump frame (446 on average), over at most four stop passes a frame (1.99 on average; the passes and every other microtask queued by the page cost 0.09 ms a frame against 0.08 ms in the control, the longest 0.7 ms in both). The bound that follows is calls per frame at most (stop passes per frame) times (mounted cells), 4 times 208 at most here, and zero while the cursor is mounted or the entry cell is registered and enabled. The worst case of the entry cell scan is a grid with no enabled cell among the loaded rows: it asks once for each cell of the rows array, 9,600 calls (400 retained rows by 24 columns) for each new rows array, so 2 such arrays in the wheel walk (19,200 calls) and 748,800 calls over the 59 jump frames (12,690 on average, at most 19,200, two arrays in one frame), and none while the rows stay the same. That costs 0.5 ms a frame at most on the jump walk (mean 21.93 against 21.39 ms, p50 20.0 against 19.3 ms, ranges overlapping) with a predicate that only reads the column id; the cost of a real predicate is its own cost times these counts.

Everything is within the baseline and the run-to-run noise, so nothing was changed. Not measured, in addition to the list above: the grid Tab stop with a keyboard focus inside the grid at scale (the scratch page never focuses a cell), a predicate that costs more than a property read, a tree grid, and Vue server rendering of the entry cell at scale (`gridEntryCell` serves it with the same single scan, covered by the unit tests only).

Matched rerun at `620b604d0` (base `ae6762e4a`, the commit before `8ee67e874`, whose code is that of `74f5a74ec`; scratch trees from `git archive`, alternating arms, median with min to max). The window keep fix, the sparse adapter and the anchor commits were measured together here; the one regression found is fixed in the same change.

- Window merge, in process (`mergeTabularWindowBlock` through a controller, 5,000 blocks at a ceiling of 2,000 rows, nine alternating rounds). DataTable and a grid without a cursor are unchanged: 0.440 against 0.430 ms a block (paired ratio 0.985 [0.946 to 1.028]); the direct merge call costs 99.2 µs in the base, 99.2 µs with `keep` omitted and 98.0 µs with `keep` naming no row. A grid whose cursor sits far from the viewport now keeps the cursor block: 0.863 against 0.979 ms a block (paired 1.122 [1.049 to 1.163]), the block adds 100 retained rows (2,100 against 2,000, 21 against 20 blocks) and the direct merge costs 111.9 µs (+13 µs) while that block is kept; the same grid without a cursor at 2,100 rows costs 1.030 against 0.964 ms, so the extra cost follows the retained rows, not the keep lookup. The base lost the cursor (it moved to a row near the viewport, r498); the head keeps r0.
- Window merge at the largest scale (ceiling 100,000 rows, 2,000,000 rows, 1,300 blocks, three alternating rounds): DataTable 27.7 against 26.1 ms a block (paired 0.888 [0.839 to 0.943]), retained heap 16.72 against 16.75 MB; DataGrid with the cursor far away 82.0 against 84.6 ms a block (paired 1.119 [0.997 to 1.138]), retained heap 62.75 against 62.81 MB, retained rows 100,000 against 100,100 and 1,000 against 1,001 blocks. The pinned block is the only retained difference (+0.1 percent rows, +0.06 MB).
- Sparse adapter (`runPatches`, 100,000 entries, 15 interleaved rounds in one process, base against head): a block replaces a gap 52.8 [51.1 to 53.7] against 9.0 [8.6 to 10.9] ms and 63.5 against 5.8 MB; a block appended at the end 49.0 against 9.3 ms; one row inserted in the middle 12.3 against 9.6 ms; the sort fallback (all rows reversed) 50.7 against 51.7 [49.8 to 54.1] ms, one patch in every case. The reconcile costs recorded above hold at the head, and the fallback is unchanged within noise.
- Virtualization in Chromium (`tabular-virtual-scale`, 100,000 rows by 303 columns, cursor and editor set before the walks; control `74f5a74ec`, head `620b604d0`, head with the change below; six alternating runs). The head doubled the jump walk: p50 83.1 [82.1 to 83.4] ms against 36.9 [36.6 to 38.2], p95 112.1 against 61.6 and the slowest frame 224.7 against 84.0 ms; wheel (p50 16.6 to 16.7, p95 about 21 ms), idle (16.7 ms), 548 nodes and 21 rows were unchanged. A bisection with scratch builds put it at `2d88dc3ed` (85cd7feca: 37.7 ms, 2d88dc3ed: 83.6 ms) and, inside it, at the Tabular adapter, not at the anchor code: with the adapter of `85cd7feca` the jump p50 is 20 ms again in the scratch grid (44 ms with the DOM connection of `85cd7feca` only). The cause is that a window swap that used to exceed the sparse budget and replace the layout in one mutation is now three to four run patches, and the plan between two patches is a layout that never stands; the row plan of each asked `requestAccess` for a window, which queued a spurious `set-access` dispatch and a second reconciliation (269 against 78 `mutate` calls and 385 against 196 render passes over the jump walk). `useTabularVirtual` now applies the patches of one reconciliation with the access request held back and asks once, about the plan the last patch left. Jump p50 38.5 [38.3 to 38.5] ms, p95 64.3 [63.6 to 65.7] ms, slowest frame 85.6 ms, 196 render passes, wheel p95 21.1 ms; the remaining 1.6 ms over the control is the extra plan publications of the patches and is the cost of the gap splice that removed 43 ms from the reconcile above.
- Not measured: the wheel walk with real device input (scripted `scrollTop` steps only), a shared machine (load 4 to 5 during part of the in-process pairs, so those were interleaved in one process), the Node benchmark pairs of the previous rerun (counters were equal, medians within 5 percent but noisy under load), and a permanent assertion for the jump walk, which the fixture records but does not gate.
