---
title: Fields and controls
description: Use native inputs, Sectile Vue components, groups, nested names, and external controls in one form.
---

# Fields and controls

A `FormField` represents one user-facing answer. Its child may be a native input, a Sectile component, or a compound group.

## Native and Sectile controls can be mixed

```vue
<FormRoot v-bind="submission">
  <FormField name="fullName" required>
    <FormLabel>Full name</FormLabel>
    <input autocomplete="name" />
    <FormMessage />
  </FormField>

  <FormField name="notifications">
    <FormLabel>Product notifications</FormLabel>
    <SwitchRoot value="enabled"><SwitchThumb /></SwitchRoot>
    <FormMessage />
  </FormField>

  <FormField name="team">
    <FormLabel>Team</FormLabel>
    <SelectRoot :items="teams">
      <SelectTrigger />
      <SelectContent>
        <SelectViewport>
          <SelectItem v-for="team in teams" :key="team" :value="team">
            {{ team }}
          </SelectItem>
        </SelectViewport>
      </SelectContent>
    </SelectRoot>
    <FormMessage />
  </FormField>
</FormRoot>
```

Sectile controls retain their normal controlled and uncontrolled APIs. Wrapping one in `FormField` adds form metadata and error presentation; it does not replace `v-model` or `defaultValue`.

## Per-field change state

Read `dirty` and `touched` from a `FormField` slot when UI depends on one answer:

```vue
<FormField name="email" v-slot="{ dirty, touched }">
  <FormLabel>Email address</FormLabel>
  <TextField type="email" />
  <span v-if="dirty">Changed</span>
  <span v-else-if="touched">Reviewed</span>
</FormField>
```

`dirty` compares the control's current value with its baseline and clears when the value returns to that baseline. `touched` records interaction separately. Native and Sectile controls follow the same rule when they participate through `FormField`.

It does not matter who changed the value: one that the application writes through `v-model` or a prop makes the field `dirty` as well. A component of your own that keeps the value of a plain `<input>` to itself should register it with [`useNativeInputFormControl()`](./custom-controls.md#one-native-input-or-textarea). Otherwise Form notices a value set inside that component only at the next input event or submission.

## Nested field names

Use a segment array when the submitted value should have an object or array shape.

```vue
<FormField :name="['profile', 'displayName']">…</FormField>
<FormField :name="['members', 0, 'email']">…</FormField>
```

| Field path | Native name | Structured value |
| --- | --- | --- |
| `email` | `email` | `values.email` |
| `['profile', 'displayName']` | `profile.displayName` | `values.profile.displayName` |
| `['members', 0, 'email']` | `members[0].email` | `values.members[0].email` |

A control for several answers always gives a list. This holds for `CheckboxGroupRoot`, `TagsInputRoot`, a `<select multiple>`, a file input with `multiple` and several native checkboxes of one name: `values.topics` is `[]` without a choice and `['news']` with one. A disabled control submits nothing, so its name is missing. Your own control says so with [`multiple`](./custom-controls.md#composite-controls).

Use native `FormData` when repeated names or files are the most useful representation. Use `values` after a schema when the application needs a typed object.

## Radio and checkbox groups

Wrap a related native group in one `FormField`. The browser continues to decide which controls are successful.

```vue
<FormField name="plan" required as="fieldset">
  <FormLabel as="legend">Plan</FormLabel>

  <label><input type="radio" value="free" /> Free</label>
  <label><input type="radio" value="pro" /> Pro</label>
  <FormMessage />
</FormField>
```

Use the same pattern for a checkbox group. Put `required` on an individual native checkbox only when that specific choice must be selected.

A fieldset still represents one answer and therefore one `FormField`. After a failed submission, Form focuses the first enabled control in the group that fails a native constraint. If only a schema or application rule makes the group invalid, Form focuses its first enabled control instead.

Wrap each child in a separate `FormField` when it represents an independent answer with its own error message. For an application-specific control made from several elements, set its `focusTarget` with [`useCompositeFormControl()`](./custom-controls.md#composite-controls).

## Named controls without `FormField`

A normal named input directly inside `FormRoot` still submits:

```vue
<FormRoot v-bind="submission">
  <input name="search" />
  <FormSubmit>Search</FormSubmit>
</FormRoot>
```

Use `FormField` when you also need connected labels, descriptions, errors, form state, or first-invalid focus. A named control without `FormField` is included in `FormData`, but Form does not track it as a field, so it does not contribute to `dirty` or `touched`.

## Fields without a form

A page that applies each change at once, such as a page of settings, has no form. A `FormField` works there too: it names and describes its control and passes `required`, `disabled`, and `readonly` on. It has no issues, because nothing validates it, and its slot reports the state of an untouched field.

```vue
<FormField name="language">
  <FormLabel>Language</FormLabel>
  <SelectRoot v-model="language" :items="languages">…</SelectRoot>
  <FormDescription>The language of menus and notices.</FormDescription>
</FormField>
```

## Controls outside the form element

Set an `id` on `FormRoot` and use the native `form` attribute for a control rendered elsewhere. Vue Teleports retain Form context, so a teleported Sectile or custom control can use the same approach.

```vue
<FormRoot id="settings-form" v-bind="submission">…</FormRoot>

<Teleport to="#page-actions">
  <FormSubmit form="settings-form">Save settings</FormSubmit>
</Teleport>
```

Continue with [custom controls](./custom-controls.md) when the field child is an application component that does not already integrate with Sectile Form.
