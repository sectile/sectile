---
title: Vue capabilities
description: Component contracts for scroll spy, loaded content, cut-off text, calendars, form labels, links, fullscreen, media gestures, drawers, reorder, editing fields, comboboxes, tooltips, navigation menus, and modal popups.
---

# Vue capabilities

These contracts extend the component guide in [Vue](../vue.md). Each component
releases its native resources when Vue unmounts it.

A `HostProvider` whose `active` is false suspends the components inside it, and
`KeepAlive` does the same with the ones it puts aside:

- A component takes back what it holds of the page: layers and overlays,
  listeners on the document or the window, gestures, observers, and focus. It
  takes them again when the host becomes active.
- Accepted values stay as they are, and so do an open state and a selection.
- A control that listens only on its own elements, such as a slider or a list of
  options, still answers to input. Hide a suspended region that stays on the
  page, or make it `inert`, to keep input out.
- A request under way, such as a delayed search, still ends.

## Scroll spy

`useScrollSpy` from `@sectile/vue/scroll-spy` connects an article ref to
`@sectile/dom/scroll-spy`. Install `@sectile/virtual` for this entry.

- Use `snapshot` to render heading links, `activeHeading` to set
  `aria-current`, and `scrollToHeading` to navigate inside the connected scroll
  root.
- An optional `scrollRoot` ref selects a nested scroll container.
- With authored heading IDs, ordinary fragment links also work before hydration.

## Content that is loaded

`AsyncContent`, from `@sectile/vue/async-content`, reads a `source` for each
change of its `query` and shows what comes: a wait, nothing to show, a failure,
or the content, which stays while it is loaded again.

```vue
<script setup lang="ts">
const orders = defineDataSource({
  read: (status: string, { signal }) => readOrders({ status, signal }),
})
</script>

<AsyncContent :source="orders" :query="status">
  <template #default="{ data, busy }"><OrderList :orders="data" :dimmed="busy" /></template>
  <template #loading>Loading…</template>
  <template #empty>No orders.</template>
  <template #error="{ retryable, retry }">
    No connection. <button v-if="retryable" @click="retry()">Try again</button>
  </template>
</AsyncContent>
```

- `defineDataSource`, from `@sectile/vue/data-source`, takes the types of the query
  and of the content from `read`.
- Keep the object of the source between renders, because another object is
  another source. Queries are compared by what they say, so a template may write
  one in place.
- A server renders the wait or the `initial` content and reads nothing.
- Content that is loaded elsewhere is shown with `state` in place of a source. A
  failed `state` with a `retry` can be asked for again.

`useDataSource`, from `@sectile/vue/data-source`, gives the same requests to a
component of your own, and `usePagedSource` reads a list page by page:

```ts
const { content, pagination } = usePagedSource({
  async read({ query, cursor, itemsPerPage }, { signal }) {
    const { orders, next } = await readOrders({ status: query, after: cursor, limit: itemsPerPage }, { signal })
    return { items: orders, nextCursor: next }
  },
}, { query: status, itemsPerPage: 20 })
// <AsyncContent :state="content" /> and <PaginationRoot v-bind="pagination" />
```

- Answer a `total` when the server counts, a `nextCursor` when it gives one, and
  `hasNextPage` otherwise. The pagination offers every page of a total and the
  known pages without one.
- The page moves at once, while the items of the former page stay until the new
  ones are here. A page that turns out to be gone is left for one that exists.
- `cancel()` goes back to the page that is shown. After it held back another
  `query`, the next move or `reload()` reads that query from page 1.
- A source, a `query` and an `itemsPerPage` that change together are read once.
- `reload()` of both reads anew, also while an earlier read is awaited. A failure
  leaves the items that were read last.

## Text that is cut off

`useOverflowReveal`, from `@sectile/vue/overflow-reveal`, runs the
[connection for cut-off text](../dom/capabilities.md#text-that-is-cut-off) while
a component is mounted:

```ts
const line = useTemplateRef<HTMLElement>('line')
const shift = ref(0)
useOverflowReveal({
  root: line,
  disabled: () => props.still,
  show({ hidden, direction }) {
    shift.value = direction === 'rtl' ? hidden : -hidden
    return { hide: () => { shift.value = 0 } }
  },
})
```

- `root` and `disabled` may change. Text that is shown is put back first.
- Call the returned `refresh()` after a change that neither the content nor the
  size of the box tells, such as another font.

## Calendar period browsing

Set `browsePeriods` on `CalendarRoot` to make the previous and next controls
find the nearest selectable date beyond the displayed period. The controls
disable when the date bounds or the search limit prevent movement. Keyboard
navigation continues to move relative to the highlighted date.

## Form labels and submission

Within a `FormField`, compose `SelectRoot` with `SelectTrigger`:

- `FormLabel` targets the trigger button, and the hidden native select inherits
  the field's submission name and constraints in the initial server HTML. Put
  `FormLabel` before the trigger as usual; hydration preserves their generated
  IDs.
- An explicit name, form association, or constraint on `SelectRoot` overrides
  the field default. For an explicit trigger ID, supply the matching `for` on
  `FormLabel`.
- A trigger rendered through `as` or `asChild` must resolve to a native button,
  matching the Select connection's trigger contract.

Sectile composite controls declare their label semantics so `FormField` can
render group labels and inherited native submission metadata during SSR.

- Labels can precede controls, including controls inside native wrappers and
  fragments. `FormField` does not execute child component slots to inspect them.
- For an opaque wrapper around a Sectile group control, use
  `labelMode="labelledby"` on `FormField`; a native field can use `"for"`, and a
  fieldset can use `"legend"`.
- External controls must also register their semantic and submission targets
  through the Form hooks or supply their own native IDs, names and labelling.
- Explicit label targets and control metadata retain their precedence. Native
  event connections, validation, focus recovery, and reset coordination start
  after mounting.

## Links

`Anchor` from `@sectile/vue/primitive` renders a native link or adopts one native
`<a>` with `asChild`. An enabled link requires a nonempty `href`. Disabled links
remove their destination and tab stop; activation guards run before adopted
navigation callbacks. Router custom slots supply the anchor, destination and
navigation callback. Routing remains application-owned. Ordinary `Primitive`
adoption keeps its existing child-first event order.

## Fullscreen

`useFullscreen` from `@sectile/vue/fullscreen` observes an HTML template ref and
exposes readonly shallow `snapshot` and `error` refs, plus `enter()`, `exit()` and
`refresh()`.

- Call `enter()` directly from an activating handler. Native capability does not
  guarantee permission or activation; each operation returns its own result.
- Observation pauses with the optional `active` ref, inherited host inactivity or
  KeepAlive deactivation. Pausing or unmounting settles pending calls as disposed
  and removes observation, without cancelling a native request or implicitly
  exiting fullscreen.
- Before mount or while inactive, the snapshot is undefined.

## Media gestures

`useMediaGesture` from `@sectile/vue/media-gesture` connects an HTML template ref
to native drag, pinch and optional wheel facts.

- Supply `onStart` admission and `onMove`; optional `onEnd` and `onWheel`
  receive the native owner's notifications.
- Stable `measure()` projects up to four client points with tuple types
  preserved; `cancel()` ends the current contacts. Inactive measurement returns
  unavailable.
- The readonly shallow `error` reports connection admission, not media state.
- Observation follows the `active` ref, inherited host activity and KeepAlive.
  Target/activity retirement reports an active gesture's disconnect; terminal
  scope disposal is silent.
- Media state, zoom policy and presentation remain with their owners.

`admitPointer` can explicitly admit an authored media button using the event
origin and `protectedOrigin`. Its default 4-client-pixel `dragThreshold` preserves
native focus and click activation until a drag is claimed. `onStart` runs at
that claim boundary; ordinary protected controls still decline unless the
predicate admits them. Pending observation follows the same participation and
component lifetime as active contacts.

## Overlay roots

Every overlay root sends `openChangeRequest` before a change and exposes
`requestClose(reason)`. The roots of Popover, Dialog, Select, Cascade Select, Menu
Button, Context Menu and the pickers take `sheet`, and pass its current value to
their default slot. A family has Overlay and Handle parts for the sheet.
[Overlays](../../guides/overlays.md) describes the shared options and defaults.

## Drawer inline changes

Retained `DrawerRoot` content can move between inline (`inline`) and overlay
presentation with `:unmount-on-exit="false"`.

- When an action inside the inline content opens the overlay, accepting a close
  together with a return to inline restores that action after exit and rendering
  finish.
- A valid internal `restoreFocusTarget` or compound `DrawerTrigger` takes
  precedence over the original focused action. Unavailable targets are skipped,
  and a newer focus owner outside the content is preserved.
- Closing without requesting inline does not schedule a later focus transfer for
  an unrelated presentation change.

## Reorder interaction

`SequenceReorderRoot` and `TreeReorderRoot` expose `interaction`,
`getPreviewState()`, `cancelInteraction()` and `refreshDropTarget()` in their
default slot.

- Accepted `items` or `nodes` stay unchanged during preview, so a composition
  can render a lifted item or an insertion marker independently.
- `getPreviewState()` returns a Result containing the full proposed Core state;
  request it only when that complete order is needed.
- Holding a dragged item at the edge of a scroll container scrolls it, for the
  containers in and around the list and the page. `edge-scroll="false"` turns it
  off; `interaction.clientPoint` then tells an application where the pointer is.
- `refreshDropTarget()` chooses the drop place again when items move during a
  drag without a scroll.
- The `interaction-change` event reports start, preview, commit/cancel and end;
  commit's `accepted` flag distinguishes an immediate canonical update from a
  controlled proposal awaiting new props.
- `fixed` on an item keeps it in place while its content stays in use. `disabled`
  makes the whole item unavailable.

Set `keyboardMode="preview"` to lift with Space, preview with direction/Home/End
keys, commit with Enter or Space, and cancel with Escape. Alt+direction keys keep
their immediate behavior. With `selectionMode="multiple"`, every kind of move takes
the selected items along. An item that leaves `items` or `nodes` also leaves the
selection, and `update:selected` tells its owner; an ID that is selected before its
item comes stays selected.

Host suspension, an option that needs a new native owner, and unmount retire the
owner and its preview. A move that this breaks off ends with `cancel` and `end`,
and no scrolling task stays running.

The slot and `update:nodes` give back the very records of `nodes`, with their type.
A record that goes under another parent is a new one with all its fields and the
new `parentID`. Give `nodes` a new array when a record changes: a changed field,
such as a title, shows at once and leaves a move in progress alone, while another
order or parent ends it.

## Moving items between two lists

`TransferRoot` follows the rules of
[DOM capabilities](../dom/capabilities.md#moving-items-between-two-lists).

- `nodes` starts the lists, and a new array replaces what they hold. With
  `controlled`, a move waits until the application gives the nodes back.
- `move` tells `{ from, ids, nodes }`, after `update:nodes` and the values that the
  move changed. An owner of the nodes hears of those values after it took the move.
- The slot, `update:nodes` and `move` give back the records of `nodes`, with their
  type.
- `TransferMove` is disabled while its move would take nothing along: nothing is
  chosen, nothing may go, or the other list has no room. When that happens to the
  button that a person has just pressed, the focus goes to the list that the items
  left.
- `sourceValue` and `targetValue` can name an item that comes later. It stays with
  the owner until it comes. An item that is in the other list is taken out of the
  value, and the owner hears of that.
- A form reset puts back the first choice and the first place. The nodes go back to
  those of the `nodes` prop, so moves that `v-model:nodes` took over stay.

## Text of a text field

A `TextField` tells its owner of every edit and shows what the owner holds with the
next update. When the owner refuses an edit, the text and the caret from before it
come back.

- `v-model.lazy` keeps the draft in the field and tells of it when the person is
  done with it. A draft that the owner refuses then gives way to the text of the
  owner.
- `v-model.trim` and `v-model.number` take away what is only on its way, such as a
  space before the next word or a decimal point before its digits. The field that a
  person types in keeps such a text and shows the value on `change`, as a native
  input under `v-model` does. `SearchField` and the text of a `ComboboxRoot`
  (`v-model:input-value`), `TagsInputRoot` and `TreeSelectRoot` (the same model)
  follow the same rule for `trim`. A `TelField` leaves the typed text alone, because
  its model is the canonical number.
- A text counts as its element holds it: a `textarea` ends lines with a line feed,
  an input has one line, and half of a surrogate pair becomes U+FFFD. The owner is
  not told of that difference until a person edits the text.
- What an input method composes stays until it is done, also when the owner gives
  another text meanwhile. A field that becomes disabled or read-only settles the
  composition and tells of it.

## Text field line mode

Changing `TextField.multiline` transfers the current text and native selection
to the replacement input/textarea.

- It restores focus only when the old editor owned it.
- An active composition finishes on the original element before the
  representation changes, also when the next one begins at once.
- A single-line request waits while the current text has line breaks, then
  proceeds when editing removes them.
- Native undo history belongs to each browser element and cannot be transferred
  to a different element.

## Rendering while a control is in use

An application may render at any time, also in its own handler of the event a
control is about to receive, and may write objects and functions inline.

- The control still receives the key, click or input of that event.
- A drag of a slider, splitter or reorder item goes on, and text that the control
  has not read yet stays in its input.
- A menu, context menu, select or cascade select may get other items while it
  opens or is open. Opening ends on an item that is there: the first one, or the
  last one after ArrowUp. When the focused item leaves the list, focus moves to
  one of the new list, in a menu to the one beside it. Submenus of a menu stay open
  as long as they have items.
- Items that make no menu, such as two with the same ID, reach the error handler of
  the application. The menu goes on with the items before them.
- A new `nodes` or `items` array with the order a reorder already has does not end
  a move. Another order does.

## Typed values of controlled fields

Number, quantity, date, time and range fields and the inputs of the date and
time pickers send a value when an edit ends: on Enter, on blur, on a step, or on
a deliberate edit such as `commitValue`. The next update is the owner's answer.

- The field then shows the owner's value, whether the owner accepted, limited or
  kept its own value. An owner that needs longer looks like one that refused, and
  its later answer is shown when it arrives.
- Text that is still being typed is no proposal. It stays through updates of the
  owner, and so does a composition or the other, unfinished end of a range.
- The caret keeps its place beside the same characters when the owner's value
  replaces the text.
- `policies` may be a new object in every render.

## Number field edits

A `NumberField` component ref exposes `getText()`, `commitValue(string | null)`,
`clear()` and `stepBy(decimalString)`. Edit methods return a Promise of
`NumberFieldEditResult`: accepted with the final value, or rejected with a reason.
They are deliberate edits, separate from model synchronization that preserves a
live draft.

- `stepBy('0.1')` evaluates the current valid draft and adds an exact decimal
  amount; it does not require finite bounds or use JavaScript floating point.
  Stepping an empty nullable field starts from zero.
- Invalid drafts, bounds, required values, disabled/readonly state and active
  composition can reject an edit. A controlled owner may refuse or transform it;
  settlement then restores the owner's accepted value.
- Concurrent edits return `busy`; saved methods become unavailable after unmount.
- Core NumberField exposes the corresponding `set-value` and `step` events
  through the existing DOM `handleEvent` connection.
- A computed value that reads `getText()` follows what is typed, for a button
  that only an empty field hides.
- The ref has these methods and `$el`. Read the value from the model.

## Units of a quantity

`QuantityFieldRoot` keeps an amount in the canonical unit of its policies.
`QuantityFieldUnitSelect` is a native select of the units. A list of another kind
calls `setDisplayUnit(unit)` from the slot of the root:

```vue
<QuantityFieldRoot v-model="weight" :policies="policies" v-slot="{ displayUnit, setDisplayUnit }">
  <QuantityFieldInput name="weight" />
  <UnitMenu :value="displayUnit" @select="setDisplayUnit" />
</QuantityFieldRoot>
```

- The form submits the number of the canonical unit, whatever unit shows.
- Choosing a unit commits a typed number first. With `v-model:display-unit` the
  application decides, and a unit that it refuses does not show.
- A read-only quantity can still be seen in another unit.
- `policies.required` marks the input as required, as `required` on
  `QuantityFieldInput` does.

## Codes in several cells

`PinInputRoot` keeps a code of `length` characters, and a `PinInputInput` shows
the one at its `index`:

```vue
<PinInputRoot v-slot v-model="code" :length="length" otp name="code">
  <PinInputInput v-for="index in length" :key="index" :index="index - 1" />
</PinInputRoot>
```

- The model is one text without gaps, also while someone corrects the middle.
- A model that is longer than `length` is cut, and `update:modelValue` tells what
  is left. The application need not cut it when `length` changes.
- `complete` follows each typed or pasted text that fills the code, not a code
  that the application sets. An application may clear the model there, and the
  person starts again in the first cell.
- `otp` marks the first input as the place for a one-time code of the browser.
- Inputs ask for the number pad. Set `inputmode="text"` on each `PinInputInput`
  when a code has letters.

## Colors

`ColorPickerRoot` keeps one color, and its parts show it:

```vue
<ColorPickerRoot v-model="color" label="Accent" allow-alpha name="accent">
  <ColorPickerArea aria-label="Saturation and brightness">
    <ColorPickerAreaSurface><ColorPickerAreaThumb /></ColorPickerAreaSurface>
  </ColorPickerArea>
  <ColorPickerHueSlider aria-label="Hue" />
  <ColorPickerAlphaSlider aria-label="Opacity" />
  <ColorPickerTextInput aria-label="Color" />
</ColorPickerRoot>
```

- The model and the form value are hex texts. The model may be given in any format
  that `parseColorValue` reads.
- `allow-alpha` lets people change the opacity. Without it every color is opaque,
  and `update:modelValue` tells of a model that was not.
- `v-model:format` chooses the format of `ColorPickerTextInput` and
  `ColorPickerValueText`. A `ColorPickerFormatTrigger` works in a read-only picker
  too, since the color stays the same.
- `ColorPickerCoordinateInput` and `ColorPickerCoordinateSlider` edit one number of
  a model, such as `format="oklch" coordinate="chroma"`. Each has the bounds and the
  step of that number.
- `channel-step` and `alpha-step` are what one arrow key moves. Leave them out to
  move by the step of the number.
- `v-model:draft` holds the text while someone types. It is `null` when the color
  shows, and it is dropped when the picker is disabled or read-only.

## Number formats

`NumberField` and `QuantityFieldRoot` take a `format` in their policies. A
settled number shows in it, and the text to edit takes its place while the input
has the focus. The model, the value events and the form keep plain decimals.

```ts
import { createNumberFieldFormat } from '@sectile/core/number-field-format'

const policies = { format: createNumberFieldFormat({ locale: 'ko-KR', style: 'currency', currency: 'KRW' }) }
// <NumberField v-model="price" name="price" :policies="policies" /> shows ₩1,234,567 and submits 1234567.
```

- Create the format once and keep the object: another object is another format.
  A settled number takes the new one at once, and a number that is being typed
  stays the same number in it. A text that says no number stays as it is.
- The server renders the formatted text. `getText()` and the `text` of the
  quantity slot are the text to edit.
- A `FormField` counts the number as changed after an edit, not after a focus.
- The input keeps its `name`. Its entry becomes the plain decimal while the form
  collects its entries, so a page that submits before it is interactive sends the
  text that the server rendered.
- `NumberFieldFormat` is an interface of `format`, `edit` and `read`, for a
  notation of the application's own.

## Spin button steps

`SpinButtonRoot` emits `stepRequest` before a button, an arrow key or a page key
steps, as long as a step is left. The details carry `step`, the committed
`value`, the typed `draft` and `cancel()`.

- An owner with steps of its own calls `cancel()` and sets the model itself. No
  value is proposed for that step, and quick presses arrive as one request each
  even when the owner answers later.
- A step starts from the typed text when that is a value of the range, and from
  the committed value otherwise. A step that is taken over uses the typed text
  up: the next request carries `draft: null`.
- Home and End name a value of the range, so they propose it without a request.
- A page key goes ten steps, unless `pageStep` or `policies.page` names another
  number of steps.
- A typed text that is empty, no number, outside the range or between two steps
  stays in the input, and the field shows the message for that reason.
- The increment and decrement buttons repeat their step while a press holds
  them, until the bound. The `click` that ends such a press still arrives, with
  its default prevented.

## Checkable menu items

`MenuItem` takes `checked` in every menu: Menu, Menu Button, Context Menu,
Menubar and submenus. With `radio` the item is one choice of a set. The owner
keeps the state and changes it on `invoke`; the default slot receives `checked`.
The value is the one of a checkbox: `indeterminate` says that the item is on for a
part of what it acts on, and a radio item then counts as unchecked.

- The item is a `menuitemcheckbox` or a `menuitemradio` with `aria-checked`,
  also in the server render. An item that opens a submenu keeps its own role.
- Space invokes the item and leaves the menu open, so several settings can change
  in one visit. Enter and a click invoke it and close the menu. Refuse
  `openChangeRequest` with the reason `select` to stay open after those too.
- Put a `MenuSeparator` before and after a set of radio items. Assistive
  technology counts a set from one separator to the next.

The default slot of an item that opens a submenu receives `submenu`, which is `below`
in a menubar or a navigation menu and `beside` anywhere else. Point the arrow of the
item there; for any other item it is undefined.

## Finding an item by its name

`textValue` gives the name of an item to `ListboxRoot`, `SelectRoot`,
`TransferRoot`, `TreeViewRoot`, `CheckboxTreeRoot` and the root of every menu, so a
person can type it. The first three compare the ID without it, the others then
find nothing. `typeahead` changes the rules with `matches` and `timeoutMs`, as
[DOM capabilities](../dom/capabilities.md#finding-an-item-by-its-name) describes.

A typed text goes on while the page renders again, also when the items change in
between.

## Comboboxes

`ComboboxRoot` follows the rules of
[DOM capabilities](../dom/capabilities.md#comboboxes). The text of a value is its
label, so an application binds the value alone and gives `inputValue` only when it
writes the text itself.

```vue
<script setup lang="ts">
async function search(query: string) { found.value = await readCities(query) }
</script>

<template>
  <ComboboxRoot v-model="city" :items="found" @search="search">
    <ComboboxInput />
    <ComboboxContent>
      <ComboboxResults v-slot="{ items }">
        <ComboboxItem v-for="{ id, label } in items" :key="id" :value="id">{{ label }}</ComboboxItem>
      </ComboboxResults>
    </ComboboxContent>
  </ComboboxRoot>
</template>
```

- `search` tells of each text that is searched for, and of an empty one once a
  candidate is chosen or the text is cleared. `update:inputValue` tells of every
  text, also of the name of a chosen value.
- Another array in `items` is the answer to the present search and offers its first
  match. Give a new one only once the candidates are there, and keep an array that
  a template would otherwise write anew in every render.
- `disabledItems` names the candidates that show and cannot be chosen.
- Someone who deletes the whole text gives up the value with it, so
  `update:modelValue` brings `null`. An application that sets `inputValue` to an empty
  text leaves the value alone.
- `clear()` of the root gives up the value and empties the text. It returns `false`
  while the control is disabled or read-only.
- A form submits the text of `ComboboxInput` under its `name`. Submit the value with
  a hidden input when the server needs the identity.
- A form reset brings back `defaultValue` with its label, and `defaultInputValue`
  where one was given.

## Toasts

`ToastProvider` holds the toasts, and a `ToastViewport` inside it shows them. Put
`ToastRoot` and its parts in the viewport.

- Start with `defaultToasts`, or keep the list with `v-model:toasts`. A bound list
  receives `update:toasts` when the list changes, and not while time passes.
- `useToast()` and the default slot give `toast`, `update`, `dismiss` and
  `dismissAll`. Several of them in one tick all count, also with a bound list.
- Time passes only while a viewport shows the toasts.
- [DOM capabilities](../dom/capabilities.md#toasts) describes how long a toast
  stays and what assistive technology says.

## Tooltip delays

`TooltipRoot` accepts `openDelay` and `closeDelay` in milliseconds, both defaulting
to zero. Keyboard focus opens immediately. A touch does not open a tooltip, and
neither does focus that is not visible, such as the focus a dialog moves after a
mouse click.

- A tooltip, a popover with `hover` and shared triggers stay open while the
  pointer moves between trigger and surface; the close delay counts from
  leaving that path.
- With `unmountOnExit` the same delays apply. The content mounts when the tooltip
  or the popover opens, not while the delay runs.
- Only one tooltip that the pointer opened shows per document, shared or not.
  The one that gives way has `data-replaced`, so its exit motion can be skipped.
- A `TooltipRoot` without a `TooltipTrigger` follows no pointer: pair it with
  `useTooltipTriggers`, which watches the triggers and the content.
- Share a `createTooltipGroup({ skipDelay: 300 })` token through the `group` prop
  to skip the hover opening delay while a peer is open or shortly after an
  accepted close.
- Groups are explicit scopes and retain only timing/count facts.
- Pending hover work retires on leave, suspension, reconfiguration and unmount;
  controlled refusal does not warm the group.

## Navigation menu link branches

Link branches use the existing `NavigationMenuRoot`, `NavigationMenuTrigger` and
`NavigationMenuContent`.

- Render leaf `NavigationMenuLink` as an anchor (or borrow an anchor with
  `asChild`) so href, modified clicks and browser link semantics stay native.
- Branch buttons enter child groups; Escape/logical back closes a submenu and
  restores its trigger.
- For a pointer Back action, the DOM `createNavigationMenu` connection already
  accepts `handleEvent('close-submenu')`. It is unnecessary to substitute a
  selection listbox or maintain another branch state machine.

## Modal popups and the top layer

Sectile's modal popup remains the focus/isolation owner. Calling native
`HTMLDialogElement.showModal()` on that same popup is not a supported promotion:
the browser would acquire a second modal/focus owner. Retained inline/overlay
content uses the documented Drawer composition instead.

Native top-layer painting is an opt-in on the layer host: pass a
`connectLayerHost` connection whose policy sets `topLayer: true` to
`HostProvider`'s `layerHost`. The DOM connection then shows hosted roots and
overlays as manual popovers in layer order and keeps focus, dismissal and
isolation. Vue renders no `popover` attribute, so server output is unchanged.
See [DOM capabilities](../dom/capabilities.md#layer-host-and-the-browser-top-layer)
for the UA `[popover]` properties your CSS must neutralize.
