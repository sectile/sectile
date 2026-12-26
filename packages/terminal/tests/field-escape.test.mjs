import assert from 'node:assert/strict'
import test from 'node:test'
import { createTextEditingState } from '@sectile/core/text'
import { createUnitRegistry } from '@sectile/core/units'
import { createAlertDialog } from '../.verification-dist/alert-dialog.js'
import { createCascadeSelect } from '../.verification-dist/cascade-select.js'
import { createColorPicker } from '../.verification-dist/color-picker.js'
import { createCombobox } from '../.verification-dist/combobox.js'
import { createDialog } from '../.verification-dist/dialog.js'
import { createDrawer } from '../.verification-dist/drawer.js'
import { createEditable } from '../.verification-dist/editable.js'
import { createLayerStack } from '../.verification-dist/layer-stack.js'
import { createListbox } from '../.verification-dist/listbox.js'
import { createMenu } from '../.verification-dist/menu.js'
import { createMenuButton } from '../.verification-dist/menu-button.js'
import { createMenubar } from '../.verification-dist/menubar.js'
import { createNavigationMenu } from '../.verification-dist/navigation-menu.js'
import { createNumberField } from '../.verification-dist/number-field.js'
import { createPopover } from '../.verification-dist/popover.js'
import { createQuantityField } from '../.verification-dist/quantity-field.js'
import { createSelect } from '../.verification-dist/select.js'
import { createSpinButton } from '../.verification-dist/spin-button.js'
import { createDateField } from '../.verification-dist/temporal/date-field.js'
import { createDatePicker } from '../.verification-dist/temporal/date-picker.js'
import { createDateRangeField } from '../.verification-dist/temporal/date-range-field.js'
import { createDateRangePicker } from '../.verification-dist/temporal/date-range-picker.js'
import { createDateTimeField } from '../.verification-dist/temporal/date-time-field.js'
import { createDateTimePicker } from '../.verification-dist/temporal/date-time-picker.js'
import { createDateTimeRangePicker } from '../.verification-dist/temporal/date-time-range-picker.js'
import { createMonthPicker } from '../.verification-dist/temporal/month-picker.js'
import { createTimeField } from '../.verification-dist/temporal/time-field.js'
import { createTimeRangeField } from '../.verification-dist/temporal/time-range-field.js'
import { createWeekRangePicker } from '../.verification-dist/temporal/week-range-picker.js'
import { createTimer } from '../.verification-dist/timer.js'
import { createTooltip } from '../.verification-dist/tooltip.js'

const registry = createUnitRegistry([{ id: 'meter', symbol: 'm', dimension: { length: 1 }, scale: '1' }])
const fields = {
  number: () => createNumberField({ defaultValue: '5' }),
  quantity: () => createQuantityField({ policies: { registry, canonicalUnit: 'meter' }, defaultQuantity: { value: '5', unit: 'meter' } }),
  spin: () => createSpinButton({ min: '0', max: '10', step: '1', defaultValue: '5' }),
}

test('a controlled terminal number field claims Escape for a draft its owner has not restored yet', () => {
  const closed = [], proposals = []
  const scope = createLayerStack()
  scope.open({ layer: { id: 'dialog', mode: 'modal' }, close: reason => closed.push(reason) })
  const draft = createTextEditingState('57', { anchorCodeUnitOffset: 2, focusCodeUnitOffset: 2 })
  // The owner applies proposals on a later render, not inside the callback.
  const field = createNumberField({ value: '5', inputState: draft, onInputStateChange: state => proposals.push(state.snapshot.text) })
  if (!field.handleKeyboardInput({ key: 'escape' })) scope.dismissTop('escape')
  assert.deepEqual(proposals, ['5'])
  assert.deepEqual(closed, [], 'the restoring cancel keeps Escape from the layer')
})

// A field inside a dialog: Escape reaches the layer only when the field yields it.
for (const [name, create] of Object.entries(fields)) {
  test(`terminal ${name} field cancels a draft on Escape and otherwise yields it to the layer`, () => {
    const closed = []
    const scope = createLayerStack()
    scope.open({ layer: { id: 'dialog', mode: 'modal' }, close: reason => closed.push(reason) })
    const field = create()
    const escape = () => { if (!field.handleKeyboardInput({ key: 'escape' })) scope.dismissTop('escape') }
    field.handleKeyboardInput({ key: '7', text: '7' })
    assert.notEqual(field.getText(), '5')
    escape()
    assert.equal(field.getText(), '5', 'the first Escape restores the committed value')
    assert.deepEqual(closed, [])
    escape()
    assert.deepEqual(closed, ['escape'], 'without a draft Escape dismisses the layer')
    // A moved caret is not a draft.
    scope.open({ layer: { id: 'dialog', mode: 'modal' }, close: reason => closed.push(reason) })
    field.handleKeyboardInput({ key: 'left' })
    escape()
    assert.deepEqual(closed, ['escape', 'escape'])
    assert.equal(field.getText(), '5')
  })
}

const options = ['one', 'two']
const nodes = [{ id: 'one', parentID: null }, { id: 'two', parentID: 'one' }]
const open = (control) => control.send('open')
const press = (...keys) => (control) => keys.every((key) => control.handleKeyboardInput({ key }))
const day = { year: 2026, month: 1, day: 5 }, time = { hour: 9, minute: 0, second: 0, millisecond: 0 }
/** Every other control, and what a person does before Escape has something to end in it. */
const controls = {
  dialog: [createDialog, open],
  'alert dialog': [createAlertDialog, open],
  drawer: [createDrawer, open],
  popover: [createPopover, open],
  tooltip: [createTooltip, open],
  select: [() => createSelect({ items: options }), open],
  'cascade select': [() => createCascadeSelect({ nodes }), open],
  combobox: [() => createCombobox({ items: [{ id: 'one', label: 'One' }] }), press('down')],
  listbox: [() => createListbox({ items: options }), press('home', 'space')],
  'color picker': [createColorPicker, (control) => control.handleTextInput('#12')],
  editable: [createEditable, press('enter')],
  timer: [createTimer, press('space')],
  'menu button': [() => createMenuButton({ items: nodes }), (control) => control.send('open-popup')],
  menu: [() => createMenu({ items: nodes }), press('home', 'right')],
  menubar: [() => createMenubar({ items: nodes }), press('home', 'right')],
  'navigation menu': [() => createNavigationMenu({ items: nodes }), press('home', 'down')],
  'date field': [() => createDateField({ defaultValue: day }), press('end', 'backspace')],
  'time field': [() => createTimeField({ defaultValue: time }), press('end', 'backspace')],
  'date-time field': [() => createDateTimeField({ defaultValue: { date: day, time } }), press('end', 'backspace')],
  'date range field': [() => createDateRangeField({ defaultValue: { start: day, end: day } }), press('tab', 'end', 'backspace')],
  'time range field': [() => createTimeRangeField({ defaultValue: { start: time, end: time } }), press('end', 'backspace')],
  'date picker': [createDatePicker, open],
  'month picker': [createMonthPicker, open],
  'date range picker': [createDateRangePicker, open],
  'week range picker': [createWeekRangePicker, open],
  'date-time picker': [createDateTimePicker, open],
  'date-time range picker': [createDateTimeRangePicker, open],
}

for (const [name, [create, begin]] of Object.entries(controls)) {
  test(`terminal ${name} takes Escape only while it has something to end`, () => {
    const control = create()
    const idle = control.getSnapshot()
    assert.equal(control.handleKeyboardInput({ key: 'escape' }), false, 'there is nothing to end yet')
    assert.equal(control.getSnapshot(), idle)
    assert.equal(begin(control), true)
    assert.equal(control.handleKeyboardInput({ key: 'escape' }), true)
    const ended = control.getSnapshot()
    assert.equal(control.handleKeyboardInput({ key: 'escape' }), false, 'it ended with the first Escape')
    assert.equal(control.getSnapshot(), ended)
  })
}
