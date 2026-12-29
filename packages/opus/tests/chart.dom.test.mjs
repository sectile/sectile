import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/chart' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLCanvasElement: window.HTMLCanvasElement, HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement,
  Event: window.Event, PointerEvent: window.PointerEvent, MouseEvent: window.MouseEvent, KeyboardEvent: window.KeyboardEvent,
  WheelEvent: window.WheelEvent, FocusEvent: window.FocusEvent, MutationObserver: window.MutationObserver,
  ResizeObserver: window.ResizeObserver, getComputedStyle: window.getComputedStyle.bind(window),
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
window.HTMLElement.prototype.getBoundingClientRect = () => ({
  x: 0, y: 0, left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300, toJSON() {},
})
// Reduced motion, so that a chart is painted as it ends up.
const reducedMotion = { matches: true, addEventListener() {}, removeEventListener() {} }
window.matchMedia = () => reducedMotion
// happy-dom never reports an intersection, and a chart out of sight is not painted.
window.IntersectionObserver = undefined
// A canvas that keeps the bars of its last painting and every text it has written.
const painted = []
const texts = []
const noop = () => {}
const context = new Proxy({}, {
  get(target, key) {
    if (key in target) return target[key]
    if (key === 'canvas') return { width: 400, height: 300, clientHeight: 300 }
    if (key === 'measureText') return text => ({ width: text.length * 6 })
    if (key === 'createLinearGradient') return () => ({ addColorStop: noop })
    if (key === 'clearRect') return () => { painted.length = 0 }
    if (key === 'fillText') return text => { texts.push(text) }
    if (key === 'roundRect' || key === 'rect') return (x, y, width, height) => { painted.push({ x, y, width, height }) }
    return noop
  },
})
window.HTMLCanvasElement.prototype.getContext = () => context
globalThis.Path2D = class {
  rect() {} moveTo() {} lineTo() {} closePath() {} addPath() {} arc() {} roundRect() {}
}

const { createApp, h, nextTick, shallowRef } = await import('vue')
const { hitTestChartProjection } = await import('@sectile/chart/query')
const {
  BandChart, BarChart, BoxPlotChart, CandlestickChart, Chart, ChartBar, ChartCartesian, ChartPlot, ChartRenderer, ChartXAxis, ChartYAxis, ComboChart,
  HeatmapChart, HierarchyChart, HistogramChart, IntervalChart, LineChart, PieChart, RadarChart, SankeyChart, ScatterChart, WaterfallChart,
} = await import('@sectile/opus')

async function mount(t, component, given, slots, expected = 0) {
  const container = document.createElement('div')
  document.body.append(container)
  const props = shallowRef({ label: 'Chart', ...given })
  const app = createApp({ render: () => h(component, props.value, slots) })
  const errors = []
  app.config.errorHandler = error => errors.push(error)
  app.mount(container)
  t.after(() => { app.unmount(); container.remove(); assert.equal(errors.length, expected, String(errors)) })
  const settle = async () => {
    for (let turn = 0; turn < 3; turn++) {
      await nextTick()
      await new Promise(resolve => setTimeout(resolve, 20))
    }
  }
  await settle()
  return {
    container, errors,
    options: () => container.querySelectorAll('[role="option"]').length,
    async set(next) { props.value = { ...props.value, ...next }; await settle() },
  }
}

test('charts take rows that arrive later and rows that all go away', async t => {
  const day = 86_400_000
  const charts = [
    [BarChart, { category: 'c', series: [{ field: 'v' }] }, [{ id: 1, c: 'A', v: 3 }, { id: 2, c: 'B', v: 5 }]],
    [ComboChart, { x: { field: 'c' }, series: [{ field: 'v', kind: 'bar' }, { field: 'w', kind: 'line' }] }, [{ id: 1, c: 'A', v: 3, w: 1 }, { id: 2, c: 'B', v: 5, w: 2 }]],
    [LineChart, { x: { field: 'x' }, series: [{ field: 'v' }] },[{ id: 1, x: 1, v: 3 }, { id: 2, x: 2, v: 5 }]],
    [LineChart, { x: { field: 'x', scale: 'categorical' }, series: [{ field: 'v' }] }, [{ id: 1, x: 'A', v: 3 }, { id: 2, x: 'B', v: 5 }]],
    [ScatterChart, {}, [{ id: 1, x: 1, y: 2 }, { id: 2, x: 2, y: 3 }]],
    [HistogramChart, {}, [1, 2, 3, 4]],
    [BoxPlotChart, {}, [{ id: 1, category: 'A', summary: [1, 2, 3, 4, 5] }]],
    [IntervalChart, {}, [{ id: 1, lane: 'A', start: 0, end: day }]],
    [WaterfallChart, {}, [{ id: 1, category: 'A', role: 'change', delta: 3 }]],
    [HeatmapChart, {}, [{ id: 1, x: 'a', y: 'r', value: 3 }]],
    [CandlestickChart, {}, [{ date: day, open: 1, high: 3, low: 0, close: 2 }]],
    [BandChart, {}, [{ id: 1, x: 1, lower: 1, upper: 3 }, { id: 2, x: 2, lower: 1, upper: 3 }]],
    [PieChart, {}, [{ id: 1, label: 'a', value: 3 }]],
  ]
  await Promise.all(charts.map(async ([component, props, data], index) => {
    const name = `${index} ${component.__name ?? component.name}`
    const full = await mount(t, component, { ...props, data })
    const count = full.options()
    assert.ok(count > 0, `${name}: shows its rows`)
    const late = await mount(t, component, { ...props, data: [] })
    assert.equal(late.options(), 0, `${name}: opens without rows`)
    await late.set({ data })
    assert.equal(late.options(), count, `${name}: takes the rows that arrive`)
    await full.set({ data: [] })
    assert.equal(full.options(), 0, `${name}: gives up its rows`)
  }))
})

test('a chart of each kind paints every mark it can have', async t => {
  // A chart brings the painters of its own marks alone, and painting a mark without one is an error that `mount` reports.
  const spokes = ['a', 'b', 'c'].map(id => ({ id, label: id }))
  const nodes = [{ id: 'root', parentID: null, label: 'root' }, { id: 'group', parentID: 'root', label: 'group' },
    { id: 'leaf', parentID: 'group', label: 'leaf', weight: 2 }, { id: 'other', parentID: 'root', label: 'other', weight: 1 }]
  // The value between two gaps has no line to be on.
  const rows = [3, null, 5, null, 4, 6].map((v, id) => ({ id, x: id, c: `c${id}`, v, w: id, s: id + 1 }))
  const day = 86_400_000
  const charts = [
    [LineChart, { x: { field: 'x' }, series: [{ field: 'v' }] }, rows],
    [LineChart, { x: { field: 'x' }, series: [{ field: 'v' }], interpolation: 'step-after', styles: { point: { visible: true }, area: { fill: 'red' } } }, rows],
    [BarChart, { category: 'c', series: [{ field: 'v' }, { field: 'w' }], placement: 'stacked' }, rows],
    [ComboChart, { x: { field: 'c' }, series: [{ field: 'w', kind: 'bar' }, { field: 'v', kind: 'line' }, { field: 's', kind: 'scatter' }] }, rows],
    [ScatterChart, { y: { field: 'w' }, size: { field: 's', maximumRadius: 9 } }, rows],
    [ScatterChart, { y: { field: 'w' }, density: true }, rows],
    [BandChart, { lower: 'w', upper: 's' }, rows],
    [HistogramChart, {}, [1, 2, 2, 3, 9]],
    [BoxPlotChart, {}, [{ id: 1, category: 'A', summary: [1, 2, 3, 4, 5] }]],
    [CandlestickChart, {}, [{ date: day, open: 1, high: 3, low: 0, close: 2 }, { date: 2 * day, open: 2, high: 3, low: 0, close: 1 }]],
    [IntervalChart, {}, [{ id: 1, lane: 'A', start: 0, end: day }]],
    [WaterfallChart, {}, [{ id: 1, category: 'A', role: 'change', delta: 3 }, { id: 2, category: 'All', role: 'total' }]],
    [HeatmapChart, {}, [{ id: 1, x: 'a', y: 'r', value: 3 }]],
    [PieChart, { innerRadius: 0.5 }, [{ id: 1, label: 'a', value: 3 }]],
    [HierarchyChart, {}, nodes],
    [HierarchyChart, { layout: 'sunburst' }, nodes],
    [SankeyChart, {}, { stages: ['from', 'to'].map(id => ({ id: `${id} stage`, nodes: [{ id, label: id }] })), links: [{ id: 'link', source: 'from', target: 'to', weight: 2 }] }],
    [RadarChart, {}, { domain: { kind: 'numeric', minimum: 0, maximum: 5 }, spokes, series: [{ id: 's', fill: true, values: spokes.map(({ id }, index) => ({ id: index, spokeID: id, value: index })) }] }],
  ]
  for (const [index, [component, props, data]] of charts.entries()) {
    const chart = await mount(t, component, { ...props, data })
    assert.ok(chart.options() > 0, `${index} ${component.__name}`)
    assert.deepEqual(chart.errors, [], `${index} ${component.__name}`)
  }
})

test('the tooltip and the motion of updates come to the charts that use them once these have appeared', async t => {
  const chart = await mount(t, BarChart, { category: 'c', series: [{ field: 'v' }], data: [{ id: 1, c: 'A', v: 20 }],
    valueAxis: { domain: { kind: 'numeric', minimum: 0, maximum: 100 } } })
  const tooltips = () => document.querySelectorAll('.opus-chart-tooltip').length
  assert.equal(tooltips(), 0)
  await chart.set({ tooltip: true })
  assert.equal(tooltips(), 1)
  await chart.set({ tooltip: false })
  assert.equal(tooltips(), 0)

  // happy-dom does not hand the tokens of a theme down to a canvas.
  const { getComputedStyle } = globalThis
  globalThis.getComputedStyle = element => ({
    fontSize: '12px', fontWeight: '400', fontFamily: 'sans-serif', direction: 'ltr',
    getPropertyValue: name => name.startsWith('--opus-motion') || name.endsWith('-duration') ? '5s' : getComputedStyle(element).getPropertyValue(name),
  })
  reducedMotion.matches = false
  t.after(() => {
    globalThis.getComputedStyle = getComputedStyle
    reducedMotion.matches = true
  })
  const height = () => Math.max(...painted.map(bar => bar.y > 0 && bar.width < 390 ? bar.height : 0))
  const moving = await mount(t, BarChart, { category: 'c', series: [{ field: 'v' }], data: [{ id: 1, c: 'A', v: 20 }],
    valueAxis: { domain: { kind: 'numeric', minimum: 0, maximum: 100 } }, animate: { update: true } })
  const before = height()
  await moving.set({ data: [{ id: 1, c: 'A', v: 80 }] })
  const between = height()
  assert.ok(between > before && between < before * 4, `${between} is on the way from ${before} to ${before * 4}`)
})

test('every chart tells its listener, or Vue, about data it refuses and keeps showing the data before', async t => {
  const spokes = ['a', 'b', 'c'].map(id => ({ id, label: id }))
  const radar = count => ({
    domain: { kind: 'numeric', minimum: 0, maximum: 5 }, spokes: spokes.slice(0, count),
    series: [{ id: 's', values: spokes.slice(0, count).map(({ id }, index) => ({ id: index, spokeID: id, value: index })) }],
  })
  const flow = value => ({
    stages: ['from', 'to'].map(id => ({ id: `${id} stage`, nodes: [{ id, label: id }] })),
    links: [{ id: 'link', source: 'from', target: 'to', weight: value }],
  })
  const charts = [
    [PieChart, [{ id: 1, label: 'a', value: 3 }], [{ id: 1, label: 'a', value: -1 }]],
    [RadarChart, radar(3), radar(1)],
    [SankeyChart, flow(2), flow(-1)],
    [HierarchyChart, [{ id: 1, label: 'root', weight: 2 }], [{ id: 1, label: 'root', weight: 2 }, { id: 2, parentID: 9, label: 'lost', weight: 1 }]],
  ]
  await Promise.all(charts.map(async ([component, data, refused]) => {
    const name = component.__name
    const heard = []
    const chart = await mount(t, component, { data, class: 'mine', onError: error => heard.push(error) })
    const count = chart.options()
    assert.ok(count > 0, name)
    assert.ok(chart.container.querySelector('.mine canvas'), `${name}: the class reaches the chart`)
    await chart.set({ data: refused })
    assert.equal(heard.length, 1, name)
    assert.match(heard[0].message, /^chart-/, name)
    assert.equal(chart.options(), count, `${name}: keeps the data before`)
    const silent = await mount(t, component, { data: refused }, undefined, 1)
    assert.match(silent.errors[0].message, /./, name)
    await silent.set({ data })
    assert.equal(silent.options(), count, `${name}: opens once the data is right`)
  }))
})

test('a histogram shows every value whatever the width of its bins', async t => {
  const cases = [
    { data: [1, 2, 3, 4] },
    { data: [31, 34, 35, 38, 41, 44, 52, 53, 61] },
    { data: [1, 2, 3, 4], binWidth: 0.5 },
    { data: [0.1, 0.4, 0.9, 1.2], binWidth: 0.25 },
    { data: [-0.3, -0.1, 0.2], binWidth: 0.1 },
    { data: [7] },
  ]
  await Promise.all(cases.map(async props => {
    const { container, options } = await mount(t, HistogramChart, props)
    assert.ok(options() > 0, JSON.stringify(props))
    const labels = Array.from(container.querySelectorAll('[role="option"]'), option => option.getAttribute('aria-label') ?? option.textContent)
    assert.equal(labels.reduce((sum, label) => sum + Number(label.split(', ').at(-1)), 0), props.data.length, labels.join(' | '))
  }))
})

test('new data does not paint the chart before it with the names of the new data', async t => {
  // The bin of the last value leaves, and only its own data knows its range.
  const chart = await mount(t, HistogramChart, { data: [45, 55, 65], binWidth: 10, animate: { update: true } })
  assert.ok(texts.includes('60–70'), texts.join())
  texts.length = 0
  await chart.set({ data: [45, 55], animate: { update: true } })
  assert.ok(texts.includes('50–60'), texts.join())
  assert.ok(!texts.includes('60'), texts.join())
})

test('the legend of a heatmap shows the values of the data', async t => {
  const data = [{ id: 1, x: 'a', y: 'r', value: 4.2 }, { id: 2, x: 'b', y: 'r', value: 0.1 }, { id: 3, x: 'c', y: 'r', value: 1_234_567.89 }]
  // Nothing is drawn on the server or in a closed dialog, and the legend has the values already.
  const { renderToString } = await import('vue/server-renderer')
  const [legend] = (await renderToString(h(HeatmapChart, { label: 'Chart', data }))).match(/<div class="opus-chart-scale-legend".*?<\/div>/su)
  assert.deepEqual([...legend.matchAll(/<span>([\d.,]+)<\/span>/gu)].map(([, end]) => end), ['0.1', '1,234,567.89'])
  const { container, set } = await mount(t, HeatmapChart, { data })
  const ends = () => Array.from(container.querySelectorAll('.opus-chart-scale-legend > span:not([aria-hidden])')).slice(1).map(end => end.textContent)
  assert.deepEqual(ends(), ['0.1', '1,234,567.89'])
  // Reduced cells are drawn with single precision, whose stray digits stay out of the legend.
  await set({ data: [{ id: 1, x: 'a', y: 'r', value: 0.1 }, { id: 2, x: 'b', y: 'r', value: 0.3 }], reduction: 'mean' })
  assert.deepEqual(ends(), ['0.1', '0.3'])
})

test('candles stand one step apart whatever days lie between them, or as far apart as their dates', async t => {
  // The candles of Friday and of Monday to Thursday, the last of them after a holiday.
  const candles = dates => dates.map(at => ({ date: Date.UTC(2026, 8, 4 + at), open: 4, high: 8, low: 2, close: 6 }))
  const styles = { candle: { widthRatio: 0.5, maxWidth: 1_000 } }
  const { set, options } = await mount(t, CandlestickChart, { data: candles([0, 3, 4, 5, 7]), styles })
  const read = () => {
    const bodies = painted.filter(({ height }) => height > 0).toSorted((first, second) => first.x - second.x)
    const centers = bodies.map(({ x, width }) => x + width / 2)
    const near = value => Math.round(value * 10) / 10
    return { steps: centers.slice(1).map((center, index) => near(center - centers[index])), widths: [...new Set(bodies.map(({ width }) => near(width)))] }
  }
  const even = read()
  assert.equal(new Set(even.steps).size, 1, even.steps.join())
  assert.equal(even.widths.length, 1)
  assert.equal(even.widths[0], even.steps[0] / 2)
  // Another candle and the end of the oldest one change no distance, on whichever weekday the window begins and ends.
  for (const dates of [[3, 4, 5, 7, 10], [4, 5, 7, 10, 11]]) {
    await set({ data: candles(dates) })
    assert.deepEqual(read(), even)
  }
  // A range of dates shows the candles in it, one step apart as well.
  await set({ xAxis: { domain: { kind: 'temporal', minimum: Date.UTC(2026, 8, 7), maximum: new Date(Date.UTC(2026, 8, 14)) } }, data: candles([0, 3, 4, 5, 7, 10, 11]) })
  assert.equal(options(), 5)
  assert.deepEqual(read(), even)

  // As far apart as their dates, a weekend takes the room of two more days, and the ends keep the room of one.
  const time = async dates => { await set({ spacing: 'time', xAxis: undefined, data: candles(dates) }); return read() }
  const [first, second] = [await time([0, 3, 4, 5, 6]), await time([3, 4, 5, 6, 7])]
  assert.deepEqual(first.steps.map(step => Math.round(step / first.steps[1] * 10) / 10), [3, 1, 1, 1])
  assert.ok(Math.abs(first.widths[0] - first.steps[1] / 2) < 0.2)
  assert.equal(first.widths.length, 1)
  assert.equal(new Set(second.steps).size, 1)
  // Seven days of room before and five after, in the same plot.
  assert.ok(Math.abs(first.steps[1] * 7 - second.steps[0] * 5) < 1, `${first.steps} ${second.steps}`)
})

test('a pointer finds a bar exactly where it is painted', async t => {
  let scope
  const data = [{ c: 'A', v: 30, w: 50 }, { c: 'B', v: 40, w: 20 }]
  const series = ['v', 'w']
  const chart = await mount(t, Chart, {}, {
    default: current => {
      scope = current
      return [
        h(ChartCartesian, null, () => [
          h(ChartXAxis, { id: 'x', field: 'c', scale: 'categorical' }),
          h(ChartYAxis, { id: 'y', scale: 'linear' }),
          ...series.map(field => h(ChartBar, {
            id: field, data, xAxis: 'x', yAxis: 'y', placement: 'grouped',
            getId: row => `${field}${row.c}`, getX: row => row.c, getY: row => row[field],
          })),
        ]),
        h(ChartPlot, null, () => h(ChartRenderer)),
      ]
    },
  })
  const placed = () => scope.projection.batches.flatMap(batch => Array.from({ length: batch.rectangles.length / 4 }, (_, index) => ({
    id: scope.projection.identities[batch.identityIndices[index]],
    x: batch.rectangles[index * 4], y: batch.rectangles[index * 4 + 1],
    width: batch.rectangles[index * 4 + 2], height: batch.rectangles[index * 4 + 3],
  })))
  const near = (first, second) => Math.abs(first - second) < 0.01
  for (const styles of [undefined, { bar: { widthRatio: 0.4 } }, { bar: { maxWidth: 12 } }]) {
    await chart.set({ styles })
    const bars = placed()
    assert.equal(bars.length, 4)
    for (const bar of bars) {
      assert.ok(painted.some(mark => near(mark.x, bar.x) && near(mark.width, bar.width) && near(mark.height, bar.height)),
        `${JSON.stringify(bar)} is not among ${JSON.stringify(painted)}`)
      const at = x => hitTestChartProjection(scope.projection, { x, y: bar.y + bar.height / 2, radius: 0 }).map(hit => hit.id)
      assert.deepEqual(at(bar.x + 1), [bar.id])
      assert.deepEqual(at(bar.x + bar.width - 1), [bar.id])    }
  }
})
