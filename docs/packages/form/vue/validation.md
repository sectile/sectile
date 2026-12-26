---
title: Validation and errors
description: Combine browser constraints, application checks, schemas, and server errors in a Vue form.
---

# Validation and errors

Form can present errors from the browser, application code, a Standard Schema, or a server response. Every source uses the same `FormMessage` and `FormSummary` UI.

Listen to `FormRoot`'s `@diagnostics-change` event to check that custom controls register correctly. It emits the current diagnostics with a stable `code`, a `fieldID`, and developer-facing `message` after the controls settle. A render test can assert on the code and field ID. Registering the missing control or removing its field clears the diagnostic.

A persistent configuration issue blocks submission. The summary displays a plain form-level message. If the form has no summary, the root shows that message after a submit attempt. Field messages continue to show validation feedback.

## Start with browser constraints

Use native attributes whenever they express the rule:

```vue
<FormField name="email" required>
  <FormLabel>Email address</FormLabel>
  <TextField type="email" minlength="6" autocomplete="email" />
  <FormMessage />
</FormField>
```

### Use the language of the application

The message of a browser constraint follows the language of the browser, not of the application. Pass a function that returns the text as `messages` of the `FormField`:

```ts
import type { FormControlMessages } from '@sectile/vue/form'

const messages: FormControlMessages = (issue, details) => {
  if (issue === 'missing') return 'Enter an email address.'
  if (issue === 'too-short') return `Enter at least ${details.minLength} characters.`
  return ''
}
```

```vue
<FormField name="email" required :messages="messages">
  …
</FormField>
```

Form calls the function each time it reads an error, so a changed language applies from the next validation. An empty string keeps the message of the browser. A text the application set with `setCustomValidity()` and the messages of `validate`, a schema, and a server stay as they are.

A control used in many fields can [provide its own messages](./custom-controls.md#provide-validation-messages).

### Submit text that is still being typed

Date, time, number, quantity, spin button, telephone, and color fields turn typed text into a value when the user leaves the field. A form can submit before that, for instance through a keyboard shortcut. The field then settles its text first, so the form sends the value the user sees. When the application controls the value, the submission waits until the application has rendered its answer. An `Editable` whose edit is open commits it in the same way.

Some texts stop the submission: one the field cannot read, a value outside its bounds, a range without one of its ends, and a text that the policies of an `Editable` refuse. The field keeps the text, takes the focus, and shows a message. `messages` receives these issues as well:

| Issue | Meaning | `details` |
| --- | --- | --- |
| `invalid-format` | The text is not a date, a number, or whatever the field takes. | `format` |
| `out-of-range` | The value is below the minimum or above the maximum. | `min`, `max` |
| `step-mismatch` | The value lies between two steps. | `step` |
| `unavailable` | The value cannot be chosen, or the application did not take it. | |
| `reversed` | The range ends before it starts. | |
| `missing` | The range lacks one of its ends. | |

Each detail is present when the field has it. Without `messages` the text is in English. The fields work the same way in a plain `<form>`, where the bubble of the browser shows the message.

### Skip native validation

Native `novalidate` on the form and `formnovalidate` on a submit button keep their normal HTML meaning. Application and schema validation can still run when native validation is skipped. `FormRoot` sets `novalidate="connected"` itself while it checks native constraints in place of the browser; this does not skip them.

## Focus after failed validation

After a failed submission, Form focuses the earliest invalid primary field in rendered form order. The order in which a validator returns issues does not affect this choice. If no invalid issue has a registered primary field, Form focuses the earliest related field instead.

When that field contains a fieldset, Form chooses a control inside the group as described in [Radio and checkbox groups](./fields.md#radio-and-checkbox-groups).

## Present a summary

`FormSummary` exposes each issue once, even when one issue invalidates several fields.

```vue
<FormRoot v-bind="submission">
  <FormSummary v-slot="{ submission, issues, serverIssues, firstIssue }">
    <p v-if="submission.failure">{{ submission.failure.message }}</p>
    <p v-else-if="firstIssue">{{ firstIssue.message }}</p>
    <small v-if="serverIssues.length">The server rejected {{ serverIssues.length }} value(s).</small>
  </FormSummary>
  <!-- fields -->
</FormRoot>
```

The slot also exposes `validation` and `valid`. Without a custom slot, `FormSummary` renders the submission failure followed by one message for each current issue.

## Application validation

Use `validate` for rules that involve multiple fields or application data. Return messages with a field path, or omit the path for a form-wide message.

```ts
const validate = (values: Record<string, unknown>) => ({
  issues: values.password === values.confirmPassword
    ? []
    : [{ path: 'confirmPassword', message: 'Passwords do not match.' }],
})
```

```vue
<FormRoot
  v-bind="submission"
  :validate="validate"
  :validate-on="['blur']"
  :revalidate-on="['input']"
>
  …
</FormRoot>
```

`validateOn` controls the first interactive check. `revalidateOn` controls when a corrected form is checked again after a failed check, until it is valid, submitted, reset, or reinitialized. Submission always performs the complete validation pass.

A value that the application changes, for instance through `v-model`, is checked like one a person typed.

`validate` and `schema` may be written inline. Each check uses the function of the latest render, and a render alone neither clears the messages nor ends a running submission. Adding or removing either one starts the checks anew.

## One issue related to several fields

Use `relatedPaths` when one message describes a relationship between values. The issue appears once in the summary while every registered field named by `path` or `relatedPaths` becomes invalid.

```ts
const validate = (values: Record<string, unknown>) => ({
  issues: lookupMatches(values.orderNumber, values.email)
    ? []
    : [{
        path: 'orderNumber',
        relatedPaths: ['email'],
        message: 'Check the order number and email.',
      }],
})
```

The field named by `path` owns the message and renders it through `FormMessage`. Fields named by `relatedPaths` also become invalid and reference the summary for accessible error context without repeating the message.

At the state level, `allIssues` is the complete ordered list. The form-level `issues` list contains issues without a registered primary field. Each field's `issues` list contains messages it owns, while `relatedIssues` contains messages owned by another field that also make this field invalid. Use `allIssues` for a complete custom summary instead of combining the field-level lists.

## Standard Schema validation

Pass any Standard Schema implementation to `defineFormSubmission()`. The schema validates the submitted values and its output type is inferred in `onSubmit`.

```ts
const submission = defineFormSubmission({
  schema: accountSchema,
  onSubmit: ({ values }) => {
    values.accountId // inferred from accountSchema output
    return saveAccount(values)
  },
})
```

Schema issues that contain paths appear in the matching `FormMessage`. Other issues appear in `FormSummary`.

## Server errors

Return field-related issues, a form-wide submission failure, or both from a managed submission:

```ts
const submission = defineFormSubmission({
  onSubmit: async ({ formData }) => {
    const result = await createAccount(formData)
    if (result.ok) return { ok: true }

    if (result.emailTaken) {
      return {
        ok: false,
        issues: [{ path: 'email', message: 'This email is already registered.' }],
      }
    }
    return {
      ok: false,
      failure: { message: 'The account could not be created. Try again.' },
    }
  },
})
```

A `failure` changes `submission.status` to `failed` without making the form or its fields invalid. Server issues do make their primary and related fields invalid. A real value change in any associated field clears that server issue; unrelated input does not. A new submit attempt clears the previous failure and server issues before validating again.

For application issues supplied independently of submission, pass the `issues` prop:

```vue
<FormRoot v-bind="submission" :issues="serverIssues">…</FormRoot>
```

The prop alone decides about these issues: they are there from the first render and stay through a reset until the application changes the list. Several issues may share an `id`, such as an error code; the later ones then get an id of their own in the state.

Keep user-facing messages explicit. Use `mapSubmitError` to translate an unexpected rejected promise into a safe `{ message }` failure without exposing service or stack details.
