import assert from 'node:assert/strict'
import test from 'node:test'
import { createCommentVNode, createSSRApp, Fragment, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { renderedElements } from './rendered.markup.mjs'
import { retainChartColorSlots } from '../dist/components/chart/chart.style.js'
import {
  Accordion, AppProvider, Carousel, DashboardNavbar, DashboardNavItem, Disclosure, DisclosureContent, HostProvider, NavigationMenu, Pagination, Tabs,
  Button as UIButton, Calendar as UICalendar, Combobox as UICombobox, DateField as UIDateField, DateFieldCell as UIDateFieldCell, DateFieldContent as UIDateFieldContent, DateFieldGrid as UIDateFieldGrid, DateFieldTrigger as UIDateFieldTrigger, DescriptionList as UIDescriptionList,
  BandChart, CalendarHeatmap, IntervalChart, PieChart, ScatterChart, Chart, ChartAxisView, ChartCartesian, ChartScatter, ChartViewToolbar, ChartXAxis, ChartYAxis,
  DateRangeField as UIDateRangeField,
  DateTimeField as UIDateTimeField, DateTimeRangeField as UIDateTimeRangeField,
  Dialog, DialogContent, DialogDescription, DialogTitle,
  Form as UIForm, FormField as UIFormField, TextField as UITextField, Listbox as UIListbox, RangeCalendar as UIRangeCalendar, Rating as UIRating,
  Popover, PopoverContent, PopoverTitle,
  AngleScale, CanvasViewport, CoordinateAxes, PathScale, Ruler as UIRuler,
  Select as UISelect, Stepper as UIStepper, TemporalProvider as UITemporalProvider, TimeField as UITimeField, TimeRangeField as UITimeRangeField, ToggleButton as UIToggleButton, Toolbar as UIToolbar, ToolbarItem as UIToolbarItem,
  Sheet, SheetContent, SheetHandle, SheetTitle, Timer, koMessages,
} from '@sectile/opus'

const date = { year: 2026, month: 8, day: 22 }
const endDate = { ...date, day: 25 }
const time = { hour: 9, minute: 30, second: 0, millisecond: 0 }
const endTime = { ...time, hour: 17 }
const dates = { start: date, end: endDate }
const times = { start: time, end: endTime }
const dateTime = { date, time }
const period = { start: dateTime, end: { date: endDate, time: endTime } }

function render(component, props, content) {
  return renderToString(createSSRApp({ render: () => h(component, props, content) }))
}

// Built-in temporal output is en-US in UTC by default; these assertions read Korean output.
const koreanFormatting = { locale: 'ko-KR-u-hc-h23', timeZone: 'Asia/Seoul' }
function renderKorean(component, props, content) {
  return render(UITemporalProvider, { formatting: koreanFormatting }, () => h(component, props, content))
}

test('a timer shows the days of a longer time in the locale of the app', async () => {
  const shown = async (startMs, locale) => renderedElements(await render(AppProvider, { locale }, () => h(Timer, { countdown: true, startMs })))
    .filter(({ attrs }) => attrs.get('data-part') === 'item').map(({ text }) => text)
  const day = 86_400_000
  assert.deepEqual(await shown(0), ['00', '00'])
  assert.deepEqual(await shown(day - 1_000), ['23', '59', '59'])
  assert.deepEqual(await shown(day), ['1 day', '00', '00', '00'])
  assert.deepEqual(await shown(2 * day + 3_605_000), ['2 days', '01', '00', '05'])
  assert.deepEqual(await shown(2 * day + 3_605_000, 'ko-KR'), ['2일', '01', '00', '05'])
})

test('inactive panel bodies stay mounted by default and opt out with unmount-on-exit', async () => {
  const items = ['active', 'inactive']
  const panels = [
    [Accordion, { items, defaultValue: 'active' }, { panel: ({ item }) => `body:${item.value}` }],
    [Tabs, { items, defaultValue: 'active' }, { panel: ({ item }) => `body:${item.value}` }],
    [UIStepper, { items, defaultValue: 'active' }, { panel: ({ item }) => `body:${item.value}` }],
  ]
  for (const [component, props, slots] of panels) {
    assert.match(await render(component, props, slots), /body:inactive/)
    const unmounted = await render(component, { ...props, unmountOnExit: true }, slots)
    assert.match(unmounted, /body:active/)
    assert.doesNotMatch(unmounted, /body:inactive/)
  }
})

test('disclosure lazy mounting and exit unmounting can be enabled independently', async () => {
  const content = props => () => h(DisclosureContent, props, () => 'Disclosure body')
  assert.match(await render(Disclosure, {}, content()), /Disclosure body/)
  assert.doesNotMatch(await render(Disclosure, {}, content({ lazyMount: true })), /Disclosure body/)
  assert.doesNotMatch(await render(Disclosure, { unmountOnExit: true }, content()), /Disclosure body/)
  assert.match(await render(Disclosure, { unmountOnExit: true }, content({ unmountOnExit: false })), /Disclosure body/)
  assert.match(await render(Disclosure, { modelValue: true, unmountOnExit: true }, content({ lazyMount: true })), /Disclosure body/)
})

test('carousel indicators have their configured accessible names in server markup', async () => {
  const html = await render(Carousel, {
    slides: ['intro', 'details'],
    indicators: true,
    getIndicatorLabel: (id, index, count) => `Show ${id} (${index + 1} of ${count})`,
  })
  const indicators = renderedElements(html).filter(({ attrs }) => attrs.get('data-part') === 'indicator')
  assert.deepEqual(indicators.map(({ attrs }) => attrs.get('aria-label')), ['Show intro (1 of 2)', 'Show details (2 of 2)'])
})

test('a carousel lets a person stop its rotation first and scrolls slides of one width', async () => {
  const slides = ['intro', 'details']
  const parts = async (props, slots) => renderedElements(await render(Carousel, { slides, ...props }, slots)).filter(({ attrs }) => attrs.get('data-scope') === 'carousel')
  const names = elements => elements.map(({ attrs }) => attrs.get('data-part'))
  const scrolled = ['scroller', 'slide', 'slide']
  assert.deepEqual(names(await parts({ indicators: true, autoplay: true })),
    ['root', 'pause', ...scrolled, 'previous', 'indicator-group', 'indicator', 'indicator', 'next'])
  assert.deepEqual(names(await parts()), ['root', ...scrolled, 'previous', 'next'])
  assert.deepEqual(names(await parts({ autoplay: true }, { controls: () => 'Controls of the application' })), ['root', ...scrolled])

  const styles = async props => (await parts(props)).filter(({ attrs }) => attrs.get('data-part') === 'slide').map(({ attrs }) => attrs.get('style'))
  assert.deepEqual(await styles({ slideWidth: '16rem' }), Array(2).fill('--opus-carousel-slide-width:16rem;'))
  assert.deepEqual(await styles(), [undefined, undefined])
})

test('navigation menu supports a grouped popover with the same link data', async () => {
  const items = [
    { id: 'home', label: 'Home', href: '/' },
    { id: 'guides', label: 'Guides', children: [{ id: 'color', label: 'Color', href: '/color' }] },
  ]
  for (const presentation of ['menu', 'popover']) {
    const elements = renderedElements(await render(NavigationMenu, {
      items, current: 'home', label: 'Main navigation', presentation, disabledItems: ['guides'],
    }))
    assert.ok(elements.some(({ tag, attrs }) => tag === 'nav' && attrs.get('aria-label') === 'Main navigation'))
    assert.ok(elements.some(({ tag, attrs }) => tag === 'a' && attrs.get('href') === '/' && attrs.get('aria-current') === 'page'))
    const branch = elements.find(({ tag, text }) => tag === 'button' && text === 'Guides')
    assert.ok(branch?.attrs.has('disabled') || branch?.attrs.get('aria-disabled') === 'true')
    if (presentation === 'popover') assert.equal(branch.attrs.get('aria-expanded'), 'false')
  }
})

test('navigation menu marks the branches above the current page from the owner tree', async () => {
  const items = [
    { id: 'home', label: 'Home', href: '/' },
    { id: 'guides', label: 'Guides', children: [
      { id: 'design', label: 'Design', children: [{ id: 'color', label: 'Color', href: '/color' }] },
    ] },
  ]
  const elements = renderedElements(await render(NavigationMenu, { items, current: 'color', label: 'Main navigation' }))
  const current = text => elements.find(({ tag, text: label }) => tag === 'button' && label === text)?.attrs.get('data-current')
  assert.equal(current('Guides'), '')
  assert.equal(elements.find(({ tag, text }) => tag === 'a' && text === 'Home')?.attrs.get('data-current'), undefined)
})

test('calendar heatmap buckets valid date text and instants by UTC day', async () => {
  let cells
  const app = createSSRApp({ render: () => h(CalendarHeatmap, { label: 'Activity', data: [
    { date: '2024-01-01', value: 2 },
    { date: new Date(Date.UTC(2024, 0, 1, 18)), value: 3 },
    { date: Date.UTC(2024, 0, 7), value: 1 },
    { date: '2024-02-30', value: 9 },
    { date: '2024-1-2', value: 9 },
    { date: '2024-01-03', value: Number.NaN },
  ] }) })
  app.mixin({ created() { if (this.$options.__name === 'UIHeatmapChart') cells = this.$props.data } })
  await renderToString(app)
  const monday = Date.UTC(2024, 0, 1)
  assert.deepEqual(cells.map(({ id, week, weekday, value }) => ({ id, week, weekday, value })), [
    { id: monday, week: monday, weekday: 0, value: 5 },
    { id: Date.UTC(2024, 0, 7), week: monday, weekday: 6, value: 1 },
  ])
})

// The chart owner's definition resolver rejects these values; Opus must not hide them first.
test('data charts pass invalid values to the chart layer and omit only rows without a value', async () => {
  async function layerProps(component, props) {
    const layers = []
    const app = createSSRApp({ render: () => h(component, { label: 'Chart', ...props }) })
    app.mixin({ created() { if (/^(UIChartPie|SectileChart(Interval|Band|Scatter))$/.test(this.$options.name ?? '')) layers.push({ ...this.$attrs, ...this.$props }) } })
    await renderToString(app)
    return layers[0]
  }
  const pie = await layerProps(PieChart, {
    data: [{ label: 'A', value: 2 }, { label: 'B', value: -1 }, { label: 'C', value: null }], innerRadius: 0.8, outerRadius: 0.4,
  })
  assert.deepEqual(pie.data.map(row => row.value), [2, -1])
  assert.deepEqual([pie.innerRadius, pie.outerRadius], [0.8, 0.4])
  const interval = await layerProps(IntervalChart, { data: [{ lane: 'A', start: Date.UTC(2024, 0, 2), end: Date.UTC(2024, 0, 1) }] })
  assert.deepEqual(interval.data.map(row => row.end - row.start), [-86_400_000])
  const band = await layerProps(BandChart, { data: [{ x: 1, lower: 5, upper: 2 }, { x: 2, lower: null, upper: 3 }] })
  assert.deepEqual(band.data.map(row => [row.lower, row.upper]), [[5, 2], [null, null]])
  const scatter = await layerProps(ScatterChart, { data: [{ x: 1, y: 1, r: -2 }, { x: 2, y: 2 }], size: { field: 'r', maximumRadius: 8 } })
  assert.deepEqual(scatter.data.map(row => row.size), [-2])
})

test('pie slice colors follow their rows when other rows join or leave', async () => {
  const slots = new Map()
  assert.deepEqual([...retainChartColorSlots(slots, ['a', 'b', 'c'])], [['a', 0], ['b', 1], ['c', 2]])
  // c keeps its color and the new row d takes the color b released.
  assert.deepEqual([...retainChartColorSlots(slots, ['a', 'c', 'd'])], [['a', 0], ['c', 2], ['d', 1]])
  assert.deepEqual([...retainChartColorSlots(slots, ['e', 'd'])], [['d', 1], ['e', 0]])

  // The legend and the slices read the same row color, and an explicit fill still wins.
  const html = await render(PieChart, {
    label: 'Share', data: [{ id: 'a', label: 'A', value: 2 }, { id: 'b', label: 'B', value: 1 }],
    styles: { byID: new Map([['b', { slice: { fill: 'red' } }]]) },
  })
  const swatches = renderedElements(html).filter(({ attrs }) => attrs.get('class')?.includes('opus-chart-legend__swatch'))
  assert.deepEqual(swatches.map(({ attrs }) => attrs.get('style')), ['background-color:var(--opus-chart-series-1);', 'background-color:red;'])
})

test('dashboard nav items expose their children through the disclosure trigger', async () => {
  const children = { children: () => h('li', 'Child') }
  for (const [props, trigger] of [[{}, 'Projects'], [{ href: '/projects', disclosureLabel: 'Project pages' }, 'Project pages']]) {
    const elements = renderedElements(await render(DashboardNavItem, { label: 'Projects', expanded: true, ...props }, children))
    const button = elements.find(({ attrs }) => attrs.get('aria-label') === trigger || attrs.get('aria-expanded') !== undefined)
    const content = elements.find(({ attrs }) => attrs.get('id') === button?.attrs.get('aria-controls'))
    assert.equal(button?.attrs.get('aria-expanded'), 'true', trigger)
    assert.ok(content?.text.includes('Child'), trigger)
  }
  const leaf = renderedElements(await render(DashboardNavItem, { label: 'Home', href: '/' }))
  assert.ok(leaf.every(({ attrs }) => !attrs.has('aria-expanded') && !attrs.has('aria-controls')))
})

test('a dashboard nav item tells the current place from one that holds it', async () => {
  for (const [props, place] of [
    [{}, undefined], [{ current: 'false' }, undefined], [{ current: 'page' }, 'current'], [{ current: 'location' }, 'current'],
    [{ active: true }, 'within'], [{ active: true, current: 'location' }, 'within'], [{ active: true, current: 'page' }, 'current'],
  ]) {
    const [item, ...rest] = renderedElements(await render(DashboardNavItem, { label: 'Projects', href: '/projects', ...props }))
    assert.equal(item.attrs.get('data-active'), place, JSON.stringify(props))
    assert.equal(rest.find(({ attrs }) => attrs.has('href')).attrs.get('aria-current'), props.current, JSON.stringify(props))
  }
})

test('a dashboard navbar title takes the small control frame from its prop or slot and is omitted without either', async () => {
  const titleOf = elements => elements.find(({ attrs }) => attrs.get('class')?.split(' ').includes('opus-dashboard-navbar__title'))
  const fromProp = titleOf(renderedElements(await render(DashboardNavbar, { title: 'Weekly plan' }, { trailing: () => h('button', 'Copy') })))
  assert.equal(fromProp?.text, 'Weekly plan')
  assert.ok(fromProp.attrs.get('class').split(' ').includes('opus-control-text'))
  assert.equal(fromProp.attrs.get('data-opus-control-size'), 'sm')

  const fromSlot = titleOf(renderedElements(await render(DashboardNavbar, { title: 'Ignored' }, { title: () => h('h2', 'Recent files') })))
  assert.equal(fromSlot?.text, 'Recent files')
  assert.equal(fromSlot.parent?.attrs.get('class')?.includes('opus-dashboard-navbar'), true)

  assert.equal(titleOf(renderedElements(await render(DashboardNavbar, null, () => 'Content'))), undefined)
})

function chartWithToolbar(props) {
  const axes = [{ id: 'x', label: 'Horizontal' }, { id: 'y', label: 'Vertical', orientation: 'y' }]
  return h(Chart, { tooltip: false }, {
    default: () => [
      h(ChartCartesian, null, () => [
        h(ChartXAxis, { id: 'x', scale: 'linear', field: 'x' }, () => h(ChartAxisView)),
        h(ChartYAxis, { id: 'y', scale: 'linear', field: 'y' }, () => h(ChartAxisView)),
        h(ChartScatter, {
          id: 'samples', xAxis: 'x', yAxis: 'y',
          data: [{ id: 1, x: 10, y: 20 }, { id: 2, x: 20, y: 40 }],
        }),
      ]),
      h(ChartViewToolbar, { axes, ...props }),
    ],
  })
}

test('chart toolbar buttons follow the spatial order of each axis', async () => {
  const elements = renderedElements(await renderToString(createSSRApp({ render: () => chartWithToolbar() })))
  const names = elements.filter(({ tag }) => tag === 'button').map(({ attrs }) => attrs.get('aria-label'))

  assert.deepEqual(names.filter(name => name?.startsWith('Horizontal ')), [
    'Horizontal Pan backward', 'Horizontal Pan forward', 'Horizontal Zoom in', 'Horizontal Zoom out', 'Horizontal Reset view',
  ])
  assert.deepEqual(names.filter(name => name?.startsWith('Vertical ')), [
    'Vertical Pan forward', 'Vertical Pan backward', 'Vertical Zoom in', 'Vertical Zoom out', 'Vertical Reset view',
  ])
})

test('app messages supply built-in text in English by default, and narrower labels take precedence', async () => {
  const pages = { total: 100, defaultValue: 2 }
  const english = await render(AppProvider, { locale: 'en-US' }, () => [
    h(Pagination, pages), h(UICalendar, { defaultValue: date }),
  ])
  for (const label of ['Pagination', 'Previous page', 'Next page', 'Page 2', 'Previous month']) {
    assert.ok(english.includes(`aria-label="${label}"`), label)
  }

  // A Korean locale alone formats values; built-in text changes language only through messages.
  const localeOnly = await render(AppProvider, { locale: 'ko-KR' }, () => h(Pagination, pages))
  assert.ok(localeOnly.includes('aria-label="Previous page"'))
  const korean = await render(AppProvider, { locale: 'ko-KR', messages: koMessages, temporal: { formatting: { locale: 'en-US' } } }, () => [
    h(Pagination, pages),
    h(Pagination, { ...pages, getControlLabel: control => `Results ${control}` }),
    h(UICalendar, { defaultValue: date }),
    chartWithToolbar({ label: 'View settings', labels: { reset: 'Reset this chart' } }),
  ])
  for (const label of ['이전 페이지', 'Results last-page', '이전 달', 'View settings', 'Horizontal 뒤로 이동', 'Horizontal Reset this chart']) {
    assert.ok(korean.includes(`aria-label="${label}"`), label)
  }

  // A nested provider replaces single messages and keeps the rest of its ancestor's.
  const nested = await render(AppProvider, { messages: koMessages }, () => h(AppProvider, {
    messages: { navigation: { previousPage: 'Back' } },
  }, () => h(Pagination, pages)))
  for (const label of ['Back', '다음 페이지']) assert.ok(nested.includes(`aria-label="${label}"`), label)
})

test('a sheet uses a width preset only when one is specified', async () => {
  const html = await render(Sheet, { defaultOpen: true }, () => h(SheetContent, null, () => 'Sheet content'))
  const panel = renderedElements(html).find(({ attrs }) => attrs.get('class')?.split(' ').includes('opus-sheet-panel'))

  assert.ok(panel)
  assert.equal(panel.attrs.get('data-side'), 'bottom')
  assert.equal(panel.attrs.get('data-size'), undefined)
})

test('a sheet handle stays outside the heading and scrollport', async () => {
  const explicit = await render(Sheet, { defaultOpen: true, side: 'top', swipeToDismiss: true }, {
    default: () => h(SheetContent, null, {
      default: () => h(Fragment, null, [
        h(SheetTitle, null, () => 'Service notice'),
        h('p', 'Scheduled maintenance'),
        h(SheetHandle),
      ]),
      actions: () => h(UIButton, null, () => 'Confirm'),
    }),
  })
  const context = {}
  await renderToString(createSSRApp({
    render: () => h(HostProvider, { portalTarget: '#sheet-layer' }, () => h(Sheet, {
      defaultOpen: true, side: 'bottom', swipeToDismiss: true, title: 'Sort items',
    }, { body: () => h('p', 'Sort by name') })),
  }), context)
  const composed = context.teleports?.['#sheet-layer']
  assert.ok(composed, 'The composed sheet renders in its portal')

  for (const html of [explicit, composed]) {
    const elements = renderedElements(html)
    const handle = elements.find(({ attrs }) => attrs.get('data-part') === 'handle')
    const heading = elements.find(({ attrs }) => attrs.get('data-part') === 'title')
    assert.ok(handle && heading)
    // The heading shares its row with the close control, one level further in.
    assert.ok(handle.parent === heading.parent?.parent?.parent, 'The handle sits beside the header and scrollport')
  }
})

test('a composed dialog keeps its accessible heading and description outside the body scrollport', async () => {
  const html = await render(Dialog, { defaultOpen: true }, {
    default: () => h(DialogContent, null, {
      default: () => h(Fragment, { key: 'details' }, [
        h(DialogTitle, null, () => 'Review activity'),
        h(DialogDescription, null, () => 'Inspect the recent changes'),
        h('p', 'Activity details'),
      ]),
      actions: () => h(UIButton, null, () => 'Export'),
    }),
  })
  const elements = renderedElements(html)
  const dialog = elements.find(({ attrs }) => attrs.get('role') === 'dialog')
  assert.ok(dialog)
  const viewport = elements.find(({ attrs }) => attrs.has('data-scrollbar'))
  assert.ok(viewport)

  function insideViewport(element) {
    for (let parent = element?.parent; parent; parent = parent.parent) if (parent === viewport) return true
    return false
  }

  // The dialog references these parts after mount; the server renders them with the ids it will use.
  for (const [part, text] of [['title', 'Review activity'], ['description', 'Inspect the recent changes']]) {
    const target = elements.find(({ attrs }) => attrs.get('data-part') === part && attrs.has('id'))
    assert.equal(target?.text, text)
    assert.equal(insideViewport(target), false)
  }
  assert.equal(insideViewport(elements.find(({ tag, text }) => tag === 'p' && text === 'Activity details')), true)
  const exportButton = elements.find(({ tag, text }) => tag === 'button' && text === 'Export')
  assert.ok(exportButton)
  assert.equal(insideViewport(exportButton), false)
})

test('a popover adds a labeled close button beside its title when requested', async () => {
  const title = 'Activity log'
  async function composed(options) {
    const context = {}
    await renderToString(createSSRApp({
      render: () => h(HostProvider, { portalTarget: '#popover-layer' }, () => h(Popover, {
        defaultOpen: true, position: false, title, ...options,
      }, { body: () => h('p', 'Some activity') })),
    }), context)
    assert.ok(context.teleports?.['#popover-layer'])
    return context.teleports['#popover-layer']
  }
  const findClose = elements => elements.find(({ tag, attrs }) => tag === 'button' && attrs.get('data-part') === 'close')
  for (const options of [{}, { showClose: false }]) {
    const html = await composed(options)
    assert.ok(html.includes(title))
    assert.equal(findClose(renderedElements(html)), undefined)
  }

  const explicit = await render(Popover, { defaultOpen: true, position: false }, () =>
    h(PopoverContent, { showClose: true, closeLabel: 'Close activity' }, () => [
      h(PopoverTitle, null, () => title), h('p', 'Some activity'),
    ]))
  for (const [html, label] of [[await composed({ 'show-close': '' }), 'Close'], [explicit, 'Close activity']]) {
    const elements = renderedElements(html)
    const heading = elements.find(({ attrs }) => attrs.get('data-part') === 'title')
    const close = findClose(elements)
    assert.equal(close?.attrs.get('aria-label'), label)
    assert.ok(heading)
    assert.equal(close.parent, heading.parent?.parent)
    assert.equal(elements.find(({ tag, text }) => tag === 'p' && text === 'Some activity')?.text, 'Some activity')
  }

  const custom = await render(Popover, { defaultOpen: true, position: false }, () =>
    h(PopoverContent, { asChild: true, showClose: true }, () => h('section', 'Custom content')))
  const elements = renderedElements(custom)
  assert.ok(elements.some(({ tag, attrs }) => tag === 'section' && attrs.get('role') === 'dialog'))
  assert.equal(findClose(elements), undefined)
})

test('a popover panel takes a requested width from the root or its content part', async () => {
  async function composed(options) {
    const context = {}
    await renderToString(createSSRApp({
      render: () => h(HostProvider, { portalTarget: '#popover-layer' }, () => h(Popover, {
        defaultOpen: true, position: false, title: 'Period', ...options,
      }, { body: () => h('p', 'Some activity') })),
    }), context)
    return context.teleports?.['#popover-layer'] ?? ''
  }
  const panel = html => renderedElements(html).find(({ attrs }) => attrs.get('role') === 'dialog')

  assert.equal(panel(await composed({})).attrs.has('data-panel-width'), false)
  const explicit = await render(Popover, { defaultOpen: true, position: false }, () =>
    h(PopoverContent, { panelWidth: '24rem' }, () => h('p', 'Some activity')))
  for (const [html, width] of [
    [await composed({ panelWidth: '20rem' }), '20rem'],
    [await composed({ 'panel-width': '22rem' }), '22rem'],
    [explicit, '24rem'],
  ]) {
    const { attrs } = panel(html)
    assert.equal(attrs.has('data-panel-width'), true)
    assert.match(attrs.get('style') ?? '', new RegExp(`--opus-popover-width:\\s*${width}`))
  }
})

const Icon = () => h('svg')

test('description items keep custom input labels and distinguish empty text, zero and missing values', async () => {
  const html = await render(UIDescriptionList, {
    items: [
      { id: 'name', label: 'Name', controlID: 'project-name' },
      { id: 'offset', label: 'Offset', value: 0 },
      { id: 'caption', label: 'Caption', value: '' },
      { id: 'notes', label: 'Notes', value: null },
      { id: 'version', label: 'Version' },
    ],
    emptyValue: 'Unspecified',
  }, {
    label: ({ item }) => item.controlID ? h('strong', `Project ${item.label}`) : createCommentVNode(),
    value: ({ item, id }) => item.controlID ? h('input', { id }) : createCommentVNode(),
  })

  const elements = renderedElements(html)
  assert.equal(elements.find(({ tag, attrs }) => tag === 'label' && attrs.get('for') === 'project-name')?.text, 'Project Name')
  assert.deepEqual(elements.filter(({ tag }) => tag === 'dt').map(({ text }) => text), ['Project Name', 'Offset', 'Caption', 'Notes', 'Version'])
  assert.match(html, /<input[^>]*id="project-name"/)
  assert.deepEqual(elements.filter(({ tag }) => tag === 'dd').map(({ text }) => text), ['', '0', '', 'Unspecified', 'Unspecified'])
})

test('description slots target a single item and controls get separate label associations in each list', async () => {
  const items = [
    { id: 'name', label: 'Name', input: true },
    { id: 'status', label: 'Status', value: 'Pending' },
    { id: 'version', label: 'Version', value: 0 },
  ]
  const slots = {
    'label-name': ({ item }) => `Project ${item.label}`,
    'label-status': () => createCommentVNode(),
    'value-name': ({ id }) => h('input', { id }),
    'value-status': ({ item }) => h('strong', item.value),
    'value-version': () => createCommentVNode(),
    label: ({ item }) => `${item.label}:`,
    value: ({ item }) => item.id === 'status' ? 'Hidden by the status slot' : createCommentVNode(),
  }
  const html = await renderToString(createSSRApp({ render: () => h('main', [
    h(UIDescriptionList, { items }, slots),
    h(UIDescriptionList, { items }, slots),
    h(UIDescriptionList, { items }),
  ]) }))
  const elements = renderedElements(html)
  const ids = elements.filter(({ tag }) => tag === 'input').map(({ attrs }) => attrs.get('id'))
  const labels = elements.filter(({ tag }) => tag === 'label')

  assert.equal(ids.length, 2)
  assert.ok(ids.every(Boolean))
  assert.notEqual(ids[0], ids[1])
  assert.deepEqual(labels.map(({ attrs, text }) => [attrs.get('for'), text]), ids.map(id => [id, 'Project Name']))
  assert.deepEqual(elements.filter(({ tag }) => tag === 'dt').map(({ text }) => text), [
    'Project Name', 'Status:', 'Version:', 'Project Name', 'Status:', 'Version:', 'Name', 'Status', 'Version',
  ])
  assert.deepEqual(elements.filter(({ tag }) => tag === 'dd').map(({ text }) => text), ['', 'Pending', '0', '', 'Pending', '0', '—', 'Pending', '0'])
})

test('fractional rulers include a major tick when the end lies on the interval', async () => {
  const props = { label: 'Length', end: 0.3, step: 0.1, majorEvery: 1, unit: 'mm' }
  const html = await render(UIRuler, props)
  assert.match(html, />0\.3<\/span>/)
  const elements = renderedElements(html)
  const units = elements.filter(({ tag, text }) => tag === 'span' && text === 'mm')
  assert.equal(units.length, 1)
  assert.equal(elements.find(({ attrs }) => attrs.get('role') === 'img')?.attrs.get('aria-describedby'), units[0].attrs.get('id'))

  const custom = await render(UIRuler, { ...props, formatLabel: value => `Value ${value}` })
  assert.match(custom, />Value 0\.3<\/span>/)
})

test('canvas viewports show named rulers and keep content when rulers are disabled or omitted', async () => {
  const props = {
    width: 100,
    height: 50,
    rulers: {
      x: { label: 'Horizontal millimeters' },
      y: { label: 'Vertical millimeters' },
      unit: 'mm',
    },
  }
  const content = { default: () => h('span', 'Sheet preview') }
  const shown = renderedElements(await render(CanvasViewport, props, content))
  const hidden = renderedElements(await render(CanvasViewport, { ...props, rulers: { ...props.rulers, visible: false } }, content))
  const withoutRulers = renderedElements(await render(CanvasViewport, { ...props, rulers: undefined, interactive: false }, content))
  const imageNames = elements => elements.filter(({ attrs }) => attrs.get('role') === 'img')
    .map(({ attrs }) => attrs.get('aria-label'))

  assert.deepEqual(imageNames(shown), ['Horizontal millimeters', 'Vertical millimeters'])
  assert.deepEqual(imageNames(hidden), [])
  const units = shown.filter(({ text }) => text === 'mm')
  assert.equal(units.length, 1)
  assert.ok(shown.filter(({ attrs }) => attrs.get('role') === 'img')
    .every(({ attrs }) => attrs.get('aria-describedby') === units[0].attrs.get('id')))
  assert.ok(!hidden.some(({ text }) => text === 'mm'))
  assert.ok(hidden.some(({ text }) => text === 'Sheet preview'))
  assert.deepEqual(imageNames(withoutRulers), [])
  assert.ok(withoutRulers.some(({ text }) => text === 'Sheet preview'))
  assert.ok(shown.some(({ attrs }) => attrs.get('tabindex') === '0'))
  assert.ok(shown.some(({ tag }) => tag === 'button'))
  assert.ok(!withoutRulers.some(({ tag, attrs }) => tag === 'button' || attrs.has('tabindex')))
})

function rulerSvgLabels(html) {
  return renderedElements(html).filter(({ tag }) => tag === 'text').map(({ text }) => text)
}

test('angle scales include an open end and avoid a duplicate label at a full turn', async () => {
  const arc = await render(AngleScale, {
    label: 'Rotation', start: -45, end: 90, step: 50, majorEvery: 2,
  })
  const circle = await render(AngleScale, {
    label: 'Full turn', end: 360, step: 90, majorEvery: 1,
  })
  assert.deepEqual(rulerSvgLabels(arc), ['-45', '55', '90'])
  assert.deepEqual(rulerSvgLabels(circle), ['0', '90', '180', '270'])
  assert.equal((circle.match(/>°<\/span>/g) ?? []).length, 1)
})

test('a path scale serves its accessible curve before browser length measurement', async () => {
  const d = 'M 8 40 Q 50 4 92 40'
  const elements = renderedElements(await render(PathScale, {
    label: 'Cut length', d, viewBox: [0, 0, 100, 50], length: 120, unit: 'mm',
  }))
  const graphic = elements.find(({ attrs }) => attrs.get('role') === 'img')
  assert.equal(graphic?.attrs.get('aria-label'), 'Cut length')
  assert.equal(elements.find(({ attrs }) => attrs.get('id') === graphic?.attrs.get('aria-describedby'))?.text, 'mm')
  assert.ok(elements.some(({ tag, attrs }) => tag === 'path' && attrs.get('d') === d))
  assert.ok(!elements.some(({ tag }) => tag === 'text'))
})

test('changing the projection keeps coordinate axis values in model units', async () => {
  const size = { x: 120, y: 80, z: 60 }
  const props = { label: 'Model size', unit: 'mm', step: 20, majorEvery: 1 }
  const views = await Promise.all(['orthographic', 'perspective'].map(projection =>
    render(CoordinateAxes, { ...props, size, projection })))
  const labels = rulerSvgLabels(views[0])
  assert.notEqual(views[0], views[1])
  assert.deepEqual(labels, rulerSvgLabels(views[1]))
  for (const label of ['X', 'Y', 'Z', '120', '80', '60']) assert.ok(labels.includes(label))
  assert.equal(labels.filter(label => label === '0').length, 1)
  assert.equal((views[0].match(/>mm<\/span>/g) ?? []).length, 1)
})

test('coordinate axis markup is stable across rounding differences in label angles', async t => {
  const props = { size: { x: 120, y: 80, z: 60 }, label: 'Model size', azimuth: 35, elevation: 25, step: 10 }
  const expected = await render(CoordinateAxes, props)
  const atan2 = Math.atan2
  t.mock.method(Math, 'atan2', (y, x) => atan2(y, x) + 3e-16)
  assert.equal(await render(CoordinateAxes, props), expected)
})

test('stepper labels can describe the next available step without replacing the button', async () => {
  const html = await render(UIStepper, {
    items: [{ value: 'draft', label: '초안' }, { value: 'done', label: '완료' }],
    defaultValue: 'draft',
  }, { 'next-label': ({ targetValue }) => targetValue === 'done' ? '완료로 이동' : '마지막 단계' })
  const next = renderedElements(html).find(({ tag, text }) => tag === 'button' && text === '완료로 이동')
  assert.ok(next, 'the custom label belongs to the next-step button')
  assert.ok(!next.attrs.has('disabled'))
})

test('select custom content keeps the built-in trigger and options in the configured portal', async () => {
  const context = {}
  const app = createSSRApp({
    render: () => h(HostProvider, { portalTarget: '#select-layer' }, () => h(UISelect, {
      options: [{ value: 'review', label: '검토' }, { value: 'pending', label: '대기' }, { value: 'archived', label: '보관', disabled: true }],
      defaultValue: 'review',
      defaultOpen: true,
      label: '상태',
      variant: 'soft',
      contentWidth: 'trigger',
    }, {
      value: ({ option }) => h('strong', `선택한 상태 ${option.label}`),
      'option-leading': ({ option }) => h('span', { 'data-mark': option.value }),
    })),
  })
  const html = await renderToString(app, context)
  assert.match(html, /data-variant="soft"/)
  assert.match(html, /<strong[^>]*>선택한 상태 검토<\/strong>/)
  assert.doesNotMatch(html, /role="option"/)
  const popup = context.teleports['#select-layer']
  assert.match(popup, /data-width="trigger"/)
  assert.match(popup, /role="option"/)
  assert.match(popup, /data-mark="review"/)
  const options = renderedElements(popup).filter(({ attrs }) => attrs.get('role') === 'option')
  assert.deepEqual(options.map(({ attrs }) => [attrs.get('aria-selected'), attrs.get('aria-disabled'), attrs.get('data-opus-feedback')]), [
    ['true', undefined, 'suppressed'],
    ['false', undefined, undefined],
    ['false', 'true', 'suppressed'],
  ])
})

test('buttons infer the icon-only layout from one icon and no rendered label', async () => {
  for (const [props, slots] of [
    [{ icon: Icon }, undefined],
    [{ trailingIcon: Icon }, { default: () => h(Fragment, null, [' ', createCommentVNode()]) }],
    [{}, { leading: () => h(Icon) }],
  ]) {
    const html = await render(UIButton, { ...props, block: true, loading: true, label: 'Refresh' }, slots)
    assert.match(html, /aria-label="Refresh"/)
    assert.match(html, /data-opus-control-shape="square"/)
    assert.match(html, /aria-busy="true"/)
    assert.doesNotMatch(html, /data-block=/)
  }

  const toggle = await render(UIToggleButton, { icon: Icon, defaultValue: true, label: 'Pin' })
  assert.match(toggle, /aria-label="Pin"/)
  assert.match(toggle, /aria-pressed="true"/)
  assert.match(toggle, /data-opus-feedback="suppressed"/)
  assert.match(toggle, /data-opus-control-shape="square"/)
})

test('labels and paired icons keep the regular button layout', async () => {
  const labelled = await render(UIButton, { icon: Icon, block: true, loading: true }, { default: () => 'Save' })
  assert.match(labelled, /data-block="true"/)
  assert.match(labelled, /Save/)
  assert.match(labelled, /aria-busy="true"/)

  const paired = await render(UIButton, { icon: Icon, trailingIcon: Icon, 'aria-label': 'Compare' })
  assert.doesNotMatch(labelled + paired, /data-opus-control-shape="square"/)
})

test('standalone inputs and selection controls expose their label', async () => {
  const input = await render(UITextField, { label: 'Search', icon: Icon })
  assert.match(input, /<input[^>]+aria-label="Search"/)
  const listbox = await render(UIListbox, { label: 'Environment', options: [{ value: 'prod', label: 'Production' }] })
  assert.match(listbox, /<[^>]+role="listbox"[^>]*>/)
  assert.match(listbox, /aria-label="Environment"/)
  const rating = await render(UIRating, { label: 'Satisfaction', options: ['1', '2', '3'].map(value => ({ value, label: value })) })
  assert.match(rating, /aria-label="Satisfaction"/)
})

test('every control that picks a value takes its choices as options, never items', async () => {
  const { CheckboxGroup, RadioGroup, ToggleGroup } = await import('@sectile/opus')
  const choiceControls = { CheckboxGroup, Combobox: UICombobox, Listbox: UIListbox, RadioGroup, Rating: UIRating, Select: UISelect, ToggleGroup }
  const common = { label: 'Choice', open: true, defaultOpen: true, portal: false }
  for (const [name, component] of Object.entries(choiceControls)) {
    const withOptions = await render(component, { ...common, options: [{ value: 'alpha', label: 'Alpha label' }] })
    assert.match(withOptions, name === 'Rating' ? /aria-label="Alpha label"/ : /Alpha label/, `${name} renders its options`)
    // The string-array form has no meaning any more: it renders nothing or fails, never a choice.
    const withItems = await render(component, { ...common, items: ['beta'] }).catch(() => '')
    assert.doesNotMatch(withItems, /beta/, `${name} ignores items`)
  }
})

test('composed fields size the visible input and its clear-button frame together', async () => {
  const combobox = renderedElements(await render(UICombobox, { id: 'environment', options: [], clearable: true, size: 'sm' }))
  const search = combobox.find(({ tag, attrs }) => tag === 'input' && attrs.get('id') === 'environment')
  assert.equal(search?.attrs.get('data-opus-control-size'), 'sm')
  assert.equal(search.parent?.attrs.get('data-opus-control-size'), 'sm')

  const dateField = renderedElements(await render(UIDateField, { id: 'delivery', clearable: true, size: 'lg' }))
  const dateAnchor = dateField.find(({ attrs }) => attrs.get('data-part') === 'anchor')
  assert.equal(dateAnchor?.attrs.get('data-opus-control-size'), 'lg')

  const dateRange = renderedElements(await render(UIDateRangeField, { defaultValue: dates, picker: true, clearable: true, size: 'sm' }))
  const anchor = dateRange.find(({ attrs }) => attrs.get('data-part') === 'anchor')
  assert.equal(anchor?.attrs.get('data-opus-control-size'), 'sm')
})

test('composed calendar buttons supply localized names and respect custom controls', async () => {
  const html = await render(UITemporalProvider, { formatting: { locale: 'en-US' } }, () => h(UICalendar, { defaultValue: date }))
  assert.match(html, /<button[^>]+aria-label="Previous month"[^>]*>[\s\S]*?<svg[^>]+aria-hidden="true"/)
  const picker = await render(UIDateField, { defaultValue: date }, () => h(UIDateFieldTrigger, { label: 'Delivery date' }))
  assert.match(picker, /aria-label="Delivery date"/)
  assert.match(picker, /aria-haspopup="dialog"/)
  const custom = await render(UIDateField, { defaultValue: date }, () => h(UIDateFieldTrigger, { asChild: true }, () =>
    h('button', { 'aria-label': 'Change delivery date' }, 'Change'),
  ))
  assert.match(custom, /<button[^>]+aria-label="Change delivery date"[^>]*>Change/)
})

test('readonly pickers keep the committed value without opening their selection controls', async () => {
  for (const [picker, value, display] of [
    [UIDateField, date, /2026/],
    [UITimeField, time, /09:30/],
  ]) {
    const html = await render(picker, { defaultValue: value, defaultOpen: true, picker: true, readonly: true })
    assert.match(html, display)
    assert.doesNotMatch(html, /aria-haspopup=|role="(?:dialog|listbox)"/)
  }
})

test('calendar cells distinguish dates across month boundaries using localized names', async () => {
  const provider = { formatting: { locale: 'en-US' } }
  for (const [component, defaultValue] of [[UICalendar, date], [UIRangeCalendar, dates], [UIDateField, date]]) {
    const html = await render(UITemporalProvider, provider, () => h(component, { defaultValue, defaultOpen: true, ...(component === UIDateField ? { picker: true, portal: false } : {}) }))
    assert.match(html, /aria-label="Saturday, August 1, 2026"/)
    assert.match(html, /aria-label="Tuesday, September 1, 2026"/)
  }
  const custom = await render(UITemporalProvider, provider, () =>
    h(UIDateField, { defaultOpen: true }, () =>
      h(UIDateFieldContent, null, () => h(UIDateFieldGrid, null, () => [
        h(UIDateFieldCell, { value: date }),
        h(UIDateFieldCell, { value: endDate, 'aria-label': 'Delivery deadline' }),
      ])),
    ),
  )
  assert.match(custom, /aria-label="Saturday, August 22, 2026"/)
  assert.match(custom, /aria-label="Delivery deadline"/)
})

test('toolbar items expose action names, decorative icons and explicit toggle states', async () => {
  const html = await render(UIToolbar, { items: ['bold', 'italic', 'copy'], label: 'Text formatting' }, () => [
    h(UIToolbarItem, { value: 'bold', label: 'Bold', icon: Icon, pressed: false }),
    h(UIToolbarItem, { value: 'italic', pressed: true }, () => 'Italic'),
    h(UIToolbarItem, { value: 'copy', label: 'Copy', icon: Icon }),
  ])
  const elements = renderedElements(html)
  const toolbar = elements.find(({ attrs }) => attrs.get('role') === 'toolbar')
  assert.equal(toolbar?.attrs.get('aria-label'), 'Text formatting')
  const [bold, italic, copy] = elements.filter(({ tag }) => tag === 'button')
  assert.equal(bold.attrs.get('aria-label'), 'Bold')
  assert.equal(bold.attrs.get('aria-pressed'), 'false')
  const icon = elements.find(({ tag }) => tag === 'svg')
  let hidden = false
  let element = icon
  for (; element && element !== bold; element = element.parent) {
    hidden ||= element.attrs.get('aria-hidden') === 'true'
  }
  assert.equal(element, bold, 'the icon belongs to the Bold action')
  assert.ok(hidden, 'the Bold icon is decorative')
  assert.equal(italic.text, 'Italic')
  assert.equal(italic.attrs.get('aria-pressed'), 'true')
  assert.equal(copy.attrs.get('aria-label'), 'Copy')
  assert.ok(!copy.attrs.has('aria-pressed'))
})

test('adopted toolbar buttons keep their toggle semantics', async () => {
  const html = await render(UIToolbar, { items: ['bold'] }, () => h(UIToolbarItem, {
    value: 'bold', label: 'Bold', asChild: true,
  }, () => h(UIToggleButton, { icon: Icon, defaultValue: true })))
  const buttons = html.match(/<button\b[^>]*>/g)
  assert.equal(buttons.length, 1)
  assert.match(buttons[0], /aria-label="Bold"/)
  assert.match(buttons[0], /aria-pressed="true"/)
})

test('calendar and picker roots provide interactive parts without a default slot', async () => {
  const calendars = [
    [UICalendar, date], [UIRangeCalendar, dates], [UIDateField, date],
    [UIDateRangeField, dates], [UIDateTimeField, dateTime], [UIDateTimeRangeField, period],
    [UIDateField, date, 'month'], [UIDateRangeField, dates, 'month'],
    [UIDateField, date, 'year'], [UIDateRangeField, dates, 'year'],
  ]
  for (const [component, defaultValue, granularity] of calendars) {
    const inline = component === UICalendar || component === UIRangeCalendar
    const html = await render(component, { defaultValue, defaultOpen: true, label: '예약', ...(!inline ? { picker: true, portal: false, granularity } : {}) })
    assert.match(html, /role="grid"/)
    assert.match(html, /role="gridcell"/)
  }
  // The en-US default uses a 12-hour clock, so each time has hour, minute and AM/PM lists.
  const emptyRange = await render(UIDateTimeRangeField, { picker: true, portal: false, defaultOpen: true })
  assert.equal([...emptyRange.matchAll(/role="listbox"/g)].length, 6)
  const appointment = await render(UIDateTimeField, { picker: true, portal: false, defaultValue: dateTime, defaultOpen: true })
  assert.equal([...appointment.matchAll(/role="listbox"/g)].length, 3)
  const dateOnlyPopup = await render(UIDateTimeField, { picker: true, portal: false, defaultValue: dateTime, defaultOpen: true, timeChoices: false })
  assert.match(dateOnlyPopup, /role="grid"/)
  assert.doesNotMatch(dateOnlyPopup, /role="listbox"/)
  const clock = await render(UITimeField, { picker: true, portal: false, defaultValue: time, defaultOpen: true })
  assert.match(clock, /aria-haspopup="dialog"/)
  assert.match(clock, /role="listbox"/)
})

test('month and year fields display localized values while keeping their editable inputs', async () => {
  for (const [component, modelValue, granularity, values, display] of [
    [UIDateField, date, 'month', ['2026-08'], '2026년 8월'],
    [UIDateRangeField, dates, 'month', ['2026-08', '2026-08'], '2026년 8월'],
    [UIDateField, date, 'year', ['2026'], '2026년'],
    [UIDateRangeField, dates, 'year', ['2026', '2026'], '2026년'],
  ]) {
    const editable = await renderKorean(component, { granularity, modelValue })
    const inputs = [...editable.matchAll(/<input\b[^>]*type="text"[^>]*>/g)].map(match => match[0])
    assert.equal(inputs.length, values.length)
    for (const [index, input] of inputs.entries()) {
      assert.doesNotMatch(input, /\s(?:hidden|readonly)(?=[\s=>])/)
      assert.ok(input.includes(`value="${values[index]}"`), input)
    }
    assert.equal(renderedElements(editable).filter(element => element.tag === 'span' && element.text === display && element.attrs.get('aria-hidden') === 'true').length, values.length)
    assert.doesNotMatch(editable, /aria-haspopup="dialog"/)
  }
})

test('alternate date-time input layouts keep the calendar, time options and named inputs', async () => {
  const formatting = { locale: 'ko-KR-u-hc-h23' }
  const single = await render(UITemporalProvider, { formatting }, () => h(UIDateTimeField, {
    modelValue: dateTime, inputLayout: 'combined', picker: true, portal: false, open: true, name: 'appointment',
  }))
  assert.match(single, /<input[^>]+name="appointment"[^>]+value="[^"]*09:30"/)
  assert.equal([...single.matchAll(/<input\b[^>]*type="text"/g)].length, 1)
  assert.equal([...single.matchAll(/role="listbox"/g)].length, 2)

  const range = await render(UITemporalProvider, { formatting }, () => h(UIDateTimeRangeField, {
    modelValue: period, inputLayout: 'split', picker: true, portal: false, open: true, name: 'booking',
  }))
  const localizedDate = new Intl.DateTimeFormat(formatting.locale, {
    calendar: 'gregory', timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
  })
  const dateText = ({ year, month, day }) => localizedDate.format(Date.UTC(year, month - 1, day))
  const inputs = renderedElements(range).filter(({ tag, attrs }) => tag === 'input' && attrs.get('type') === 'text')
  assert.deepEqual(inputs.map(({ attrs }) => [attrs.get('name'), attrs.get('value')]), [
    ['booking.start.date', dateText(date)],
    ['booking.start.time', '09:30'],
    ['booking.end.date', dateText(endDate)],
    ['booking.end.time', '17:30'],
  ])
  assert.ok(inputs.every(({ attrs }) => !attrs.has('hidden')))
  assert.equal([...range.matchAll(/role="listbox"/g)].length, 4)
})

test('inline calendars include year/month navigation and opt in to independent time models', async () => {
  const dateOnly = await render(UICalendar, { defaultValue: date })
  assert.match(dateOnly, /data-part="year-view-trigger"/)
  assert.doesNotMatch(dateOnly, /role="listbox"/)

  const calendar = await render(UICalendar, { name: 'date', defaultValue: date, time: null })
  assert.match(calendar, /<input[^>]+name="date"[^>]+value="2026-08-22"/)
  assert.equal([...calendar.matchAll(/role="listbox"/g)].length, 2)

  const range = await render(UIRangeCalendar, { defaultValue: dates, startTime: time, endTime })
  assert.match(range, /data-part="year-view-trigger"/)
  assert.match(range, /data-endpoint="start"/)
  assert.match(range, /data-endpoint="end"/)
  assert.equal([...range.matchAll(/role="listbox"/g)].length, 4)
})

test('inline calendars disable dates through the unavailable callback', async () => {
  const html = await render(UICalendar, { defaultValue: date, unavailable: day => day.day === 24 })
  const disabled = html.match(/<button\b[^>]+data-sectile-picker-date="2026-08-24"[^>]*>/)?.[0] ?? ''
  const available = html.match(/<button\b[^>]+data-sectile-picker-date="2026-08-25"[^>]*>/)?.[0] ?? ''
  assert.match(disabled, /aria-disabled="true"/)
  assert.match(available, /aria-disabled="false"/)
})

test('the standalone inline time picker keeps a native submission value and validation target', async () => {
  const props = { defaultValue: time, clearable: true, clearLabel: '시간 지우기' }
  const html = await render(UIForm, null, () => h(UIFormField, {
    name: 'arrival', label: 'Arrival', labelMode: 'labelledby', required: true,
  }, () => h(UITimeField, { ...props, inline: true })))
  assert.match(html, /<input[^>]+name="arrival"[^>]+value="09:30"/)
  assert.match(html, /<select[^>]+class="opus-form-constraint"[^>]+required/)
  assert.doesNotMatch(html, /aria-haspopup="dialog"|aria-label="시간 지우기"/)
  const popup = await render(UITimeField, { ...props, picker: true })
  assert.match(popup, /aria-label="시간 지우기"/)
})

test('year navigation keeps a year selectable when only part of it is available', async () => {
  const html = await renderKorean(UIRangeCalendar, {
    defaultView: 'year', defaultValue: dates, min: date, max: endDate,
  })
  // The year slot of the list renders between fragment markers.
  const yearCells = [...html.matchAll(/<[^>]+role="gridcell"[^>]*>(?:<!--\[-->)*(202[567])년</g)]
  assert.deepEqual(yearCells.map(([, year]) => year), ['2025', '2026', '2027'])
  for (const [cell, year] of yearCells) assert.match(cell, new RegExp(`aria-disabled="${year !== '2026'}"`))
})

test('range fields render both editable endpoints with their labels', async () => {
  for (const [component, defaultValue] of [
    [UIDateRangeField, dates], [UITimeRangeField, times], [UIDateTimeRangeField, period],
  ]) {
    const html = await render(component, { defaultValue, startLabel: '시작', endLabel: '종료' })
    const part = component === UIDateTimeRangeField ? 'div' : 'input'
    assert.match(html, new RegExp('<' + part + '[^>]+aria-label="시작"'))
    assert.match(html, new RegExp('<' + part + '[^>]+aria-label="종료"'))
  }
})
