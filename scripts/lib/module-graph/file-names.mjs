import assert from 'node:assert/strict'

// docs/engineering/naming.md, "Source file names".
const namePattern = /^([a-z0-9]+(?:-[a-z0-9]+)*)(?:\.([a-z]+))?\.ts$/u
// A single-file component is named after its component in PascalCase (`UIButton.vue`).
const componentPattern = /^[A-Z][A-Za-z0-9]*\.vue$/u
const nameOf = (path) => path.slice(path.lastIndexOf('/') + 1)

/** Map each package-relative source file to the public subpath it serves, excluding the root entry. */
export function entrySubpaths(manifest) {
  const entries = new Map()
  for (const [subpath, entry] of Object.entries(manifest.exports ?? {})) {
    if (subpath === '.' || typeof entry !== 'object' || entry === null) continue
    const target = entry.types ?? entry.import ?? entry.default
    if (typeof target !== 'string' || !target.startsWith('./dist/')) continue
    entries.set(target.replace(/^\.\/dist\//u, 'src/').replace(/\.(?:d\.ts|js)$/u, '.ts'), subpath.slice(2))
  }
  return entries
}

/** Return rule violations for one package's package-relative `src/**.ts` and `src/**.vue` paths. */
export function fileNameViolations(paths, entries, roles) {
  const violations = []
  const counts = new Map()
  for (const path of paths) counts.set(nameOf(path), (counts.get(nameOf(path)) ?? 0) + 1)
  for (const path of paths) {
    const name = nameOf(path)
    if (counts.get(name) > 1) violations.push({ path, rule: 'duplicate' })
    if (name.endsWith('.vue')) {
      if (!componentPattern.test(name)) violations.push({ path, rule: 'grammar' })
      continue
    }
    if (name === 'index.ts') {
      if (path !== 'src/index.ts') violations.push({ path, rule: 'nested-index' })
      continue
    }
    const match = namePattern.exec(name)
    if (match === null) {
      violations.push({ path, rule: 'grammar' })
      continue
    }
    const [, subject, role] = match
    const subpath = entries.get(path)
    if (subpath !== undefined) {
      const segments = subpath.split('/')
      if (role !== undefined || (subject !== segments.at(-1) && subject !== segments.join('-'))) violations.push({ path, rule: 'entry' })
    } else if (role !== undefined && !roles.has(role)) {
      violations.push({ path, rule: 'unknown-role' })
    } else if (role === undefined && roles.has(subject)) {
      violations.push({ path, rule: 'role-only' })
    }
  }
  return violations
}

/** Every product source file must satisfy the naming rules; the policy holds only the closed role list. */
export function inspectFileNames(policy, packages, sourceGraph) {
  assert.deepEqual(Object.keys(policy).sort(), ['roles', 'schemaVersion'], 'File name policy holds only schemaVersion and roles')
  assert.equal(policy.schemaVersion, 1, 'Unsupported file name policy schema')
  assert.ok(Array.isArray(policy.roles) && policy.roles.length > 0, 'File name roles required')
  assert.deepEqual(policy.roles, [...new Set(policy.roles)].sort(), 'File name roles must be sorted and unique')
  for (const role of policy.roles) assert.match(role, /^[a-z]+$/u, `Invalid file name role: ${role}`)
  const roles = new Set(policy.roles)
  const violations = []
  for (const entry of packages) {
    const prefix = `packages/${entry.directory}/`
    const paths = sourceGraph.modules.filter((module) => module.path.startsWith(prefix)).map((module) => module.path.slice(prefix.length))
    for (const violation of fileNameViolations(paths, entrySubpaths(entry.manifest), roles)) violations.push({ package: entry.directory, ...violation })
  }
  return { violations }
}

export function assertFileNames(report) {
  assert.deepEqual(report.violations, [], `Source file name violations (docs/engineering/naming.md):\n${JSON.stringify(report.violations, null, 2)}`)
}
