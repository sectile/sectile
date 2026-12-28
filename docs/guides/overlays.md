# Overlays

Dialogs, drawers, popovers, menus, selects, pickers and tooltips follow one set of rules for opening, closing, focus and stacking. Learn them once; each component adds only its own role and keys.

## Where an overlay is placed

Every open overlay has one of three placements. The surface and its backdrop report it in `data-placement`.

| `data-placement` | Placed | Components |
| --- | --- | --- |
| `free` | By your CSS | Dialog, Alert Dialog, lightbox |
| `edge` | At an edge of the screen | Drawer, and any overlay shown as a sheet |
| `anchored` | Next to an element | Popover, Tooltip, Select, Cascade Select, Combobox, Tree Select, menus, date and time pickers |

The trigger opens an overlay and gets focus back. The anchor decides where it appears. They are the same element unless you set `anchor`. [Floating positioning](positioning.md) covers the anchored placement.

A trigger and an anchor are any element that you render, a shape inside an SVG drawing too. The type for both is `AnchorElement`, which `@sectile/dom/position`, `@sectile/vue/popover` and `@sectile/opus` export. Give a shape that is a trigger `tabindex="0"`, `role="button"` and a name, because it has none of its own. Select, Combobox, Cascade Select and Tree Select open from an HTML control only, whose value they show.

A trigger keeps the `disabled` or `aria-disabled` you give it. A disabled root disables its trigger as well, and enabling the root brings back what you gave. A trigger with `aria-disabled="true"` can still take focus and show a tooltip, but it opens no popup.

An overlay with `inline` is part of the page. It has no `data-placement` and does not open, close or stack. The Opus drawer and sheet have no `inline`; use an `aside` for a panel that is part of the page.

## Refuse or delay closing

`openChangeRequest` is sent before the user opens or closes an overlay. Call `cancel()` on its argument to refuse. A change that is not refused then takes effect, and Vue components send `update:open`; `afterClose` follows when the exit motion ends.

```vue
<script setup lang="ts">
import type { DialogOpenChangeRequestHandler } from '@sectile/vue/dialog'
import { ref } from 'vue'

const open = ref(false)
const changed = ref(false)

const onRequest: DialogOpenChangeRequestHandler = async details => {
  if (details.open || !changed.value) return
  details.cancel()
  if (await askToDiscard()) open.value = false
}
</script>

<template>
  <DialogRoot v-model:open="open" @open-change-request="onRequest">
    <!-- ... -->
  </DialogRoot>
</template>
```

Call `cancel()` before the first `await`; it has no effect after the event returns. Setting `open` yourself sends no request, so the confirmed close is not asked again.

The panels of Opus (`Dialog`, `AlertDialog`, `Drawer`, `Sheet` and `Popover`) take no `open` and send no `update:open`. They open through their trigger or a `useOverlay` controller, and `close()` of that controller sends no request either.

```vue
<script setup lang="ts">
import { defineComponentHandlers, useOverlay } from '@sectile/opus'
import { ref } from 'vue'

const dialog = useOverlay()
const changed = ref(false)

const handlers = defineComponentHandlers('Dialog', {
  async openChangeRequest(details) {
    if (details.open || !changed.value) return
    details.cancel()
    if (await askToDiscard()) void dialog.close()
  },
})
</script>

<template>
  <UIDialog :controller="dialog" v-bind="handlers" title="Edit note" trigger-label="Edit">
    <!-- ... -->
  </UIDialog>
</template>
```

When something else owns the open state, such as a native process or a store that other views change, use `useControlledOverlay`. The panel opens as soon as it can while `open` is true. A press of the trigger, Escape and every other input arrive in `requestChange`, and the panel changes when `open` does.

```vue
<script setup lang="ts">
import { useControlledOverlay } from '@sectile/opus'

const release = useControlledOverlay({
  open: () => store.releaseRequest !== null,
  requestChange: open => { if (!open) store.dismissRelease() },
})
</script>

<template>
  <UIAlertDialog :controller="release" title="Release version 4?">
    <!-- ... -->
  </UIAlertDialog>
</template>
```

| Field | Value |
| --- | --- |
| `open` | The state being asked for |
| `reason` | Why it closes; absent when it opens |
| `inputMethod` | `keyboard`, `pointer` or `programmatic` |
| `event`, `trigger` | The native event and the trigger behind the request, if any |
| `cancelable` | `false` for `programmatic` and `ancestor-closed` |

The reasons are `escape`, `interact-outside`, `focus-leave`, `close-button`, `trigger`, `select`, `swipe`, `anchor-hidden`, `programmatic` and `ancestor-closed`. There is no separate event for a press outside: check for `interact-outside`. In DOM connections the option is `onOpenChangeRequest`.

## What closes an overlay

| Component | `closeOnEscape` | `closeOnInteractOutside` | `closeOnFocusLeave` |
| --- | --- | --- | --- |
| Dialog, Drawer | On | On | Off |
| Lightbox, command palette | On | On | Not offered |
| Alert Dialog | On | Off | Not offered |
| Popover | On | On | Off |
| Tooltip | On | Not offered | Not offered |
| Select, Cascade Select, Combobox, Tree Select | On | On | On |
| Menu Button, Context Menu | On | On | On |
| Date and time pickers | On | On | On |

`closeOnFocusLeave` acts only while the overlay is not modal. Switching to another window does not count as leaving.

Escape and a press outside close the topmost overlay only. An open tooltip does not hold back a press outside: the overlay below it answers. An overlay that is disabled while it is open can still be closed in every way it offers, and does not open again.

Menu, Menubar and Navigation Menu are a part of the page, so they stay open and only their submenus close. Escape closes the innermost one. A press or a focus outside the items closes all of them and leaves the focus where the person put it. They do not stack with overlays: a press outside that closes an open submenu also reaches the overlay around the menu.

## Show an overlay as a sheet

Popover, Dialog, Select, Cascade Select, Menu Button, Context Menu and the date and time pickers can become a sheet at the bottom of the screen, also while they are open. Focus, typed text, scroll position and open child overlays stay.

Each layer has its own way to ask for it:

- **Opus** takes `sheet` and decides by itself: the overlay is a sheet on a narrow screen. `UIAppProvider` sets the width.
- **Vue** takes `sheet` as the current answer. Your application decides when it is true.
- **DOM** takes a placement through [`syncPlacement`](../packages/dom/capabilities.md#changing-the-placement-of-an-overlay).

```vue
<UIAppProvider :screens="{ narrow: '40rem' }">
  <UISelect sheet label="Country" :options="countries" />
</UIAppProvider>
```

The default width is `36rem`, and a screen of exactly that width is narrow. A nested provider without `narrow` keeps the outer value. Opus draws the backdrop, handle and close button.

```vue
<script setup lang="ts">
const narrow = ref(false)
onMounted(() => { narrow.value = matchMedia('(width <= 40rem)').matches })
</script>

<template>
  <PopoverRoot :sheet="narrow">
    <PopoverTrigger>Filters</PopoverTrigger>
    <PopoverPortal>
      <PopoverOverlay class="backdrop" />
      <PopoverContent class="filters">
        <PopoverHandle />
        <!-- ... -->
        <PopoverClose>Close</PopoverClose>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
```

- A sheet is modal. Swiping it closed comes with the Handle part; without one there is no swipe.
- `PopoverOverlay` and `PopoverHandle` render only while the popover is a sheet.
- Changing `sheet` never moves the element, so put the content in a portal from the start. An ancestor with a transform or clipping would otherwise hold the sheet.
- The server and the first client render use the normal placement. An overlay that starts open switches after mount.
- A `@media` rule cannot read `screens`. Component styles with a width of their own keep it.

Combobox, Tree Select, Tooltip, a popover that opens on hover, Alert Dialog and the lightbox have no `sheet`: their text input, hover or layout does not fit one. Submenus stay next to their item inside a sheet.

## When the anchor goes out of view

`whenAnchorHidden` is `hide`, `close` or `keep`. `hide` is the default and shows the popup again when its anchor returns. Tooltips and navigation menu popovers use `close`. Use `keep` when the popup is still useful without its anchor.

`hide` and `close` read the anchor's style and box, and the box of each clipping ancestor, on every position update of an open popup. `keep` reads none of these. A closed popup costs nothing.

## Portals and server rendering

Opus renders popups in a portal by default. Set `portal` to `false` to render one in place, and `portalTarget` on `HostProvider` to choose another target for the application. In place, an ancestor can clip the popup or paint over it. A portaled popup does not inherit CSS from the elements around its trigger.

A portaled overlay that starts open is part of the teleport output of a server render. Insert that output into the page, as for any Vue teleport.

`unmountOnExit` removes the content after its exit motion. It is off by default, except in the time pickers. It changes only when the content is in the document: hover delays, focus and stacking stay the same.

## Stacking

An overlay paints above the ones opened before it. The surface and backdrop carry their position in `--sectile-layer-order`, from `0`:

```css
.backdrop { z-index: calc(100 + 2 * var(--sectile-layer-order, 0)); }
.surface { z-index: calc(101 + 2 * var(--sectile-layer-order, 0)); }
```

This keeps the backdrop of a sheet opened from a dialog above that dialog. Opus applies the same formula from `--opus-layer-floating`.

## The rules, and where they do not apply

| Topic | Rule | Exceptions |
| --- | --- | --- |
| Opening and closing | Every overlay has `openChangeRequest`, `update:open`, `afterClose` and `requestClose()`. | Opus panels have no `update:open`; their controller has the state. Toasts are a list, not an overlay. The chart tooltip follows the data cursor. |
| Close button in Opus | Dialogs, drawers, the lightbox and every sheet show it. A popup next to its anchor shows it only while it is modal. `showClose` decides instead when you set it. | An inline command palette cannot be closed. Alert dialogs are answered with an action. The command palette shows it in its footer, and beside the search field where it fills a phone. Select, menus and pickers follow the rule and have no option. |
| Hiding the close button | With `showClose` set to `false`, give people another way to close, in the sheet as well. | None |
| Names | `title` is a visible heading and `label` a name that is not shown. | The command palette has no heading. Its `label` names the dialog and the search field. |
| Focus | Opening by click or key moves focus inside. So does an application that opens the overlay, except a menu, which leaves it on the trigger. Closing returns it to the trigger. | Tooltips take no focus. Combobox and Tree Select keep it in their text field. Shared and navigation menu popovers leave it on the trigger after a press. |
| Tab | Tab moves on from a non-modal popup to what follows its trigger. A modal overlay keeps Tab inside. | The navigation menu popover also closes. |
| Portal in Opus | Popups share the `portal` option. Dialogs and drawers always use a portal. | Popups of the navigation menu, tables and dashboard always use one, because the bars and tables around them scroll and clip. |
| Hover | Opus opens a tooltip after 500 ms and a popover after 140 ms, and closes both after 140 ms. Vue and DOM have no delay unless you set one. | None |
| Tooltips | The pointer opens at most one at a time. | The chart tooltip |
| Swipe | A long enough swipe or a quick flick closes. A refused close brings the surface back. | The distance is 50 px for a toast and 80 px for a drawer or sheet. Dragging on text swipes a toast and selects text in the others. |
| Alignment | Popovers and tooltips are centred on their trigger. Lists, menus and pickers start at its start edge. | A context menu opens at the pointer. |
