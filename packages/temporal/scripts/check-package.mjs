import assert from 'node:assert/strict'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'

const manifest = JSON.parse(await readFile('package.json', 'utf8'))
assert.deepEqual(manifest.files, ['dist'])
assert.equal(manifest.sideEffects, false)
assert.match(manifest.dependencies?.['@sectile/core'] ?? '', /^workspace:\^\d+\.\d+\.\d+$/u)

const exportedTargets = new Set()
for (const [subpath, target] of Object.entries(manifest.exports)) {
  if (subpath === './package.json') continue
  assert.equal(typeof target, 'object')
  assert.equal(target.import, target.default)
  assert.equal(target.import.endsWith('.js'), true)
  assert.equal(target.types.endsWith('.d.ts'), true)
  exportedTargets.add(target.import.slice(2))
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
// Calendar period browsing brought the measured runtime footprint to 131,682 bytes. Lenient
// date and time text and date-time calendar bounds brought it to 135,681 bytes, and time range
// choices bring it to 137,703 bytes. The week pickers and the calendar period helpers bring it to 144,239 bytes.
// Period-aware bounds, whole-period range commits and stricter picker policies bring it to 147,665 bytes.
// Moving the time of a picked day into its bounds brings it to 148,916 bytes.
// The list of months and the weeks of one month, for a calendar that scrolls, bring it to 151,175 bytes.
// Lists of years and of year pages bring it to 153,168 bytes.
// The controllers of every field, calendar and picker bring it to 160,634 bytes. DOM, Terminal and Vue decided these
// themselves and are 152,067 bytes smaller.
const javascriptByteCeiling = 162_000
assert.ok(javascriptBytes < javascriptByteCeiling, `JavaScript footprint ${javascriptBytes} exceeds the ${javascriptByteCeiling}-byte ceiling`)
assert.ok(exportedTargets.size > 1)

async function files(directory) {
  const result = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) result.push(...await files(path))
    else if (entry.isFile()) result.push(path)
  }
  return result
}
