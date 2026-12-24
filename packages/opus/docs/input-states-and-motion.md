# Input states and motion

Input APIs, including required values and submission, are described in the
[shared form control contract](./form-control-contract.md).

- When the file queue is replaced or reordered, each item keeps its transfer
  state by item ID.
- Single checkboxes, groups, and trees share one check mark and state color.
- A region that starts open renders at its open height. Later opening and
  closing transitions, and with `prefers-reduced-motion` the change is
  immediate.
- A button keeps its size and position while its label and progress indicator
  swap. The first data request shows in the loading region, and a button shows
  progress only for the work it started.
- On a device whose main pointer is a finger, text in an input is at least 16px,
  because iOS zooms the page for a smaller one and leaves it zoomed. The frame,
  its buttons and its label keep their size.

## Input state rules

- A read-only input blocks value changes but supports keyboard focus and value
  navigation. Text inputs use the native `readonly`, and custom widget roles that
  support it use `aria-readonly`. Read-only inputs use the default cursor and the
  shared read-only surface, and keep their selection marks.
  [WAI-ARIA 1.2](https://www.w3.org/TR/wai-aria-1.2/#aria-readonly)
- A disabled input stops interaction and leaves the normal <kbd>Tab</kbd> order.
  Custom widgets follow the focus rules of their pattern and expose the state.
  A disabled control or item keeps its own surface, border, marks, and text at
  half strength and uses the `not-allowed` cursor, so a button's variant, a
  checked box, or a selected value stays recognizable. Only the outermost
  disabled element fades, so a disabled part inside a disabled control does not
  fade twice.
  [HTML Standard](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#enabling-and-disabling-form-controls),
  [WAI-ARIA APG](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/#kbd_disabled_controls)
- When both states are set, disabled wins. Tree and calendar navigation that
  does not change the value, such as expanding, still works while read-only.

`useInputState` in `src/components/shared/control.attributes.ts` lets a new
input inherit the form's state and provides whether it is editable together with
`data-opus-input-state`. `src/styles/input-state.css` maps native input attributes
and Sectile's state attributes to the same read-only surface and cursor tokens and
fades disabled controls. A
selected value keeps its check mark or selection highlight apart from the state
surface.

| Controls | Where the state applies |
| --- | --- |
| TextField, Password, Email, Url, Tel, Search, Editable, PIN, Tags, Number, Quantity, SpinButton, GridEditor | Input value, inner actions, clear button. A read-only password field keeps its show button, because showing a value does not edit it; a disabled one conceals the value and disables the button |
| Checkbox, CheckboxGroup, CheckboxTree, RadioGroup, Switch, ToggleButton, ToggleGroup | Check and selection marks, value changes |
| Select, Combobox, TreeSelect, Listbox, CascadeSelect, Transfer | Search input, selected value, list interaction |
| Slider, MultiThumbSlider, Rating, ColorPicker | Thumbs, steps, color value, state surface |
| Calendar, RangeCalendar, and date, time, month, and year inputs and pickers | Input, date selection, calendar navigation |
| FileInput, FileUpload, FileUploadQueue | File selection, starting a transfer, cancel and retry |

`src/components/shared/appearance.motion.ts` enables expand transitions after the
first render has painted. A collapsed region keeps a height of zero and stays out
of keyboard and accessibility navigation. A group that is already open when an
outer list first appears therefore renders at its real height from the start.

## Checks

- File queue: concurrent transfers and progress, canceling a pending transfer,
  retrying a failed file, and reset after completion.
- Representative native and custom inputs: state attributes, focus, the value
  after clicks and key presses, background, and cursor.
- Code blocks, Disclosure, Accordion, CheckboxTree, TreeView, and TreeSelect:
  the initial open state and later toggles.
- Public value and selection controls in their default, read-only, and disabled
  states, server-rendered, so the state reaches the actual input element or
  widget. Turning on both states keeps disabled in effect; a read-only PIN keeps
  focus and its value but blocks typing and clearing, and a disabled one leaves
  the <kbd>Tab</kbd> order.
