import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createChartController } from '@sectile/chart/controller'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { BoxPlotChart, CandlestickChart, HistogramChart, LineChart, PieChart, TemporalProvider } from '@sectile/opus'
import { createSharedChartTooltip, resolveChartTooltip } from '../dist/components/chart/chart-tooltip.js'

const day = Date.UTC(2024, 0, 5)

// Renders each chart on the server and reads the accessible label of its first datum.
async function chartLabels(wrap) {
  const labels = {}
  async function read(name, component, props, id) {
    let label
    const app = createSSRApp({ render: () => wrap(() => h(component, { label: 'Chart', ...props })) })
    app.mixin({
      created() {
        label ??= this.$props?.datumLabel ?? this.$props?.dom?.getAccessibleDatumLabel
      },
    })
    await renderToString(app)
    labels[name] = label(id)
  }
  await read('boxPlot', BoxPlotChart, { data: [{ category: 'A', summary: [1000.5, 2000.5, 3000.5, 4000.5, 5000.5] }] }, 0)
  await read('pie', PieChart, { data: [{ label: 'A', value: 1234.5 }] }, 0)
  await read('histogram', HistogramChart, { data: [1000.5, 3000.5] }, 1000)
  await read('candlestick', CandlestickChart, { data: [{ date: day, open: 1000.5, high: 3000.5, low: 900.5, close: 2000.5 }] }, day)
  await read('line', LineChart, {
    data: [{ x: new Date(day), y: 1234.5 }], x: { field: 'x', scale: 'temporal' }, series: [{ field: 'y', label: 'Y' }],
  }, '["y",0]')
  return labels
}

// A line vertex is titled by its date and described by its value.
function tooltipTexts(text) {
  const controller = createChartController({ definition: {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'temporal', field: 'when' },
      { id: 'y', orientation: 'y', scale: 'linear', field: 'amount' },
    ] },
    layers: [{ id: 'sales', kind: 'line', label: 'Sales', xAxis: 'x', yAxis: 'y', data: [{ id: 'a', when: day, amount: 1234.5 }, { id: 'b', when: day + 7 * 86_400_000, amount: 2 }] }],
  } })
  try {
    const result = controller.project({ viewport: { width: 400, height: 260 } })
    assert.ok(result.ok)
    const scope = { controller, projection: result.value, definition: controller.getDefinition() }
    const { datum } = resolveChartTooltip(scope, 'a', undefined, undefined, undefined, text)
    const group = createSharedChartTooltip(scope, undefined, text).byId.get('a').datum
    return { description: datum.description, title: datum.title, groupTitle: group.title }
  } finally {
    controller.dispose()
  }
}

function observe(wrap, text) {
  return chartLabels(wrap).then(labels => ({ labels, tooltip: tooltipTexts(text) }))
}

function expectedLabels(locale, timeZone = 'UTC') {
  const number = new Intl.NumberFormat(locale)
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 })
  const rounded = new Intl.NumberFormat(locale, { maximumSignificantDigits: 6 })
  const exact = new Intl.NumberFormat(locale, { maximumSignificantDigits: 12 })
  const rowDate = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone })
  return {
    boxPlot: ['A', 1000.5, 2000.5, 3000.5, 4000.5, 5000.5].map(value => typeof value === 'number' ? number.format(value) : value).join(', '),
    pie: `A, ${number.format(1234.5)}`,
    histogram: `${exact.format(1000)}–${exact.format(2000)}, ${number.format(1)}`,
    candlestick: [
      new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone }).format(day),
      ...[['Open', 1000.5], ['High', 3000.5], ['Low', 900.5], ['Close', 2000.5]].map(([name, value]) => `${name} ${decimal.format(value)}`),
    ].join(', '),
    line: `${new Intl.DateTimeFormat(locale, { timeZone }).format(day)}, Y ${number.format(1234.5)}`,
    tooltipDay: new Intl.DateTimeFormat(locale, { month: 'numeric', day: 'numeric', timeZone }).format(day),
    rowDate: rowDate.format(day),
    rounded: rounded.format(1234.5),
  }
}

const probe = process.env['CHART_LOCALE_PROBE'] === '1'
if (probe) {
  // The child process runs with a host locale that differs from the app's: no provider is mounted.
  console.log(JSON.stringify(await observe(render => render())))
} else {
  test('chart text without a provider is English whatever the host default locale is', () => {
    const output = execFileSync(process.execPath, [fileURLToPath(import.meta.url)], {
      encoding: 'utf8',
      env: { ...process.env, LC_ALL: 'de_DE.UTF-8', LANG: 'de_DE.UTF-8', LANGUAGE: 'de_DE', CHART_LOCALE_PROBE: '1' },
    })
    const { labels, tooltip } = JSON.parse(output.trim().split('\n').at(-1))
    const english = expectedLabels('en-US')
    assert.deepEqual(labels, {
      boxPlot: english.boxPlot, pie: english.pie, histogram: english.histogram, candlestick: english.candlestick, line: english.line,
    })
    assert.equal(tooltip.description, english.rounded)
    assert.equal(tooltip.groupTitle, tooltip.title)
    assert.match(tooltip.title, /^\d+\/\d+$/)
    // The host's German separators must not leak into the server's text.
    assert.equal(new Intl.NumberFormat('de-DE').format(1234.5), '1.234,5')
    assert.ok(!JSON.stringify(labels).includes('1.234,5'))
  })

  test('chart text follows the temporal provider locale', async () => {
    const wrap = render => h(TemporalProvider, { formatting: { locale: 'de-DE' } }, { default: render })
    const { createChartFormats } = await import('../dist/components/chart/chart-format.js')
    const { labels, tooltip } = await observe(wrap, { messages: { median: value => value, runningTotal: value => value }, formats: createChartFormats({ locale: 'de-DE', timeZone: 'UTC' }) })
    const german = expectedLabels('de-DE')
    assert.deepEqual(labels, {
      boxPlot: german.boxPlot, pie: german.pie, histogram: german.histogram, candlestick: german.candlestick, line: german.line,
    })
    assert.equal(tooltip.description, german.rounded)
    assert.equal(german.rounded, '1.234,5')
  })

  test('chart dates and axis labels follow the temporal provider time zone', async () => {
    const formatting = { locale: 'en-US', timeZone: 'America/Los_Angeles' }
    const wrap = render => h(TemporalProvider, { formatting }, { default: render })
    const { createChartFormats } = await import('../dist/components/chart/chart-format.js')
    const { labels, tooltip } = await observe(wrap, { messages: { median: value => value, runningTotal: value => value }, formats: createChartFormats(formatting) })
    const zoned = expectedLabels('en-US', formatting.timeZone)
    // The instant is 2024-01-05T00:00Z, so the same civil day as the axis labels is the 4th in Los Angeles.
    assert.equal(zoned.tooltipDay, '1/4')
    assert.equal(tooltip.title, zoned.tooltipDay)
    assert.equal(tooltip.groupTitle, zoned.tooltipDay)
    assert.equal(labels.candlestick, zoned.candlestick)
    assert.equal(labels.line, zoned.line)
  })
}
