import assert from 'node:assert/strict'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'

const manifest = JSON.parse(await readFile('package.json', 'utf8'))
assert.deepEqual(manifest.files, ['dist'])
assert.equal(manifest.sideEffects, false)
assert.match(manifest.dependencies?.['@sectile/core'] ?? '', /^workspace:\^\d+\.\d+\.\d+$/u)
assert.deepEqual(Object.keys(manifest.dependencies), ['@sectile/core'])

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
// Clock-aligned temporal ticks brought the measured runtime footprint to 321,299 bytes, and
// treemap spacing brought it to 323,111 bytes. Column and axis-band queries brought it to 325,558 bytes,
// and the candlestick layer brings it to 332,399 bytes. Rounded automatic linear domains and the
// per-bar category slot bring it to 335,304 bytes. Allocation-free hierarchy reads, a packed query
// hierarchy with natively sorted Morton keys, and float-bit geometry keys bring it to 338,923 bytes.
// The body of a bar inside its slot, ranges and spans fitted to the data, the order of the marks
// under a press, and bins told apart by their index bring it to 352,891 bytes. The frames between two
// projections, which every host shares and only `./motion` loads, bring it to 409,811 bytes.
// Categories that are moments, with ticks on the calendar and a motion that keeps their slots apart,
// bring it to 416,566 bytes. Spokes that turn, and slices and tiles that open and close between their
// neighbors, bring it to 432,252 bytes, again only behind `./motion`. One file for the rules and one for the
// projection of each kind of layer, with the features that give them to a controller, bring it to 451,708 bytes,
// and a page to half of what it loaded before (docs/engineering/package-boundary.md).
assert.ok(javascriptBytes < 454_000, `JavaScript footprint ${javascriptBytes} exceeds ceiling`)

async function files(directory) {
  const result = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) result.push(...await files(path))
    else if (entry.isFile()) result.push(path)
  }
  return result
}
