// Measures Opus layouts in every engine: preferred widths, control sizes, and header cells above the columns they name.
import assert from 'node:assert/strict'
import { withOpusFixture } from './opus-overlays.mjs'

/** The height of one row of a control, in pixels. */
const HEIGHTS = { xs: 28, sm: 36, md: 48, lg: 56, xl: 64 }
const GROUPS = { A: ['a1', 'a2'], Z: ['z1', 'z2'] }
const SIZES = { time: 100, a1: 160, a2: 300, b1: 200, z1: 120, z2: 140 }
/** The visible columns in reading order after each change of the fixture. */
const CHANGES = {
  'initial': ['time', 'a1', 'a2', 'b1', 'z1', 'z2'],
  'resized': ['time', 'a1', 'a2', 'b1', 'z1', 'z2'],
  'first column hidden': ['a1', 'a2', 'b1', 'z1', 'z2'],
  'column of a group hidden': ['time', 'a2', 'b1', 'z1', 'z2'],
  'columns of a group swapped': ['time', 'a2', 'a1', 'b1', 'z1', 'z2'],
}

export function verifyOpusLayout(browser, aliases) {
  return withOpusFixture(aliases, async (url) => {
    // The first load prepares the dependencies, which can reload the page.
    const first = await openLayout(browser, url)
    const { controls, containers, sized } = await first.evaluate(() => {
      const { controls, containers, sized } = window.opusLayout
      return { controls, containers, sized }
    })
    await first.close()
    const problems = (await Promise.all([
      measure(browser, url, async page => [
        ...await verifyWidths(page, controls), ...await verifyContainers(page, containers), ...await verifyCalendarWithTime(page),
      ]),
      measure(browser, url, page => verifyHeights(page, sized)),
      ...['table', 'grid'].map(kind => measure(browser, url, page => verifyColumns(page, kind))),
    ])).flat()
    assert.deepEqual(problems, [])
    return [{ id: 'opus-layout', controls: controls.length, containers: containers.length, sized: sized.length, columns: Object.keys(CHANGES).length, result: 'passed' }]
  })
}

async function openLayout(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${url}/layout`)
  await page.waitForFunction(() => window.opusLayout !== undefined, null, { timeout: 20000 })
    .catch(() => { throw new Error(`Opus layout fixture did not load: ${errors.join('; ')}`) })
  await page.waitForLoadState('networkidle')
  return page
}

async function measure(browser, url, run) {
  const page = await openLayout(browser, url)
  try { return await run(page) }
  finally { await page.close() }
}

const near = (left, right) => Math.abs(left - right) <= 1

/** A control keeps its width in a container that fits its content, and gives way in a track that is narrower. */
async function verifyWidths(page, names) {
  const problems = []
  for (const name of names) {
    const { room, content, track } = await page.evaluate(control => window.opusLayout.width(control), name)
    // The narrowest control, a date, is a little over 100 pixels.
    if (content < 100 || room < content - 1) problems.push(`${name} is ${content}px wide in a container that fits its content, ${room}px with room`)
    if (track > 201) problems.push(`${name} is ${track}px wide in a track of 200px`)
  }
  return problems
}

/** The time of a calendar stands beside it where the container has room, and below it inside a narrow one. */
async function verifyCalendarWithTime(page) {
  const problems = []
  const wide = await page.evaluate(() => window.opusLayout.timed(1100))
  if (wide.time.left < wide.calendar.right || wide.time.right > wide.frame.right) problems.push(`the time is at ${wide.time.left}–${wide.time.right}, its calendar ends at ${wide.calendar.right} and their frame at ${wide.frame.right}`)
  const narrow = await page.evaluate(() => window.opusLayout.timed(300))
  if (narrow.time.top < narrow.calendar.bottom) problems.push(`the time starts at ${narrow.time.top}, its calendar above ends at ${narrow.calendar.bottom}`)
  if (narrow.frame.right > narrow.container.right + 1) problems.push(`a calendar with time ends ${narrow.frame.right - narrow.container.right}px outside its container`)
  return problems
}

/** A field with a unit is whole inside a container that is narrower than its native input. */
async function verifyContainers(page, names) {
  const problems = []
  for (const name of names) {
    const { container, unit } = await page.evaluate(holder => window.opusLayout.held(holder), name)
    if (container.right - container.left > 238) problems.push(`${name} is ${container.right - container.left}px wide in 237px`)
    if (unit.right > container.right) problems.push(`the unit of a field in ${name} ends ${unit.right - container.right}px outside it`)
  }
  return problems
}

async function verifyHeights(page, names) {
  const problems = []
  for (const name of names) {
    for (const [size, expected] of Object.entries(HEIGHTS)) {
      const height = await page.evaluate(([control, value]) => window.opusLayout.height(control, value), [name, size])
      if (!near(height, expected)) problems.push(`${name} at ${size} is ${height}px high, not ${expected}px`)
    }
  }
  return problems
}

async function verifyColumns(page, kind) {
  const problems = []
  for (const direction of ['ltr', 'rtl']) {
    for (const [change, columns] of Object.entries(CHANGES)) {
      const measured = await page.evaluate(([...values]) => window.opusLayout.columns(...values), [kind, change, direction])
      for (const { scrolled, view, heads, cells } of measured) {
        const at = `${kind}, ${direction}, ${change}, scrolled by ${Math.round(scrolled)}px:`
        const report = (matches, message) => { if (!matches) problems.push(`${at} ${message}`) }
        const [start, end] = direction === 'rtl' ? ['right', 'left'] : ['left', 'right']
        const missing = columns.filter(id => heads[id] === undefined || cells[id] === undefined)
        const extra = [...Object.keys(heads), ...Object.keys(cells)].filter(id => !(id in GROUPS) && !columns.includes(id))
        report(missing.length === 0 && extra.length === 0, `missing columns ${missing.join(', ')}, extra ${extra.join(', ')}`)
        if (missing.length > 0) continue
        // Pinned columns lie over the others, so only the columns between them have an order on screen.
        const between = columns.filter(id => id !== 'time' && !GROUPS.Z.includes(id)).map(id => cells[id][start])
        report(between.every((edge, index) => index === 0 || (direction === 'rtl' ? edge < between[index - 1] : edge > between[index - 1])), `columns start at ${between.join(', ')}`)
        for (const [id, head] of Object.entries(heads)) {
          const own = (GROUPS[id] ?? [id]).map(column => cells[column]).filter(cell => cell !== undefined)
          const left = Math.min(...own.map(cell => cell.left)), right = Math.max(...own.map(cell => cell.right))
          report(near(head.left, left) && near(head.right, right), `header ${id} spans ${head.left}–${head.right}, its columns ${left}–${right}`)
        }
        const bottom = Math.max(...Object.values(heads).map(head => head.bottom))
        for (const id of columns) {
          report(near(heads[id].bottom, bottom), `header ${id} ends at ${heads[id].bottom}, the header at ${bottom}`)
          const size = change === 'resized' && id === 'a1' ? 250 : SIZES[id]
          report(near(cells[id].right - cells[id].left, size), `column ${id} is ${cells[id].right - cells[id].left}px wide, not ${size}px`)
        }
        if (cells.time !== undefined) report(near(cells.time[start], view[start]), `the first pinned column starts at ${cells.time[start]}, the view at ${view[start]}`)
        report(near(cells.z2[end], view[end]), `the last pinned column ends at ${cells.z2[end]}, the view at ${view[end]}`)
      }
      if (!(measured[1].scrolled > 0)) problems.push(`${kind}, ${direction}, ${change}: the columns did not scroll`)
    }
  }
  return problems
}
