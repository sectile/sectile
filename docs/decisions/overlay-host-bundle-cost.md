# Overlay host consumer cost

Recorded on 2026-12-22 for the DOM overlay host task of the overlay redesign. The plan set a budget of at most +0.3 kB gzip for each of dialog, alert dialog, drawer and popover used alone, and at most +0.1 kB for tooltip, and allows a budget to be raised with a record that names the old value, the measured change, the modules and the alternatives. This record covers that one step. It does not authorize later overlay tasks to spend more, and it does not change the comparison formula.

## Decision

Dialog, alert dialog, drawer and popover are accepted at about +1.0 kB gzip (+3.5 kB minified) over the popup connection they replace. Tooltip meets its budget: it drops about 1.3 kB gzip because it no longer carries modality, opening focus or focus return.

| Named consumer | esbuild raw / gzip / Brotli before | After |
|---|---|---|
| DOM Dialog | 56682 / 16812 / 15085 | 60164 / 17791 / 15968 |
| DOM AlertDialog | 56978 / 16869 / 15126 | 60460 / 17845 / 16012 |
| DOM Drawer | 67468 / 19840 / 17783 | 70953 / 20867 / 18712 |
| DOM Popover | 84694 / 25547 / 22744 | 88176 / 26516 / 23635 |
| DOM Tooltip | 88429 / 26794 / 23868 | 84729 / 25473 / 22669 |
| Vue Dialog | 84754 / 25252 / 22755 | 88236 / 26213 / 23619 |
| Vue Popover | 112800 / 33960 / 30328 | 116282 / 34929 / 31121 |
| Vue Tooltip | 116643 / 35267 / 31391 | 112941 / 33920 / 30255 |

Vite results move the same way. The complete DOM and Vue baselines are in `verification/consumer-bundles/baseline.json`.

## Where the bytes are

Minified size of the DOM overlay modules in the Dialog consumer:

- Before: `popup.connection.js` 13889, `layer/manager.js` 14006.
- After: `popup.connection.js` 6873, `host/overlay-host.js` 6297, `host/modality.js` 2785, `host/focus-return.js` 460, `host/opening-focus.js` 244, `host/focusable.js` 213, `host/placement-strategy.js` 119, `host/dialog-capabilities.js` 65, `layer/manager.js` 14252.

Two things make up the growth:

- New required behavior, about 0.7 to 0.95 kB minified: the paint order published as `--sectile-layer-order` through `observeOrder` in the layer manager, `data-placement` on surface and backdrop, and focus return that leaves focus alone once the user has moved it and skips inert targets.
- The split itself, the rest: separate host and capability classes, the context objects passed between them, and member names that a minifier cannot shorten across a module or class boundary.

The split is what lets a tooltip carry no modality or focus code, and what lets the later placement, gesture and backdrop modules stay out of families that do not use them.

## Alternatives

- Keep modality and focus in the host core. This removes most of the structural cost for dialog-like families and gives it to tooltip and every later family that needs none of it.
- Keep the old popup connection and add the paint order to it. This misses the plan's one-host contract, which menu, select, combobox and picker families move onto in later tasks.
- Compose the popup controller around a host object instead of extending it. Measured at about +1.1 kB gzip, above the inheritance version.

## Focus leave and moving on with Tab

The next DOM step adds `closeOnFocusLeave` to dialog, drawer and popover and lets Tab move on from a non-modal popover. The plan sets no separate budget for it. Measured with esbuild, gzip:

| Named consumer | Before | After |
|---|---|---|
| DOM Dialog | 17967 | 18830 |
| DOM Drawer | 21032 | 21868 |
| DOM Popover | 26682 | 27892 |
| DOM Tooltip | 25665 | 25877 |
| Vue Dialog | 26487 | 27428 |
| Vue Popover | 35198 | 36453 |
| Vue Tooltip | 34197 | 34451 |

The growth is `host/focus-leave.js`, the longer list of tabbable elements and, for popover, `host/tab-exit.js`. Both modules are capabilities, so a tooltip carries neither; it pays about 0.2 kB for the policy field, the layer manager request and the mark that separates the library's own focus moves. Dialog and drawer leave focus leave off by default and still carry it, because the option can be turned on while connected.

The Opus baseline had not been recorded since before the host step. Its overlay consumer had accumulated the host, open-change request and focus leave steps and passed the recorded size plus 5% ceiling: esbuild raw 187603 to 198921 and gzip 59029 to 62637. It is recorded again, because that code is what the DOM and Vue rows above describe. The tabular and full-namespace Opus consumers grow by the same modules, about 3.5 kB gzip.

## Vue share of the root composable task

The plan limits the Vue share of a family to 1.0 kB gzip above the DOM growth of the same task, and has this task measure and correct the estimate once. Measured against the baseline after the host step, with the request, focus leave, composable and reference changes together:

| Named consumer | DOM growth | Vue growth | Vue share |
|---|---|---|---|
| Dialog | 1039 | 1437 | 398 |
| Popover | 1376 | 1797 | 421 |
| Tooltip | 404 | 770 | 366 |

The limit stays at 1.0 kB for the later family tasks.

## Menu popups on the host

Recorded on 2026-12-23. Menu button and context menu move from their own layer and focus code onto the overlay host, which gives them the anchor-hidden policy, focus leave, Tab to the element after the trigger, isolation and paint order that popover has. The menu design estimated at most +1.0 kB gzip for each. The measured cost is about +4.9 kB gzip and is accepted: the estimate assumed the menu control already carried most of this code, and it carried only the layer binding and the position engine.

| Named consumer (esbuild raw / gzip / Brotli) | Before | After |
|---|---|---|
| DOM MenuButton | 99781 / 29784 / 26438 | 115023 / 34781 / 30805 |
| DOM ContextMenu | 100042 / 30048 / 26538 | 115360 / 34895 / 30878 |
| DOM Menubar | 99777 / 29784 / 26440 | 71544 / 22233 / 19913 |
| DOM NavigationMenu | 99763 / 29779 / 26508 | 71530 / 22229 / 19898 |
| Vue MenuButton | 124190 / 37623 / 33406 | 140049 / 42975 / 37826 |

Menubar and navigation menu shrink by about 7.5 kB gzip, because the menu control no longer imports layers or the popup policy for them.

A menu popup adds `host/overlay-host.js`, `host/anchored-placement.js`, `host/anchor-hiding.js`, `host/anchor-visibility.js`, `host/anchor-focus.js`, `host/focus-leave.js`, `host/focus-return.js`, `host/focusable.js`, `host/tab-exit.js`, `modal/isolation.js` and `menu/menu-popup.js`. An application that already uses popover shares all of them except the last.

The alternative, keeping the menu control's own layer and focus code, holds the old size and leaves menus outside the one overlay contract.

The install baseline is recorded again with this change. The packed declarations of `@sectile/dom` had grown over several overlay tasks to just under the 5% ceiling over the recorded 532175 bytes, and the declarations of `menu/menu-popup` took them past it: 559443 bytes against a ceiling of 558816.

## Vue menu popups on the root composable

Recorded on 2026-12-23. The Vue menu button and context menu leave their own open state, layer and presence code for `useOverlayRoot`. The DOM column covers the layer methods and the opening intent reader added since the step above.

| Named consumer (esbuild gzip) | Before | After | DOM growth | Vue share |
|---|---|---|---|---|
| MenuButton | 42975 | 46429 | 654 | 2800 |
| ContextMenu | not measured | 46534 | 648 | not measured |
| Menubar | not measured | 29572 | 276 | not measured |
| NavigationMenu | not measured | 29938 | 278 | not measured |

The Vue share of menu button is 2.8 kB, above the 1.0 kB limit of the plan, and is accepted. The limit was set from dialog, popover and tooltip, which already used the shared root behavior; a menu gains all of `overlay/overlay-root.js` for the first time and gives back only `internal/popup-presentation.js`. An application that uses popover already carries that module. The same first-time cost has to be expected from the choice popups and the pickers.

Two alternatives were considered. Keeping the menus on `internal/popup-presentation.js` holds the old size and leaves them without cancellable requests, a focus-keeping portal move and `afterClose`. Moving the inline presentation, which only Drawer uses, out of `overlay/overlay-root.js` would make every family smaller; it belongs to the task that finishes the composable and is not part of this change.

Context menu, menubar and navigation menu get named Vue fixtures from this change on. The check fails a Vue menubar or navigation menu that retains `overlay/overlay-root.js` or `overlay/popup-menu.js`.

## Select and cascade select

Recorded on 2026-12-23. Select and cascade select move from the layer binding onto the overlay host in DOM, and onto `useOverlayRoot` in Vue, in one change.

| Named consumer (esbuild raw / gzip / Brotli) | Before | After |
|---|---|---|
| DOM Select | 82946 / 25182 / 22361 | 100235 / 30915 / 27452 |
| DOM CascadeSelect | 85764 / 26281 / 23354 | 104072 / 32362 / 28682 |
| Vue Select | 114083 / 34699 / 30838 | 142900 / 44301 / 39274 |
| Vue CascadeSelect | 115034 / 35274 / 31275 | 145610 / 45365 / 40143 |

The growth is accepted: 5.7 and 6.1 kB gzip in DOM, and 3.9 and 4.0 kB gzip on top of that in Vue.

In DOM, both gain the modules a menu popup gained, listed above, with `choice/choice-popup.js` in place of `menu/menu-popup.js`, and drop `layer/binding.js`. The rest is behavior they did not have: a request before each change of the open state that can be refused, keys that act only in the options, and focus that waits for the first placement. In Vue, both gain `overlay/overlay-root.js` and `overlay/popup-choice.js` and drop `internal/popup-presentation.js`. The second module also carries what a trigger event asks for while the content is not mounted, which select did only for a click and cascade select not at all.

An application that uses popover shares all of the DOM host modules and `overlay/overlay-root.js`. It pays for `choice/choice-popup.js` and `overlay/popup-choice.js`, once for both families.

Alternatives considered:

- Keep the layer binding for the choice popups. This holds the old size and leaves them outside the one overlay contract.
- Give each family its own copy of the request and opening code. Used alone each would be slightly smaller; together they would be larger, and the two would drift.

The shared props of these popups are built in a pure call, so a picker that reads only the position props does not carry them.

## Combobox and tree select

Recorded on 2026-12-23. The two choice controls with a text input move onto the overlay host in DOM and onto `useOverlayRoot` in Vue. Their connection belongs to the input and takes a popup only while the content is mounted, so a popup that comes and goes leaves the text and a composition alone.

| Named consumer (esbuild raw / gzip / Brotli) | Before | After |
|---|---|---|
| DOM Combobox | 102795 / 30483 / 26912 | 123573 / 36968 / 32727 |
| DOM TreeSelect | 110183 / 32135 / 28530 | 131111 / 38920 / 34437 |
| Vue Combobox | 122202 / 36857 / 32603 | 155572 / 47578 / 42078 |
| Vue TreeSelect | 130872 / 39006 / 34661 | 165268 / 50155 / 44258 |
| Opus `./select`, measured with Combobox | 169753 / 54140 / 47183 | 204830 / 65446 / 57065 |
| Opus `./vue` | 2910849 / 850418 / 658318 | 2916976 / 852819 / 660660 |

The growth is accepted: 6.5 and 6.8 kB gzip in DOM, and 4.2 and 4.4 kB gzip on top of that in Vue. Opus as a whole, where every family shares the modules, grows by 2.4 kB gzip.

In DOM, both gain the same host modules and `choice/choice-popup.js` that select gained, and drop `layer/binding.js`. In Vue, both gain `overlay/overlay-root.js`, `overlay/popup-choice.js` and `overlay/popup-editable.js`, and drop `internal/popup-presentation.js`. An application that already uses select pays only for `overlay/popup-editable.js` and the code of the control itself.

The alternatives are those of select. One more was considered: a connection that is replaced whenever the content mounts, as select has. It needs no `overlay/popup-editable.js`, and it interrupts a composition that opens the popup.

The other overlay families grow by 0.1 to 0.2 kB gzip. The position engine no longer counts the body as a clipping boundary when the viewport takes its overflow, and `overlay/overlay-root.js` admits a content that registers without a layer.

## Date and time pickers

Recorded on 2026-12-23. The date pickers move onto the overlay host in DOM and onto `useOverlayRoot` in Vue. The time picker leaves `PopoverRoot` for the same parts with its own DOM connection.

| Named consumer (esbuild raw / gzip / Brotli) | Before | After |
|---|---|---|
| DOM DatePicker | 123082 / 35922 / 31619 | 141290 / 41838 / 36912 |
| DOM DateRangePicker | 128425 / 37210 / 32744 | 146719 / 42960 / 38037 |
| DOM DateTimePicker | 160219 / 42730 / 37352 | 178417 / 48621 / 42526 |
| DOM DateTimeRangePicker | 149805 / 41575 / 36424 | 168006 / 47435 / 41675 |
| DOM RangeCalendar | 128468 / 37223 / 32798 | 72240 / 20477 / 18416 |
| Vue DatePicker | 150340 / 45036 / 39543 | 188826 / 57827 / 50398 |
| Vue DateRangePicker | 155782 / 46401 / 40602 | 194352 / 59196 / 51551 |
| Vue DateTimePicker | 197372 / 56844 / 48065 | 235850 / 70268 / 59038 |
| Vue DateTimeRangePicker | 187438 / 55774 / 47284 | 225917 / 68980 / 58175 |
| Vue RangeCalendar | 155498 / 46277 / 40536 | 97455 / 29157 / 25875 |
| Vue TimePicker | 128282 / 39195 / 34851 | 108477 / 33334 / 29531 |
| Opus `./temporal` | 387702 / 120275 / 100632 | 383413 / 119418 / 100030 |

The growth of a date picker used alone is accepted: about 5.9 kB gzip in DOM, and 6.9 to 7.5 kB gzip on top of that in Vue. The week, month and year pickers grow by the same amounts. Opus, where the families share the modules, becomes smaller.

In DOM, the pickers gain the modules select gained and drop `layer/binding.js` and `position/picker.js`. In Vue, they gain `overlay/overlay-root.js`, `overlay/popup-choice.js`, `overlay/popup-editable.js` and, because a picker can now leave the document while closed, `presence.js` of both packages. An application that already uses a combobox has all of these.

The first measurement also added 5.8 kB gzip to the range calendar, which has no popup. It already carried the layer manager and the position engine through the date range picker. The pickers now pass the function that makes their popup host to the calendar grid they share, and the range calendar passes none. `scripts/consumer-bundles/check.mjs` fails a calendar that retains layer, position or host code.

Keeping the layer binding for the pickers would hold the old size, and leave them the last family outside the one overlay contract.

## The `sheet` prop of the Vue roots

Recorded on 2026-12-23. The plan limits the `sheet` prop, with no Handle in use, to +1.0 kB gzip for popover and dialog and +2.0 kB for select and menu button, and a used Handle to +2.4 kB more. All three are exceeded, and the measured cost is accepted.

| Named consumer (esbuild raw / gzip / Brotli) | Before | After | Gzip | With its Handle |
|---|---|---|---|---|
| Vue Popover | 128996 / 39273 / 34936 | 134640 / 41179 / 36638 | +1906 | 43560 (+2381) |
| Vue Dialog | 95435 / 28327 / 25477 | 101063 / 30516 / 27230 | +2189 | 32951 (+2435) |
| Vue Select | 145186 / 44754 / 39730 | 156175 / 48485 / 42716 | +3731 | 50948 (+2463) |
| Vue MenuButton | 152931 / 46911 / 41421 | 164005 / 50575 / 44464 | +3664 | 53095 (+2520) |
| Vue ContextMenu | 153261 / 47030 / 41588 | 164336 / 50699 / 44538 | +3669 | not measured |
| Vue CascadeSelect | 147879 / 45865 / 40646 | 158865 / 49561 / 43685 | +3696 | not measured |
| Vue DatePicker | 190448 / 58259 / 50716 | 201577 / 61833 / 53737 | +3574 | not measured |
| Vue TimePicker | 110789 / 33945 / 30085 | 120969 / 37369 / 33002 | +3424 | not measured |

What a popover gains, gzip: `host/edge-switch.js` 1.25 kB, `overlay/sheet.js` 0.35 kB, `host/edge-placement.js` 0.17 kB, and about 0.1 kB in `overlay/overlay-root.js`. Select, the menus and the pickers were never modal, so they also gain `host/modality.js` and `modal/effects.js`, 1.6 kB and 0.8 kB when measured one at a time. A used Handle adds `surface-swipe.js` and `swipe-gesture.js`, about 2.0 kB, and the part itself.

The limits came from a prototype that replaced the placement of a closed overlay. The accepted contract changes an open one: it keeps the layer, the focus, the selection and the scroll offset, moves focus inside before the page is isolated, undoes a change the layer manager refuses, and holds a change that arrives during an exit. That is what `host/edge-switch.js` contains, and every family with a `sheet` prop needs all of it.

Alternatives:

- Trim the module. Rewriting it from a class to a closure took 0.7 kB off its minified size and nothing off gzip, so the class stays.
- Load the edge code when `sheet` first becomes true. An overlay could then not open as a sheet in the frame that asks for it, and the server would render a placement the client does not have yet.
- Take the placement as a value instead of a boolean. Only an application that uses sheets would pay, and every application would have to import and pass that value to each root.

In Opus the families share the modules: the whole package grows by 2.3 kB gzip, `overlay` by 2.1 kB, `temporal` by 3.9 kB, and `select` by 0.2 kB.

The families without a `sheet` prop carry none of these modules. They grow by 0.04 kB (menubar and navigation menu) to 0.3 kB (tooltip) through `overlay/overlay-root.js` and the part factories in `overlay/surface-parts.js`. `scripts/consumer-bundles/check.mjs` fails a tooltip, combobox or tree select that retains edge, gesture or sheet code, and a switching root that retains the gesture without its Handle. The four Handle sizes above are measured fixtures of their own.

## Toast on the common swipe gesture

Recorded on 2026-12-23. The plan limits the growth to +1.2 kB gzip. The toast stays inside the limit.

| Named consumer (esbuild raw / gzip / Brotli) | Before | After | Gzip |
|---|---|---|---|
| DOM `createToast` | 27798 / 8538 / 7663 | 29477 / 9499 / 8562 | +961 |
| Vue `ToastProvider` | 32592 / 10057 / 9034 | 34257 / 11010 / 9914 | +953 |

The first measurement was +1.43 kB. The gesture carried the check that keeps a press on text selecting it, which a toast never asks for. That check now belongs to `surface-swipe.js`, and a family passes it to the gesture, so a toast does not carry it.

## One hover intent for tooltip, hover popover and shared triggers

Recorded on 2026-12-23. The plan estimates at most +0.4 kB gzip for a popover with hover and for the shared triggers, to be corrected once after measuring. The limits are now +0.45 kB and +1.25 kB.

| Named consumer (esbuild raw / gzip / Brotli) | Before | After | Gzip |
|---|---|---|---|
| DOM `createTooltip` | 92277 / 28011 / 24951 | 92357 / 28141 / 25077 | +130 |
| DOM `createPopover` with `createPopoverHover` | 101702 / 31041 / 27586 | 102780 / 31447 / 27954 | +406 |
| DOM `createPopupTriggerGroup` | 5367 / 2234 / 2004 | 8323 / 3452 / 3102 | +1218 |

The trigger group gains the path between trigger and surface and the rule of one pointer-opened tooltip per document. Measured alone, it also brings the rectangle functions of Core, 0.7 kB. A trigger group always serves a popup, and the position engine of that popup already carries them: next to `createPopover`, `overlay/hover-intent.js` weighs 0.5 kB. Copying the three rectangle functions into the module would lower the number of the fixture and give the geometry a second owner.

`scripts/consumer-bundles/check.mjs` fails a popover without a hover that retains `overlay/hover-intent.js`.

## Opus sheets and the common popover content

Recorded on 2026-12-23. The Opus sheet has no limit in the plan; its cost is recorded. An Opus component always draws the backdrop and Handle of its sheet, so it carries the edge and swipe code whether or not `sheet` is set.

| Opus consumer (esbuild gzip) | Before the sheet option | After |
|---|---|---|
| `./overlay`, whole entry | 66737 | 48237 |
| `./temporal`, whole entry | 120978 | 124534 |
| `./tabular`, whole entry | 172361 | 183624 |
| Package root | 822351 | 823626 |

Used alone, Dialog is 52724, Popover 61030, Select 63913, MenuButton 68071, DateField 95372 and TimeField 90038. These have named fixtures from this change on.

`./overlay` shrinks because an unused dialog, drawer or popover is now dropped. A composed component is marked pure and takes no object spread in its arguments, which esbuild would keep.

`./tabular` passed its ceiling and its new size is accepted. The column, filter and date popups use the common popover content instead of a private wrapper, and bring `UIScrollArea`, `overlay-panel.composition`, `OverlayPanelSections`, `OverlayFeedbackRegion` and `overlay-sheet`. The first measurement was 189.8 kB; dropping unused overlays took 6 kB off. Keeping a wrapper around the Vue popover would save about 4 kB more and leave the tables with their own scrolling, close and sheet behavior.

## From the first step to the last

Against `87f992547`, the commit before the redesign, esbuild gzip:

| Consumer | Before | After |
|---|---|---|
| DOM Popover | 24709 | 30679 |
| DOM Tooltip | 26011 | 28332 |
| DOM date range picker | 35525 | 44004 |
| DOM package root | 141552 | 151084 |
| Vue Popover | 32988 | 41271 |
| Vue Tooltip | 34313 | 37210 |
| Vue DatePicker | 43094 | 61539 |
| Vue TimePicker | 33081 | 37266 |
| Vue package root | 222376 | 237241 |
| Opus package root | 805705 | 823626 |

The range calendar fell by about 15 kB in DOM and Vue, because it no longer carries popup code. An application that uses several families pays for the shared modules once, so the package roots grow by 2 to 7 percent while a single family used alone grows more.

## Validation

The DOM and Vue baselines were recorded before the change and again after it. `scripts/consumer-bundles/check.mjs` fails a tooltip consumer that retains modality, opening focus, focus return or modal effects. `packages/dom/tests/overlay-host.test.mjs` covers paint order, placement, focus return, dismissal order, the logical parent and resource release.
