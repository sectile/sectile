import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { bundleFixture, bundleUnusedModules, deriveFixtures, fixtureSource } from './consumer-bundles/bundle.mjs'
import {
  selectFixtureShard,
  validateBaseline,
  validateCurrentResults,
  validateGranularClosures,
  validateUnusedModules,
} from './consumer-bundles/check.mjs'

test('intentional uncovered public subpath changes fixture coverage', () => {
  const fragments = [{ package: 'core', surfaces: [{
    subpath: './new', platform: 'browser', runtimeExports: ['newValue'], fixtureModes: ['side-effect'],
  }] }]
  assert.deepEqual(deriveFixtures(fragments).map(({ id }) => id), ['core:./new:side-effect'])
})

test('Vue Temporal picker fixtures select the principal root component', () => {
  const fragments = [{ package: 'vue', surfaces: [{
    subpath: './temporal/year-picker', platform: 'browser', runtimeExports: ['YearPickerCell', 'YearPickerRoot'], fixtureModes: ['named'],
  }] }]
  assert.equal(deriveFixtures(fragments)[0].exportName, 'YearPickerRoot')
  const [surface] = fragments[0].surfaces
  const field = (runtimeExports) => deriveFixtures([{ package: 'vue', surfaces: [{ ...surface, subpath: './temporal/date-range-field', runtimeExports }] }])[0].exportName
  assert.equal(field(['DateRangeFieldEndInput', 'DateRangeFieldRoot']), 'DateRangeFieldRoot')
  assert.equal(field(['DateRangeField', 'useOther']), 'DateRangeField')
  assert.throws(() => field(['DateRangeFieldEndInput']), /principal root export missing/u)
})

test('a named fixture imports one export or a list of them', () => {
  const named = { id: 'dom:./popover:named', mode: 'named', source: '@sectile/dom/popover' }
  assert.equal(fixtureSource({ ...named, exportName: 'createPopover' }),
    'import { createPopover as value } from "@sectile/dom/popover"; globalThis.__sectileBundleSink = value;')
  assert.equal(fixtureSource({ ...named, exportName: ['createPopover', 'createPopoverHover'] }),
    'import { createPopover as value, createPopoverHover as value1 } from "@sectile/dom/popover"; globalThis.__sectileBundleSink = [value, value1];')
  assert.match(fixtureSource({ ...named, exportName: 'default' }), /^import \{ default as value \}/u)
  assert.throws(() => fixtureSource({ ...named, exportName: [] }), /named fixture export required/u)
})

test('intentional side-effect and unrelated root closure regressions fail', () => {
  const fixtures = [
    { id: 'core:./sequence:side-effect', mode: 'side-effect' },
    { id: 'core:./sequence:named', mode: 'named' },
    { id: 'core:./sequence:root-named', mode: 'root-named', pair: 'core:./sequence:named' },
  ]
  const sideEffect = fixtureResult('core:./sequence:side-effect', 'side-effect', ['@sectile/core/dist/sequence.js'], 1)
  const direct = fixtureResult('core:./sequence:named', 'named', ['@sectile/core/dist/sequence.js'], 10)
  const matchingRoot = fixtureResult('core:./sequence:root-named', 'root-named', ['@sectile/core/dist/sequence.js'], 10)
  assert.throws(() => validateCurrentResults(fixtures, resultsFor(sideEffect, direct, matchingRoot)), /did not erase/u)
  const root = fixtureResult('core:./sequence:root-named', 'root-named', [
    '@sectile/core/dist/sequence.js', '@sectile/core/dist/tree.js',
  ], 20)
  assert.throws(() => validateCurrentResults(fixtures, resultsFor(
    fixtureResult('core:./sequence:side-effect', 'side-effect', [], 0), direct, root,
  )), /root named closure differs/u)
})

test('intentional byte and dependency regressions fail the baseline', () => {
  const before = fixtureResult('core:./sequence:named', 'named', ['sequence'], 100, [])
  const baseline = { schemaVersion: 1, fixtures: [{ id: before.id }], results: [before] }
  const bytes = { schemaVersion: 1, fixtures: baseline.fixtures, results: [{ ...before, raw: 200 }] }
  assert.throws(() => validateBaseline(baseline, bytes), /exceeds/u)
  const dependency = {
    schemaVersion: 1,
    fixtures: baseline.fixtures,
    results: [{ ...before, dependencies: ['unexpected'] }],
  }
  assert.throws(() => validateBaseline(baseline, dependency), /dependency closure expanded/u)
  const laterPart = (raw) => ({ raw, gzip: raw, brotli: raw, modules: [] })
  const withLater = (raw) => ({ schemaVersion: 1, fixtures: baseline.fixtures, results: [{ ...before, later: laterPart(raw) }] })
  assert.throws(() => validateBaseline(baseline, withLater(1)), /later raw 1 exceeds 0/u)
  assert.doesNotThrow(() => validateBaseline(withLater(1000), withLater(1000)))
  assert.doesNotThrow(() => validateBaseline(withLater(1000), baseline))
  assert.throws(() => validateBaseline(withLater(1000), withLater(1100)), /later raw 1100 exceeds 1066/u)
})

test('a chart of one kind fails with the code of another, or with its tooltip or motion at once', () => {
  const layer = (owner, kind) => `@sectile/chart/dist/internal/${owner}/kinds/${kind}.${owner === 'definition' ? 'rules' : 'projector'}.js`
  const painter = (name) => `@sectile/opus/dist/components/chart/painters/${name}.js`
  const planner = '@sectile/chart/dist/internal/motion/motion-planner.js'
  const tooltip = '@sectile/opus/dist/components/chart/chart-tooltip.js'
  const line = {
    ...fixtureResult('opus:./chart:named:LineChart', 'named', [
      ...['definition', 'projection'].map((owner) => layer(owner, 'line')),
      ...['lines', 'plot-guides', 'points'].map(painter),
    ], 100),
    exportName: ['LineChart'],
    later: { raw: 10, gzip: 10, brotli: 10, modules: [planner, tooltip] },
  }
  const having = (...modules) => [{ ...line, modules: [...line.modules, ...modules] }]
  assert.doesNotThrow(() => validateGranularClosures([line]))
  assert.throws(() => validateGranularClosures(having(layer('definition', 'pie'))), /the definition of a layer that this chart does not have/u)
  assert.throws(() => validateGranularClosures(having(layer('projection', 'pie'))), /the projection of a layer that this chart does not have/u)
  assert.throws(() => validateGranularClosures(having(painter('arcs'))), /painters of marks that this chart does not have/u)
  assert.throws(() => validateGranularClosures(having('@sectile/chart/dist/radar.js')), /a layout that this chart does not have/u)
  for (const module of [planner, tooltip]) {
    assert.throws(() => validateGranularClosures(having(module)), /loads its tooltip or its motion at once/u)
  }
  assert.throws(() => validateGranularClosures(having('@sectile/dom/dist/internal/chart/renderers/webgl2.js')), /a renderer or a navigation that it never uses/u)
  assert.throws(() => validateGranularClosures([{ ...line, later: undefined }]), /has no tooltip to fetch/u)
  assert.throws(() => validateGranularClosures([{ ...line, exportName: ['FunnelChart'] }]), /state what this chart draws/u)

  const composed = fixtureResult('chart:./controller:named:composeChartController', 'named', [layer('definition', 'line')], 100)
  assert.throws(() => validateGranularClosures([composed]), /the definition of a layer that this chart does not have/u)
  const painted = fixtureResult('vue:./chart:named:ChartRoot+ChartLine+ChartSurface', 'named', [
    layer('definition', 'line'), layer('projection', 'line'), '@sectile/dom/dist/internal/chart/renderers/canvas2d.js',
  ], 100)
  assert.throws(() => validateGranularClosures([painted]), /a renderer or a navigation that it never uses/u)
  assert.doesNotThrow(() => validateGranularClosures([{ ...painted, modules: painted.modules.slice(0, 2) }]))
})

test('a component that loads reordering at once, or that has none to load, fails', () => {
  const reorder = '@sectile/dom/dist/reorder.js'
  const drag = '@sectile/dom/dist/tabular/bindings/column-drag.js'
  const later = { raw: 10, gzip: 10, brotli: 10, modules: [reorder] }
  for (const id of ['opus:./navigation:named:Tabs', 'opus:./tags-input:named:TagsInput', 'opus:./tabular:named', 'opus:./tabular:named:DataTable', 'dom:./tabular:named', 'vue:./data-table:named']) {
    const check = (modules, part = later) => () => validateGranularClosures([{ ...fixtureResult(id, 'named', modules, 1), later: part }])
    assert.doesNotThrow(check(['@sectile/dom/dist/tabular/bindings/column-reorder.js', '@sectile/dom/dist/internal/reorder-shortcuts.js']))
    for (const module of [reorder, drag, '@sectile/vue/dist/reorder.js', '@sectile/opus/dist/components/reorder/reorder-item.js']) {
      assert.throws(check([module]), /loads reordering at once/u)
    }
    assert.throws(check([], null), /has no reordering to fetch/u)
  }
})

test('a component that brings the code of another one of its file fails, at once or later', () => {
  for (const [id, module] of [
    ['opus:./hierarchical:named:TreeView', '@sectile/vue/dist/checkbox-tree.js'],
    ['opus:./navigation:named:Stepper', '@sectile/dom/dist/reorder.js'],
    ['opus:./navigation:named:Stepper', '@sectile/opus/dist/components/navigation/TabStrip2.vue.js'],
    ['opus:./virtual:named:VirtualList', '@sectile/virtual/dist/layout/masonry/masonry-layout.js'],
  ]) {
    const own = fixtureResult(id, 'named', ['@sectile/vue/dist/tree-view.js'], 1)
    assert.doesNotThrow(() => validateGranularClosures([own]))
    assert.throws(() => validateGranularClosures([{ ...own, modules: [module] }]), /brings the code of another component/u)
    assert.throws(() => validateGranularClosures([{ ...own, later: { modules: [module] } }]), /brings the code of another component/u)
  }
})

test('esbuild may load more at once with a direct import that has later files, but never with one from the root', () => {
  const fixtures = [
    { id: 'opus:./tabular:named', mode: 'other' },
    { id: 'opus:./tabular:root-named', mode: 'root-named', pair: 'opus:./tabular:named' },
  ]
  const [shared, table, menu] = ['core/dist/shared', 'vue/dist/data-table', 'vue/dist/menu'].map((path) => `@sectile/${path}.js`)
  const result = (bundler, id, modules, later) => ({ ...fixtureResult(id, 'other', modules, 1), bundler, ...(later === undefined ? {} : { later: { modules: later } }) })
  const check = (esbuildRoot, viteRoot) => () => validateCurrentResults(fixtures, [
    result('esbuild', fixtures[0].id, [shared, table], [shared]), result('esbuild', fixtures[1].id, esbuildRoot),
    result('vite', fixtures[0].id, [table], [shared]), result('vite', fixtures[1].id, viteRoot, [shared]),
  ])
  assert.doesNotThrow(check([table], [table]))
  assert.throws(check([menu, table], [table]), /esbuild:.+ root named closure differs/u)
  assert.throws(check([table], [shared, table]), /vite:.+ root named closure differs/u)
})

test('a package whose modules keep code that nothing uses fails with that code', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sectile-unused-'))
  const directory = join(root, 'packages/fixture/dist/parts')
  try {
    await mkdir(directory, { recursive: true })
    const values = (mark) => writeFile(join(directory, 'values.js'), `import{size}from"./size.js";import{h}from"vue";export const icon=${mark}h("svg",{width:size});\n`)
    await writeFile(join(directory, 'size.js'), 'export const size=16;\n')
    await values('/*@__PURE__*/')
    assert.equal(await bundleUnusedModules(root, 'fixture'), '')
    await values('')
    const code = await bundleUnusedModules(root, 'fixture')
    assert.match(code, /h\("svg"/u)
    assert.throws(() => validateUnusedModules('fixture', code), /keeps their code/u)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('targeted consumer bundle checks compare only selected package fixtures', () => {
  const coreFixture = { id: 'core:./sequence:named', package: 'core' }
  const chartFixture = { id: 'chart:./projection:named', package: 'chart' }
  const core = fixtureResult(coreFixture.id, 'named', ['core'], 100, [])
  const chart = fixtureResult(chartFixture.id, 'named', ['chart'], 100, [])
  const baseline = {
    schemaVersion: 1,
    fixtures: [coreFixture, chartFixture],
    results: [core, chart],
  }
  const current = {
    schemaVersion: 1,
    packages: ['chart'],
    fixtures: [chartFixture],
    results: [chart],
  }
  assert.doesNotThrow(() => validateBaseline(baseline, current))
})

test('consumer bundle shards are deterministic and keep root/direct pairs together', () => {
  const fixtures = [
    { id: 'core:./a:named', package: 'core', mode: 'named' },
    { id: 'core:./a:root-named', package: 'core', mode: 'root-named', pair: 'core:./a:named' },
    { id: 'core:./b:side-effect', package: 'core', mode: 'side-effect' },
    { id: 'core:./c:named', package: 'core', mode: 'named' },
  ]
  const first = selectFixtureShard(fixtures, { index: 1, count: 2 })
  const second = selectFixtureShard(fixtures, { index: 2, count: 2 })
  const firstIDs = new Set(first.map(({ id }) => id))
  const secondIDs = new Set(second.map(({ id }) => id))
  assert.equal(firstIDs.has('core:./a:named'), firstIDs.has('core:./a:root-named'))
  assert.equal(secondIDs.has('core:./a:named'), secondIDs.has('core:./a:root-named'))
  assert.deepEqual(
    [...first, ...second].map(({ id }) => id).sort(),
    fixtures.map(({ id }) => id).sort(),
  )
})

test('sharded baseline validation requires the exact deterministic fixture shard', () => {
  const fixtures = [
    { id: 'core:./a:named', package: 'core', mode: 'named' },
    { id: 'core:./a:root-named', package: 'core', mode: 'root-named', pair: 'core:./a:named' },
    { id: 'core:./b:side-effect', package: 'core', mode: 'side-effect' },
    { id: 'core:./c:named', package: 'core', mode: 'named' },
  ]
  const results = fixtures.map((fixture) => fixtureResult(fixture.id, fixture.mode, [], 0))
  const baseline = { schemaVersion: 1, fixtures, results }
  const shard = { index: 1, count: 2 }
  const selected = selectFixtureShard(fixtures, shard)
  const selectedIDs = new Set(selected.map(({ id }) => id))
  const current = {
    schemaVersion: 1,
    packages: ['core'],
    shard,
    fixtures: selected,
    results: results.filter(({ id }) => selectedIDs.has(id)),
  }
  assert.doesNotThrow(() => validateBaseline(baseline, current))
  assert.throws(
    () => validateBaseline(baseline, { ...current, fixtures: current.fixtures.slice(1) }),
    /consumer fixture coverage drifted/u,
  )
})

test('current public targets enforce temporal and virtual sibling isolation', async () => {
  const manifests = new Map(await Promise.all(['virtual', 'vue', 'dom'].map(async (name) => [
    name, JSON.parse(await readFile(resolve('packages', name, 'package.json'), 'utf8')),
  ])))
  const moduleFor = (name, subpath) => {
    const manifest = manifests.get(name)
    const target = manifest.exports[subpath]?.import
    assert.equal(typeof target, 'string', `${name}/${subpath}: runtime target required`)
    return `${manifest.name}/${target.slice(2)}`
  }
  const check = (id, modules) => validateGranularClosures([fixtureResult(id, 'named', modules, 1)])
  const strategies = { core: null, grid: 'track-grid-layout', list: 'linear-layout', masonry: 'masonry-layout', spatial: 'spatial-layout' }
  for (const [layout, selected] of Object.entries(strategies)) {
    const id = `vue:./virtual/${layout}:named`
    assert.doesNotThrow(() => check(id, selected === null ? [] : [moduleFor('virtual', `./${selected}`)]))
    for (const sibling of Object.values(strategies).filter((value) => value !== null && value !== selected)) {
      assert.throws(() => check(id, [moduleFor('virtual', `./${sibling}`)]), /retained sibling/u)
    }
  }
  const pickerFamilies = ['date-picker', 'month-picker', 'year-picker', 'date-range-picker', 'month-range-picker', 'year-range-picker', 'date-time-picker', 'date-time-range-picker']
  const calendar = 'vue:./temporal/calendar:named'
  assert.doesNotThrow(() => check(calendar, [moduleFor('vue', './temporal/calendar')]))
  for (const name of ['vue', 'dom']) {
    for (const family of [...pickerFamilies, 'date-field', 'time-field', 'date-time-field', 'range-calendar']) {
      assert.throws(() => check(calendar, [moduleFor(name, `./temporal/${family}`)]), /retained unrelated temporal/u)
    }
  }
  for (const selected of ['date-picker', 'month-picker', 'year-picker']) {
    const id = `vue:./temporal/${selected}:named`
    assert.doesNotThrow(() => check(id, [moduleFor('vue', `./temporal/${selected}`)]))
    for (const family of pickerFamilies.filter((value) => value !== selected)) {
      assert.throws(() => check(id, [moduleFor('vue', `./temporal/${family}`)]), /retained sibling Vue/u)
    }
    const allowedDOM = new Set([selected, ...(selected === 'date-picker' ? [] : ['date-picker'])])
    for (const family of pickerFamilies) {
      const modules = [moduleFor('dom', `./temporal/${family}`)]
      if (allowedDOM.has(family)) assert.doesNotThrow(() => check(id, modules))
      else assert.throws(() => check(id, modules), /retained sibling DOM/u)
    }
  }
})

test('base date picker factories tree-shake period capabilities in both bundlers', async () => {
  for (const [family, exportName] of [['date-picker', 'createDatePicker'], ['date-range-picker', 'createDateRangePicker']]) {
    const fixture = {
      id: `dom:./temporal/${family}:named`, package: 'dom', subpath: `./temporal/${family}`,
      source: `@sectile/dom/temporal/${family}`, exportName, mode: 'named', platform: 'browser', pair: null,
    }
    const results = await Promise.all(['esbuild', 'vite'].map((bundler) => bundleFixture(resolve('.'), fixture, bundler)))
    validateGranularClosures(results)
    assert.ok(results.every((result) => result.modules.includes(`@sectile/dom/dist/temporal/${family}.js`)))
  }
})

test('a dialog or drawer closure with the position engine fails', () => {
  const host = '@sectile/dom/dist/overlay/host/overlay-host.js'
  for (const id of ['dom:./dialog:named', 'dom:./alert-dialog:named', 'dom:./drawer:named', 'vue:./dialog:named', 'vue:./alert-dialog:named', 'vue:./drawer:named']) {
    assert.doesNotThrow(() => validateGranularClosures([fixtureResult(id, 'named', [host], 1)]))
    for (const module of ['overlay/position/engine', 'overlay/position/position.connection', 'overlay/positioned-popup', 'position']) {
      assert.throws(() => validateGranularClosures([fixtureResult(id, 'named', [host, `@sectile/dom/dist/${module}.js`], 1)]), /retained the position engine/u)
    }
  }
})

test('a tooltip closure with a modality or focus capability fails', () => {
  const host = '@sectile/dom/dist/overlay/host/overlay-host.js'
  for (const id of ['dom:./tooltip:named', 'vue:./tooltip:named']) {
    assert.doesNotThrow(() => validateGranularClosures([fixtureResult(id, 'named', [host], 1)]))
    for (const module of ['host/modality', 'host/opening-focus', 'host/focus-return', 'host/anchor-focus', 'host/dialog-capabilities', 'modal/effects']) {
      assert.throws(() => validateGranularClosures([fixtureResult(id, 'named', [host, `@sectile/dom/dist/overlay/${module}.js`], 1)]), /tooltip retained a capability/u)
    }
  }
})

test('sheet code outside a switching overlay, or its gesture without a Handle, fails', () => {
  const overlay = '@sectile/dom/dist/overlay'
  const gesture = [`${overlay}/surface-swipe.js`, `${overlay}/swipe-gesture.js`]
  const check = (id, modules) => () => validateGranularClosures([fixtureResult(id, 'named', [`${overlay}/host/overlay-host.js`, ...modules], 1)])
  for (const id of ['vue:./tooltip:named', 'vue:./combobox:named', 'vue:./tree-select:named']) {
    assert.doesNotThrow(check(id, []))
    for (const module of ['@sectile/dom/dist/placement.js', `${overlay}/host/edge-placement.js`, `${overlay}/host/edge-switch.js`, ...gesture])
      assert.throws(check(id, [module]), /retained an edge placement or its gesture/u)
    assert.throws(check(id, ['@sectile/vue/dist/overlay/sheet.js']), /retained the sheet/u)
  }
  for (const id of ['vue:./popover:named', 'vue:./select:named', 'vue:./temporal/date-picker:named']) {
    assert.doesNotThrow(check(id, [`${overlay}/host/edge-switch.js`]))
    assert.throws(check(id, gesture), /without a Handle retained the gesture/u)
  }
  assert.doesNotThrow(check('vue:./popover:named:PopoverRoot+PopoverHandle', gesture))
  assert.throws(check('vue:./popover:named:PopoverRoot+PopoverHandle', []), /did not bring the gesture/u)
})

test('a calendar that is part of the page fails with overlay code', () => {
  for (const id of ['dom:./temporal/range-calendar:named', 'vue:./temporal/range-calendar:named', 'vue:./temporal/calendar:named']) {
    assert.doesNotThrow(() => validateGranularClosures([fixtureResult(id, 'named', ['@sectile/dom/dist/temporal/internal/calendar-grid.js'], 1)]))
    for (const module of ['dom/dist/overlay/host/overlay-host', 'dom/dist/overlay/layer/manager', 'dom/dist/overlay/position/engine', 'vue/dist/overlay/overlay-root']) {
      assert.throws(() => validateGranularClosures([fixtureResult(id, 'named', [`@sectile/${module}.js`], 1)]), /calendar without a popup retained overlay code/u)
    }
  }
})

test('base date hosts exclude the period pickers, which bring their own', () => {
  for (const id of ['dom:./temporal/date-picker:named', 'dom:./temporal/date-range-picker:named', 'temporal:./calendar:named']) {
    assert.doesNotThrow(() => validateGranularClosures([fixtureResult(id, 'named', ['@sectile/temporal/dist/calendar.js'], 1)]))
    for (const module of [
      '@sectile/dom/dist/temporal/month-range-picker.js',
      '@sectile/temporal/dist/pickers/period/month-range-picker.js',
    ]) {
      const modules = [module]
      assert.throws(() => validateGranularClosures([fixtureResult(id, 'named', modules, 1)]), /base date host retained a period picker/u)
      assert.doesNotThrow(() => validateGranularClosures([fixtureResult('dom:./temporal/month-range-picker:named', 'named', modules, 1)]))
    }
  }
})

test('passive Chart tick imports exclude controller ownership while root imports retain their own closure', () => {
  const ticks = {
    ...fixtureResult('vue:./chart:named', 'named', ['@sectile/vue/dist/chart.js'], 100),
    source: '@sectile/vue/chart', exportName: 'ChartAxisTicks',
  }
  assert.doesNotThrow(() => validateGranularClosures([ticks]))
  for (const module of ['@sectile/chart/dist/controller.js', '@sectile/dom/dist/internal/chart/renderers/webgl2.js']) {
    const expanded = { ...ticks, modules: [...ticks.modules, module] }
    assert.throws(() => validateGranularClosures([expanded]), /passive Chart ticks retained/u)
    assert.doesNotThrow(() => validateGranularClosures([{ ...expanded, exportName: 'ChartRoot' }]))
  }
})

function fixtureResult(id, mode, modules, raw, dependencies = []) {
  return { id, bundler: 'esbuild', mode, modules, raw, gzip: raw, brotli: raw, dependencies }
}

function resultsFor(...esbuildResults) {
  return esbuildResults.flatMap((entry) => [entry, { ...entry, bundler: 'vite' }])
}
