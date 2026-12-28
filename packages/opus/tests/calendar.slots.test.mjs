import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/calendar-slots' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
})
const { createApp, createSSRApp, h, ref } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const { Calendar, DateField, DateRangeField, DateTimeField, DateTimeRangeField, RangeCalendar } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 50))
const date = (year, month, day) => ({ year, month, day })

async function mount(t, component, props, slots) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render: () => h(component, { defaultHighlightedValue: date(2026, 12, 16), ...props }, slots) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  return container
}
const all = (container, selector) => Array.from(container.querySelectorAll(selector))
const headers = container => all(container, '[role="columnheader"]')
const labelled = (container, text) => all(container, '[role="gridcell"]').find(cell => cell.getAttribute('aria-label')?.includes(text))

test('a day grid names its columns in the order weeks start', async t => {
  for (const [props, first] of [[{}, 'Monday'], [{ weekStartsOn: 7 }, 'Sunday']]) {
    const container = await mount(t, Calendar, props)
    const names = headers(container).map(header => header.getAttribute('aria-label'))
    assert.equal(names.length, 7)
    assert.equal(names[0], first)
    assert.equal(headers(container)[0].textContent, first.slice(0, 3))
    // The column of a day carries the weekday that day falls on.
    const cells = Array.from(labelled(container, 'December 16').parentElement.children)
    assert.equal(names[cells.indexOf(labelled(container, 'December 16'))], 'Wednesday')
  }
})

test('every day calendar and field draws the weekday row, and period grids draw none', async t => {
  for (const [component, props, count] of [
    [Calendar, { granularity: 'week' }, 7], [Calendar, { defaultView: 'week' }, 7], [RangeCalendar, {}, 7], [RangeCalendar, { readonly: true }, 7],
    [DateField, { picker: true, portal: false, defaultOpen: true }, 7],
    [Calendar, { granularity: 'month' }, 0], [Calendar, { granularity: 'year' }, 0],
  ]) {
    assert.equal(headers(await mount(t, component, props)).length, count, JSON.stringify(props))
  }
})

test('the day slot receives the text and state of its cell and the cell still selects', async t => {
  const picks = []
  const container = await mount(t, Calendar, {
    defaultValue: date(2026, 12, 15), max: date(2026, 12, 30), 'onUpdate:modelValue': value => picks.push(value),
  }, {
    day: ({ value, text, selected, disabled, outsideMonth }) => `${text}|${value.month}|${selected}|${disabled}|${outsideMonth}`,
  })
  assert.equal(labelled(container, 'December 15').textContent, '15|12|true|false|false')
  assert.equal(labelled(container, 'December 31').textContent, '31|12|false|true|false')
  assert.equal(labelled(container, 'November 30').textContent, '30|11|false|false|true')
  labelled(container, 'December 17').click()
  await settle()
  assert.deepEqual(picks, [date(2026, 12, 17)])
})

test('range calendars and field popups pass the day slot to their cells', async t => {
  for (const [component, props] of [[RangeCalendar, {}], [RangeCalendar, { granularity: 'week' }], [Calendar, { granularity: 'week' }], [DateField, { picker: true, portal: false, defaultOpen: true }]]) {
    const container = await mount(t, component, props, { day: ({ text }) => `day ${text}` })
    assert.equal(labelled(container, 'December 16')?.textContent, 'day 16')
  }
})

test('month and year slots draw the cells of their calendars', async t => {
  const months = await mount(t, Calendar, { granularity: 'month' }, { month: ({ text, value }) => `${value.month}:${text}` })
  assert.equal(labelled(months, 'December 2026').textContent, '12:December')
  const years = await mount(t, RangeCalendar, { granularity: 'year' }, { year: ({ text, value }) => `${value.year}/${text}` })
  assert.equal(labelled(years, '2026').textContent, '2026/2026')
})

test('month and year slots also draw the lists a day calendar opens to change its period', async t => {
  const container = await mount(t, Calendar, { defaultView: 'year' }, { month: ({ text }) => `m ${text}`, year: ({ text }) => `y ${text}` })
  const texts = all(container, '[role="gridcell"]').map(cell => cell.textContent.trim())
  assert.ok(texts.includes('m December'))
  assert.ok(texts.includes('y 2026'))
  const plain = await mount(t, Calendar, { defaultView: 'year' }, { year: () => '*' })
  assert.notEqual(plain.querySelector('[role="gridcell"][aria-label="2026"]'), null, 'a year keeps its name under any slot content')
})

test('the weekday slot replaces the short text and keeps the full name', async t => {
  const container = await mount(t, Calendar, {}, { weekday: ({ weekday, text }) => `${weekday}${text[0]}` })
  assert.deepEqual(headers(container).map(header => header.textContent), ['1M', '2T', '3W', '4T', '5F', '6S', '7S'])
  assert.equal(headers(container)[6].getAttribute('aria-label'), 'Sunday')
})

test('a cell description joins the name of the cells the calendar selects', async t => {
  const describe = value => value.day === 16 ? '2 seats left' : value.day === 1 && value.month === 9 ? 'Sold out' : undefined
  const days = await mount(t, Calendar, { cellDescription: describe })
  assert.equal(labelled(days, 'December 16').getAttribute('aria-label'), 'Wednesday, December 16, 2026, 2 seats left')
  assert.equal(labelled(days, 'December 17').getAttribute('aria-label'), 'Thursday, December 17, 2026')
  const months = await mount(t, Calendar, { granularity: 'month', 'cell-description': describe })
  assert.equal(labelled(months, 'September').getAttribute('aria-label'), 'September 2026, Sold out')
  const chooser = await mount(t, Calendar, { defaultView: 'year', cellDescription: describe })
  assert.equal(labelled(chooser, 'September').getAttribute('aria-label'), 'September 2026', 'a month that only navigates is not described')
})

test('the footer slot navigates within the bounds without selecting', async t => {
  const picks = []
  let footer
  const container = await mount(t, Calendar, { max: date(2027, 3, 10), 'onUpdate:modelValue': value => picks.push(value) }, {
    footer: state => { footer = state; return h('button', { type: 'button' }, 'Today') },
  })
  assert.equal(container.querySelector('.opus-calendar-footer button')?.textContent, 'Today')
  footer.navigate(date(2027, 2, 3))
  await settle()
  assert.deepEqual([footer.view.year, footer.view.month], [2027, 2])
  footer.navigate(date(2028, 1, 1))
  await settle()
  assert.deepEqual(footer.highlightedValue, date(2027, 3, 10))
  assert.deepEqual(picks, [])
})

test('the surface takes the class and style of a calendar at every granularity', async t => {
  for (const component of [Calendar, RangeCalendar]) {
    for (const granularity of ['day', 'week', 'month', 'year']) {
      const container = await mount(t, component, { granularity, class: 'prices', style: '--opus-calendar-width: 26rem' })
      const surface = container.querySelector('.opus-calendar-surface')
      assert.ok(surface.classList.contains('prices'), granularity)
      assert.equal(surface.style.getPropertyValue('--opus-calendar-width'), '26rem', granularity)
    }
  }
})

test('a calendar keeps its own grid at every granularity when given default content', async t => {
  for (const granularity of ['day', 'week', 'month', 'year']) {
    const container = await mount(t, Calendar, { granularity }, { default: () => h('p', 'replaced') })
    assert.notEqual(container.querySelector('[role="grid"]'), null, granularity)
  }
})

test('a disabled calendar does not move through its footer', async t => {
  let footer
  await mount(t, Calendar, { disabled: true }, { footer: state => { footer = state } })
  footer.navigate(date(2027, 2, 3))
  await settle()
  assert.deepEqual([footer.view.year, footer.view.month], [2026, 12])
})

test('a field puts the attributes of its caller on its frame and the calendar on its surface', async t => {
  const attributes = { class: 'due', style: 'color: red', 'data-testid': 'due', 'aria-describedby': 'hint' }
  for (const [component, props, part] of [
    [DateField, {}, 'anchor'], [DateField, { granularity: 'month' }, 'anchor'], [DateRangeField, {}, 'anchor'],
    [DateTimeField, {}, 'anchor'], [DateTimeRangeField, {}, 'anchor'], [Calendar, {}, 'content'], [RangeCalendar, {}, 'content'],
  ]) {
    const container = await mount(t, component, { ...attributes, ...props })
    const [element, ...rest] = all(container, '[data-testid="due"]')
    assert.equal(rest.length, 0)
    assert.equal(element?.getAttribute('data-part'), part)
    assert.ok(element.classList.contains('due'))
    assert.equal(element.style.color, 'red')
    assert.equal(element.getAttribute('aria-describedby'), 'hint')
  }
})

test('the shown period follows a value its owner sets after navigation, and a pick keeps it', async t => {
  const model = ref(date(2026, 3, 1))
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render: () => h(Calendar, { modelValue: model.value, 'onUpdate:modelValue': value => { model.value = value } }) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  const title = () => container.querySelector('[data-part="year-view-trigger"]').textContent.trim()
  container.querySelector('[data-part="next-month"]').click()
  await settle()
  assert.equal(title(), 'April 2026')
  labelled(container, 'April 9').click()
  await settle()
  assert.deepEqual([model.value, title()], [date(2026, 4, 9), 'April 2026'])
  model.value = date(2030, 8, 1)
  await settle()
  assert.equal(title(), 'August 2030')
  model.value = null
  await settle()
  assert.equal(title(), 'August 2030', 'clearing leaves the period in place')
})

test('a default highlight gives way to a value the owner sets later', async t => {
  const model = ref(null)
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render: () => h(Calendar, { modelValue: model.value, defaultHighlightedValue: date(2026, 3, 1) }) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  const title = () => container.querySelector('[data-part="year-view-trigger"]').textContent.trim()
  assert.equal(title(), 'March 2026')
  model.value = date(2030, 8, 1)
  await settle()
  assert.equal(title(), 'August 2030')
})

test('month navigation reaches the month a bound cuts', async t => {
  const container = await mount(t, Calendar, { granularity: 'month', min: date(2025, 12, 15), defaultHighlightedValue: date(2026, 3, 1) })
  container.querySelector('[data-part="previous-year"]').click()
  await settle()
  assert.equal(labelled(container, 'December 2025').getAttribute('aria-disabled') === 'true', false)
})

test('the year list titles only supported years', async t => {
  for (const [year, title] of [[1, '1–6'], [9999, '9993–9999']]) {
    const container = await mount(t, Calendar, { granularity: 'year', defaultHighlightedValue: date(year, 1, 1) })
    assert.equal(container.querySelector('header strong').textContent, title)
  }
})

test('a press beside the list of years keeps it open, and one outside the calendar closes it', async t => {
  for (const [component, props] of [[Calendar, {}], [Calendar, { granularity: 'week' }], [DateField, { picker: true, portal: false, defaultOpen: true }]]) {
    const name = `${component.name ?? 'calendar'} ${JSON.stringify(props)}`
    const container = await mount(t, component, props)
    container.querySelector('[data-part="year-view-trigger"]').click()
    await settle()
    const list = () => container.querySelector('.opus-calendar-period[data-year-first] .opus-calendar-period-header__years')?.dataset.state
    const press = target => target.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, composed: true, pointerType: 'touch' }))
    assert.equal(list(), 'open', name)
    press(container.querySelector('.opus-calendar-period[data-year-first] > .opus-calendar-period-header'))
    await settle()
    assert.equal(list(), 'open', `${name}: the header of the calendar`)
    press(document.body)
    await settle()
    assert.notEqual(list(), 'open', `${name}: the page`)
  }
})

test('a calendar turns its page toward the side it moves, and not for a change of view', async t => {
  const runs = []
  const { animate } = window.HTMLElement.prototype
  const width = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, 'offsetWidth')
  Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 280 })
  window.HTMLElement.prototype.animate = function (frames) {
    const run = { leaving: this.closest('[data-opus-calendar-page="leaving"]') !== null, text: this.textContent, path: frames.map(frame => Number.parseFloat(frame.translate)), cancel() {} }
    runs.push(run)
    return run
  }
  const motion = document.head.appendChild(document.createElement('style'))
  motion.textContent = '* { --opus-motion-standard: 220ms }'
  t.after(() => {
    window.HTMLElement.prototype.animate = animate
    Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', width)
    motion.remove()
  })
  const press = async (container, part) => {
    container.querySelector(`[data-part="${part}"]`).click()
    await settle()
    return runs.splice(0)
  }
  const copies = container => all(container, '[data-opus-calendar-page="leaving"]')
  for (const [props, unit] of [[{}, 'month'], [{ defaultView: 'week' }, 'week'], [{ granularity: 'month' }, 'year'], [{ granularity: 'year' }, 'page']]) {
    const container = await mount(t, Calendar, props)
    assert.deepEqual(runs.splice(0), [], `${unit}: the first page`)
    for (const [part, side] of [[`next-${unit}`, 1], [`previous-${unit}`, -1]]) {
      const old = all(all(container, '[role="grid"]').at(-1), '[role="gridcell"]').map(cell => cell.textContent).join('')
      const moved = await press(container, part), out = moved.filter(run => run.leaving), arriving = moved.filter(run => !run.leaving)
      assert.equal(out.map(run => run.text).join(''), old, `${part}: the copy shows the old page without the weekdays`)
      assert.ok(arriving.length > 0 && out.every(run => Math.sign(run.path[1]) === -side) && arriving.every(run => Math.sign(run.path[0]) === side && run.path[1] === 0), part)
      const [copy] = copies(container)
      assert.deepEqual([copies(container).length, copy.getAttribute('aria-hidden'), copy.inert, copy.querySelector('[id]')], [1, 'true', true, null], part)
      moved.at(-1).onfinish()
      assert.deepEqual([copies(container).length, container.querySelector('[data-opus-calendar-page]')], [0, null], `${part}: nothing stays behind`)
    }
  }
  const container = await mount(t, Calendar, {})
  assert.deepEqual(await press(container, 'year-view-trigger'), [], 'a change of view turns no page')
  await press(container, 'next-page')
  await press(container, 'next-page')
  assert.equal(copies(container).length, 1, 'a page turned while it moves replaces the copy')
  motion.textContent = '* { --opus-motion-standard: 0ms }'
  assert.deepEqual(await press(container, 'next-page'), [], 'nothing moves while motion is off')
  assert.equal(copies(container).length, 0)

  motion.textContent = '* { --opus-motion-standard: 220ms }'
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 31, 12) })
  const page = { render: () => h(Calendar) }, loaded = document.body.appendChild(document.createElement('div'))
  loaded.innerHTML = await renderToString(createSSRApp(page))
  assert.equal(labelled(loaded, 'December 31, 2026').getAttribute('aria-current'), 'date')
  t.mock.timers.setTime(new Date(2027, 0, 2, 12).getTime())
  const app = createSSRApp(page)
  app.mount(loaded)
  t.after(() => { app.unmount(); loaded.remove() })
  await settle()
  assert.equal(labelled(loaded, 'January 2, 2027').getAttribute('aria-current'), 'date')
  assert.deepEqual([runs.splice(0), copies(loaded).length], [[], 0], 'a page that loads in another month than the one of its markup turns no page')
  assert.ok((await press(loaded, 'next-month')).length > 0, 'and turns the page that a person asks for')
})
