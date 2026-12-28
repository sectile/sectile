# Shared form control contract

## Connecting a control to a form

| Contract | Behavior |
| --- | --- |
| Value | `v-model` is a value the application controls, and `default-value` is the initial value of the control's own state. A control that offers a text draft or a search query has a dedicated model for it. |
| Field without a form | `UIFormField` works outside `UIForm` for a page that applies each change at once. It names and describes the control and shows no issue. `layout="row"` puts the texts at the start and the control at the end, as a row of settings, and draws a line between such rows. The control takes a line of its own where the row is narrow. |
| `class` and `style` | They land on the outermost element of the control, which is the frame of a field, together with the scope of the application's own styles. Other attributes such as `autocomplete` and `aria-label` land on the input. |
| One value or several | A control for one choice has the value of its item and `null` while nothing is chosen. A control for several has an array. |
| Accessible name and description | The `label` and `description` of `UIFormField` provide the name and the help text. A standalone control takes a connected HTML label, its own `label`, or an accessible name. An `aria-label` or `aria-describedby` on a control lands on the element with the role, so on the input and never on the frame around it. A control with several parts to reach becomes a `group` with that name. In a field, a description of the control comes first and those of the field follow it. |
| Input guidance | Put an example shown only while the value is empty in `placeholder`, and a format or condition that stays visible in `description`. [W3C form instructions](https://www.w3.org/WAI/tutorials/forms/instructions/) |
| Submission | `name` is the submission key. A control placed outside its form passes the form's ID to `form`. Multiple selected values repeat the same key, and each end of a time range submits under its own path. |
| Required and errors | `required` asks for a value that suits the control. `UIFormField` shows the required mark with the label and shows validation errors as text. A composite control validates its actual value. The text of an empty value, a length, a pattern, or a form of address comes from the messages of the application, English by default, and never from the browser. The text of a pattern ends with the `title` of the input. A text set with `setCustomValidity` and an issue of `validate` or `schema` stay as the application wrote them. |
| Typed text | Date, time, number, quantity, spin button, telephone, and color controls settle a text that is still being typed before their form reads it, also outside `UIForm`. A text the control cannot take, a value outside its bounds, half a range, and a value the application did not take stop the submission. The control keeps the text and the focus, and the messages of the application explain it. |
| Input state | `readonly` locks the value and keeps its existing submission. `disabled` stops interaction and removes the control from submission. Required checks apply to editable controls that users can reach. |
| Clearing and reset | A control that offers `clearable` empties its current value with the clear button, and the empty value follows that control's model type. Resetting a form returns the control's own state to its default. State bound with `v-model` stays under application control. |
| Browser input | `UITextField` is a plain text input and takes no `type`. A password, email address, web address, telephone number, or search query has its own field, which sets the native type, the keyboard, and the `autocomplete` default for its purpose. Other HTML options such as `autocomplete` and `inputmode` stay attributes. A PIN asks for one-time-code autofill with `otp`. |

Form association, exclusion of disabled controls from submission, and
validation follow the [HTML form control standard](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html).

When an input or selection button has a border, the clear button sits inside
it. Lists and trees place the clear button in the same panel, apart from the
items. After clearing, keyboard focus returns to the control.

Such a control also takes an icon at each end as `icon` and `trailing-icon`, and
a button or anything else in `#leading` and `#trailing`. What stands there is not
part of the value and is not submitted. A button in a slot has its own label and
takes focus by itself. A disabled control does not disable it.

## Contracts by control

| Controls | Contract |
| --- | --- |
| `UITextField`, `UINumberField`, `UIQuantityField`, `UISpinButton` | The native input receives the name, help text, and required condition. A quantity field submits the number of its canonical unit, `unit`, whatever unit it shows. With `format`, a number field and a quantity field show a settled number in the locale of the application and submit the plain decimal under the same name. The submission attributes of `UITextField` are part of its public type. |
| `UIPasswordField`, `UIEmailField`, `UIURLField`, `UISearchField` | The native input receives the name, `form`, required condition, and the state of the surrounding `UIFormField`, like `UITextField`. The password field requires an explicit `autocomplete` (`current-password` or `new-password`), never blocks paste or autofill, and conceals itself when its form is submitted or reset and when the page is hidden. The reveal state and the `search` events are not form data. The email and URL fields write the localized validity message through `setCustomValidity`; the other fields hand it to the form, or to the browser outside one. The form and the browser show the same text either way. The URL field accepts only the schemes in `schemes` (`http` and `https` by default). |
| `UITelField` | The visible input receives `required` and the validity message. A hidden input submits the canonical value under `name`, and an invalid draft stays visible, stops the submission, and reports `invalid-format` until the next edit. A form reset restores the default value and its formatted text. |
| `UIEditable`, `UIGridEditor` | The default input of the inline editor receives attributes including `form` and `required`. A cell editor can take the label and error of `UIFormField`; inside a grid it follows the cell's edit and save flow. `UIEditable` commits an open edit before its form reads the value. A text its policies refuse stops the submission, and `invalid-message` is its message, or else the message of the application for a text it cannot take. |
| `UIPinInput`, `UITagsInput` | A PIN meets its required condition only when every digit is filled, and a refused submission leads to its first empty cell. A code that is longer than `length` is cut, and `v-model` gets what is left. Tags need at least one value committed with <kbd>Enter</kbd> or a similar key. A PIN submits one string, and tags submit a repeated name. A text that is no tag yet is not submitted, and stays in the field. |
| `UICheckbox`, `UISwitch`, `UIRadioGroup` | The submission attributes are part of the public type. Inside `UIFormField` the control's own label can be omitted. An unchecked checkbox or switch submits nothing, like a native checkbox. |
| `UICheckboxGroup`, `UICheckboxTree` | A group is required to have at least one selected value. A checkbox tree submits its selected IDs like other multiple selections. |
| `UIToggleButton`, `UIToggleGroup` | Pressed state is command state, not data, so they submit no form value and take no `name`, `form`, or `required`. Use `UICheckbox` or `UISwitch` for one submitted option, and `UICheckboxGroup` or `UIRadioGroup` for a submitted choice. `UIRadioGroup variant="segmented"` draws a value of a few in one frame, as a toggle group does. |
| `UISelect`, `UITreeSelect`, `UICombobox` | Select supports `label` and error association. TreeSelect connects the field's label, help text, and selected IDs to its input and its submission. The native submission of Combobox is the input text; manage the selected ID with `v-model`. |
| `UIListbox`, `UICascadeSelect`, `UITransfer` | The selected value, or the target list of Transfer, is submitted. `UICascadeSelect` submits the same value in its popup and `inline` forms. A read-only control does not block submission with a required-selection check. |
| `UISlider`, `UIMultiThumbSlider`, `UIRating`, `UIColorPicker` | Sliders and the color picker start with a defined value. Rating can start unrated and supports `required` while it is editable. |
| `UICalendar`, `UIRangeCalendar` | They submit a single date, or a start and an end date. While read-only they keep year and month navigation and their submission. Times added to a calendar are managed with `v-model:time`, or `v-model:start-time` and `v-model:end-time`. |
| `UIDateField`, `UIDateRangeField`, `UIDateTimeField`, `UIDateTimeRangeField`, `UITimeField`, `UITimeRangeField` | Values are typed as text, and fields that support it open a picker with `picker`. The `granularity` of `UIDateField` and `UIDateRangeField` selects day, month, or year input. Hints and the committed format follow the `UITemporalProvider` settings. |
| `UIFileInput`, `UIFileUpload`, `UIFileUploadQueue` | File submission uses the native file field of `UIFileInput`. Upload and the queue provide transfer state and execution and submit no form value. Inside `UIFormField` their group takes the field's label, help text, error, and input state, and the file picker inside Upload never becomes the field's control. Use `picker-label` and `hint` for file selection guidance. |

## Submission keys for dates and times

| Configuration | Submission keys |
| --- | --- |
| Separate date and time inputs | `name.date`, `name.time` |
| Range ends | `name.start`, `name.end` |
| `input-layout="combined"` on `UIDateTimeField` | `name` |
| `input-layout="split"` on `UIDateTimeRangeField` | `name.start.date`, `name.start.time`, `name.end.date`, `name.end.time` |

`UITimeField inline` also supports `name`, `required`, and form reset.

## Verification

- Check public control attributes, form participation, and state propagation
  in both the source and the server-rendered output.
- Regression tests cover required checks for multiple selection and PIN,
  read-only and disabled submission, field metadata for search, inline, and cell
  editors, the submitted values of calendars and date ranges, and toggle groups
  submitting nothing (`tests/form.control-contract.test.mjs`).
- Every control that takes `required` shows the text of the messages in English
  and Korean (`tests/form.required-messages.dom.test.mjs`). The browser
  verification submits the same controls empty in an English browser
  (`tests/browser/form-fixture.mjs`). Add a new control to both.
- Every control that takes typed text sends a text that was just typed and
  explains one it refuses (`tests/form.typed-text.dom.test.mjs` and the same
  browser fixture). Add a new control with a text draft to both.
- In a browser, check submission including selected IDs, and reset with the form
  guide's examples.
