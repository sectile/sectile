import assert from 'node:assert/strict'

// Preserve package-local absolute ceilings when moving their enforcement here.
// Relative category budgets still apply; a report must satisfy both policies.
const absoluteCategoryCeilings = Object.freeze({
  // The layer close reasons, the hidden and focus-leave policies and the leave-focus event bring the
  // declarations to 201,695 bytes, past the former 201,000 ceiling. They are public types of the layer stack.
  // The toast policy for persistent toasts, with its documentation, brings them to 202,322 bytes.
  // The entries for a source, a paged source and the numbers of a field in a locale bring them to 219,483 bytes
  // (docs/engineering/package-boundary.md).
  // The controllers of the choice controls, which DOM, Terminal and Vue share, bring them to 250,194 bytes
  // (docs/engineering/package-boundary.md).
  // The controllers of the tree, the grids and the feed, and the rules of an edited cell, bring them to 289,050 bytes
  // (docs/engineering/package-boundary.md).
  // The controllers of the carousel, the tags input and the editable bring them to 299,878 bytes
  // (docs/engineering/package-boundary.md).
  // The controllers of the sliders, the splitter and the spin button bring them to 308,850 bytes
  // (docs/engineering/package-boundary.md).
  // The controllers of the number and the quantity field, with the rules of a typed number, bring them to 322,371 bytes
  // (docs/engineering/package-boundary.md).
  // The controllers of the pin input and the color picker bring them to 328,166 bytes
  // (docs/engineering/package-boundary.md).
  // The order in which a change is told, the search by name and the controllers of the toasts and the timer bring them
  // to 345,149 bytes (docs/engineering/package-boundary.md).
  // The controller of the menus brings them to 353,681 bytes (docs/engineering/package-boundary.md).
  // The controllers of the popups and of the controls with one value bring them to 367,182 bytes
  // (docs/engineering/package-boundary.md).
  // The controller of the combobox brings them to 376,848 bytes (docs/engineering/package-boundary.md).
  // The steps of a reorder and the record types of its tree bring them to 380,447 bytes
  // (docs/engineering/package-boundary.md).
  // The highlight that an owner holds and the selection mode of a toggle group bring them to 393,170 bytes
  // (docs/engineering/package-boundary.md).
  core: { declarations: 396_000, sourceMaps: 570_000 },
  // What a frame on the way says of the ends of its lines, the range of its cells and the ticks that leave brings the
  // declarations from 119,694 to 121,060 bytes (docs/engineering/package-boundary.md).
  // One file for each kind of layer brings the declarations to 152,868 and the source maps from 347,572 to 365,613 bytes
  // (docs/engineering/package-boundary.md).
  chart: { declarations: 154_000, sourceMaps: 368_000 },
  form: { declarations: 35_000, sourceMaps: 80_000 },
  // Declarations were 118,450 bytes before the virtual layouts and are 125,203 after them (docs/decisions/tabular-async-first-budgets.md).
  // The interchange subpath, the cell range and the rows access bring the declarations to 149,410 bytes (docs/decisions/tabular-async-first-budgets.md).
  // The explicit sort direction of `toggle-column-sort` brings them to 150,655 bytes (docs/decisions/tabular-async-first-budgets.md).
  // The review fixes of the access, policy, pinned width and capability paths (the pinned extents function and the
  // documentation of the date and cursor semantics) bring them to 152,018 bytes (docs/decisions/tabular-async-first-budgets.md).
  // The group selection projection with the busy and blocked facts of one group and the documentation of the
  // group status bring them to 152,595 bytes (docs/decisions/tabular-async-first-budgets.md).
  // The window block cache keeping the block of the cursor and edit rows of a grid brings them to 152,892 bytes.
  // The columns a source names before its first answer and the entry that converts a query to URL parameters and back
  // (`./params`, 3,177 bytes) bring them to 156,815 bytes.
  // Reading an answer by Core's rule for pages, and settling its counts, brings them to 163,754 bytes
  // (docs/engineering/package-boundary.md).
  // The text of a cell beside its value and the rows that a source removed bring them to 166,613 bytes
  // (docs/engineering/package-boundary.md).
  // The repaired findings that needed no new owner bring the declarations to 170,464 and the source maps from 257,099 to
  // 266,038 bytes (docs/engineering/package-boundary.md).
  tabular: { declarations: 172_000, sourceMaps: 268_000 },
  // The week pickers and the calendar period helpers (`createDatePeriodRange`, `createCalendarPeriodPolicies`) bring the
  // declarations from 64,861 to 69,673 bytes.
  // The list of months and the weeks of one month bring them to 73,169 bytes (docs/engineering/package-boundary.md).
  // The controllers of fields, calendars and pickers, whose contracts DOM and Terminal declared before, bring them to
  // 147,034 bytes (docs/engineering/package-boundary.md).
  temporal: { declarations: 149_000, sourceMaps: 220_000 },
  // The incremental preserve-lanes masonry splice (`spliceMasonryLanes` and its packed lane assignments) brings the
  // declarations to 59,750 bytes, and the targets beside pinned tracks to 61,176 (docs/engineering/package-boundary.md).
  virtual: { declarations: 63_000, sourceMaps: 175_000 },
})

const payloadCategories = Object.freeze(['runtimeJS', 'declarations', 'sourceMaps'])

// Every published package ships without third-party runtime dependencies,
// except the styled Opus tier (docs/engineering/package-boundary.md, "December
// 2026 Opus styled tier"): its icon components need @lucide/vue, and its Vite
// and Nuxt integrations need the rest. The set is exact, so any addition fails.
const thirdPartyRuntimeAllowlist = Object.freeze({
  opus: Object.freeze(['@lucide/vue', 'postcss', 'postcss-value-parser', 'unimport', 'unplugin-vue-components']),
})

// Dependencies removed from the Sectile closure must not return through any install witness.
const removedDependencies = Object.freeze(['colord', '@standard-schema/spec', '@floating-ui/dom', '@floating-ui/core', '@floating-ui/utils'])

export function assertThirdPartyRuntime(packageName, manifest) {
  const thirdPartyRuntime = Object.keys(manifest.dependencies ?? {})
    .filter((dependency) => !dependency.startsWith('@sectile/'))
    .sort()
  assert.deepEqual(thirdPartyRuntime, thirdPartyRuntimeAllowlist[packageName] ?? [], `${packageName}: third-party runtime dependency set drifted`)
}

function assertInstalledFootprint(label, report, before, installedBaseline) {
  for (const dependency of removedDependencies) {
    assert.equal(report.dependencyNames.includes(dependency), false, `${label}: ${dependency} remains installed`)
  }
  assert.ok(Number.isSafeInteger(report.installedPayloadBytes) && report.installedPayloadBytes >= 0, `${label}: invalid installed payload bytes`)
  assert.ok(report.installedPayloadBytes <= Math.ceil(installedBaseline * 1.05) + 1024, `${label}: installed payload budget exceeded`)
  assert.deepEqual(report.dependencyNames.filter((name) => !before.dependencyNames.includes(name)), [], `${label}: dependency tree expanded`)
}

function packageManagers(installs, label) {
  assert.ok(Array.isArray(installs), `${label} installs missing`)
  return installs.map(({ packageManager }) => packageManager).sort()
}

function payloadBytes(report) {
  return payloadCategories.reduce((total, category) => {
    const bytes = report.categories[category].bytes
    assert.ok(Number.isSafeInteger(bytes) && bytes >= 0, `${category}: invalid payload bytes`)
    return total + bytes
  }, 0)
}

/** One owner for the recorded delivered-payload allowance. */
export function packedPayloadCeiling(report) {
  return Math.ceil(payloadBytes(report) * 1.05) + 32
}

export function validateInstallBaseline(baseline, current) {
  assert.equal(baseline.schemaVersion, 2, 'unsupported install baseline schema')
  assert.equal(current.schemaVersion, 2, 'unsupported current install schema')
  assert.deepEqual(current.installs.map(({ packageManager }) => packageManager).sort(), baseline.installs.map(({ packageManager }) => packageManager).sort(), 'install package-manager coverage drifted')
  assert.deepEqual(Object.keys(current.packages).sort(), Object.keys(baseline.packages).sort(), 'packed package coverage drifted')
  for (const [packageName, report] of Object.entries(current.packages)) {
    const before = baseline.packages[packageName]
    // Packed metadata is reported separately; the same allowance now protects
    // only the delivered payload, in addition to the individual category gates.
    assert.ok(payloadBytes(report) <= packedPayloadCeiling(before), `${packageName}: payload budget exceeded`)
    // Core measures 1,507,930 bytes with the controllers of the choice controls, the tree, the grids, the feed, the
    // carousel, the tags input, the editable, the sliders, the splitter, the spin button, the number field, the
    // quantity field, the pin input, the color picker, the toasts, the timer, the menus, the popups, the disclosure,
    // the checked controls, the combobox, the transfer and the text, and with the search by name
    // (docs/engineering/package-boundary.md).
    if (packageName === 'core') assert.ok(payloadBytes(report) < 1_515_000, 'core: absolute payload ceiling exceeded')
    for (const category of payloadCategories) {
      const actualBytes = report.categories[category].bytes
      const baselineBytes = before.categories[category].bytes
      const ceilingBytes = Math.ceil(baselineBytes * 1.05) + 32
      assert.ok(actualBytes <= ceilingBytes, `${packageName}: ${category} packed budget exceeded: ${actualBytes} bytes > ${ceilingBytes} byte ceiling (baseline ${baselineBytes})`)
      const absoluteCeiling = absoluteCategoryCeilings[packageName]?.[category]
      if (absoluteCeiling !== undefined) {
        assert.ok(actualBytes < absoluteCeiling, `${packageName}: ${category} absolute ceiling exceeded: ${actualBytes} bytes >= ${absoluteCeiling}`)
      }
    }
  }
  for (const report of current.installs) {
    const before = baseline.installs.find(({ packageManager }) => packageManager === report.packageManager)
    assert.ok(before !== undefined, `${report.packageManager}: install baseline missing`)
    assert.deepEqual(report.optionalPeersPresent, [], `${report.packageManager}: optional domain peer installed unexpectedly`)
    // Older reports include metadata in installedBytes. Subtract the known
    // Sectile metadata; remaining third-party metadata makes this a conservative
    // upper bound until a separately approved payload baseline is recorded.
    const knownMetadata = ['core', 'dom', 'vue'].reduce((total, name) => total + (baseline.packages[name]?.categories.other.bytes ?? 0), 0)
    const installedBaseline = before.installedPayloadBytes ?? Math.max(0, before.installedBytes - knownMetadata)
    assertInstalledFootprint(report.packageManager, report, before, installedBaseline)
  }
  // The Opus witness installs the styled tier with its full Sectile closure from
  // the packed tarballs. Its baseline starts with recorded payload bytes.
  assert.deepEqual(packageManagers(current.opusInstalls, 'current Opus'), packageManagers(baseline.opusInstalls, 'baseline Opus'), 'Opus install package-manager coverage drifted')
  for (const report of current.opusInstalls) {
    const label = `opus ${report.packageManager}`
    const before = baseline.opusInstalls.find(({ packageManager }) => packageManager === report.packageManager)
    assert.ok(Number.isSafeInteger(before.installedPayloadBytes), `${label}: install baseline missing payload bytes`)
    assertInstalledFootprint(label, report, before, before.installedPayloadBytes)
  }
}
