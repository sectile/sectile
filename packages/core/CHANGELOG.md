# @sectile/core

## 0.22.0

### Changes

- feat(vue)!: scroll the slides of a carousel, several at a time (336b569f2)
- build(deps): update the pinned versions, TypeScript 7.1 and pnpm 12.31 (b8e861107)
- chore(verification): record the theme functions and their sizes (1a9b51f40)
- feat(core): measure the contrast of two colors (0ae437234)
- feat(vue)!: give one meaning one name and one highlight model (569e64fce)
- feat(dom)!: leave a menu in the page, and open popups from any element (73e897fff)
- feat(core)!: clear the value of a combobox once a person empties its text (aee71fefb)
- chore(verification): record the last findings of the review of Core (c76a43daf)
- fix(core)!: give each refusal one code and check each rule from every state (974fe897e)
- chore(verification): record the controllers of dates and the corrections beside them (fe0ecedf8)
- feat(core): share the controller of a value and its owner (22d66d755)
- chore(verification): record the rules of text (b00bbc529)
- feat(core)!: keep the text of a field and its owner in one place (b1301cbc0)
- chore(verification): record the rules of transfer (8a5ea49f4)
- feat(core)!: decide a move between two lists in one place (5a52614ae)
- chore(verification): record the rules of reorder (05be56550)
- feat(core)!: give every move in a list or tree one rule (a1e282b4c)
- chore(verification): record the rules of the combobox and text input (b441f3c46)
- feat(core)!: give the combobox one controller that knows its query (abd48d96c)
- chore(verification): record the rules of popups and switches (fa0c347e1)
- feat(core)!: give popups and switches one controller each (f6faa420b)
- chore(verification): record the rules of menus (5154cfaf5)
- feat(core)!: keep the place of a menu through every close (286f18fda)
- chore(verification): record the rules of changes, typed names and toasts (809b31f60)
- feat(core)!: tell every change once and in one order (f7035ad81)
- feat(core)!: keep codes without gaps and colors as they were chosen (eeb73d2c5)
- feat(core)!: give numbers, quantities and units one set of rules (27f62e1fe)
- feat(core)!: keep every range control on its range (f8c6b607f)
- chore(verification): record the rules of carousels, tags and editables (04b3fceb9)
- feat(core)!: turn slides, add tags and end an edit in one place (0005a0b01)
- feat(core)!: give trees, grids and feeds a step for their owner (c6ab0a7df)
- feat(core)!: decide every choice in one place (2aef34cd0)
- chore(verification): record the rules for pages, sources and formats (38a451c21)
- feat(core)!: own the pages of a list and the state of a source (c441186e3)
- feat(core): read and show the numbers of a field in a locale (37faac3bf)
- chore(verification): record the menu, spin button and overlay surfaces (2e792ba73)
- feat(menu): add checkable and radio items (8049f7e1c)
- fix(core): step a spin button from the typed text (968d71d8d)
- fix(core): keep the item a longer typed name still matches (b0789a8f6)
- feat(opus): whole text without motion, listbox content, reversed rulers (cc8fd0069)
- feat(toast): choose which toast leaves when all of them stay (01aed7b5f)
- fix(dom): let go of the elements of a finished connection (6d0d91eda)

## 0.21.0

### Changes

- feat(dom)!: decide what a popup does while its anchor cannot be seen (b61acd6d7)
- refactor(dom)!: give the swipe gesture its own module (a95ee932c)
- feat(core)!: add close reasons, hidden layers and focus leaving to the layer stack (63d02b943)
- fix(core): keep an anchored popup on the requested axis when shift can repair overflow (5b1c44f23)

## 0.20.0

### Changes

- feat(core): remove the last tag with Backspace in an empty tags input (3848ba33d)
- perf(core): expand trees and match text with less repeated work (dacaf92e7)

## 0.19.0

### Changes

- chore(verification): record the signatures and baselines after the review fixes (c0dfd0b0a)
- feat(core): export GridEdgeEvent from the grid control subpath (adf4a5ab6)
- chore(verification): classify the static grid edge events and the chart format module (52e6dd6f0)
- chore(verification): record the signatures and baselines after the locale and example fixes (a3cfe6154)
- fix(core): order unit dimension names by code unit, not the host locale (1a72f92af)
- feat(grid): move to the row and grid edges with Home, End, Ctrl+Home and Ctrl+End (2642aa1d9)
- fix(dom): render the tab index of a tree grid row disclosure on the server (4425ef8a7)
- chore(verification): record the signatures and baselines after the review rounds (3f645f5e9)
- feat(core): read Arabic-Indic digits in telephone text (8a4b76b56)
- chore(verification): record the tel-format and text field rename surfaces (fba7cc825)
- refactor(core): define the tel policies type once in Core (40dbd6c73)
- feat(core): add tel-format, opt-in South Korean telephone policies (c0fe06699)
- chore(core): classify the tel-text declaration change as minor (0e63aee19)
- chore(verification): regenerate the public signatures and the algorithm reuse record after the review fixes (f6e85ebb0)
- fix(core): accept the fullwidth separators that a Japanese IME types in telephone text (99c7189e8)
- feat(core): add tel-text, region-agnostic telephone text normalization (0b36ea58c)
- fix(core): compose a Hangul query whose only jamo is the last character after other text (2bada51fb)
- chore(tabular): record the policy inventories and the footprint budget (90aeec51f)
- chore(core): refresh the public signature record for the text matcher (3c422bd9e)
- fix(core): fold only combining diacritics in the text matcher (ea7a1ae23)
- feat(core): add a text matcher shared by every search surface (b8489bb94)
- docs: describe each package with highlights and entry points (04a7f22d1)
- docs: give every README the same short layout (a872459e4)

## 0.18.0

### Changes

- test(core): classify the carousel swipe API addition (25c1adc27)
- feat(carousel): resolve horizontal swipes in Core (B18) (da04d7e2c)
- test(core): admit and classify the owner event additions (74024dd13)
- refactor(opus): let the tree select owner open on typing (B41) (0ae98cc55)
- feat(tree-select): open the popup on a typed query (B41) (917f5c621)
- feat(tags-input): add delimited pastes as tags (B40) (6c34bb7e5)
- feat(pin-input): fill cells from a paste (B39) (53e156470)
- feat(transfer): move every movable item at once (B44) (07a37953e)
- test: refresh source evidence after the quote and semicolon style change (a55a2690f)
- style: use single quotes and drop statement semicolons (5a8efa3f5)
- refactor(core): add role suffixes to internal source file names (f598ab043)
- feat!: remove rating, stepper, and non-data form participation (1e04eec74)
- test(core): load the JSON tests from the verification build (f0341e5ec)
- test(verification): record native top-layer package measurements (2ffea13c8)
- test(core): classify the horizontal menu arrow API addition (27e81b46b)
- refactor(menu): resolve horizontal menu arrows in Core (d21b62c4e)

## 0.17.0

### Changes

- test(core): admit the measured atomic reorder footprint (81fce1212)
- feat(reorder)!: move selected items in a single batch (8124da8db)

## 0.16.1

### Changes

- chore(verification): record Temporal and Menu public artifacts (4dc35190b)
- fix(temporal): preserve staged editing through ownership changes (6f133a4e8)
- fix(menu): preserve pointer focus and dismiss one level (cf935a800)

## 0.16.0

### Changes

- fix(inputs): reject decimal coercion and reset native IME source per witness (16a1a652d)
- test(browser): exercise public packed inputs and scope timing evidence (7b48a637d)
- fix(verification): align deferred composition contracts and native source lifetime (04bfe4b9f)
- feat(inputs): complete numeric intents and native editing ownership (2a0d46d0a)
- fix: repair interaction delegation and balance continuous verification (03b35fe3b)

## 0.15.0

### Changes

- perf(core): preserve the packed query conversion boundary (d6c2e0f59)
- perf(core): avoid transient nearest-query search objects (ea1b4a62f)
- fix(core): restore layout checks for transfer and tree-select (a7e40363d)
- feat(packages): integrate headless improvements independently of styled UI (240190bf4)

## 0.14.8

### Changes

- fix(core): preserve range preflight rejection order (7ae54676)
- fix(core): capture metric query coordinates once (40fe58ea)
- fix(core): canonicalize move patches before validation (1da76e41)
- fix(core): retain accepted range construction inputs (8f9575f2)

## 0.14.7

### Changes

- fix(core): fence nested facade publication (43b56075)
- fix(core): bound index span construction inputs (ae422996)
- fix(core): capture metric index inputs once (4696655a)
- fix(core): bound tree construction prefixes (026f72d9)
- fix(core): bound grid construction prefixes (eb3536ae)
- fix(core): capture text canonicalization fields once (d649e75d)
- fix(core): support sibling layer ancestry (b64a6429)
- chore(verification): classify adapter publication API (8983b830)
- fix(runtime): complete adapter publication (d7c1c5e9)
- fix(core): drain notifier cohorts (32af573f)
- fix(core): capture reorder event fields once (a792d5da)

## 0.14.6

### Changes

- fix(core): bound sequence ID validation (9849b38d)

## 0.14.5

### Changes

- fix(core): snapshot geometry factory scalars (09940938)
- fix(core): reject non-finite derived rectangles (08fa2570)

## 0.14.4

### Changes

- fix(core): enforce sequence limits and reuse layer validation (b80e23b2)

## 0.14.3

### Changes

- fix(core): reject oversized layer stacks before materialization (09883447)
- fix(choice): preserve explicitly cleared highlights (11336e71)
- fix(feed): preserve explicit null cursors across window updates (914a2849)
- fix(core): avoid repeated Toast state validation (72706b9b)
- fix(core): preserve resource ceilings in derived sequences (ab2168d0)
- fix(tooling): complete Core verification ownership migration (50f0774e)
- refactor(tooling): enforce declared workspace boundaries (b234dbc8)
- refactor(build): share package compiler and reproducibility runners (f04f338d)
- refactor(types): consolidate public declaration checks (1ade9204)
- fix(core): release facade subscribers after disconnect errors (93cd9ef6)
- fix(terminal): complete popup callback publication (1e7bd88c)

## 0.14.2

### Changes

- fix(verification): keep reproducibility orchestration at root (89f20c08)
- refactor(verification): reuse prepared builds for reproducibility (57b47892)
- refactor(verification): reuse package build artifacts (95deaf13)

## 0.14.1

### Changes

- No package-specific changes.

## 0.14.0

### Changes

- chore(verification): refresh generated evidence (4c1aa6ac)
- feat(core): order host publication phases (93f8e63c)
- perf(core): specialize packed 2d radius queries (c123f870)

## 0.13.1

### Changes

- No package-specific changes.

## 0.13.0

### Changes

- refactor(adapters): use semantic controllers (c90683b4)

## 0.12.0

### Changes

- fix(tooling): make verification cross-platform (90ffec27)
- perf(core): restore small sequence patch fast path (5365f53c)
- test(chart): calibrate close performance evidence (4bf794a6)
- test(chart): close release performance gates (b3a791be)
- test(chart): integrate release verification gates (3d793f0a)
- feat(identity)!: support numeric stable identities (bceed9af)

## 0.11.1

### Changes

- No package-specific changes.

## 0.11.0

### Changes

- build(packages): compact published JavaScript (19a4ba7)
- perf(virtual): retain keyed domains across Vue updates (9771ce8)

## 0.10.0

### Changes

- No package-specific changes.

## 0.9.0

### Changes

- fix(positioning)!: keep anchored overlays visible (09923c0)

## 0.8.0

### Changes

- ci: aggregate release validation failures (4178272)
- test: cover performance alignment regressions (74de555)
- fix(core): restore foundation dependency direction (61c9fe1)
- docs: scope performance engineering rules (c542973)
- refactor(vue)!: delegate semantic reconciliation (6e78f58)
- refactor(dom): use canonical core controllers (50b22d0)
- feat(core): add canonical component controllers (c7e3ad3)
- refactor(tabular): share core grid axis movement (0a72ac1)
- feat(core): expose focused foundation primitives (873bf82)
- perf(core): retain text and reorder proofs (c3bff1a)
- perf(core): reuse retained composite indexes (8d201ef)
- perf(core): stabilize facade method wrappers (9de9e3c)
- perf(core): add canonical provenance fast paths (e7d78e1)
- feat(core): add zero-dependency color algebra (f9730c8)
- feat(core): add bounded geometry layout (c380773)
- feat(core): add deterministic metric index (a2c8a7b)
- feat(core): add selection expression algebra (6a2311a)
- feat(core): add exact ratio and span algebra (8d09de4)
- perf(core): optimize foundational structures (e3b96f6)
- perf(packages): standardize published source maps (75193b9)
- refactor(core): enforce module DAG (5526b11)
- perf(tooling): accelerate workspace verification (9843c31)
- feat(form): extract renderer-neutral form package (9825324)
- chore(core): classify destroyed connection contract (e4e2595)
- fix(core): make adapter lifecycles reentrant-safe (b3c515f)
- feat(api): expose cascade list entry points (832dfa6)
- feat(adapters): add cascade list projections (cef18fc)
- feat(core): expose generic selection state (5d65293)
- feat(core): add shared cascade list model (0c34df9)
- feat(core): add exact meter group partitions (16f282c)
- feat(progress): add exact task progress (c37253d)
- feat(meter): add exact read-only meter (2c21052)
- feat(core): add exact scalar foundation (44545d1)
- perf(core): apply sequence patches incrementally (6f8313c)
- fix(toast): preserve controlled runtime state (2dfef60)

## 0.7.0

### Changes

- feat(virtual)!: version portable layout snapshots (cda114b)

## 0.6.0

### Changes

- fix(api): keep signature checks inside workspace boundary (15e5c85)
- refactor(result)!: localize package error codes (ff18537)
- build(api): fingerprint every public package (5dee1c2)

## 0.5.0

### Changes

- refactor(calendar)!: move date semantics to temporal (fa9cf3d)
- feat(virtual): add sparse track-grid layout (db77688)
- refactor(core)!: extract virtualization engine (01b759f)
- refactor(core)!: extract temporal semantics (f89c3e4)
- perf(core): optimize virtual measurement batches (0bf0550)
- build(core): use package exports in virtualization benchmark (374b4eb)
- feat(core): add dynamic virtual layout semantics (2c23413)
- feat(core)!: publish incremental sequence patches (572b68b)
- feat(core): add persistent extent index (72473fb)
- build(core): classify semantic API changes (88bf4a7)
- feat(core): publish host adapter authoring contract (ac66f5a)
- build(core): enforce internal import boundaries (9351b2c)

## 0.4.0

### Changes

- feat(form)!: harden Vue form contracts (7828c74)
- feat(vue): support unmounting closed popups (5e3ee14)
- fix(verification): suppress successful stage logs (350a390)
- fix(vue): expose camelCase event listeners (eb95454)
- feat(vue): support deferred portal targets (d07571b)
- docs(vue): define adopted element contract (9582873)
- fix(vue): preserve adopted slot element structure (e3ca4ba)
- docs: define runtime host and verification contracts (8adf47e)
- test(property): shrink cross-host parity failures (67f0bd4)
- refactor(runtime): harden text and terminal lifecycles (8031b73)
- test(verification): require vue projection evidence (77cca90)
- fix(vue): reconcile dynamic collection domains (ef33ef3)
- feat(errors): close public failure codes (952e8cb)
- refactor(runtime): centralize host controller lifecycle (1c5dafe)
- fix(vue): enforce focus and ownership contracts (05bb0fc)
- fix(selection): reconcile collection policy across hosts (be137fb)
- fix(release): make verification clean and interactive (bc4fe61)

## 0.3.0

### Changes

- docs(api): replace reference tables with definition lists (6afb424)
- feat(drawer): add cross-host drawer primitive (e4a3f45)
- fix(docs): constrain host select popup (76312c9)
- feat(popup): unify outside interaction handling (b1f97ed)
- fix(dialog): prevent documentation modal lockup (66b1b9b)
- fix(verification): run workspace checks sequentially (815c7f8)
- feat(popup): complete modal, select, and toast behavior (f191464)
- feat(vue): promote package to public release (1303f4b)
- fix(release): avoid expected failure annotations (2985c30)

## 0.2.1

### Changes

- fix(release): validate built package artifacts (ff75428)
- fix(release): gate deployment on clean verification (7715121)

## 0.2.0

### Changes

- fix(release): allow fast-forward local main (f970e39)
- fix(release): correct repository and Node targets (b1e2294)
- feat(coordination)!: integrate host coordination primitives (b741804)
- docs(vue): sync generated API references (690b7c0)
- feat(core)!: add coordination primitives (cc94b34)
- docs(vue): document host provider defaults (34a0844)
- feat(vue): add host provider defaults (5e7d0cc)
- feat(dom): support RTL host direction (cbd32f7)
- docs(form): document root validation contracts (b47d8b9)
- feat(form)!: centralize validation lifecycle (599be73)
- feat(vue): export prop and event handler types (db24deb)
- feat(terminal): export callback function types (ab613c5)
- feat(dom): export callback function types (ee9b7dd)
- feat(core): export callback function types (b8055e0)
- docs(catalog): sync form and stepper contracts (8f6cd93)
- feat(stepper): export navigation actions (4954eb0)
- feat(form)!: manage submission lifecycle (0dea57d)
- feat(stepper): add previous and next actions (2a1b87c)
- refactor(accordion)!: remove deprecated policies option (818cc26)
- fix(text): preserve controlled IME composition (873dca7)
- fix(docs): unify temporal component styling (9eaa899)
- fix(docs): refine quantity field examples (63559f4)
- fix(dom): restore invalid numeric drafts on blur (6e1b48f)
- chore(docs): remove behavior and design tests (8f16004)
- refactor(docs): unify interactive component demos (2b773e8)
- refactor(docs): reuse Sectile controls in docs chrome (1842c76)
- feat(docs): render exact formatted example sources (4e336c8)
- feat(docs): generate complete component references (8f242d6)
- feat(tree-view): simplify selection and expansion state (89c732c)
- fix(vue): constrain window splitter panes (20955d4)
- fix(vue): stabilize reactive form fields (7edbb9c)
- fix(vue): preserve combobox IME composition (3cb6d49)
- fix(vue): make pin input OTP behavior opt in (b992746)
- fix(dom): preserve controlled pin input progression (8a770c7)
- chore(core): refresh form verification baselines (1a85adc)
- fix(vue): harden form control participation (0b0a469)
- fix(docs): sync text modifier examples (5975f9d)
- docs(form): add production form examples (4311844)
- feat(vue): support text model modifiers (99efa2e)
- feat(vue): integrate compound form controls (a8ba10c)
- feat(vue): integrate form value controls (010de3c)
- feat(vue): add form control participation (f539c8e)
- feat(dom): expose structured form submissions (8817317)
- feat(core): add structured form values (67da868)
- fix(verification): cover generated form contracts (cc8d663)
- feat(docs): document cross-host form coordination (0bd6a87)
- feat(terminal): add form coordination adapter (cbc3b84)
- feat(vue): add compound form coordination (13cd421)
- feat(dom): coordinate native forms (c9294b8)
- feat(core): add form coordination state machine (42f8147)
- chore(workstream): isolate local task state (206f3d1)
- docs(core): add executable component examples (ba2e891)
- refactor(core)!: split throwing and result constructors (ddb1499)
- fix(terminal): align temporal range scenarios (8aa9c7f)
- fix(terminal): clarify stepper and temporal interactions (1ec22da)
- fix(fields): recover temporal segment adjustments (b1ff64d)
- fix(docs): render terminal tabs as boxed panels (a4fd674)
- refactor(docs): consolidate anatomy into parts contracts (9f065a7)
- refactor(docs): simplify DOM example queries (fdcae3e)
- fix(pickers): stabilize year pages and current year state (0be4512)
- feat(terminal): complete interactive component examples (0356eaa)
- docs(navigation): simplify component entry points (16c643c)
- fix(pickers): align period picker state and navigation (0235217)
- docs(pickers): document period picker family (9924e64)
- feat(pickers): add period picker family (c2a3b40)
- docs(anatomy): align interactive inspection previews (e571e7e)
- docs(examples): replace generic component demos (a58cdbe)
- fix(controls): stabilize slider and spin interactions (f99fcc7)
- fix(calendar): reconnect cells after paging (7d6843d)
- fix(fields): support native temporal controls (c200bdf)
- fix(docs): require Vue code for every component example (734fcc9)
- docs(anatomy): stabilize menu preview layout (4e06be0)
- docs(examples): refine menu and dialog demonstrations (996a75c)
- docs(components): remove standalone secondary state examples (e9827ea)
- docs(navigation): regroup component sidebar (5b5c512)
- chore(playgrounds): remove standalone demo apps (71ff742)
- docs(packages): expand host integration guides (bc0ed2e)
- docs(ui): unify interactive previews and anatomy (868d52b)
- docs(components): generate complete component references (1d230eb)
- feat(terminal): add screen rendering primitives (8b6bdb2)
- fix(vue): restore client interaction behavior (32ec085)
- fix(vue): preserve composed part contracts (bb6c21b)
- fix(dom): expose composed parts and menu levels (ecbecc2)
- docs: expand interactive component catalog (497dcba)
- feat(playground): refine terminal component demos (c35476f)
- fix(terminal): align hierarchical menu keyboard navigation (72f3cb7)
- docs(checkbox): add complete interactive examples (539a154)
- docs: refine end-user documentation (efa20df)
- docs: add end-user documentation site (3d9c03e)
- feat(date-pickers): add week and year views (57f42d2)
- feat(color-picker): add model-aware visual controls (a15bad2)
- fix(vue): restore date-time picker calendars (45b524d)
- feat(overlays): add collision-aware floating positioning (b41ee19)
- chore: ignore local pnpm store (e13194c)
- fix(vue): consume semantics through DOM adapters (987ab09)
- feat(components): add color picker across hosts (d394951)
- feat(components): add cascade select across hosts (0d06b7a)
- feat(components): add timer across hosts (ee7582e)
- feat(components): add toast across hosts (b163e18)
- feat(components): add time range field across hosts (32150dc)
- feat(components): add date range field across hosts (8724d6f)
- feat(components): add editable across hosts (4d97c75)
- feat(components): add navigation menu across hosts (1d46c88)
- feat(components): add popover across hosts (7aa0cb4)
- feat(components): add toggle group across hosts (bac2f76)
- feat(playgrounds): expand Vue pagination examples (08434d4)
- feat(playgrounds): add complete DOM and Vue examples (53d5749)
- feat(vue): add complete headless component adapters (910df31)
- feat(dom): expose framework-ready component projections (5558250)
- feat(checkbox)!: align framework API with native hosts (2dc8fab)
- feat(vue): add headless checkbox package and playground (d002976)
- feat(dom): expose declarative checkbox projections (15373ee)
- fix(ci): omit empty directories from repository tree (18dca87)

## Unreleased

### Minor Changes

- Add generation-bound Form validation and submission results.
- Add finite collection-window, nested layer-stack, and identity-based sequence/tree reorder theories.
- Refactor Feed window synchronization onto the shared revision and request-generation contract.
- Require pending Feed replacements and Form submission completions to return their originating generation token.
- Add DOM, terminal, and Vue reorder hosts, document-scoped popup ownership, terminal layer scopes, and host-input evidence ratchets.

## 0.1.0

### Minor Changes

- Publish the initial renderer-neutral core and DOM and terminal host adapters.
