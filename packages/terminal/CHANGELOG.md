# @sectile/terminal

## 0.19.0

### Changes

- feat(vue)!: scroll the slides of a carousel, several at a time (336b569f2)
- build(deps): update the pinned versions, TypeScript 7.1 and pnpm 12.31 (b8e861107)
- feat(vue)!: give one meaning one name and one highlight model (569e64fce)
- fix(terminal): export the action type of a timer from the root entry (1565652b4)
- feat(core)!: clear the value of a combobox once a person empties its text (aee71fefb)
- chore(verification): record the last findings of the review of Core (c76a43daf)
- fix(terminal)!: name the codes of the terminal and move as the page does (fe51c096a)
- chore(verification): record the controllers of dates and the corrections beside them (fe0ecedf8)
- feat(terminal)!: connect dates to the controllers of Temporal (fcca618f1)
- chore(verification): record the rules of text (b00bbc529)
- feat(terminal)!: move the caret of a text with the keys (29dcd2ac7)
- chore(verification): record the rules of reorder (05be56550)
- feat(terminal)!: take the steps of a reorder from Core (282002b3e)
- chore(verification): record the rules of the combobox and text input (b441f3c46)
- feat(terminal)!: read the combobox from the controller of Core (b20e8d7a8)
- chore(verification): record the rules of popups and switches (fa0c347e1)
- feat(terminal)!: read popups and switches from the controllers of Core (f1ac006b8)
- chore(verification): record the rules of menus (5154cfaf5)
- feat(terminal)!: read menus from the controller of Core (d59857c34)
- chore(verification): record the rules of changes, typed names and toasts (809b31f60)
- feat(terminal)!: read toasts, timers and typed names from Core (da5ac5023)
- feat(terminal)!: read codes and colors from the controllers of Core (0c2c49d31)
- fix(terminal)!: read numbers and quantities from the controllers of Core (6a30a328a)
- fix(terminal)!: read the range controls from the controllers of Core (b1d16c0e8)
- fix(terminal)!: connect carousels, tags inputs and editables to Core (1150a4ea4)
- fix(terminal)!: connect trees, grids and feeds to Core (db52a40ef)
- fix(terminal)!: connect the choice controls to Core (7c12ff740)
- chore(verification): record the rules for pages, sources and formats (38a451c21)
- feat(dom): show a number field in its format (c80f3b60e)
- feat(dom): connect data sources, page sources and loaded content (771e4d97d)
- fix(core): keep the item a longer typed name still matches (b0789a8f6)

## 0.18.1

### Changes

- fix(temporal): settle date-time picks and answer native form resets (59d5a56ae)

## 0.18.0

### Changes

- chore(deps): refresh the pinned minor and patch versions (dd377043d)
- feat(core): remove the last tag with Backspace in an empty tags input (3848ba33d)

## 0.17.0

### Changes

- feat(temporal): pick whole weeks and admit periods that overlap the bounds (a644594f0)
- fix(terminal): fold menu typeahead text without the host default locale (294f5f5c3)
- docs: describe each package with highlights and entry points (04a7f22d1)
- docs: give every README the same short layout (a872459e4)

## 0.16.0

### Changes

- style: use single quotes and drop statement semicolons (5a8efa3f5)
- refactor(terminal): give input and result owners complete subjects (45036aeb7)
- feat!: remove rating, stepper, and non-data form participation (1e04eec74)
- test(stepper): record the narrowed stepper option signatures (458512d6c)
- fix(stepper): keep DOM and Terminal steppers on manual activation (8daa084a1)
- fix(terminal): decide Escape from the proposed restored text (15752a592)
- fix(terminal): yield Escape when a field has only a moved caret (73933c81f)
- refactor(menu): resolve horizontal menu arrows in Core (d21b62c4e)
- refactor(fields): share draft Escape and blur settlement (f8adcc1af)

## 0.15.6

### Changes

- Update compatibility for @sectile/temporal.

## 0.15.5

### Changes

- build: refresh supported workspace dependencies (7970b8b6e)

## 0.15.4

### Changes

- Update compatibility for @sectile/core.

## 0.15.3

### Changes

- fix(packaging): preserve published dependency ranges (d1cb1a5a5)

## 0.15.2

### Changes

- fix(temporal): retain times in empty controlled date-time ranges (6b210ae5f)
- fix(temporal): isolate native segment handling and keep staged range values (fd7645067)
- fix(temporal): preserve staged editing through ownership changes (6f133a4e8)

## 0.15.1

### Changes

- fix: repair interaction delegation and balance continuous verification (03b35fe3b)

## 0.15.0

### Changes

- feat(packages): integrate headless improvements independently of styled UI (240190bf4)

## 0.14.9

### Changes

- refactor(terminal): group overlay choice and scalar support (e7b00a69)
- refactor(terminal): group Temporal host responsibilities (6382c766)
- refactor(terminal): separate text input foundations (8d94a581)

## 0.14.8

### Changes

- test(terminal): align popup nested completion (30e3c713)
- test(hosts): align nested facade completion (504f58e0)
- perf(terminal): isolate tty text filtering (be8f86a6)
- fix(runtime): complete adapter publication (d7c1c5e9)
- fix(terminal): drain proposal callbacks (25f473c4)
- fix(terminal): filter control text input (40b5b381)
- fix(terminal): restore untouched TTY flow state (b26b4791)
- fix(temporal): preserve active zero time segments (8b1c48ad)

## 0.14.7

### Changes

- perf(terminal): stop clipped text projection early (09123d9a)
- fix(terminal): measure fill text at assigned width (16a52db0)

## 0.14.6

### Changes

- fix(temporal): complete period picker behavior and bound year pages (abee0134)

## 0.14.5

### Changes

- fix(temporal): unify period picker value contracts (e26f481c)
- fix(temporal): preserve boundary calendar projections (6e28d1c0)

## 0.14.4

### Changes

- fix(terminal): preserve committed callback ownership and publication (26952788)

## 0.14.3

### Changes

- fix(choice): preserve explicitly cleared highlights (11336e71)
- fix(feed): preserve explicit null cursors across window updates (914a2849)
- fix(terminal): reuse measurements in stack-safe screen traversal (d60640ed)
- refactor(tooling): enforce declared workspace boundaries (b234dbc8)
- refactor(build): share package compiler and reproducibility runners (f04f338d)
- refactor(types): consolidate public declaration checks (1ade9204)
- fix(terminal): bound screen allocation before rendering (a7674f8c)
- fix(terminal): isolate TTY keypress decoder ownership (53d6dbfa)
- fix(menu): complete retained reopen focus handoff (13a834f9)
- fix(terminal): complete popup callback publication (1e7bd88c)
- fix(checked-controls): complete committed callback publication (bbd2a570)
- fix(layer-stack): drain cleanup after callback errors (7557e56f)
- fix(terminal): isolate screen writer row snapshots (e8d610bd)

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

- refactor(adapters): use semantic controllers (c90683b4)

## 0.12.0

### Changes

- fix(tooling): make verification cross-platform (90ffec27)
- test(chart): integrate release verification gates (3d793f0a)
- feat(identity)!: support numeric stable identities (bceed9af)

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

- fix(hosts)!: complete semantic runtime alignment (c0f4ed8)
- docs: scope performance engineering rules (c542973)
- refactor(terminal): use canonical core controllers (63b6db3)
- perf(packages): standardize published source maps (75193b9)
- refactor(core): enforce module DAG (5526b11)
- perf(tooling): accelerate workspace verification (9843c31)
- feat(form): extract renderer-neutral form package (9825324)
- fix(terminal): internalize Unicode cell layout (afe517a)
- feat(api): expose cascade list entry points (832dfa6)
- feat(adapters): add cascade list projections (cef18fc)
- feat(meter-group): add host adapters (b3fece5)
- feat(progress): add exact task progress (c37253d)
- feat(meter): add exact read-only meter (2c21052)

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

- feat(calendar): expose complete year-view composition (acd820f)
- refactor(calendar)!: project temporal dates across hosts (905447b)
- refactor(core)!: extract temporal semantics (f89c3e4)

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

## 0.1.0

### Minor Changes

- Publish the initial renderer-neutral core and DOM and terminal host adapters.

### Patch Changes

- Updated dependencies
  - @sectile/core@0.1.0
