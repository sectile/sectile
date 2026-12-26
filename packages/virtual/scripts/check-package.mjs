import assert from 'node:assert/strict'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'

const manifest = JSON.parse(await readFile('package.json', 'utf8'))
assert.deepEqual(manifest.files, ['dist'])
assert.equal(manifest.sideEffects, false)
assert.match(manifest.dependencies?.['@sectile/core'] ?? '', /^workspace:\^\d+\.\d+\.\d+$/u)

for (const [subpath, target] of Object.entries(manifest.exports)) {
  if (subpath === './package.json') continue
  assert.equal(target.import, target.default)
  assert.equal((await stat(target.import.slice(2))).isFile(), true)
  assert.equal((await stat(target.types.slice(2))).isFile(), true)
}

let javascriptBytes = 0
let declarationBytes = 0
let sourceMapBytes = 0
for (const path of await files('dist')) {
  const size = (await stat(path)).size
  if (path.endsWith('.map')) sourceMapBytes += size
  else if (path.endsWith('.d.ts')) declarationBytes += size
  else if (path.endsWith('.js')) javascriptBytes += size
}
// Incremental preserve-lanes masonry splices (packed lane assignments and per-lane extent
// splices instead of a full rebuild per item change) bring the runtime footprint to 191,692 bytes.
// Pinned tracks that stay in the extent of the grid, targets beside them, and items without extent
// on the edge of the view bring it to 196,672 bytes.
assert.ok(javascriptBytes < 198_000, `JavaScript footprint ${javascriptBytes} exceeds ceiling`)

async function files(directory) {
  const result = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) result.push(...await files(path))
    else if (entry.isFile()) result.push(path)
  }
  return result
}
