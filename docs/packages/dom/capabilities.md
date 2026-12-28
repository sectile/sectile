---
title: DOM capabilities
description: Native links, scroll spy, loaded content, cut-off text, layer hosting, find-in-page panels, fullscreen, comboboxes, media gestures, and reorder interaction in the DOM host.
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

## Content that is loaded

`createDataSource`, from `@sectile/dom/data-source`, reads values from a source,
one query at a time. A later query takes the place of the awaited one: its signal
aborts and its answer is dropped. The value that was read last stays while
another one is awaited and after a failure.

```ts
import { createDataSource } from '@sectile/dom/data-source'
import { createAsyncContent, getContentView } from '@sectile/dom/async-content'

const orders = createDataSource<string, readonly Order[]>({
  read: async (status, { signal }) => (await fetch(`/orders?status=${status}`, { signal })).json(),
}, {
  onChange({ status, data }) {
    const view = getContentView({ status, data: data?.result, loaded: data !== undefined })
    render(view, data?.result)
    region.update(view)
  },
})
const region = createAsyncContent({ root, view: getContentView({ status: 'pending' }) })
orders.request('open')
```

- `getContentView` names what to show in the place of the content: `loading`,
  `empty`, `error` or nothing, whether the content is there, and whether other
  content is on its way. `loaded` tells a value that was read as `null` from one
  that was not read yet.
- `request` joins an awaited request for the same query. `reload()` reads the last
  query anew, also while it is awaited, for a value that changed since.
- `createAsyncContent` tells a screen reader how loading went. A wait is told
  once it is longer than a moment, and its end only after a wait that was told. It
  also takes the focus of a control that leaves with its state, such as the retry
  button of a failure.
- `createPagedSource` reads a list page by page. The source answers the items
  with a `total`, a `nextCursor` or `hasNextPage`, and the connection keeps the
  page, the page size and the cursors. `getSnapshot().pagination` is what
  `getPaginationView` takes. It reads nothing before the first `load()`, unless
  `initial` holds the first page: until then a move only says where the list
  begins. An answer that contradicts itself, such as one with more items than
  were asked for, fails and is not worth a retry. `setQuery` and `replaceSource`
  take the page size with the query, so the list is read once for both.
- `startAsyncWork` runs one piece of work. Its outcome is a value and never
  rejects.
- `disconnect()` aborts what is awaited. A source owns at most one
  `AbortController` and one timer.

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

A popup menu, select or cascade select that is replaced while it opens may still
owe focus to an item that is not on screen yet. Call `takeFocusRequest()` on the old
connection and `focusCurrent()` on the new one. Sectile's Vue components do both.
A menu that only gets other items or rules needs no new connection, see
[Menus](#menus).

## Keys and focus of a control that you render

A host that renders its own elements around a controller answers the same questions
as the connections of this package. `@sectile/dom/interaction` has the answers:

```ts
import { ownsKey, usesKey, watchFocusTurn } from '@sectile/dom/interaction'

root.addEventListener('keydown', (event) => {
  if (!ownsKey(event, root, itemOf(event.target))) return
  const mayFocus = watchFocusTurn(root)
  const result = controller.handleKeyboardInput(event)
  if (usesKey(result)) event.preventDefault()
  if (result.ok && mayFocus()) focusCurrentItem()
})
```

- `ownsKey` gives a key to the innermost control that uses it. A text field inside
  an item keeps every key, a button or a link inside an item keeps Enter and Space,
  and a control beside the items keeps all of its keys.
- `usesKey` says whether the browser must not act on the key as well. A disabled
  control uses no key. A key that means something to the control is used also when
  nothing can move.
- `watchFocusTurn` notes where the focus is before the event. The function that it
  returns is false once the application has moved the focus to another control, and
  after a click (`watchFocusTurn(root, true)`) while another control keeps it.
- `holdsFocus` says whether the focus is inside a control, and `leavesRoot` whether
  a `focusout` takes it out. Both look into the shadow tree that holds the control.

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
  then to the current item, then to the element marked with `autofocus` or the
  first tabbable one, then to the surface.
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

## Popups whose element is mounted only while they are open

A tooltip or a popover with `hover` needs the element of the popup to connect. A
renderer that creates that element on opening connects the trigger first, with
`createTooltipTrigger` from `@sectile/dom/tooltip` or `createPopoverTrigger` from
`@sectile/dom/popover`:

```ts
import { createTooltip, createTooltipTrigger } from '@sectile/dom/tooltip'

let open = false
let tooltip: ReturnType<typeof createTooltip> | undefined
const accept = (next: boolean) => {
  open = next
  if (next) tooltip = createTooltip({ root: renderHelp(), trigger, triggerConnection, defaultOpen: true, onOpenChange: accept })
  else { tooltip?.destroy(); tooltip = undefined; removeHelp() }
}
const triggerConnection = createTooltipTrigger({
  trigger, openDelay: 500, closeDelay: 140,
  readOpen: () => open,
  request: (next) => { accept(next); return true },
})
triggerConnection.connect()
```

- The trigger connection owns the delays, the group and what opened the popup.
  They outlast each popup made with it, so a pointer that returns during an exit
  still opens the next one after its delay.
- While a popup is connected, that popup answers instead of `readOpen` and
  `request`. `request` returns `false` for a change it refuses.
- Call `sync()` after an open state changed by other means while no popup was
  connected. `disconnect()` drops what is pending, and `connect()` starts again.
- Clicks and keys on the trigger of a popover stay with the caller until the
  popover is connected.
- `createPopupTriggerGroup` gives many triggers one popup. Its `syncTiming()`
  replaces the delays and `hover` while the popup stays as it is; what the call
  leaves out returns to its default.

A popup that a program opens may find that its anchor is hidden, disabled or
inert. `isAnchorAvailable(anchor)`, from `@sectile/dom/popover`, tells whether a
popup can open from an element now, and `watchAnchorAvailability` tells when to
ask again:

```ts
import { isAnchorAvailable, watchAnchorAvailability } from '@sectile/dom/popover'

const stop = watchAnchorAvailability([anchor], () => {
  if (!isAnchorAvailable(anchor)) return
  stop()
  open()
})
```

- It follows the size of each anchor and the state and place of the elements
  above it, so its cost is the depth of the anchor. Stop it once the popup is
  open or no longer wanted.
- A style sheet that shows an element without changing its size is not noticed.
- Pass `{ allowInert: true }` for the anchor of an open modal popup, which makes
  the page behind it inert.

## Text that is cut off

`createOverflowReveal`, from `@sectile/dom/overflow-reveal`, asks you to show a
text whole while the pointer or the keyboard focus rests on a box that cuts it
off:

```ts
import { createOverflowReveal, placeWholeText } from '@sectile/dom/overflow-reveal'

const reveal = createOverflowReveal({
  root: table,
  find: (target) => target.closest('td'),
  show({ box }) {
    panel.textContent = box.textContent
    placeWholeText(panel, box)
    return { covers: true, hide: () => panel.hidePopover() }
  },
})
```

- One connection serves every box inside `root`. It measures only the box that is
  rested on, after `delay` milliseconds, 300 unless given, and observes nothing
  else.
- `prepare` answers as soon as the pointer or the focus comes, before the delay,
  as by taking the ellipsis away, and returns how to put it back. Nothing is
  measured by then, so it also gets a box whose text fits.
- `show` receives how much is hidden and the direction of the text, and returns
  how to put it back. It is not called for text that fits, or that holds a link,
  a button or another control.
- `covers` says that the whole text lies over what stands beside it. Escape then
  hides it and closes nothing below it, and a scroll hides it for a moment.
- `placeWholeText` opens an element with `popover="manual"` over the text, with
  its first line where the text is, and keeps it inside the window.
- A finger reveals nothing. Offer the whole text in another way where people
  touch.

## Numbers in a format

`createNumberField` and `createQuantityField` read `policies.format`, a
`NumberFieldFormat` with three functions over plain decimal text: `format(value)`
is what a settled number shows, `edit(value)` is the text to edit, and
`read(text)` gives a typed text back with its numbers as plain decimals, or
`null` when a number in it is not written in the format. A text without a number
comes back too, for the evaluator to judge.
`createNumberFieldFormat`, from `@sectile/core/number-field-format`, makes one
from a locale and the options of `Intl.NumberFormat`:

```ts
import { createNumberFieldFormat } from '@sectile/core/number-field-format'
import { createNumberField } from '@sectile/dom/number-field'

const format = createNumberFieldFormat({ locale: 'de-DE', style: 'currency', currency: 'EUR' })
createNumberField({ input, defaultValue: '1234.5', policies: { format } })
// At rest 1.234,50 €, with the focus 1234,5, and its form submits 1234.5.
```

- A value shows every digit it has unless the options limit them. Those options
  change what is shown, never the value.
- Reading takes the digits, separators, signs and currency of the same locale,
  and the digits and separators of an Arabic keyboard in every locale. Group
  separators count only where they can stand, so `1.5` is no number in `de-DE`
  and `1,5` is none in `en-US`.
- Percentages, units and the short notations are refused, because their text
  does not stand for the number that is edited.
- The text to edit appears on focus. A press waits for its end, so the browser
  places the caret by the text under the pointer, and the caret then goes beside
  the same digit. An input that is disabled or read-only keeps the format.
- The input keeps its `name`. The connection replaces its entry while a form
  collects its entries. A script that reads `input.value` gets the text that is
  shown; read `getValue()` instead.
- `configure()` puts another format in place while someone types. The typed
  number stays the same number, so `1.500` in `de-DE` becomes `1500` in `en-US`.
  A text that says no number stays as it is.

## Number and quantity fields

`createNumberField` and `createQuantityField` make a control and connect it to
its input. An input that comes and goes needs the two steps on their own:
`createNumberFieldController(options)` keeps the value and the typed text, and
`connectNumberField({ controller, input })` shows them in one input until
`disconnect()`. `getNumberFieldInputAttributes(controller)` and
`controller.getInputText()` give what a server renders. The quantity field has
the same functions under its own name.

- `configure(configuration)` takes other rules, a label, `disabled` and
  `readOnly`. What it leaves out takes its default. A typed text stays while the
  field can be edited, and a disabled or read-only field shows its value.
- A text of a controlled value that a person committed shows until the owner
  answers with `syncControlledValues()`, also with the value that it had. The
  answer then takes its place.
- <kbd>Escape</kbd> gives a typed text up. Without one the key belongs to what is
  around the field, such as a dialog.
- Bounds and precision that no number can meet are refused when the field is made
  or configured, not while someone types.
- A text of more than 1,024 characters is refused.

A quantity field shows its amount in any unit of the same dimension and keeps it
in the canonical one:

- Its form submits the number of the canonical unit, whatever unit shows. The
  server needs no unit beside it.
- A person who chooses another unit commits a typed number first, and a text that
  names no amount keeps the unit. An application that gives another
  `displayUnit` changes a typed number to the same amount in that unit and
  commits nothing.
- A read-only field can still show its amount in another unit, so its unit select
  stays in use. Only `disabled` stops it.
- A unit in the text counts, so `30 cm` in a field of metres is 0.3 metres, and
  the field then shows centimetres.
- Without a unit of its own the field shows the one of its unit system, also
  after `configure()` puts another system in place. A unit that somebody chose
  stays.
- `createStandardQuantityPolicies(unit, system)` knows `metric`, `us-customary`
  and `all`. A gallon, a cup and a fluid ounce there are those of the United
  States. The British ones are other amounts, and an application that needs them
  names them in a registry of its own with `createUnitRegistry`.

## Codes in several cells

`createPinInput({ root, inputs })` shows one code in as many inputs as it has
characters. Inputs that come and go need the two steps on their own:
`createPinInputController({ length })` keeps the code, and
`connectPinInput({ controller, root })` shows it. Give each input to the
connection with `setInputAttributes(input, index)`, and take it back with
`releaseInput(input, index)`.

- A code is one text without gaps. A removed character pulls the ones after it
  forward, and the next one goes in where it was.
- White space in a pasted code is left out. So are dashes, unless `accept` takes
  them. One character that `accept` refuses refuses the whole text.
- A press on an empty cell goes to the first one, so nobody types behind a gap.
- A script may fill the cells in any order, as password managers do. A character
  after a gap stays in its cell and is not reported until the cells before it are
  filled.
- The first input takes a whole code from the browser. Set
  `autocomplete="one-time-code"` on it alone.
- Inputs ask for the number pad. For a code with letters set `inputmode="text"`
  on them; an `inputmode` of the page stays.
- `configure({ length })` takes another count of cells. A code that is too long is
  cut, and the owner of a controlled one hears of it. Inputs without a place are
  disabled until they have one again.
- The cells and the arrow keys run from left to right on every page.
- A character that `onValueChange` told of shows once the owner answers with
  `syncControlledValues({ value })`. Answer also when the code stays as it was, so
  the person goes back to where they typed.

## Colors

`createColorPicker({ root, label })` keeps one color and shows it in the parts
that the page gives it. `setPartAttributes(element, part)` makes an element a
part, and `releasePart(element)` lets go of one that leaves the page:

```ts
const picker = createColorPicker({ root, label: 'Accent', defaultValue, onValueChange })

picker.setPartAttributes(area, 'area')
picker.setPartAttributes(thumb, 'area-thumb')
picker.setPartAttributes(hue, 'hue-slider')
picker.setPartAttributes(text, 'text-input')
picker.setPartAttributes(lightness, { kind: 'number', format: 'oklch', coordinate: 'lightness' })
```

- A color has 256 steps for each of red, green and blue. The connection also keeps
  the numbers that a person set in another model, so a hue chosen for a gray stays
  and a row of small steps does not drift.
- `parseColorValue` reads a color text of the page, and `formatColorValue` writes
  one. Both know hex, `rgb()`, `hsl()`, `hsv()`, `device-cmyk()` and `oklch()`, and
  a text that one of them wrote gives the same color back. A color outside sRGB is
  limited to it, as a color input of the browser does.
- A color is opaque unless `allowAlpha` is set. Without it a color of the page
  loses its opacity, and `onValueChange` tells the owner.
- Arrow keys move the coordinate of a part by its own step. `channelStep` and
  `alphaStep` replace that step for red, green, blue and for the opacity.
- A typed text is taken with Enter or when the person leaves the field, and Escape
  gives it up. A text that is no color stays and marks the field as invalid. Typed
  numbers count at once, and an empty number field changes nothing.
- A color input of the browser has no opacity, so it leaves that of the color
  alone.
- `configure({ ... })` takes other rules and names while a drag or a typed text goes
  on.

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

## Menus

`createMenu`, `createMenubar` and `createNavigationMenu` make a menu that is a part
of the page. It is always open, and only its submenus open and close.
`createMenuButton` and `createContextMenu` make one that opens over the page.

```ts
import { createMenubar } from '@sectile/dom/menubar'

const menubar = createMenubar({ root, label: 'Edit', items, onInvoke: run })
menubar.setItemAttributes(element, 'file')
menubar.setSubmenuAttributes(submenu, 'file')

// Later, with other items. What is left out takes its default.
menubar.configure({ label: 'Edit', items: others, disabledItems: ['paste'] })
```

- `configure` keeps the connection, the submenus that still have items, and the
  person's place. A person whose item is gone goes to the one beside it, and the
  focus goes along when it was in the menu.
- An owner that holds the open state of a popup menu passes it to `configure` as the
  second argument. `syncControlledValue(open)` answers a request to open or close,
  also after the items have changed. The menu then starts where the person asked for:
  at the first item, or at the last one after ArrowUp.
- `releaseItem(element, id)` and `releaseSubmenu(element, id)` let go of an element.
  They do nothing when another element shows the same item by now, so the order in
  which a renderer adds and removes does not matter.
- A submenu may stand anywhere in the page. Its keys and clicks count once.
- Escape closes the innermost submenu and goes back to its item. Without an open
  submenu it closes a popup menu, and a menu in the page leaves the key to what is
  around it.
- Running an item closes a popup menu. In a menu that is a part of the page it closes
  the submenus and goes back to the root item they belong to.
- A press or a focus outside its items and submenus closes the submenus of a menu that
  is a part of the page. The focus stays where the person put it. The free space beside
  the items counts as outside. An overlay opened from a submenu closes first.
- While a submenu of a menubar or a navigation menu is open, a pointer that passes along
  the row shows the submenu of each item on its way. It does nothing while the focus is
  in a control elsewhere, and a click on the item it opened keeps the submenu open.
- `getMenuSubmenuPlacement(kind, level)` says whether the submenu of an item opens
  `below` or `beside` it, for an arrow that points there.
- The arrow keys stop at a disabled item, so that a person learns that it is there.
  It does nothing. A menu that is disabled as a whole can still be closed.
- A text field, a button or another control that you put beside or inside the items
  keeps its own keys, except Escape and Tab.

## Checkable menu items

A menu item whose registration has `checked` is a `menuitemcheckbox`, and a
`menuitemradio` with `radio: true`. Register it again when the state changes;
`getMenuItemAttributes()` takes the same options for server markup. `checked: 'mixed'`
says that the item is on for a part of what it acts on. A radio item has no such state,
so it counts as unchecked there.

- Space sends `{ type: 'invoke', close: false }`: `onInvoke` runs and a popup menu
  stays open. Enter and a click send `invoke`, which closes it.
- An item with a submenu and an item of a navigation menu are never checkable.

## Finding an item by its name

A listbox, a select, a tree view, a checkbox tree, a transfer and every kind of
menu take `typeahead: { textValue }`, where `textValue` gives the name of an item.
A person who types while the control has the focus then gets to the item with that
name. All of them, and those of Terminal, follow the same rules:

- Keys belong to one text while each follows the last within `timeoutMs`, 1000 by
  default. A key that does something else in the control ends the text.
- One letter goes on to the next name that begins with it. A longer text stays at
  the current item as long as that matches.
- The same letter typed again finds a name that begins with all of them, so `11`
  finds the eleventh day. When there is none, each press goes on to the next name
  with that letter.
- When nothing matches, the current item stays and so does the text until the
  pause. A typing mistake therefore does not make a new search of the rest of a
  word.
- Space belongs to the text only while a person is typing one. A Space that finds
  no name does nothing and ends the text, so pressed again it acts on the item.
- A listbox, a select, a transfer and a tree view skip what cannot be chosen. A
  menu and a checkbox tree can stop at a disabled item, as their arrow keys do.

Names are compared letter by letter in the same way for every language. Case and
width do not matter. A mark that was not typed is forgiven, so `e` finds `École`,
while a typed mark has to be there. Hangul is found by the keys that make a
syllable, and by initial consonants alone.

A language can want another rule. Its speakers may take `ö` for a letter of its
own rather than an `o` with a mark, as in Swedish or Turkish, or expect a typed `ی`
to find `ي`. Pass `matches(name, typed)` for that. `matchesTypedText`, from
`@sectile/core/typeahead`, is the rule that it replaces:

```ts
import { matchesTypedText } from '@sectile/core/typeahead'

const own = /[åäö]/iu
const typeahead = {
  textValue: id => names[id],
  matches: (name, typed) => matchesTypedText(name, typed) && own.test(typed[0]) === own.test(name[0]),
}
```

A control that the page makes anew while a person types loses the text. Give both
the same `session`, from `createTypeaheadSession()`, to keep it. The Vue components
do so by themselves.

## Comboboxes

`createCombobox`, from `@sectile/dom/combobox`, keeps a text, the text that is
searched for, the open state, the current candidate and the chosen value apart:

```ts
const combobox = createCombobox({
  input, popup, items: [{ id: 'icn', label: 'Incheon' }, { id: 'pus', label: 'Busan' }],
  policies: { matches: (label, query) => label.startsWith(query) },
  onValueChange: ({ value }) => { airport = value },
})
combobox.setItemAttributes(option, { id: 'icn' })
```

- The text names the value. It is the label of a value that the page starts with,
  that an application gives later, or whose candidate arrives late. A text that
  someone types is searched for, also when it equals that label.
- A value stays when the candidates no longer hold it. Leave `matches` out when a
  server searches, listen to `onSearch`, and pass what it finds to
  `configure({ items })`. Each new array counts as the answer to the present
  search and offers its first match.
- <kbd>Down</kbd> and <kbd>Up</kbd> open the list at the value, or else at the first
  and the last candidate. They pass `disabledItems` and what `eligible` refuses,
  and nobody can take those.
- A candidate can be taken only while the list is open and the candidate matches.
  A click also takes one while an input method is still composing. The composed
  text is settled first.
- Someone who deletes the whole text gives up the value with it. An input method does
  so once it has ended with an empty text. The same holds for an editor that the
  combobox borrows with `manageText: false`. An application that empties the text
  leaves the value alone.
- `handleEvent('clear')` gives up the value and empties the text, as a button
  beside the input does. The list stays as it is.
- Give each candidate that is on the page its element with `setItemAttributes`,
  and take it back with `releaseItem` when the element goes. `aria-activedescendant`
  names the current candidate as long as it has one and the list is open.
- `autocomplete: 'none'` tells assistive technology that the list stays the same
  whatever is typed.

An application that keeps the text itself passes `inputState` and answers
`onInputStateChange` with `syncControlledValues()`. The input shows what was typed
until that answer, and then the text of the owner. A change that an input method
makes is compared with the text of the owner, so an owner that shortened or refused
the previous text gets the right range.

## Texts

`createText({ element })`, from `@sectile/dom/text`, keeps the text, the selection
and the composition of an input or a textarea.

- `onValueChange` tells of every new state. An owner that passes `value` answers with
  `syncControlledValues({ value })`. The element shows what was typed until that
  answer, and then the text of the owner.
- Make a state from a plain text with `createTextState(text, element, current)`. It
  takes the text as the element holds it: a textarea ends lines with a line feed, an
  input has one line, an address has no space around it, and half of a surrogate pair
  becomes U+FFFD. With the current state, the caret keeps its place beside the same
  characters.
- `configure({ disabled, readOnly }, { value })` says anew whether a person may edit
  the text. A composition in a field that can no longer be edited is settled.
- `handleEvent({ type: 'replace', … })` edits the text as a person would. It returns
  false for a text that the element would hold in another way, such as a line break
  in an input.
- `render()` writes the element again after something else wrote to it.

## Toasts

`createToast`, from `@sectile/dom/toast`, shows notices in a viewport and counts
how long each stays.

- `durationMs` of a toast is its time, `defaultDurationMs` that of the others, and
  `null` keeps one until it is dismissed. Use `null` while something is loading, and
  name a duration in the update that brings the result.
- A toast has its whole time again when its text, kind or duration changes, or when
  an update names a duration.
- The time stands still while the focus or a pointer is in the viewport, and while
  the window does not have the focus unless `pauseOnWindowBlur` is `false`. An
  application pauses and resumes it with `pause` and `resume` as well, and each
  reason ends for itself.
- A toast beyond `maxVisible` removes the oldest one that has a duration. When all of
  them stay until dismissed, `persistentOverflow` tells which one leaves.
- `onItemsChange` tells of another list, and not of the time that passes. `onAnnounce`
  and `onDismiss` follow it, the latter with `manual`, `timeout` or `overflow`.
- The viewport is one polite live region. A toast about an error waits, like any
  other, until assistive technology has finished what it is saying. Show a message
  that a person must not miss where they are, for example in an alert dialog.

The pause and the restart are a convenience. A page whose toasts hold something a
person has to read or do still needs a way to turn off or extend the time limit, or
another place where the same thing can be found.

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
- `syncOrder` takes the order that the owner holds. Another order or parent ends a
  move in progress. The same order keeps it, also when the records of a tree are
  other ones: the preview and the proposal then carry the new records.
- `getPreviewState()` explicitly requests a full Core-derived state and reuses it
  until the destination or the accepted state changes. It can cost O(n); pointer movement only
  resolves the destination and admission, without materializing that full state.

Every move, by pointer, by key or through `handleEvent()`, goes through the same
Core transition. A lifted item that belongs to the selection of `getSourceIDs`
takes the selection along, in the order of the list; a descendant travels with its
selected ancestor. The transition judges a destination as one move from the
accepted order, not from the last preview. A move that ends where it started
changes nothing and is reported as a cancel.

Alt+direction keys continue to move immediately, and also take the selection
along. Opt into `keyboardMode: 'preview'` to lift with Space, preview with
direction/Home/End keys, commit with Enter or Space, and cancel with Escape. A
key at the end of the way moves nothing and still belongs to the list, so the
browser does not go back a page for it. In a tree, the arrow of the reading
direction puts an item under the one before it, and the other one takes it out.
In columns the horizontal arrows take a card to the next column and pass over a
column that `policies` refuses. `direction: 'rtl'` swaps the horizontal arrows. A
key that finds only refused places leaves a lifted item where it was and reports
the place with `allowed: false`.

The position of the pointer decides the drop place, whatever element holds the
pointer capture, also inside a shadow tree. A list takes the nearest item. A tree
and columns take the item or drop target under the pointer, or else the nearest
item, so an item that is carried out of the list, tree or board keeps the last
place there. For a card, the nearest column decides first. A drop target with a
`beforeID`, and one that holds none of the items of its `parentID`, such as an empty
column, is a place itself. One without a `beforeID` that holds them, such as the
body of a column, is only the area around them, and the nearest item in it decides.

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

A dragged item that is held at the edge of a scroll container scrolls it, so an
item reaches a place that was out of view. The containers under the pointer come
first, such as one column of a board, then those around the list, and last the
page. A container outside the list scrolls only while part of the list is hidden
behind that edge, and an edge scrolls only once the pointer heads for it. The
drop place follows whatever scrolls during a drag, a wheel included. Pass
`edgeScroll: false` to scroll yourself; `clientPoint` is the pointer, and
`refreshDropTarget()` is needed only when items move without a scroll.

A pointer drag owns one capturing scroll listener on the document, one on every
shadow tree around the list, and at most one animation frame, which is requested
by a pointer move and again only while something scrolls. All end with the drag.
Disconnect removes all seven root listeners, the document visibility listener and
the window blur listener.

## Moving items between two lists

`@sectile/dom/transfer` connects two listboxes to one set of `nodes`. `sourceID` and
`targetID` name the two top nodes whose children are the items.

```ts
import { createTransfer } from '@sectile/dom/transfer'

const transfer = createTransfer({
  sourceRoot, targetRoot, sourceID: 'everyone', targetID: 'team',
  defaultNodes: people,
  policies: { canMove: id => !locked.has(id), capacity: { target: 5 } },
  onMove: ({ from, ids, nodes }) => save(nodes),
})
transfer.setItemAttributes(row, { side: 'source', id: 'kim' })
```

Each list has the keys of a listbox. Control and the arrow that points to the other
list moves what is chosen, and `move(from)` and `moveAll(from)` do the same for a
button.

- `move(from)` takes the chosen items that may go, and the others stay chosen.
  `moveAll(from)` takes every item that may go. `disabledItems`, `eligible` and
  `canMove` decide that for each item.
- `move(from, ids)` names the items, so it takes all of them or none.
- `capacity` is the number of items that a list may hold. A move that does not fit as
  a whole is refused.
- `controller.canMove({ type: 'move', from })` tells whether the move would take
  anything along, so a button for it can be disabled.

A person who moved the current item goes on at the next item that can be chosen, or
else at the one before it. The focus stays in the list that the items left. An item
that leaves a list, by a move or because `nodes` changed, also leaves its choice.
Escape with nothing chosen is left to what is around the list.

An owner that gives `nodes` gets the proposal in `onNodesChange` and `onMove`, and
answers it with `syncControlledValues`. Until then nothing moves. The owner hears what
the move did to the chosen and the current items once it has taken the nodes, and
never for a move that it refuses. `nodes` are your own records: a moved record is a
new one with all its fields and the new `parentID`, and every other one is the very
object that you gave.

`configure` puts other lists, rules or a reading direction in the place of the old
ones and keeps the choice, the current item and the text that a person is typing.
Register a row for each rendered item with `setItemAttributes`, before or after the
item is in the list, and let go of it with `releaseItem`. A row whose item is not in
its list shows nothing chosen; hide or remove it.
