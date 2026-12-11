# @sectile/form

[![npm](https://img.shields.io/npm/v/@sectile/form)](https://www.npmjs.com/package/@sectile/form)
[![license](https://img.shields.io/npm/l/@sectile/form)](https://github.com/sectile/sectile/blob/main/packages/form/LICENSE)

Renderer-neutral form values, validation, and submission state.

```sh
npm install @sectile/form
```

## Highlights

- **Your inputs keep their values**: Form coordinates validation, errors, and submission around them.
- **Dirty and touched state**: reset to the baseline or accept the current values as a new one.
- **Layered validation**: native constraints, schemas, application rules, and server errors.
- **Files and uploads**: file values and upload progress as part of the form state.

## Entry points

| Area | Entries |
| --- | --- |
| State | `state`, `values`, `path` |
| Validation | `error`, `schema` |
| Files | `files`, `uploads` |

Browser and Vue hosts: `@sectile/dom/form` and `@sectile/vue/form`.

## Learn more

- [Documentation](https://github.com/sectile/sectile/blob/main/docs/packages/form.md)
- [Changelog](https://github.com/sectile/sectile/blob/main/packages/form/CHANGELOG.md)
