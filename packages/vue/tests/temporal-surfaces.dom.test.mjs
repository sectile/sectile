import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const window = createTestWindow({ url: 'http://localhost/' })
Object.assign(globalThis, { window, document: window.document })
for (const name of ['Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLFormElement', 'HTMLButtonElement', 'FormData', 'SVGElement', 'Event', 'InputEvent', 'KeyboardEvent', 'MouseEvent', 'MutationObserver']) globalThis[name] = window[name]

const { createApp, createSSRApp, h, nextTick, shallowRef } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const load = name => import(`../.verification-dist/${name}.js`)
const calendar = await load('temporal/calendar'), week = await load('temporal/week-calendar'), weekRange = await load('temporal/week-range-calendar')
const month = await load('temporal/month-picker'), year = await load('temporal/year-picker')
const rangeField = await load('temporal/date-range-field'), timePicker = await load('temporal/time-picker')
const { FormField, FormRoot } = await load('form')

const date = (yearValue, monthValue, day) => ({ year: yearValue, month: monthValue, day })
const settle = async () => {
  for (let index = 0; index < 8; index += 1) await nextTick()
  await new Promise(resolve => setTimeout(resolve, 5))
  await nextTick()
}
const mount = async (render, run) => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render })
  app.mount(host)
  try { await settle(); await run(host) } finally { app.unmount(); host.remove() }
}
const press = (target, key) => target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
const surface = (parts, prefix, root, input) => h(parts[`${prefix}Root`], root, { default: state => [
  input === undefined ? null : h(parts[`${prefix}Input`], input),
  h(parts[`${prefix}Content`], null, () => h(parts[`${prefix}Grid`], null, () => [
    ...state.dates.flat().map(value => h(parts[`${prefix}Cell`], { key: `${value.year}-${value.month}-${value.day}`, value }, () => String(value.day))),
    ...state.months.flat().map(value => h(parts[`${prefix}MonthCell`] ?? parts[`${prefix}Cell`], { key: `m${value.year}-${value.month}`, value }, () => String(value.month))),
  ])),
] })
const selected = host => [...host.querySelectorAll('[data-selected]')].map(node => node.textContent)
const day = (host, value) => host.querySelector(`[data-sectile-picker-date="${value}"]`)

test('an inline week calendar answers the keyboard and keeps its input hidden', async () => {
  await mount(() => surface(week, 'WeekCalendar', { defaultHighlightedValue: date(2026, 8, 12) }, { name: 'week' }), async host => {
    assert.equal(host.querySelector('input').type, 'hidden')
    day(host, '2026-08-12').focus()
    press(document.activeElement, 'ArrowRight')
    await settle()
    assert.equal(document.activeElement, day(host, '2026-08-13'))
    press(document.activeElement, 'Enter')
    await settle()
    assert.equal(host.querySelector('input').value, '2026-08-10')
  })
})

test('a week calendar shows the week a bound day belongs to', async () => {
  await mount(() => surface(week, 'WeekCalendar', { modelValue: date(2026, 8, 12) }), async host => {
    assert.deepEqual(selected(host), ['10', '11', '12', '13', '14', '15', '16'])
  })
})

test('an unfilled required week calendar takes part in native validation', async () => {
  await mount(() => h('form', [surface(week, 'WeekCalendar', { required: true, defaultHighlightedValue: date(2026, 8, 12) }, { name: 'week' })]), async host => {
    const form = host.querySelector('form')
    assert.equal(form.checkValidity(), false)
    day(host, '2026-08-12').click()
    await settle()
    assert.equal(form.checkValidity(), true)
  })
})

test('a pick the owner refuses is not shown', async () => {
  const picked = []
  await mount(() => surface(calendar, 'Calendar', { modelValue: date(2026, 8, 12), 'onUpdate:modelValue': value => picked.push(value.day) }), async host => {
    day(host, '2026-08-20').click()
    await settle()
    assert.deepEqual(picked, [20])
    assert.deepEqual(selected(host), ['12'])
  })
})

test('one key in the year view moves a bound highlight by its whole distance', async () => {
  const highlight = shallowRef(date(2026, 2, 10)), moves = []
  await mount(() => surface(calendar, 'Calendar', {
    defaultView: 'year', highlightedValue: highlight.value,
    'onUpdate:highlightedValue': value => { moves.push(value.month); highlight.value = value },
  }), async host => {
    press(host.querySelector('[role="grid"]'), 'ArrowDown')
    await settle()
    assert.deepEqual(moves, [5])
    press(host.querySelector('[role="grid"]'), 'End')
    await settle()
    assert.deepEqual(moves, [5, 12])
  })
})

test('a bound highlight the owner holds stays put after a stepped move', async () => {
  const moves = []
  await mount(() => surface(calendar, 'Calendar', {
    defaultView: 'year', highlightedValue: date(2026, 2, 10), 'onUpdate:highlightedValue': value => moves.push(value.month),
  }), async host => {
    for (let index = 0; index < 2; index += 1) { press(host.querySelector('[role="grid"]'), 'ArrowDown'); await settle() }
    assert.deepEqual(moves, [5, 5])
  })
})

test('an inline month grid has one Tab entry when the highlighted month is unavailable', async () => {
  const render = () => surface(month, 'MonthPicker', { inline: true, defaultHighlightedValue: date(2026, 1, 1), policies: { min: date(2026, 5, 1) } })
  assert.match(await renderToString(createSSRApp({ render })), /role="grid"[^>]*tabindex="0"/)
  await mount(render, async host => {
    assert.equal(host.querySelector('[role="grid"]').tabIndex, 0)
    assert.equal(host.querySelectorAll('[role="gridcell"][tabindex="0"]').length, 0)
  })
})

test('a period grid moves toward the end of the line in a right-to-left page', async () => {
  await mount(() => h('div', { style: 'direction: rtl' }, [surface(month, 'MonthPicker', { inline: true, defaultHighlightedValue: date(2026, 5, 1) })]), async host => {
    host.querySelector('[role="grid"]').style.direction = 'rtl'
    press(host.querySelector('[role="grid"]'), 'ArrowLeft')
    await settle()
    assert.equal(host.querySelector('[data-highlighted]').textContent, '6')
  })
})

test('a range grid is announced as multiselectable from the server render on', async () => {
  const html = await renderToString(createSSRApp({ render: () => surface(weekRange, 'WeekRangeCalendar', { defaultHighlightedValue: date(2026, 8, 12) }) }))
  assert.match(html, /aria-multiselectable="true"/)
})

test('a year before 1000 reads the same from the server and the browser', async () => {
  const render = () => h(year.YearPickerRoot, { defaultValue: date(999, 1, 1), defaultHighlightedValue: date(999, 1, 1) }, () => h(year.YearPickerInput))
  assert.match(await renderToString(createSSRApp({ render })), /value="0999"/)
  await mount(render, async host => assert.equal(host.querySelector('input').value, '0999'))
})

test('a form waits for a range field to hold both ends', async () => {
  const submitted = []
  await mount(() => h(FormRoot, { onSubmit: () => submitted.push('submit') }, () => h(FormField, { name: 'stay' }, () => h(rangeField.DateRangeFieldRoot, null, () => [
    h(rangeField.DateRangeFieldStartInput), h(rangeField.DateRangeFieldEndInput),
  ]))), async host => {
    const [start, end] = host.querySelectorAll('input')
    const fill = (input, text) => { input.value = text; input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' })) }
    const submit = async () => { host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await settle() }
    fill(start, '2026-08-01')
    await submit()
    assert.deepEqual(submitted, [])
    fill(end, '2026-08-05')
    await submit()
    assert.deepEqual(submitted, ['submit'])
  })
})

test('a native form reset outside FormField returns temporal controls to their defaults', async () => {
  const dateField = await load('temporal/date-field'), datePicker = await load('temporal/date-picker')
  const initial = date(2026, 8, 12), other = date(2026, 8, 20)
  const bound = shallowRef(initial), state = {}
  const keep = name => ({ default: slot => { state[name] = slot; return name === 'range'
    ? [h(rangeField.DateRangeFieldStartInput), h(rangeField.DateRangeFieldEndInput)] : [h(timePicker.TimePickerInput, { class: 'time' })] } })
  const nine = { hour: 9, minute: 0, second: 0, millisecond: 0 }
  await mount(() => h('form', { onSubmit: event => event.preventDefault() }, [
    h(dateField.DateField, { defaultValue: initial, class: 'field' }),
    surface(week, 'WeekCalendar', { defaultValue: date(2026, 8, 10) }, { class: 'week' }),
    h(datePicker.DatePickerRoot, { modelValue: bound.value, 'onUpdate:modelValue': value => { bound.value = value } }, () => h(datePicker.DatePickerInput, { class: 'bound' })),
    h(rangeField.DateRangeFieldRoot, { defaultValue: { start: initial, end: other } }, keep('range')),
    h(timePicker.TimePickerRoot, { defaultValue: nine }, keep('time')),
  ]), async host => {
    const form = host.querySelector('form'), read = selector => host.querySelector(selector).value
    const type = (selector, text) => {
      const input = host.querySelector(selector)
      input.value = text
      input.dispatchEvent(new InputEvent('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
      press(input, 'Enter')
    }
    const edit = async () => {
      type('.field', '2026-08-20'); type('.bound', '2026-08-20'); type('.time', '11:00')
      type('[data-scope="date-range-field"][data-part="start-input"]', '2026-08-15')
      day(host, '2026-08-20').click()
      await settle()
    }
    await edit()
    const edited = () => [read('.field'), read('.week'), state.range.value.start.day, state.time.value.hour, bound.value.day]
    assert.deepEqual(edited(), ['2026-08-20', '2026-08-17', 15, 11, 20])

    // A reset the page cancels changes nothing, even when it cancels last.
    const cancel = event => event.preventDefault()
    document.addEventListener('reset', cancel)
    form.reset()
    await settle()
    document.removeEventListener('reset', cancel)
    // Happy DOM puts the text of the inputs back before it asks, so only what the controls hold tells here.
    assert.deepEqual(edited().slice(1), ['2026-08-17', 15, 11, 20])

    form.reset()
    await settle()
    assert.deepEqual(edited(), ['2026-08-12', '2026-08-10', 12, 9, 20])
    assert.equal(read('.time'), '09:00')
    assert.equal(read('.bound'), '2026-08-20', 'a bound value stays with its owner')
    assert.equal(read('[data-scope="date-range-field"][data-part="start-input"]'), '2026-08-12')
    assert.deepEqual(selected(host), ['10', '11', '12', '13', '14', '15', '16'])
  })
})

test('choosing the time that is already set reports nothing', async () => {
  const changes = []
  await mount(() => h(timePicker.TimePickerRoot, {
    defaultValue: { hour: 9, minute: 30, second: 0, millisecond: 0 }, defaultOpen: true, position: false, label: 'Time', 'onUpdate:modelValue': value => changes.push(value.hour),
  }, () => [
    h(timePicker.TimePickerTrigger),
    h(timePicker.TimePickerContent, null, { default: state => state.columns.map(column => h(timePicker.TimePickerColumn, { part: column.part, label: column.part }, {
      default: ({ choices }) => choices.map(choice => h(timePicker.TimePickerItem, { key: choice.id, value: choice.id })),
    })) }),
  ]), async () => {
    const hours = document.querySelectorAll('[data-time-part="hour"] [role="option"]')
    hours[9].click()
    await settle()
    assert.deepEqual(changes, [])
    hours[10].click()
    await settle()
    assert.deepEqual(changes, [10])
  })
})
