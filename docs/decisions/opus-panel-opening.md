# Opus panels open through one path

Accepted on 2026-12-23. It applies to `Dialog`, `AlertDialog`, `Drawer`, `Sheet` and `Popover` of `@sectile/opus`. `@sectile/vue` and `@sectile/dom` keep `open` and `inline`. The guide for applications is the asynchronous overlay page of the Opus documentation.

## Context

An application should prepare the data of a panel before the panel opens. `v-model:open` led the other way: set it to true, show an empty panel, then fetch. `useOverlay({ load })` was the better order, but a reader had to find it.

## Decision

- The five panels have no `open`, `v-model:open` or `update:open`. They open from their own trigger or through a controller. `defaultOpen` stays, because it renders an open panel on the server and gives no handle for a later fetch. An untyped `open`, its listener or `inline` is dropped with one warning.
- The confirmation slots of `ConfirmProvider` and `AppProvider` give a `controller` next to `open`. `open` stays for a dialog that does not come from Opus.
- `Drawer` and `Sheet` have no `inline`. The composed form rendered the panel either directly or inside the portal, so switching replaced it and lost what was typed. A panel that is always visible is an `aside`.
- A request to open while the panel leaves is no longer `busy`.

## A request during the exit

Its preparation starts at once, and the panel opens when the exit has finished. One closed render separates the two, so the body is mounted again and a form starts fresh. A request with the same key joins the waiting one, another key replaces it, and `close()` cancels it. Availability is judged after the exit, because a modal panel keeps its own opener inert until then. `closeAfter` during an exit stays `busy`.

Interrupting the exit, as a controlled `open` does, was the alternative. It puts new data into a panel that is still leaving and keeps its old body.

## An open state owned elsewhere

Added on 2026-12-25 for issue 313. Some applications do not decide themselves when a panel opens: a native process asks for a confirmation, or a store that other views change says so. Their data is ready with the open state, so the reason for removing `open` does not apply, while a bridge of `requestOpen()` and `close()` gets out of step when the panel cannot open yet and when the user dismisses it.

`useControlledOverlay({ open, requestChange })` returns a `controller` for the five panels. The state has one owner:

- While `open` is true the panel is open, or opens as soon as it can: when its trigger appears or stops being inert, and when its root was replaced. It watches the trigger only while it waits.
- Every input of the user, the trigger included, becomes one `requestChange` call. The panel changes when `open` does.
- An owner that opens again during the exit gets a fresh body after it, by the rule above. One that changes its mind twice gets no second opening.

It is a function of its own, because an option of `useOverlay` would give one controller two sources of truth, and applications that never use it carry none of its code. It has no `load`, `requestOpen` or `closeAfter`: the owner prepares and decides. The panel is not open in the server render.

A panel that hides its own trigger by opening closes again and stays closed until the owner changes `open`. Retrying would show and hide it without end.

## What the library does not prevent

It removes the state that starts the wrong order. It cannot see a request made in `onMounted` of the body or in a watcher of `controller.open`, and it cannot tell such a request from a search inside the panel. There is no lint rule and no development warning for it, and no timeout for `load` or `closeAfter`.

## Internal use

`SharedPopover`, the command palette, the text preview of a file list and the date editor of a table own their open state. They use a second, unexported instance of the same composition that accepts `open`. The separate instance is what lets the public one recognise and drop an untyped `open`.

The command palette, the lightbox, the tooltip, the navigation menu, the select family and the pickers keep their open model. They own what they show and take their data as props.

## Cost

Gzip of the named consumers, bundled with esbuild:

| Consumer | Before | After |
|---|---|---|
| Dialog | 65795 | 66024 |
| Dialog and useOverlay | 67620 | 67914 |
| Popover | 62416 | 62646 |
| Popover and useOverlay | 64186 | 64485 |

The growth is the waiting request, the focus and anchor rules a controller needed to match `open`, and the warning. An application that only toggled a boolean now also imports `useOverlay`, about 1.9 kB.
