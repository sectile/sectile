---
title: DOM capabilities
description: Native links, scroll spy, layer hosting, find-in-page panels, fullscreen, media gestures, and reorder interaction in the DOM host.
---

# DOM capabilities

These focused entries cover browser capabilities beyond the component connections in [DOM](../dom.md). Each connection observes only the elements you pass and releases its resources at teardown.

## Native links

`@sectile/dom/attributes` provides `getAnchorAttributes` for native link metadata
and `guardAnchorActivation` for disabled or cancelled events. Apply the returned
attributes and run the guard before navigation callbacks; these helpers do not
install listeners, choose routes or sanitize destinations.

## Scroll spy

`connectScrollSpy`, from `@sectile/dom/scroll-spy`, observes headings in an explicit
content element and document or element scroll root. Install `@sectile/virtual`
for this focused entry. Supply a unique `id` and `onChange` callback; snapshots
contain heading hierarchy, every visible section and continuous row coordinates.
Headings use normal block flow, with h2/h3 observed by default.

- Call `refresh()` after external layout changes that produce no native
  notification, and `disconnect()` at teardown. Generated heading IDs are
  restored only while still owned.
- `getScrollSpyActiveHeading(snapshot)` returns the first visible heading during
  scrolling and the last visible heading when the article end comes into view
  after scrolling.
- `scrollToHeading(id, { focus: true, hash: 'push' })` scrolls the connected root
  and opts into keyboard focus and a history entry. Use `hash: 'replace'` to
  update the current entry. Both effects are optional.
- Use `exclude` for one presentation subtree inside the article, such as its own
  table of contents. Its size remains observed, but its headings and internal
  mutations do not feed back into the outline.

## Replacing a connection during its own event

A renderer that reacts to an event by replacing a connection can lose that event.
The browser runs only the listeners it found when the event arrived, so a
connection made during the event does not hear it. `replaceConnection`, from
`@sectile/dom/connection`, hands the native listeners of the old connection to the
new one:

```ts
import { replaceConnection } from '@sectile/dom/connection'

replaceConnection(() => {
  toolbar.disconnect()
  toolbar = createToolbar({ root, items })
})
```

- The new connection receives the event if the old one had not handled it yet,
  and keeps the place of the old one among the listeners of an element.
- A pointer drag of a slider or a splitter goes on in the new connection. It ends
  when the new connection is disabled or no longer has the dragged thumb.
- Either order works: create the new connection first when its options may be
  invalid, and disconnect the old one after that.
- The function returns the result of its callback. Listeners that no connection
  took over are removed before it returns, also when the callback throws.

A menu, menu button, context menu, select or cascade select that is replaced while
it opens may still owe focus to an item that is not on screen yet. Call
`takeFocusRequest()` on the old connection and `focusCurrent()` on the new one.
Sectile's Vue components do both.

## Changing the placement of an overlay

A popover, dialog, menu button, context menu, select, cascade select and the date
and time pickers have `syncPlacement`. It presents the same overlay at an edge of
the viewport, open or not:

```ts
import { edgePlacement, swipeToDismiss } from '@sectile/dom/placement'

const sheet = edgePlacement({ side: 'bottom', swipe: swipeToDismiss() })
const narrow = matchMedia('(max-width: 640px)')
const sync = () => { popover.syncPlacement(narrow.matches ? sheet : null, { backdrop, handle }) }
narrow.addEventListener('change', sync)
sync()
```

- `null` returns to the placement and the modality the overlay was made with.
- `modal` is `true` unless given. A modal overlay isolates the page, locks its
  scroll and keeps focus inside. Focus that was outside moves to `initialFocus`,
  then to the current item, then to the surface.
- `backdrop` and `handle` belong to the edge placement and may change while the
  overlay is open. Without `backdrop` the one the overlay was made with stays.
- An open overlay stays open. Its focus, selection, scroll offset, layer and open
  child overlays stay, and no open-change event is sent. The surface is never
  moved in the document.
- `data-placement`, `data-side` and `data-swipe-direction` are the style hooks.
- A swipe asks to close with the reason `swipe`, as a drawer does.
- The result fails without changing anything for invalid settings, for a
  connection without a popup, and for `null` when an open popup has no anchor.
  A popover with `hover` refuses every change.
- A change that arrives while the overlay is leaving applies to the next opening,
  and only the last one counts.

Sectile reads no media query: the caller decides when to change. Combobox, tree
select, tooltip, alert dialog and drawer keep one placement.

## Layer host and the browser top layer

`connectLayerHost`, from `@sectile/dom/layer-host`, admits popups, dialogs and
drawers to one shared paint profile. Its `policy.key` names the profile and
`capacity` bounds backdrop/panel pairs, including exits still on screen. Pass the
connection as each overlay's `layerHost`.

With `policy.topLayer: true` and the Popover API available, hosted roots are
shown in the browser top layer as `popover="manual"`, in layer order:

- Each `overlay` element is shown directly below its root.
- Surfaces are shown before initial focus and stay through exit retention.
  Elements are hidden and the attribute removed when they close.
- A toast viewport stays above them while any are shown.
- Sectile still owns dismissal, refusal, modality and focus; it never calls
  `showModal()` or uses `auto`/`hint` popovers.
- A hosted root or overlay that already carries a `popover` attribute is
  refused, because that attribute belongs to the caller. A toast viewport with
  its own `popover` attribute is left to the caller and is not lifted above
  hosted layers.
- Positioned popups resolve their containing block against the viewport while
  in the top layer.
- Without the Popover API, painting falls back to ordinary stacking with no
  attribute written.

The UA `[popover]` style applies to shown elements, so neutralize it in the
admitted CSS: `position: fixed`, `inset: 0`, `width`/`height: fit-content`,
`margin: auto`, a medium solid border, `0.25em` padding, `Canvas`/`CanvasText`
colors and `overflow: auto`.

## Panels revealed by find-in-page

`createDisclosure` and `createAccordion` accept `hiddenUntilFound: true`, which
closes panels with `hidden="until-found"` so find-in-page and text fragments can
match their content. On a match the browser fires `beforematch`, Sectile requests
opening through Core, and the browser reveals the panel and scrolls to the
match.

- The reveal cannot be cancelled. When Core or a controlled owner refuses,
  Sectile restores the closed value once the browser removes `hidden`, before
  the next paint, and the scroll remains.
- Browsers without support treat the value as plain `hidden`.
- A closed until-found panel uses `content-visibility: hidden` instead of
  `display: none`, so its own padding and border still take space; put them on
  an inner element.
- Vue's `DisclosureContent` and `AccordionContent` take the same
  `hiddenUntilFound` prop. `connectFoundReveal`, from `@sectile/dom/presence`,
  gives other owners the same binding.

## Fullscreen

`connectFullscreen`, from `@sectile/dom/fullscreen`, observes one HTML target.
Its snapshots expose availability, actual fullscreen state and a pending native
operation. Call `enter()` directly from a user activation handler; `exit()`
refuses to exit a different target. Handle the returned Results and call
`disconnect()` at teardown. Disconnect removes observation and finishes pending
calls with `dom.fullscreen-disposed`. It does not cancel a browser request or
implicitly exit fullscreen.

## Checkable menu items

A menu item whose registration has `checked` is a `menuitemcheckbox`, and a
`menuitemradio` with `radio: true`. Register it again when the state changes;
`getMenuItemAttributes()` takes the same options for server markup.

- Space sends `{ type: 'invoke', close: false }`: `onInvoke` runs and a popup menu
  stays open. Enter and a click send `invoke`, which closes it.
- An item with a submenu and an item of a navigation menu are never checkable.

With `typeahead`, Space is part of the search only while one is in progress, that
is after a letter and before the timeout. Otherwise it activates the item, and any
other menu key ends the search. The same letter again moves to the next match,
while a longer query stays on the current item for as long as that matches.

## Repeating a held button

`createPressRepeat({ button, onRepeat })`, from `@sectile/dom/spin-button`, runs
an action again while the primary pointer holds a button: after 400 ms, and then
every 50 ms.

- The first run stays with the `click` of the button, so a touch that becomes
  scrolling runs nothing. The `click` that ends a press which has repeated
  arrives with its default prevented; a handler that respects that adds no run.
- `onRepeat` returns false when nothing is left to repeat. Releasing, leaving or
  disabling the button, a cancelled pointer and a window that loses its focus
  end the repetition as well.
- `disconnect()` ends a press in progress and removes every listener.

`createSpinButton` asks `onStepRequest` before a step from a key or from
`handleEvent`. Its `cancel()` takes the step over: `handleEvent` returns false
and no value is proposed.

## Media gestures

`connectMediaGesture`, from `@sectile/dom/media-gesture`, observes one HTML
surface with native pointer capture.

- `onStart` admits each contact; `onMove` receives immutable client-coordinate
  drag or two-contact pinch facts. The connection does not calculate zoom or pan.
- `onEnd` reports completion or interruption; `cancel()` releases the current
  contacts and `disconnect()` also removes observation.
- Configure the surface's touch policy before interaction and disconnect when it
  leaves its owning document. Keyboard controls and media presentation belong to
  the composition.
- Optional `onWheel` receives a local anchor, measured viewport and normalized
  vertical displacement; return true to consume it. Modified wheel input,
  including browser zoom, is untouched.

### Pointer admission

Buttons, links, editors and embedded controls decline pointer gestures by default.
Optional `admitPointer` receives the origin, client point, pointer type and
`protectedOrigin`, which reports that default exclusion. Return true to admit a
specific authored media button, for example an origin inside
`button[data-media-drag]`; other protected controls can continue to decline.

- With explicit admission, `dragThreshold` defaults to 4 client pixels. Before
  that distance, native focus and click activation remain available and
  `onStart` has not run. Crossing it asks `onStart` to claim the drag; a second
  admitted contact can claim a pinch.
- Pending admission prevents native image/link drag from replacing the pointer
  gesture. A claimed gesture suppresses its pointer click while preserving
  keyboard activation.
- Setting the threshold to 0 requests immediate capture. Cancellation and
  disconnect also remove pending observation.
- Pointer admission does not override the wheel protection rules.

### Viewport measurement

`readMediaViewport` measures a single non-scrolling HTML box with zero border
and padding, projecting up to four client points while preserving tuple types.
Positive axis-aligned scaling and translation are supported; unknown or rotated,
skewed, reflected or perspective bases return an unavailable Result. Each call
reads the current box without retaining it. Wheel pixels use this local basis;
lines use resolved pixel line-height and pages use viewport height. An unresolved
line-height declines line input rather than assuming a size.

## Reorder interaction

`@sectile/dom/reorder` separates accepted order from interaction preview in
sequence, tree and column layouts.

- `getInteractionSnapshot()` borrows the current source ID, input kind,
  destination, admission and client point.
- The optional `onInteractionChange` reports start, preview, commit/cancel and
  end; commit's `accepted` flag reports an immediate canonical change. A
  controlled owner still receives one `onOrderChange` proposal and may accept it
  later through `syncOrder`.
- `getPreviewState()` explicitly requests a full Core-derived state and reuses it
  until the destination changes. It can cost O(n); pointer movement only
  resolves the destination and admission, without materializing that full state.

Alt+direction keys continue to move immediately. Opt into `keyboardMode: 'preview'`
to lift with Space, preview with direction/Home/End keys, commit with Enter or
Space, and cancel with Escape.

With an `activationDistance`, a press starts a drag once it has travelled that far
along the axis, and a still press stays a click. A touch or pen press that first
travels across the axis is left to scrolling. A mouse press is not, because a
browser does not scroll on a mouse drag.

Mark an item with `data-sectile-reorder-fixed` to keep it in place. It starts no
pointer or keyboard move and does not travel with a selection, while its focus,
selection and controls keep working; other items may still pass it. Pass
`fixed: true` to `getReorderItemAttributes()` so the item announces no move
shortcuts. `aria-disabled="true"` also keeps an item in place, and makes its
content unavailable to assistive technology.

Pointer cancellation, lost capture, window blur, hidden documents, source
removal and accepted external order changes retire the interaction. Keyboard
focus leaving its source also cancels it. `cancelInteraction()` explicitly
retires a preview.

For application-owned auto-scroll, use `clientPoint` and call
`refreshDropTarget()` after scrolling; Reorder owns no auto-scroll timer or frame
loop. Disconnect removes all seven root listeners, the document visibility
listener and the window blur listener.
