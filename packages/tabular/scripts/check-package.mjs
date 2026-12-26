import assert from 'node:assert/strict'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { checkAllGroupEvidence } from './lib/evidence.mjs'

const manifest = JSON.parse(await readFile('package.json', 'utf8'))
assert.deepEqual(manifest.files, ['dist'])
assert.equal(manifest.sideEffects, false)
assert.match(manifest.dependencies?.['@sectile/core'] ?? '', /^workspace:\^\d+\.\d+\.\d+$/u)
assert.match(manifest.peerDependencies?.['@sectile/virtual'] ?? '', /^workspace:\^\d+\.\d+\.\d+$/u)
assert.equal(manifest.peerDependenciesMeta?.['@sectile/virtual']?.optional, true)
assert.deepEqual(Object.keys(manifest.exports['./virtual']).sort(), ['default', 'import', 'types'])

for (const [subpath, target] of Object.entries(manifest.exports)) {
  if (subpath === './package.json') continue
  assert.equal(target.import, target.default)
  assert.equal((await stat(target.import.slice(2))).isFile(), true)
  assert.equal((await stat(target.types.slice(2))).isFile(), true)
}

const rootJavaScript = await readFile('dist/index.js', 'utf8')
const rootModule = await import('../dist/index.js')
assert.deepEqual(Object.keys(rootModule), [])
assert.equal(rootJavaScript.includes('@sectile/virtual'), false)
const virtualModule = await import('../dist/virtual.js')
assert.equal(typeof virtualModule.createDataTableVirtualAdapter, 'function')
assert.equal(typeof virtualModule.createDataGridVirtualAdapter, 'function')
assert.equal(typeof virtualModule.createDataTreeGridVirtualAdapter, 'function')
await checkAllGroupEvidence()

let javascriptBytes = 0
let declarationBytes = 0
let sourceMapBytes = 0
for (const path of await files('dist')) {
  const size = (await stat(path)).size
  if (path.endsWith('.map')) sourceMapBytes += size
  else if (path.endsWith('.d.ts')) declarationBytes += size
  else if (path.endsWith('.js')) javascriptBytes += size
}
// The remote view response builders (C8) bring the measured runtime footprint from about 175,870 to
// 176,898 bytes. The built-in sort and filter policies (`./policies`, about 4.6 KB), the sort toggle
// and its eviction rule, the filter events, capability enforcement and the read-once sort bring it to
// 187,171 bytes. The load status, the failed request state, `failRequest` on the table and grid
// profiles and the settled-load announcement bring it to 190,192 bytes. The access modes (unknown
// totals, cursor pages, the appending window block cache with its gap projection and total
// synchronization, `matchRevision` and the wire helpers) bring it to 208,627 bytes. The per-cell and
// per-group display state (the status index, its pruning, the reload command and the group status
// derivation) brings it to 214,686 bytes. The column width resolver, the pin offsets, the column
// move resolution and the header-group pin rule bring it to 222,549 bytes. The body cell span
// projection, the span-aware grid cursor and the Virtual span regions bring it to 233,911 bytes. The
// selection modes, the visible-rows target, the stored range anchor and the keyboard cursor moves
// bring it to 244,310 bytes. The detail rows (state, events, projection with the expanded count,
// cursor target and virtual keys) and the group-by gesture with the built-in grouping and
// aggregation policies bring it to 255,753 bytes. The value commit lifecycle (the commit index and
// its overlay, the request, resolve and fail protocol, the edit session with settlement and
// conflict, and the editable cell rules) brings it to 274,983 bytes. The entry-based virtual layouts
// (row and column layouts over entries, gaps, window and access plans, merged cell measures) replace
// the partitioned track grid adapters and bring it to 277,165 bytes. The interchange subpath (`./interchange`: export
// streaming, the import contract, the TSV, HTML and CSV codecs and the range reads, about 25,600 bytes) and the grid
// cell range with the rows access of the source (about 8,500 bytes) bring it to 311,244 bytes. The review
// fixes (the grouped window gap projection with its total settlement and the commit comparison against the
// latest pending commit, commits 3d9dadb9a and 304e35f9d) bring it to 313,800 bytes, and the sort direction
// of the column menu event brings it to 314,181 bytes. The integrated review fixes (window block shifts, request
// counters across reset, the cursor ceiling, settling a failed append, the pinned width fallback, the total date
// order, whole-day date bounds and the transition class of capability rejections) bring it to 317,908 bytes
// (docs/decisions/tabular-async-first-budgets.md). The window block cache keeping the block of the cursor and
// edit rows of a grid, and the empty viewport that keeps the block it asks for, bring it to 319,272 bytes, and the
// splice that replaces a gap with the rows of a block (one patch for each run of removed and added entries) to 319,911.
// The rank-based client sort (unique values compared once, then native ordering of packed rank keys), the leaf cell
// templates and the closure-free search predicate bring it to 323,305 bytes. The conversion between a query and URL
// parameters (`./params`, 5,080 bytes in an entry of its own) and the rules that outlive their column bring it to 328,542.
// Settling the counts of a page and a window from what several answers tell, the move back to the rows that are shown
// after a cancel, and an export that reads its pages by the same rule bring it to 340,031 bytes. Cells that keep their
// value beside its text, the lookup of removed rows, and the window that keeps a retained row alone bring it to 345,536.
// A leading column, the partitions of the columns for every host, one row opened by its ID, late answers about a group,
// events that change nothing, and the checks of lists that a source or an owner gives bring it to 357,316.
const javascriptByteCeiling = 360_000
assert.ok(javascriptBytes < javascriptByteCeiling, `JavaScript footprint ${javascriptBytes} exceeds the ${javascriptByteCeiling}-byte ceiling`)

const evidence = {
  status: 'passed',
  baseRuntimeImportsVirtual: rootJavaScript.includes('@sectile/virtual'),
  virtualPeerOptional: true,
  exports: Object.keys(manifest.exports).sort(),
  footprint: { javascriptBytes, declarationBytes, sourceMapBytes },
}
console.log(JSON.stringify(evidence, null, 2))

async function files(directory) {
  const result = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) result.push(...await files(path))
    else if (entry.isFile()) result.push(path)
  }
  return result
}
