# @sectile/virtual

## 0.17.0

### Changes

- feat(vue)!: name the props that hold IDs as templates write them (85c17fdcb)
- build(deps): update the pinned versions, TypeScript 7.1 and pnpm 12.31 (b8e861107)
- chore(verification): record the last findings of the review of Core (c76a43daf)
- fix(virtual)!: keep the state when a mutation changes nothing (a37367977)
- chore(verification): record the controllers of dates and the corrections beside them (fe0ecedf8)
- fix(virtual)!: place pinned tracks and items without extent (3fad372a8)

## 0.16.10

### Changes

- Update compatibility for @sectile/core.

## 0.16.9

### Changes

- perf(virtual): splice masonry lanes in place and break ties on a fixed grid (c96df6cbb)

## 0.16.8

### Changes

- chore(verification): record the evidence and baselines after the window and anchor fixes (dfbd11636)
- fix(dom): keep following no anchor across the mutations of an unsettled viewport (2bfd5b141)
- fix(virtual): end the pending correction when a mutation leaves no anchor to follow (61088c9c0)
- fix(virtual): keep the correction of consecutive patches when one of them removes the anchor (2d88dc3ed)
- fix(virtual): follow the physically upper neighbour of a replaced anchor in a reverse flow (85cd7feca)
- fix(virtual): keep the viewport at its offset when entries replace the active anchor (6b15a1a02)
- docs: describe each package with highlights and entry points (04a7f22d1)
- docs: give every README the same short layout (a872459e4)

## 0.16.7

### Changes

- style: use single quotes and drop statement semicolons (5a8efa3f5)
- refactor(virtual): name layout and index files after their subpaths (fa57f3c97)
- build: refresh workspace dependencies (b56dc4352)

## 0.16.6

### Changes

- fix(virtual): keep fast scroll and measurement recovery bounded (1d2ad8968)

## 0.16.5

### Changes

- test(verification): attest virtualization API and package changes (c1faa2ab4)
- fix(virtual): apply Grid and Masonry size policies atomically (7df75fd39)
- fix(virtual): invalidate measurements after cross-size changes (e7dd30384)
- fix(virtual): preserve typed partitioned track identities (6ced33ded)
- fix(virtual): preserve masonry lanes during measurement (60e0457b8)

## 0.16.4

### Changes

- build: refresh supported workspace dependencies (7970b8b6e)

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

- feat(packages): integrate headless improvements independently of styled UI (240190bf4)

## 0.15.6

### Changes

- fix(virtual): capture caller collections without retaining projections (993781c0)

## 0.15.5

### Changes

- refactor(virtual): group layout and index ownership (ba5c495b)

## 0.15.4

### Changes

- perf(virtual): restore sparse repair footprint headroom (21aed715)
- perf(virtual): trim sparse spatial repair allocations (5f413047)
- perf(virtual): reuse unchanged spatial items (408e1af4)
- perf(virtual): trim spatial endpoint guard (39218ce6)
- fix(virtual): reject overflowing spatial endpoints (89e79c8d)
- fix: resolve P2 runtime regressions (05dd838e)

## 0.15.3

### Changes

- chore: refresh verification inventories (9239b075)
- fix(virtual): refresh sparse spatial z-index metadata (94d35109)

## 0.15.2

### Changes

- fix(virtual): snapshot surface frame transforms (d49f633b)
- fix(virtual): retain unchanged measurement generations (ea059acd)
- fix(virtual): bound raw collection resolver work (e65a4eeb)
- perf(virtual): retain masonry packing on geometry changes (fa9074c7)
- perf(virtual): retain sparse regions on track append (7c05403a)
- perf(virtual): repair structural spatial updates (3a938214)
- perf(virtual): repair sparse spatial updates (19600c80)
- perf(virtual): avoid previous region materialization (7bd6f6ff)
- perf(virtual): retain tracks on region replacement (81b8f571)
- perf(virtual): bound sparse region validation (04356679)
- fix(virtual): capture measurement anchors once (2df7de43)
- fix(virtual): align masonry measurement repair (6b5c666b)
- fix(virtual): snapshot extent index inputs (b477ceff)
- fix(virtual): snapshot partitioned measurements (e0d1c8ee)
- fix(virtual): snapshot spatial items once (269cdbd8)
- perf(virtual): preflight spatial splice patches (4d9f15f5)
- fix(virtual): validate scroll target viewports (ec591500)
- perf(virtual): preflight trusted collection patches (5ec25420)
- fix(virtual): reject non-finite gap geometry (4026eaaa)
- fix(virtual): preserve safe track search midpoints (45b8c4d2)
- fix(virtual): reject non-finite extent aggregates (b8bcfe00)

## 0.15.1

### Changes

- refactor(tooling): enforce declared workspace boundaries (b234dbc8)
- refactor(build): share package compiler and reproducibility runners (f04f338d)
- refactor(types): consolidate public declaration checks (1ade9204)

## 0.15.0

### Changes

- chore(virtual): ratchet package footprint (712a9a00)
- chore(virtual): complete surface migration delivery (084a9713)
- feat(vue)!: rebuild virtual list contract (a714961e)
- feat(virtual): add collection projection owner (c17ec9e4)
- feat(virtual): add surface frame algebra (140f60a7)

## 0.14.2

### Changes

- fix(verification): keep reproducibility orchestration at root (89f20c08)
- refactor(verification): reuse prepared builds for reproducibility (57b47892)

## 0.14.1

### Changes

- feat(release): support independent package versions (a7f50440)

## 0.14.0

### Changes

- No package-specific changes.

## 0.13.1

### Changes

- No package-specific changes.

## 0.13.0

### Changes

- No package-specific changes.

## 0.12.0

### Changes

- fix(tooling): make verification cross-platform (90ffec27)
- test(chart): integrate release verification gates (3d793f0a)
- feat(identity)!: support numeric stable identities (bceed9af)

## 0.11.1

### Changes

- perf(virtual): reduce layout rebuild allocations (17b45f3)
- perf(virtual): streamline dense spatial patches (75c23c8)

## 0.11.0

### Changes

- perf(virtual): patch spatial geometry incrementally (387ac25)
- build(packages): compact published JavaScript (19a4ba7)
- perf(virtual): derive uniform masonry layouts (a19a062)
- perf(virtual): repair sparse collection updates (04e9142)
- feat(benchmark): add multi-layout benchmark lab (4a58d2a)

## 0.10.0

### Changes

- No package-specific changes.

## 0.9.0

### Changes

- No package-specific changes.

## 0.8.0

### Changes

- perf(virtual): optimize spatial measurement storage (08fd563)
- docs: scope performance engineering rules (c542973)
- perf(virtual): bound Vue projection work (b6cc7d6)
- refactor(virtual): reuse Core result primitives (a34c8e5)
- perf(virtual)!: add bounded measurement repair (65b5c5b)
- feat(core): add bounded geometry layout (c380773)
- perf(packages): split optional consumer entrypoints (f3fe66e)
- perf(packages): standardize published source maps (75193b9)
- perf(tooling): accelerate workspace verification (9843c31)
- feat(virtual): add partitioned track grid layout (06c3c99)
- feat(meter): add exact read-only meter (2c21052)
- perf(virtual): add incremental dense layout updates (d82b531)
- perf(virtual): share sparse extent tree operations (453c5f3)
- perf(virtual): optimize dynamic layout updates (eeb2e6d)
- docs: rebuild package theory and virtual guides (03e7966)

## 0.7.0

### Changes

- feat(virtual)!: version portable layout snapshots (cda114b)

## 0.6.0

### Changes

- fix(api): keep signature checks inside workspace boundary (15e5c85)
- feat(virtual): add portable layout snapshots (b6f3830)
- refactor(result)!: localize package error codes (ff18537)
- build(api): fingerprint every public package (5dee1c2)
- test(virtual): prove nonlinear layout laws (0e82196)
- feat(vue): project virtual layouts (7406222)

## 0.5.0

### Changes

- perf(virtual): bound masonry lane selection (77c97ec)
- perf(virtual): bulk-load the spatial index (9ef9dd5)
- perf(virtual): stream linear render extents (e09ada6)
- perf(virtual): keep large dynamic layouts on hot paths (e31b345)
- feat(virtual): add overlapping spatial layout (b1af9ba)
- feat(virtual): add adaptive masonry layout (c34bdce)
- feat(virtual): add sparse track-grid layout (db77688)
- feat(virtual)!: generalize linear layout semantics (262e9a4)
- refactor(core)!: extract virtualization engine (01b759f)
