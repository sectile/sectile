import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import packageManifest from '../package.json' with { type: 'json' }

const excludedSubpaths = new Set(['./package.json', './appearance', './async-content', './attributes', './chart', './connection', './data-source', './drag-drop', './password-field', './search-field', './tel-field', './focus-visibility', './form', './form/messages', './fullscreen', './identity', './image', './interaction','./layout-basis', './layout-motion', './layer-host', './media-gesture', './overflow-reveal', './placement', './position', './presence', './scroll-spy', './stylesheet', './tabular', './virtual'])

test('every public DOM component exposes direct and fallible factories', async () => {
  const rootModule = await import('../.verification-dist/index.js')
  for (const subpath of Object.keys(packageManifest.exports)) {
    if (!subpath.startsWith('./') || excludedSubpaths.has(subpath) || subpath.startsWith('./temporal/') || subpath.startsWith('./form/')) continue
    const component = subpath.slice(2)
    const name = component === 'grid' ? 'GridControl' : component
      .split('-')
      .map((part) => `${part[0].toUpperCase()}${part.slice(1)}`)
      .join('')
    const module = await import(`../.verification-dist/${component}.js`)
    assert.equal(typeof module[`create${name}`], 'function', `${subpath} create factory`)
    assert.equal(typeof module[`tryCreate${name}`], 'function', `${subpath} tryCreate factory`)
    // New composed families use focused entries rather than expanding the root barrel.
    if (subpath === './checkbox-tree' || subpath === './tree-select' || subpath === './transfer') continue
    assert.equal(typeof rootModule[`create${name}`], 'function', `root create${name} export`)
    assert.equal(typeof rootModule[`tryCreate${name}`], 'function', `root tryCreate${name} export`)
  }
})

test('presence observation is exposed only through its focused utility subpath', async () => {
  const rootModule = await import('../.verification-dist/index.js')
  assert.equal(rootModule.createPresence, undefined)
  assert.equal(rootModule.retainExitPresence, undefined)

  const presenceModule = await import('../.verification-dist/presence.js')
  assert.equal(typeof presenceModule.createPresence, 'function')
  assert.equal(typeof presenceModule.retainExitPresence, 'function')
})

test('identity encoding is exposed only through its focused utility subpath', async () => {
  const rootModule = await import('../.verification-dist/index.js')
  assert.equal(rootModule.stableIDToken, undefined)
  assert.equal(rootModule.stableIDElementToken, undefined)

  const identityModule = await import('../.verification-dist/identity.js')
  assert.equal(typeof identityModule.stableIDToken, 'function')
  assert.equal(typeof identityModule.stableIDElementToken, 'function')
})

test('stylesheet effects use their focused resource subpath', async () => {
  const rootModule = await import('../.verification-dist/index.js')
  assert.equal(rootModule.connectStylesheet, undefined)
  const stylesheetModule = await import('../.verification-dist/stylesheet.js')
  assert.equal(typeof stylesheetModule.connectStylesheet, 'function')
})
test('image observation uses its focused resource subpath', async () => {
  const rootModule = await import('../.verification-dist/index.js')
  assert.equal(rootModule.connectImage, undefined)
  const imageModule = await import('../.verification-dist/image.js')
  assert.equal(typeof imageModule.connectImage, 'function')
})
test('media gesture capture uses its focused resource subpath', async () => {
  const rootModule = await import('../.verification-dist/index.js')
  assert.equal(rootModule.connectMediaGesture, undefined)
  const gestureModule = await import('../.verification-dist/media-gesture.js')
  assert.deepEqual(Object.keys(gestureModule).sort(), ['connectMediaGesture', 'readMediaViewport'])
  assert.equal(typeof gestureModule.connectMediaGesture, 'function')
})
test('fullscreen effects use their focused resource subpath', async () => {
  const rootModule = await import('../.verification-dist/index.js')
  assert.equal(rootModule.connectFullscreen, undefined)
  const fullscreenModule = await import('../.verification-dist/fullscreen.js')
  assert.equal(typeof fullscreenModule.connectFullscreen, 'function')
})
test('external transfer admission and effects use their focused resource subpath', async () => {
  const rootModule = await import('../.verification-dist/index.js')
  const transferModule = await import('../.verification-dist/drag-drop.js')
  assert.deepEqual(Object.keys(transferModule).sort(), ['connectDragSource', 'connectDropTarget', 'createDataTransferFormat', 'tryCreateDataTransferFormat'])
  for (const name of Object.keys(transferModule)) assert.equal(rootModule[name], undefined)
})
test('data metadata effects use their focused resource subpath', async () => {
  const rootModule = await import('../.verification-dist/index.js')
  assert.equal(rootModule.connectDataAttributes, undefined)
  const attributesModule = await import('../.verification-dist/attributes.js')
  assert.equal(typeof attributesModule.connectDataAttributes, 'function')
})

test('Form is exposed only through its optional subpath', async () => {
  assert.equal(packageManifest.dependencies?.['@sectile/form'], undefined)
  assert.match(packageManifest.peerDependencies?.['@sectile/form'] ?? '', /^workspace:\^\d+\.\d+\.\d+$/u)
  assert.equal(packageManifest.peerDependenciesMeta?.['@sectile/form']?.optional, true)

  const rootModule = await import('../.verification-dist/index.js')
  assert.equal(rootModule.createForm, undefined)
  assert.equal(rootModule.createFileInput, undefined)

  const formModule = await import('../.verification-dist/form/form.js')
  assert.equal(typeof formModule.createForm, 'function')
  const fileInputPath = packageManifest.exports['./form/file-input'].import.replace('./dist/', '../.verification-dist/')
  const fileModule = await import(fileInputPath)
  assert.equal(typeof fileModule.createFileInput, 'function')
  assert.equal(typeof fileModule.tryCreateFileInput, 'function')
  const formSource = await readFile(new URL('../.verification-dist/form/form.js', import.meta.url), 'utf8')
  assert.match(formSource, /@sectile\/form/)
})

test('virtualization is exposed only through its optional subpath', async () => {
  assert.equal(packageManifest.dependencies?.['@sectile/virtual'], undefined)
  assert.match(packageManifest.peerDependencies?.['@sectile/virtual'] ?? '', /^workspace:\^\d+\.\d+\.\d+$/u)
  assert.equal(packageManifest.peerDependenciesMeta?.['@sectile/virtual']?.optional, true)

  const rootModule = await import('../.verification-dist/index.js')
  assert.equal(rootModule.createVirtualizer, undefined)

  const virtualModule = await import('../.verification-dist/virtual.js')
  assert.equal(typeof virtualModule.createVirtualizer, 'function')
  const scrollSpyModule = await import('../.verification-dist/scroll-spy.js')
  assert.equal(typeof scrollSpyModule.connectScrollSpy, 'function')
  assert.equal(rootModule.connectScrollSpy, undefined)

  const virtualSource = await readFile(new URL('../.verification-dist/virtual.js', import.meta.url), 'utf8')
  assert.doesNotMatch(virtualSource, /(?:^|['"])@sectile\/virtual(?:['"]|$)/)
})

test('Tabular controls are exposed only through their optional subpath', async () => {
  assert.equal(packageManifest.dependencies?.['@sectile/tabular'], undefined)
  assert.match(packageManifest.peerDependencies?.['@sectile/tabular'] ?? '', /^workspace:\^\d+\.\d+\.\d+$/u)
  assert.equal(packageManifest.peerDependenciesMeta?.['@sectile/tabular']?.optional, true)

  const rootModule = await import('../.verification-dist/index.js')
  assert.equal(rootModule.createDataTable, undefined)
  assert.equal(rootModule.createDataGrid, undefined)
  assert.equal(rootModule.createDataTreeGrid, undefined)

  const tabularModule = await import('../.verification-dist/tabular.js')
  assert.equal(typeof tabularModule.createDataTable, 'function')
  assert.equal(typeof tabularModule.createDataGrid, 'function')
  assert.equal(typeof tabularModule.createDataTreeGrid, 'function')

  const tabularSource = await readFile(new URL('../.verification-dist/tabular.js', import.meta.url), 'utf8')
  assert.match(tabularSource, /\.\/tabular\/data-table\.js/)
  assert.match(tabularSource, /\.\/tabular\/data-grid\.js/)
  assert.match(tabularSource, /\.\/tabular\/data-tree-grid\.js/)
})

test('Chart rendering is exposed only through its optional subpath', async () => {
  assert.equal(packageManifest.dependencies?.['@sectile/chart'], undefined)
  assert.match(packageManifest.peerDependencies?.['@sectile/chart'] ?? '', /^workspace:\^\d+\.\d+\.\d+$/u)
  assert.equal(packageManifest.peerDependenciesMeta?.['@sectile/chart']?.optional, true)

  const rootModule = await import('../.verification-dist/index.js')
  assert.equal(rootModule.createDOMChart, undefined)
  assert.equal(rootModule.createChartRenderer, undefined)

  const chartModule = await import('../.verification-dist/chart.js')
  assert.deepEqual(Object.keys(chartModule).sort(), [
    'composeDOMChart', 'createChartRenderer', 'createDOMChart', 'detectChartRendererCapabilities',
    'domChartGuidesFeature', 'domChartNavigationFeature', 'domChartRendererFeature',
    'normalizeDOMChartNavigation', 'tryComposeDOMChart', 'tryCreateChartRenderer', 'tryCreateDOMChart',
    'tryNormalizeDOMChartNavigation',
  ].sort())
  for (const [name, value] of Object.entries(chartModule)) assert.equal(typeof value, name.endsWith('Feature') ? 'object' : 'function')
  assert.deepEqual(chartModule.normalizeDOMChartNavigation(), {
    axes: undefined, drag: 'none', wheel: 'native', wheelModifier: 'none',
    pinch: false, keyboard: false, controlAlternative: undefined,
  })

  const chartSource = await readFile(new URL('../.verification-dist/internal/chart/chart.connection.js', import.meta.url), 'utf8')
  assert.match(chartSource, /@sectile\/chart/)
})

test('temporal controls are exposed only through their optional subpath', async () => {
  assert.equal(packageManifest.dependencies?.['@sectile/temporal'], undefined)
  assert.match(packageManifest.peerDependencies?.['@sectile/temporal'] ?? '', /^workspace:\^\d+\.\d+\.\d+$/u)
  assert.equal(packageManifest.peerDependenciesMeta?.['@sectile/temporal']?.optional, true)

  const rootModule = await import('../.verification-dist/index.js')
  assert.equal(rootModule.createDateField, undefined)
  assert.equal(rootModule.createCalendar, undefined)

  assert.equal(packageManifest.exports['./temporal'], undefined)
  const dateFieldModule = await import('../.verification-dist/temporal/date-field.js')
  const calendarModule = await import('../.verification-dist/temporal/calendar.js')
  assert.equal(typeof dateFieldModule.createDateField, 'function')
  assert.equal(typeof calendarModule.createCalendar, 'function')
  const dateFieldSource = await readFile(new URL('../.verification-dist/temporal/date-field.js', import.meta.url), 'utf8')
  assert.match(dateFieldSource, /@sectile\/temporal/)
})
