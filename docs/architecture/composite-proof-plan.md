# Composite proof plan

Sectile does not equate an accessibility pattern with a new primitive. A host role may
need its own adapter facade while sharing the same renderer-neutral state machine with
other roles. A new `@sectile/core/*` subpath is promoted only when it owns a
distinct invariant or event algebra.

## Promotion gate

Every candidate passes these gates in order:

1. Identify each authoritative fact: structure, cursor, selection, expansion, text,
   checked value, popup state, edit mode, revision, and constrained numeric value.
2. Separate pure state from policy and host capability. Geometry, timers, focus scopes,
   scrolling, announcements, and network access remain adapter capabilities or commands.
3. Produce counterexamples showing whether the candidate is reducible to an existing
   machine. Patterns with the same state and event algebra share one primitive machine.
4. Specify valid models, invariants, accepted events, failure atomicity, commands,
   resource ceilings, and complexity.
5. Implement an independent reference model and bounded/property/differential tests.
6. Promote a public primitive facade only after DOM and terminal can independently
   witness the same semantic transitions.

## Candidate audit

| Candidate facade | Proposed primitive composition | Required proof before implementation |
|---|---|---|
| Tabs | sequence + cursor + single selection | manual/automatic activation laws and focus/selection separation |
| Radio group | sequence + cursor + single selection | required/optional selection and selection-follows-focus policy |
| Toolbar | sequence + cursor | orientation, disabled-item eligibility, and boundary policy |
| Menu / menubar | sequence or tree + cursor + popup path | nested popup ownership, invocation, close propagation, and focus return |
| Menu button | sequence + cursor + popup | trigger/open/list navigation authority and focus return |
| Accordion | sequence + cursor + keyed open set | single/multiple expansion and non-collapsible policy; tree expansion is not reused blindly |
| Disclosure | open state | idempotent set/toggle algebra; likely shares a small open-state machine |
| Checkbox | checked state | two/three-state carrier and cycle/set laws |
| Switch | checked state | shares two-state checked algebra; adapter semantics differ |
| Toggle button | checked state | shares two-state checked algebra; activation command differs |
| Grid | grid + cursor + selection + edit mode | cell/row selection modes, visible eligibility, and edit authority |
| Spin Button | range + text + parsed tick | parse/format/validation policy and invalid-draft behavior |
| Multi-thumb slider | sequence of thumbs + range + constrained ticks | ordering/cross-thumb constraints and atomic multi-value updates |
| Window splitter | range + tick | shares bounded range algebra unless splitter-specific invariants disprove it |
| Dialog | popup state + commands | open/close algebra; modality and focus scope stay host capabilities |
| Alert dialog | popup state + announce command | dialog algebra plus initial-focus and announcement obligations |
| Tooltip | popup state + commands | deterministic open/close events; delay and hover geometry stay host capabilities |
| Carousel | sequence + cursor + rotation policy | manual/automatic movement, pause, and wrapping laws |
| Feed | sequence window + cursor + revision + request command | finite/windowed access laws; a genuinely unbounded feed requires a separate stream theory |

The static APG patterns—alert, breadcrumb, landmarks, link, meter, and table—do not
automatically become interaction machines. They are adapter semantics or projections
unless an independent state invariant is demonstrated.

## Expected sharing

- `linear-choice`: tabs and radio group share movement and single-selection mechanisms,
  while keeping distinct activation policy facades.
- `linear-cursor`: toolbar and flat menu navigation share sequence/cursor movement.
- `checked`: checkbox, switch, and toggle button share one value algebra.
- `open-state`: disclosure and simple popup controls may share set/toggle mechanics, but
  popup focus-return commands remain a separate composite concern.
- `range-control`: slider and window splitter share bounded tick transitions; spin button
  and multi-thumb slider add genuinely different text or constraint authority.

Sharing is an implementation conclusion only after observational equivalence is proved.
It must not erase role-specific DOM or terminal behavior.

## Verified family: linear controls

`tabs` and `radio-group` are projections of one `linear-choice` machine with state
`cursor × single-selection`. They differ only by policy and event vocabulary: tabs may
separate focus from activation, while radio movement always checks the focused item.
`toolbar` is not a choice projection. Its state is cursor-only and invocation emits a
command without creating selection authority.

The countermodels are decisive:

- two manual tabs states may have the same cursor and different selected tabs, so cursor
  alone cannot implement tabs;
- two toolbars with the same cursor have no distinct selected-value observation, so adding
  selection would create state the pattern does not own;
- a flat menu can share cursor movement, but nested menus cannot share the toolbar machine
  because identical cursors can have different open popup paths and focus-return targets.

Evidence consists of independent array-based references, bounded differential enumeration,
2,000 seeded random models and 20,000 transitions per shared machine, plus DOM and terminal
keyboard/direct-target witnesses. The promoted public facades are `tabs`, `radio-group`,
and `toolbar`; `linear-choice` and `linear-action` remain internal shared mechanisms.

## Verified family: expansion controls

`disclosure` is the two-state algebra `open ∈ boolean` with toggle and idempotent set
events. `accordion` is not a sequence of disclosure machines: its single-expansion and
non-collapsible policies constrain the open identities as one atomic keyed set, alongside
an independently owned cursor. Two accordions may have the same focused header but
different open headers, which disproves cursor-only reduction; two single accordions may
not independently open two disclosure booleans, which disproves boolean-product reduction.

Both mechanisms match independent references under bounded enumeration. DOM witnesses
project click, focus, `aria-expanded`, and panel visibility; terminal witnesses own the
equivalent enter/space and directional key mapping.

## Verified family: checked controls

Checkbox, switch, and toggle button share set/toggle mechanics, but not the same public
carrier or host projection. Checkbox may observe `mixed`; switch and toggle button are
binary projections, and toggle button renames checked authority to pressed authority.
Independent reference comparison covers every carrier/event/policy combination. DOM and
terminal witnesses verify role-specific ARIA or key dispatch without duplicating the state
machine.

## Verified projection: window splitter

Window splitter and slider are observationally equivalent over every range state and
event; the only additional obligation is the DOM `separator` projection. Sectile therefore
reuses the bounded slider algebra and exposes a role-specific host facade instead of
inventing a second primitive machine.

Both keep the decimal text of a value and not its tick, because a tick names another value
as soon as the owner changes the bounds. One reconciling step takes a value of the owner
and new bounds alike: the nearest value of the range takes the place of one it lacks.

## Verified composite: spin button

Spin button is not a slider projection because the same committed tick may coexist with
different valid or invalid text drafts. Its state is `value × optional draft`, where the
value is the decimal text of a tick; range events clear a draft, commit parses onto the
exact range lattice, and invalid commits reject without losing the draft. Independent reference enumeration and both host witnesses cover
valid commit, invalid draft preservation, cancellation, and range movement.

## Verified family: popup surfaces

Dialog, alert dialog, and tooltip share deterministic open/close mechanics but not command
authority. Dialog requests initial focus and restoration, alert dialog additionally requests
announcement, and tooltip owns neither focus command. Focus containment, inertness, hover
geometry, and delay timers remain host capabilities. DOM and terminal witnesses verify the
distinct command projections and escape handling.

## Verified composite: multi-thumb slider

Multi-thumb slider owns a stable thumb sequence and one atomic vector of values. With crossing
disabled, every adjacent pair preserves ordering and the configured minimum gap. A move
clamps against both the range and neighboring thumbs, so independent slider machines cannot
represent the invariant without an external coordinator. Bounded differential comparison
against an independent vector reference covers every valid two-thumb state, active thumb,
movement event, direct focus, and direct tick assignment. DOM and terminal witnesses expose
the same controlled/uncontrolled transitions without taking ownership of the constraint.

## Verified composite: grid

Grid interaction adds `cursor × single selection × edit mode` to the existing coordinate
structure. Directional movement changes only one axis, selection does not imply editing,
and navigation is suspended while an edit is active. The primitive has a subpath of its own,
`grid-control`, so that the `grid` structure does not bring the interaction along; Tree Grid
remains a strict extension because it also owns row expansion and visible projection. An independent coordinate reference and
DOM/terminal witnesses cover navigation, direct targeting, selection, and editing.

## Verified family: menu controls

Menu, Menubar, and Menu Button share an ordered-tree cursor and a single connected open
submenu path. The cursor stands in the innermost open submenu or on its item, so a submenu
that the person has left is closed. Opening descends to the first child, closing returns to
the owning parent, sibling movement wraps within one menu level, and running a leaf closes
what can close in one step. A menu that opens over the page then asks for the focus from
before. One that is a part of the page, as a Menubar or a Navigation Menu, stays open and
goes back to the root item that owns the closed submenus.

This disproves reduction to Toolbar: identical item cursors can have different open submenu
paths. Menu Button adds trigger projection while Menubar changes directional key meaning;
neither duplicates the renderer-neutral machine. When the items change, the path stays as far
as its items are there, and a cursor whose item is gone goes to the one beside it. An owner
that answers a request to open late gets the menu at the end that was asked for, among the
items of that moment.

## Verified composite: carousel

Carousel owns a slide cursor, user-owned pause state, and a set of independent host pause
reasons. Manual movement remains valid while paused; composed pause reasons prevent hover or
focus resumption from overriding an explicit user pause. A move of a person stops the rotation
where the application asks for that, and the button that stops it also starts it again. The
primitive also decides when a slide has to turn: a rotation waits its whole time once, goes on
where nothing about it changed, and ends at the last slide of a carousel that does not wrap.
It contains no clock: the DOM and terminal hosts give it a scheduler and stop it when they
disconnect. A host tells how many slides it shows at once. A step then passes that many and
ends where the last ones are shown together. How many slides of one size fit a place, how far
a slide is scrolled and which one a scroll has reached are functions of the primitive; the
browser does the scrolling and the DOM host reads the lengths. Bounded reference comparison
covers wrapping, stopped boundaries, direct slide focus, position projection, shown slides,
scroll offsets, and pause algebra; both hosts witness projection.

## Verified composite: feed

Feed is deliberately finite and windowed. Its state is `cursor × loaded range × window
revision × request generation`; request events emit capabilities without fabricating loaded
items, and an answer replaces the window only through a strictly newer revision and the active
request generation. A window that the application changes by itself says so and leaves a
pending request open. A request names the item at the edge of the window, so its answer holds
no item that is loaded already. This keeps network and stream ownership outside primitives
while making duplicate requests, stale responses, and impossible requests at known bounds
observable. The current item stays, or goes to the nearest one that is left. A genuinely
unbounded feed remains out of scope until stream theory is added.

## Verified coordination theories

`collection-window` generalizes Feed's loaded-range ownership without owning transport or
item storage. It maintains one pending generation-bound request, strict replacement
revisions, and known total bounds. Resolving a pending request requires the exact request
generation; omitting the token cannot bypass stale-response protection. A null token says that
the replacement answers no request: the pending one stays open and the revision may stay.

`layer-stack` gives every trigger-owned popup one deterministic ownership order.
A layer opens above its parent, which is open already; several layers may share one parent.
A dismissal closes the topmost visible layer or nothing. It passes only a tooltip that does
not take it, since a tooltip describes something below it. The topmost visible modal leaves
input to itself and to the layers opened from it. An ancestor close propagates through
descendants in reverse stack order. A layer that moves to another parent keeps its place in
the order of opening. DOM popup controls share one manager per document; terminal
applications use an explicit stack per scope.

`reorder` separates host hit-testing from semantic placement. Sequence moves use stable
identities and preserve the exact identity permutation. Tree moves additionally validate
the new parent, prevent cycles, and require any placement target to be a sibling under that
parent. DOM maps pointer hit-testing and Alt-modified movement keys onto those events,
Terminal exposes explicit movement keys, and Vue provides sequence/tree compound roots.

Form validation and submission use monotonically increasing generations. Completion events
must use the token returned when submission starts, so reset or newer work makes prior
asynchronous results unusable instead of merely unlikely to win a race.
