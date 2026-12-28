import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const PACKAGE_NAMES = Object.freeze([
  'core', 'chart', 'dom', 'form', 'tabular', 'temporal', 'terminal', 'virtual', 'vue', 'opus',
])

// Build-time integrations run in the consumer's build tool and never reach its browser bundle.
const buildIntegrations = new Set(['opus:./nuxt', 'opus:./vite', 'opus:./style-check'])

export async function deriveSurfaceFragment(repoRoot, packageName) {
  const packageRoot = resolve(repoRoot, 'packages', packageName)
  const manifest = JSON.parse(await readFile(resolve(packageRoot, 'package.json'), 'utf8'))
  const rootRuntime = await runtimeExports(packageRoot, manifest.exports['.'])
  const surfaces = []
  for (const [subpath, target] of Object.entries(manifest.exports).sort(([left], [right]) => left.localeCompare(right))) {
    if (subpath === './package.json') {
      surfaces.push(Object.freeze({
        subpath,
        classification: 'metadata',
        platform: 'universal',
        runtimeExports: Object.freeze([]),
        typeBearing: false,
        fixtureModes: Object.freeze([]),
      }))
      continue
    }
    if (typeof target === 'string' && /^\.\/dist\/[^/]+\.css$/u.test(target)) {
      surfaces.push(Object.freeze({
        subpath,
        classification: 'stylesheet',
        platform: 'browser',
        runtimeExports: Object.freeze([]),
        typeBearing: false,
        fixtureModes: Object.freeze(['stylesheet']),
      }))
      continue
    }
    assert.ok(target !== null && typeof target === 'object', `${packageName}:${subpath}: conditional export required`)
    if (buildIntegrations.has(`${packageName}:${subpath}`)) {
      surfaces.push(Object.freeze({
        subpath,
        classification: 'build-integration',
        platform: 'node',
        runtimeExports: Object.freeze(await runtimeExports(packageRoot, target)),
        typeBearing: typeof target.types === 'string',
        fixtureModes: Object.freeze([]),
      }))
      continue
    }
    const exports = await runtimeExports(packageRoot, target)
    const typeBearing = typeof target.types === 'string'
    const classification = classify(packageName, subpath, exports.length)
    const platform = packageName === 'terminal' && subpath === './node' ? 'node' : 'browser'
    const fixtureModes = exports.length === 0 ? [] : ['side-effect']
    const peer = optionalPeer(packageName, subpath)
    if (shouldMeasureNamed(packageName, subpath, classification)) fixtureModes.push('named')
    if (subpath === '.') fixtureModes.push('namespace')
    const rootOwner = overlayOwners.get(`${packageName}:${subpath}`) ?? (subpath === './reorder' ? packageName === 'vue' ? 'TreeReorderRoot' : 'createReorder'
      : subpath === './tooltip' ? packageName === 'vue' ? 'TooltipRoot' : 'createTooltip'
      : subpath === './popover' ? packageName === 'vue' ? 'PopoverRoot' : 'createPopover'
      : subpath === './password-field' ? packageName === 'vue' ? 'PasswordFieldRoot' : 'connectPasswordField'
      : packageName === 'vue' && subpath === './listbox' ? 'ListboxRoot'
      : packageName === 'vue' && subpath === './primitive' ? 'Primitive' : undefined)
    const rootEquivalentExport = subpath === '.' ? null
      : exports.find((name) => name === rootOwner && rootRuntime.includes(name)) ?? exports.find((name) => rootRuntime.includes(name)) ?? null
    if (rootEquivalentExport !== null && shouldMeasureRootEquivalent(packageName, subpath, classification)) {
      fixtureModes.push('root-named')
    }
    const namedExports = fixtureModes.includes('named') ? perExportNamed.get(`${packageName}:${subpath}`) : undefined
    if (namedExports !== undefined) {
      for (const name of namedExports) assert.ok(exports.includes(name), `${packageName}:${subpath}: per-export named fixture ${name} is not exported`)
    }
    const together = namedTogether.get(`${packageName}:${subpath}`)
    const namedGroups = typeof together === 'function' ? together(exports) : together
    for (const name of namedGroups?.flat() ?? []) assert.ok(exports.includes(name), `${packageName}:${subpath}: combined named fixture ${name} is not exported`)
    surfaces.push(Object.freeze({
      subpath,
      classification,
      platform,
      runtimeExports: Object.freeze(exports),
      typeBearing,
      optionalPeer: peer,
      rootEquivalentExport,
      ...(namedExports === undefined ? {} : { namedExports: Object.freeze([...namedExports]) }),
      ...(namedGroups === undefined ? {} : { namedGroups }),
      fixtureModes: Object.freeze(fixtureModes),
    }))
  }
  return Object.freeze({ schemaVersion: 1, package: packageName, surfaces: Object.freeze(surfaces) })
}

export async function loadSurfaceFragments(repoRoot) {
  const fragments = []
  for (const packageName of PACKAGE_NAMES) {
    const path = resolve(repoRoot, 'verification/consumer-bundles', packageName, 'surfaces.json')
    fragments.push(JSON.parse(await readFile(path, 'utf8')))
  }
  return Object.freeze(fragments)
}

export function validateSurfaceFragment(fragment, expected) {
  assert.equal(fragment.schemaVersion, 1, `${fragment.package}: unsupported surface schema`)
  assert.equal(fragment.package, expected.package)
  assert.deepEqual(fragment, expected, `${fragment.package}: public surface classification drifted; review and run pnpm update:consumer-surfaces`)
  return fragment
}

export async function surfaceFragmentFiles(repoRoot) {
  const root = resolve(repoRoot, 'verification/consumer-bundles')
  return (await readdir(root, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && PACKAGE_NAMES.includes(entry.name))
    .map((entry) => resolve(root, entry.name, 'surfaces.json'))
}

async function runtimeExports(packageRoot, target) {
  if (target === undefined || typeof target === 'string') return []
  const runtimeTarget = target.import ?? target.default
  if (typeof runtimeTarget !== 'string') return []
  const module = await import(pathToFileURL(resolve(packageRoot, runtimeTarget)).href)
  return Object.freeze(Object.keys(module).sort())
}

function classify(packageName, subpath, runtimeCount) {
  if (runtimeCount === 0) return 'type-only'
  if (subpath === '.') return 'root'
  if (packageName === 'terminal' && subpath === './node') return 'platform'
  if (optionalPeer(packageName, subpath) !== null) return 'optional-domain'
  return 'named-subpath'
}

function optionalPeer(packageName, subpath) {
  if ((packageName === 'dom' || packageName === 'vue') && subpath.startsWith('./form/')) return '@sectile/form'
  if ((packageName === 'dom' || packageName === 'vue') && subpath === './scroll-spy') return '@sectile/virtual'
  if (packageName === 'dom' && subpath.startsWith('./temporal/')) return '@sectile/temporal'
  if (packageName === 'vue' && subpath.startsWith('./temporal/')) return '@sectile/temporal'
  if (packageName === 'vue' && subpath.startsWith('./virtual/')) return '@sectile/virtual'
  if (packageName === 'vue' && ['./data-table', './data-grid', './data-tree-grid'].includes(subpath)) {
    return '@sectile/tabular'
  }
  const optional = new Map([
    ['dom:./chart', '@sectile/chart'],
    ['dom:./form', '@sectile/form'],
    ['dom:./tabular', '@sectile/tabular'],
    ['dom:./virtual', '@sectile/virtual'],
    ['tabular:./virtual', '@sectile/virtual'],
    ['vue:./form', '@sectile/form'],
    ['vue:./chart', '@sectile/chart'],
  ])
  return optional.get(`${packageName}:${subpath}`) ?? null
}

// The factory or root that carries each overlay family's cost. These subpaths are measured by that export.
const overlayOwners = new Map([
  ['dom:./alert-dialog', 'createAlertDialog'],
  ['dom:./cascade-select', 'createCascadeSelect'],
  ['dom:./combobox', 'createCombobox'],
  ['dom:./context-menu', 'createContextMenu'],
  ['dom:./dialog', 'createDialog'],
  ['dom:./drawer', 'createDrawer'],
  ['dom:./menu-button', 'createMenuButton'],
  ['dom:./menubar', 'createMenubar'],
  ['dom:./navigation-menu', 'createNavigationMenu'],
  ['dom:./select', 'createSelect'],
  ['dom:./toast', 'createToast'],
  ['dom:./tree-select', 'createTreeSelect'],
  ['vue:./cascade-select', 'CascadeSelectRoot'],
  ['vue:./combobox', 'ComboboxRoot'],
  ['vue:./context-menu', 'ContextMenuRoot'],
  ['vue:./dialog', 'DialogRoot'],
  ['vue:./menu-button', 'MenuButtonRoot'],
  ['vue:./menubar', 'MenubarRoot'],
  ['vue:./navigation-menu', 'NavigationMenuRoot'],
  ['vue:./select', 'SelectRoot'],
  ['vue:./toast', 'ToastProvider'],
  ['vue:./tree-select', 'TreeSelectRoot'],
])

// Subpaths whose exports are separate components of one family. Each listed export also gets its own named fixture
// (`<package>:<subpath>:named:<export>`), so a component's cost over its siblings stays measured.
const perExportNamed = new Map([
  ['opus:./text-input', ['EmailField', 'PasswordField', 'SearchField', 'TelField', 'TextField', 'URLField']],
  // `edgePlacement` alone is the representative export, so the gesture is what this one adds.
  ['dom:./placement', ['swipeToDismiss']],
  ['dom:./popover', ['createPopupTriggerGroup']],
])

// Exports a consumer uses together. Each list is one named fixture (`<package>:<subpath>:named:<export>+<export>`), so what
// the second one brings stays measured: a Handle adds the swipe to a root that is measured without it, and a hover
// adds its timing to a popover.
const namedTogether = new Map([
  // Every chart of one kind, each on its own, so that none brings the code of another kind.
  ['opus:./chart', (names) => names.filter((name) => /^(?!Chart)[A-Z]\w*(?:Chart|Heatmap)$/u.test(name)).map((name) => [name])],
  // The same chart without Opus: a controller that is given its layers, and a chart that its page paints.
  ['chart:./controller', [['composeChartController']]],
  ['vue:./chart', [['ChartRoot', 'ChartCartesian', 'ChartLine', 'ChartSurface']]],
  // The overlays that turn into a sheet, one of each implementation.
  ['opus:./menu', [['MenuButton']]],
  ['opus:./overlay', [['Dialog'], ['Popover']]],
  ['opus:./select', [['Select']]],
  ['opus:./temporal', [['DateField'], ['TimeField']]],
  // What fetches reordering once it needs it, and steps, which are tabs without it.
  ['opus:./navigation', [['Tabs'], ['Stepper']]],
  ['opus:./tabular', [['DataTable']]],
  ['opus:./tags-input', [['TagsInput']]],
  // Components of one file, each on its own, so that none brings the code of another.
  ['opus:./hierarchical', [['TreeView'], ['CheckboxTree']]],
  ['opus:./virtual', [['VirtualList']]],
  ['dom:./popover', [['createPopover', 'createPopoverHover']]],
  ['vue:./dialog', [['DialogRoot', 'DialogHandle']]],
  ['vue:./menu-button', [['MenuButtonRoot', 'MenuButtonHandle']]],
  ['vue:./password-field', [['PasswordFieldRoot', 'PasswordFieldInput']]],
  ['vue:./popover', [['PopoverRoot', 'PopoverHandle']]],
  ['vue:./select', [['SelectRoot', 'SelectHandle']]],
])

function shouldMeasureNamed(packageName, subpath, classification) {
  if (classification === 'optional-domain' || classification === 'platform') return true
  if (overlayOwners.has(`${packageName}:${subpath}`)) return true
  const representatives = new Set([
    'core:./sequence',
    'core:./color-picker',
    'core:./range',
    'core:./selection-expression',
    'core:./geometry',
    'core:./anchored-layout',
    'core:./color',
    'core:./color-text',
    'core:./tel-text',
    'core:./tel-format',
    'core:./json',
    'core:./transfer',
    'chart:./candlestick',
    'chart:./controller',
    'chart:./flow',
    'chart:./hierarchy',
    'chart:./projection',
    'chart:./radar',
    'dom:./attributes',
    'dom:./identity',
    'dom:./image',
    'dom:./fullscreen',
    'dom:./media-gesture',
    'dom:./reorder',
    'dom:./number-field',
    'dom:./tooltip',
    'dom:./text',
    'dom:./password-field',
    'dom:./search-field',
    'dom:./tel-field',
    'dom:./layout-basis',
    'dom:./layout-motion',
    'dom:./focus-visibility',
    'dom:./listbox',
    'dom:./transfer',
    'dom:./drag-drop',
    'dom:./checkbox-tree',
    'dom:./placement',
    'dom:./popover',
    'dom:./presence',
    'dom:./stylesheet',
    'form:./form',
    'tabular:./data-table',
    'temporal:./calendar',
    'terminal:./listbox',
    'virtual:./collection',
    'virtual:./linear-layout',
    'virtual:./surface',
    'vue:./listbox',
    'vue:./drag-drop',
    'vue:./image',
    'vue:./fullscreen',
    'vue:./media-gesture',
    'vue:./reorder',
    'vue:./number-field',
    'vue:./tooltip',
    'vue:./text',
    'vue:./password-field',
    'vue:./search-field',
    'vue:./email-field',
    'vue:./url-field',
    'vue:./tel-field',
    'vue:./popover',
    'vue:./primitive',
    'vue:./checkbox-tree',
    'opus:./button',
    'opus:./chart',
    'opus:./form',
    'opus:./menu',
    'opus:./overlay',
    'opus:./select',
    'opus:./tabular',
    'opus:./temporal',
    'opus:./text-input',
    'opus:./theme',
    'opus:./vue',
    'opus:./vue/components',
  ])
  return representatives.has(`${packageName}:${subpath}`)
}

function shouldMeasureRootEquivalent(packageName, subpath, classification) {
  // A family subpath is measured per export; its root-equivalent export is only one member and would pair with the wrong one.
  if (perExportNamed.has(`${packageName}:${subpath}`)) return false
  return classification === 'named-subpath' && shouldMeasureNamed(packageName, subpath, classification)
}
