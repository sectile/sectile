---
name: opus-docs-examples
description: Create, revise, or review interactive examples in the Opus documentation (apps/opus-docs), including their previews, copyable Vue sources, descriptions, catalog registration, and links from the API reference.
---

# Opus documentation examples

Before starting, read the public API of the target component and the related
examples across the whole documentation. Paths below are relative to
`apps/opus-docs`.

## Choose what an example shows

- Give each example one goal the reader can confirm. Keep the description,
  controls, and sample data to what the reader needs to understand and try that
  goal. The title names a public capability of the target component.
- Keep business context to what the goal needs. Do not add business logic such
  as drafts, permission changes, or duplicating items just to show opening and
  closing.
- Examples that show space in the body, such as opening and closing, resizing,
  or slot layout, use the documentation's
  [WireframePlaceholder](../../../apps/opus-docs/app/components/examples/WireframePlaceholder.vue)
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

## Choose the documentation phase

| Phase | Placement | Typical case |
| --- | --- | --- |
| Basic usage | The first behavior to try, with the public root and required props. Bind input and selection with `v-model`. | Clicking a checkbox changes its checked state. |
| Configuration and behavior (`configuration`) | The difference one setting makes. | Input size, read-only state, error display. |
| Practical examples (`examples`) | A flow that completes a task with the component's capabilities. | Submitting a validated form, retrying after a failed remote search. |
| Composition and extension (`composition`) | Uses that need public components or slots together. | Opening a dialog with a shortcut and focusing its search input. |

Follow the order of existing component pages and use only the phases a page
needs. Interaction styles use the existing state display. Put how to operate an
example in its title and description, and the behavior of props and events in
the main API, which links to the example. For example, title an example "Search
and choose an item" and say in its description that typing a query and choosing
an option changes the value.

## Fill the example frame

Use the shared frame of
[PlaygroundExample](../../../apps/opus-docs/app/components/playground/PlaygroundExample.vue).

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

When a label must sit apart from its input, use `PlaygroundExampleControl` as in
the [Input example](../../../apps/opus-docs/app/components/examples/InputExample.vue).
When there is no preview setting to change, as in the
[form submission example](../../../apps/opus-docs/app/components/examples/ButtonFormExample.vue),
use only the body and the result footer.

## Register an example and its copyable source

Catalog sources live under `app/components/catalog/`. The basic Combobox is
`combobox.vue`, and the request retry example is `examples/data-table-retry.vue`.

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
| Service calls | The example receives request functions or adapters as props, and the preview passes functions that reproduce the case. | A form's `saveTitle` prop receives the save function. |

The request failure example uses `sourceFile: "data-table-retry"`, so its
[preview](../../../apps/opus-docs/app/components/catalog/examples/data-table-retry.vue)
renders the
[Vue source](../../../apps/opus-docs/app/components/catalog/sources/data-table-retry.vue).
State any error or mock request the preview reproduces in the example
description.

Write fixed choices as array constants and initial state as the default of `ref`
or `defineModel`. Keep values used only by the example inside it. When the frame
needs the same labels, as in the
[CheckboxGroup example](../../../apps/opus-docs/app/components/catalog/sources/checkbox-group.vue),
import the array constant. For state a chart or table builds internally, pass
only the range, count, or loading state the footer shows.

## Copyable source contract

- The copyable Vue file has a `<script setup lang="ts">` with the imports and
  data it needs, a `<template>`, and `<style scoped>` when needed. It uses only
  `@sectile/opus`: public props, slots, events, and style tokens. Never import
  the headless Sectile packages or Opus source files.
- Use components under their auto-registered names, such as `<UIFileList>` and
  `<UIButton>`, and import types with `import type`.
- Reusable behavior such as selection, keyboard navigation, focus management, and
  accessibility state comes from the public Opus API. The documentation app
  connects real data, navigation, business flows, and preview controls. When a
  shared behavior the docs need is missing from the public API, add it to the
  package and use it from there.
- Keep documentation-only imports and styles that depend on a component's
  internal `data-part` or `data-scope` in the preview, not in the copyable file.
- A multi-file example imports its entry Vue file with `?example-files&raw` and
  lists the paths and order to show in
  [the example source plugin](../../../apps/opus-docs/build/example-source-plugin.ts).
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
- When a page describes several components, mark each API's owner with `owner`,
  and write the real prop or method name in `label` so duplicate names still read
  correctly under each component. `readonly` and `disabled` are grouped under
  input states.
- Every public component and composable must be findable from its root's API or
  a standalone guide.

## Choose the checks for a change

Rebuild Opus before checking the documentation: `pnpm build` in
`packages/opus`. For an interactive server, run `OPUS_DOCS_DEV=1 pnpm dev` in
`apps/opus-docs`, and rerun the Opus build after changing Opus sources or CSS.
The documentation reads Opus only through its published exports, so the server
picks up the rebuilt package and refreshes the API reference.

| What to check | How |
| --- | --- |
| Settings and real interaction | In a browser, check the initial screen, a narrow viewport, and representative keyboard or pointer operation. For a checkbox, turn on disabled and confirm selection is blocked, then turn it off, select, and confirm the footer updates. |
| Code view and copying | In a browser, check that the copied code works, and run `pnpm test:examples` in `apps/opus-docs`. A copied checkbox must work with its defaults and without the documentation switch. |
| Vue bindings and types | After changing bindings or types, run `pnpm typecheck` in `apps/opus-docs`. |
| Registration and links | After changing registration, phases, or API links, run `pnpm build` and then `pnpm check:references` in `apps/opus-docs`. It checks every route, the sidebar order, example file registration and heading levels, the initially open Vue code, reference anchors, and example links. |
