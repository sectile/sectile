import assert from 'node:assert/strict';

// docs/engineering/naming.md, "Source file names".
const namePattern = /^([a-z0-9]+(?:-[a-z0-9]+)*)(?:\.([a-z]+))?\.ts$/u;
const directoryOf = (path) => path.slice(0, path.lastIndexOf('/'));
const nameOf = (path) => path.slice(path.lastIndexOf('/') + 1);

/** Map each package-relative source file to the public subpath it serves, excluding the root entry. */
export function entrySubpaths(manifest) {
  const entries = new Map();
  for (const [subpath, entry] of Object.entries(manifest.exports ?? {})) {
    if (subpath === '.' || typeof entry !== 'object' || entry === null) continue;
    const target = entry.types ?? entry.import ?? entry.default;
    if (typeof target !== 'string' || !target.startsWith('./dist/')) continue;
    entries.set(target.replace(/^\.\/dist\//u, 'src/').replace(/\.(?:d\.ts|js)$/u, '.ts'), subpath.slice(2));
  }
  return entries;
}

/** Return rule violations for one package's package-relative `src/**.ts` paths. */
export function fileNameViolations(paths, entries, roles) {
  const violations = [];
  const counts = new Map();
  for (const path of paths) counts.set(nameOf(path), (counts.get(nameOf(path)) ?? 0) + 1);
  for (const path of paths) {
    const name = nameOf(path);
    if (counts.get(name) > 1) violations.push({ path, rule: 'duplicate' });
    if (name === 'index.ts') {
      if (path !== 'src/index.ts') violations.push({ path, rule: 'nested-index' });
      continue;
    }
    const match = namePattern.exec(name);
    if (match === null) {
      violations.push({ path, rule: 'grammar' });
      continue;
    }
    const [, subject, role] = match;
    const subpath = entries.get(path);
    if (subpath !== undefined) {
      const segments = subpath.split('/');
      if (role !== undefined || (subject !== segments.at(-1) && subject !== segments.join('-'))) violations.push({ path, rule: 'entry' });
    } else if (role !== undefined && !roles.has(role)) {
      violations.push({ path, rule: 'unknown-role' });
    } else if (role === undefined && roles.has(subject)) {
      violations.push({ path, rule: 'role-only' });
    }
  }
  return violations;
}

/** Pending renames are the only accepted violations; their targets must already satisfy every rule. */
export function inspectFileNames(policy, packages, sourceGraph) {
  assert.equal(policy.schemaVersion, 1, 'Unsupported file name policy schema');
  assert.ok(Array.isArray(policy.roles) && policy.roles.length > 0, 'File name roles required');
  assert.deepEqual(policy.roles, [...new Set(policy.roles)].sort(), 'File name roles must be sorted and unique');
  for (const role of policy.roles) assert.match(role, /^[a-z]+$/u, `Invalid file name role: ${role}`);
  const roles = new Set(policy.roles);
  const pendingRenames = policy.pendingRenames ?? {};
  const directories = new Set(packages.map((entry) => entry.directory));
  for (const directory of Object.keys(pendingRenames)) assert.ok(directories.has(directory), `Unknown package in pending renames: ${directory}`);

  const unexpected = [];
  const stale = [];
  let pending = 0;
  for (const entry of packages) {
    const prefix = `packages/${entry.directory}/`;
    const paths = sourceGraph.modules.filter((module) => module.path.startsWith(prefix)).map((module) => module.path.slice(prefix.length));
    const present = new Set(paths);
    const renames = new Map(Object.entries(pendingRenames[entry.directory] ?? {}));
    assert.ok(renames.size > 0 || !Object.hasOwn(pendingRenames, entry.directory), `${entry.name}: remove the empty pending rename list`);
    const targets = new Set();
    for (const [from, to] of renames) {
      const label = `${entry.name}: pending rename ${from} -> ${to}`;
      assert.match(from, /^src\/.+\.ts$/u, `${label}: invalid source path`);
      assert.match(to, /^src\/.+\.ts$/u, `${label}: invalid target path`);
      assert.notEqual(from, to, `${label}: unchanged path`);
      assert.equal(directoryOf(from), directoryOf(to), `${label}: renames keep their folder`);
      assert.equal(targets.has(to), false, `${label}: duplicate target`);
      targets.add(to);
      if (!present.has(from)) stale.push({ package: entry.directory, from, to });
      else {
        assert.equal(present.has(to), false, `${label}: target already exists`);
        pending += 1;
      }
    }
    // A current violation is accepted when its file is pending, or when it
    // disappears once the pending renames apply (the kept side of a duplicate).
    const entries = entrySubpaths(entry.manifest);
    const rename = (path) => (present.has(path) ? renames.get(path) ?? path : path);
    const projected = fileNameViolations(paths.map(rename), new Map([...entries].map(([path, subpath]) => [rename(path), subpath])), roles);
    const applied = new Set(paths.filter((path) => renames.has(path)).map(rename));
    const invalidTargets = projected.filter((violation) => applied.has(violation.path));
    assert.deepEqual(invalidTargets, [], `${entry.name}: pending renames do not satisfy the file name rules:\n${JSON.stringify(invalidTargets, null, 2)}`);
    const remaining = new Set(projected.map(({ path, rule }) => `${rule}:${path}`));
    for (const violation of fileNameViolations(paths, entries, roles)) {
      if (!renames.has(violation.path) && remaining.has(`${violation.rule}:${violation.path}`)) unexpected.push({ package: entry.directory, ...violation });
    }
  }
  return { unexpected, stale, pending };
}

export function assertFileNames(report) {
  assert.deepEqual(report.unexpected, [], `Source file name violations (docs/engineering/naming.md):\n${JSON.stringify(report.unexpected, null, 2)}`);
  assert.deepEqual(report.stale, [], `Completed pending renames must be removed from verification/package-structure/file-names.json:\n${JSON.stringify(report.stale, null, 2)}`);
}
