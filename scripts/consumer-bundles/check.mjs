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
      const budget = before[size] === 0 ? 0 : Math.ceil(before[size] * 1.05) + 16
      assert.ok(result[size] <= budget, `${result.bundler}:${result.id}: ${size} ${result[size]} exceeds ${budget}`)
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
      assert.deepEqual(
        libraryModules(root.modules),
        libraryModules(direct.modules),
        `${bundler}:${fixture.id}: root named closure differs from direct subpath`,
      )
    }
  }
  validateGranularClosures(results)
}

export function validateGranularClosures(results) {
  const virtualStrategies = Object.freeze({
    core: null,
    grid: 'layout/grid/track-grid-layout',
    list: 'layout/linear-layout',
    masonry: 'layout/masonry/masonry-layout',
    spatial: 'layout/spatial-layout',
  })
  for (const result of results.filter(({ mode }) => mode === 'named')) {
    const chart = /^chart:\.\/(controller|flow|hierarchy|radar):named$/u.exec(result.id)
    if (chart !== null) {
      const layouts = result.modules.filter((path) => /^@sectile\/chart\/dist\/(flow|hierarchy|radar)\.js$/u.test(path))
      assert.deepEqual(layouts, chart[1] === 'controller' ? [] : [`@sectile/chart/dist/${chart[1]}.js`],
        `${result.bundler}:${result.id}: unexpected Chart layout closure`)
    }
    if (/^(?:dom:\.\/temporal\/(?:date|date-range)-picker|temporal:\.\/calendar):named$/u.test(result.id)) {
      assert.deepEqual(
        result.modules.filter((path) => /^(?:@sectile\/dom\/dist\/temporal\/internal\/period-picker\.js|@sectile\/temporal\/dist\/pickers\/period\/period\.navigation\.js)$/u.test(path)),
        [],
        `${result.bundler}:${result.id}: base date host retained period-only behavior`,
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
