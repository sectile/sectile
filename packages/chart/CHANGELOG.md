# @sectile/chart

## 0.23.0

### Changes

- feat(chart): compose a controller from the kinds a chart draws (88427ffb2)
- fix(chart): end a motion with the marks a chart has at rest (2ccb0d32d)
- build(deps): update the pinned versions, TypeScript 7.1 and pnpm 12.31 (b8e861107)
- feat(chart): give frames the spokes, slices and tiles on their way (399f43844)
- feat(chart): give moments a slot each on a categorical axis (a2c4457fd)
- chore(verification): record sizes, contracts and owners of chart motion (152c9cbe1)
- feat(chart): plan the motion between two projections (a4aa3a55e)
- fix(chart): draw the wicks of a candle in the color of its body (7bbb60773)
- chore(verification): record the last findings of the review of Core (c76a43daf)
- fix(chart): refuse with the error classes of Core (a8ada52ff)
- chore(verification): record the controllers of dates and the corrections beside them (fe0ecedf8)
- fix(chart)!: tell the view, the selection and the bars apart (473af0b02)

## 0.22.0

### Changes

- refactor!: spell the URL and ID acronyms in upper case in public names (a0d2a4c0f)

## 0.21.1

### Changes

- perf(chart): read layers and query a packed hierarchy without allocating (4a254e271)

## 0.21.0

### Changes

- chore(chart): raise the runtime footprint ceiling to 336,000 bytes (bcb34898d)
- feat(chart): expose each placed bar layer's category slot (7c88d947e)
- feat(chart): round automatic linear domains and ticks (a61a25b8b)
- docs: describe each package with highlights and entry points (04a7f22d1)
- docs: give every README the same short layout (a872459e4)

## 0.20.0

### Changes

- feat(chart): add a candlestick layer (B7) (604cec758)
- feat(chart): query line columns and axis bands (B1, B2) (b243af3eb)
- feat(chart): nest treemap children inside parent headers (B6) (e8b040123)
- test(chart): account for clock-aligned ticks in the package budget (a49fa142f)
- feat(chart): place temporal ticks on clock multiples (B5) (4a05a1fda)
- style: use single quotes and drop statement semicolons (5a8efa3f5)
- refactor(chart): give internal source files complete subjects (0d217ff34)

## 0.19.0

### Changes

- fix(chart): preserve exact no-ops within the package footprint budget (a4a96f2f2)
- test(chart): verify packed live navigation and trailing windows (6de03b095)
- fix(chart): harden gesture bounds and settlement after review (f22a16564)
- feat(chart): support declarative trailing axis windows (4f4bbb222)
- fix(chart): keep pointer gestures active across unchanged view updates (edcb57ab9)

## 0.18.0

### Changes

- test(verification): certify expanded chart and form package surfaces (a60812857)
- fix(chart): guard prepared replacements and enforce source ownership (71ff9ab13)
- feat(chart): add radar geometry and shared radial guides (3ee8734bb)
- feat(chart): add staged Sankey diagrams with packed ribbons (0320231a6)
- feat(chart): project weighted hierarchy as sunburst rings (6678b6d11)
- feat(chart): add weighted treemap layout and subtree navigation (3953c2043)
- feat(chart): encode exact scatter size as bubble area (17cbe3da3)
- feat(chart): render one composite mark per box summary (0ba96c24d)
- feat(chart): fill and query clipped range bands (30339d560)
- feat(chart): project step-after lines within each run (07159c055)
- feat(chart): preserve explicit gaps in ordered line runs (0e681991f)
- feat(chart): prepare waterfall balances before clipping (6ee96cc48)
- feat(chart): project and query temporal lane intervals (51c21e4ef)
- feat(chart): place a secondary y axis on the right (303e06c09)
- feat(chart): place grouped bars alongside stacks (bef51e084)
- feat(chart): stack signed bars by category and axis pair (ef29b11ec)
- refactor(chart): share ordered mixed renderer batches (8fe178460)
- refactor(chart): prepare definition data once before packing (f6c3ce343)
- test(verification): align checks with the released public APIs (8b3d34a01)

## 0.17.0

### Changes

- feat(chart): project candlesticks with stable source identities (659c04f5d)

## 0.16.3

### Changes

- Update compatibility for @sectile/core.

## 0.16.2

### Changes

- fix(packaging): preserve published dependency ranges (d1cb1a5a5)

## 0.16.1

### Changes

- fix: repair interaction delegation and balance continuous verification (03b35fe3b)

## 0.16.0

### Changes

- perf(chart): reuse validated projection captures and results (8c2b057ca)
- feat(packages): integrate headless improvements independently of styled UI (240190bf4)

## 0.15.7

### Changes

- fix(chart): retain accepted hit query coordinates (0ce28e20)
- fix(chart): reject nonfinite packed Float32 geometry (c2172e78)
- fix(chart): capture projection inputs before cache lookup (152fb824)

## 0.15.6

### Changes

- refactor(chart): group domain modules by responsibility (00b46a94)

## 0.15.5

### Changes

- fix(chart): bound raw model layer preflight (aec261ef)
- perf(chart): avoid initial delta dedup allocation (399dcf2d)
- perf(chart): skip initial delta fingerprints (d07ac33b)
- perf(chart): reuse retained selection owner (a24ae658)
- fix: resolve P2 runtime regressions (05dd838e)

## 0.15.4

### Changes

- chore: refresh verification inventories (9239b075)

## 0.15.3

### Changes

- perf(chart): bound radial projection sampling (55269ff3)
- fix(chart): capture selection fields once (624ffed1)
- fix(chart): capture datum fields once (2ea5f48c)
- fix(chart): stabilize singleton automatic domains (60843119)
- fix(chart): constrain extreme view transitions (8a09b5fa)
- perf(chart): bound hit-test candidate retention (86e95c0f)
- fix(chart): stabilize finite scale arithmetic (46d717bc)
- fix(chart): bound definition accessor traversal (5dc734e9)

## 0.15.2

### Changes

- refactor(tooling): enforce declared workspace boundaries (b234dbc8)
- refactor(build): share package compiler and reproducibility runners (f04f338d)
- refactor(types): consolidate public declaration checks (1ade9204)

## 0.15.1

### Changes

- fix(chart): allocate visible representative demand (78526ebc)
- fix(chart): surface projection failures (5853f84c)
- fix(chart): reconcile controlled domain ownership (48f989a4)
- fix(chart): reject raw patches on definitions (04380d31)

## 0.15.0

### Changes

- fix(verification): keep reproducibility orchestration at root (89f20c08)
- refactor(verification): reuse prepared builds for reproducibility (57b47892)
- refactor(verification): reuse package build artifacts (95deaf13)
- chore(verification): close chart audit gates (1e143db4)
- feat(chart): expose isolated projection clones (1b0c95a0)
- fix(chart): preflight model resource ceilings (a955399e)

## 0.14.1

### Changes

- feat(release): support independent package versions (a7f50440)

## 0.14.0

### Changes

- chore(verification): refresh generated evidence (4c1aa6ac)
- test(chart): register executable laws (d95cd260)
- fix(chart): harden controller runtime contracts (8536c5e1)

## 0.13.1

### Changes

- No package-specific changes.

## 0.13.0

### Changes

- No package-specific changes.

## 0.12.0

### Changes

- feat(chart)!: use profile-aware hit regions (dfa9b943)
- fix(tooling): make verification cross-platform (90ffec27)
- chore(chart): refresh package verification baselines (3d244928)
- test(chart): calibrate close performance evidence (4bf794a6)
- fix(chart): publish interaction snapshots (52cec6bf)
- chore(chart): wire public package contracts (70f28c32)
- feat(vue): compose chart controller ownership (fa35b948)
- feat(vue): declare chart composition (26ed00b0)
- feat(dom): translate chart navigation input (d29fdf2a)
- feat(dom): retain chart rendering resources (d6d860de)
- feat(chart): navigate immutable axis domains (9528182a)
- feat(chart): project declarative chart semantics (7e23d399)
- perf(chart): retain incremental layer owners (24627d39)
- feat(chart): define declarative chart contracts (ea11d9e7)
- test(chart): integrate release verification gates (3d793f0a)
- feat(vue): add reactive chart composition (2289b723)
- feat(chart): add indexed projection queries (963fb5d6)
- perf(chart): bound repeated projection work (ffa6d21d)
- feat(chart): compose revisioned chart controller (5478b392)
- feat(chart): define chart interaction algebra (c4310a46)
- feat(chart): project five packed chart profiles (dada6537)
- feat(chart): add bounded chart scales (7dc91a73)
- feat(chart): implement immutable model generations (828234e1)
- feat(identity)!: support numeric stable identities (bceed9af)
- feat(chart): establish package topology (8194706d)
