import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, resolve, sep } from 'node:path'
import { caretAccepts, explicitWorkspaceCaretFloor } from './release-set.mjs'
import { validateSourceMapFiles } from './source-map-policy.mjs'

export const packageMetadataFiles = Object.freeze(['LICENSE', 'README.md', 'package.json'])

const dependencyFields = Object.freeze([
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
])
const sourceManifestFields = Object.freeze([
  'name',
  'version',
  'type',
  'sideEffects',
  'files',
  'types',
  'exports',
  'engines',
  'peerDependenciesMeta',
  'publishConfig',
])

export async function inspectPackedPackage(tarball, options = {}) {
  const entries = execFileSync('tar', ['-tzf', tarball], { encoding: 'utf8' })
    .replaceAll('\r\n', '\n')
    .split('\n')
    .filter(Boolean)
  validateTarballEntries(entries)
  const extractionRoot = await mkdtemp(join(tmpdir(), 'sectile-packed-package-'))
  try {
    execFileSync('tar', ['-xzf', resolve(tarball), '-C', extractionRoot], { stdio: 'pipe' })
    return await inspectPackedPackageDirectory(join(extractionRoot, 'package'), options)
  } finally {
    await rm(extractionRoot, { recursive: true, force: true })
  }
}

export async function inspectPackedPackageDirectory(packageRoot, options = {}) {
  const absolutePaths = await files(packageRoot)
  const paths = absolutePaths.map((path) => normalize(relative(packageRoot, path))).sort()
  assert.ok(paths.includes('package.json'), `${packageRoot}: packed package.json missing`)
  const manifest = JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8'))
  const contents = new Map()
  for (const path of paths) {
    if (!path.startsWith('dist/')) continue
    const stylesheet = options.bundled === true && path.endsWith('.css')
    if (!stylesheet && !path.endsWith('.js') && !path.endsWith('.d.ts') && !path.endsWith('.map')) continue
    contents.set(path, await readFile(join(packageRoot, path), 'utf8'))
  }
  const contract = validatePackedPackageContents({ contents, manifest, paths, ...options })
  return Object.freeze({ contract, manifest, paths: Object.freeze(paths) })
}

/**
 * `bundled` marks a Vite-built styled package (Opus), the same packages the
 * source-map policy validates in bundled mode. Such a package ships compiled
 * stylesheets whose imports are its only side effects, JSON build assets read by
 * its integrations, JavaScript without original source that has no map (D11),
 * and declares its root types through the `.` export condition only.
 */
export function validatePackedPackageContents({ contents, manifest, paths, sourceManifest, workspaceVersions, bundled = false }) {
  const pathSet = new Set(paths)
  assert.match(manifest.name ?? '', /^@sectile\/[a-z0-9-]+$/u, 'packed package name is invalid')
  assert.match(manifest.version ?? '', /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u,
    `${manifest.name}: packed package version is invalid`)
  assert.equal(manifest.type, 'module', `${manifest.name}: packed package must remain ESM`)
  if (bundled) assert.deepEqual(manifest.sideEffects, ['**/*.css'], `${manifest.name}: only stylesheets may have side effects`)
  else assert.equal(manifest.sideEffects, false, `${manifest.name}: packed package must remain side-effect free`)
  assert.deepEqual(manifest.files, ['dist'], `${manifest.name}: packed files allowlist drifted`)
  assert.equal(manifest.publishConfig?.access, 'public', `${manifest.name}: public access metadata missing`)
  assert.ok(pathSet.has('LICENSE'), `${manifest.name}: packed license missing`)
  assert.ok(pathSet.has('README.md'), `${manifest.name}: packed README missing`)
  assert.equal(
    paths.some((path) => /^(?:src|tests|type-tests|benchmarks|scripts|node_modules)(?:\/|$)/u.test(path)),
    false,
    `${manifest.name}: packed development files detected`,
  )
  const sourceMapPolicy = validateSourceMapFiles(contents, { bundled })
  for (const path of paths) {
    assert.ok(
      packageMetadataFiles.includes(path)
        || /^dist\/.+\.(?:js|d\.ts|js\.map)$/u.test(path)
        || (bundled && /^dist\/.+\.(?:css|json)$/u.test(path)),
      `${manifest.name}: unexpected packed file ${path}`,
    )
  }

  assert.ok(sourceMapPolicy.javascriptFiles > 0, `${manifest.name}: packed JavaScript missing`)
  assert.ok(sourceMapPolicy.declarationFiles > 0, `${manifest.name}: packed declarations missing`)
  assert.equal(sourceMapPolicy.sourceMapFiles + (sourceMapPolicy.unmappedJavaScriptFiles ?? 0), sourceMapPolicy.javascriptFiles,
    `${manifest.name}: every packed JavaScript file with original source requires one source map`)

  const types = bundled && manifest.types === undefined ? manifest.exports?.['.']?.types : manifest.types
  assert.equal(typeof types, 'string', `${manifest.name}: packed types target missing`)
  assertTargetExists(pathSet, manifest.name, 'types', types)
  assert.ok(manifest.exports !== undefined, `${manifest.name}: packed exports missing`)
  for (const [label, target] of collectExportTargets(manifest.exports)) {
    assertTargetExists(pathSet, manifest.name, label, target)
  }
  for (const field of dependencyFields) {
    for (const [dependency, version] of Object.entries(manifest[field] ?? {})) {
      assert.equal(String(version).startsWith('workspace:'), false,
        `${manifest.name}: unresolved workspace protocol for ${field}.${dependency}`)
    }
  }
  if (sourceManifest !== undefined) {
    assertPackedManifestMatchesSource(manifest, sourceManifest)
    if (workspaceVersions !== undefined) assertPackedDependencyRanges(manifest, sourceManifest, workspaceVersions)
  }
  return Object.freeze({ ...sourceMapPolicy, files: paths.length })
}

export function assertPackedManifestMatchesSource(manifest, sourceManifest) {
  for (const field of sourceManifestFields) {
    assert.deepEqual(manifest[field], sourceManifest[field],
      `${sourceManifest.name}: packed ${field} differs from source manifest`)
  }
}

export function assertPackedDependencyRanges(manifest, sourceManifest, workspaceVersions) {
  for (const field of dependencyFields) {
    for (const [name, sourceRange] of Object.entries(sourceManifest[field] ?? {})) {
      if (!sourceRange.startsWith('workspace:')) {
        if (field !== 'devDependencies') assert.equal(manifest[field]?.[name], sourceRange,
          `${sourceManifest.name}: packed ${field}.${name} must be ${sourceRange}`)
        continue
      }
      const workspaceVersion = workspaceVersions.get(name)
      assert.notEqual(workspaceVersion, undefined, `${sourceManifest.name}: missing workspace version for ${name}`)
      const protocolRange = String(sourceRange).slice('workspace:'.length)
      const floor = explicitWorkspaceCaretFloor(sourceRange)
      assert.ok(protocolRange === '*' || protocolRange === '^' || floor !== null,
        `${sourceManifest.name}: unsupported workspace range ${sourceRange}`)
      if (floor !== null) assert.ok(caretAccepts(floor, workspaceVersion),
        `${sourceManifest.name}: ${field}.${name} ${sourceRange} excludes local version ${workspaceVersion}`)
      const expected = floor !== null ? protocolRange : protocolRange === '*' ? workspaceVersion : `^${workspaceVersion}`
      assert.equal(manifest[field]?.[name], expected,
        `${sourceManifest.name}: packed ${field}.${name} must be ${expected}`)
    }
  }
}

export function validateTarballEntries(entries) {
  assert.ok(entries.length > 0, 'package tarball is empty')
  for (const entry of entries) {
    assert.equal(entry.startsWith('/'), false, `absolute tarball entry is forbidden: ${entry}`)
    const segments = entry.replace(/\/$/u, '').split('/')
    assert.equal(segments[0], 'package', `tarball entry must stay under package/: ${entry}`)
    assert.equal(segments.some((segment) => segment === '..'), false,
      `parent traversal in tarball entry is forbidden: ${entry}`)
  }
}

function collectExportTargets(exports, label = 'exports') {
  if (typeof exports === 'string') return [[label, exports]]
  assert.ok(exports !== null && typeof exports === 'object', `${label}: invalid export target`)
  return Object.entries(exports).flatMap(([key, value]) => collectExportTargets(value, `${label}.${key}`))
}

function assertTargetExists(paths, packageName, label, target) {
  assert.match(target, /^\.\//u, `${packageName}: ${label} target must be package-relative`)
  assert.equal(target.includes('*'), false, `${packageName}: ${label} wildcard targets require explicit validation`)
  const normalized = normalize(target.slice(2))
  assert.equal(normalized.startsWith('../'), false, `${packageName}: ${label} escapes the package`)
  assert.ok(paths.has(normalized), `${packageName}: ${label} target missing from tarball: ${target}`)
}

async function files(directory) {
  const result = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    assert.equal(entry.isSymbolicLink(), false, `${resolve(directory, entry.name)}: packed symlinks are forbidden`)
    const path = resolve(directory, entry.name)
    if (entry.isDirectory()) result.push(...await files(path))
    else if (entry.isFile()) result.push(path)
  }
  return result
}

function normalize(path) {
  return path.split(sep).join('/')
}
