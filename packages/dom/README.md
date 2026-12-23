# @sectile/dom

[![npm](https://img.shields.io/npm/v/@sectile/dom)](https://www.npmjs.com/package/@sectile/dom)
[![license](https://img.shields.io/npm/l/@sectile/dom)](https://github.com/sectile/sectile/blob/main/packages/dom/LICENSE)

Browser input, focus, and ARIA bindings for Sectile semantics.

```sh
npm install @sectile/dom
```

## Highlights

- **Your markup**: connect behavior to elements your application already renders.
- **Input and accessibility**: keyboard, pointer, focus, and IME composition, with ARIA and state attributes.
- **Clean teardown**: each connection owns its listeners and observers and releases them on `destroy()`.
- **Native behavior kept**: text inputs keep native selection and IME composition, and form controls keep their form.

## Entry points

| Area | Entries |
| --- | --- |
| Components | `listbox`, `combobox`, `dialog`, `menu`, `tabs`, `tooltip`, `slider`, and more |
| Domains | `chart`, `form`, `tabular`, `virtual`, `temporal/*` |
| Browser | `position`, `placement`, `layer-host`, `presence`, `scroll-spy`, `fullscreen`, `media-gesture`, `drag-drop` |

## Learn more

- [Documentation](https://github.com/sectile/sectile/blob/main/docs/packages/dom.md)
- [DOM capabilities](https://github.com/sectile/sectile/blob/main/docs/packages/dom/capabilities.md)
- [Changelog](https://github.com/sectile/sectile/blob/main/packages/dom/CHANGELOG.md)
