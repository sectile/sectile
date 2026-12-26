import assert from 'node:assert/strict'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'

// The previous 485,000-byte ceiling held 484,598 bytes. Sorted expansion normalization, the
// single-pass tree construction, a one-scan text classification that skips Unicode folding,
// and packed compound-jamo tables bring the runtime footprint to 485,520 bytes.
// Keeping an anchored popup on its requested axis while shift repairs the other brings it to 486,163 bytes.
// Hidden layers, focus leaving and their two policies grow layer-stack and bring it to 487,677 bytes,
// past the 487,000 ceiling. Core owns which layer takes dismissal, so no host can hold this instead.
// Which toast leaves when all of them stay brings it to 488,614 bytes. DOM, Vue and Terminal share that rule.
// Checking a menu item without closing, where a step of a typed value starts and a typed letter that comes back to the
// items after the current one bring it to 489,016 bytes. Every platform reads the three from here.
// The rules for a source, for a list that is read page by page and for the numbers of a field in a locale bring it to
// 512,414 bytes. A table, its export and a list read the pages by them, and every platform the numbers.
// One controller for lists, radios, tabs, toggles, checkboxes, sections and tools, and the rules by which an owner
// changes them, bring it to 540,475 bytes. DOM, Terminal and Vue carried them before and are 40,984 bytes smaller.
// One controller each for the tree, the grid, the tree grid and the feed, and the rules for a cell that is edited or that
// goes away, bring it to 570,287 bytes. DOM, Terminal and Vue decided these and are 40,427 bytes smaller.
// One controller each for a carousel, a tags input and an editable, and the time of a rotation, bring it to 582,669 bytes.
// DOM, Terminal and Vue decided these and are 12,641 bytes smaller.
// One controller each for a number and a quantity, a calculator without recursion, a typed number that comes back as it
// was typed and a typed text that goes over into another unit or format bring it to 593,695 bytes. DOM, Terminal and Vue
// decided these and are 14,384 bytes smaller.
// One controller each for a code in several cells and a color that keeps the numbers a person chose bring it to 595,193
// bytes. DOM, Terminal and Vue decided these and are 18,185 bytes smaller.
// One order in which every change is told, one search by name for lists, trees and menus, and toasts and timers that keep
// their time bring it to 607,945 bytes. DOM, Terminal and Vue decided these and are 23,321 bytes smaller.
// One controller for every menu, which keeps its place through other items and closes a menu of the page only down to
// its root items, brings it to 613,865 bytes. DOM, Terminal and Vue decided these and are 4,740 bytes smaller.
// One controller for every popup, disclosure, checkbox, switch and toggle button, and the rule that names the layer which
// a dismissal closes, bring it to 620,688 bytes. DOM, Terminal and Vue decided these and are 17,659 bytes smaller.
// One controller for the combobox, which keeps its value and what is searched apart from its text, and compositions that
// bring their range bring it to 630,822 bytes. DOM, Terminal and Vue decided these and are 15,185 bytes smaller.
// The text of a value, which every field of a number, a date or a time commits and gives up by one rule, brings it to
// 634,348 bytes. With the calendars in Temporal, DOM, Terminal and Vue are 152,067 bytes smaller.
const ceilings = Object.freeze({
  javascriptBytes: 612_000,
})

async function files(directory) {
  const result = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) result.push(...await files(path))
    else if (entry.isFile()) result.push(path)
  }
  return result
}
const paths = ['package.json', ...await files('dist')]
let totalBytes = 0
let javascriptBytes = 0
let declarationBytes = 0
let sourceMapBytes = 0
let otherBytes = 0
for (const path of paths) {
  const size = (await stat(path)).size
  totalBytes += size
  if (path.endsWith('.map')) sourceMapBytes += size
  else if (path.endsWith('.js')) javascriptBytes += size
  else if (path.endsWith('.d.ts')) declarationBytes += size
  else otherBytes += size
  assert.equal(path.includes('/reference/'), false)
}
for (const [category, ceiling] of Object.entries(ceilings)) {
  const actual = { totalBytes, javascriptBytes, declarationBytes, sourceMapBytes }[category]
  assert.ok(actual < ceiling, `${category} ${actual} exceeds ${ceiling} byte ceiling`)
}
const packageJSON = JSON.parse(await readFile('package.json', 'utf8'))
assert.deepEqual(packageJSON.files, ['dist'])
assert.deepEqual(packageJSON.dependencies ?? {}, {}, 'Core production dependencies must remain empty')
assert.deepEqual(packageJSON.peerDependencies ?? {}, {}, 'Core production peer dependencies must remain empty')
console.log(JSON.stringify({
  status: 'passed',
  files: paths.length,
  footprint: { totalBytes, javascriptBytes, declarationBytes, sourceMapBytes, otherBytes },
  ceilings,
}, null, 2))
