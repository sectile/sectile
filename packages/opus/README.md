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
- `UIRating` renders a horizontal radio group. Its parts carry `data-scope="radio-group"`,
  and the `ui-rating` and `ui-rating__item` classes replace `data-scope="rating"` in custom styles.
- `UIStepper` renders tabs with manual activation. Its parts carry `data-scope="tabs"`, and the
  `ui-stepper`, `ui-stepper__list`, `ui-stepper__step`, and `ui-stepper__content` classes replace
  `data-scope="stepper"` in custom styles.
- Opus does not depend on `vue-router`. A link `to` value is passed unchanged to the link
  component your application provides (Nuxt's `NuxtLink` through `@sectile/opus/nuxt`), so
  route objects are typed as plain objects.
- Node.js 24 or later is required.
