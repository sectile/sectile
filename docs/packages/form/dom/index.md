---
title: DOM forms
description: Connect Sectile Form behavior to an existing HTML form without Vue.
---

# DOM forms

Install the DOM integration and its optional Form peer:

```sh
pnpm add @sectile/core @sectile/form @sectile/dom
```

## Connect existing markup

Start with ordinary HTML. The form remains usable before JavaScript loads.

```html
<form id="account-form">
  <div id="account-summary"></div>

  <label for="account-email">Email address</label>
  <input id="account-email" name="email" type="email" required>

  <button type="reset">Reset</button>
  <button type="submit">Save account</button>
</form>
```

Create one connection and identify the controls that should receive field errors and focus recovery:

```ts
import { createForm, defineFormSubmission } from '@sectile/dom/form'

const formElement = document.querySelector<HTMLFormElement>('#account-form')!
const summary = document.querySelector<HTMLElement>('#account-summary')!
const email = document.querySelector<HTMLInputElement>('#account-email')!

const submission = defineFormSubmission({
  onSubmit: ({ formData }) => saveAccount(formData),
})

const form = createForm({
  form: formElement,
  summary,
  participants: [{ id: 'email', element: email }],
  ...submission,
})

window.addEventListener('pagehide', () => form.destroy(), { once: true })
```

Named controls that are not listed as participants still appear in native `FormData`. Register a participant when the control also needs field state, error targeting, reset integration, or custom focus behavior.

## Native or managed submission

Omit `onSubmit` when the browser should follow the form's `action`, `method`, `enctype`, `target`, and submit button overrides.

```ts
const form = createForm({ form: formElement })
```

Provide `onSubmit` when JavaScript should save the result. The callback receives the original `SubmitEvent`, native `FormData`, structured `values`, and the submitter.

```ts
const form = createForm({
  form: formElement,
  onSubmit: async ({ formData, submitter, reinitialize }) => {
    await fetch('/account', {
      method: 'POST',
      body: formData,
      headers: submitter?.dataset.intent === 'draft'
        ? { 'X-Save-Mode': 'draft' }
        : undefined,
    })
    reinitialize()
  },
})
```

The submit payload's `reinitialize()` request is applied only after a successful managed submission. If the handler throws, rejects, or returns `{ ok: false }`, the existing dirty baseline remains. A field the user edited while the handler ran keeps the submitted value as its baseline, so the edit stays unsaved.

The connection checks native constraints itself and sets `novalidate` on the form while it is connected, so that `checkValidity()` and `reportValidity()` do not count as submissions. The browser still shows its message at the first invalid control. A `novalidate` of your own keeps its meaning.

## Dirty and touched state

Subscribe when application UI depends on form state:

```ts
const unsubscribe = form.subscribe(({ state }) => {
  unsavedBadge.hidden = !state.dirty
  saveButton.disabled = state.submission.status === 'submitting'
})
```

`dirty` means that at least one participant's current value differs from its baseline. It returns to `false` when every value returns to that baseline. `touched` records interaction separately and may stay `true` even when `dirty` is `false`.

Lifecycle metadata is grouped as `state.validation` (`generation`, `status`, `trigger`, and `intent`) and `state.submission` (`generation`, `status`, `count`, and `failure`). A submission `failure` reports a failed save without making the fields invalid. Server `issues` remain the validation channel for rejected values. `state.revalidation` names the intent of the last failed check while its corrections are still being checked, and is `null` otherwise.

A validation callback issue may include `relatedPaths` in addition to its primary `path`. A managed-submission server issue uses the participant IDs `fieldID` and `relatedFieldIds`. In either case, the issue appears once in the summary while all matched participants become invalid. Changing the value of a primary or related participant clears a server issue; changing an unrelated participant does not.

Native inputs, textareas, selects, checkboxes, radios, and file inputs are snapshotted automatically. A custom participant can describe its value and equality rules:

```ts
interface RangeSnapshot {
  readonly start: number
  readonly end: number
}

const isRangeSnapshot = (value: unknown): value is RangeSnapshot => (
  typeof value === 'object'
  && value !== null
  && 'start' in value
  && 'end' in value
)

const unregister = form.registerParticipant({
  id: 'range',
  element: rangeRoot,
  getValue: () => ({ start: range.start, end: range.end }),
  isValueEqual: (current, baseline) => (
    isRangeSnapshot(current)
    && isRangeSnapshot(baseline)
    && current.start === baseline.start
    && current.end === baseline.end
  ),
})
```

Call `refreshParticipant('range')` after a custom control changes outside a native `input` or `change` event.

A participant that submits any number of values under one name sets `multiple: true`. The structured `values` then hold a list for it, also for one value and for none. A `<select multiple>`, a file input with `multiple` and several checkboxes of one name are lists without it.

The message of a native constraint follows the language of the browser. Give a participant `messages` to return a text of the application instead. Form calls it when it reads the issue, and an empty string keeps the message of the browser:

```ts
form.registerParticipant({
  id: 'email',
  element: email,
  messages: (issue) => issue === 'missing' ? 'Enter an email address.' : '',
})
```

For a control outside a connected form, `connectNativeMessages` from `@sectile/dom/form/messages` shows the text in the bubble of the browser.

A participant that holds an entry it has not turned into a value yet, such as typed text, can settle it in `prepareSubmission`. Form calls it before it reads the values of a submission. Return `false` or the name of an issue to stop the submission, and `messages` words that issue. Return a promise to make the submission wait:

```ts
form.registerParticipant({
  id: 'amount',
  element: amount,
  prepareSubmission: () => commitText() ? true : 'invalid-format',
  messages: (issue) => issue === 'invalid-format' ? 'Enter an amount.' : '',
})
```

The fields of `@sectile/dom` that take typed text settle it on their own, unless their participant has a `prepareSubmission`. Pass `message` to such a field to word a text it cannot take. A participant of your own can return the `prepareSubmission()` of the field: it answers at once, or with a promise while the owner of a controlled value has yet to take it.

## Establish a new baseline

`reinitialize()` adopts every participant's current value as its new baseline without changing the controls:

```ts
form.reinitialize()
```

By default it also clears touched, validation, and submission metadata. Preserve selected groups when needed:

```ts
form.reinitialize({
  preserve: {
    touched: true,
    validation: true,
    submission: true,
  },
})
```

When the application renders its values later than it calls `reinitialize()`, pass `onReinitialize` to `createForm()`. Form calls it after it took the baseline; once the values are in place, `refreshParticipant(id, 'baseline')` takes the value of one participant again. Leave out the participants the callback receives: they were edited while the submission ran and keep the submitted value.

Use `reset()` when controls should return to their defaults. Use `reinitialize()` when the current values should stay on screen and count as saved. The `FormConnection` type in `@sectile/dom/form` lists the preservation options and related state.

## Dynamic controls

Call `registerParticipant()` when a field is added after the connection is created. Keep the returned cleanup function and call it when that field is removed.

```ts
const unregister = form.registerParticipant({
  id: 'phone',
  element: phoneInput,
})

// When the input leaves the page:
unregister()
```

The `@sectile/dom/form` type declarations define validation options, managed-submission result types, selectors, and the complete `FormConnection` contract.
