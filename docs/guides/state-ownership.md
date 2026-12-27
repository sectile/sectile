# State ownership

Sectile supports uncontrolled and controlled state where an application may need either ownership model.

## Uncontrolled state

Provide an initial value. The component owns subsequent transitions and emits changes for observation.

## Controlled state

Provide the current value and apply emitted changes in the owner. Controlled state is useful when validation, persistence, or coordination must happen outside the component.

Choose ownership when the controller or component is created and preserve that shape for its lifetime. Switching from controlled to uncontrolled state, or the reverse, is unsupported because it loses authority over pending proposals and revisions. Remount or recreate the connection with an explicit new initial value when ownership must change.

For components with several mutable fields, ownership is independent per field but still fixed at construction. A controlled interaction emits a proposal; state changes only after the owner applies the value through `update`, the component-specific sync method, or Vue's model update. A value that becomes impossible after its domain changes follows the reconciliation exception below.

### Owners that answer later

An owner that has not answered yet looks the same as one that refused the change: a component returns to the current value on the next tick in both cases. In a text field every keystroke is a change, so an answer that takes longer than a tick, from a server, a worker, or another process, would cost the text typed meanwhile.

Apply the change at once in the application, and replace it when the answer to the latest change arrives:

```ts
const text = ref('')
let latest = 0

async function change(value: string) {
  text.value = value
  const request = ++latest
  const answer = await validate(value)
  if (request === latest) text.value = answer
}
```

```vue
<TextField :model-value="text" @update:model-value="change" />
```

The answer may normalize the text or restore the previous one. Drop the answers to earlier changes, because they do not contain what was typed since. The field keeps the text that an input method is composing when an answer arrives. The composed text is then a change of its own, and its answer is the one that applies.

Number, date, time and range fields send a change only when an edit ends, for example on Enter or on blur. The same rule applies to them: a typed value that the owner limits or refuses gives way to the owner's value, and text that is still being typed stays.

### Changes from inside a callback

A callback may change the same control again, for example to refuse a choice by taking another one. The control makes that change at once and returns its result, and every callback still hears of each change once, in the order in which the changes were made:

1. The control shows a new state before the callbacks hear of it.
2. What the running change still has to tell is told.
3. The next change is worked out from the state that follows, and told completely.
4. The callback that made it goes on.

Store the value that a callback brings before making another change in it. The other change starts from the value that the control has at that moment, and an older value stored afterwards takes its place. A Vue component receives a controlled value with the next render, so two changes in one tick both start from the earlier value.

A rule of the application, such as a policy or a function that tells which items are disabled, only answers. A change that it makes is refused with `controller-busy`. When a change leads to 10,000 others, or to 100 of them inside each other, the next one is refused with `change-ceiling-exceeded`, which ends callbacks that answer each other forever.

A callback that throws neither undoes the change nor keeps the other callbacks from running. The error reaches whoever made the change, and several errors reach it as one `AggregateError`.

## Dynamic collection reconciliation

When a Vue collection domain changes, Sectile reconciles identity-bearing state before rebuilding its host connection. This is a public semantic contract rather than a rendering detail.

| State | Reconciliation |
| --- | --- |
| Single or multiple selection | Remove an identity whose item leaves the domain, and preserve the new domain's order. Single selection keeps at most the first remaining identity. |
| Selected identity whose item has not arrived | Keep it. Choice controls, trees, and grids accept a value before its item, as a form does that knows its values before a list has loaded. Nothing is shown as chosen until the item arrives, a form submits an empty value for it, and no change is proposed. Another choice replaces a single awaited value and leaves several awaited values as they are. |
| Selected value of a Combobox | Keep it whatever the candidates are, since they answer a search and need not hold it. The field keeps its name, and shows the name as soon as a candidate brings one. Someone who deletes the whole text gives the value up. |
| Disabled selected identity | Preserve the selection. Disabled state affects interaction eligibility, not ownership of an existing value. |
| Current or highlighted identity that the control keeps | Retain it when it remains eligible. Otherwise prefer an eligible selected identity, then the first eligible domain identity, then `null`. An explicit `null` stays until a person comes. |
| Highlighted identity that the application holds | Show it while its item is there, also when the item is disabled. One whose item has not arrived shows as none and waits, without a proposal. When its item leaves, the control takes another one, as above, and proposes it once. A Combobox goes on to a candidate that Enter can take. |
| Current row of a tree that a closed branch hides | Move to the nearest row above it that still shows. A Tree Grid stays in the same column. An application that holds the highlight is told of the new one. |
| Tree expansion | Remove identities that are no longer branches. One whose children have not arrived waits for them. The order in which an application names its open branches has no meaning and is never proposed back. |
| Grid editing | An edit goes on while its cell is there, also when other rows arrive, leave, or move. When the data takes the cell away, the edit is canceled once and the grid returns to navigation. An edit that an application opens without a current cell is not opened, and `navigation` is proposed. |

For controlled state, reconciliation emits the corresponding `update:*` proposal. The component projects the reconciled candidate immediately so it never constructs a host controller with stale identities, but ownership remains with the application: the owner must apply the proposal. Uncontrolled state adopts the same candidate internally. Reconciliation never invents a value.

This contract covers Accordion, Calendar, Carousel, Cascade List, Cascade Select, Checkbox Group, Checkbox Tree, Combobox, Feed, Grid, Listbox, Radio Group, Select, Tabs, Toggle Group, Toolbar, Tree Grid, Tree Select, and Tree View. The choice controls that accept a value before its item are Accordion, Cascade List, Cascade Select, Checkbox Group, Listbox, Radio Group, Select, Tabs, and Toggle Group. The trees and grids are Checkbox Tree, Grid, Tree Grid, Tree Select, and Tree View. When their new nodes, rows, or cells do not fit together, such as a row whose parent is missing, they keep the last ones that did and report the error once. Pagination has a separate numeric contract: a controlled page past the end gives way to the last page, whether `total`, `itemsPerPage` or the page itself changed, and its owner is told through `update:modelValue`. An uncontrolled page keeps its first item in view when `itemsPerPage` changes.

### The value of a selection

A control that lets a person choose one item has one value, and `null` while nothing is chosen. A control for several items has an array, which is empty while nothing is chosen. `selectionMode` decides between the two in Listbox, Toggle Group, Tree Select, and Tree View, and `type` in an Accordion. Radio Group, Select, and Tabs always have one value. The model, the default value, the event, and the slot have the same form, and the types follow a mode that is written in the template. An empty text also reads as nothing chosen, as in a native select.

### The highlighted item

The item where the person is has one name in every collection. `v-model:highlighted-value` reads and sets it, and `defaultHighlightedValue` says where the person starts in a control that keeps it itself. `null` stands for no item, and the control can still be reached with Tab. A list that changes proposes nothing for a highlight that the control keeps itself, except in a Combobox and a Feed, which always tell where the person is.

A Select, Cascade Select, Combobox, or Tree Select puts the highlight back on its value when it closes and proposes that to an application that holds it, so the next visit starts at the value. Set the highlight before you open the popup to start elsewhere. `defaultHighlightedValue` counts for the first visit. Menu, Menu Button, Menubar, Context Menu, and Navigation Menu take only `defaultHighlightedValue`. `TransferRoot` has one highlight for each of its lists, and an Accordion has none.

### Focus after a change

When a person's own action moves the current item, the focus goes with it. When the application changes the current item, the items, or the edit mode, the focus follows only if it was already inside the control, so a page that updates its data never takes the focus from elsewhere. If an application opens an edit while a button of the cell has the focus, the editor takes the focus. A text field that a person is typing in keeps it.

When a tag that has the focus is removed, the tag that takes its place gets the focus, then the last tag, and then the text of the `TagsInput`. An `Editable` gives the focus to its preview when a person commits or cancels with a key or a button, and leaves it alone when they went on to something else. If the application makes the `Editable` read-only during an edit, the edit ends without a change and the preview takes the focus.

`FeedRoot`, `GridRoot`, `TreeGridRoot`, `TreeViewRoot`, and `CheckboxTreeRoot` expose `focus()` for an application that wants to send the person there. It focuses the current item. While there is none, the selected item or else the first one becomes the current item and takes the focus. The same happens when a person comes to the control with the keyboard for the first time. A control without any item takes the focus itself. `focus()` of `TagsInputRoot` goes to the current tag or the text, that of `EditableRoot` to the text of an open edit or the preview, and that of `CarouselRoot` to the indicator of the slide that shows.

### Cost

For a domain of `n` items, `s` selected identities, and `d` disabled identities, reconciliation takes `O(n + s + d)` time and auxiliary space. Sectile intentionally rebuilds membership data from current props instead of retaining a cache across Vue renders.

## Disabled and readonly

Disabled components leave the interaction sequence and reject user mutation. Readonly components remain available for focus and reading while rejecting value changes. Closing an overlay is always allowed: a dialog, a menu, a choice popup or a date picker that is open while its control becomes disabled still closes with Escape, with a press outside, or from code, and does not open again. Host packages project those distinctions through their native conventions.

A disabled item keeps the value it holds. A person can neither choose nor drop it, and clearing several values leaves it chosen. Name disabled items in the `disabledItems` of the control, so that the arrow keys pass over them as well.
