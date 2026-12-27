// Measures Opus layouts in every engine: preferred widths, control sizes, and header cells above the columns they name.
import assert from 'node:assert/strict'
import { withOpusFixture } from './opus-overlays.mjs'

/** The height of one row of a control, in pixels. A control without a size is `md`. */
const HEIGHTS = { xs: 28, sm: 36, md: 44, lg: 52, xl: 60 }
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
    await first.waitForLoadState('networkidle')
    const { controls, filling, containers, sized, withoutDefault, panels, marks } = await first.evaluate(() => {
      const { controls, filling, containers, sized, withoutDefault, panels, marks } = window.opusLayout
      return { controls, filling, containers, sized, withoutDefault, panels, marks }
    })
    await first.close()
    const problems = (await Promise.all([
      measure(browser, url, async page => [
        ...await verifyWidths(page, controls), ...await verifyFilling(page, filling), ...await verifyContainers(page, containers), ...await verifyCalendarWithTime(page),
        ...await verifyFiles(page),
      ]),
      measure(browser, url, async page => [
        ...await verifyHeights(page, sized, { none: HEIGHTS.md, ...HEIGHTS }), ...await verifyHeights(page, withoutDefault, HEIGHTS), ...await verifyReopened(page),
        ...await verifyText(page, sized),
      ]),
      // A finger gets a text of at least 16px, which must not raise the smallest controls. Firefox has no such device here.
      ...browser.browserType().name() === 'firefox' ? [] : [measure(browser, url, page => verifyHeights(page, sized, HEIGHTS), { hasTouch: true, isMobile: true })],
      measure(browser, url, async page => [...await verifyPanels(page, panels), ...await verifySurfaces(page), ...await verifyMarks(page, marks, panels)]),
      ...['table', 'grid'].map(kind => measure(browser, url, page => verifyColumns(page, kind))),
    ])).flat()
    assert.deepEqual(problems, [])
    return [{ id: 'opus-layout', controls: controls.length, containers: containers.length, sized: sized.length, panels: panels.length, marks: marks.length, columns: Object.keys(CHANGES).length, result: 'passed' }]
  })
}

async function openLayout(browser, url, device = {}) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, ...device })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${url}/layout`)
  await page.waitForFunction(() => window.opusLayout !== undefined, null, { timeout: 20000 })
    .catch(() => { throw new Error(`Opus layout fixture did not load: ${errors.join('; ')}`) })
  return page
}

async function measure(browser, url, run, device) {
  const page = await openLayout(browser, url, device)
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

/** A field for a text or for a choice of a list fills its place, a narrow one too, and a picker leaves room for others in a row. */
async function verifyFilling(page, names) {
  const problems = []
  for (const name of names) {
    const { room, narrow, row } = await page.evaluate(control => window.opusLayout.filled(control), name)
    if (Math.abs(room.width - 700) > 1) problems.push(`${name} is ${room.width}px wide in a place of 700px`)
    if (Math.abs(narrow.width - 160) > 1 || narrow.right > 161) problems.push(`${name} is ${narrow.width}px wide in a place of 160px and what it holds ends at ${narrow.right}px`)
    if (/select|combobox/.test(name) && row.width > 700) problems.push(`${name} is ${row.width}px wide in a row`)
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

/** The body of a panel has the same inset on both sides, and neither moves nor changes its width once it scrolls. */
async function verifyPanels(page, names) {
  const problems = []
  for (const name of names) {
    const [short, long] = await page.evaluate(panel => window.opusLayout.insets(panel), name)
    if (short.scrolls || !long.scrolls) problems.push(`${name}: the body scrolls short ${short.scrolls}, long ${long.scrolls}`)
    for (const { start, end } of [short, long]) if (!near(start, end)) problems.push(`the body of ${name} is ${start}px from its start and ${end}px from its end`)
    if (short.width !== long.width) problems.push(`the body of ${name} is ${short.width}px wide and ${long.width}px once it scrolls`)
  }
  // A panel states its own geometry, which the controls in it do not take over.
  const { page: expected, ...nested } = await page.evaluate(() => window.opusLayout.nested())
  for (const [name, measured] of Object.entries(nested)) if (measured !== expected) problems.push(`controls in ${name} are ${measured}, and in the page ${expected}`)
  return problems
}

/** A file input clears in its picker, whose field is the same for one file and for several, and its list keeps the columns of the picker. */
async function verifyFiles(page) {
  const problems = [], fields = []
  for (const variant of ['compact', 'card']) for (const multiple of [false, true]) {
    const name = `a file input with variant ${variant} for ${multiple ? 'several files' : 'one file'}`
    const { picker, files, clear, ring, focused, left } = await page.evaluate(values => window.opusLayout.picked(...values), [variant, multiple])
    const place = ({ left, right, top, bottom }) => [left, right, top, bottom].map(Math.round).join(', ')
    if (files.some(file => !near(file.left, picker.left) || !near(file.right, picker.right))) problems.push(`${name} has its picker at ${place(picker)} and its files at ${files.map(place).join(' and ')}`)
    if (clear.some(button => !near(button.right, clear[0].right))) problems.push(`${name} has its clear buttons at ${clear.map(place).join(' and ')}`)
    if ((multiple || variant === 'compact') && clear[0].bottom > picker.bottom) problems.push(`${name} clears at ${place(clear[0])}, outside its picker at ${place(picker)}`)
    if (!ring) problems.push(`the picker of ${name} does not show the focus of the native input`)
    if (!focused || left > 0) problems.push(`${name} keeps ${left} clear buttons after it is cleared, with the focus ${focused ? 'on' : 'not on'} its picker`)
    if (variant === 'compact') fields.push(`${place(picker)} with a clear button at ${place(clear[0])}`)
  }
  if (new Set(fields).size > 1) problems.push(`the field of a file input is at ${fields.join(' for one file and at ')} for several`)
  return problems
}

/** A wide number control keeps its buttons at its ends, and a menu shows all of its commands where the options of a select scroll. */
async function verifySurfaces(page) {
  const problems = []
  const { width, before, after } = await page.evaluate(() => window.opusLayout.stretched(320))
  if (!near(width, 320) || !near(before, after)) problems.push(`a number control of ${width}px has ${before}px before its buttons and ${after}px after them`)
  const menu = await page.evaluate(() => window.opusLayout.hidden('menu')), select = await page.evaluate(() => window.opusLayout.hidden('select'))
  if (menu > 0) problems.push(`a menu hides ${menu}px of its commands`)
  if (select <= 0) problems.push('the options of a select do not scroll')
  // The arrow points at the button from the first frame on, and does not turn on its way.
  for (const [side, turn] of Object.entries({ top: '180deg', right: '-90deg', bottom: '0deg', left: '90deg' })) {
    const seen = new Set((await page.evaluate(value => window.opusLayout.arrow(value), side)).map(text => text.replace('none', '0deg')))
    if (seen.size !== 1 || !seen.has(`${side} ${turn}`)) problems.push(`the arrow at the ${side} is ${[...seen].join(', ')}`)
  }
  // The panel of a menubar slides from one menu to the next.
  const { before: from, after: positions } = await page.evaluate(() => window.opusLayout.switched()), to = positions.at(-1)
  if (!(to > from + 40) || !positions.some(left => left > from + 4 && left < to - 4)) problems.push(`the panel of a menubar jumps from ${from} to ${to}: ${[...new Set(positions)].join(', ')}`)
  return problems
}

/** A mark is on the selected part from the first frame on, however that part came to its place, and slides only to a new selection. */
async function verifyMarks(page, names, panels) {
  const problems = []
  for (const name of names) for (const place of ['page', ...panels]) {
    const { selected, ...still } = await page.evaluate(values => window.opusLayout.marked(...values), [name, place])
    for (const [change, distances] of Object.entries(still)) {
      if (distances.length === 0 || distances.some(distance => distance > 2)) problems.push(`the mark of ${name} in ${place}, ${change}, is off by ${distances.join(', ') || 'nothing, as it is not there'}`)
    }
    if (!selected.some(distance => distance > 4) || selected.at(-1) > 2) problems.push(`the mark of ${name} in ${place} does not slide to a new selection: ${selected.join(', ')}`)
  }
  return problems
}

/** A virtual collection keeps the place of the reader while its dialog is closed, and has the sizes its items have in the layout. */
async function verifyReopened(page) {
  const problems = []
  for (const name of ['list', 'grid']) {
    const { before, after, apart, slid } = await page.evaluate(value => window.opusLayout.reopened(value), name)
    if (before.id === '0' || after === undefined || !near(before.at, after.at)) problems.push(`item ${before.id}, the first visible one of a ${name}, is at ${before.at}px, and at ${after?.at}px once its dialog opens again`)
    if (apart > 0.05) problems.push(`the rows of a ${name} in a dialog are up to ${apart}px off each other`)
    if (slid > 0) problems.push(`${slid} items of a ${name} slide although nothing rearranged them`)
  }
  return problems
}

async function verifyHeights(page, names, expected) {
  const problems = []
  const sizes = Object.keys(expected)
  for (const name of names) {
    const heights = await page.evaluate(([control, values]) => window.opusLayout.heights(control, values), [name, sizes.map(size => size === 'none' ? null : size)])
    sizes.forEach((size, index) => {
      if (!near(heights[index], expected[size])) problems.push(`${name} at the size ${size} is ${heights[index]}px high, not ${expected[size]}px`)
    })
  }
  return problems
}

/** The text of a control has the font and the weights of the theme, also on a page with its own. */
async function verifyText(page, names) {
  const problems = []
  for (const name of names) {
    for (const text of await page.evaluate(control => window.opusLayout.foreignText(control), name)) problems.push(`${name} has ${text}`)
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
