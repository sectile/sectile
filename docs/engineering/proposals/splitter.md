# Proposal: replace Window Splitter with a layout-owning Splitter

Status: Draft. Maintainer settled decisions D1–D10 on 2026-12-10;
implementation is not yet approved.
Policy revision read: `af84d3981` (`main`)
Inspected sources: `sectile/sectile@af84d3981` working tree. The tree carries an
uncommitted removal of Rating and Stepper; no Window Splitter or Slider file is
changed by it.

## Decision requested

Decide whether to replace `window-splitter` in Core, DOM, Terminal and Vue with a
new `splitter` component whose Core owner holds an N-panel layout. Decisions
D1–D10 are settled; the remaining decision is approval to implement.

## Problem

`window-splitter` currently adds no semantics of its own. Every host reduces it
to a single-value slider with a different role:

| Host | Current implementation (observed) |
| --- | --- |
| Core | `src/window-splitter.ts` re-exports the internal slider composite under splitter names. `verification/semantic-authority.json` records it as an alias of `@sectile/core/slider` ("separator vocabulary and projection"). |
| DOM | `src/window-splitter.ts` is `tryCreateSlider({ ...options, role: 'separator' })`. |
| Terminal | `src/window-splitter.ts` wraps the terminal slider and swaps Up/Down for vertical orientation. |
| Vue | `src/window-splitter.ts` renders `SliderRoot` with `role: 'separator'` (line 48). One 0–100 value becomes a CSS variable; `WindowSplitterPane` takes `side: 'before' \| 'after'` (line 81) and sizes itself with `flex-basis` (line 89). `WindowSplitterHandle` is `SliderThumb`. The root also accepts `name`/`form` (line 23), so a layout position is submitted as form data. |

Consequences:

- Only two panes are expressible. Three-pane layouts need nested roots, and
  constraints cannot be shared across the whole layout.
- Constraints are a single global `min`/`max` percentage for the first pane
  (Vue lines 33–34, 99). There are no per-pane minimum or maximum sizes, no
  pixel or cell minimums, and no collapsible panes.
- The splitter-specific parts of the APG Window Splitter pattern are missing:
  Enter collapse and restore, and `aria-controls` naming the primary pane
  (<https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/>).
- Separator behavior leaks into Slider. DOM `SliderOptions.role` accepts
  `'separator'` (`packages/dom/src/slider.ts:68`, `:113`) and branches on it for
  the pointer target, vertical pointer ratio and vertical keys (`:297`, `:319`,
  `:389`). Vue `SliderRoot` exposes the same role prop
  (`packages/vue/src/slider.ts:33`, `:83`).

These are the same signals that led to removing Rating and Stepper in the same
unreleased change set, because those components only renamed Radio Group and
Tabs. The difference is that a splitter does have portable semantics no other
component owns: distributing a fixed extent across N panels under per-panel
constraints. That ownership is what this proposal adds.

## Proposed model

### Core: `@sectile/core/splitter`

State is an integer partition of a fixed resolution, not a single tick. The
shape and the event names below are illustrative; the invariant is the
proposal.

```text
SplitterState = { layout: readonly number[]; collapsed: ReadonlySet<index>; restore: readonly number[] }
invariant: layout.length = P, every entry >= 0, sum(layout) = resolution
```

- **Resolution.** The caller supplies `resolution` (total integer units). DOM
  and Vue use a fixed percentage resolution, for example 10 000 units (0.01 %).
  Terminal uses the available cell count, so Terminal sizes are whole cells
  without a separate rounding step. Integer units keep the sum invariant exact.
  `ExactRatio` remains available for host conversion but is not the stored
  representation.
- **Panel constraints**, per panel and in resolution units: `min`, `max`,
  `collapsible`, `collapsedSize` (default 0), `defaultSize`. Hosts convert
  pixel constraints into units from a measured extent (see DOM). Minimums round
  up and maximums round down, so a pixel guarantee is never violated by
  rounding.
- **Events.**
  - `resize-from { handle, base, delta }`: resize relative to a base layout
    captured when the drag started. Each pointer move recomputes from the same
    base, so a drag that pushes neighbours and then reverses restores them, and
    no rounding error accumulates across moves.
  - `step { handle, direction, amount }`: Arrow and Page keys.
  - `edge { handle, edge: 'min' | 'max' }`: Home and End move the primary panel
    to its minimum or maximum.
  - `toggle-collapse { handle }`, `collapse { panel }`, `expand { panel }`:
    collapsing stores the panel's size in `restore`; expanding restores it as
    far as the current constraints allow.
  - `set-layout { layout }`: controlled replacement, fully validated.
  - `reset`: return to the default sizes.
  - `set-constraints { constraints }`: re-normalize after the measured extent
    changes, such as when a pixel minimum maps to a different unit count.
- **Distribution rule.** A positive delta on handle `h` grows the panels before
  `h` and shrinks the panels after it. The change is taken first from the
  adjacent panel down to its minimum, then from the next panel, and so on until
  the delta is absorbed or no panel can give more. A negative delta is the
  mirror case. The accepted delta is clamped and reported in the update. This
  cascade is the proposed default; see D5.
- **Commands.** `layout-changed`, `collapse-changed`, and `announce` for the
  handle whose primary panel moved.
- **Unchanged updates** return the existing state identity.

Core vocabulary stays host-free: no pixels, pointers, DOM, or cells.

### DOM: `@sectile/dom/splitter`

- **Group connection.** One connection per group root and one Core state per
  group. Panels and handles register with stable IDs; order comes from
  registration and is validated against the Core panel sequence.
- **Handle projection.** Each handle gets `role="separator"`, `tabindex`,
  `aria-valuenow`/`aria-valuemin`/`aria-valuemax` as percentages of the primary
  panel, `aria-controls` for the primary panel, and an accessible name. The
  separator's `aria-orientation` is perpendicular to the group direction: a
  group laid out horizontally has vertically oriented separators. The current
  Terminal swap (Up/Down for `vertical`) shows that this naming needs to be
  explicit in the API.
- **Keyboard.** Arrows (direction-aware, RTL for horizontal groups), Page
  steps, Home/End, and Enter for collapse and restore, per APG.
- **Pointer.** On pointer down, capture the pointer and record the base layout.
  On move, dispatch `resize-from`. On up or cancel, release. Translating a
  pointer delta into units uses the group extent measured once at drag start.
- **Measurement.** One `ResizeObserver` on the group root converts pixel
  constraints to units and dispatches `set-constraints` only when the converted
  values change.
- **Nesting.** Each connection handles only handles it registered, so key and
  pointer events from a nested group's handles are ignored by the outer group.
- **Projection output.** Panel sizes are written as `flex-basis` percentages
  (or a CSS custom property per panel). DOM never computes a layout itself.

### Vue: `@sectile/vue/splitter`

- `SplitterRoot` (`direction`, `v-model:layout` as `number[]` of percentages,
  `defaultLayout`), `SplitterPanel` (`id`, `minSize`/`maxSize` with `%` or `px`
  units, `collapsible`, `collapsedSize`, `defaultSize`), and `SplitterHandle`.
- Panels register through provide/inject with stable IDs. SSR renders
  `defaultLayout` as `flex-basis` percentages without measurement. Pixel
  constraints apply after mount.
- Layout persistence stays application-owned: the layout is a plain
  serializable array, and no storage key is built in (D6).

### Terminal: `@sectile/terminal/splitter`

Translates keys into the same Core events, uses `resolution` = available cells,
and projects sizes as cell counts.

### Slider after the change

Separator semantics move to Splitter. The `'separator'` role and its branches
are removed from DOM and Vue Slider (D8).

## Strict design gate

The work changes a Core algorithm, a pointer-move path and a long-lived
observer, and it changes public subpaths. It is therefore strict.

1. **Operation kind and owner.** Partition state transitions. The semantic
   owner is Core `splitter`. DOM, Terminal and Vue translate input, measure
   extents, project sizes, and own pointer capture and observers.
2. **Cardinalities.** `P` panels and `P − 1` handles per group. Typical P is
   2–5. A Core resource ceiling caps P; the value is open (D2). Resolution `R`
   is a host constant (10 000 proposed for DOM and Vue; the cell count for
   Terminal).
3. **Bounds.** `resize-from`, `step`, `edge`, `collapse`, `expand` and
   `set-constraints` each take O(P) time, with O(P) output space for the new
   frozen layout. An update that changes nothing allocates nothing.
   `set-layout` validation is O(P). The incumbent single-value slider is O(1),
   but its function is not comparable.
4. **Frequency.** `resize-from` runs once per pointer move during a drag, at
   most the input event rate, and the work is O(P) with small P. Keyboard runs
   per key press. `set-constraints` runs per `ResizeObserver` delivery that
   changes converted constraints.
5. **Existing APIs considered.** The internal slider composite holds one scalar
   and cannot express a partition. `QuantizedRange` describes one scalar range.
   `ExactRatio` provides exact rational arithmetic, which is useful for
   conversion but costlier than integer units for the stored layout.
   `metric-index` provides prefix sums for large collections; with small P a
   linear pass is simpler (performance rule: a simple scan for small bounded
   collections). No existing Core owner partitions an extent. A text search of
   `packages/*/src` for column-resize and min-width distribution logic found no
   second implementation to reuse or replace.
6. **Public API and lifecycle.**
   - New `./splitter` subpaths in Core, DOM, Terminal and Vue.
   - `./window-splitter` is removed in all four packages with no alias (D1).
   - DOM and Vue `Slider` lose the `role` option (D8).
   - Each DOM group connection owns its pointer listeners, active pointer
     capture, one `ResizeObserver`, and handle and panel registrations. While
     connected it holds 1 observer, 1 delegated pointer and key listener set,
     and at most 1 active pointer capture. After disconnect it holds zero
     resources.
7. **Validation artifacts at close.**
   - Core law tests: sum invariant, constraint satisfaction, cascade order,
     reversal within one drag, collapse and restore round trip, identity on
     no-op.
   - Property tests over random constraints and deltas.
   - A complexity contract and adversarial witness for the O(P) operations.
   - Cross-host trace tests (DOM and Terminal against Core).
   - DOM lifecycle churn and stale-callback tests.
   - Browser accessibility verification of APG keyboard and attributes,
     including nested groups.
   - Vue SSR and hydration contract checks.
   - Breaking fragments, consumer surfaces and bundle measurements.
   - Theory and completeness inventory entries.
   - Docs examples for three panels, a collapsible sidebar, a pixel minimum,
     and a nested layout.

## Decisions

Settled by the maintainer on 2026-12-10.

| ID | Topic | Decision | Rejected alternative |
| --- | --- | --- | --- |
| D1 | Name and migration | Rename to `splitter` and remove `window-splitter` without an alias. Ship it in the same breaking release as the Rating and Stepper removal, which is not yet released. | Keep the `window-splitter` name; ship in a later release. |
| D2 | Panel count and direction | Support N panels with a Core resource ceiling; the exact value is open (for example 64). Each group has one direction, horizontal or vertical. Mixed layouts nest a group of the other direction inside a panel, and each group keeps its own Core state. | Two panels only; one split tree for a whole nested layout; 2D grid with intersection handles. |
| D3 | Units | Core uses integer resolution units. Hosts accept `%` and `px` (DOM and Vue) or cells (Terminal) and convert, rounding minimums up and maximums down. | Percentages only. |
| D4 | Collapse semantics | Enter toggles the handle's primary panel. Collapse goes to `collapsedSize` and stores the previous size; expand restores it within current constraints. The primary panel is configurable per handle and defaults to the panel before the handle. | No collapse support. |
| D5 | Distribution policy | Cascade through successive panels, as described under Distribution rule. | Adjacent pair only. |
| D6 | Persistence | Application-owned. Expose the layout as a serializable array; no built-in storage. | A built-in storage key. |
| D7 | Dynamic panels | When a panel is added or removed, keep surviving panels' sizes by stable ID, and give or take the difference proportionally from panels that are not at a constraint boundary. | Reset to the default layout. |
| D8 | Slider `role` option | Remove `'separator'` and its branches from DOM and Vue Slider, in the same breaking release. | Keep it, leaving two owners of separator behavior. |
| D9 | Form participation | Drop `name`/`form`. A layout is presentation state, not form data; consumers can read `v-model:layout`. A review of form participation across the other Vue components found the same problem in ToggleGroup and the tabular row selection controls; their form participation was removed separately. | Submit the layout array as a form value. |
| D10 | Constraint conflicts | Reject conflicting percentage constraints at construction. When measured pixel minimums exceed the extent, scale the minimums down proportionally so the sum fits, and emit a constraint-violation command. | Always reject; satisfy earlier panels first. |

## Alternatives

- **Keep `window-splitter` as is.** No migration, but it stays an alias without
  semantics and keeps separator branches in Slider.
- **Remove it like Rating and Stepper.** Consumers would then build layouts
  from Slider. This loses a common pattern and pushes N-panel distribution into
  every application.
- **Two-panel Splitter with collapse.** Adds the APG-specific behaviors with
  less Core logic, but cannot express three-pane layouts or shared constraints.

## Risks and unknowns

- **External consumers.** No consumer outside this repository was inspected.
  The breaking removal of `window-splitter` and of Slider `role` needs a
  consumer impact check before release.
- **Pixel constraints and SSR.** Pixel constraints cannot be honored before
  measurement. The first client frame may need to re-normalize, which can shift
  the layout. This needs browser evidence.
- **Pointer-move cost.** O(P) per move is expected to be negligible at small P.
  No measurement has been taken. Timing evidence is conditional and only
  needed if a latency target is set.
- **Bundle impact.** Splitter subpaths add code and Slider loses separator
  branches. The net change is unmeasured and must not raise a ceiling without a
  recorded decision.
