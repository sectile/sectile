---
name: opus-docs-examples
description: Create, revise, or review interactive examples in the Opus documentation (apps/docs), including their previews, copyable Vue sources, descriptions, catalog registration, and links from the API reference.
---

# Opus documentation examples

Before starting, read the public API of the target component and the related
examples across the whole documentation. Paths below are relative to
`apps/docs`.

## Choose what an example shows

- Give each example one goal the reader can confirm. Keep the description,
  controls, and sample data to what the reader needs to understand and try that
  goal. The title names a public capability of the target component.
- Keep business context to what the goal needs. Do not add business logic such
  as drafts, permission changes, or duplicating items just to show opening and
  closing. The subject of a data component's examples comes from its page's
  entry in [Use realistic data](#use-realistic-data).
- Examples that show space in the body, such as opening and closing, resizing,
  or slot layout, use the documentation's
  [WireframePlaceholder](../../../apps/docs/app/components/examples/WireframePlaceholder.vue)
  under its auto-registered name: `block size="lg"` for a panel body and
  `block size="sm"` for a small popover. The copyable code leaves a comment where
  content goes. Examples whose capability is typing, focus, or selection use real
  controls. To show scrolling without body data, keep section names that show the
  position and enough height that the copied code still scrolls.
- Keep one example per public capability with the same result across the whole
  documentation. When only the title, subject, labels, or values would change,
  reuse the existing example and link to it from other guides or API entries.
- Before adding an example or extending one, check whether basic usage,
  configuration and behavior, practical examples, composition and extension, or
  the API links already cover the capability. Let a single example switch the
  settings a comparison needs.
- A reader who only looks at the example and tries it must see what it is for.
  Do not add an example of these kinds; put the fact in the place named beside
  it.

| Not an example | Where the fact belongs |
| --- | --- |
| A corrected defect or an internal guarantee, such as a slow answer that keeps newer text or a file that can be chosen again | A test of the package |
| A technique of the application that needs no feature of the component, such as details beside a table | Nowhere, or a guide of its own |
| A value that is refused or not complete yet, such as an invalid date or a range without its end | The description of the model prop |
| The same prop on another component, such as `portal` on every field | One example, linked with `page#example` from the other references |
| The basic example with other values, more rows, or keys that also work there | The description of the basic example |
| Two features at once that do not change each other, such as sorting and filtering | The example of each feature |

## Choose the documentation phase

| Phase | Placement | Typical case |
| --- | --- | --- |
| Basic usage | The first behavior to try, with the public root and required props. Bind input and selection with `v-model`. | Clicking a checkbox changes its checked state. |
| Configuration and behavior (`configuration`) | The difference one setting makes. | Input size, read-only state, error display. |
| Practical examples (`examples`) | A flow that completes a task with the component's capabilities. | Submitting a validated form, retrying after a failed remote search. |
| Composition and extension (`composition`) | Uses that need public components or slots together. | Opening a dialog with a shortcut and focusing its search input. |

Follow the order of existing component pages and use only the phases a page
needs. Do not draw hover, press, and focus side by side: the reader sees them by
using the example. Put how to operate an example in its title and description,
and the behavior of props and events in the main API, which links to the
example. For example, title an example "Search and choose an item" and say in
its description that typing a query and choosing an option changes the value.

## Pick the representative example

- Every component page has one representative example: the page's primary
  example (`primaryExample`, or the page preview when none is named). It shows the
  component's main job with the component's subject data (below), uses the
  basic-usage settings, and is the example a reader copies first. The guide
  index thumbnail and the initially open code block use it, so it stays small
  enough to read in one screen and shows the default state, not a rare one.
- A representative example is an overview: it demonstrates the minimal set of
  features that explains the component, and nothing the basic usage does not
  need. No feature repeats on every column or row. A table puts a sort trigger on
  the one or two columns a reader would reorder, not on all of them; the full
  feature demonstrations belong to the dedicated examples. The data stays
  realistic.
- Other examples add one capability each and never repeat the representative
  example's result. Link to it instead.
- A state or case the component accepts (loading, empty, failed, stale, cursor
  pages, appending windows, editing conflicts, merged cells and the like) gets
  one example of its own; switch between its variants with the frame header
  rather than adding an example per variant.

## Use realistic data

Examples show data a real service would hold, so the reader judges the
component by a believable screen.

- No placeholder text: never `lorem ipsum`, `foo`, `bar`, `test`, `sample` or
  `item 1`. Use plausible names, titles, addresses, amounts and units, in natural
  Korean for a Korean documentation page.
- Values keep realistic ranges and shapes: prices in steps a shop would use,
  counts that skew (a few popular rows, many quiet ones), identifiers with a
  stable format, dates and timestamps that are valid and fixed (ISO dates, the
  `+09:00` offset for local times). Never read the clock or `Math.random`; the
  server render, hydration and tests must produce the same rows.
- A table or grid needs columns of different kinds (text, a choice, numbers,
  dates, a yes or no, and some empty values) and enough rows to exercise the
  capability: dozens of pages for paging, a few hundred rows for sort and filter,
  a handful for a pure state demonstration. Include an empty path and an error
  path, either as the example's own states or through the preview harness.
- Opus serves any kind of service, so subjects span varied services (libraries,
  media, travel, fitness, storage, health, transit, games and so on), not only
  business admin screens. A page keeps one subject for all its examples.
- Subject data lives in typed, seeded modules under `app/data/` named
  `internal-subject-*.ts`, which import no Nuxt or browser API and are safe to
  load during server rendering. Generators take a count and a seed
  (`createInternalLibraryTitles(count, seed)`), never produce a different
  result for the same arguments, and export their column list with Korean labels
  and capabilities. Reuse a module; do not copy its records into an example.

| Page | Subject | Data module | Columns |
| --- | --- | --- | --- |
| DataTable (`data-table`) | A city library's catalog, 1,200 titles | `internal-subject-library.ts` | call number, title, author, category, publication year, branch, loan status, due date (empty on the shelf), loan count |
| Pagination (`pagination`) | The same library catalog, answered by a service one page at a time | `internal-subject-library.ts` | title, author |
| AsyncContent (`async-content`) | The yoga and Pilates studio's classes of one day | `internal-subject-studio.ts` | start time, class, instructor, places left |
| DataGrid (`data-grid`) | A music streaming service's playlist tracks, 600 rows | `internal-subject-playlist.ts` | title, artist, genre, tempo, length, release date, plays, explicit, featured |
| DataTreeGrid (`data-tree-grid`) | A stay-booking service's room inventory, 120 properties with 2 or 3 room types each | `internal-subject-lodging.ts` | region, property type, property (all groupable), room, nightly rate, capacity, remaining rooms, occupancy, rating (aggregated) |
| Grid (`grid`) | A yoga and Pilates studio's weekly timetable, 9 start times by 7 weekdays with empty cells | `internal-subject-studio.ts` | start time and one column per weekday; a cell holds class, instructor, capacity, booked count and status |
| TreeGrid (`tree-grid`) | A personal cloud drive, 38 nested folders and files | `internal-subject-drive.ts` | name, kind, size (folders sum their contents), modified time, owner, shared |

`app/data/internal-subjects.ts` registers the five subjects and re-exports their
generators. Rebuilding an example onto its page's subject keeps the example's
goal; only the sample data changes.

## Keep examples inside the Opus controls

- No native input types in examples or their copyable code: no `type="number"`,
  `date`, `time`, `datetime-local`, `range`, `color`, `checkbox`, `radio` or `file`
  on a bare `<input>`, and no `native` on a date or time field. `UITextField` takes
  no `type`: use `UIPasswordField`, `UIEmailField`, `UIURLField`, `UITelField` and
  `UISearchField` for those kinds of text.
  Numbers use `UINumberField`, `UISpinButton` or `UISlider`, dates and times use
  the temporal fields and calendar, choices use the Opus checkbox, radio, switch
  and select. A sample that needs a file picker uses `UIFileInput` or
  `UIFileUpload`.
- Table and grid cells and column headers do not wrap: a long value is cut with
  an ellipsis and the whole text is revealed on hover and keyboard focus. Do not
  size a column or write CSS to make a cell wrap. Show wrapping only in the one
  example whose goal is the explicit `overflow: 'wrap'` opt-in on a column or on
  the table.
- Reordering columns, rows or items in an example uses the shared reorder: the
  tabular header drag is the Opus Reorder look driven by Tabular's `move-column`,
  and list-like examples use `UISequenceReorder` or `UITreeReorder`. Do
  not write a pointer or `draggable` handler for it in an example.
- A column visibility or expand-all control in an example is
  `UITabularColumnVisibility` or `UITabularExpandAll` bound to the controller;
  do not rebuild one from a menu and hand-written events.

## Simulate async responses with the preview harness

An example whose data loads, saves or pages does not carry a `setTimeout`, a
fail switch or an empty branch of its own. The preview wraps its answer in the
documentation's preview harness
([`createInternalPreviewHarness`](../../../apps/docs/app/utils/internal-preview-harness.ts))
and passes `harness.read` to the copyable source as the request function, as
the service-call rule below describes. The copyable file keeps the plain
request prop and never imports the harness.

```vue
<script setup lang="ts">
import { createInternalPreviewHarness, internalLeafRows, internalPreviewAccess } from '~/utils/internal-preview-harness'
import { createInternalLibraryTitles } from '~/data/internal-subjects'

const rows = internalLeafRows(createInternalLibraryTitles())
const harness = createInternalPreviewHarness(
  request => internalPreviewAccess(rows, request, { total: 'unknown', cursors: true }),
  { settings: { delayMs: 600 } },
)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header><InternalPreviewControls :harness /></template>
    <Example :read="harness.read" />
  </InternalExample>
</template>
```

| Part | Role |
| --- | --- |
| `createInternalPreviewHarness(respond, options?)` | Wraps `respond(request, { signal })`, returns `{ settings, counts, read, failNext, reset, dispose }`. `read(request, { signal })` has the resolver, source or commit-handler shape Opus and Tabular call. |
| `settings` | Reactive `delayMs`, `failure` (`off`, `next`, `every`, `always`), `failureKind` (`retryable`, `permanent`), `failureEvery` and `empty`. A request reads them once when it starts. |
| `counts` | Reactive `started`, `active`, `succeeded`, `failed` and `aborted`, for the controls and for assertions. |
| Failures | `retryable` rejects with an `InternalPreviewError` a retry may fix; `permanent` carries `retryable: false`, so Tabular stops offering a retry. Both are Korean messages. |
| `options.empty` | Turns the real answer into the empty one. The default empties the rows and counts of a Tabular source result; give your own for another result shape. |
| `internalLeafRows(records)` | Turns flat subject records into Tabular leaf rows (`id` is the row ID, the fields are the cells). |
| `internalPreviewAccess(rows, request, options?)` | Cuts the slice a page, cursor, window or export request asks for and reports a known or unknown total and the cursors of the neighbors. Sorting and filtering stay with the example's source. |
| `<InternalPreviewControls :harness />` | The frame-header controls: response time, failure mode and kind, empty answer, reset and the request counters. All are Opus selects, a switch and buttons with Korean labels, so they work from the keyboard. |

- The harness honors the `signal` it receives: aborting stops the timer and the
  work and rejects with the abort reason, and disposing it (it disposes itself
  when its component unmounts) aborts every waiting request. Examples therefore
  never show a stale answer after a new query, a page change or an unmount.
- Create the harness in the preview's `<script setup>`, once per example, so
  scope disposal cleans it up. Do not create it in a module scope.
- The footer `<output>` reports what the example shows for each state the
  controls can reach (loading, ready, empty, failed, cancelled), not only the happy
  path. Show Korean copy by outcome kind and never print an error's `name` or
  English message. Commit failures of an editable example reach the footer through
  `onCommitError`.
- Leave the body's `#empty`, `#loading` and `#error` slots out and let the built-in
  state row speak: it tells an empty source from a search with no matches and
  keeps `aria-rowindex`. A copyable source carries no internal class such as
  `opus-tabular-empty` or `opus-field-control`.
- A preview-only control that repeats a harness setting, such as a button that
  fails the next request, does not belong in the frame header: set the harness's
  initial `settings` instead. A failure that should happen once at the start
  (the first request fails so the table starts on its retry) is armed with
  `harness.failNext()` right after creating the harness, not with an initial
  `failure: 'next'`: `reset` restores the initial settings, so an initial
  `'next'` would arm the failure again after "설정 초기화".
- A harness is for examples. It is documentation code and never becomes a public
  Opus export.
- `pnpm test:examples` fails a tabular example that adds a `setTimeout` of its
  own. The examples still on that list (`adHocTimerExamples` in
  `build/example-sources.test.ts`) move onto the harness when they are rebuilt,
  and the check fails once an entry no longer needs the exemption.

## Fill the example frame

Use the shared frame of
[InternalExample](../../../apps/docs/app/components/internal/InternalExample.vue).

| Part | Role | Typical case |
| --- | --- | --- |
| `title`, `description` | Above the frame, the component's capability and the result of operating it. | "Change the checked state" says the result updates when the checkbox is clicked. |
| `#header` | Above the body, only when the preview has settings to change. Bind settings with the shared labeled controls. | A `disabled` switch disables the checkbox in the body. |
| Default slot | The UI the task needs and the controls the reader operates, including the header or toolbar of the demonstrated screen. | Click a checkbox, or fill a form and press save. |
| `#footer` | The result to confirm, shown with `<output>`. | "Notifications on" or "Saved name: Minji". |

The frame runs the checkbox example file and places the controls above and the
output below. The example Vue file declares a `disabled` prop and a `checked`
model and renders the auto-registered `<UICheckbox>`.

```vue
<template #header>
  <UISwitch v-model="disabled" label="disabled" size="sm" variant="outline" />
</template>
<CheckboxDemo v-model:checked="checked" :disabled="disabled" />
<template #footer>
  <output>{{ checked ? "Notifications on" : "Notifications off" }}</output>
</template>
```

A text-like field (`UITextField`, `UIPasswordField`, `UIEmailField`, `UIURLField`,
`UITelField`, `UISearchField`) fills the width it is given, so its frame sets
`preview-inline-size="26rem"` instead of letting the input stretch across the
page. Controls with their own default width (numbers, dates, selects) need no
such setting.

| Width concern | Rule | Typical case |
| --- | --- | --- |
| Content that fills its width | Give the frame a width instead of sizing the content with an inline `style`. A frame with `preview-inline-size` lays its direct children across that width; buttons keep their own width. An unframed catalog example sets `previewInlineSize` on its guide entry, and a guide-level `previewInlineSize` applies to every example of the page. | Cards, tag inputs and vertical reorder lists use `previewInlineSize: '26rem'`; a horizontal list overrides it with `'100%'`. |
| Actions | An action sits at the start edge of the content it acts on. A `UIForm` places its direct buttons under the fields at their own width, so a form needs no `justify-self` or `flex-end` row; two or more form buttons go in one `UIFormActions`. They have the size of the fields, so neither states one unless both do. Only pagination may stay at the end of a table. | A calendar form's submit button sits under the calendar, not at the far edge of the frame. |
| Results | A result the reader confirms goes to the frame footer `<output>`, never into the body. An unframed example with a result becomes a framed example with a `sourceFile`. | A calendar granularity example shows the picked period in the footer, worded for its unit. |

When a label must sit apart from its input, use `InternalExampleControl` as in
the [TextField example](../../../apps/docs/app/components/examples/TextFieldExample.vue).
When there is no preview setting to change, as in the
[form submission example](../../../apps/docs/app/components/examples/ButtonFormExample.vue),
use only the body and the result footer.

## Register an example and its copyable source

Catalog sources live under `app/components/catalog/`. The basic Combobox is
`combobox.vue`, and the example of the load states is
`examples/data-table-states.vue`.

Register the title, description, and example ID in `app/data/catalog-guides.ts`.
To place an input state comparison under configuration, for example, add
`{ section: "appearance", phase: "configuration" }` to `sections` and set
`section: "appearance"` on the example. The `example` of a main API entry is an
example ID in the same guide or `guide-slug#example-id` in another guide. Keep
the existing ID when revising an example, and point references at the remaining
example when merging duplicates. Register a new page's route in
`app/data/catalog-navigation.ts`.

| Concern | Rule | Typical case |
| --- | --- | --- |
| Running and copying | The Vue file that runs is passed to the example formatter, and the code view and copy button use the same result. A framed catalog example names its runnable file in `catalog/sources/` with `sourceFile`. | FileList receives its list through the `items` prop. The formatter shows `:items="items"` as `:items`. |
| Settings and results | Bind only the values the frame's `#header` and `#footer` need. Pass read-only settings as named props, and receive changing values through `v-model` or events. | A PIN input receives the `length` prop and returns its value through `v-model:code`; the footer shows the number of digits entered. |
| Service calls | The example receives request functions or adapters as props, and the preview passes functions that reproduce the case. Loading, failure and empty cases come from the preview harness, never from a timer or a switch in the copyable file. | A form's `saveTitle` prop receives the save function; a table's `source` prop receives `harness.read`. |

The example of the load states uses `sourceFile: "data-table-states"`, so its
[preview](../../../apps/docs/app/components/catalog/examples/data-table-states.vue)
renders the
[Vue source](../../../apps/docs/app/components/catalog/sources/data-table-states.vue).
State any error or mock request the preview reproduces in the example
description.

Write fixed choices as array constants and initial state as the default of `ref`
or `defineModel`. Keep values used only by the example inside it. When the frame
needs the same labels, as in the
[CheckboxGroup example](../../../apps/docs/app/components/catalog/sources/checkbox-group.vue),
import the array constant. For state a chart or table builds internally, pass
only the range, count, or loading state the footer shows.

## Copyable source contract

- The copyable Vue file has a `<script setup lang="ts">` with the imports and
  data it needs, a `<template>`, and `<style scoped>` when needed. It uses only
  `@sectile/opus`: public props, slots, events, and style tokens. Never import
  the headless Sectile packages or Opus source files.
- Use components under their auto-registered names, such as `<UIFileList>` and
  `<UIButton>`, and import types with `import type`.
- Name the local constant that holds the components made by a factory after the
  component itself: `const DataTable = createDataTableComponents(table)`,
  `const DataGrid = createDataGridComponents(grid)` and
  `const DataTreeGrid = createDataTreeGridComponents(tree)`, and write
  `<DataTable.Root>`, `<DataGrid.Cell>` and so on. Never shorten it to `Table`,
  `Grid` or `Tree` in examples or copyable sources. Do not also import the Opus
  component of the same name in that file; when an example needs both, use the
  one the example demonstrates and say so in a comment.
- Reusable behavior such as selection, keyboard navigation, focus management, and
  accessibility state comes from the public Opus API. The documentation app
  connects real data, navigation, business flows, and preview controls. When a
  shared behavior the docs need is missing from the public API, add it to the
  package and use it from there.
- Keep documentation-only imports and styles that depend on a component's
  internal `data-part` or `data-scope` in the preview, not in the copyable file.
- A multi-file example imports its entry Vue file with `?example-files&raw` and
  lists the paths and order to show in
  [the example source plugin](../../../apps/docs/build/example-source-plugin.ts).
  Link a detailed example to its main API entries with the guide's `example` and
  `parts`.
- Preview-only controls, such as replaying a simulation, live in the frame
  header. The copyable file keeps the defaults it needs to run and the styles the
  screen uses. Copied code runs with the initial values written in the file.
- Basic examples use a single root with props and `v-model` where possible. An
  example where several components really cooperate shows that composition. Keep
  the paths for composing parts directly through slots and for restyling.
- State-editing examples use `v-model`, and `true` boolean props are written in
  their short form.
- Templates write components in PascalCase, and props, events and model arguments
  in kebab-case, as in `<UIVirtualSpatial :get-z-index @plan-change>`; the
  `check:references` command checks both. An application may write either case, so
  this is a rule of the documentation only.
- Leave out what the component already does: a prop whose default gives the same
  result, such as `:get-id` for items that have an `id`, and a type annotation on
  a callback whose parameter the component infers.

## Write the copy and name the helpers

- Documentation prose is Korean only: titles, descriptions, labels, output text,
  accessible names, error messages and sample data. Code, identifiers and code
  comments stay English. Write Korean in natural syntax with the
  `sectile-docs-editorial` guidance, not as translated English.
- No middle dot (U+00B7) in any documentation copy, sample data or CSS. Separate
  items with commas, parentheses or layout. `node scripts/check-copy.mjs` at the
  repository root checks `apps/docs` and `packages/opus`.
- Components, helpers, composables, data modules, classes and CSS variables that
  only the documentation app uses start with `Internal` (`internal-` in kebab
  case), as in `InternalPreviewControls` and `internal-subject-library.ts`. Public
  Opus names never carry `Internal`, `Playground` or `Docs`.
- Examples and the documentation app import only `@sectile/opus` among the Sectile
  packages. Types a helper needs, such as the Tabular request, come from
  `@sectile/opus` as well.

## Page and reference structure

- The frame renders its header only when there are settings to change and its
  footer only when there is a result to show; both borders span the full width.
  The code toggle sits after the footer. The first code block renders at its
  final height on page load and transitions height only when the reader folds or
  unfolds it.
- Sections and examples on a page are listed in its table of contents. Example
  sections render their heading and example in order, and the shared section
  manages card lists and the spacing between examples.
- Basic examples show a text label and the component's default interaction.
  Optional icon props get their own example, which the main API links to.
- `app/data/catalog.ts` holds the public names of the parts, and
  `app/data/catalog-parts.ts` their roles and usage. Hand-written examples and
  APIs of standalone pages connect through `app/data/standalone-references.ts`.
- Add main API descriptions, with the types and defaults they need, in
  `catalog-guides.ts`. When one example clearly shows a behavior, link it with
  `example`. On shared pages, also link the default props, slots, and events
  confirmed in the parts and the real code to examples.
- The pages read the defaults that the components declare. Write another one in
  `default`, not in the sentence. A sentence tells what happens without a value
  only where no value says it. Members without a guide row take their Korean
  text from `api-component-notes.ts`, `api-member-families.ts` or
  `api-member-notes.ts`, and exports from `api-descriptions.ts`. The build fails
  for a member or an export that has none.
- When a page describes several components, mark each API's owner with `owner`,
  and write the real prop or method name in `label` so duplicate names still read
  correctly under each component. `readonly` and `disabled` are grouped under
  input states.
- Every public component and composable must be findable from its root's API or
  a standalone guide.

## Choose the checks for a change

Rebuild Opus before checking the documentation: `pnpm build` in
`packages/opus`. For an interactive server, run `DOCS_DEV=1 pnpm dev` in
`apps/docs`, and rerun the Opus build after changing Opus sources or CSS.
The documentation reads Opus only through its published exports, so the server
picks up the rebuilt package and refreshes the API reference.

| What to check | How |
| --- | --- |
| Settings and real interaction | In a browser, check the initial screen, a narrow viewport, and representative keyboard or pointer operation. For a checkbox, turn on disabled and confirm selection is blocked, then turn it off, select, and confirm the footer updates. |
| Code view and copying | In a browser, check that the copied code works, and run `pnpm test:examples` in `apps/docs`. A copied checkbox must work with its defaults and without the documentation switch. The same command runs the preview harness tests, the subject data tests and the ad hoc timer check. |
| Async states | With the preview harness controls, set a delay and see the loading state, make the next request fail and retry, answer empty, and change the query while a request waits: no stale rows may appear. |
| Documentation copy | `node scripts/check-copy.mjs` at the repository root, for middle dots. |
| Vue bindings and types | After changing bindings or types, run `pnpm typecheck` in `apps/docs`. |
| Registration and links | After changing registration, phases, or API links, run `pnpm build` and then `pnpm check:references` in `apps/docs`. It checks every route, the sidebar order, example file registration and heading levels, the initially open Vue code, reference anchors, and example links. |

## Recorded decisions

- Tabular async-first workstream, documentation unit: one representative example
  per component page, realistic seeded subject data per page, and one preview
  harness for latency, failure and empty answers.
- One harness, not a mechanism per example. Earlier examples each wrote a
  `setTimeout` and a fail switch, and `data-table-states` put its reply-mode buttons
  in the copyable file. The harness replaces both, so the copyable file keeps a
  plain request prop. Every tabular example now uses it, and the ad hoc timer
  check in `pnpm test:examples` has no allow-list.
- The harness lives in `app/utils` and takes the Tabular request shape from
  `@sectile/opus` types, so it needs no headless package. Its controls use Opus
  selects, a switch and buttons to match the frame and stay keyboard operable.
- A request reads the harness settings once, when it starts. A later change
  applies to the next request, so a waiting request never changes under the reader.
- Subjects: a library catalog (DataTable), a music playlist (DataGrid), stay
  booking inventory (DataTreeGrid), a studio timetable (Grid) and a cloud drive
  (TreeGrid). A reader meets a public service, media, travel, fitness and storage
  rather than five business screens, and each subject fits its component: rows to
  page and filter, typed editable cells, groups with aggregates, a two-axis grid
  with empty cells, and a nested tree.
- Naming and representative restraint (user decision): factory components keep
  their full component name as the local constant, and a representative example
  stays an overview with the minimal feature set.
- An editable preview keeps its records in a copy the preview edits like a
  service would, and the in-memory resolver snapshots its records. The preview
  therefore rebuilds the resolver after an accepted save (the editable view's
  `publish`); without it a saved value does not show in the next read.
- The checks extend `pnpm test:examples` instead of adding a script: the harness
  and subject tests run beside the existing example source tests.
