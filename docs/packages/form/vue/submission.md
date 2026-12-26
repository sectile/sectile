---
title: Submission, reset, and reinitialization
description: Choose native or managed submission in Vue, handle FormData and schemas, and establish a new value baseline after saving.
---

# Submission, reset, and reinitialization

Choose between normal browser navigation and a JavaScript-managed save. Both paths use the native form and submitter semantics.

## Managed submission

`defineFormSubmission()` keeps the optional schema and callback together. Pass the result to `FormRoot` with `v-bind`.

```ts
const submission = defineFormSubmission({
  onSubmit: async ({ formData, submitter, reinitialize }) => {
    await saveProfile(formData, {
      mode: submitter?.dataset.intent === 'draft' ? 'draft' : 'publish',
    })
    reinitialize()
  },
})
```

Calling `reinitialize()` inside the handler makes the values that were just saved the new dirty baseline. The request is applied only if the managed submission succeeds. A thrown error or `{ ok: false }` leaves the existing baseline and dirty state intact. A field the user edited while the handler ran keeps the submitted value as its baseline, so it stays `dirty`.

Without a schema, prefer `formData`. It accurately represents files, repeated names, checkbox and radio omissions, disabled controls, and the clicked submit button.

```ts
const avatar = formData.get('avatar')
if (avatar instanceof File) await uploadAvatar(avatar)

const interests = formData.getAll('interest')
```

## Typed schema output

When a Standard Schema is provided, `values` is the schema's transformed output.

```ts
const submission = defineFormSubmission({
  schema: checkoutSchema,
  onSubmit: ({ values }) => {
    values.quantity // inferred number after schema transformation
    return placeOrder(values)
  },
})
```

This is the typed boundary for a submission. `FormRoot` and `FormField` remain ordinary static Vue components.

## Validation and submission state

`FormRoot` exposes cohesive `validation` and `submission` snapshots. Read `submission.status` to present progress and prevent an extra click while a save is running.

```vue
<FormRoot v-bind="submission" v-slot="{ submission }">
  <!-- fields -->
  <FormSubmit :disabled="submission.status === 'submitting'">
    {{ submission.status === 'submitting' ? 'Saving…' : 'Save' }}
  </FormSubmit>
</FormRoot>
```

The public snapshots group the values that must change together:

```ts
state.validation // { generation, status, trigger, intent }
state.submission // { generation, status, count, failure }
```

The root slot also exposes `submitted` and `submitCount` as conveniences derived from `submission.count`. A successful result may return `{ ok: true }` or no value.

## Report a failed save

A failed result separates the save outcome from invalid input:

```ts
return {
  ok: false,
  failure: { message: 'The service is temporarily unavailable.' },
}
```

This sets `submission.status` to `failed` and retains the message in `submission.failure`; it does not make a valid form invalid or move focus to a field. Return `issues` when the server rejected specific values. An issue may use `path` plus `relatedPaths` when one message concerns several fields. `FormSummary` renders either kind of failure and exposes both through its slot.

## Adopt the current values as the new baseline

Call `reinitialize()` when the current values should become the form's new starting point without changing those values. It clears `dirty` and resets touched, validation, and submission metadata by default.

The action is available from the `FormRoot` slot as well as the exposed component ref:

```vue
<FormRoot v-bind="submission" v-slot="{ dirty, reinitialize }">
  <!-- fields -->
  <p v-if="dirty">You have unsaved changes.</p>
  <button type="button" @click="reinitialize()">
    Accept current values
  </button>
</FormRoot>
```

Pass preservation options when part of the existing state should remain:

```ts
reinitialize({
  preserve: {
    touched: true,
    validation: true,
    submission: true,
  },
})
```

| Option | Preserves |
| --- | --- |
| `touched` | Field interaction history. |
| `validation` | Browser, callback, and schema validation state and issues. |
| `submission` | Submission generation, status, attempt count, failure, and server issues. |

Configured form and field issues remain in either case. `dirty` always becomes `false` because the current field and control values become the new baseline.

## Native submission

Leave out `onSubmit` to let the browser perform its normal navigation:

```vue
<FormRoot action="/checkout" method="post" enctype="multipart/form-data">
  <!-- fields -->
  <FormSubmit>Place order</FormSubmit>
</FormRoot>
```

Submit button overrides such as `formaction`, `formmethod`, `formenctype`, `formtarget`, and `formnovalidate` remain available.

## Reset

`FormReset` renders a native reset button:

```vue
<FormReset>Discard changes</FormReset>
```

Reset restores native controls and uncontrolled Sectile components to their defaults. Controlled components remain owned by the application, so update their `v-model` in `onReset` when the product should reset them too.

```vue
<script setup lang="ts">
const enabled = ref(true)
const resetControlledValues = () => { enabled.value = true }
</script>

<template>
  <FormRoot v-bind="submission" :on-reset="resetControlledValues">
    <FormField name="enabled">
      <SwitchRoot v-model="enabled" value="yes"><SwitchThumb /></SwitchRoot>
    </FormField>
    <FormReset>Reset</FormReset>
  </FormRoot>
</template>
```

After the reset callbacks finish and the application has rendered the values it set in them, the resulting values become the dirty baseline. The same applies to values set together with a call of `reinitialize()`.

## Reset or reinitialize?

| Goal | Use | Values | State |
| --- | --- | --- | --- |
| Discard edits and restore control defaults | `reset()` or `FormReset` | Native and uncontrolled values return to their defaults; the application must update controlled values. | Form state is cleared and the reset values become the baseline. |
| Keep the values currently on screen and treat them as saved | `reinitialize()` | Unchanged. | `dirty` clears; touched, validation, and submission state reset unless preserved. |

Unsaved-change prompts for browser refreshes or client-side navigation, and draft persistence in storage, belong to the application. Use `dirty` to decide when to warn and call `reinitialize()` after the application has successfully saved or restored a draft.
