# @sectile/temporal

## 0.21.0

### Changes

- build(deps): update the pinned versions, TypeScript 7.1 and pnpm 12.31 (b8e861107)
- fix(temporal): refuse an event that is none in every date control (4228de9e2)
- chore(verification): record the controllers of dates and the corrections beside them (fe0ecedf8)
- feat(temporal)!: own the controllers of fields, calendars and pickers (61d482569)
- feat(form): settle typed text before a submission and explain a refusal (67d45d250)

## 0.20.0

### Changes

- feat(calendar): keep the requested day of a list in view (535ed3aed)
- feat(calendar): scroll through the years and months behind the title (e491016a2)
- feat(temporal): list the months around a date and the weeks of one month (10db27bba)
- test(temporal): cover the week picker's public types (87af8c9bf)
- fix(temporal): settle date-time picks and answer native form resets (59d5a56ae)
- fix(temporal): correct picker bounds, keyboard, focus and form behavior (7ac93abb5)

## 0.19.1

### Changes

- chore: record the week picker and overlay complexity and size budget (5a8e1a663)

## 0.19.0

### Changes

- feat(temporal): pick whole weeks and admit periods that overlap the bounds (a644594f0)
- docs: describe each package with highlights and entry points (04a7f22d1)
- docs: give every README the same short layout (a872459e4)

## 0.18.0

### Changes

- test(temporal): account for time range choices in the package budget (9120f3572)
- feat(temporal): choose both endpoints of a time range (B34) (5c74cffb3)
- test(temporal): account for lenient text in the package budget (763ee49a6)
- feat(temporal): read lenient date and time text (B33) (e818dbb03)
- feat(temporal): bound date-time calendars by the date-time limits (B35) (7639fb5fa)
- style: use single quotes and drop statement semicolons (5a8efa3f5)
- refactor(temporal): name field and picker files after their subpaths (a8bb08cfd)

## 0.17.1

### Changes

- test(verification): align checks with the released public APIs (8b3d34a01)
- test(temporal): account for calendar browsing in the package budget (db2c97acb)

## 0.17.0

### Changes

- feat(temporal): browse calendar periods by available date (1c588ace3)

## 0.16.2

### Changes

- Update compatibility for @sectile/core.

## 0.16.1

### Changes

- fix(packaging): preserve published dependency ranges (d1cb1a5a5)

## 0.16.0

### Changes

- perf(temporal): reuse effective bounds for date-time time choices (fc6f8ad59)
- chore(verification): record Temporal and Menu public artifacts (4dc35190b)
- fix(temporal): isolate native segment handling and keep staged range values (fd7645067)
- feat(vue): add optional date-time picker time choices (dfda2a6f4)
- feat(temporal): make month and year pickers editable (2aee903e8)
- feat(temporal): separate date editing from calendar presentation (eb7a54f5d)
- fix(temporal): preserve segments during field editing (f8bfee314)

## 0.15.1

### Changes

- fix: repair interaction delegation and balance continuous verification (03b35fe3b)

## 0.15.0

### Changes

- feat(packages): integrate headless improvements independently of styled UI (240190bf4)

## 0.14.10

### Changes

- fix(temporal): canonicalize policies and preserve safe time arithmetic (593b954b)

## 0.14.9

### Changes

- refactor(temporal): separate values fields and pickers (0917e5f6)

## 0.14.8

### Changes

- fix(temporal): preserve active zero time segments (8b1c48ad)

## 0.14.7

### Changes

- test(temporal): model calendar availability scan work (c12f40a6)
- fix(temporal): reject unsafe year page intervals (4bd13de0)

## 0.14.6

### Changes

- fix(temporal): preserve period picker Result boundaries (dfcc5880)

## 0.14.5

### Changes

- fix(temporal): complete period picker behavior and bound year pages (abee0134)

## 0.14.4

### Changes

- fix(temporal): unify period picker value contracts (e26f481c)
- fix(temporal): preserve boundary calendar projections (6e28d1c0)
- fix(temporal): enforce required range fields (43dae6b2)

## 0.14.3

### Changes

- refactor(tooling): enforce declared workspace boundaries (b234dbc8)
- refactor(build): share package compiler and reproducibility runners (f04f338d)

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

- No package-specific changes.

## 0.8.0

### Changes

- docs: scope performance engineering rules (c542973)
- refactor(temporal): reuse Core result primitives (21b7bce)
- perf(packages): standardize published source maps (75193b9)
- perf(tooling): accelerate workspace verification (9843c31)
- fix(temporal): canonicalize calendar values (86f01e9)

## 0.7.0

### Changes

- No package-specific changes.

## 0.6.0

### Changes

- fix(api): keep signature checks inside workspace boundary (15e5c85)
- feat(temporal): require explicit calendar reference dates (06fbb40)
- refactor(result)!: localize package error codes (ff18537)
- build(api): fingerprint every public package (5dee1c2)

## 0.5.0

### Changes

- refactor(calendar)!: move date semantics to temporal (fa9cf3d)
- refactor(core)!: extract temporal semantics (f89c3e4)
