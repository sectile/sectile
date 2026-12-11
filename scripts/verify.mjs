import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { withArtifactSession } from './lib/artifact-session.mjs'
import { boundedFailureOutput } from './lib/compact-process.mjs'
import { execFilePortable, spawnSyncPortable } from '../tools/tooling/portable-process.mjs'
import {
  collectDependencyClosure,
  deriveAffectedSelection,
} from './lib/verification-plan.mjs'
import { crossoverGovernedSourcePaths } from './lib/representation-crossovers.mjs'
import { loadPublishedPackageGraph } from './lib/workspace-graph.mjs'
import { runVerificationSteps } from './lib/verification-runner.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const publicationPackDirectory = join(root, '.tasks', 'verification', 'publication-packs')
const consumerBundleBaselinePath = join(root, 'verification', 'consumer-bundles', 'baseline.json')
const consumerBundleTargetFixturesPerUnit = 32
const formConsumerPackages = Object.freeze(['core', 'form', 'temporal', 'dom', 'terminal', 'vue'])
// The Nuxt app's own type check and site build; the reference check reads the generated site.
const opusDocumentationScripts = Object.freeze(['typecheck', 'test:examples', 'check:styles', 'build', 'check:references'])
const rawArguments = process.argv.slice(2).filter((argument) => argument !== '--')
const quietRequested = rawArguments.includes('--quiet')
const verbose = rawArguments.includes('--verbose')
const compatibility = rawArguments.includes('--compat')
const fullRequested = rawArguments.includes('--full')
const releaseRequested = rawArguments.includes('--release')
const explainRequested = rawArguments.includes('--explain')
const continueOnFailure = rawArguments.includes('--continue')
const exactRequested = rawArguments.includes('--exact')
const listUnitsRequested = rawArguments.includes('--list-units')
const unitOptionIndex = rawArguments.indexOf('--unit')
const baseOption = rawArguments.find((argument) => argument.startsWith('--base='))
const prepared = rawArguments.includes('--prepared')
const unitRequested = unitOptionIndex === -1 ? null : rawArguments[unitOptionIndex + 1]
if (unitOptionIndex !== -1 && (unitRequested === undefined || unitRequested.startsWith('--'))) {
  throw new Error('--unit requires one verification unit ID')
}
const parsedArguments = unitOptionIndex === -1
  ? rawArguments
  : rawArguments.filter((_, index) => index !== unitOptionIndex && index !== unitOptionIndex + 1)
const targetArguments = parsedArguments.filter((argument) => !argument.startsWith('--'))
const knownFlags = new Set(['--quiet', '--verbose', '--compat', '--full', '--release', '--explain', '--continue', '--exact', '--list-units', '--prepared'])
const unknownFlags = parsedArguments.filter((argument) => argument.startsWith('--') && !knownFlags.has(argument) && argument !== baseOption)
if (unknownFlags.length > 0) throw new Error(`unexpected verification flags: ${unknownFlags.join(', ')}`)
if (quietRequested && verbose) throw new Error('verification cannot be both quiet and verbose')
if (fullRequested && releaseRequested) throw new Error('verification cannot be both full and release certification')
if (listUnitsRequested && unitRequested !== null) throw new Error('--list-units cannot be combined with --unit')
if (compatibility && (fullRequested || releaseRequested)) {
  throw new Error('compatibility verification cannot be combined with full or release certification')
}
if ((fullRequested || releaseRequested) && targetArguments.length > 0) {
  throw new Error('full and release verification do not accept package targets')
}
if (exactRequested && targetArguments.length === 0) {
  throw new Error('--exact requires at least one package target')
}

const graph = await loadPublishedPackageGraph()
const crossoverManifest = JSON.parse(await readFile(join(root, 'verification', 'representation-crossovers', 'decisions.json'), 'utf8'))
const crossoverGovernedSources = crossoverGovernedSourcePaths(crossoverManifest)
const aliases = new Map(graph.packages.flatMap((entry) => [
  [entry.name, entry.name],
  [entry.directory, entry.name],
  [`packages/${entry.directory}`, entry.name],
]))
aliases.set('docs', '@sectile/legacy-docs')
aliases.set('@sectile/legacy-docs', '@sectile/legacy-docs')

const explicitTargets = new Set(targetArguments.map((argument) => {
  const target = aliases.get(argument)
  if (target === undefined) {
    throw new Error(`unknown verification target: ${argument}; expected ${[...aliases.keys()].join(', ')}`)
  }
  return target
}))
if (compatibility && explicitTargets.has('@sectile/legacy-docs')) {
  throw new Error('compatibility verification accepts published package targets only')
}

const fullRepositoryVerification = fullRequested || releaseRequested
const changedFiles = !fullRepositoryVerification && !compatibility ? collectChangedFiles() : []
const scopedChangedFiles = explicitTargets.size === 0
  ? changedFiles
  : changedFiles.filter((path) => fileMatchesExplicitTargets(path))
const affectedSelection = exactRequested || scopedChangedFiles.length === 0
  ? null
  : deriveAffectedSelection(graph, scopedChangedFiles, { crossoverGovernedSources })
const explicitPackages = [...explicitTargets].filter((name) => name !== '@sectile/legacy-docs')
const selectedPackages = new Set(
  compatibility
    ? explicitTargets.size === 0
      ? graph.packages.map(({ name }) => name)
      : explicitPackages
    : fullRepositoryVerification
      ? graph.packages.map(({ name }) => name)
      : explicitTargets.size > 0
        ? [...explicitPackages, ...(affectedSelection?.selectedPackages ?? [])]
        : affectedSelection?.selectedPackages ?? [],
)
const includeDocumentation = compatibility
  ? false
  : fullRepositoryVerification
    || explicitTargets.has('@sectile/legacy-docs')
    || affectedSelection?.includeDocumentation === true
const buildDocumentationSite = includeDocumentation && (releaseRequested || !fullRepositoryVerification)
const workspaceGates = new Set(exactRequested ? [] : affectedSelection?.workspaceGates ?? [])
const verificationDependencies = new Set(selectedPackages)
if (selectedPackages.has('@sectile/tabular')) verificationDependencies.add('@sectile/dom')
const dependencyClosure = collectDependencyClosure(selectedPackagesGraph(), verificationDependencies, includeDocumentation)
const modeLabel = compatibility
  ? 'runtime compatibility'
  : releaseRequested
    ? 'release certification'
    : fullRequested
      ? 'full deterministic'
      : 'affected'
const targetLabel = fullRepositoryVerification || (compatibility && explicitTargets.size === 0)
  ? 'all packages'
  : explicitTargets.size > 0
    ? [...explicitTargets].join(', ')
    : selectedPackages.size > 0 || includeDocumentation
      ? [...selectedPackages, ...(includeDocumentation ? ['@sectile/legacy-docs'] : [])].join(', ')
      : 'no affected targets'

const packagePipelines = Object.freeze({
  '@sectile/core': [
    'test', 'build', 'typecheck:public:prepared', 'check:contracts', 'check:public-api',
    'check:api-stability', 'check:semantic-api', 'check:laws', 'check:naming',
    'check:layout', 'check:dist-boundary',
    'check:subpaths', 'check:package', releaseRequested ? 'check:verification:determinism' : 'check:verification',
  ],
  '@sectile/chart': ['test', 'build', 'typecheck:public:prepared', 'check:laws', 'check:package'],
  '@sectile/form': [
    'test', 'build', 'check:laws', 'check:package', 'check:public-api',
  ],
  '@sectile/temporal': ['test', 'build', 'check:laws', 'check:package'],
  '@sectile/virtual': ['test', 'build', 'typecheck:public:prepared', 'check:laws', 'check:package'],
  '@sectile/tabular': ['test', 'build', 'check:package'],
  '@sectile/dom': ['test', 'build', 'typecheck:public:prepared'],
  '@sectile/terminal': ['test', 'build', 'typecheck:public:prepared'],
  '@sectile/vue': [
    'test', 'build', 'typecheck:public:prepared', 'check:controlled-reconciliation',
    'check:hydration-contract',
  ],
  // The production build type-checks Opus, and its tests read that output.
  '@sectile/opus': ['build', 'test:prepared', 'check:styles'],
})

const plannedSteps = compatibility ? compatibilitySteps() : verificationSteps()
const plannedUnits = verificationUnits(plannedSteps)
const selectedUnit = unitRequested === null ? null : selectVerificationUnit(plannedUnits, unitRequested)
const steps = selectedUnit === null ? plannedSteps : [unitStep(selectedUnit)]
if (listUnitsRequested) {
  process.stdout.write(`${JSON.stringify({
    mode: modeLabel,
    target: targetLabel,
    units: plannedUnits.map(describeUnit),
  }, null, 2)}\n`)
  process.exitCode = 0
} else if (explainRequested) {
  process.stdout.write(`${JSON.stringify({
    mode: modeLabel,
    target: targetLabel,
    exact: exactRequested,
    changedFiles,
    scopedChangedFiles,
    selectedPackages: [...selectedPackages],
    preparedPackages: graph.order.filter(({ name }) => dependencyClosure.has(name) && !selectedPackages.has(name)).map(({ name }) => name),
    documentation: includeDocumentation,
    documentationSiteBuild: buildDocumentationSite,
    workspaceGates: [...workspaceGates],
    certificationPerformance: releaseRequested,
    failFast: !continueOnFailure,
    selectedUnit: selectedUnit?.id ?? null,
    units: plannedUnits.map(describeUnit),
    stages: steps.map(({ label }) => label),
    commands: steps.flatMap(({ commands }) => commands.map(({ detail }) => detail)),
  }, null, 2)}\n`)
  process.exitCode = 0
} else if (steps.length === 0) {
  console.log('verification skipped: no affected targets')
  process.exitCode = 0
} else {
  const status = await withArtifactSession(
    `${modeLabel} verification (${targetLabel})`,
    () => runVerification(),
  )
  process.exitCode = status
}

function verificationSteps() {
  const result = fullRepositoryVerification
    ? fullPackageWaveSteps((name) => packagePipelines[name])
    : packageSteps((name) => packagePipelines[name])
  if (selectedPackages.has('@sectile/core')) {
    result.push(commandStep('core:module-dag', 'Core module DAG', process.execPath, [join(root, 'scripts/check-core-module-dag.mjs')]))
  }
  if (selectedPackages.has('@sectile/tabular')) {
    result.push(commandStep('tabular:laws', 'Tabular law coverage', process.execPath, [join(root, 'scripts/check-tabular-laws.mjs')]))
    if (!fullRepositoryVerification && !workspaceGates.has('cross-host')) result.push(commandStep('tabular:virtual-witnesses', 'Tabular raw Virtual witnesses', process.execPath, ['--test', join(root, 'verification/cross-host/tabular-virtual.test.mjs')]))
    result.push(commandStep('tabular:implementation', 'Tabular implementation evidence', process.execPath, [join(root, 'scripts/check-tabular-implementation.mjs')]))
  }
  const reproducibleBuilds = reproducibleBuildStep()
  if (reproducibleBuilds !== null) result.push(reproducibleBuilds)
  const publicationArtifacts = publicationArtifactStep()
  if (publicationArtifacts !== null) result.push(publicationArtifacts)
  if (selectedPackages.has('@sectile/vue')) {
    result.push(commandStep('vue:packed-compatibility', 'Vue packed consumer compatibility', process.execPath, [
      join(root, 'scripts', 'consumer-install', 'run.mjs'),
      'compat',
      `--tarball-directory=${publicationPackDirectory}`,
    ], { requires: ['publication-artifacts'] }))
  }
  if (selectedPackages.has('@sectile/form')) {
    result.push(commandStep('form:packed-consumer', 'Form packed consumer verification', process.execPath, [
      join(root, 'verification', 'consumer-install', 'form.mjs'),
      `--tarball-directory=${publicationPackDirectory}`,
    ], { requires: ['publication-artifacts'] }))
  }
  if (selectedPackages.has('@sectile/opus')) {
    result.push(unitStep(verificationUnit('opus:documentation', 'Opus copy and documentation verification', [
      commandEntry('Opus copy', 'pnpm', ['check:copy']),
      // The reference check reads the generated site, so the site build always runs here.
      ...opusDocumentationScripts.map((script) => commandEntry(
        `@sectile/docs ${script}`, 'pnpm', ['--filter', '@sectile/docs', '--silent', 'run', script],
      )),
    ])))
  }
  if (includeDocumentation) {
    const documentationScripts = ['typecheck', 'test']
    if (buildDocumentationSite) documentationScripts.push('build')
    result.push(packageScriptStep('documentation', 'documentation verification', '@sectile/legacy-docs', documentationScripts))
  }
  if (fullRepositoryVerification) result.push(...workspaceContractSteps({ includePerformance: releaseRequested }))
  else result.push(...affectedWorkspaceContractSteps())
  return result
}

function reproducibleBuildStep() {
  const packageNames = graph.order
    .filter(({ name }) => selectedPackages.has(name))
    .map(({ directory }) => directory)
  if (packageNames.length === 0) return null
  return commandStep('reproducible-builds', 'reproducible package builds', process.execPath, [
    join(root, 'scripts', 'check-reproducible-builds.mjs'),
    '--prepared',
    ...packageNames,
  ])
}

function publicationArtifactStep() {
  if (!fullRepositoryVerification && !selectedPackages.has('@sectile/form') && !selectedPackages.has('@sectile/vue')) return null
  const packageNames = fullRepositoryVerification
    ? graph.order.map(({ directory }) => directory)
    : selectedPackages.has('@sectile/form') ? formConsumerPackages : ['core', 'dom', 'vue']
  return commandStep('publication-artifacts', 'prepare publication artifacts', process.execPath, [
    join(root, 'scripts', 'publish-packages.mjs'),
    '--pack-only',
    '--prepared',
    `--pack-destination=${publicationPackDirectory}`,
    ...packageNames.map((name) => `--package=${name}`),
  ])
}

function compatibilitySteps() {
  const result = packageSteps(() => ['test', 'build'])
  if (selectedPackages.has('@sectile/tabular')) {
    result.push(commandStep('tabular:virtual-witnesses', 'Tabular raw Virtual witnesses', process.execPath, ['--test', join(root, 'verification/cross-host/tabular-virtual.test.mjs')]))
  }
  return result
}

function packageSteps(pipelineFor) {
  const result = []
  for (const entry of graph.order) {
    if (!dependencyClosure.has(entry.name)) continue
    if (selectedPackages.has(entry.name)) {
      result.push(packageScriptStep(`package:${entry.directory}`, `verify ${entry.name}`, entry.name, pipelineFor(entry.name)))
    } else {
      result.push(packageScriptStep(`prepare:${entry.directory}`, `prepare ${entry.name}`, entry.name, ['build']))
    }
  }
  return result
}

function fullPackageWaveSteps(pipelineFor) {
  const depthByPackage = new Map()
  const waves = []
  for (const entry of graph.order) {
    const depth = entry.dependencies.reduce(
      (maximum, dependency) => Math.max(maximum, (depthByPackage.get(dependency) ?? -1) + 1),
      0,
    )
    depthByPackage.set(entry.name, depth)
    if (!selectedPackages.has(entry.name)) continue
    waves[depth] ??= { units: [], packages: [] }
    waves[depth].packages.push(entry.name)
    waves[depth].units.push(verificationUnit(
      `package:${entry.directory}`,
      `verify ${entry.name}`,
      packageScriptCommands(entry.name, pipelineFor(entry.name)),
    ))
  }
  return waves.filter(Boolean).map(({ units, packages }, index) => parallelUnitStep(
    `package-wave:${index + 1}`,
    `verify package wave ${index + 1}: ${packages.join(', ')}`,
    units,
  ))
}

function workspaceContractSteps({ includePerformance }) {
  const crossHostTests = crossHostTestPaths()
  const result = [
    commandStep('cross-host', 'cross-host verification', process.execPath, ['--test', '--test-concurrency=1', ...crossHostTests]),
    commandStep('tooling', 'tooling verification', 'pnpm', ['test:tooling']),
    commandStep('semantic-authority', 'semantic authority', 'pnpm', ['check:semantic-authority']),
    commandStep('complexity', 'complexity contracts', process.execPath, [join(root, 'scripts', 'check-complexity-contracts.mjs')]),
    commandStep('algorithm-reuse', 'algorithm reuse inventory', 'pnpm', ['check:algorithm-reuse']),
    commandStep('representation-crossovers', 'representation crossovers', 'pnpm', ['check:crossovers']),
    commandStep('entrypoint-migrations', 'entrypoint migrations', 'pnpm', ['check:entrypoint-migrations']),
    commandStep('source-maps', 'published source maps', process.execPath, [join(root, 'scripts', 'source-map-policy.mjs'), 'check']),
    commandStep('workspace-boundaries', 'workspace boundaries', 'pnpm', ['check:boundaries']),
    commandStep('package-structure', 'package responsibility boundaries', 'pnpm', ['check:package-structure']),
    commandStep('public-signatures', 'public signatures', 'pnpm', ['check:signatures']),
    commandStep('component-completeness', 'component completeness', 'pnpm', ['check:components']),
    commandStep('form-scenarios', 'Form scenario completeness', 'pnpm', ['check:form-scenarios']),
    commandStep('component-public-api', 'component public API', process.execPath, [
      join(root, 'scripts', 'check-component-public-api.mjs'),
    ]),
    commandStep('breaking-changes', 'breaking changes', process.execPath, [join(root, 'scripts', 'check-breaking-changes.mjs')]),
    consumerVerificationStep(),
    commandStep('lifecycle-retention', 'lifecycle retention', 'pnpm', ['check:lifecycle-retention']),
  ]
  if (includePerformance) {
    result.splice(result.length - 1, 0, commandStep('performance-certification', 'performance certification', 'pnpm', ['performance:certify:prepared']))
  }
  return result
}

function affectedWorkspaceContractSteps() {
  const result = []
  const add = (gate, step) => {
    if (workspaceGates.has(gate)) result.push(step)
  }
  add('cross-host', commandStep('cross-host', 'cross-host verification', process.execPath, ['--test', '--test-concurrency=1', ...crossHostTestPaths()]))
  add('tooling', commandStep('tooling', 'tooling verification', 'pnpm', ['test:tooling']))
  add('workspace-boundaries', commandStep('workspace-boundaries', 'workspace boundaries', 'pnpm', ['check:boundaries']))
  add('package-structure', commandStep('package-structure', 'package responsibility boundaries', 'pnpm', ['check:package-structure']))
  add('semantic-authority', commandStep('semantic-authority', 'semantic authority', 'pnpm', ['check:semantic-authority']))
  add('complexity', commandStep('complexity', 'complexity contracts', 'pnpm', ['check:complexity']))
  add('algorithm-reuse', commandStep('algorithm-reuse', 'algorithm reuse inventory', 'pnpm', ['check:algorithm-reuse']))
  add('representation-crossovers', commandStep('representation-crossovers', 'representation crossovers', 'pnpm', ['check:crossovers']))
  add('entrypoint-migrations', commandStep('entrypoint-migrations', 'entrypoint migrations', 'pnpm', ['check:entrypoint-migrations']))
  add('public-signatures', commandStep('public-signatures', 'public signatures', 'pnpm', ['check:signatures']))
  if (workspaceGates.has('consumer-bundles')) {
    for (const { name, directory } of graph.order.filter(({ name }) => selectedPackages.has(name))) {
      result.push(commandStep(
        `consumer-bundles:${directory}`,
        `consumer bundles ${name}`,
        process.execPath,
        [join(root, 'scripts', 'consumer-bundles', 'run.mjs'), 'check', directory],
      ))
    }
  }
  add('form-scenarios', commandStep('form-scenarios', 'Form scenario completeness', 'pnpm', ['check:form-scenarios']))
  return result
}

function consumerVerificationStep() {
  const bundleUnits = consumerBundleUnits(graph.order)
  const installUnit = verificationUnit('consumer-install', 'consumer install', [commandEntry(
    'consumer install',
    process.execPath,
    [
      join(root, 'scripts', 'consumer-install', 'run.mjs'),
      'check',
      `--tarball-directory=${publicationPackDirectory}`,
    ],
  )], { requires: ['publication-artifacts'] })
  const bundleCommand = commandEntry('consumer bundles', process.execPath, [
    join(root, 'scripts', 'consumer-bundles', 'run.mjs'),
    'check',
  ])
  const installCommand = installUnit.commands[0]
  return Object.freeze({
    id: 'consumer-verification',
    label: 'consumer verification',
    commands: Object.freeze([bundleCommand, installCommand]),
    lanes: Object.freeze([
      Object.freeze([bundleCommand]),
      Object.freeze([installCommand]),
    ]),
    parallel: true,
    units: Object.freeze([...bundleUnits, installUnit]),
  })
}

function consumerBundleUnits(entries) {
  const baseline = JSON.parse(readFileSync(consumerBundleBaselinePath, 'utf8'))
  return Object.freeze(entries.flatMap(({ name, directory }) => {
    const fixtureCount = baseline.fixtures.filter((fixture) => fixture.package === directory).length
    if (fixtureCount === 0) throw new Error(`${name}: consumer bundle baseline has no fixtures`)
    const shardCount = Math.max(1, Math.ceil(fixtureCount / consumerBundleTargetFixturesPerUnit))
    return Array.from({ length: shardCount }, (_, index) => {
      const shardIndex = index + 1
      const suffix = shardCount === 1 ? '' : `:${shardIndex}-of-${shardCount}`
      const shardArguments = shardCount === 1 ? [] : [`--shard=${shardIndex}/${shardCount}`]
      return verificationUnit(
        `consumer-bundles:${directory}${suffix}`,
        `consumer bundles ${name}${shardCount === 1 ? '' : ` shard ${shardIndex}/${shardCount}`}`,
        [commandEntry(`consumer bundles ${name}${shardCount === 1 ? '' : ` shard ${shardIndex}/${shardCount}`}`, process.execPath, [
          join(root, 'scripts', 'consumer-bundles', 'run.mjs'),
          'check',
          directory,
          ...shardArguments,
        ])],
      )
    })
  }))
}

function crossHostTestPaths() {
  return readdirSync(join(root, 'verification', 'cross-host'))
    .filter((file) => file.endsWith('.test.mjs'))
    .sort()
    .map((file) => join(root, 'verification', 'cross-host', file))
}

function packageScriptStep(id, label, packageName, scripts) {
  return unitStep(verificationUnit(id, label, packageScriptCommands(packageName, scripts)))
}

function packageScriptCommands(packageName, scripts) {
  return scripts.filter((script) => !prepared || script !== 'build').map((script) => commandEntry(
    `${packageName} ${script}`,
    'pnpm',
    ['--filter', packageName, '--silent', 'run', prepared && script === 'test' && graph.packages.some(entry => entry.name === packageName) ? 'test:prepared' : script],
  ))
}

function commandStep(id, label, command, args, options = {}) {
  return unitStep(verificationUnit(id, label, [commandEntry(label, command, args)], options))
}

function verificationUnit(id, label, commands, { requires = [] } = {}) {
  return Object.freeze({
    id,
    label,
    commands: Object.freeze(commands),
    requires: Object.freeze(requires),
  })
}

function unitStep(unit) {
  return Object.freeze({ ...unit, units: Object.freeze([unit]) })
}

function parallelUnitStep(id, label, units) {
  return parallelUnitLanesStep(id, label, units.map((unit) => [unit]))
}

function parallelUnitLanesStep(id, label, unitLanes) {
  const frozenUnitLanes = Object.freeze(unitLanes.map((lane) => Object.freeze(lane)))
  const units = Object.freeze(frozenUnitLanes.flat())
  const frozenLanes = Object.freeze(frozenUnitLanes.map((lane) => Object.freeze(lane.flatMap((unit) => unit.commands))))
  return Object.freeze({
    id,
    commands: Object.freeze(frozenLanes.flat()),
    label,
    lanes: frozenLanes,
    parallel: true,
    units,
  })
}

function verificationUnits(steps_) {
  const units = steps_.flatMap((step) => step.units ?? [step])
  const ids = new Set()
  for (const unit of units) {
    if (ids.has(unit.id)) throw new Error(`duplicate verification unit ID: ${unit.id}`)
    ids.add(unit.id)
  }
  for (const unit of units) {
    for (const requiredID of unit.requires) {
      if (!ids.has(requiredID)) throw new Error(`verification unit ${unit.id} requires missing unit ${requiredID}`)
    }
  }
  return Object.freeze(units)
}

function selectVerificationUnit(units, id) {
  const unit = units.find((candidate) => candidate.id === id)
  if (unit === undefined) {
    throw new Error(`unknown verification unit: ${id}; expected ${units.map(({ id: unitID }) => unitID).join(', ')}`)
  }
  return unit
}

function describeUnit(unit) {
  return Object.freeze({
    id: unit.id,
    label: unit.label,
    requires: unit.requires,
    commands: unit.commands.map(({ detail }) => detail),
    execution: unit.commands.map(({ command, args }) => ({ command, args })),
  })
}

function commandEntry(detail, command, args) {
  return Object.freeze({ args, command, detail })
}

async function runVerification() {
  const verificationStartedAt = performance.now()
  const startedAt = new Date().toISOString()
  const runID = `${startedAt.replaceAll(':', '-').replaceAll('.', '-')}-${process.pid}`
  const commandOrder = new Map(steps.flatMap(({ commands }) => commands).map((entry, index) => [entry, index]))
  const commandResults = new Array(commandOrder.size)
  const report = (status, completedAt = null) => {
    const commands = commandResults.filter((command) => command !== undefined)
    return {
      schemaVersion: 1,
      runID,
      mode: modeLabel,
      target: targetLabel,
      startedAt,
      completedAt,
      status,
      stageCount: steps.length,
      commandCount: commands.length,
      failureCount: commands.filter((command) => command.status === 'failed').length,
      commands,
      performanceComparison: releaseRequested ? '.tasks/performance/latest-comparison.json' : null,
    }
  }
  const recordCommandResult = (commandEntry, commandStartedAt, result) => {
    const index = commandOrder.get(commandEntry)
    if (index === undefined) throw new Error(`verification command is not part of the plan: ${commandEntry.detail}`)
    commandResults[index] = {
      detail: commandEntry.detail,
      command: commandEntry.command,
      args: commandEntry.args,
      status: result.error === undefined && result.status === 0 ? 'passed' : 'failed',
      exitCode: result.status ?? null,
      signal: result.signal ?? null,
      elapsedSeconds: elapsedNumber(commandStartedAt),
      error: result.error?.message ?? null,
      stdout: result.status === 0 ? null : boundedFailureOutput(result.stdout),
      stderr: result.status === 0 ? null : boundedFailureOutput(result.stderr),
    }
    writeVerificationReport(report('running'))
    return result
  }
  writeVerificationReport(report('running'))
  if (verbose) console.log(`verification: ${modeLabel} (${targetLabel}) on ${process.version}`)
  if (selectedUnit === null) cleanGeneratedOutputs()

  const result = await runVerificationSteps(steps, {
    continueOnFailure,
    onFailure: ({ command, result: commandResult, startedAt }) => {
      reportFailure(command.detail, startedAt, commandResult)
    },
    onStep: (step, index, total) => {
      if (!quietRequested) console.log(`[${index + 1}/${total}] ${step.label}`)
    },
    run: (commandEntry) => {
      const { detail, command, args } = commandEntry
      if (verbose) console.log(`  ${detail}`)
      const commandStartedAt = performance.now()
      const result = spawnSyncPortable(command, args, {
        cwd: root,
        encoding: 'utf8',
        maxBuffer: 32 * 1_024 * 1_024,
        stdio: verbose ? 'inherit' : ['ignore', 'pipe', 'pipe'],
      })
      return recordCommandResult(commandEntry, commandStartedAt, result)
    },
    runAsync: async (commandEntry) => {
      const { detail, command, args } = commandEntry
      if (verbose) console.log(`  ${detail}`)
      const commandStartedAt = performance.now()
      const result = await runAsyncCommand(command, args)
      if (verbose && result.stdout) process.stdout.write(String(result.stdout))
      if (verbose && result.stderr) process.stderr.write(String(result.stderr))
      return recordCommandResult(commandEntry, commandStartedAt, result)
    },
  })
  writeVerificationReport(report(result.status === 0 ? 'passed' : 'failed', new Date().toISOString()))
  if (result.status !== 0) {
    console.error(`verification failed: ${result.failures.length} command(s) across ${steps.length} stages (${elapsedSeconds(verificationStartedAt)}s)`)
    return result.status
  }

  console.log(`verification passed: ${steps.length} stages (${elapsedSeconds(verificationStartedAt)}s)`)
  return 0
}


async function runAsyncCommand(command, args) {
  try {
    const result = await execFilePortable(command, args, {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 32 * 1_024 * 1_024,
    })
    return { error: undefined, status: 0, signal: null, stdout: result.stdout ?? '', stderr: result.stderr ?? '' }
  } catch (error) {
    const exitCode = typeof error?.code === 'number' ? error.code : null
    return {
      error: exitCode === null ? error : undefined,
      status: exitCode,
      signal: error?.signal ?? null,
      stdout: error?.stdout ?? '',
      stderr: error?.stderr ?? '',
    }
  }
}

function writeVerificationReport(report) {
  const directory = join(root, '.tasks', 'verification')
  const runsDirectory = join(directory, 'runs')
  const output = `${JSON.stringify(report, null, 2)}\n`
  mkdirSync(runsDirectory, { recursive: true })
  writeReport(join(runsDirectory, `${report.runID}.json`), output)
  writeReport(join(directory, 'latest.json'), output)
}

function writeReport(path, output) {
  const temporary = `${path}.tmp-${process.pid}`
  writeFileSync(temporary, output, 'utf8')
  renameSync(temporary, path)
}

function cleanGeneratedOutputs() {
  for (const entry of graph.order) {
    if (!dependencyClosure.has(entry.name)) continue
    rmSync(join(root, 'packages', entry.directory, 'dist'), { recursive: true, force: true })
    rmSync(join(root, 'packages', entry.directory, '.verification-dist'), { recursive: true, force: true })
  }
  rmSync(publicationPackDirectory, { recursive: true, force: true })
  if (includeDocumentation) rmSync(join(root, 'docs', 'dist'), { recursive: true, force: true })
}

function fileMatchesExplicitTargets(path) {
  for (const target of explicitTargets) {
    if (target === '@sectile/legacy-docs') {
      if (path === 'docs' || path.startsWith('docs/')) return true
      continue
    }
    const entry = graph.byName.get(target)
    if (entry === undefined) continue
    if (path.startsWith(`packages/${entry.directory}/`)) return true
    if (path.startsWith(`docs/packages/${entry.directory}/`)) return true
    if (path.startsWith(`verification/complexity-contracts/${entry.directory}/`)) return true
    if (path.startsWith(`verification/consumer-bundles/${entry.directory}/`)) return true
    if (path.endsWith(`/breaking-changes/${entry.directory}.json`)) return true
  }
  return false
}

function collectChangedFiles() {
  if (baseOption !== undefined) {
    const requested = baseOption.slice('--base='.length)
    if (!/^[0-9a-f]{40}$/u.test(requested)) throw new Error('--base requires a full commit SHA')
    return (gitOutput(['diff', '--name-only', '--diff-filter=ACDMRTUXB', `${requested}...HEAD`], false) ?? '').split(/\r?\n/u).filter(Boolean)
  }
  const upstream = gitOutput(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'], true)
  let base = 'HEAD'
  if (upstream !== null) {
    const mergeBase = gitOutput(['merge-base', 'HEAD', upstream], true)
    if (mergeBase !== null) base = mergeBase
  }
  const tracked = gitOutput(['diff', '--name-only', '--diff-filter=ACDMRTUXB', base], false) ?? ''
  const untracked = gitOutput(['ls-files', '--others', '--exclude-standard'], false) ?? ''
  return [...new Set(`${tracked}\n${untracked}`.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean))].sort()
}

function gitOutput(args, allowFailure) {
  const result = spawnSyncPortable('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  if (result.error === undefined && result.status === 0) return String(result.stdout).trim()
  if (allowFailure) return null
  throw result.error ?? new Error(`git ${args.join(' ')} failed: ${String(result.stderr).trim()}`)
}

function selectedPackagesGraph() {
  return graph
}

function reportFailure(detail, startedAt, result) {
  console.error(`verification failed: ${detail} (${elapsedSeconds(startedAt)}s)`)
  if (verbose) return
  writeFailureChannel('stdout', result.stdout)
  writeFailureChannel('stderr', result.stderr)
}

function writeFailureChannel(name, value) {
  const output = boundedFailureOutput(value)
  if (!output) return
  process.stderr.write(`\n${name}:\n${output}${output.endsWith('\n') ? '' : '\n'}`)
}

function elapsedSeconds(startedAt) {
  return ((performance.now() - startedAt) / 1_000).toFixed(1)
}

function elapsedNumber(startedAt) {
  return Number(((performance.now() - startedAt) / 1_000).toFixed(3))
}
