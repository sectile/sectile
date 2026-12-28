import assert from 'node:assert/strict'

export function validateBaseline(baseline, current) {
  assert.equal(baseline.schemaVersion, 1, 'unsupported consumer bundle baseline')
  assert.equal(current.schemaVersion, 1, 'unsupported current consumer bundle schema')
  const packageFixtures = current.packages === undefined
    ? baseline.fixtures
    : baseline.fixtures.filter((fixture) => current.packages.includes(fixture.package))
  const expectedFixtures = current.shard === undefined
    ? packageFixtures
    : selectFixtureShard(packageFixtures, current.shard)
  assert.deepEqual(current.fixtures, expectedFixtures, 'consumer fixture coverage drifted; review surfaces and record a baseline')
  const expectedIDs = new Set(expectedFixtures.map(({ id }) => id))
  const expected = new Map(
    baseline.results
      .filter((entry) => expectedIDs.has(entry.id))
      .map((entry) => [`${entry.bundler}:${entry.id}`, entry]),
  )
  assert.equal(current.results.length, expected.size, 'consumer bundle result count drifted')
  assert.deepEqual(current.results.map((entry) => `${entry.bundler}:${entry.id}`).sort(), [...expected.keys()].sort(), 'consumer bundle result coverage drifted')
  for (const result of current.results) {
    const before = expected.get(`${result.bundler}:${result.id}`)
    assert.ok(before !== undefined, `${result.bundler}:${result.id}: missing baseline`)
    for (const size of ['raw', 'gzip', 'brotli']) {
      for (const [part, now, then] of [['', result, before], ['later ', result.later, before.later]]) {
        const bytes = now?.[size] ?? 0
        const recorded = then?.[size] ?? 0
        const budget = recorded === 0 ? 0 : Math.ceil(recorded * 1.05) + 16
        assert.ok(bytes <= budget, `${result.bundler}:${result.id}: ${part}${size} ${bytes} exceeds ${budget}`)
      }
    }
    assert.deepEqual(
      result.dependencies.filter((dependency) => !before.dependencies.includes(dependency)),
      [],
      `${result.bundler}:${result.id}: dependency closure expanded`,
    )
  }
}

export function validateCurrentResults(fixtures, results) {
  const byKey = new Map(results.map((entry) => [`${entry.bundler}:${entry.id}`, entry]))
  assert.equal(results.length, byKey.size, 'duplicate consumer bundle results')
  assert.equal(byKey.size, fixtures.length * 2, 'every fixture requires independent Vite and esbuild results')
  for (const fixture of fixtures) {
    for (const bundler of ['esbuild', 'vite']) {
      assert.ok(byKey.has(`${bundler}:${fixture.id}`), `${bundler}:${fixture.id}: consumer bundle result missing`)
    }
  }
  for (const result of results) {
    if (result.mode === 'side-effect') {
      assert.equal(result.raw, 0, `${result.bundler}:${result.id}: unused side-effect import did not erase`)
      assert.deepEqual(result.dependencies, [], `${result.bundler}:${result.id}: erased fixture retained a dependency`)
    }
  }
  for (const fixture of fixtures.filter(({ mode }) => mode === 'root-named')) {
    for (const bundler of ['esbuild', 'vite']) {
      const root = byKey.get(`${bundler}:${fixture.id}`)
      const direct = byKey.get(`${bundler}:${fixture.pair}`)
      assert.ok(root !== undefined && direct !== undefined, `${fixture.id}: root/direct pair missing`)
      // esbuild measures an import from a root without the files that come later, and loads at once what these share with the
      // first ones. So the direct import may have more of both.
      const compared = bundler === 'esbuild' && direct.later !== undefined ? ['first'] : ['first', 'later']
      for (const part of compared) {
        const modules = (result) => libraryModules((part === 'first' ? result : result.later)?.modules ?? [])
        const expected = modules(direct)
        assert.deepEqual(modules(root), compared.length === 1 ? expected.filter((path) => root.modules.includes(path)) : expected,
          `${bundler}:${fixture.id}: root named closure differs from direct subpath`)
      }
    }
  }
  validateGranularClosures(results)
}

// What each chart of Opus draws: the layers or the layouts of its marks, and the painters that draw these.
const chartCode = Object.freeze({
  BandChart: { layers: ['band'], painters: ['plot-guides', 'polygons'] },
  BarChart: { layers: ['bar'], painters: ['bars', 'plot-guides', 'rectangles'] },
  BoxPlotChart: { layers: ['box'], painters: ['lines', 'plot-guides', 'rectangles'] },
  CalendarHeatmap: { layers: ['heatmap'], painters: ['cells', 'plot-guides'] },
  CandlestickChart: { layers: ['candlestick'], painters: ['candles', 'plot-guides'] },
  ComboChart: { layers: ['bar', 'line', 'scatter'], painters: ['bars', 'lines', 'plot-guides', 'points', 'rectangles'] },
  HeatmapChart: { layers: ['heatmap'], painters: ['cells', 'plot-guides'] },
  HierarchyChart: { layouts: ['hierarchy'], painters: ['arcs', 'rectangles'] },
  HistogramChart: { layers: ['bar'], painters: ['bars', 'plot-guides', 'rectangles'] },
  IntervalChart: { layers: ['interval'], painters: ['plot-guides', 'rectangles'] },
  LineChart: { layers: ['line'], painters: ['lines', 'plot-guides', 'points'] },
  PieChart: { layers: ['pie'], painters: ['arcs'] },
  RadarChart: { layouts: ['radar'], painters: ['lines', 'polygons', 'radial-guides'] },
  // The names on its nodes leave the room that a treemap has for them.
  SankeyChart: { layouts: ['flow', 'hierarchy'], painters: ['polygons', 'rectangles'] },
  ScatterChart: { layers: ['scatter'], painters: ['cells', 'plot-guides', 'points'] },
  WaterfallChart: { layers: ['waterfall'], painters: ['plot-guides', 'rectangles', 'waterfalls'] },
})

// The parts of a chart in the DOM that a page adds to it by name.
const domChartParts = /^@sectile\/dom\/dist\/internal\/chart\/(?:renderers\/(?:canvas2d|webgl2)|chart\.navigation|navigation-options|guides)\.js$/u

const matchedFiles = (modules, pattern) => [...new Set(modules.map((path) => pattern.exec(path)?.[1]).filter((file) => file !== undefined))].sort()

function validateChartLayers(result, layers) {
  for (const [owner, role] of [['definition', 'rules'], ['projection', 'projector']]) {
    assert.deepEqual(
      matchedFiles(result.modules, new RegExp(`^@sectile/chart/dist/internal/${owner}/kinds/(.+)\\.${role}\\.js$`, 'u')),
      layers,
      `${result.bundler}:${result.id}: the ${owner} of a layer that this chart does not have`,
    )
  }
}

function validateChartClosure(result) {
  const name = `${result.bundler}:${result.id}`
  const code = chartCode[[result.exportName].flat().join('+')]
  assert.ok(code !== undefined, `${name}: state what this chart draws in chartCode`)
  validateChartLayers(result, code.layers ?? [])
  assert.deepEqual(matchedFiles(result.modules, /^@sectile\/chart\/dist\/(flow|hierarchy|radar)\.js$/u), code.layouts ?? [],
    `${name}: a layout that this chart does not have`)
  assert.deepEqual(matchedFiles(result.modules, /^@sectile\/opus\/dist\/components\/chart\/painters\/(.+)\.js$/u), code.painters,
    `${name}: painters of marks that this chart does not have`)
  // A tooltip and the motion between two states of a chart are fetched once the chart has appeared.
  const deferred = /^@sectile\/(?:chart\/dist\/internal\/motion\/(?:.+-tween|motion-planner)|opus\/dist\/components\/(?:chart\/(?:UIChartTooltip\w*\.vue|chart-tooltip|chart-update\.motion)|overlay\/.+))\.js$/u
  assert.deepEqual(result.modules.filter((path) => deferred.test(path)), [], `${name}: loads its tooltip or its motion at once`)
  assert.ok(result.later?.modules.some((path) => path.endsWith('/chart-tooltip.js')), `${name}: has no tooltip to fetch`)
  assert.ok(result.later.modules.some((path) => path.endsWith('/motion-planner.js')), `${name}: has no motion to fetch`)
  // Opus paints its charts and gives them their own controls.
  assert.deepEqual([...result.modules, ...result.later.modules].filter((path) => domChartParts.test(path)), [],
    `${name}: brings a renderer or a navigation that it never uses`)
}

/** Every value that a module makes while it loads goes with the names that nothing imports, whichever file it shares. */
export function validateUnusedModules(packageName, code) {
  assert.equal(code, '', `${packageName}: a page that uses none of these modules keeps their code. A value that changes nothing else `
    + `needs a pure mark, which the build adds to the values of a package without side effects:\n${code.slice(0, 2_000)}`)
}

// Reordering is fetched once a page shows something that a person can reorder: with the first column of a table, and with
// tabs or tags whose order may change.
const reorderCode = /^@sectile\/(?:(?:core|dom|vue)\/dist\/reorder|dom\/dist\/tabular\/bindings\/column-drag|opus\/dist\/components\/reorder\/.+)\.js$/u
const reordersLater = /^(?:dom:\.\/tabular:named|vue:\.\/data-(?:table|grid|tree-grid):named|opus:\.\/(?:navigation:named:Tabs|tags-input:named:TagsInput|tabular:named(?::DataTable)?))$/u

// Components that share a file with others, and the code of the others.
const siblingCode = new Map([
  ['opus:./hierarchical:named:TreeView', /\/(?:checkbox-tree|UICheckboxBox\d*\.vue|composite-value)\.js$/u],
  // Steps are tabs that keep their order and their line.
  ['opus:./navigation:named:Stepper', /\/(?:reorder|later-part|TabStrip\d*\.vue)\.js$/u],
  ['opus:./virtual:named:VirtualList', /\/(?:track-grid-layout|masonry-layout|spatial-layout)\.js$/u],
])

export function validateGranularClosures(results) {
  const virtualStrategies = Object.freeze({
    core: null,
    grid: 'layout/grid/track-grid-layout',
    list: 'layout/linear-layout',
    masonry: 'layout/masonry/masonry-layout',
    spatial: 'layout/spatial-layout',
  })
  for (const result of results.filter(({ mode }) => mode === 'named')) {
    if (/^opus:\.\/chart:named:/u.test(result.id)) validateChartClosure(result)
    if (reordersLater.test(result.id)) {
      assert.deepEqual(result.modules.filter((path) => reorderCode.test(path)), [], `${result.bundler}:${result.id}: loads reordering at once`)
      assert.ok(result.later?.modules.includes('@sectile/dom/dist/reorder.js'), `${result.bundler}:${result.id}: has no reordering to fetch`)
    }
    const siblings = siblingCode.get(result.id)
    if (siblings !== undefined) {
      assert.deepEqual([...result.modules, ...result.later?.modules ?? []].filter((path) => siblings.test(path)), [],
        `${result.bundler}:${result.id}: brings the code of another component`)
    }
    if (result.id === 'chart:./controller:named:composeChartController') validateChartLayers(result, [])
    if (result.id.startsWith('vue:./chart:named:') && result.id.endsWith('ChartSurface')) {
      validateChartLayers(result, ['line'])
      assert.deepEqual(result.modules.filter((path) => domChartParts.test(path)), [],
        `${result.bundler}:${result.id}: brings a renderer or a navigation that it never uses`)
    }
    const chart = /^chart:\.\/(controller|flow|hierarchy|radar):named$/u.exec(result.id)
    if (chart !== null) {
      const layouts = result.modules.filter((path) => /^@sectile\/chart\/dist\/(flow|hierarchy|radar)\.js$/u.test(path))
      assert.deepEqual(layouts, chart[1] === 'controller' ? [] : [`@sectile/chart/dist/${chart[1]}.js`],
        `${result.bundler}:${result.id}: unexpected Chart layout closure`)
    }
    if (/^(?:dom:\.\/temporal\/(?:date|date-range)-picker|temporal:\.\/calendar):named$/u.test(result.id)) {
      assert.deepEqual(
        result.modules.filter((path) => /^@sectile\/(?:dom\/dist\/temporal|temporal\/dist\/pickers\/period)\/(?:week|month|year)-(?:range-)?picker\.js$/u.test(path)),
        [],
        `${result.bundler}:${result.id}: base date host retained a period picker`,
      )
    }
    if (result.source === '@sectile/vue/chart' && result.exportName === 'ChartAxisTicks') {
      assert.deepEqual(
        result.modules.filter((path) => /^@sectile\/(?:chart|dom)\/dist\//u.test(path)),
        [],
        `${result.bundler}:${result.id}: passive Chart ticks retained controller or renderer ownership`,
      )
    }
    const virtual = /^vue:\.\/virtual\/(core|grid|list|masonry|spatial):named$/u.exec(result.id)
    if (virtual !== null) {
      const selected = virtualStrategies[virtual[1]]
      for (const strategy of Object.values(virtualStrategies).filter((value) => value !== null && value !== selected)) {
        assert.ok(
          !result.modules.some((path) => path.endsWith(`@sectile/virtual/dist/${strategy}.js`)),
          `${result.bundler}:${result.id}: retained sibling ${strategy}`,
        )
      }
    }
    if (/^(?:dom|vue):\.\/(?:dialog|alert-dialog|drawer):named$/u.test(result.id)) {
      // Their surfaces are not placed against an element.
      assert.deepEqual(
        result.modules.filter((path) => /^@sectile\/dom\/dist\/(?:overlay\/position\/.+|overlay\/positioned-popup|position)\.js$/u.test(path)),
        [],
        `${result.bundler}:${result.id}: retained the position engine`,
      )
    }
    if (/^(?:dom|vue):\.\/tooltip:named$/u.test(result.id)) {
      // A tooltip takes no focus and is never modal, so its overlay host carries no capability of either.
      assert.deepEqual(
        result.modules.filter((path) => /^@sectile\/dom\/dist\/overlay\/(?:host\/(?:anchor-focus|dialog-capabilities|focus-leave|focus-return|modality|opening-focus|tab-exit)|modal\/effects)\.js$/u.test(path)),
        [],
        `${result.bundler}:${result.id}: tooltip retained a capability it never uses`,
      )
    }
    if (/^(?:dom|vue):\.\/popover:named(?::createPopover\+createPopoverHover)?$/u.test(result.id)) {
      // Opening from a resting pointer arrives with createPopoverHover.
      assert.equal(
        result.modules.some((path) => path.endsWith('@sectile/dom/dist/overlay/hover-intent.js')),
        result.id.endsWith('createPopoverHover'),
        `${result.bundler}:${result.id}: hover code belongs only to a popover with a hover`,
      )
    }
    if (/^dom:\.\/(?:popover|dialog|alert-dialog|tooltip|menu-button|context-menu|select|cascade-select|combobox|tree-select|temporal\/(?:date|time)-picker):named$/u.test(result.id)) {
      // An edge placement arrives with the value that asks for it.
      assert.deepEqual(
        result.modules.filter((path) => /^@sectile\/dom\/dist\/(?:placement|overlay\/(?:host\/edge-(?:placement|switch)|surface-swipe|swipe-gesture))\.js$/u.test(path)),
        [],
        `${result.bundler}:${result.id}: retained an edge placement or its gesture`,
      )
    }
    const edge = result.modules.filter((path) => /^@sectile\/dom\/dist\/(?:placement|overlay\/host\/edge-(?:placement|switch))\.js$/u.test(path))
    const gesture = result.modules.filter((path) => /^@sectile\/dom\/dist\/overlay\/(?:surface-swipe|swipe-gesture)\.js$/u.test(path))
    if (/^vue:\.\/(?:tooltip|combobox|tree-select):named$/u.test(result.id)) {
      // These never become a sheet.
      assert.deepEqual([...edge, ...gesture], [], `${result.bundler}:${result.id}: retained an edge placement or its gesture`)
      assert.ok(
        !result.modules.some((path) => path.endsWith('@sectile/vue/dist/overlay/sheet.js')),
        `${result.bundler}:${result.id}: retained the sheet of a switching overlay`,
      )
    }
    const switching = /^vue:\.\/(?:popover|dialog|menu-button|context-menu|select|cascade-select|temporal\/(?:date|time)-picker):named(?<handle>:\w+\+\w+Handle)?$/u.exec(result.id)
    if (switching !== null) {
      // The Handle, not the root, brings the swipe.
      if (switching.groups.handle === undefined) assert.deepEqual(gesture, [], `${result.bundler}:${result.id}: a sheet without a Handle retained the gesture`)
      else assert.equal(gesture.length, 2, `${result.bundler}:${result.id}: the Handle did not bring the gesture`)
    }
    if (result.id.startsWith('vue:') && result.id.endsWith(':named') && result.id !== 'vue:./drawer:named') {
      assert.ok(
        !result.modules.some((path) => path.endsWith('@sectile/vue/dist/overlay/inline-presentation.js')),
        `${result.bundler}:${result.id}: retained the inline region only a drawer has`,
      )
    }
    if (result.id === 'dom:./placement:named') {
      assert.deepEqual(
        result.modules.filter((path) => /^@sectile\/dom\/dist\/overlay\/(?:surface-swipe|swipe-gesture)\.js$/u.test(path)),
        [],
        `${result.bundler}:${result.id}: an edge placement without a swipe retained the gesture`,
      )
    }
    if (/^dom:\.\/(?:select|cascade-select|combobox|tree-select):named$/u.test(result.id)) {
      assert.deepEqual(
        result.modules.filter((path) => /^@sectile\/dom\/dist\/(?:popup(?:\/popup\.connection)?|overlay\/host\/(?:opening-focus|modality|dialog-capabilities)|overlay\/modal\/effects|overlay\/layer\/binding|overlay\/menu\/.+)\.js$/u.test(path)),
        [],
        `${result.bundler}:${result.id}: choice popup retained a capability it never uses`,
      )
    }
    if (/^dom:\.\/(?:menu-button|context-menu):named$/u.test(result.id)) {
      // A menu popup is a non-modal overlay: it has its own surface, but no dialog or popover controller.
      assert.deepEqual(
        result.modules.filter((path) => /^@sectile\/dom\/dist\/(?:popup(?:\/popup\.connection)?|overlay\/host\/(?:opening-focus|modality|dialog-capabilities)|overlay\/modal\/effects|overlay\/layer\/binding)\.js$/u.test(path)),
        [],
        `${result.bundler}:${result.id}: menu popup retained a capability it never uses`,
      )
    }
    if (/^(?:dom|vue):\.\/(?:menubar|navigation-menu):named$/u.test(result.id)) {
      assert.deepEqual(
        result.modules.filter((path) => /^@sectile\/(?:dom\/dist\/overlay\/(?:layer\/.+|host\/overlay-host)|vue\/dist\/overlay\/(?:popup-menu|overlay-root))\.js$/u.test(path)),
        [],
        `${result.bundler}:${result.id}: menu without a popup retained the overlay host`,
      )
    }
    if (/^(?:dom|vue):\.\/temporal\/(?:calendar|range-calendar):named$/u.test(result.id)) {
      assert.deepEqual(
        result.modules.filter((path) => /^@sectile\/(?:dom\/dist\/overlay\/(?:layer\/.+|position\/.+|host\/overlay-host)|vue\/dist\/overlay\/.+)\.js$/u.test(path)),
        [],
        `${result.bundler}:${result.id}: calendar without a popup retained overlay code`,
      )
    }
    if (result.id === 'vue:./temporal/calendar:named') {
      const unrelated = /@sectile\/(?:dom|vue)\/dist\/temporal\/(?:date-field|time-field|date-time-field|date-picker|date-range-picker|date-time-picker|date-time-range-picker|month-picker|month-range-picker|year-picker|year-range-picker|range-calendar)\.js$/u
      assert.deepEqual(
        result.modules.filter((path) => unrelated.test(path)),
        [],
        `${result.bundler}:${result.id}: retained unrelated temporal family`,
      )
    }
    const isolatedPicker = /^vue:\.\/temporal\/(date|month|year)-picker:named$/u.exec(result.id)
    if (isolatedPicker !== null) {
      const selected = `${isolatedPicker[1]}-picker`
      const siblingVue = ['date-picker', 'month-picker', 'year-picker', 'date-range-picker', 'month-range-picker', 'year-range-picker', 'date-time-picker', 'date-time-range-picker']
        .filter((family) => family !== selected)
      const allowedDOM = new Set([selected, ...(selected === 'month-picker' || selected === 'year-picker' ? ['date-picker'] : [])])
      const siblingDOM = ['date-picker', 'month-picker', 'year-picker', 'date-range-picker', 'month-range-picker', 'year-range-picker', 'date-time-picker', 'date-time-range-picker']
        .filter((family) => !allowedDOM.has(family))
      for (const family of siblingVue) {
        assert.ok(!result.modules.some((path) => path.endsWith(`@sectile/vue/dist/temporal/${family}.js`)),
          `${result.bundler}:${result.id}: retained sibling Vue ${family}`)
      }
      for (const family of siblingDOM) {
        assert.ok(!result.modules.some((path) => path.endsWith(`@sectile/dom/dist/temporal/${family}.js`)),
          `${result.bundler}:${result.id}: retained sibling DOM ${family}`)
      }
    }
  }
}

export function selectFixtureShard(fixtures, shard) {
  assert.ok(Number.isSafeInteger(shard.index) && shard.index >= 1, 'consumer bundle shard index must be a positive integer')
  assert.ok(Number.isSafeInteger(shard.count) && shard.count >= 1, 'consumer bundle shard count must be a positive integer')
  assert.ok(shard.index <= shard.count, 'consumer bundle shard index exceeds shard count')
  const groupKeys = [...new Set(fixtures.map(fixtureShardGroup))].sort()
  assert.ok(shard.count <= groupKeys.length, 'consumer bundle shard count exceeds fixture groups')
  const selectedGroups = new Set(groupKeys.filter((_, index) => index % shard.count === shard.index - 1))
  return Object.freeze(fixtures.filter((fixture) => selectedGroups.has(fixtureShardGroup(fixture))))
}

function fixtureShardGroup(fixture) {
  return fixture.pair ?? fixture.id
}

function libraryModules(modules) {
  return modules.filter((path) => path !== 'fixture' && !path.endsWith('/dist/index.js'))
}
