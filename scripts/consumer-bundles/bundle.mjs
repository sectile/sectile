import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { brotliCompressSync, gzipSync } from 'node:zlib'

const vitePackageURL = new URL('../../packages/vue/node_modules/vite/package.json', import.meta.url)
const requireFromVite = createRequire(pathToFileURL(realpathSync(vitePackageURL)))
const { build: esbuild } = await import(pathToFileURL(requireFromVite.resolve('esbuild')).href)
const { build: viteBuild } = await import('../../packages/vue/node_modules/vite/dist/node/index.js')

export async function bundleFixture(repoRoot, fixture, bundler) {
  const source = fixtureSource(fixture)
  const report = bundler === 'esbuild'
    ? await bundleWithEsbuild(repoRoot, fixture, source)
    : bundler === 'vite'
      ? await bundleWithVite(repoRoot, fixture, source)
      : assert.fail(`unknown bundler ${bundler}`)
  return Object.freeze({
    id: fixture.id,
    bundler,
    mode: fixture.mode,
    source: fixture.source,
    exportName: fixture.exportName,
    platform: fixture.platform,
    ...measurePart(repoRoot, report.first),
    // Absent for the fixtures that load everything at once.
    ...(report.later === null ? {} : { later: Object.freeze(measurePart(repoRoot, report.later)) }),
    dependencies: Object.freeze([...new Set(report.dependencies)].sort()),
  })
}

// Every file travels and is compressed on its own.
function measurePart(repoRoot, { codes, modules }) {
  const files = codes.map((code) => Buffer.from(code))
  const total = (size) => files.reduce((sum, bytes) => sum + size(bytes), 0)
  return {
    raw: total((bytes) => bytes.byteLength),
    gzip: total((bytes) => gzipSync(bytes, { level: 9 }).byteLength),
    brotli: total((bytes) => brotliCompressSync(bytes).byteLength),
    modules: Object.freeze([...new Set(modules.map((path) => normalizeModule(repoRoot, path)))].sort()),
  }
}

export function deriveFixtures(fragments) {
  const fixtures = []
  for (const fragment of fragments) {
    for (const surface of fragment.surfaces) {
      const source = packageSpecifier(fragment.package, surface.subpath)
      for (const mode of surface.fixtureModes) {
        const exportName = mode === 'root-named'
          ? surface.rootEquivalentExport
          : mode === 'named'
            ? representativeNamedExport(fragment.package, surface.subpath, surface)
            : null
        fixtures.push(Object.freeze({
          id: `${fragment.package}:${surface.subpath}:${mode}`,
          package: fragment.package,
          subpath: surface.subpath,
          source: mode === 'root-named' ? `@sectile/${fragment.package}` : source,
          exportName,
          mode,
          platform: surface.platform,
          pair: mode === 'root-named' ? `${fragment.package}:${surface.subpath}:named` : null,
        }))
      }
      for (const exportName of [...surface.namedExports ?? [], ...surface.namedGroups ?? []]) {
        fixtures.push(Object.freeze({
          id: `${fragment.package}:${surface.subpath}:named:${[exportName].flat().join('+')}`,
          package: fragment.package,
          subpath: surface.subpath,
          source,
          exportName,
          mode: 'named',
          platform: surface.platform,
          pair: null,
        }))
      }
    }
  }
  return Object.freeze(fixtures.sort((left, right) => left.id.localeCompare(right.id)))
}

function representativeNamedExport(packageName, subpath, surface) {
  const preferred = new Map([
    ['core:./json', 'trySnapshotJSON'],
    ['core:./selection-expression', 'createSelectionExpression'],
    ['core:./geometry', 'intersectRects'],
    ['core:./anchored-layout', 'solveAnchoredLayout'],
    ['core:./color', 'srgbToOklch'],
    ['core:./color-text', 'parseColorText'],
    ['core:./tel-text', 'normalizeTelText'],
    ['core:./tel-format', 'koreaTelPolicies'],
    ['core:./range', 'formatExactRatioPercentage'],
    ['chart:./controller', 'createChartController'],
    ['chart:./projection', 'cloneChartProjection'],
    ['dom:./chart', 'createChartRenderer'],
    ['dom:./identity', 'stableIDElementToken'],
    ['dom:./checkbox-tree', 'createCheckboxTree'],
    ['opus:./text-input', 'TextField'],
    ['dom:./text', 'connectText'],
    ['dom:./password-field', 'connectPasswordField'],
    ['dom:./search-field', 'connectSearchField'],
    ['dom:./tel-field', 'connectTelField'],
    ['vue:./text', 'TextField'],
    ['vue:./password-field', 'PasswordFieldRoot'],
    ['dom:./placement', 'edgePlacement'],
    ['dom:./presence', 'createPresence'],
    ['dom:./tree-select', 'createTreeSelect'],
    ['dom:./temporal/date-picker', 'createDatePicker'],
    ['dom:./drag-drop', 'connectDragSource'],
    ['vue:./checkbox-tree', 'CheckboxTreeRoot'],
    ['vue:./tree-select', 'TreeSelectRoot'],
    ['vue:./drag-drop', 'useDragSource'],
    ['vue:./form', 'FormRoot'],
    ['vue:./form/file-input', 'FileInputRoot'],
    ['vue:./virtual/core', 'VirtualizerRoot'],
  ]).get(`${packageName}:${subpath}`)
  if (preferred !== undefined) {
    assert.ok(surface.runtimeExports.includes(preferred), `${packageName}:${subpath}: representative export missing`)
    return preferred
  }
  // The root carries what a family of parts costs. A field without parts has none.
  const temporalFamily = packageName === 'vue' ? /^\.\/temporal\/(.+-(?:calendar|field|picker)|calendar)$/u.exec(subpath) : null
  if (temporalFamily !== null) {
    const name = temporalFamily[1].split('-').map((part) => `${part[0].toUpperCase()}${part.slice(1)}`).join('')
    const principal = [`${name}Root`, name].find((candidate) => surface.runtimeExports.includes(candidate))
    assert.ok(principal !== undefined, `${packageName}:${subpath}: principal root export missing`)
    return principal
  }
  return surface.rootEquivalentExport ?? surface.runtimeExports[0]
}

export function fixtureSource(fixture) {
  if (fixture.mode === 'side-effect' || fixture.mode === 'stylesheet') return `import ${JSON.stringify(fixture.source)};`
  if (fixture.mode === 'namespace') return `import * as value from ${JSON.stringify(fixture.source)}; globalThis.__sectileBundleSink = Object.keys(value);`
  // A list measures what a consumer pays for using several exports of one subpath together.
  const names = [fixture.exportName].flat()
  assert.ok(names.length > 0 && names.every((name) => typeof name === 'string'), `${fixture.id}: named fixture export required`)
  // Aliases keep `default` importable.
  const aliases = names.map((_, index) => index === 0 ? 'value' : `value${index}`)
  const value = aliases.length === 1 ? aliases[0] : `[${aliases.join(', ')}]`
  return `import { ${names.map((name, index) => `${name} as ${aliases[index]}`).join(', ')} } from ${JSON.stringify(fixture.source)}; globalThis.__sectileBundleSink = ${value};`
}

const withoutLaterFiles = Object.freeze({
  name: 'without-later-files',
  setup(build) {
    build.onResolve({ filter: /^\./ },({ kind, path }) => kind === 'dynamic-import' ? { path, external: true } : null)
  },
})

async function bundleWithEsbuild(repoRoot, fixture, source) {
  if (fixture.mode === 'stylesheet') {
    // A stylesheet import emits CSS beside the JavaScript; bundle the stylesheet itself.
    const entry = createRequire(resolve(repoRoot, 'package.json')).resolve(fixture.source)
    const result = await esbuild({
      entryPoints: [entry], absWorkingDir: repoRoot, bundle: true, minify: true, metafile: true,
      write: false, outdir: 'out', target: 'es2022', logLevel: 'silent',
    })
    const output = result.outputFiles.find(({ path }) => path.endsWith('.css'))
    assert.ok(output !== undefined, `${fixture.id}: esbuild stylesheet output missing`)
    const modules = Object.values(result.metafile.outputs).flatMap(({ inputs = {} }) => Object.keys(inputs))
    return { first: { codes: [output.text.trim()], modules }, later: null, dependencies: [] }
  }
  const result = await esbuild({
    stdin: { contents: source, loader: 'js', resolveDir: repoRoot, sourcefile: `fixture-${fixture.id}.mjs` },
    absWorkingDir: repoRoot,
    bundle: true,
    format: 'esm',
    platform: fixture.platform === 'node' ? 'node' : 'browser',
    target: 'es2022',
    minify: true,
    metafile: true,
    treeShaking: true,
    write: false,
    splitting: true,
    outdir: 'out',
    // For an import from a root, esbuild also loads whatever a file behind that root fetches later, although the import
    // does not reach that file. Such an import is measured by what it needs at once, which is what the pair compares.
    // docs/engineering/package-boundary.md has what esbuild adds.
    plugins: fixture.mode === 'root-named' ? [withoutLaterFiles] : [],
    external: ['vue', 'node:*'],
    logLevel: 'silent',
  })
  const files = Object.entries(result.metafile.outputs).map(([name, { inputs = {}, imports = [] }]) => {
    const output = result.outputFiles.find(({ path }) => path === resolve(repoRoot, name))
    assert.ok(output !== undefined, `${fixture.id}: esbuild output ${name} missing`)
    return {
      name,
      code: output.text,
      modules: Object.entries(inputs).filter(([, { bytesInOutput = 0 }]) => bytesInOutput > 0).map(([path]) => path),
      imports: imports.filter(({ kind }) => kind === 'import-statement').map(({ path }) => path),
      dynamicImports: imports.filter(({ kind, path }) => kind === 'dynamic-import' && !path.startsWith('.')).map(({ path }) => path),
    }
  })
  return splitByLoad(files, 'out/stdin.js')
}

async function bundleWithVite(repoRoot, fixture, source) {
  const virtualID = `\0sectile-fixture:${fixture.id}`
  const result = await viteBuild({
    configFile: false,
    root: repoRoot,
    logLevel: 'silent',
    plugins: [{
      name: 'sectile-consumer-fixture',
      resolveId(id) { return id === virtualID.slice(1) ? virtualID : null },
      load(id) { return id === virtualID ? source : null },
    }],
    build: {
      write: false,
      minify: 'esbuild',
      target: 'es2022',
      rollupOptions: {
        input: virtualID.slice(1),
        external: ['vue', /^node:/u],
        treeshake: true,
        onwarn(warning, warn) {
          if (warning.code !== 'EMPTY_BUNDLE') warn(warning)
        },
        output: { format: 'es', entryFileNames: 'fixture.js' },
      },
    },
  })
  assert.ok(!Array.isArray(result), `${fixture.id}: unexpected multiple Vite outputs`)
  const chunks = result.output.filter((entry) => entry.type === 'chunk')
  if (fixture.mode === 'stylesheet') {
    const styles = result.output.filter((entry) => entry.type === 'asset' && entry.fileName.endsWith('.css'))
    assert.equal(styles.length, 1, `${fixture.id}: expected one Vite stylesheet output`)
    const modules = chunks.flatMap(({ modules: chunkModules }) => Object.keys(chunkModules)).filter((path) => path.endsWith('.css'))
    return { first: { codes: [String(styles[0].source).trim()], modules }, later: null, dependencies: [] }
  }
  const files = chunks.map(({ fileName, code, modules, imports, dynamicImports }) => ({
    name: fileName,
    code,
    modules: Object.entries(modules).filter(([, { renderedLength = 0 }]) => renderedLength > 0).map(([path]) => path),
    imports,
    dynamicImports,
  }))
  return splitByLoad(files, 'fixture.js')
}

/**
 * The code that the modules of a package keep when a page loads all of them and uses nothing. A bundler skips a module
 * that nothing is used of, but keeps such code next to whatever else the module exports.
 */
export async function bundleUnusedModules(repoRoot, packageName) {
  const directory = resolve(repoRoot, 'packages', packageName, 'dist')
  const modules = (await readdir(directory, { recursive: true })).filter((file) => file.endsWith('.js')).sort().map((file) => resolve(directory, file))
  assert.ok(modules.length > 0, `${packageName}: build the package first`)
  const entry = `\0sectile-unused:${packageName}`
  const result = await viteBuild({
    configFile: false,
    root: repoRoot,
    logLevel: 'silent',
    plugins: [{
      name: 'sectile-unused-modules',
      enforce: 'pre',
      resolveId(id, importer) {
        if (id === entry.slice(1)) return entry
        const path = importer === entry ? id : id.startsWith('.') ? resolve(dirname(importer), id) : null
        return path === null ? { id, external: true, moduleSideEffects: false } : { id: path, moduleSideEffects: true }
      },
      load(id) { return id === entry ? modules.map((path) => `import ${JSON.stringify(path)};`).join('\n') : null },
    }],
    build: {
      write: false, minify: false, target: 'es2022', modulePreload: false,
      rollupOptions: { input: entry.slice(1), treeshake: true, onwarn() {} },
    },
  })
  // The list of modules in the output is from before its code was reduced, so only the code tells what is left.
  return result.output.filter(({ type }) => type === 'chunk').map(({ code }) => code.trim()).join('\n')
}

// The files a page loads together with the import, and the files that `import()` fetches afterwards. A bundler may also
// write files that nothing it kept asks for, and no page loads these.
function splitByLoad(files, entryName) {
  const byName = new Map(files.map((file) => [file.name, file]))
  assert.ok(byName.has(entryName), `bundle output ${entryName} missing`)
  const reached = (kinds) => {
    const found = new Set()
    const pending = [entryName]
    while (pending.length > 0) {
      const file = byName.get(pending.pop())
      if (file === undefined || found.has(file)) continue
      found.add(file)
      for (const kind of kinds) pending.push(...file[kind])
    }
    return found
  }
  const first = reached(['imports'])
  const all = reached(['imports', 'dynamicImports'])
  const later = [...all].filter((file) => !first.has(file))
  return {
    first: joinFiles([...first]),
    later: later.length === 0 ? null : joinFiles(later),
    dependencies: [...all].flatMap(({ imports, dynamicImports }) => [...imports, ...dynamicImports])
      .filter((path) => !byName.has(path))
      .map(dependencyName),
  }
}

function joinFiles(files) {
  const codes = files.map(({ code }) => code.trim()).filter(Boolean)
  return { codes: codes.length === 0 ? [''] : codes, modules: files.flatMap(({ modules }) => modules) }
}

function normalizeModule(repoRoot, path) {
  const normalized = path.replaceAll('\\', '/')
  const root = repoRoot.replaceAll('\\', '/').replace(/\/$/u, '')
  const relative = normalized.startsWith(`${root}/`) ? normalized.slice(root.length + 1) : normalized
  const workspace = relative.match(/^packages\/([^/]+)\/(.*)$/u)
  if (workspace !== null) return `@sectile/${workspace[1]}/${workspace[2]}`
  const dependency = dependencyName(relative)
  if (relative.includes('node_modules/')) return `dependency:${dependency}`
  if (relative.includes('sectile-fixture') || relative.includes('fixture-')) return 'fixture'
  return relative
}

function dependencyName(path) {
  if (path.startsWith('node:')) return path
  const normalized = path.replaceAll('\\', '/')
  const marker = normalized.lastIndexOf('/node_modules/')
  const specifier = marker >= 0 ? normalized.slice(marker + '/node_modules/'.length) : normalized
  const parts = specifier.split('/')
  return parts[0]?.startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0]
}

function packageSpecifier(packageName, subpath) {
  return subpath === '.' ? `@sectile/${packageName}` : `@sectile/${packageName}/${subpath.slice(2)}`
}
