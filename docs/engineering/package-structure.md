# Package responsibility boundaries

The package-structure gate checks the ten published product packages without
changing their public API or runtime ownership. The role policy lives in
`verification/package-structure/manifest.json`. Every source module has an
explicit owner role and a kind: owner, composition facade, or reference.
Related implementation belongs to its responsibility, not a repository-wide
`shared` directory. A publicly exported primitive may still be a lower-level
owner; being public alone does not make a dependency an architectural violation.

## Commands

Run `pnpm check:package-structure` for source and runtime verification. It reads
the actual package production configurations, resolves each package's declared
`@sectile/tooling/build` binary, runs it in the existing workspace dependency
order, and analyzes the JavaScript produced by those builds. It verifies that
the package build command is the shared `sectile-build production` operation;
unrecognized build hooks or commands require explicit orchestration support.
It checks the exact production input/output set and rejects inputs or policy
that change during the run. It does not accept a stale `dist` directory or a
separate TypeScript eraser as production evidence. The command builds product
packages only, not the documentation site, and does not run product test suites.

For an inexpensive source diagnostic, run
`node scripts/check-package-structure.mjs --source-only`. Its output explicitly
states that runtime was not checked. This mode is not complete acceptance for a
migration. The full check is registered as verification unit `package-structure`;
source, package configuration, graph tooling and policy changes select it in the
affected verification plan. Unrelated release-tool tests do not force this build.

The existing `check:module-dag` and `check:boundaries` remain separate required
checks. Core and this gate share the AST import collector and graph utilities.
Core retains its established static-edge report and stricter layer policy.
Workspace path confinement reuses the existing workspace-boundary owner.

## What is checked

Source edges include type imports, inline mixed imports, re-exports, type-query
imports, side-effect imports and literal dynamic imports. Runtime edges come
from actual emitted JavaScript, including empty imports/re-exports that still
cause module evaluation. Dynamic import cycles are conservatively included in
the runtime dependency policy; a cycle report is not a claim of an initialization
crash. Parsing does not execute product code.

The collector supports the packages' explicit ESM module and export conventions.
A `declare module` augmentation inside a module is a type edge to the module it
augments. Computed dynamic imports, CommonJS require/import-equals, ambient
module declarations outside a module, unsupported file/conditional export forms,
aliases, unresolved paths and undeclared dependencies are errors, not silently
omitted edges.

Opus is the one bundled package: Vite builds it from `.vue` single-file
components and TypeScript. Its source graph includes each component's
TypeScript script blocks and resolves the extensionless specifiers its bundler
accepts (`./module`, `./folder/index`, `./Component.vue`). A stylesheet import
is checked to exist and adds no module edge. The runtime graph skips Opus,
because Vite chunks its output rather than emitting one module per source; the
source graph and the consumer-bundle gate own its structure.
Source references must stay in their package or use a declared public export.
Development-only dependencies cannot satisfy an emitted runtime import.

Source file names follow `docs/engineering/naming.md`. The check reads the role
list in `verification/package-structure/file-names.json` and fails on any file
that breaks a naming rule; the policy records no exceptions.

Role directions apply independently of filesystem visibility. Lower owners
cannot import a higher composition facade merely because its file is convenient.
Both source and runtime graphs report strongly connected components. A source
cycle wholly inside one owner may describe valid recursive contracts; a
cross-role cycle needs explicit remediation. Runtime cycles are governed by exact
component edge sets, even if every individual edge has an allowed role direction.

## Package ownership map

The policy records the structural decision for each package. `keep` preserves
an established layout, `regroup` colocates existing owners, and `extract`
separates responsibilities previously combined in one implementation. These
values describe the migration strategy rather than a pending-work status.

| Package | Strategy | Primary owners |
|---|---|---|
| Core | keep | Existing foundation, kernel, structures, state, editing and runtime layers; focused public owners |
| Form | extract | Path/value construction, state contracts, private storage, queries, projections and transitions |
| Chart | extract | Model/storage, definition, layout, projection/query and interaction |
| Virtual | regroup | Indexes, shared track contracts, layout families and collection projection |
| Tabular | regroup | Model slices, source/query generations and table/grid profiles; optional Virtual composition |
| Temporal | regroup | Date/time values, field editing, calendar and picker composition |
| DOM | extract | Browser connections, measurement, event translation and resource ownership within named families |
| Terminal | regroup | Input translation, cell rendering, Temporal adapters and shared control support |
| Vue | extract | Form, Temporal, Tabular, Virtual, overlay, presence and native-input composition |
| Opus | keep | Utilities, styles, shared component foundation, component families, the public library facades and the Vue, Vite and Nuxt integrations |

Core retains its existing verified layers and public foundational modules.
The separate Core DAG gate continues to enforce their directions. Compact
single-feature owners and established public facades remain where they provide
an actual responsibility or public-export boundary; directory depth is not a
package-wide quota.

## Migration debt

The migration baseline is `dc6a84e58aeaed00b8af89e971723ecb20157b15`.
The selected migrations have removed the recorded exceptions, including the
Vue Form back-references. The current policy has an empty exception list, and
the completed migration checks report no source or emitted-runtime cycles
across the nine packages.

Opus joined without exceptions. Its shared component helpers resolved public
component names through the library facade, which made a type cycle through
every family. The names now resolve through the `PublicLibrary` interface in
`component.contracts.ts`, whose `library` property the root entry adds by
declaration merging, so no owner imports a facade. The property keeps each
component type lazy; extending a mapped type of the whole library instead made
TypeScript 5.9 report circular component types in a Nuxt consumer. Four family barrels that only fed their
public subpath were folded into it, and the remaining family implementations
behind a subpath of the same name take the `runtime` role.

Any future debt record must identify the exact edge or component, its owner,
reason and remediation Work Item. A successful check with such records reports
`passed-with-recorded-debt`. New edges, enlarged cyclic components and stale
exceptions fail validation. There is no automatic learn/update-exceptions mode;
fixing an owner removes its matching record in the same coherent change.

A structural graph pass establishes dependency properties. Runtime, public
consumer, lifecycle and package-delivery acceptance remain separate checks.
Local validation does not imply main integration or a published release.

## DOM Chart ownership

The existing `@sectile/dom/chart` entrypoint explicitly re-exports its public
contracts and factories. Its private implementation is colocated under
`packages/dom/src/internal/chart/`:

```text
chart/
  chart.contracts.ts
  navigation-options.ts
  chart.result.ts
  create.ts
  chart-features.ts
  chart.connection.ts
  chart.navigation.ts
  overlay.ts
  overlay-svg.ts
  guides.ts
  renderers/
    create-renderer.ts
    canvas2d.ts
    webgl2.ts
```

Contracts contain only types. Navigation option normalization and construction
errors are lower-level operations shared by creation and reconfiguration.
`chart-features.ts` holds the default renderer, the guides and the navigation as
values that a page adds to a chart; a connection reads them from there and
imports none of the three itself. `create.ts` constructs connections, with every
feature or with those it is given, and `renderers/create-renderer.ts` selects the
renderer. Navigation imports normalization directly, not the public composition entrypoint. The common error
constructor in `chart.result.ts` preserves the same construction result contract
without depending on renderer or connection initialization.

Connection IDs and host resources remain under one connection owner. Renderer
classes and their GPU resources retain their original owners. The refactor
changes locations and import directions, not event handling, rendering,
validation rules or resource lifetimes. WI-002 removes the DOM Chart cycle and
its exact migration records without expanding allowed role directions.

## DOM Temporal ownership

The fifteen existing `@sectile/dom/temporal/*` public subpaths keep their keys
and exported names while their implementations are colocated under
`packages/dom/src/temporal/`:

```text
temporal/
  calendar.ts
  date-field.ts
  date-range-field.ts
  date-time-field.ts
  time-field.ts
  time-range-field.ts
  date-picker.ts
  date-range-picker.ts
  date-time-picker.ts
  date-time-range-picker.ts
  range-calendar.ts
  month-picker.ts
  month-range-picker.ts
  year-picker.ts
  year-range-picker.ts
  internal/
    temporal.result.ts
    reference-date.ts
    input-kinds.ts        # what an input of a date or a time says about itself
    segment-input.ts      # one input over the controller of a field
    range-field.ts        # two inputs over the controller of a range
    calendar-grid.ts      # the cells, keys and focus of every calendar
    picker-popup.ts       # the popup around a grid
    picker-fields.ts      # the inputs of a picker
    picker-controller.ts  # what a page knows of a picker beside its rules
    date-pickers.ts       # the pickers of one date or a range of dates
```

The controllers of fields, calendars and pickers belong to `@sectile/temporal`:
its state, its keys by meaning and what each cell is. The internal layer of the
DOM translates the events of a browser into them, writes attributes, moves the
focus and captures the date of the browser. Every calendar, with or without a
popup, is one grid class, and every input of a date or a time one connection
over the shared text input of `text/field-input.ts`. The kinds of period differ
in Temporal alone, so the DOM has no second adapter for months and years.

A grid keeps the elements of its cells in one weak map, writes only the cells
that a step changes, and lets go of its listeners in `disconnect`. The DOM root
remains isolated from the optional Temporal runtime unless a Temporal subpath is
imported, and a calendar without a popup brings no overlay code.

## DOM Form ownership

The optional `@sectile/dom/form` subpath is delivered directly from the Form
connection family rather than a second runtime facade:

```text
form/
  form.contracts.ts  # public host contracts and defineFormSubmission
  participants.ts    # native value/name/target/document-order projection
  validation.ts      # native/schema issue and summary translation
  submission.ts      # FormData, submitter and managed-submission helpers
  form.ts            # one state, subscription and browser-resource owner
```

The lower owners do not import connection orchestration. They translate bounded
browser values and host metadata only; portable field, issue, validation,
submission and path transitions remain in `@sectile/form`. `form.ts`
continues to call the canonical Form state machine and re-exports the unchanged
DOM Form public contracts.

The connection remains the sole owner of participant/current/baseline maps, the
reverse target `WeakMap`, handled-event `WeakSet`, selector channels, validation
`AbortController`, native-resume token, pending reinitializations and the six
form-root listeners. External participant-root listeners keep the same
participant disposer lifetime. Splitting pure host helpers does not add an
observer, timer, listener registry, cache or alternate submission authority.

Existing work bounds are retained: initial participant setup scans supplied
owners and sorts only final unique participants, delegated event routing walks
only target ancestry, subscription creation/disposal remains expected constant
work, and notification dispatch visits only the affected channels except the
explicit reset/reinitialize all-channel cases.

## DOM Tabular ownership

The supported `@sectile/dom/tabular` aggregate retains its public names and
package export target. Its existing `src/tabular.ts` facade exposes three host
profiles grouped under `src/tabular/`:

```text
tabular/
  data-table.ts
  data-grid.ts
  data-tree-grid.ts
  tabular.contracts.ts
  tabular.result.ts
  projection.ts
  bindings/
    scope.ts
    query-controls.ts
    columns.ts
    editor.ts
    selection.ts
  grid/
    data-grid.attributes.ts
    data-grid.contracts.ts
    data-grid.connection.ts
```

Common contracts sit below host results, header projection and control bindings.
The binding scope owns connection-local event disposal; column sizing, editor
capture and selection controls use only the lower support they require. Grid
contracts are shared below the Grid/TreeGrid connection and their construction
adapters. None of these lower owners imports a profile constructor or the public
aggregate. The dependency gate checks type references as well as runtime edges.

`DOMDataTable` and `DOMTabularGrid` keep their existing registration, projection,
header and sparse-cell indexes and generation identities. They remain the sole
owners of their command subscription, pending reveal requests and connection
cleanup. `BindingScope` and `ColumnSizeStore` each have one definition; grouping
their code does not create another registry or allocate an index per call.

Portable navigation, selection and editing transitions remain in the Tabular
profile controllers. DOM captures native editor and control input and projects
the accepted state into attributes, focus and browser effects. Construction still
owns and disposes the controllers it creates; externally supplied controllers
retain their existing caller-owned lifetime. The optional aggregate and DOM root
keep their existing dependency isolation, including the Virtual-free host profiles.

## DOM overlay infrastructure ownership

Public overlay entrypoints stay at their existing `src/*.ts` paths. Shared browser
infrastructure is grouped below them under `src/overlay/`:

```text
overlay/
  layer/
    manager.ts      # document-scoped layer stack and descendant closure
    binding.ts      # per-surface registration and document dismissal listeners
  modal/
    effects.ts      # inert/aria isolation, scroll lock and MutationObserver
  popup/
    popup.connection.ts    # focus, layer, modal, visibility and outside-interaction owner
  position/
    engine.ts              # physical layout discovery, observers and scheduled projection
    position.connection.ts # one engine lifetime behind host PositionOptions
    picker.ts       # Temporal picker adapter
  presence/
    motion.ts       # exit-motion listeners and fallback timer
  menu/
    control.ts         # retained menu/submenu host connection
    menu.attributes.ts # attributes of a menu, its items and trigger, also for the server
    menu-popup.ts      # the layer, placement and focus return of a menu that opens over the page
    open-intent.ts     # which key or click opens a menu, and at which end
```

`position.ts`, `presence.ts`, `interact-outside.ts` and the public popup/menu
profiles remain at their supported paths. The lower modules do not import those
profile constructors. The role gate distinguishes layer registry, layer binding,
modal isolation, popup connection, positioning engine/connection/picker, motion
wait and menu connection so a helper cannot gain access to an upper resource
owner merely because all of them are overlay-related.

Layer state remains one document-scoped registry, modal isolation one
document-scoped state, and each popup/menu/position connection continues to own
the listeners, observers, scheduled work and registries it creates. Presence
retains its generation guard and one active motion cleanup. The move does not
change portable layer, popup, menu or anchored-layout semantics; those remain in
Core and the existing domain owners.

## DOM scalar and interaction ownership

The remaining shared control support is grouped below the public profiles:

```text
interaction/
  keyboard.ts       # shared keyboard input contracts and direction translation
  interaction.attributes.ts # disabled/read-only/native validity projection
  visibility.ts     # element-local hidden attribute ownership and restoration
scalar/
  checked-control.ts # click, attributes and native state of checked controls
  percentage.ts      # exact ratio display delegated to Core
```

`KeyboardInput` is no longer owned by Tabs. Accordion, Radio Group and Toolbar
use the lower keyboard contract directly; the existing Tabs export remains a
re-export of that same shape. `ReadingDirection` has the same lower owner. Other
controls' distinct keyboard input contracts are not merged merely because their
names are alike.

A checked control connects one controller of Core to one element with one click
handler. The state, the order of the callbacks and their errors belong to that
controller. Visibility retains its previous/applied/active state and compare-before-
restore cleanup, without adding listeners or observers. Percentage formatting
continues to delegate to Core's exact ratio API.

Public single-feature entrypoints remain named owners where they already have a
coherent contract and lifetime. They are not turned into extra facades solely to
place every file at the same directory depth. The root keeps the same public
names and optional-family isolation. Lower scalar and interaction roles reject
imports of those public profile owners, including type-only back-references.

The protected signature records also track reachable declaration filenames.
Keyboard declaration relocation is therefore recorded for the affected public
surfaces even though their names and type shapes are preserved. These records do
not require a consumer import or behavior migration.

## DOM identity, choice, and composite ownership

Shared DOM identity and composite-control support is grouped by browser role while
the existing public control entrypoints remain unchanged:

```text
identity/
  token.ts             # StableID token decoding below delegated lookup
  delegated-event.ts   # delegated dataset traversal and StableID decoding
choice/
  disabled-items.ts    # disabled identity-set construction
  cascade-binding.ts   # shared Cascade List/Select projection and listeners
composite/
  focus-entry.ts       # retained roving-focus registrations and fallback
```

Stable identity encoding remains owned by the existing public `identity.ts`
foundation. Controls and Chart use that owner directly; only delegated decoding
uses the lower token parser. The disabled-set helper continues to delegate domain
validation to Core rather than maintaining a DOM-owned membership authority.

`DOMCompositeFocusEntry` retains one forward binding map and one reverse weak
owner map. It repairs a fallback only when the retained fallback becomes
ineligible, and disconnect clears its retained bindings. The cascade binding keeps
one keydown listener, one click listener, its active guard, and the same queued
focus scan over the rendered surface. Moving these helpers does not introduce
another focus registry, disabled set, identity cache, or event delegation layer.

## DOM text/input ownership

The public `@sectile/dom/text` entrypoint remains at `src/text.ts`. Shared text
host support is grouped below it under `src/text/`:

```text
text/
  text.contracts.ts    # public TextElement contract
  element-binding.ts   # native input/search/composition listener owner
  controlled-input.ts  # how an element holds a text, and its caret
```

Core owns the state of a text and the rules of its owner in `createTextController`
of `@sectile/core/text`. `text.ts` connects that controller to an element, and
`element-binding.ts` turns what a person did there into the text events of Core,
which are the only vocabulary for an edit. The binding depends on the lower
contracts and not on `text.ts`. Number, quantity, combobox and Temporal field
adapters keep their public modules and use the binding below them.

Each `DOMTextElementBinding` owns one stable listener for `input`, `search`,
`compositionstart` and `compositionend`, with a composition generation guard and
disconnect cleanup. `controlled-input.ts` is stateless and adds no registry,
listener or scheduled resource.

## DOM Virtual ownership

The existing `@sectile/dom/virtual` subpath and export target remain unchanged.
Its `src/virtual.ts` facade exposes the owners grouped under `src/virtual/`:

```text
virtual/
  virtual.contracts.ts  # public generic host contracts and internal result type
  scroll-host.ts        # physical owners, surface-frame reads, bounds and environment
  virtual-viewport.ts   # inset normalization and geometry/overscan equality
  measurement.ts        # axis measurement resolver
  virtual.style.ts      # surface and item style projection
  virtual.connection.ts # registrations, measurement queue, scheduling and settlement
```

Contracts and stateless helpers never import the connection or public facade.
Style projection and measurement-resolver imports do not depend on connection
construction. Element/document resolution and surface geometry stay in the lower
scroll-host owner; portable frame transformations and layout operations remain
in `@sectile/virtual`.

`DOMVirtualizer` remains one state and resource owner. Its two observers, frame
registrations, item/reverse-item registrations, pending entries, placement index,
stable event handlers and schedule generation are not split into competing
registries. The measurement drain, physical viewport reads/writes, post-scroll
query, rollback-before-error reporting and accepted-state publication retain one
transaction boundary. Private methods are not wrapped solely to shorten the file.

Ordinary scroll reuses the cached surface frame; geometry invalidation and changed
item entries coalesce into the existing scheduled transaction. Stale registration
tokens and callbacks remain guarded. Disconnect removes the connection's listeners,
disconnects both observers, cancels scheduled work and clears its retained maps.
The document-host realm, browser scroll settlement and caller-supplied reader,
writer, environment and strategy contracts remain unchanged.

### Approved DOM compressed-distribution re-attestation

WI-008D retains this ownership split and re-attests only the two DOM compressed
package measurements after maintainer approval. The existing baseline schema and
5% tolerance formulas remain unchanged; category sizes, unpacked/install totals,
consumer-bundle limits and other packages retain their previous records.

| Collector | Historical baseline | Immediate predecessor | Current measurement | Old ceiling | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| npm dry-run / source-map gate | 284,941 | 299,043 | 301,048 | 299,205 | 316,117 |
| pnpm pack / install gate | 288,213 | 302,599 | 304,465 | 302,656 | 319,721 |

All sizes are bytes. The immediate predecessor is
`906549b900f2fccf47b5d73d443abda74b8dbcdc`; the same-protocol incremental costs
are 2,005 and 1,866 bytes, not the changes from the older baseline. Re-attesting
measured values restores the collectors' existing tolerance, so the new ceiling
is distinct from the incremental code cost. Only DOM `packed.tarballBytes` in
`verification/source-maps/baseline.json` and DOM `tarballBytes` in
`verification/consumer-install/baseline.json` change. No fabricated normalized
measurement, new waiver mechanism, omitted artifact or compiler adjustment is used.

The split adds 1,074 JavaScript bytes, 2,590 declaration bytes and 47 source-map
bytes to the immediate predecessor; other packed bytes stay unchanged. These
categories remain within their old limits. Six DOM/Vue consumers measured with
esbuild and Vite show raw deltas of -3 to 0 bytes, gzip -15 to 0 and Brotli -17 to
+33. This limited bundle comparison is not a runtime-speed or universal-size
claim. The original failed pack gates remain in the work record, followed by the
successful revalidation under the approved measurements.

## Chart domain ownership

The existing Chart subpaths remain stable facades over responsibility-owned
implementation families under `packages/chart/src/internal/`:

```text
model/
  model.contracts.ts          # datum, layer, model, patch and limit types
  model.limits.ts             # defaults and normalized-limit provenance
  model.state.ts              # construction and immutable model patch assembly
  model.store.ts              # model provenance and borrowed packed layer views
  layer-owner.ts              # packed values, profile indexes and bounded repair

definition/
  definition.contracts.ts     # resolved definition and layer metadata
  resolve.ts                  # capture, axis resolution and model composition
  layer-rules.ts              # what the rules of one kind of layer answer
  kinds/*.rules.ts            # how one kind reads its data, takes its room and is compiled
  every-layer.rules.ts        # the rules of all kinds
  definition.state.ts         # definitions of any kind without a controller

layout/
  layout.contracts.ts         # resolved axes, viewport and plot contracts
  plot.ts                     # axis and plot layout construction

projection/
  project.ts                  # projections of any kind without a controller, and their copies
  project-definition.ts       # the projection of a definition, layer by layer
  project-model.ts            # the projection of a raw model
  layer-projection.ts         # what the projector of one kind of layer answers
  kinds/*.projector.ts        # how one kind is measured and drawn
  every-layer.projector.ts    # the projectors of all kinds
  batches.ts                  # packed batches and owner-bound geometry/color caches
  query-index.ts              # retained projection query indexes
  projection.query.ts         # hit testing

interaction/
  chart-features.ts           # the kinds and the view as values that a chart is given
  interaction.state.ts        # selection, cursor and semantic event transitions
  interaction.view.ts         # axis-view transitions
  interaction.controller.ts   # publication, subscriptions and composition
```

A kind of layer has its rules and its projector in one file each. Whatever more
than one kind reads lies beside `kinds/`, so a file inside it belongs to one kind.
Only `every-layer.rules.ts`, `every-layer.projector.ts` and `chart-features.ts`
name the kinds. The first two are for the owners that take any definition, such as
`createChartController`; `composeChartController` takes the values of the third and
reaches no kind by itself. The consumer-bundle check reads the names of these files
to tell whether a chart loads the code of a kind it does not draw.

Model storage depends on lower model contracts rather than model construction.
Resolved layout contracts are shared below view, definition and projection
assembly. `ChartViewport` remains available through the existing projection
subpath even though the type is owned by layout. Definition metadata likewise
lives below definition construction and projection; this removes the previous
cross-owner type cycles without hiding type-only imports from the gate.

The public `contract.ts` remains the compact input-normalization owner: it is
not a type-only module. `scale.ts` and the result owners remain foundational
rather than gaining unnecessary wrappers. Internal implementations target
owning modules, not the public composition facades.

The existing normalized-limit registry, model provenance, packed-value views,
projection caches, query indexes, selection/view indexes and controller
subscriptions each retain one owner and their prior lifetime. Moving these
modules does not change packed representations, patch algorithms, borrowed
buffer ownership, no-op sharing, generation guards or disposal behavior.

### Chart distribution budget decision — WI-004

The maintainer approved the measured Chart distribution cost of this ownership
split on 2026-09-17. The immediate comparison source is `636dc2e4`; the same
production builder and package manifest are used on both sides. Module linking,
lower contract declarations and their maps add installed-file overhead without
changing the algorithms, public API or consumer bundle requirements.

| Distribution evidence | Before at `636dc2e4` | After split |
|---|---:|---:|
| JavaScript bytes | 224,207 | 225,047 |
| Declaration bytes | 55,482 | 56,944 |
| Source-map bytes | 169,865 | 171,298 |
| Actual pnpm tarball bytes | 96,205 | 98,738 |

Only the Chart records in the existing install and source-map distribution
baselines are re-attested. The package-local limits remain 250,000 JavaScript,
120,000 declaration and 350,000 map bytes. Consumer bundle baselines, all other
package records, installed application records, dependencies and compiler/map
content policy are unchanged. Shared formulas remain 5 percent plus 32 bytes
for install categories/tarballs and 5 percent plus 16 bytes for source-map packs.

The older install record contained 92,836 tarball bytes, 214,607 JavaScript,
55,441 declaration and 162,820 map bytes. Those are historical baseline values,
not this unit's immediate before measurements. The current actual pnpm pack is
98,738 compressed and 458,579 unpacked bytes. Its effective limits change as
follows: tarball 97,510 to 103,707; JavaScript 225,370 to 236,332; declarations
58,246 to 59,824; maps 170,993 to 179,895; ancillary files 5,498 to 5,587.

The source-map collector uses a separate npm dry-run protocol: its historical
91,887 compressed and 438,079 unpacked bytes become 97,730 and 458,590. Effective
limits become 102,633 and 481,536, from 96,498 and 459,999. These numbers are not
interchangeable with actual pnpm pack measurements. Git retains the previous
records; the update neither omits source maps nor changes their validation.

Ten selected consumer scenarios in esbuild and Vite preserve external
dependencies, with raw deltas from -6 to +5 bytes, gzip from -186 to +23, and
Brotli from -16 to +103. Existing consumer bundle gates remain unchanged.
These measurements do not establish universal size or runtime improvements.
Future distribution growth requires its own reviewed decision.

## Form construction ownership

Form's existing `/path` and `/values` subpaths expose independent construction
owners under `packages/form/src/internal/construction/`:

```text
construction/
  construction.limits.ts   # shared construction limits, normalization and ceiling results
  path.construction.ts     # field/relative paths, validation and canonical encoding
  values.construction.ts   # nested output assembly and owned-branch freezing
```

The dependency direction is values -> path -> limits, with state also consuming
path and limits. These lower owners never import the state implementation or a
public composition facade. Path/value imports therefore do not initialize Form
state stores. Each owner keeps its small vocabulary types with its operations;
all public limit re-exports resolve to one `FormConstructionLimits` declaration.

The construction split preserves parsing, input capture, failure ordering,
configured budgets, repeated-leaf ordering and opaque value identity. Only
newly constructed branches and repeated-leaf wrappers are frozen; caller-owned
leaves are not transferred to the output's structural ownership.

## Form state contracts

`internal/state/state.contracts.ts` owns the field, issue, validation, submission,
event and update types. It imports only the lower Core identity contract, not
state construction, storage, queries or transitions. The public `/state`
entrypoint keeps its existing Form-prefixed type names through explicit aliases;
internal operations consume the same definitions directly. The structure gate
classifies this lower contract owner separately from state implementation.

State implementation is grouped under `internal/state/`:

```text
state/
  state.contracts.ts # portable field, issue, state, event and result types
  records.ts         # input capture, record normalization and comparison
  status.ts          # validation/submission records and generation guards
  storage/
    delta.ts         # bounded overlay indexes/sets and deletion identity
    fields.ts        # chunked field storage and field-array projection cache
    issues.ts        # issue, source and relation indexes
    snapshot.ts      # single state provenance registry and immutable snapshots
  state.query.ts     # fields, issue sources and lazy path-owner lookup
  projection.ts      # complete/incremental field and issue projections
  create.ts          # external-input validation and canonical construction
  transitions.ts     # event dispatch and state transition assembly
```

The public `/state` facade explicitly exports construction, query and transition
operations and the same type aliases. `internal/form.ts` is superseded, not a
compatibility barrel. Storage never imports queries, constructors or transitions;
queries do not import constructors or transitions. The role gate applies these
rules to type imports as well as emitted runtime dependencies.

`storage/snapshot.ts` is the sole canonical-state registry owner, and
`storage/fields.ts` owns the sole store-lifetime field-array cache. Delta classes
and their deletion symbol are defined once in `storage/delta.ts`. Splitting these
owners does not change the 64-field chunks, overlay depth of 32, lazy path-owner
index, snapshot sharing, retained output budgets or generation guards.

### Form distribution budget decision — WI-003B

The maintainer approved the measured Form-only distribution cost of separating
state responsibilities on 2026-09-17. The comparison source is `e84209e1`; the
unchanged production builder emits the additional private module declarations
and import/export records. This is installed-file overhead, not permission for
larger consumer bundles, new dependencies or additional event-path work.

The package-local JavaScript limit increases from 70,000 to 73,236 exclusive:
the reviewed 3,236-byte distribution delta, preserving the prior headroom. The
35,000-byte declaration and 80,000-byte source-map local limits remain unchanged.
Only the Form records in the install and source-map distribution baselines are
re-attested. The latter also checks compressed/unpacked package bytes; it does
not permit omitting maps or changing compiler/content policy. Shared formulas
remain 5 percent plus 32 bytes for install categories/tarballs and 5 percent
plus 16 bytes for the source-map pack check. Other package records, installed
application baselines, dependency policies and consumer bundle baselines are
unchanged. Git retains the prior measurements.

| Distribution evidence | Before at `e84209e1` | After split |
|---|---:|---:|
| JavaScript bytes | 69,902 | 73,138 |
| Declaration bytes | 15,602 | 24,352 |
| Source-map bytes | 51,056 | 52,996 |

The older recorded install baseline was a 31,338-byte tarball with 67,879
JavaScript, 14,862 declaration and 49,358 map bytes; the accepted actual pnpm
pack is 36,118 bytes with the current categories above. Its effective tarball
limit becomes 37,956 and declaration limit 25,602, under the unchanged formula.
The separate npm dry-run source-map collector measures 35,742 compressed and
154,578 unpacked bytes, versus its recorded 31,052 and 136,191; effective limits
become 37,546 and 162,323. These are distinct pack protocols, not interchangeable
measurements. New cross-module declarations and module linking records account
for the structural cost; no new third-party code is introduced. Future growth
requires its own reviewed decision.

## Virtual ownership

Virtual keeps its public subpaths while grouping implementation under
`packages/virtual/src/`. Index and layout subpaths map directly to their owners.
The existing collection and surface entrypoints remain thin re-exports of the
corresponding collection modules; they do not wrap calls or duplicate state.
Internal dependencies target owners directly. The root remains type-only.
Public declaration and nominal identity checks cover both direct targets and
facades, within the existing package and install budgets:

```text
indexes/
  extent-index.ts
  extent-metadata.ts
  blocked-vector.ts
layout/
  layout.ts
  track.ts
  repair-diagnostics.ts
  linear-layout.ts
  spatial-layout.ts
  masonry/
    masonry-layout.ts
    internals.ts
  grid/
    track-grid-layout.ts
    partitioned-track-grid-layout.ts
    region-overlap.ts
collection/
  projection.ts
  surface.runtime.ts
```

`layout/track.ts` owns the shared `LinearAxis` and `LinearFlow` types as well
as extent-based track operations. The existing linear-layout subpath re-exports
those types; shared track code does not import a concrete layout. Concrete
linear, masonry, grid, partitioned-grid and spatial families have distinct
roles. Only the partitioned-grid owner composes the base grid implementation.
Indexes and shared plan/result helpers remain below concrete layout owners.

Each state brand, uniform-extent metadata map, collection provenance registry,
masonry registry and repair-diagnostic registry remains defined once. The
migration changes source ownership and imports, not index representations,
64-item partitioning, sparse/dense crossover rules, generation checks,
materialization boundaries or layout algorithms. The crossover source paths
follow the moved production implementation; historical measurements and
selected representations remain unchanged.

## Tabular ownership

Tabular preserves its public subpath keys while mapping model, query, source
and profile entrypoints directly to their responsibility owners:

```text
src/
  tabular.contracts.ts  # shared renderer-neutral vocabulary
  foundation.ts         # Core-backed result, identity and revision support
  model/
    model.ts            # model construction and state reconciliation
    access.ts
    columns.ts
    expansion.ts
    selection.ts
  source/
    query.ts            # canonical query validation and transitions
    source.view.ts      # prepared response provenance and visible-row indexes
    source.ts           # source/query/projection generations and synchronization
  profiles/
    table-state.ts      # table model registry and controlled state projection
    data-table.ts       # table controller and command subscriptions
    grid.ts             # shared grid interaction and projection
    data-grid.ts
    data-tree-grid.ts
  virtual.ts            # optional Virtual layout composition
  index.ts              # type-only public root
```

Canonical model slices do not import model assembly. Query normalization and
prepared-view indexes do not import source resolution. The table-state owner
stays below the table controller, and the shared grid owner composes that
controller without depending on specialized DataGrid or DataTreeGrid factories.
The role gate checks those directions for type and runtime dependencies.

Only the optional `/virtual` owner imports Virtual. Base model, source and
profile consumers retain their renderer-neutral dependency boundary. Public
subpaths resolve the same declarations and executable definitions at their new
locations; no function wrappers or duplicate runtime facades are introduced.

Column, expansion, selection and query caches retain one owner. Client source
stages, accepted/prepared views, table model provenance, controller subscriptions
and adapter state retain their existing generation and disposal contracts.
Grouping changes paths and permitted dependencies, not filtering, sorting,
grouping, pivoting, bounded navigation or incremental layout repair algorithms.

## Temporal ownership

Temporal separates date/time value arithmetic from input editing. Existing
public subpath keys remain unchanged; their export targets resolve the grouped
owners rather than introducing a second set of wrappers.

```text
src/
  values/
    date.ts             # civil date and range arithmetic
    time.ts             # time-of-day and range arithmetic
    date-time.ts        # composition of date/time values
  fields/
    date-field.ts
    time-field.ts
    date-time-field.ts
    date-range-field.ts
    date-time-range-field.ts
    time-range-field.ts
  calendar.ts           # calendar state, navigation and bounded projections
  pickers/
    date-picker.ts
    date-range-picker.ts
    date-time-picker.ts
    date-time-range-picker.ts
    time-picker.ts
    range-calendar.ts   # existing high-level aliases
    period/             # week, month and year pickers and their ranges
  internal/
    field-format.ts     # digits, spaces and layouts that the formats share
    field-transition.ts # one field with parts: typing, steps, commit and cancel
    field-controller.ts
    range-field.ts      # two fields whose values have an order
    range-field-controller.ts
    calendar-policies.ts
    calendar-search.ts  # the next day, week, month or year that can be chosen
    calendar-transition.ts
    calendar-cells.ts   # what a cell of a grid shows
    calendar-keys.ts
    picker-fields.ts    # the texts of a picker
    picker-transition.ts
    range-picker-transition.ts
    picker-controller.ts
    date-picker-controller.ts
    foundation.ts       # result construction
    machine.ts          # existing Core machine-update adapter
```

Value owners do not import field state, calendar or picker assemblies. The rules
of a calendar, `calendar-transition.ts` and what it uses, know only values. A
calendar control is the picker without a popup and without a text, so the public
`calendar.ts` makes its controller of the parts that the pickers are made of. It
imports no picker of a public subpath.
Fields retain text state, segments, policies and commit/cancel behavior. Each
field subpath explicitly re-exports only the value APIs that it already exposed;
for example, the time-range constructors remain exposed by `/time-range-field`,
not added to `/time-field`. Date-time values compose the lower date/time owners.

Weeks, months and years are units of one calendar and not calendars of their own;
the modules of `period/` name the unit and the types. The range-calendar export is a facade over date-range picker and
calendar operations, not a lower owner that calendar must import. Pickers reuse
existing field policy types where needed, rather than cloning them. Type-only
and runtime dependencies remain distinguished by the role gate.

The split preserves arithmetic, parsing, formatting, error ordering, input
composition rules, availability callbacks and the same Core machine-update
path. It adds no clock, retained registry, timer or subscription. Existing
civil-year, draft-length, output-cell and caller-supplied scan limits are
unchanged. Physical artifact and consumer costs are checked independently from
source organization; this migration does not authorize broader size ceilings.

## Terminal text input ownership

The supported `@sectile/terminal/text`, `/keyboard`, `/layout`, and `/screen`
entrypoints keep their existing paths. Shared terminal text support lives below
those public owners:

```text
text/
  text.input.ts  # what a key does to a text, as a text event of Core
  grapheme.ts    # single segmenter, text boundaries and terminal cell widths
```

The public Text module connects the text controller of Core to the keys of a
terminal, and re-exports `toTextEvent` from the lower input owner. Number,
quantity, Temporal fields and Combobox use that translation owner directly, so
they share the caret keys and the deletion of whole graphemes; translating a key
does not import the Text controller. Input translation depends on the keyboard
contract and grapheme support, never the higher field or screen owners. Core owns
the text transitions and the rules of a text's owner.

Grapheme support retains one `Intl.Segmenter`, the same width tables and regular
expressions, and its original license notice. Boundary scans and cell-width work
are unchanged. Keyboard, layout and screen share this owner without constructing
another segmenter or cache. No listener, stream, raw-mode state, scheduled work
or frame registry changes owner in this migration.

## Terminal Temporal ownership

The fifteen existing Terminal calendar, field and picker subpaths keep their
public keys and exported names. Their implementations live under
`packages/terminal/src/temporal/`, with the same feature basenames and direct
package export targets. The shared support has three lower owners:

```text
temporal/
  calendar.ts
  *-field.ts
  *-picker.ts
  range-calendar.ts
  internal/
    temporal.result.ts # Core controller/facade adaptation for Temporal errors
    reference-date.ts  # construction-time platform date capture
    required-rule.ts   # the option `required` beside the policies
    time-step.ts       # the keys that step the time of a picker
    segment-field.ts   # every field with one text or two
    calendar-control.ts # every calendar and picker
```

The controllers belong to `@sectile/temporal`. A field is one class over the
shared Terminal value input, a calendar and a picker one class that translates
keys through `toCalendarKey`, and each public module names its controller, its
types and its options. A key with Alt or Control, and one that a control does not
use, is left to the application.

Role rules distinguish fields, calendar and pickers from the lower support
owners. Lower support cannot import a control through either a type or runtime
edge. State, the checks of controlled values and the order of callbacks belong to
the controllers of Temporal, which take them from Core.

## Terminal control support

Shared control support is grouped by its host responsibility:

```text
overlay/
  menu-control.ts    # menu controller and keyboard translation
choice/
  cascade.ts        # cascade input and Core tree/disabled projection
  disabled-items.ts # Core-backed disabled identity construction
scalar/
  value-control.ts  # keys and updates of popups, disclosures and checked controls
```

Public component modules retain their existing paths and compose these lower
owners directly. Each helper keeps its original controller, callback order and
resource lifetime. The typed text of a menu, its search and its pause belong to
the Core typeahead; cascade and disabled identity construction continue to
delegate to Core. The state of popups, disclosures and checked controls, the order
of their callbacks and their errors belong to the controllers of Core.

Role rules keep each support family below public controls and separate from
unrelated helper families. The regrouping changes private import paths while
preserving public exports, algorithms and distribution budgets.

## Vue Form ownership

The existing `@sectile/vue/form` entrypoint remains an explicit public facade.
Its implementation is grouped under `packages/vue/src/form/`:

```text
form/
  form.contracts.ts     # public types and submission definitions
  control.ts            # optional control participation and capability constants
  value-button.ts       # participation of a button whose text is the chosen value
  control-inventory.ts  # declared value-control participation inventory
  form.context.ts       # context keys and shallow subscription lifetimes
  root.ts               # one DOM Form connection and submission lifecycle
  field.ts              # one field observer, participant and attribute lifetime
  native.ts             # native target, submission and metadata projection
  selectors.ts          # public selectors and field actions
  part.ts               # shared props and field-part rendering
  form.parts.ts         # label, description, reset and submit components
  presence-parts.ts     # message and summary visibility
```

Context and display parts consume lower public contracts directly. Ordinary value
controls import the independent participation module; participating in a Form
does not require the FormRoot or FormField implementation. Context keys and
participation keys retain a single owner, and the public facade re-exports the
same component, composable and type bindings.

FormRoot retains its participant and diagnostic maps, DOM connection and existing
scheduled work. FormField retains its observer, registrations, attribute restoration
and cleanup. Selector watchers remain shallow and dispose their subscriptions at
the same scope boundary. Portable state, paths, validation and submission behavior
remain with Form and DOM. The extraction preserves component setup and helper
bodies, including notification order and native fallback behavior.

## Vue Temporal ownership

The sixteen existing `@sectile/vue/temporal/*` subpaths point directly to their
named modules under `packages/vue/src/temporal/`. Public names and optional
Temporal dependency boundaries remain unchanged.

```text
temporal/
  calendar.ts, range-calendar.ts
  date-field.ts, date-range-field.ts, date-time-field.ts
  time-field.ts, time-range-field.ts
  date-picker.ts, date-range-picker.ts
  date-time-picker.ts, date-time-range-picker.ts
  month-picker.ts, month-range-picker.ts
  year-picker.ts, year-range-picker.ts
  temporal-provider.ts
  picker.ts
  temporal.capability.ts
  capabilities/
    calendar.capability.ts, range-calendar.capability.ts
    date-picker.capability.ts, date-range-picker.capability.ts
    date-time-picker.capability.ts, date-time-range-picker.capability.ts
    month-picker.capability.ts, month-range-picker.capability.ts
    year-picker.capability.ts, year-range-picker.capability.ts
```

The lower capability contract defines the existing connection and formatting
interface. Each concrete capability connects one DOM family, with no imports
from peer capabilities or Vue picker components. Public profiles compose their
selected capability with the shared picker runtime. The reference-date provider
remains below that runtime and retains its single context key.

Shared control connection, scheduling, presence, host-provider and Form
participation support stays outside the Temporal family. `internal/segment-field.ts`
and `internal/range-field.ts` make every field from its DOM controller,
`internal/editing-format.ts` holds the format that a locale gives a text, and
`internal/picker-inputs.ts` names the inputs of a picker for its capability.

## Vue Tabular ownership

The three public `@sectile/vue/data-table`, `/data-grid`, and `/data-tree-grid`
entrypoints resolve directly to their profiles under `src/tabular/`:

```text
tabular/
  tabular.controller.ts  # shallow snapshots and semantic/refresher WeakMaps
  tabular.context.ts     # provide/inject scopes and connection refs
  source.ts              # request executor, cancellation and unmount lifecycle
  schema.ts              # shared path, column, source-inference and ref types
  tabular.components.ts  # controller-bound component-suite projection
  tabular.parts.ts       # shared provider, root, row and bound-part scopes
  data-table.ts
  data-grid.ts
  data-tree-grid.ts
```

Each profile keeps its public types, nominal schema symbol, host options,
connection registry and component-suite cache. DataGrid and DataTreeGrid consume
shared schema contracts directly. DataTable re-exports those contracts under
their existing public names. Type-level path expansion retains its depth bound.

The controller, injection and request owners preserve their existing function
bodies and resource scopes. One source owns its executor, active abortable
request and queued request. Mounted parts retain their disposers, while domain
controllers continue to own portable transitions. Base Tabular profiles remain
independent of the optional Virtual runtime. Role checks enforce lower-owner
dependencies for type and value imports; public import paths stay unchanged.

## Vue Virtual ownership

The existing `@sectile/vue/virtual/core`, `list`, `grid`, `masonry` and
`spatial` subpaths preserve their public export lists. Implementation owners
are colocated under `packages/vue/src/virtual/`:

```text
virtual-core.ts                # existing public virtualizer export facade
virtual-list.ts                # existing public list/type export facade
virtual/
  virtual-core.runtime.ts      # connection, registration and context lifetimes
  virtual-collection.ts        # prepared domain and mounted projection
  virtual-list.runtime.ts      # linear list and bootstrap measurement
  virtual-grid.ts              # track-grid and measurement projection
  virtual-masonry.ts           # masonry and bootstrap projection
  virtual-spatial.ts           # spatial and declared/mounted size projection
```

The two public facades filter existing exports; internal collection and layout
components import their lower implementation owners directly. The virtualizer
depends on host foundations, collection projection on the virtualizer, and
individual layouts on both lower owners. Role checks cover type and runtime
imports, including prohibited upward and peer-layout dependencies.

The migration preserves context keys, desired/active item and frame registries,
token guards, shallow state, watcher timing, bootstrap scheduling and cleanup.
Virtual and DOM retain semantic, layout, viewport and measurement authority.
Module bodies and purity annotations remain unchanged. Existing basenames are
retained to limit declaration and package-delivery churn while grouping the
implementation by responsibility. The ordinary package build and pack pipeline
remain unchanged.

## Vue overlay, presence and input ownership

The shared popup generator and its five public profiles live under
`packages/vue/src/overlay/`. Dialog, AlertDialog, Drawer, Popover and Tooltip
retain their public subpaths, root exports and existing DOM adapters. Each
profile imports the lower popup generator, which uses host foundations and
presence without depending on another profile.

```text
overlay/  popup.ts, dialog.ts, alert-dialog.ts, drawer.ts, popover.ts, tooltip.ts
presence/ presence.ts, conditional-presence.ts
input/    native-input.ts, native-text-state.ts, decimal-input.ts
```

Presence is shared by overlays, ordinary controls and Form/Temporal components.
The lower bridge owns one DOM presence connection and its reactive lifecycle;
conditional presence owns its existing keyed element and exit-retention scope.
Every field joins the form and keeps a controlled value through the shared
control connection of `internal/composite-control.ts`. Input style and decimal normalization remain independent,
stateless lower helpers. The dependency gate distinguishes these responsibilities
and rejects imports from lower owners back into public component composition.

The move preserves popup context identity, focus lifecycle, coalesced connection
scheduling, transition retention, cancellation, native pending-value identity
and unmount cleanup. No resource or state authority is duplicated. Existing
module basenames and complete implementation bodies are retained.

`primitive.ts` and `host-provider.ts` remain public foundational owners. Compact
private scheduling, controlled-state, collection and part-contract helpers keep
their existing scopes; family-specific contexts and cascade composition remain
with their current consumers. Directory depth follows ownership rather than a
uniform template for every component.

## Moving or extracting an implementation

Before editing, identify the owner, direct callers, public surfaces and any
canonical state, symbol or lifecycle resources. Record the old/new source paths
with the work item. Preserve one definition of each registry, brand and provider
key. A source move is not permission to replace algorithms or widen an optional
peer closure.

Update module classifications and intended role directions with the move.
Do not copy a newly observed graph into the allowed policy. Reuse the existing
package tests, public declaration fixtures, operation/resource checks and
applicable packed consumer/bundle/source-map evidence. Preserve historical
measurements and accepted ceilings. Source-bound attestations may be refreshed
only after reviewing the move and preserved implementation; no check becomes
optional simply because it refers to an old path.

The temporary inventory scripts in `.tmp` are not permanent graph owners and are
not part of the gate. The canonical implementation is the root-owned
`scripts/lib/module-graph/` family, used by the CLI and Core adapter. Its tests
exercise accepted and rejected graphs, not merely the existence of source files.
