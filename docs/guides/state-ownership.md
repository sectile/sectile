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

## Dynamic collection reconciliation

When a Vue collection domain changes, Sectile reconciles identity-bearing state before rebuilding its host connection. This is a public semantic contract rather than a rendering detail.

| State | Reconciliation |
| --- | --- |
| Single or multiple selection | Remove an identity whose item leaves the domain, and preserve the new domain's order. Single selection keeps at most the first remaining identity. |
| Selected identity whose item has not arrived | Keep it. Choice controls accept a value before its item, as a form does that knows its values before a list has loaded. Nothing is shown as chosen until the item arrives, a form submits an empty value for it, and no change is proposed. Another choice replaces a single awaited value and leaves several awaited values as they are. |
| Disabled selected identity | Preserve the selection. Disabled state affects interaction eligibility, not ownership of an existing value. |
| Current or highlighted identity | Retain it when it remains eligible. Otherwise prefer an eligible selected identity, then the first eligible domain identity, then `null`. Components that accept an explicit `null` highlight preserve that absence. |
| Tree expansion | Remove identities that are no longer branches and preserve branch-domain order. |
| Grid editing | Return to navigation when reconciliation leaves no current cell. |

For controlled state, reconciliation emits the corresponding `update:*` proposal. The component projects the reconciled candidate immediately so it never constructs a host controller with stale identities, but ownership remains with the application: the owner must apply the proposal. Uncontrolled state adopts the same candidate internally. Reconciliation never invents a value.

This contract covers Accordion, Calendar, Carousel, Cascade List, Cascade Select, Checkbox Group, Combobox, Grid, Listbox, Radio Group, Select, Tabs, Toggle Group, Toolbar, Tree Grid, and Tree View. The choice controls that accept a value before its item are Accordion, Cascade List, Cascade Select, Checkbox Group, Listbox, Radio Group, Select, Tabs, and Toggle Group. Pagination has a separate numeric contract: a controlled page past the end gives way to the last page, whether `total`, `itemsPerPage` or the page itself changed, and its owner is told through `update:modelValue`. An uncontrolled page keeps its first item in view when `itemsPerPage` changes.

For a domain of `n` items, `s` selected identities, and `d` disabled identities, reconciliation takes `O(n + s + d)` time and auxiliary space. Sectile intentionally rebuilds membership data from current props instead of retaining a cache across Vue renders.

## Disabled and readonly

Disabled components leave the interaction sequence and reject user mutation. Readonly components remain available for focus and reading while rejecting value changes. Closing is always allowed: a choice popup or a date picker that is open while its control becomes disabled still closes with Escape, with a press outside, or from code, and does not open again. Host packages project those distinctions through their native conventions.

A disabled item keeps the value it holds. A person can neither choose nor drop it, and clearing several values leaves it chosen. Name disabled items in the `disabledItems` of the control, so that the arrow keys pass over them as well.
