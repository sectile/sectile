# Sectile Opus

Styled Vue components for business applications, from operations dashboards to canvas editors.
Opus builds on the headless `@sectile/vue` parts and adds layout, tokens, and themes.

```sh
npm install @sectile/opus
```

- [Documentation site source](https://github.com/sectile/sectile/tree/main/apps/opus-docs)
- [MIT License](LICENSE)

## Migrating from `@connextable/ui`

Opus replaces `@connextable/ui` 0.12.1 and starts its own version line at 0.1.0. Replace the
package and its identifiers:

| `@connextable/ui` | `@sectile/opus` |
| --- | --- |
| `@connextable/ui`, `/nuxt`, `/vite`, `/vue`, `/styles.css`, `/base.css` | The same subpaths under `@sectile/opus` |
| Nuxt config key `connextableUI` | `sectileOpus` |
| `ConnextableUIOptions`, `ConnextableUIViteOptions`, `ConnextableUIVueOptions` | `SectileOpusOptions`, `SectileOpusViteOptions`, `SectileOpusVueOptions` |

Behavior changes from the Sectile packages Opus now builds on:

- `UIToggleGroup` and `UIToggleButton` no longer submit form values or accept `name`, `form`,
  and `required`; `UIToggleButton` also drops `value`. Pressed toggles are command state. Use
  `UICheckbox` or `UISwitch` for one submitted option, and `UIRadioGroup` or `UICheckboxGroup`
  for submitted choices.
- Built-in labels, dates, and numbers default to English (`en-US`), and dates to the UTC time
  zone. Set `locale` on `UIAppProvider` for Korean labels and localized formats, and
  `temporal.formatting.timeZone` for another time zone.
- `createFileUploadAdapter` and `FileUploadHTTPOptions` are removed; the application owns upload
  transport. Pass a `FileUploadAdapter`, a function that receives `{ file, signal, reportProgress }`
  and returns `{ result }`, to `UIFileUpload` and `UIFileUploadQueue`.
- The `@sectile/opus/preferences` subpath, `providePreferences`, and `usePreference` are removed.
  Persisting user settings is application state; keep it in your own store, such as a cookie
  with Nuxt's `useCookie` so the server and the browser render the same first screen.
- `UITabs variant="document"` activates a tab when it receives focus unless `activation-mode`
  is `manual`, and `UIWindowSplitter` moves by `step` 1 and `page-step` 10 unless they are set.
  Both follow the Sectile defaults instead of Opus overrides.
- `UIPieChart`, `UIBandChart`, `UIScatterChart`, and `UIIntervalChart` no longer hide invalid
  data. Negative or non-finite values, reversed bounds or intervals, and pie radii outside
  `0 <= inner-radius < outer-radius <= 1` are reported through the chart's `error` event, or
  thrown when nothing listens. Rows without a value are still left out.
- `UIReorderFeedback` no longer takes `focus`. `UITreeReorder` and `UISequenceReorder` return
  focus to an item that a move remounts, including across columns.
- `UIRating` renders a horizontal radio group. Its parts carry `data-scope="radio-group"`,
  and the `ui-rating` and `ui-rating__item` classes replace `data-scope="rating"` in custom styles.
- `UIStepper` renders tabs with manual activation. Its parts carry `data-scope="tabs"`, and the
  `ui-stepper`, `ui-stepper__list`, `ui-stepper__step`, and `ui-stepper__content` classes replace
  `data-scope="stepper"` in custom styles.
- Opus does not depend on `vue-router`. A link `to` value is passed unchanged to the link
  component your application provides (Nuxt's `NuxtLink` through `@sectile/opus/nuxt`), so
  route objects are typed as plain objects.
- Node.js 24 or later is required.
