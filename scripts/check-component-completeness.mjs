import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'

const semanticPackagePaths = [
  'packages/core/package.json',
  'packages/temporal/package.json',
]
const hostPackagePaths = {
  'packages/dom/package.json': ['packages/core/package.json'],
  'packages/terminal/package.json': semanticPackagePaths,
}
const vuePackagePath = 'packages/vue/package.json'
const supportSubpaths = new Set([
  'json',
  'package.json', 'adapter-runtime', 'owned-controller', 'sequence', 'selection', 'selection-expression', 'geometry', 'anchored-layout', 'color', 'color-text', 'number-field-format', 'extent-index', 'range', 'grid-control', 'tree', 'result', 'revision', 'text-match', 'typeahead', 'interaction', 'identity',
  'collection-window', 'virtual-layout', 'virtual', 'layer-stack', 'reorder', 'position', 'presence',
  'form', 'form/messages',
  'appearance', 'attributes', 'connection', 'layer-host', 'placement', 'layout-basis', 'stylesheet', 'keyboard', 'layout', 'node', 'screen', 'units',
  'model', 'query', 'source', 'data-source', 'page-source', 'overflow-reveal', 'data-table', 'data-grid', 'data-tree-grid',
  'tabular', 'temporal', 'chart',
])
const vueOnlySubpaths = new Set(['component-handle', 'form-boundary', 'host-provider', 'primitive'])
// Selected compositions reuse existing primitives. One map declares their
// actual public projection paths, separately from universal primitive parity.
const compositionSupportSubpaths = {
  'file-input': { dom: 'form/file-input', vue: 'form/file-input' },
  'file-upload': { form: 'uploads', dom: 'form/file-upload', vue: 'form/file-upload' },
  'context-menu': { dom: 'context-menu', vue: 'context-menu' },
  'tree-select': { core: 'tree-select', dom: 'tree-select', vue: 'tree-select' },
  transfer: { core: 'transfer', dom: 'transfer', vue: 'transfer' },
  'password-field': { dom: 'password-field', vue: 'password-field' },
  'search-field': { dom: 'search-field', vue: 'search-field' },
  'tel-field': { core: ['tel-text', 'tel-format'], dom: 'tel-field', vue: 'tel-field' },
  'email-field': { vue: 'email-field' },
  'url-field': { vue: 'url-field' },
  'time-picker': { temporal: 'time-picker', vue: 'temporal/time-picker' },
  'date-time-range-field': { temporal: 'date-time-range-field', dom: 'temporal/date-time-range-field', vue: 'temporal/date-time-range-field' },
}
// Platform projections/compositions do not create renderer-neutral Core entries.
// This same host map also requires their concrete support evidence below.
const hostCapabilitySubpaths = {
  'async-content': ['dom', 'vue'],
  'checkbox-tree': ['dom', 'vue'],
  'drag-drop': ['dom', 'vue'],
  'focus-visibility': ['dom'],
  fullscreen: ['dom', 'vue'],
  image: ['dom', 'vue'],
  'layout-motion': ['dom'],
  'media-gesture': ['dom', 'vue'],
  'scroll-spy': ['dom', 'vue'],
}
const isHostCapability = (host, subpath) => hostCapabilitySubpaths[subpath]?.includes(host) === true
const migrationBaselineIDs = new Set([
  'accordion', 'alert-dialog', 'calendar', 'carousel', 'checkbox', 'combobox',
  'dialog', 'disclosure', 'feed', 'grid', 'listbox', 'menu', 'menu-button',
  'menubar', 'multi-thumb-slider', 'radio-group', 'slider', 'spin-button',
  'switch', 'tabs', 'text', 'toggle-button', 'toolbar', 'tooltip', 'tree-grid',
  'tree-view', 'window-splitter',
])
const isSupportSubpath = (host, subpath) => (
  supportSubpaths.has(subpath)
  || Object.values(compositionSupportSubpaths).some(projections => [projections[host]].flat().includes(subpath))
  || subpath.startsWith('temporal/')
  || subpath.startsWith('virtual/')
)

const manifest = JSON.parse(await readFile('verification/component-completeness.json', 'utf8'))
const evidence = JSON.parse(await readFile('verification/component-evidence.json', 'utf8'))
const allowedHostInputs = {
  dom: new Set(['async-task', 'focus', 'fullscreen', 'image', 'ime', 'keyboard', 'measurement', 'native-form', 'pointer', 'resize', 'scroll', 'text', 'timer', 'touch', 'wheel']),
  terminal: new Set(['keyboard', 'text', 'timer']),
}
assert.equal(manifest.schemaVersion, 1, 'Unsupported component completeness schema.')
assert.ok(Array.isArray(manifest.requirements) && manifest.requirements.length > 0,
  'Completeness requirements must be declared.')

const requirementSet = new Set(manifest.requirements)
assert.equal(requirementSet.size, manifest.requirements.length,
  'Completeness requirements must be unique.')

const componentsFor = async (path) => {
  const pkg = JSON.parse(await readFile(path, 'utf8'))
  const host = path.split('/')[1]
  return Object.keys(pkg.exports)
    .filter((subpath) => subpath.startsWith('./'))
    .map((subpath) => subpath.slice(2))
    .filter((subpath) => !isSupportSubpath(host, subpath) && !isHostCapability(host, subpath))
    .sort()
}

const canonical = [...new Set((await Promise.all(
  semanticPackagePaths.map((path) => componentsFor(path)),
)).flat())].sort()
for (const [path, semanticPaths] of Object.entries(hostPackagePaths)) {
  const components = await componentsFor(path)
  const expected = [...new Set((await Promise.all(
    semanticPaths.map((semanticPath) => componentsFor(semanticPath)),
  )).flat())].sort()
  assert.deepEqual(components, expected,
    `${path} must expose every renderer-neutral semantic component subpath.`)
}

const vuePackage = JSON.parse(await readFile(vuePackagePath, 'utf8'))
const vueComponents = Object.keys(vuePackage.exports)
  .filter((subpath) => subpath.startsWith('./'))
  .map((subpath) => subpath.slice(2))
  .filter((subpath) => !isSupportSubpath('vue', subpath) && !vueOnlySubpaths.has(subpath) && !isHostCapability('vue', subpath))
  .sort()
assert.deepEqual(vueComponents, await componentsFor('packages/core/package.json'),
  `${vuePackagePath} must project every direct @sectile/core component subpath.`)

const entries = manifest.components
assert.ok(Array.isArray(entries), 'Component completeness entries must be an array.')
const ids = entries.map((entry) => entry.id)
assert.equal(new Set(ids).size, ids.length, 'Component completeness IDs must be unique.')
assert.deepEqual([...ids].sort(), canonical,
  'Every public component subpath must have exactly one completeness entry.')

assert.equal(evidence.schemaVersion, 2, 'Unsupported component evidence schema.')
const declaredFamilies = [...new Set(entries.map((entry) => entry.family))].sort()
assert.deepEqual(Object.keys(evidence.families).sort(), declaredFamilies,
  'Every semantic component family must have exactly one evidence entry.')
for (const family of declaredFamilies) {
  const familyEvidence = evidence.families[family]
  for (const host of ['dom', 'terminal']) {
    const inputs = familyEvidence.hostInputs?.[host]
    assert.ok(Array.isArray(inputs) && inputs.length > 0,
      `${family}: ${host} host inputs must be declared.`)
    assert.equal(new Set(inputs).size, inputs.length,
      `${family}: ${host} host inputs must be unique.`)
    for (const input of inputs) {
      assert.ok(allowedHostInputs[host].has(input),
        `${family}: unsupported ${host} host input ${input}.`)
    }
  }
  for (const witness of ['core', 'dom', 'terminal', 'vue']) {
    const paths = familyEvidence[witness]
    assert.ok(Array.isArray(paths) && paths.length > 0,
      `${family}: ${witness} evidence must name at least one test file.`)
    assert.equal(new Set(paths).size, paths.length,
      `${family}: ${witness} evidence paths must be unique.`)
    for (const path of paths) {
      assert.equal((await stat(path)).isFile(), true,
        `${family}: missing ${witness} evidence ${path}.`)
    }
  }
}

// A file that is there proves nothing. A witness of a component is a test that imports its public subpath, whether the
// test runs against the package or its verification build. The package suites run every one of these tests.
const witnessPackages = { core: ['core', 'temporal'], dom: ['dom'], terminal: ['terminal'], vue: ['vue'] }
const packageExports = Object.fromEntries(await Promise.all([...new Set(Object.values(witnessPackages).flat())].map(async (name) => [
  name, JSON.parse(await readFile(`packages/${name}/package.json`, 'utf8')).exports,
])))
const sources = new Map()
const readSource = async (path) => {
  if (!sources.has(path)) sources.set(path, await readFile(path, 'utf8'))
  return sources.get(path)
}
const importsOf = (source) => new Set([...source.matchAll(/\b(?:from|import)\s*\(?\s*['"`]([^'"`]+)['"`]/gu)]
  .map(([, specifier]) => specifier.replace(/^(?:\.\.\/)+(?:\.verification-dist|dist)\//u, './dist/')))
const specifiersOf = (name, id) => [id, `temporal/${id}`].filter((subpath) => packageExports[name][`./${subpath}`] !== undefined)
  .flatMap((subpath) => [`@sectile/${name}/${subpath}`, packageExports[name][`./${subpath}`].import])
const testsComponent = async (path, host, id) => {
  const source = await readSource(path), imported = [...importsOf(source)]
  // A table of controls imports each one by its name, so the name has to be an entry of it.
  const named = new RegExp(`'${id}'|^\\s*${id}: \\{`, 'mu').test(source)
  const covers = (specifier) => imported.some((from) => from === specifier || (named && from.includes('\${')
    && new RegExp(`^${from.split(/\$\{[^}]*\}/u).map((part) => part.replaceAll(/[.*+?^()[\]{}|\\/]/gu, '\\$&')).join('.+')}$`, 'u').test(specifier)))
  return /\btest\(/u.test(source) && witnessPackages[host].some((name) => specifiersOf(name, id).some(covers))
}
const crossHostTests = (await readdir('verification/cross-host')).filter((name) => name.endsWith('.test.mjs')).map((name) => `verification/cross-host/${name}`)
const comparesHosts = async (path, id) => await testsComponent(path, 'dom', id) && await testsComponent(path, 'terminal', id)
const untested = []
for (const { id, family } of entries) {
  for (const host of Object.keys(witnessPackages)) {
    const found = await Promise.all(evidence.families[family][host].map((path) => testsComponent(path, host, id)))
    if (!found.includes(true)) untested.push(`${id}: no ${host} evidence imports it`)
  }
  const compared = (await Promise.all(crossHostTests.map((path) => comparesHosts(path, id)))).includes(true)
  if (compared === (manifest.migrationGaps[id]?.includes('cross-host-parity') === true)) {
    untested.push(compared ? `${id}: a test compares its hosts, so its gap can go` : `${id}: no test in verification/cross-host compares its hosts`)
  }
}
assert.deepEqual(untested, [], 'Every component needs a test of its own in each package and one that compares its hosts.')

const supportHosts = {
  ...Object.fromEntries(Object.entries(compositionSupportSubpaths).map(([name, projections]) => [name, Object.keys(projections)])),
  ...hostCapabilitySubpaths,
  chart: ['chart', 'dom', 'vue'],
  form: ['form', 'dom', 'vue'],
  'layer-stack': ['core', 'dom', 'terminal', 'vue'],
  reorder: ['core', 'dom', 'terminal', 'vue'],
  virtual: ['virtual', 'dom', 'vue'],
}
for (const [support, hosts] of Object.entries(supportHosts)) {
  if (Object.hasOwn(hostCapabilitySubpaths, support)) {
    assert.ok(!canonical.includes(support), `${support}: a portable component cannot be classified as a host capability.`)
  }
  if (Object.hasOwn(hostCapabilitySubpaths, support) || Object.hasOwn(compositionSupportSubpaths, support)) {
    for (const host of hosts) {
      const pkg = JSON.parse(await readFile(`packages/${host}/package.json`, 'utf8'))
      for (const subpath of [compositionSupportSubpaths[support]?.[host] ?? support].flat()) {
        assert.ok(Object.hasOwn(pkg.exports, './' + subpath), `${support}: missing declared ${host} export ./${subpath}.`)
      }
    }
  }
  const supportEvidence = evidence.support?.[support]
  assert.ok(supportEvidence !== undefined, `${support} host evidence must be declared.`)
  for (const host of hosts) {
    const paths = supportEvidence[host]
    assert.ok(Array.isArray(paths) && paths.length > 0,
      `${support}: ${host} evidence must name at least one test file.`)
    for (const path of paths) {
      assert.equal((await stat(path)).isFile(), true,
        `${support}: missing ${host} evidence ${path}.`)
    }
  }
  if (support === 'virtual') continue
  for (const host of hosts.filter((candidate) => candidate === 'dom' || candidate === 'terminal')) {
    const inputs = supportEvidence.hostInputs?.[host]
    assert.ok(Array.isArray(inputs) && inputs.length > 0,
      `${support}: ${host} host inputs must be declared.`)
    for (const input of inputs) {
      assert.ok(allowedHostInputs[host].has(input),
        `${support}: unsupported ${host} host input ${input}.`)
    }
  }
}

for (const entry of entries) {
  assert.match(entry.id, /^[a-z]+(?:-[a-z]+)*$/, `${entry.id}: invalid component ID.`)
  assert.match(entry.family, /^[a-z]+(?:-[a-z]+)*$/, `${entry.id}: invalid family.`)
  assert.ok(
    entry.standard.startsWith('https://www.w3.org/WAI/ARIA/apg/patterns/')
      || entry.standard.startsWith('docs/'),
    `${entry.id}: standard must be an APG URL or repository document anchor.`,
  )
  assert.ok(Array.isArray(entry.capabilities) && entry.capabilities.length >= 2,
    `${entry.id}: declare at least two semantic capabilities.`)
  assert.equal(new Set(entry.capabilities).size, entry.capabilities.length,
    `${entry.id}: capabilities must be unique.`)
}

const gaps = manifest.migrationGaps
assert.equal(typeof gaps, 'object', 'Migration gaps must be an object.')
for (const [id, componentGaps] of Object.entries(gaps)) {
  assert.ok(ids.includes(id), `${id}: migration gap does not identify a public component.`)
  assert.ok(migrationBaselineIDs.has(id),
    `${id}: new public components cannot enter with migration gaps.`)
  assert.ok(Array.isArray(componentGaps) && componentGaps.length > 0,
    `${id}: migration gap list must not be empty.`)
  assert.equal(new Set(componentGaps).size, componentGaps.length,
    `${id}: migration gaps must be unique.`)
  for (const requirement of componentGaps) {
    assert.ok(requirementSet.has(requirement), `${id}: unknown gap ${requirement}.`)
  }
}

for (const entry of entries) {
  const componentGaps = new Set(gaps[entry.id] ?? [])
  for (const host of ['dom', 'terminal']) {
    if (componentGaps.has(`${host}-scenarios`)) continue
    const scenarios = entry.scenarios?.[host]
    assert.ok(Array.isArray(scenarios) && scenarios.length >= 1,
      `${entry.id}: completed ${host} examples require at least one named scenario.`)
    assert.equal(new Set(scenarios).size, scenarios.length,
      `${entry.id}: ${host} scenario IDs must be unique.`)
  }
}

// Ratchet: a new public component is not part of the migration baseline, so it
// must enter with every requirement already satisfied.
for (const id of canonical) {
  assert.ok(ids.includes(id), `${id}: unaudited public component.`)
}

const tabularProfiles = manifest.tabularProfiles
assert.ok(Array.isArray(tabularProfiles), 'Tabular profiles must be declared.')
assert.deepEqual(
  tabularProfiles.map((entry) => entry.id).sort(),
  ['data-grid', 'data-table', 'data-tree-grid'],
  'Tabular profiles must be exact.',
)
const tabularPackages = ['tabular', 'dom', 'vue']
for (const entry of tabularProfiles) {
  assert.match(entry.id, /^data-(?:table|grid|tree-grid)$/u, `${entry.id}: invalid Tabular profile ID.`)
  assert.ok(Array.isArray(entry.capabilities) && entry.capabilities.length >= 2,
    `${entry.id}: declare Tabular profile capabilities.`)
  assert.equal(new Set(entry.capabilities).size, entry.capabilities.length,
    `${entry.id}: Tabular capabilities must be unique.`)
  assert.ok(entry.standard.startsWith('docs/'), `${entry.id}: Tabular standard must be a repository document.`)
  for (const packageName of tabularPackages) {
    const pkg = JSON.parse(await readFile(`packages/${packageName}/package.json`, 'utf8'))
    const subpath = packageName === 'dom' ? './tabular' : `./${entry.id}`
    assert.ok(pkg.exports?.[subpath] !== undefined,
      `${entry.id}: @sectile/${packageName} subpath missing.`)
  }
  const terminal = JSON.parse(await readFile('packages/terminal/package.json', 'utf8'))
  assert.equal(terminal.exports?.[`./${entry.id}`], undefined,
    `${entry.id}: terminal projection is intentionally unsupported.`)
  const profileEvidence = evidence.tabularProfiles?.[entry.id]
  assert.ok(profileEvidence !== undefined, `${entry.id}: evidence must be declared.`)
  for (const packageName of tabularPackages) {
    const paths = profileEvidence[packageName]
    assert.ok(Array.isArray(paths) && paths.length > 0,
      `${entry.id}: ${packageName} evidence must be declared.`)
    for (const path of paths) assert.equal((await stat(path)).isFile(), true,
      `${entry.id}: missing ${packageName} evidence ${path}.`)
  }
  for (const locale of ['en', 'ko']) {
    const path = profileEvidence.docs?.[locale]
    assert.equal(typeof path, 'string', `${entry.id}: ${locale} documentation must be declared.`)
    assert.equal((await stat(path)).isFile(), true, `${entry.id}: missing documentation ${path}.`)
  }
}

const chartProfiles = manifest.chartProfiles
assert.ok(Array.isArray(chartProfiles), 'Chart profiles must be declared.')
assert.deepEqual(
  chartProfiles.map((entry) => entry.id).sort(),
  ['cartesian-segment', 'grid-cell', 'ordered-series', 'point', 'radial-segment'],
  'Chart profiles must be exact.',
)
for (const entry of chartProfiles) {
  assert.match(entry.id, /^[a-z]+(?:-[a-z]+)*$/u, `${entry.id}: invalid Chart profile ID.`)
  assert.ok(Array.isArray(entry.capabilities) && entry.capabilities.length >= 2,
    `${entry.id}: declare Chart profile capabilities.`)
  assert.equal(new Set(entry.capabilities).size, entry.capabilities.length,
    `${entry.id}: Chart capabilities must be unique.`)
}
assert.deepEqual(manifest.chartHostSupport, {
  owner: '@sectile/chart',
  projections: { dom: '@sectile/dom/chart', vue: '@sectile/vue/chart' },
  excluded: ['terminal'],
}, 'Chart host support must remain focused and omit Terminal parity.')
for (const [packageName, subpath] of [
  ['dom', './chart'],
  ['vue', './chart'],
]) {
  const pkg = JSON.parse(await readFile(`packages/${packageName}/package.json`, 'utf8'))
  assert.ok(pkg.exports?.[subpath] !== undefined, `@sectile/${packageName}/chart subpath missing.`)
}
const terminalPackage = JSON.parse(await readFile('packages/terminal/package.json', 'utf8'))
assert.equal(terminalPackage.exports?.['./chart'], undefined,
  'Terminal Chart projection is intentionally unsupported.')

console.log(`component completeness contract: ${canonical.length} public components, ${tabularProfiles.length} Tabular profiles, ${chartProfiles.length} Chart profiles, ${declaredFamilies.length} evidence families, ${Object.keys(gaps).length} migration entries`)
