# @sectile/tabular

## 0.21.0

### Changes

- build(tooling): mark the values of a module as pure (20648afbf)
- build(deps): update the pinned versions, TypeScript 7.1 and pnpm 12.31 (b8e861107)
- chore(verification): record the last findings of the review of Core (c76a43daf)
- fix(tabular)!: take one step for the source, the query and the page (152b00659)
- chore(verification): record the controllers of dates and the corrections beside them (fe0ecedf8)
- fix(tabular)!: keep values, rows and answers as the source gave them (e905b2531)
- feat(tabular)!: page a table by the rules of Core (ece4e486c)
- chore(verification): record the remote table surfaces (70f3d08c1)
- feat(tabular): convert a query to URL parameters and back (bb63a4c4d)
- feat(tabular): let a source name its columns before the first answer (2d3c704b8)
- fix(tabular): keep a rule whose column the source no longer names (a734a3953)

## 0.20.2

### Changes

- chore(verification): refresh the Tabular packed size in its implementation evidence (56d9a9b10)

## 0.20.1

### Changes

- perf(tabular): sort by packed ranks and keep predicate loops closure-free (7261b4912)

## 0.20.0

### Changes

- test(tabular): give the gap splice and patch law tests their own law IDs (620b604d0)
- chore(verification): record the evidence and baselines after the window and anchor fixes (dfbd11636)
- fix(virtual): end the pending correction when a mutation leaves no anchor to follow (61088c9c0)
- fix(virtual): keep the correction of consecutive patches when one of them removes the anchor (2d88dc3ed)
- fix(tabular): keep the block an empty window viewport asks for (ecbeecf10)
- fix(tabular): count only the rows that can be evicted against the window ceiling (acae550e6)
- fix(tabular): keep the block of the grid cursor and edit rows when a window block arrives (8ee67e874)
- chore(verification): record the evidence and baselines after the grid focusability query (91a266b1e)
- fix(tabular): ask the grid entry cell once per generation and keep the stand-in cell one the cursor accepts (fe8abc3ab)
- chore(verification): record the evidence and baselines after the grid entry disabled-cell fix (42a0e5d0a)
- fix(tabular): enter a grid at a cell the cursor accepts and keep its Tab stop when a detail comes or goes (8b2524148)
- chore(verification): record the evidence and baselines after the recheck fixes (e18b0bc65)
- fix(tabular): do not request an expansion that a pending request already asks for (bab62a8ae)
- chore(verification): record the Tabular implementation evidence of the refreshed profiles group (6dfe5355b)
- chore(verification): refresh the profiles test group evidence of Tabular (3bce81ec7)
- chore(verification): record the signatures and baselines after the review fixes (c0dfd0b0a)
- fix(tabular): state failed groups as bounded by the view and the policy locale precisely (b8467de9d)
- fix(tabular): disable a group selection control only for its own reasons (036d3d39a)
- fix(tabular): toggle a group row from the state the view shows (5d2b3de6e)
- chore(verification): record the signatures and baselines after the locale and example fixes (a3cfe6154)
- fix(tabular): collate text in en-US instead of the host default locale (24cd53712)
- fix(tabular): mark a group whose collapse is pending or failed like one whose expand is (971b07b59)
- docs(decisions): record next page availability while a page loads (564be5052)
- chore(verification): record the signatures and baselines after the review rounds (3f645f5e9)
- docs(tabular): record the integrated performance and memory evidence at HEAD (663eb43f6)
- chore(verification): record the Tabular review fix surfaces (23f1c4bc4)
- fix(tabular): hold pinned fallback widths to column bounds and judge column moves in the model (489fd14f9)
- chore(tabular): refresh the packed size in the implementation evidence (66d38583e)
- chore(verification): regenerate the public records after the integrated review fixes (605d8ffcb)
- chore(tabular): raise the footprint ceilings for the integrated review fixes (49a6f1368)
- fix(tabular): report capability rejections from events as transition rejections (d0c05f000)
- fix(tabular): keep date ordering transitive and let date-only between bounds name a whole day (7151e4e27)
- fix(tabular): resolve pinned zones without growth (5eaf9cb71)
- fix(tabular): recover from window shifts, keep request ids across reset and settle failed appends (16ca1d43c)
- docs(tabular): align the footprint ceiling comment with the budgets record (d62535253)
- fix(tabular): clear only the named column's sort rule on an explicit null (31bd541ea)
- fix(tabular): let the toggle-column-sort event state a direction (e225162ae)
- chore(tabular): raise the JavaScript ceiling for the review fixes and regenerate the evidence (714f0e2a7)
- chore(verification): record the Opus bundle baseline without the lazy date range chunk (2619d7496)
- chore(tabular): regenerate signatures, algorithm reuse and implementation evidence for the review fixes (20119ab91)
- fix(tabular): neutralize a formula that hides behind leading whitespace or control characters (304e35f9d)
- fix(tabular): stop re-requesting a held grouped window, project it with gaps and compare commits to the latest one (3d9dadb9a)
- chore(tabular): record the decisions, baselines and budget for interchange (d13d4eb0b)
- feat(tabular): add the interchange subpath, the grid cell range and the rows access (d59f01e7f)
- chore(tabular): record the decisions, baselines and budget for virtual layouts (6bbde72a2)
- feat(tabular): lay out entries and spans for virtualized tables and grids (f8100080f)
- chore(tabular): record the inventories, baselines and budget for the value commit lifecycle (180fe73f3)
- feat(tabular): execute value commits in dom and expose the editor contract in vue (10e08bc54)
- feat(tabular): add the value commit lifecycle and the grid edit session (4ef861cee)
- chore(tabular): record the inventories, baselines and budget for detail rows and grouping (a2c2b8671)
- feat(tabular): add detail rows, the group-by gesture and built-in grouping and aggregation (191a78a07)
- chore(tabular): record the inventories, baselines and budget for selection modes and keyboard moves (f98b686d5)
- fix(tabular): keep a group row from becoming the selection anchor (4171cbbc0)
- feat(tabular): add selection modes, the visible-rows bulk target and the keyboard cursor moves (24344ad76)
- fix(dom): keep the cross-host virtual fixtures and viewport walk in step with column layout (f80527a51)
- chore(tabular): record the inventories, baselines and budget for body cell spans (e9259e6ba)
- feat(tabular): merge body cells with row and column spans (9d831b8ed)
- chore(tabular): record the inventories, baselines and budget for column layout (915fbbb6e)
- feat(tabular): resolve column widths, move columns and bound pin regions (fb742ce95)
- fix(vue): follow the match revision rename in the group selection fixtures and copy rules (1fe960320)
- chore(tabular): record the inventories, benchmark and budget for the display state (b8488e80f)
- feat(tabular): export the cell status and group status types (93dd82dec)
- feat(tabular): add per-cell and per-group display state (421d6ab76)
- chore(tabular): drop the source import from the window cache and record the inventories and budget (0752a1627)
- feat(tabular): add page, cursor and appending window access modes (84f88de06)
- fix(dom): resolve the async lifecycle review findings (de99492a5)
- chore(tabular): record the async load contract inventories and budget (5e6366a04)
- fix(tabular): accept a view after a replaced source whose columns came from the source (0c7740e6a)
- feat(tabular): derive the load status and report failed requests (fe9cf8495)
- fix(tabular): resolve the sort and filter review findings (95fc318e9)
- chore(tabular): refresh the implementation and reuse records after the DOM capability fix (df1e26692)
- feat(tabular): add built-in sort and filter policies and query events (f17a2a6f5)
- docs: describe each package with highlights and entry points (04a7f22d1)
- docs: give every README the same short layout (a872459e4)

## 0.19.0

### Changes

- test(tabular): account for remote view responses in the evidence (baf450ede)
- feat(tabular): build remote view responses for requests (C8) (c7446b6ee)
- test(tabular): record the implementation evidence for the refreshed groups (3432c1014)
- test: refresh source evidence after the quote and semicolon style change (a55a2690f)
- style: use single quotes and drop statement semicolons (5a8efa3f5)
- refactor(temporal): name field and picker files after their subpaths (a8bb08cfd)
- refactor(tabular): name source files after their subjects (e702d32fa)
- test(verification): record native top-layer package measurements (2ffea13c8)

## 0.18.2

### Changes

- test(tabular): refresh response admission evidence (e007747a5)
- fix(tabular): settle requests after rejected responses (6ee8a4ba2)

## 0.18.1

### Changes

- fix(packaging): preserve published dependency ranges (d1cb1a5a5)
- fix(tabular): reconcile projection and package verification (e678bb590)
- perf(tabular): materialize grouped access ranges on demand (f3af1a79d)
- perf(tabular): add access-range cell materialization (6324d5a6f)

## 0.18.0

### Changes

- chore(verification): record scoped public contract and package budgets (f4de504e1)
- fix(interactions): resolve selection and precision review findings (212e741f6)
- feat(tabular): resolve versioned remote group selection deltas (b788d5802)
- fix(tabular): keep all-matching selection scoped to the active query (e7b69bbf7)

## 0.17.1

### Changes

- fix: repair interaction delegation and balance continuous verification (03b35fe3b)

## 0.17.0

### Changes

- perf(tabular): reuse the current immutable row window (5ad5420e3)
- test(tabular): finalize release evidence and measured footprint budget (366ca9451)
- test(tabular): refresh qualified group evidence before release (1660c1224)
- chore(verification): qualify existing packages without styled UI (83e35073f)
- feat(packages): integrate headless improvements independently of styled UI (240190bf4)

## 0.16.3

### Changes

- chore(verification): record final packed consumer evidence (1435fafd)
- fix(tabular): fence client requests and refresh profile evidence (d3f4e3b6)

## 0.16.2

### Changes

- refactor(tabular): group model source and profile ownership (f515bd87)

## 0.16.1

### Changes

- chore(verification): refresh tabular context evidence (38b5444c)
- perf(tabular): compact context selection reconciliation (70c49cb9)
- perf(tabular): reuse selection removal kernel (8141bc13)
- fix(tabular): keep context reconciliation private (00fb40ad)
- test(tabular): advance context view revision (8a25651a)
- fix(tabular): reconcile context-only row selection (f940c594)
- chore(verification): refresh tree virtual evidence (18ce5722)
- perf(tabular): unify virtual grid preflight (26100400)
- perf(tabular): derive tree context prefix (a259b0c3)
- perf(tabular): compact tree virtual context state (1bb41c98)
- fix(tabular): preserve tree virtual cell domains (935c997c)

## 0.16.0

### Changes

- fix(tabular): reject reentrant source resolution (e1f9a9f4)
- fix(tabular)!: enforce context-only group rows (905e4589)

## 0.15.2

### Changes

- fix(tabular): retain preflighted source records (4c82efb0)
- fix(tabular): contain limit accessor failures (e24caf4f)
- perf(tabular): reuse policy record snapshots (dd4cc3e8)
- fix(tabular): require own policy registrations (6aeff1c8)
- chore(tabular): refresh model implementation evidence (bdfa7958)
- fix(tabular): retain one model input snapshot (76229b76)
- test(tabular): cover model metadata read skew (51a1767c)
- fix(tabular): reject unsafe derived page ranges (beb0abf8)
- fix(verification): enforce Tabular evidence freshness (fccb2180)
- perf(tabular): retain unchanged column projections (8202c448)
- fix(tabular): preflight virtual projection ceilings (98bb461e)
- fix(tabular): preflight encoded cell ID length (24f33d2e)
- chore(tabular): converge verification artifacts (3b820c99)
- fix(tabular): guard safe-integer revision exhaustion (a3e0ee05)
- fix(tabular): bound virtual grid reconciliation (4c06d7e4)
- fix: resolve form and tabular runtime defects (931cc750)

## 0.15.1

### Changes

- refactor(tooling): enforce declared workspace boundaries (b234dbc8)
- refactor(build): share package compiler and reproducibility runners (f04f338d)

## 0.15.0

### Changes

- test(tabular): refresh virtual witness evidence (6c61c2db)
- test(tabular): align raw virtual surface witnesses (cb1a3908)
- test(tabular): refresh implementation evidence (d9eaf8d3)
- chore(virtual): complete surface migration delivery (084a9713)
- feat(tabular)!: align virtual surface geometry (635759b2)

## 0.14.2

### Changes

- fix(verification): keep reproducibility orchestration at root (89f20c08)
- refactor(verification): reuse prepared builds for reproducibility (57b47892)

## 0.14.1

### Changes

- feat(release): support independent package versions (a7f50440)

## 0.14.0

### Changes

- fix(runtime): complete publication before callbacks (974dd3f9)

## 0.13.1

### Changes

- No package-specific changes.

## 0.13.0

### Changes

- fix(tabular): canonicalize state and resource bounds (54465180)

## 0.12.0

### Changes

- fix(tooling): make verification cross-platform (90ffec27)
- test(chart): close release performance gates (b3a791be)

## 0.11.1

### Changes

- No package-specific changes.

## 0.11.0

### Changes

- build(packages): compact published JavaScript (19a4ba7)

## 0.10.0

### Changes

- No package-specific changes.

## 0.9.0

### Changes

- refactor(vue)!: make tabular sources controller-owned (003507b)

## 0.8.0

### Changes

- ci: aggregate release validation failures (4178272)
- docs: scope performance engineering rules (c542973)
- refactor(tabular): share core grid axis movement (0a72ac1)
- perf(virtual)!: add bounded measurement repair (65b5c5b)
- perf(tabular): retain source and profile indexes (67e5d1b)
- feat(core): add selection expression algebra (6a2311a)
- perf(packages): split optional consumer entrypoints (f3fe66e)
- perf(packages): standardize published source maps (75193b9)
- perf(tooling): accelerate workspace verification (9843c31)
- chore(tabular): refresh virtual verification evidence (51ed8b7)
- feat(tabular): add checkbox range selection (7127e60)
- refactor(hosts)!: aggregate Tabular host exports (9600493)
- feat(vue)!: bind tabular components to typed controllers (d4027e5)
- test(tabular): close release traceability (3480e10)
- perf(tabular): record convergence evidence (26fb234)
- feat(repo): integrate tabular release surface (75eb050)
- test(vue): prove raw tabular virtualization (4702d81)
- feat(tabular): add optional virtual adapters (5401db3)
- feat(tabular): add grid profile controllers (6859fbe)
- feat(tabular): preserve grouped access context (8f04853)
- test(tabular): record selection evidence (d4fca34)
- test(tabular): record column reconciliation evidence (c00cb16)
- test(tabular): close source protocol evidence (1864f88)
- test(tabular): record deterministic model evidence (1d0ac68)
- feat(tabular): add semantic data table foundation (d97429e)

## 0.7.0

- Initial package boundary and verification scaffold.
