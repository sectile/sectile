/** A page is rendered on one day and hydrated on another: a build that is hours old, or a visitor of another time zone. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const window = createTestWindow({ url: 'http://localhost/' })
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement, SVGElement: window.SVGElement,
  HTMLInputElement: window.HTMLInputElement, HTMLSelectElement: window.HTMLSelectElement, HTMLFormElement: window.HTMLFormElement,
  HTMLButtonElement: window.HTMLButtonElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent, MouseEvent: window.MouseEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
})

const { createApp, createSSRApp, h, nextTick, onMounted } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const Calendar = await import('../.verification-dist/temporal/calendar.js')
const RangeCalendar = await import('../.verification-dist/temporal/range-calendar.js')
const WeekCalendar = await import('../.verification-dist/temporal/week-calendar.js')
const DatePicker = await import('../.verification-dist/temporal/date-picker.js')
const MonthPicker = await import('../.verification-dist/temporal/month-picker.js')
const YearPicker = await import('../.verification-dist/temporal/year-picker.js')
const { TemporalProvider } = await import('../.verification-dist/temporal/temporal-provider.js')

const settle = async () => { for (let turn = 0; turn < 4; turn++) await nextTick(); await new Promise(resolve => setTimeout(resolve)) }
const day = (year, month, date) => ({ year, month, day: date })
const text = ({ year, month = 0, day: date = 0 }) => `${year}-${month}-${date}`
const row = (cells) => h('div', { role: 'row' }, cells)

/** Reads the page once Vue has rendered it for the first time, before the calendar around it is mounted. */
const Probe = { props: ['seen'], setup(props) { onMounted(() => { props.seen.first = read(document.body.lastElementChild) }); return () => null } }

// The parts a caller composes, with the month and the day of the calendar above its cells.
function compose(parts, name, rows) {
  const part = suffix => parts[`${name}${suffix}`]
  return (props, seen) => h(part('Root'), {
    ...props, 'onUpdate:modelValue': value => seen.told.push(value), 'onUpdate:highlightedValue': value => seen.told.push(value),
  }, { default: state => {
    seen.days.push(text(state.highlightedValue))
    return [
      h(Probe, { seen }),
      h('h2', state.viewMode === 'year' ? `${state.view.year}` : `${text(state.view)} ${text(state.highlightedValue)}`),
      h(part('Content'), null, { default: () => h(part('Grid'), { 'aria-label': 'Days' }, { default: () => rows(state, part) }) }),
    ]
  } })
}
const dates = ({ dates: weeks }, part) => weeks.map(week => row(week.map(value => h(part('Cell'), { value }, { default: ({ current }) => `${value.day}${current ? ' today' : ''}` }))))
const months = ({ months: rows }, part) => rows.map(cells => row(cells.map(value => h(part('MonthCell') ?? part('Cell'), { value }, { default: () => `${value.month}` }))))
const years = ({ years: rows }, part) => rows.map(cells => row(cells.map(value => h(part('YearCell') ?? part('Cell'), { value }, { default: () => `${value.year}` }))))
const listed = (_state, part) => h(part('MonthList'), { monthLabel: text }, {
  default: ({ weeks }) => weeks.map(week => row(week.map(value => value === null ? h('div') : h(part('Cell'), { value }, { default: () => `${value.day}` })))),
})

const calendars = {
  'a calendar': compose(Calendar, 'Calendar', dates),
  'a calendar of a week': (props, seen) => compose(Calendar, 'Calendar', dates)({ defaultView: 'week', ...props }, seen),
  'a calendar with the months of a year': (props, seen) => compose(Calendar, 'Calendar', months)({ defaultView: 'year', ...props }, seen),
  'a calendar with a list of months': compose(Calendar, 'Calendar', listed),
  // The years stand first in the markup, and the day of the server is the one that a day cell marks.
  'a calendar after a list of years': compose(Calendar, 'Calendar', (state, part) => [
    ...years(state, suffix => suffix === 'YearCell' ? YearPicker.YearPickerCell : part(suffix)), ...dates(state, part),
  ]),
  'a calendar of ranges': compose(RangeCalendar, 'RangeCalendar', dates),
  'a calendar of weeks': compose(WeekCalendar, 'WeekCalendar', dates),
  'an open date picker': (props, seen) => compose(DatePicker, 'DatePicker', dates)({ defaultOpen: true, position: false, ...props }, seen),
  'an inline month picker': (props, seen) => compose(MonthPicker, 'MonthPicker', months)({ inline: true, ...props }, seen),
}

/** What a person and a screen reader get of a calendar. The identities of elements are left out. */
const read = host => ({
  heading: host.querySelector('h2').textContent,
  cells: [...host.querySelectorAll('[data-scope][data-part$="cell"]')].map(cell => [
    cell.textContent, cell.disabled, ...[...cell.attributes].filter(({ name }) => name !== 'id').map(({ name, value }) => `${name}=${value}`).sort(),
  ]),
})

async function visit(t, render, { server, client, props = {}, wrap = content => content() }) {
  t.mock.timers.setTime(server.getTime())
  const component = seen => ({ render: () => wrap(() => render(props, seen)) })
  const drawn = { days: [], told: [] }, html = await renderToString(createSSRApp(component(drawn)))
  t.mock.timers.setTime(client.getTime())
  const mount = async (app, host) => {
    const warnings = []
    app.config.warnHandler = message => { warnings.push(message) }
    app.mount(host)
    await settle()
    t.after(() => { app.unmount(); host.remove() })
    return { host, warnings }
  }
  const host = () => document.body.appendChild(document.createElement('div'))
  const hydrated = { days: [], told: [] }, mounted = { days: [], told: [] }, target = host()
  target.innerHTML = html
  const markup = read(target)
  Object.assign(hydrated, await mount(createSSRApp(component(hydrated)), target))
  Object.assign(mounted, await mount(createApp(component(mounted)), host()))
  return { drawn, markup, hydrated, mounted }
}

const noon = (year, month, date) => new Date(year, month - 1, date, 12)
const journeys = {
  'on the same day': [noon(2026, 12, 28), noon(2026, 12, 28)],
  'a day later': [noon(2026, 12, 28), noon(2026, 12, 29)],
  'in another year': [noon(2026, 12, 31), noon(2027, 1, 2)],
  'years later': [noon(2024, 2, 29), noon(2031, 7, 1)],
  'west of the server, where it is a day earlier': [noon(2027, 1, 1), noon(2026, 12, 31)],
}

for (const [name, render] of Object.entries(calendars)) {
  test(`[HYD-12] ${name} takes up the day of its markup and goes to the day of the browser`, async (t) => {
    t.mock.timers.enable({ apis: ['Date'] })
    for (const [journey, [server, client]] of Object.entries(journeys)) {
      const { drawn, markup, hydrated, mounted } = await visit(t, render, { server, client })
      assert.ok(markup.cells.length > 0 && markup.cells.some(cell => cell.includes('aria-current=date')), `${journey}: the server marks its day`)
      assert.deepEqual(hydrated.warnings, [], journey)
      assert.deepEqual(hydrated.first, markup, `${journey}: the first render is the markup`)
      // The markup of a year says the month of the server and not the day.
      const known = markup.cells.some(cell => cell.some(entry => String(entry).startsWith('data-sectile-picker-date='))) || server.getTime() === client.getTime()
      if (known) assert.equal(hydrated.days[0], drawn.days[0], journey)
      if (name === 'a calendar after a list of years' || name === 'a calendar with a list of months') {
        // The pages of years stay the ones the calendar was made with, and a list of months only scrolls to another month.
        const marked = ({ host }) => read(host).cells.filter(cell => cell.includes('aria-current=date') || cell.includes('tabindex=0'))
        assert.ok(marked(hydrated).length > 0, journey)
        assert.deepEqual(marked(hydrated), marked(mounted), journey)
      } else {
        assert.deepEqual(read(hydrated.host), read(mounted.host), `${journey}: the calendar is the one of a page that is mounted on this day`)
      }
      assert.deepEqual([hydrated.told, mounted.told], [[], []], `${journey}: nobody moved`)
    }
  })
}

test('[HYD-12] an inline year picker takes up the year of its markup and goes to the year of the browser', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] })
  const render = compose(YearPicker, 'YearPicker', years)
  const { markup, hydrated } = await visit(t, render, { server: noon(2026, 12, 31), client: noon(2027, 1, 2), props: { inline: true } })
  assert.deepEqual(hydrated.first, markup)
  const marked = read(hydrated.host).cells.filter(cell => cell.includes('aria-current=date') || cell.includes('data-highlighted=') || cell.includes('tabindex=0'))
  assert.deepEqual(marked.map(([label]) => label), ['2027'])
  assert.deepEqual([hydrated.warnings, hydrated.told], [[], []])
})

test('[HYD-12] a day that the application gives is the day on both sides, whatever the clocks say', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] })
  const referenceDate = day(2026, 5, 15), [server, client] = journeys['in another year']
  const render = calendars['a calendar']
  const given = {
    'by the calendar': { props: { referenceDate } },
    'by a provider': { wrap: content => h(TemporalProvider, { referenceDate }, { default: content }) },
    'by a provider around another one': { wrap: content => h(TemporalProvider, { referenceDate }, { default: () => h(TemporalProvider, { formatting: { locale: 'en', timeZone: 'UTC' } }, { default: content }) }) },
    'by an instant': { wrap: content => h(TemporalProvider, { referenceInstant: Date.UTC(2026, 4, 15, 12), formatting: { locale: 'en', timeZone: 'UTC' } }, { default: content }) },
  }
  for (const [where, options] of Object.entries(given)) {
    const { markup, hydrated } = await visit(t, render, { server, client, ...options })
    assert.deepEqual(read(hydrated.host), markup, where)
    assert.deepEqual([...new Set(hydrated.days)], ['2026-5-15'], where)
    assert.deepEqual(hydrated.warnings, [], where)
  }
  // A provider that only says how to write dates leaves the day to the clock, in its time zone.
  const { hydrated, mounted } = await visit(t, render, {
    server, client, wrap: content => h(TemporalProvider, { formatting: { locale: 'en', timeZone: 'Asia/Seoul' } }, { default: content }),
  })
  assert.deepEqual(read(hydrated.host), read(mounted.host))
})

test('[HYD-12] a calendar with a value or a highlighted day keeps it, and marks the day of the browser', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] })
  const [server, client] = journeys['in another year'], render = calendars['a calendar']
  // The month of January shows the last days of December, and the server marks one of them or none.
  for (const props of [
    { defaultValue: day(2027, 1, 20) }, { modelValue: day(2027, 1, 20) }, { defaultHighlightedValue: day(2027, 1, 20) }, { highlightedValue: day(2027, 1, 20) },
    { defaultValue: day(2027, 2, 10) }, { defaultValue: day(2020, 2, 10) }, { modelValue: null, highlightedValue: day(2026, 12, 31) },
  ]) {
    const { markup, hydrated, mounted } = await visit(t, render, { server, client, props })
    assert.deepEqual(hydrated.first, markup, JSON.stringify(props))
    assert.deepEqual(read(hydrated.host), read(mounted.host), JSON.stringify(props))
    assert.deepEqual([hydrated.warnings, hydrated.told], [[], []], JSON.stringify(props))
  }
})

test('[HYD-12] two calendars on a page each take up the day of their own markup', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] })
  const [server, client] = journeys['a day later'], render = calendars['a calendar']
  const pair = (_props, seen) => h('section', [render({ referenceDate: day(2020, 1, 1) }, { days: [], told: [] }), render({ defaultValue: day(2020, 2, 10) }, { days: [], told: [] }), render({}, seen)])
  const { hydrated, mounted } = await visit(t, pair, { server, client })
  assert.deepEqual(read(hydrated.host).cells, read(mounted.host).cells)
  assert.deepEqual([hydrated.days[0], hydrated.days.at(-1)], ['2026-12-28', '2026-12-29'])
})
