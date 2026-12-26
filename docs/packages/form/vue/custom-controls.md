---
title: Custom controls
description: Integrate application-specific controls made from one or several elements with Vue FormField.
---

# Custom controls

Sectile input components already participate in `FormField`. Use the composables on this page only for an application component that owns its own DOM.

## One native input or textarea

Use `useNativeInputFormControl()` when one native input represents the field. Bind the returned props to that same element.

```vue
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useNativeInputFormControl } from '@sectile/vue/form'

const input = useTemplateRef<HTMLInputElement>('input')
const participation = useNativeInputFormControl(input)
</script>

<template>
  <input ref="input" v-bind="participation.controlProps.value" />
</template>
```

For a stable native template ref, use Vue 3.5 `useTemplateRef()`. It produces a shallow DOM reference and keeps the element type close to the template.

## Callback, dynamic, or external refs

Use `shallowRef()` when the element arrives through a callback ref, may change type, belongs to a collection, or is supplied by another component.

```ts
import { shallowRef } from 'vue'
import { useNativeInputFormControl } from '@sectile/vue/form'

const input = shallowRef<HTMLInputElement | null>(null)
const participation = useNativeInputFormControl(input)

function setInput(element: Element | null) {
  input.value = element instanceof HTMLInputElement ? element : null
}
```

Do not store DOM elements in a deep reactive `ref()`.

## Composite controls

Use `useCompositeFormControl()` when one answer is represented by several elements. Identify the semantic root, the element that receives focus, and the native elements that submit values.

```vue
<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import {
  provideFormControlOwner,
  useCompositeFormControl,
} from '@sectile/vue/form'

const value = ref(3)
const root = useTemplateRef<HTMLElement>('root')
const firstButton = useTemplateRef<HTMLButtonElement>('firstButton')
const submission = useTemplateRef<HTMLInputElement>('submission')

const participation = useCompositeFormControl({
  root,
  focusTarget: firstButton,
  submissions: () => [{ element: submission }],
  reset: () => { value.value = 3 },
  getValue: () => value.value,
})

provideFormControlOwner()
</script>

<template>
  <div ref="root" v-bind="participation.controlProps.value">
    <button ref="firstButton" type="button" @click="value = 1">1</button>
    <button type="button" @click="value = 2">2</button>
    <button type="button" @click="value = 3">3</button>
    <input ref="submission" type="hidden" :value="value" />
  </div>
</template>
```

`provideFormControlOwner()` prevents nested buttons or Sectile controls from registering as separate answers for the same `FormField`.

`getValue()` supplies the snapshot used for `dirty`. Form reads it after an event of the control and after each update of the component that called the composable, so a value the application changes counts as well. Return a stable primitive or an immutable value that represents the whole answer: a new object each time looks like a change each time. If the control needs domain-specific equality, provide `isValueEqual()` as well:

```ts
const participation = useCompositeFormControl({
  root,
  getValue: () => query.value,
  isValueEqual: (current, baseline) => (
    typeof current === 'string'
    && typeof baseline === 'string'
    && current.trim() === baseline.trim()
  ),
})
```

Callers do not need these options for an ordinary native input. Form snapshots its value, checked state, selected options, or selected files automatically. Sectile input components also provide their value snapshot through their existing Form integration.

A control that submits any number of values under one name passes `multiple: () => true`. The structured `values` then hold a list for it, also for one value and for none. Return `false` while the control is disabled and submits nothing.

When `reinitialize()` is called, the latest `getValue()` result becomes the new baseline. A custom `reset()` callback changes the control's value; after all reset callbacks finish, Form captures the resulting baseline.

## Finish an entry before submission

A control can hold an entry it has not turned into a value yet, such as text the user is still typing. Settle it in `prepareSubmission()`, which Form calls before it reads the values of a submission:

```ts
const participation = useCompositeFormControl({
  root,
  getValue: () => value.value,
  prepareSubmission: () => commitText() ? true : 'invalid-format',
})
```

Return `false` or the name of an issue to stop the submission. The control takes the focus, and [its messages](#provide-validation-messages) word the issue. `false` stands for the issue `incomplete`. Return a promise to make the submission wait, for instance until the application has rendered a controlled value. Validation while the user types or leaves the control does not call `prepareSubmission()`.

## Provide validation messages

A component that wraps a Sectile input can name the text of its native constraints, and of [text the input cannot take](./validation.md#submit-text-that-is-still-being-typed), with `provideFormControlMessages()`. The text appears in `FormMessage` inside a `FormField`, and in the bubble of the browser outside one.

```vue
<script setup lang="ts">
import { TextField } from '@sectile/vue/text'
import { provideFormControlMessages } from '@sectile/vue/form-boundary'

provideFormControlMessages((issue) => issue === 'missing' ? 'Enter an order number.' : '')
</script>

<template>
  <TextField />
</template>
```

The text of a wrapper takes the place of the `messages` of the `FormField`. An empty string leaves the issue to the `messages` of the `FormField`, then to the browser. The text applies to the control directly below, not to the controls shown inside that control. For a custom control that calls one of the `useFormControl()` composables, provide the text in the component around it.

## Usage boundary

Outside `FormField`, these composables only call `reset()`, when the native `<form>` around the control is reset, and show provided validation messages in the bubble of the browser. They change nothing else, so a custom control is reusable in both form and non-form contexts.

For a low-level control with separate semantic, focus, validation, or multiple named submission elements, use `useFormControl()`. Its type declaration in `@sectile/vue/form` lists the complete registration options, including `getValue` and `isValueEqual`.
