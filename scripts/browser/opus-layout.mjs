// Measures Opus layouts in every engine: preferred widths, control sizes, and header cells above the columns they name.
import assert from 'node:assert/strict'
import { withOpusFixture } from './opus-overlays.mjs'

/** The height of one row of a control in each density, in pixels. A page without a density is comfortable, and a control without a size is `md`. */
const HEIGHTS = {
  compact: { xs: 24, sm: 26, md: 28, lg: 32, xl: 40 },
  comfortable: { xs: 24, sm: 32, md: 36, lg: 40, xl: 48 },
  spacious: { xs: 28, sm: 36, md: 44, lg: 52, xl: 60 },
}
/** The corner of a control of each size in each density, in pixels. */
const CORNERS = {
  compact: { xs: 6, sm: 8, md: 10, lg: 10, xl: 10 },
  comfortable: { xs: 8, sm: 10, md: 12, lg: 12, xl: 12 },
  spacious: { xs: 10, sm: 12, md: 16, lg: 16, xl: 16 },
}
/** From a thumb to the edge of its ground, at every size and density, in pixels. */
const THUMB_INSET = 3
/** An avatar is round, and the others have no ground of their own: only the text or the marks in them show. */
const OWN_CORNERS = ['Avatar', 'Breadcrumb', 'Rating', 'Skeleton of an avatar']
/** A box, a ring or a number beside a text is about as large as the icon of the size. The ground or the frame of any other control has the whole height. */
const MARKS = ['Checkbox', 'CheckboxGroup', 'CheckboxTree', 'RadioGroup', 'Stepper']
/** A card holds a setting and is higher than its size, which `verifyInsets` measures. */
const CARD = 'Switch in a card'
const TOUCH = { hasTouch: true, isMobile: true }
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
    const { controls, filling, frameless, containers, sized, edged, framed, pressable, withoutDefault, panels, marks } = await first.evaluate(() => {
      const { controls, filling, frameless, containers, sized, edged, framed, pressable, withoutDefault, panels, marks } = window.opusLayout
      return { controls, filling, frameless, containers, sized, edged, framed, pressable, withoutDefault, panels, marks }
    })
    await first.close()
    const problems = (await Promise.all([
      measure(browser, url, async page => [
        ...await verifyWidths(page, controls), ...await verifyFilling(page, filling), ...await verifyContainers(page, containers), ...await verifyCalendarWithTime(page),
        ...await verifyFiles(page), ...await verifyEdges(page, frameless),
      ]),
      measure(browser, url, async page => [
        ...await verifyHeights(page, sized, { none: HEIGHTS.comfortable.md, ...HEIGHTS.comfortable }), ...await verifyHeights(page, withoutDefault, HEIGHTS.comfortable),
        ...await verifyReopened(page), ...await verifyText(page, sized),
      ]),
      ...['compact', 'spacious'].map(density => measure(browser, url, async page => [
        ...await verifyHeights(page, sized, HEIGHTS[density], density), ...await verifyHeights(page, withoutDefault, HEIGHTS[density], density),
      ])),
      measure(browser, url, page => verifyFeedback(page, pressable)),
      measure(browser, url, page => verifyRings(page, sized)),
      ...Object.keys(CORNERS).map(density => measure(browser, url, page => verifyCorners(page, [...sized, ...framed], density))),
      // A finger gets the largest heights in every density, and a text of at least 16px, which must not raise the smallest controls.
      // Firefox has no such device here.
      ...browser.browserType().name() === 'firefox' ? [] : [undefined, 'compact'].map(density => measure(browser, url, page => verifyHeights(page, sized, HEIGHTS.spacious, density), TOUCH)),
      measure(browser, url, async page => [...await verifyPanels(page, panels), ...await verifySurfaces(page), ...await verifyMarks(page, marks, panels)]),
      measure(browser, url, verifyPalette),
      measure(browser, url, verifyInsets),
      measure(browser, url, page => verifyEnds(page, edged)),
      ...['table', 'grid'].map(kind => measure(browser, url, page => verifyColumns(page, kind))),
    ])).flat()
    assert.deepEqual(problems, [])
    return [{ id: 'opus-layout', controls: controls.length, containers: containers.length, sized: sized.length, edged: edged.length, panels: panels.length, marks: marks.length, columns: Object.keys(CHANGES).length, result: 'passed' }]
  })
}

async function openLayout(browser, url, device = {}) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, ...device })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  // The cases load side by side from one development server, which takes longer than a single page beside other work.
  await page.goto(`${url}/layout`, { timeout: 90000 })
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
  for (const variant of ['field', 'card']) for (const multiple of [false, true]) {
    const name = `a file input with variant ${variant} for ${multiple ? 'several files' : 'one file'}`
    const { picker, files, clear, ring, focused, left } = await page.evaluate(values => window.opusLayout.picked(...values), [variant, multiple])
    const place = ({ left, right, top, bottom }) => [left, right, top, bottom].map(Math.round).join(', ')
    if (files.some(file => !near(file.left, picker.left) || !near(file.right, picker.right))) problems.push(`${name} has its picker at ${place(picker)} and its files at ${files.map(place).join(' and ')}`)
    if (clear.some(button => !near(button.right, clear[0].right))) problems.push(`${name} has its clear buttons at ${clear.map(place).join(' and ')}`)
    if ((multiple || variant === 'field') && clear[0].bottom > picker.bottom) problems.push(`${name} clears at ${place(clear[0])}, outside its picker at ${place(picker)}`)
    if (!ring) problems.push(`the picker of ${name} does not show the focus of the native input`)
    if (!focused || left > 0) problems.push(`${name} keeps ${left} clear buttons after it is cleared, with the focus ${focused ? 'on' : 'not on'} its picker`)
    if (variant === 'field') fields.push(`${place(picker)} with a clear button at ${place(clear[0])}`)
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

/**
 * The parts of a command palette share one line at the start, and its rows end with the search row. On a phone it fills
 * the screen, and its way out stands at the end of the search row instead of below the list.
 */
async function verifyPalette(page) {
  const problems = []
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [place, width] of Object.entries({ 'a window': 1200, 'a phone': 390 })) {
    await page.setViewportSize({ width, height: 800 })
    const { starts, clear, row, panel, list, buttons } = await page.evaluate(() => window.opusLayout.palette())
    const names = buttons.map(({ name }) => name.replace(/\s.*/, '')).join(', '), close = buttons.at(-1), full = width < 576
    const ends = [full ? close.right : clear.right, row.right]
    if ([starts, ends].some(lines => lines.some(line => !near(line, lines[0])))) problems.push(`the parts of a palette in ${place} start at ${starts.join(', ')} and end at ${ends.join(', ')}`)
    if (!near(panel.right - panel.left, full ? width : 642)) problems.push(`a palette in ${place} is ${panel.right - panel.left}px wide`)
    if (names !== (full ? 'Close' : 'Open, Close')) problems.push(`a palette in ${place} shows the buttons ${names}`)
    else if (full ? close.bottom > list.top || close.right > width : close.top < list.bottom) problems.push(`a palette in ${place} closes at ${close.top}px, and its list is from ${list.top}px to ${list.bottom}px`)
  }
  return problems
}

/** What stands in a card has one distance to all sides of it, and what stands in a panel under tabs has none to those of the bar. */
async function verifyInsets(page) {
  const problems = []
  for (const [density, heights] of Object.entries(HEIGHTS)) for (const size of Object.keys(heights)) {
    const cards = await page.evaluate(values => window.opusLayout.cards(...values), [size, density])
    for (const [name, sides] of Object.entries(cards)) {
      if (Object.values(sides).some(side => side < 4 || !near(side, sides.start))) problems.push(`the content of a ${name} card at the size ${size} in the density ${density} is ${JSON.stringify(sides)}px from its sides`)
    }
    const thumbs = await page.evaluate(values => window.opusLayout.thumbs(...values), [size, density])
    for (const [name, { distances, outer, inner }] of Object.entries(thumbs)) {
      const at = `the thumb of ${name} at the size ${size} in the density ${density}`
      if (distances.some(distance => !near(distance, THUMB_INSET))) problems.push(`${at} is ${distances.join(', ')}px from the edge of its ground, not ${THUMB_INSET}px`)
      if (!near(inner, Math.max(0, outer - THUMB_INSET))) problems.push(`${at} has corners of ${inner}px in a ground with corners of ${outer}px`)
    }
  }
  // A control of 200px stands beside a word where both fit, and beside a long text once that has 12rem.
  for (const [width, together] of Object.entries({ 200: [], 320: ['word'], 480: ['word', 'long', 'described'] })) {
    const rows = await page.evaluate(value => window.opusLayout.rows(value), width)
    for (const [name, { beside, start, end }] of Object.entries(rows)) {
      if (beside !== together.includes(name) || !near(start, 0) || beside && !near(end, 0)) problems.push(`a row with a label of the kind ${name} in ${width}px has its control ${beside ? 'beside' : 'below'}, ${start}px and ${end}px from its sides`)
    }
  }
  const { start, end } = await page.evaluate(() => window.opusLayout.tabPanel())
  if (!near(start, 0) || !near(end, 0)) problems.push(`the content of a tab panel starts ${start}px and ends ${end}px inside the bar`)
  return problems
}

/**
 * What stands at an end of a control is as far from that end as from the top, and the text starts where its square ends.
 * A button in the place of an icon has the icon at the same point, and a clear button moves nothing at the end.
 */
async function verifyEnds(page, names) {
  const problems = []
  const pages = [...Object.keys(HEIGHTS).map(density => [density, 'ltr', Object.keys(HEIGHTS[density])]), ['comfortable', 'rtl', ['md']]]
  for (const name of names) for (const [density, direction, sizes] of pages) {
    const measured = await page.evaluate(values => window.opusLayout.ends(...values), [name, sizes, density, direction])
    sizes.forEach((size, index) => {
      for (const [kind, { drawn, given, start, end, last, top, text, height }] of Object.entries(measured[index])) {
        const at = `${name} with ${kind} at the size ${size} in the density ${density}, ${direction},`, { icons } = measured[index]
        if (drawn !== given) problems.push(`${at} draws ${drawn} of the ${given} icons it takes`)
        else if (!near(start, top[0]) || !near(end, top[1])) problems.push(`${at} has its icons ${start}px and ${end}px from its ends and ${top.join('px and ')}px from its top`)
        else if (!near(last, icons.last)) problems.push(`${at} has what stands at its end ${last}px from there, and with icons ${icons.last}px`)
        // The square is inside the line of the frame.
        if (!near(text, height - 1)) problems.push(`${at} is ${height}px high and starts its text at ${text}px`)
      }
    })
  }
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

/** A control has the height of its size, and what it shows fills that height, so that all of a row look equally high. */
async function verifyHeights(page, names, expected, density) {
  const problems = []
  const sizes = Object.keys(expected)
  for (const name of names.filter(name => name !== CARD)) {
    const heights = await page.evaluate(values => window.opusLayout.heights(...values), [name, sizes.map(size => size === 'none' ? null : size), density])
    sizes.forEach((size, index) => {
      const { height, seen } = heights[index], at = `${name} at the size ${size}${density ? ` in the density ${density}` : ''}`
      if (!near(height, expected[size])) problems.push(`${at} is ${height}px high, not ${expected[size]}px`)
      if (seen > 0 && !MARKS.includes(name) && !near(seen, expected[size])) problems.push(`${at} takes ${height}px and shows ${seen}px of it`)
    })
  }
  return problems
}

/** A control without a frame starts where its place starts, so that it lines up with the text above and below it. */
async function verifyEdges(page, names) {
  const problems = []
  for (const name of names) for (const size of ['xs', 'md', 'xl']) {
    const off = await page.evaluate(values => window.opusLayout.edges(...values), [name, size])
    if (!near(off, 0)) problems.push(`${name} at the size ${size} shows its content ${off}px from ${name === 'Avatar' ? 'its middle' : 'its start'}`)
  }
  // The others show their value on a ground of their own.
  for (const name of names.filter(name => !['Avatar', 'MultiThumbSlider', 'Slider', 'Switch'].includes(name))) {
    const painted = await page.evaluate(control => window.opusLayout.grounds(control), name)
    if (painted.length > 0) problems.push(`${name} has no frame and paints ${painted.join(' and ')} while it is read-only`)
  }
  return problems
}

/** A part gets stronger under a pointer and while it is pressed. A state that replaces the ground of a part with a lighter one looks like its opposite. */
async function verifyFeedback(page, names) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const problems = []
  for (const name of names) {
    const parts = await page.evaluate(control => window.opusLayout.parts(control), name)
    for (const [index, { x, y }] of parts.entries()) {
      await page.mouse.move(0, 0)
      const lightness = () => page.evaluate(part => window.opusLayout.lightness(part), index)
      const rest = await lightness()
      const compare = async (state) => {
        const now = await lightness(), lighter = now.findIndex((value, layer) => value > rest[layer] + 1)
        if (lighter >= 0) problems.push(`part ${index} of ${name} is lighter while it is ${state}: ${Math.round(rest[lighter])} becomes ${Math.round(now[lighter])}`)
      }
      await page.mouse.move(x, y)
      await compare('under a pointer')
      await page.mouse.down()
      // A press chooses a tab at once, and the chosen one of a tray is raised.
      if (!await page.evaluate(part => window.opusLayout.chosen(part), index)) await compare('pressed')
      // Let go beside the part, so that nothing is chosen, opened or followed.
      await page.mouse.move(0, 0)
      await page.mouse.up()
    }
  }
  return problems
}

/** The keyboard shows a ring that stays inside its element, where nothing around it can cut the ring. A press shows none. */
async function verifyRings(page, names) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const problems = []
  for (const name of names) {
    const { x, y } = await page.evaluate(control => window.opusLayout.focusable(control), name)
    for (let step = 0; step < 4; step += 1) {
      await page.keyboard.press('Tab')
      const focused = await page.evaluate(() => window.opusLayout.rings())
      if (!focused) break
      for (const { part, reach } of focused.rings) {
        if (reach > 0) problems.push(`the ring of ${part} in ${name} reaches ${reach}px out of it`)
      }
      if (focused.marked && focused.rings.length === 0) problems.push(`${name} shows no ring under the keyboard`)
    }
    // A press gives the focus to a page that has none, which a browser takes for the keyboard unless it is told otherwise.
    await page.evaluate(() => window.opusLayout.leave())
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 4, y)
    const pressed = await page.evaluate(() => window.opusLayout.rings())
    if (pressed && !pressed.text && pressed.rings.length > 0) problems.push(`${name} shows a ring at ${pressed.rings.map(({ part }) => part).join(', ')} while a pointer presses it`)
    await page.mouse.move(0, 0)
    await page.mouse.up()
  }
  return [...new Set(problems)]
}

/** All controls of one size have one corner, and all frames around rows have that of the largest sizes. */
async function verifyCorners(page, names, density) {
  const problems = [], expected = CORNERS[density], sizes = Object.keys(expected)
  for (const name of names.filter(name => !OWN_CORNERS.includes(name))) {
    const measured = await page.evaluate(values => window.opusLayout.corners(...values), [name, sizes, density])
    sizes.forEach((size, index) => {
      const { corners, holds } = measured[index], corner = holds ? expected.xl : expected[size]
      // A tab stands on the line below it, where it has no corners.
      const own = name === 'Tabs' ? corners.filter(value => value > 0) : corners
      if (own.length !== 1 || own[0] !== corner) problems.push(`${name} at the size ${size} in the density ${density} has corners of ${corners.join(' and ')}px, not ${corner}px`)
    })
  }
  return problems
}

/** The text of a control has the font, the sizes and the weights of the theme, also on a page with its own. */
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
