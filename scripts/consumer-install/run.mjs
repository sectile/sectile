#!/usr/bin/env node
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, readdir, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { assertThirdPartyRuntime, validateInstallBaseline } from './check.mjs'
import { inspectPackedPackageDirectory, packageMetadataFiles } from '../lib/packed-package-contract.mjs'
import { opusTypeCompilers, verifyOpusConsumerTypes } from '../../verification/consumer-install/opus/check-npm-types.mjs'
import { execFilePortable } from '../../tools/tooling/portable-process.mjs'
import { publishedPackageDirectories } from '../lib/published-packages.mjs'
import { loadWorkspacePackageVersions } from '../lib/workspace-graph.mjs'
import { explicitWorkspaceCaretFloor } from '../lib/release-set.mjs'

const repoRoot = resolve('.')
const vueConsumerTypeScript = '5.7.3'
const mode = process.argv[2] ?? 'check'
assert.ok(['record', 'check', 'compat'].includes(mode), 'Usage: run.mjs <record|check|compat> [--report=<new-path>] [--tarball-directory=<directory>]')
const baselinePath = resolve(repoRoot, 'verification/consumer-install/baseline.json')
const reportArguments = process.argv.slice(3).filter(argument => argument.startsWith('--report='))
assert.ok(reportArguments.length <= 1, 'consumer install verification accepts at most one --report option')
const reportArgument = reportArguments[0]?.slice('--report='.length)
assert.notEqual(reportArgument, '', 'consumer install report requires a new output path')
const reportPath = reportArgument === undefined ? undefined : resolve(repoRoot, reportArgument)
assert.notEqual(reportPath, baselinePath, 'a diagnostic report cannot overwrite the canonical install baseline')
assert.ok(mode !== 'compat' || reportPath === undefined, '--report is available for footprint checks only')
const tarballDirectoryArgument = process.argv.slice(3)
  .find((argument) => argument.startsWith('--tarball-directory='))
const unexpectedArguments = process.argv.slice(3).filter((argument) => (
  argument !== '--'
  && argument !== tarballDirectoryArgument
  && argument !== reportArguments[0]
))
assert.deepEqual(unexpectedArguments, [], `unexpected consumer-install arguments: ${unexpectedArguments.join(', ')}`)
if (tarballDirectoryArgument !== undefined) {
  assert.notEqual(tarballDirectoryArgument.slice('--tarball-directory='.length), '', '--tarball-directory requires a directory')
}
const suppliedTarballDirectory = tarballDirectoryArgument === undefined
  ? null
  : resolve(repoRoot, tarballDirectoryArgument.slice('--tarball-directory='.length))
const temporaryRoot = await mkdtemp(join(tmpdir(), 'sectile-consumer-install-'))
if (process.env['SECTILE_KEEP_INSTALL'] === '1') process.stderr.write(`consumer install temp: ${temporaryRoot}\n`)
try {
  const packDirectory = suppliedTarballDirectory ?? join(temporaryRoot, 'packs')
  await mkdir(packDirectory, { recursive: true })
  const packageNames = mode === 'compat' ? ['core', 'dom', 'vue'] : publishedPackageDirectories
  const sourceManifests = {}
  for (const packageName of packageNames) {
    const manifest = JSON.parse(await readFile(resolve(repoRoot, `packages/${packageName}/package.json`), 'utf8'))
    sourceManifests[packageName] = manifest
    assertThirdPartyRuntime(packageName, manifest)
  }
  const workspaceVersions = loadWorkspacePackageVersions(repoRoot)
  const vueRange = sourceManifests.vue.peerDependencies.vue
  const minimumVue = minimumVuePeer(sourceManifests.vue)
  const tarballs = {}
  for (const packageName of packageNames) {
    if (suppliedTarballDirectory === null) await run('pnpm', ['--filter', `@sectile/${packageName}`, 'pack', '--pack-destination', packDirectory], repoRoot)
    const expectedTarball = `sectile-${packageName}-${sourceManifests[packageName].version}.tgz`
    const candidates = (await readdir(packDirectory)).filter((name) => name === expectedTarball)
    assert.equal(candidates.length, 1, `${packageName}: expected current packed tarball ${expectedTarball}`)
    tarballs[packageName] = join(packDirectory, candidates[0])
  }
  const packages = {}
  for (const packageName of packageNames) packages[packageName] = await inspectTarball(
    temporaryRoot, packageName, tarballs[packageName], sourceManifests[packageName], workspaceVersions,
  )
  const vuePackages = Object.fromEntries(['core', 'dom', 'vue'].map(name => [`@sectile/${name}`, `file:${tarballs[name]}`]))
  if (mode === 'compat') {
    const floors = Object.fromEntries(Object.entries(sourceManifests.vue.dependencies).map(([name, range]) => {
      const floor = explicitWorkspaceCaretFloor(range)
      assert.ok(floor, `${name} must declare a minimum workspace version`)
      return [name, floor]
    }))
    const minimumPackages = { ...vuePackages }
    for (const [name, floor] of Object.entries(floors)) {
      // Test the candidate bytes at their own version and fetch older supported floors from npm.
      if (floor !== workspaceVersions.get(name)) minimumPackages[name] = floor
    }
    const versions = [
      await verifyVueCompatibility(temporaryRoot, 'minimum', minimumVue, minimumPackages, floors),
      await verifyVueCompatibility(temporaryRoot, 'latest', vueRange, vuePackages),
    ]
    assert.equal(versions[0].vue, minimumVue, 'minimum Vue fixture installed a different version')
    console.log(JSON.stringify({ status: 'passed', mode, versions }))
  } else {
    // Keep the two real package-manager witnesses without overlapping install heaps.
    const installs = []
    for (const packageManager of ['npm', 'pnpm']) {
      installs.push(await inspectVueInstall(temporaryRoot, packageManager, tarballs, vuePackages, minimumVue))
    }
    // Opus depends on every Sectile package except Terminal; each one comes from
    // its packed tarball, never from the registry.
    const sectileTarballs = Object.fromEntries(packageNames.filter((name) => name !== 'terminal')
      .map((name) => [`@sectile/${name}`, tarballs[name]]))
    const minimumOpusVue = minimumVuePeer(sourceManifests.opus)
    const opusInstalls = []
    for (const packageManager of ['npm', 'pnpm']) {
      opusInstalls.push(await inspectOpusInstall(temporaryRoot, packageManager, sectileTarballs, minimumOpusVue))
    }
    const report = Object.freeze({ schemaVersion: 2, packages, installs, opusInstalls })
    // Preserve complete observations even when admission against historical budgets fails.
    if (reportPath !== undefined) await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, { flag: 'wx' })
    // A record is measured against itself, so only the absolute ceilings can refuse it.
    validateInstallBaseline(mode === 'record' ? report : JSON.parse(await readFile(baselinePath, 'utf8')), report)
    // The Opus consumer type matrix: one isolated consumer per compiler, run in
    // sequence so their installs and compiler heaps never overlap.
    for (const compiler of opusTypeCompilers) {
      await verifyOpusConsumerTypes({ root: temporaryRoot, compiler, tarballs: sectileTarballs, npmCache: join(temporaryRoot, 'npm-cache') })
    }
    if (mode === 'record') await writeFile(baselinePath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
    console.log(JSON.stringify({ status: 'passed', mode, packages: packageNames.length, installs: installs.length, opusInstalls: opusInstalls.length, opusTypeCompilers }))
  }
} finally {
  if (process.env['SECTILE_KEEP_INSTALL'] !== '1') await rm(temporaryRoot, { recursive: true, force: true })
}

async function installVue(root, label, packageManager, packageSpecs, vueVersion, compilerVersion) {
  const directory = join(root, `install-${label}`)
  await mkdir(directory)
  await writeFile(join(directory, 'package.json'), `${JSON.stringify({
    private: true,
    type: 'module',
    dependencies: { ...packageSpecs, vue: vueVersion },
    ...(compilerVersion === undefined ? {} : { devDependencies: { typescript: compilerVersion } }),
    pnpm: {
      overrides: {
        '@sectile/core': packageSpecs['@sectile/core'],
        '@sectile/dom': packageSpecs['@sectile/dom'],
      },
    },
  }, null, 2)}\n`)
  if (packageManager === 'npm') {
    await run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false', '--omit=optional', '--strict-peer-deps', '--cache', join(root, 'npm-cache')], directory)
  } else {
    await writeFile(join(directory, 'pnpm-workspace.yaml'), [
      "packages: ['.']",
      'autoInstallPeers: false',
      'overrides:',
      `  '@sectile/core': ${JSON.stringify(packageSpecs['@sectile/core'])}`,
      `  '@sectile/dom': ${JSON.stringify(packageSpecs['@sectile/dom'])}`,
      '',
    ].join('\n'))
    await run('pnpm', ['--store-dir', resolve(repoRoot, '.pnpm-store'), 'install', '--ignore-scripts', '--no-frozen-lockfile', '--config.optional=false', '--config.auto-install-peers=false'], directory)
  }
  return directory
}

async function verifyVueCompatibility(root, label, spec, packageSpecs, floors = {}) {
  const directory = await installVue(root, label, 'npm', packageSpecs, spec, vueConsumerTypeScript)
  const requireFromVue = createRequire(join(directory, 'node_modules/@sectile/vue/package.json'))
  const requiredPackages = {}
  for (const name of Object.keys(packageSpecs).filter(name => name !== '@sectile/vue')) {
    const { version } = requireFromVue(`${name}/package.json`)
    if (Object.hasOwn(floors, name)) assert.equal(version, floors[name], `${label}: Vue resolved a different ${name} version`)
    requiredPackages[name] = version
  }
  const manifest = JSON.parse(await readFile(join(directory, 'node_modules/vue/package.json'), 'utf8'))
  const renderer = JSON.parse(await readFile(join(directory, 'node_modules/@vue/server-renderer/package.json'), 'utf8'))
  assert.equal(renderer.version, manifest.version, `${label}: Vue and its SSR renderer must match`)
  const happyDOM = pathToFileURL(resolve(repoRoot, 'packages/vue/node_modules/happy-dom/lib/index.js')).href
  await run(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { Window } from ${JSON.stringify(happyDOM)};
    const window = new Window();
    Object.assign(globalThis, {
      window, document: window.document, Node: window.Node, Element: window.Element,
      HTMLElement: window.HTMLElement, SVGElement: window.SVGElement,
    });
    const { createSSRApp, h, nextTick } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const { CheckboxRoot } = await import('@sectile/vue/checkbox');
    await import('@sectile/vue/pagination');
    await import('@sectile/vue/tags-input');
    const root = { render: () => h(CheckboxRoot, { defaultValue: true }, () => 'Packed checkbox') };
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = await renderToString(createSSRApp(root));
    const checkbox = container.querySelector('[role=checkbox]');
    assert.equal(checkbox?.getAttribute('aria-checked'), 'true');
    const app = createSSRApp(root);
    const warnings = [];
    app.config.warnHandler = (message) => warnings.push(message);
    try {
      app.mount(container);
      assert.equal(container.querySelector('[role=checkbox]'), checkbox);
      assert.deepEqual(warnings, []);
      checkbox.click();
      await nextTick();
      assert.equal(checkbox.getAttribute('aria-checked'), 'false');
    } finally {
      app.unmount();
      await window.happyDOM.close();
    }
  `], directory)
  await writeFile(join(directory, 'public-type.mts'), `
    import { h } from 'vue';
    import { CheckboxRoot } from '@sectile/vue/checkbox';
    h(CheckboxRoot, { defaultValue: 'indeterminate' });
  `)
  await run(process.execPath, [join(directory, 'node_modules/typescript/bin/tsc'),
    '--strict', '--noEmit', '--target', 'ES2022', '--module', 'NodeNext', 'public-type.mts'], directory)
  return { label, vue: manifest.version, renderer: renderer.version, typescript: vueConsumerTypeScript, requiredPackages }
}

async function inspectVueInstall(root, packageManager, tarballs, packageSpecs, vueVersion) {
  const directory = await installVue(root, packageManager, packageManager, packageSpecs, vueVersion)
  await run(process.execPath, ['--input-type=module', '-e', "await import('@sectile/vue');"], directory)
  await run(process.execPath, ['--input-type=module', '-e', [
    "import assert from 'node:assert/strict';",
    "const { trySnapshotJSON, tryMeasureJSON, tryParseJSON, tryStringifyJSON } = await import('@sectile/core/json');",
    'const input = { values: [null, false, 0] }; const options = { limits: { maxInputBytes: 128, maxInputValues: 16, maxInputDepth: 4, maxStringCodeUnits: 32 } };',
    'const snapshot = trySnapshotJSON(input, options); assert.equal(snapshot.ok, true); assert.deepEqual(snapshot.value.data, input); assert.notEqual(snapshot.value.data, input);',
    'const measured = tryMeasureJSON(input, options); assert.equal(measured.ok, true); assert.deepEqual(measured.value, snapshot.value.work);',
    'const encoded = tryStringifyJSON(input, options); assert.equal(encoded.ok, true); assert.equal(encoded.value.source, JSON.stringify(input)); assert.deepEqual(encoded.value.work, measured.value);',
    "const raw = ' {\"zero\":0,\"flag\":false} '; const parsed = tryParseJSON(raw, options); assert.equal(parsed.ok, true); assert.deepEqual(parsed.value.data, { zero: 0, flag: false }); assert.equal(parsed.value.work.sourceBytes, Buffer.byteLength(raw));",
    "assert.equal(tryParseJSON('{\"id\":1,\"id\":2}', options).error.code, 'invalid-json-text');",
  ].join(' ')], directory)
  await run(process.execPath, ['--input-type=module', '-e', [
    "const { stableIDElementToken } = await import('@sectile/dom/identity');",
    "if (stableIDElementToken('%') === stableIDElementToken('-25')) throw new Error('DOM identity encoding collision');",
  ].join(' ')], directory)
  await run(process.execPath, ['--input-type=module', '-e', [
    "const { createPresence, retainExitPresence } = await import('@sectile/dom/presence');",
    "if (typeof retainExitPresence !== 'function') throw new Error('DOM exit presence export missing');",
    'const presence = createPresence({ open: false });',
    "if (presence.getPresent() !== false) throw new Error('DOM presence initial state mismatch');",
    'presence.disconnect();',
  ].join(' ')], directory)
  await run(process.execPath, ['--input-type=module', '-e', [
    "import assert from 'node:assert/strict';",
    "const { createGridControl } = await import('@sectile/dom/grid');",
    'class Cell { attributes = new Map(); tabIndex = -1; setAttribute(k, v) { this.attributes.set(k, v); } getAttribute(k) { return this.attributes.get(k) ?? null; } removeAttribute(k) { this.attributes.delete(k); } contains(other) { return other === this; } addEventListener() {} removeEventListener() {} focus() {} }',
    'const root = new Cell(); const a = new Cell(); const b = new Cell();',
    "const grid = createGridControl({ root, rows: [['a', 'b']], defaultHighlightedValue: 'a' });",
    "try { grid.setCellAttributes(a, 'a'); grid.setCellAttributes(b, 'b'); grid.send('right'); grid.send('select'); assert.equal(a.tabIndex, -1); assert.equal(b.tabIndex, 0); assert.equal(b.attributes.get('aria-selected'), 'true'); grid.releaseCell(b, 'b'); assert.equal(b.tabIndex, -1); assert.equal(grid.handleEvent({ type: 'select', id: 'b' }), true); } finally { grid.destroy(); }",
    "const { GridRoot, GridRow, GridCell } = await import('@sectile/vue/grid');",
    "assert.deepEqual([GridRoot.name, GridRow.name, GridCell.name], ['SectileGridRoot', 'SectileGridRow', 'SectileGridCell']);",
  ].join(' ')], directory)
  const optionalDomains = [
    {
      packageName: 'chart',
      imports: ['@sectile/chart/projection', '@sectile/dom/chart', '@sectile/vue/chart'],
      removed: [],
    },
    { packageName: 'form', imports: ['@sectile/vue/form'], removed: [] },
    {
      packageName: 'tabular',
      imports: ['@sectile/vue/data-table', '@sectile/vue/data-grid', '@sectile/vue/data-tree-grid'],
      removed: ['@sectile/vue/tabular'],
    },
    {
      packageName: 'temporal',
      imports: ['@sectile/vue/temporal/calendar'],
      removed: ['@sectile/vue/temporal'],
    },
    {
      packageName: 'virtual',
      imports: ['@sectile/vue/virtual/list', '@sectile/dom/scroll-spy'],
      removed: ['@sectile/vue/virtual'],
    },
  ]
  const optionalPeersPresent = []
  for (const { packageName, imports, removed } of optionalDomains) {
    if (await exists(join(directory, 'node_modules/@sectile', packageName))) optionalPeersPresent.push(`@sectile/${packageName}`)
    for (const specifier of imports) {
      const result = await runResult(process.execPath, ['--input-type=module', '-e', `await import('${specifier}');`], directory)
      assert.notEqual(result.status, 0, `${packageManager}: optional ${specifier} unexpectedly resolved without its peer`)
    }
    for (const specifier of removed) await assertMissingEntrypoint(directory, packageManager, specifier)
  }
  const installation = await directoryMetrics(join(directory, 'node_modules'))
  const dependencyTree = await installedDependencyTree(directory, packageManager)
  const dependencyNames = new Set()
  collectNormalizedNames(dependencyTree, dependencyNames)
  for (const { packageName, imports, removed } of optionalDomains) {
    const specifier = `file:${tarballs[packageName]}`
    if (packageManager === 'npm') await run('npm', ['install', specifier, '--no-save', '--ignore-scripts', '--no-audit', '--no-fund', '--omit=optional', '--cache', join(root, 'npm-cache')], directory)
    else await run('pnpm', ['--store-dir', resolve(repoRoot, '.pnpm-store'), 'add', specifier, '--ignore-scripts', '--config.optional=false', '--config.auto-install-peers=false'], directory)
    for (const specifier of imports) {
      await run(process.execPath, ['--input-type=module', '-e', `await import('${specifier}');`], directory)
    }
    for (const specifier of removed) await assertMissingEntrypoint(directory, packageManager, specifier)
  }
  return Object.freeze({
    packageManager,
    installedBytes: installation.bytes,
    installedPayloadBytes: installation.payloadBytes,
    installedFiles: installation.files,
    dependencyNames: Object.freeze([...dependencyNames].sort()),
    dependencyTree,
    optionalPeersPresent: Object.freeze(optionalPeersPresent),
  })
}

function minimumVuePeer(manifest) {
  const minimum = /^\^(3\.\d+\.\d+)$/u.exec(manifest.peerDependencies?.vue ?? '')?.[1]
  assert.ok(minimum, `${manifest.name}: Vue peer must declare an explicit 3.x caret floor`)
  return minimum
}

async function inspectOpusInstall(root, packageManager, sectileTarballs, vueVersion) {
  const directory = join(root, `install-opus-${packageManager}`)
  await mkdir(directory)
  const overrides = Object.fromEntries(Object.entries(sectileTarballs)
    .filter(([name]) => name !== '@sectile/opus')
    .map(([name, tarball]) => [name, `file:${tarball}`]))
  await writeFile(join(directory, 'package.json'), `${JSON.stringify({
    private: true,
    type: 'module',
    dependencies: { '@sectile/opus': `file:${sectileTarballs['@sectile/opus']}`, vue: vueVersion },
    ...(packageManager === 'npm' ? { overrides } : {}),
  }, null, 2)}\n`)
  if (packageManager === 'npm') {
    await run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false', '--omit=optional', '--strict-peer-deps', '--cache', join(root, 'npm-cache')], directory)
  } else {
    await writeFile(join(directory, 'pnpm-workspace.yaml'), [
      "packages: ['.']",
      'autoInstallPeers: false',
      'overrides:',
      ...Object.entries(overrides).map(([name, specifier]) => `  '${name}': ${JSON.stringify(specifier)}`),
      '',
    ].join('\n'))
    await run('pnpm', ['--store-dir', resolve(repoRoot, '.pnpm-store'), 'install', '--ignore-scripts', '--no-frozen-lockfile', '--config.optional=false', '--config.auto-install-peers=false'], directory)
  }
  // The optional Nuxt and Vite peers stay absent: every runtime entry loads without them.
  await run(process.execPath, ['--input-type=module', '-e', [
    "import assert from 'node:assert/strict';",
    "const root = await import('@sectile/opus');",
    "assert.equal(typeof root.Button, 'object');",
    "assert.equal(typeof root.createTableData, 'function');",
    "for (const entry of ['vue', 'vue/components']) {",
    "const { default: plugin } = await import('@sectile/opus/' + entry);",
    "assert.equal(typeof plugin.install, 'function');",
    '}',
  ].join(' ')], directory)
  const installation = await directoryMetrics(join(directory, 'node_modules'))
  const dependencyTree = await installedDependencyTree(directory, packageManager, Object.keys(sectileTarballs))
  const dependencyNames = new Set()
  collectNormalizedNames(dependencyTree, dependencyNames)
  // The closure check needs only the names; the full tree of the integration
  // toolchain would dominate the baseline without adding a checked fact.
  return Object.freeze({
    packageManager,
    installedBytes: installation.bytes,
    installedPayloadBytes: installation.payloadBytes,
    installedFiles: installation.files,
    dependencyNames: Object.freeze([...dependencyNames].sort()),
  })
}

async function assertMissingEntrypoint(directory, packageManager, specifier) {
  const result = await runResult(process.execPath, ['--input-type=module', '-e', `await import('${specifier}');`], directory)
  assert.notEqual(result.status, 0, `${packageManager}: removed ${specifier} unexpectedly resolved`)
  assert.match(`${result.stdout}\n${result.stderr}`, /ERR_PACKAGE_PATH_NOT_EXPORTED/u)
}

async function inspectTarball(root, packageName, tarball, sourceManifest, workspaceVersions) {
  const directory = join(root, `unpack-${packageName}`)
  await mkdir(directory)
  await run('tar', ['-xzf', tarball, '-C', directory], repoRoot)
  const packageRoot = join(directory, 'package')
  // A Vite-built package is validated in the same bundled mode as the source-map policy.
  const bundled = existsSync(resolve(repoRoot, 'packages', packageName, 'vite.config.ts'))
  await inspectPackedPackageDirectory(packageRoot, { sourceManifest, workspaceVersions, bundled })
  const files = await filesUnder(packageRoot)
  const categories = {
    runtimeJS: { files: 0, bytes: 0 },
    declarations: { files: 0, bytes: 0 },
    sourceMaps: { files: 0, bytes: 0 },
    other: { files: 0, bytes: 0 },
  }
  for (const file of files) {
    const relative = file.slice(packageRoot.length + 1)
    const category = relative.endsWith('.js') ? 'runtimeJS'
      : relative.endsWith('.d.ts') ? 'declarations'
        : relative.endsWith('.map') ? 'sourceMaps'
          : 'other'
    categories[category].files += 1
    categories[category].bytes += (await stat(file)).size
  }
  return Object.freeze({
    tarballBytes: (await stat(tarball)).size,
    unpackedBytes: Object.values(categories).reduce((total, entry) => total + entry.bytes, 0),
    unpackedFiles: files.length,
    categories,
  })
}

async function installedDependencyTree(directory, packageManager, localSectilePackages) {
  const command = packageManager === 'npm'
    ? ['npm', ['ls', '--all', '--json']]
    : ['pnpm', ['list', '--depth', 'Infinity', '--json']]
  const result = await run(command[0], command[1], directory)
  const document = JSON.parse(result.stdout)
  const roots = Array.isArray(document) ? document : [document]
  if (localSectilePackages !== undefined) assertLocalSectileResolutions(roots, packageManager, localSectilePackages)
  return Object.freeze(roots.flatMap((root) => normalizeDependencies(root.dependencies ?? {})))
}

// Deduplicated entries omit `resolved`; every resolved Sectile entry must be a
// packed tarball, and each expected package must resolve at least once.
function assertLocalSectileResolutions(roots, packageManager, expected) {
  const resolvedLocally = new Set()
  const visit = (dependencies) => {
    for (const [name, dependency] of Object.entries(dependencies ?? {})) {
      if (name.startsWith('@sectile/') && dependency.resolved !== undefined) {
        assert.match(dependency.resolved, /^file:.+\.tgz$/u, `${packageManager}: ${name} resolved outside the packed tarballs: ${dependency.resolved}`)
        resolvedLocally.add(name)
      }
      visit(dependency.dependencies)
    }
  }
  for (const root of roots) visit(root.dependencies)
  assert.deepEqual([...resolvedLocally].sort(), [...expected].sort(), `${packageManager}: Sectile packages resolved from packed tarballs drifted`)
}

function normalizeDependencies(dependencies) {
  return Object.freeze(Object.entries(dependencies).sort(([left], [right]) => left.localeCompare(right)).map(([name, dependency]) => Object.freeze({
    name,
    version: dependency.version ?? null,
    dependencies: normalizeDependencies(dependency.dependencies ?? {}),
  })))
}

function collectNormalizedNames(entries, names) {
  for (const entry of entries) {
    names.add(entry.name)
    collectNormalizedNames(entry.dependencies, names)
  }
}

async function directoryMetrics(path) {
  const files = await filesUnder(path)
  let bytes = 0
  let payloadBytes = 0
  for (const file of files) {
    const size = (await stat(file)).size
    bytes += size
    if (!packageMetadataFiles.includes(basename(file))) payloadBytes += size
  }
  return Object.freeze({ files: files.length, bytes, payloadBytes })
}

async function filesUnder(path) {
  const metadata = await stat(path)
  if (metadata.isFile()) return [path]
  const entries = await readdir(path, { withFileTypes: true })
  const files = []
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    if (entry.isSymbolicLink()) continue
    const child = join(path, entry.name)
    if (entry.isDirectory()) files.push(...await filesUnder(child))
    else if (entry.isFile()) files.push(child)
  }
  return files
}

async function exists(path) {
  try { await realpath(path); return true } catch { return false }
}

async function run(command, arguments_, cwd) {
  const result = await execFilePortable(command, arguments_, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return result
}

async function runResult(command, arguments_, cwd) {
  try {
    const result = await run(command, arguments_, cwd)
    return { ...result, status: 0 }
  } catch (error) {
    return { stdout: error.stdout ?? '', stderr: error.stderr ?? '', status: error.code ?? 1 }
  }
}
