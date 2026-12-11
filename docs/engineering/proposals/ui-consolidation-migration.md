# Migration guide from `@connextable/ui`

Sectile and its packages do not refer to Connextable. This guide is the text that P6 puts in
the README of the archived `connextable/ui` repository, which points its users here. It was the
migration section of the Opus README before the import left the package documentation.

## Migrating from `@connextable/ui`

Opus replaces `@connextable/ui` 0.12.1 and starts its own version line at 0.1.0. Replace the
package and its identifiers:

| `@connextable/ui` | `@sectile/opus` |
| --- | --- |
| `@connextable/ui`, `/nuxt`, `/vite`, `/vue`, `/styles.css`, `/base.css` | The same subpaths under `@sectile/opus` |
| Nuxt config key `connextableUI` | `sectileOpus` |
| `ConnextableUIOptions`, `ConnextableUIViteOptions`, `ConnextableUIVueOptions` | `SectileOpusOptions`, `SectileOpusViteOptions`, `SectileOpusVueOptions` |
| Design tokens `--ui-*` | `--opus-*` |
| CSS classes, keyframes, and view transition names `ui-*` | `opus-*` |
| Data attributes `data-ui-*` | `data-opus-*` |
| Cascade layers `ui.base`, `ui.controls`, `ui.sectile`, `ui.motion` | `opus.base`, `opus.controls`, `opus.sectile`, `opus.motion` |

Components keep the `UI` prefix, such as `UIButton`.

Behavior changes from the Sectile packages Opus now builds on:

- `UIToggleGroup` and `UIToggleButton` no longer submit form values or accept `name`, `form`,
  and `required`; `UIToggleButton` also drops `value`. Pressed toggles are command state. Use
  `UICheckbox` or `UISwitch` for one submitted option, and `UIRadioGroup` or `UICheckboxGroup`
  for submitted choices.
- Built-in labels, dates, and numbers default to English (`en-US`), and dates to the UTC time
  zone. Set `locale` on `UIAppProvider` for localized dates, times, and numbers,
  `temporal.formatting.timeZone` for another time zone, and `messages` for built-in text in
  another language: `koMessages` from `@sectile/opus/locale` supplies Korean, and any object of
  the `OpusMessageOverrides` shape replaces individual messages. Without `messages`, built-in
  text stays English whatever the locale.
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
  and the `opus-rating` and `opus-rating__item` classes replace `data-scope="rating"` in custom styles.
- `UIStepper` renders tabs with manual activation. Its parts carry `data-scope="tabs"`, and the
  `opus-stepper`, `opus-stepper__list`, `opus-stepper__step`, and `opus-stepper__content` classes replace
  `data-scope="stepper"` in custom styles.
- Opus does not depend on `vue-router`. A link `to` value is passed unchanged to the link
  component your application provides (Nuxt's `NuxtLink` through `@sectile/opus/nuxt`), so
  route objects are typed as plain objects.
- Node.js 24 or later is required.

Event changes. Opus forwards the events of the Sectile parts under their own names and with
their own arguments, and no longer wraps a payload in `{ value }`, `{ error }`, or `{ reason }`:

- Handlers receive the value directly: `invoke(id)`, `closeRequest(reason)`, `command(command)`,
  `error(error)`, `tick(valueMs)`, `select(item)`, and likewise for `activate`, `announce`,
  `reorderRequest`, `interactOutside`, `anchorPositioned`, `enter`, `leave`, `gestureMove`, and
  `gestureEnd`.
- Renamed events:

  | Component | `@connextable/ui` | `@sectile/opus` |
  | --- | --- | --- |
  | `UICombobox` | `@select` | `@accept` |
  | `UIFeed` | `@window-request` | `@request-window` |
  | `UIGrid` | `@start-edit`, `@commit-edit`, `@cancel-edit` | `@edit-start`, `@edit-commit`, `@edit-cancel`, each with the cell id |
  | `UIFileInput` | `@select` | `@change`, with the files and the change source |
  | `UITransfer` | `@move-request` | `@move`; `@activate` receives `(side, id)` |
  | `UITreeSelect` | `@search-request` | `@search` |

- `UIForm` and `defineFormHandlers` pass the Sectile submit event to `submit`. Read the validated
  values from `submit({ values })` instead of `submit({ value })`.
- The `transition` prop, `useComponentTransition`, `ComponentTransition`, `TransitionHandler`, and
  `StateTransitionContext` are removed. State changes are Vue events, which `useComponentEvent`
  also observes:

  | Component | `transition` entry | Event |
  | --- | --- | --- |
  | `UISelect`, `UICombobox`, `UIListbox`, `UICascadeSelect`, `UITabs`, `UIFeed` | `highlightedValue` | `@highlight`, with the highlighted value |
  | `UIForm` | `state` | `@state-change`, with the new `FormState` |
  | `UIVirtualList`, `UIVirtualGrid`, `UIVirtualizer` and the other virtual roots | `plan`, `state` | `@plan-change`, `@state-change` |
  | `UISequenceReorder`, `UITreeReorder` | `interaction` | `@interaction-change`, with `{ type, interaction, accepted }` |
  | `UIPinInput` | `completion` | `@complete`, with the code the user completed by typing or pasting; a complete `v-model` value does not emit it |
  | `UITimer` | `running` | `@running-change`, with the running flag and the action or `complete` that changed it; starting with `auto-start` reports no change |
  | `UIFileInput` | `dragState` | `@drag-change`, with the dragging flag and `enter`, `leave`, `drop` or `unavailable`; a cancelled drag reports `leave` |
  | `UIAsyncAction`, `UICopyToClipboard`, `UIImage` | `status` | `@status-change` |
  | `UIFullscreen` | `active` | `@active-change` |
  | `UIInfiniteScroll` | `status` | `@load-status-change` |
  | `UIScrollSpy` | `activeId` | `@active-id-change` |
  | `UIFileUpload` | `file`, `status` | `@file-change`, `@status-change` |
  | `UIFileUploadQueue` | `itemStatus` | `@item-status-change` |

  The `*-change` events from `@status-change` down carry `{ previous, current, reason }` and any
  `detail`, typed as `StateChange`. Their `*TransitionContext` types are renamed to `*Change`,
  such as `AsyncActionStatusChange`.
- `UIFileInput` reports a paste as the `paste` source and removing one file as the `remove`
  source, where it used to report `programmatic` and `clear`. The `#picker` slot reads `dragging`
  from the owner state, and the component exposes `removeFile(index)`.
- `@sectile/opus/component` no longer exports the component owner kit
  (`defineComponentContract`, `defineComponentFeature`, `createComponentOwner`,
  `provideComponentOwner`, `useComponentOwner`, and their types), `ValueEventContext`,
  `ErrorEventContext`, or `FormSubmitContext`.
