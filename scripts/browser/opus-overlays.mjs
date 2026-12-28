// Opens every Opus overlay family, alone and inside a dialog, and compares its computed look with the record.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const RECORD = 'packages/opus/tests/browser/overlay-styles.json'
const open = {
  'lightbox': page => page.locator('#subject button').first().click(),
  'tooltip': page => page.locator('#subject button').hover(),
  'shared-tooltip': page => page.locator('#subject button').hover(),
  'combobox': openByKey,
  'tree-select': openByKey,
  'context-menu': page => page.locator('#subject [tabindex="0"]').click({ button: 'right' }),
  'date-picker': openPicker,
  'date-range-picker': openPicker,
  'time-picker': openPicker,
}

async function openByKey(page) {
  await page.locator('#subject input[role="combobox"]').click()
  await page.keyboard.press('ArrowDown')
}
function openPicker(page) { return page.locator('#subject button[aria-haspopup]').first().click() }

/**
 * The recorded look of every family, every overlay that takes `sheet` on both sides of the narrow width, and the date
 * fields that scroll. All use one server, because two would rewrite each other's prepared dependencies.
 */
export function verifyOpusOverlays(browser, aliases, update) {
  return withOpusFixture(aliases, async (url) => {
    // The first load prepares the dependencies, which can reload the page.
    const page = await browser.newPage()
    await page.goto(url)
    await page.waitForFunction(() => window.opusSheetFamilies !== undefined, null, { timeout: 20000 })
    await page.waitForLoadState('networkidle')
    const families = await page.evaluate(() => window.opusSheetFamilies)
    await page.close()
    return Promise.all([verifyStyles(browser, url, update), verifySheets(browser, url, families), verifyCalendarLists(browser, url), verifyBranches(browser, url)])
  })
}

export async function withOpusFixture(aliases, run) {
  const server = spawn(process.execPath, ['packages/opus/scripts/serve-browser-verification.mjs'], {
    env: { ...process.env, SECTILE_BROWSER_PORT: '0', SECTILE_BROWSER_ALIASES: JSON.stringify(aliases) }, stdio: ['ignore', 'pipe', 'pipe'],
  })
  try { return await run(await ready(server)) }
  finally { server.kill('SIGTERM') }
}

async function verifyStyles(browser, url, update) {
  // Tall enough that popups reach their own size limits instead of the font-dependent space around the trigger.
  const context = await browser.newContext({ viewport: { width: 1000, height: 1400 }, colorScheme: 'light', reducedMotion: 'no-preference' })
  try {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    await page.goto(url)
    await page.waitForFunction(() => window.opusOverlayFamilies !== undefined, null, { timeout: 20000 })
      .catch(() => { throw new Error(`Opus fixture did not load: ${errors.join('; ')}`) })
    const families = await page.evaluate(() => window.opusOverlayFamilies)
    const record = {}
    for (const family of families) {
      for (const nested of [false, true]) {
        const name = `${family}${nested ? ' in dialog' : ''}`
        await page.mouse.move(0, 0)
        await page.goto(`${url}/?family=${family}${nested ? '&nested' : ''}`)
        await page.locator('#subject').waitFor({ timeout: 10000 })
          .catch(() => { throw new Error(`${name} did not render: ${errors.join('; ')}`) })
        await settle(page)
        const before = await visibleSurfaces(page)
        await (open[family] ?? (target => target.locator('#subject button').first().click()))(page)
        await page.waitForFunction(count => document.querySelectorAll('[data-scope][data-part="content"]:not([hidden])').length > count, before, { timeout: 5000 })
          .catch(() => { throw new Error(`${name} did not open: ${errors.join('; ')}`) })
        await settle(page)
        record[name] = await describe(page)
      }
    }
    await verifyToastSwipe(page, url)
    for (const hover of ['tooltip', 'tooltip-mounting', 'popover', 'popover-mounting', 'shared-tooltip']) await verifyHoverPath(page, url, hover)
    assert.deepEqual(errors, [])
    if (update) writeFileSync(RECORD, `${JSON.stringify(record, null, 2)}\n`)
    else assert.deepEqual(record, JSON.parse(readFileSync(RECORD, 'utf8')), 'Opus overlay styles differ from the record')
    return { id: 'opus-overlay-styles', families: families.length, recorded: update }
  } finally {
    await context.close()
  }
}

// 36rem, the default narrow width.
const NARROW = 576
const HEIGHT = 700

async function verifySheets(browser, url, families) {
  const scenarios = [
    ...families.flatMap(family => [[`${family} shape`, page => sheetShape(page, url, family)], [`${family} resize`, page => sheetResize(page, url, family)]]),
    ...['dialog', 'popover', 'date', 'time', 'select', 'cascade-select', 'menu-button'].map(family => [`${family} close`, page => sheetClose(page, url, family)]),
    ['exit', page => sheetExit(page, url)], ['screens', page => sheetScreens(page, url)], ['media listeners', page => sheetListeners(page, url)],
    ['moved dialog', page => sheetMovedDialog(page, url)], ['close option', page => sheetCloseOption(page, url)],
    ['in place', page => sheetInPlace(page, url)], ['in a dialog', page => sheetInDialog(page, url)], ['submenu', page => sheetSubmenu(page, url)],
  ]
  await runScenarios(browser, 'sheet', scenarios)
  return { id: 'opus-overlay-sheets', families: families.length, scenarios: scenarios.length }
}

async function runScenarios(browser, kind, scenarios) {
  const pending = [...scenarios], failures = []
  // A few pages at once: every scenario mostly waits for motion.
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let next = pending.shift(); next; next = pending.shift()) {
      const [name, run, device] = next, errors = []
      const context = await browser.newContext({ viewport: { width: 390, height: HEIGHT }, reducedMotion: 'no-preference', ...device })
      const page = await context.newPage()
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', message => {
        // Firefox reports its own view of the local server once a page stays open for a while.
        if (['error', 'warning'].includes(message.type()) && !message.text().includes('classified as a bounce tracker')) errors.push(message.text())
      })
      try {
        await run(page)
        assert.deepEqual(errors, [])
      } catch (error) {
        failures.push(`${kind} ${name}: ${error.message}`)
      } finally { await context.close() }
    }
  }))
  assert.equal(failures.length, 0, failures.join('\n\n'))
}

/** Date fields whose calendar is a list of months: in a sheet, in a popover and beside a time. */
async function verifyCalendarLists(browser, url) {
  // Firefox has no device with a finger here.
  const finger = browser.browserType().name() === 'firefox' ? undefined : { hasTouch: true, isMobile: true }
  const scenarios = [
    ...calendars.flatMap(family => [390, 1000].map(width => [`${family} opening at ${width}px`, page => listOpening(page, url, family, width)])),
    ...calendars.map(family => [`${family} in a sheet`, page => listInSheet(page, url, family)]),
    ...['date-time', 'date-time-range'].flatMap(family => ['page', 'scroll'].map(paging =>
      [`the time of a ${family} in a sheet (${paging})`, page => timeInSheet(page, url, { family, paging, row: 36 })])),
    ...finger ? [['the time of a date-time under a finger', page => timeInSheet(page, url, { family: 'date-time', paging: 'scroll', row: 44 }), finger]] : [],
    ['fast scrolling', page => listFling(page, url)], ['a range across months', page => listRange(page, url)], ['another shape', page => listResize(page, url)],
  ]
  await runScenarios(browser, 'calendar list', scenarios)
  return { id: 'opus-calendar-lists', scenarios: scenarios.length }
}

/** Overlays that are open, or take focus, inside one that a controller opens and closes. */
async function verifyBranches(browser, url) {
  const scenarios = [
    ...['popover', 'select', 'cascade-select', 'date', 'menu-button', 'context-menu', 'dialog'].map(family => [`${family} in a dialog`, page => branchExit(page, url, family, 'dialog')]),
    ['popover in a popover', page => branchExit(page, url, 'popover', 'popover')], ['tooltip in a dialog', page => branchTooltip(page, url)],
  ]
  await runScenarios(browser, 'branch', scenarios)
  return { id: 'opus-overlay-branches', scenarios: scenarios.length }
}

async function openBranch(page, url, family, outer) {
  await page.setViewportSize({ width: 1000, height: HEIGHT })
  await page.goto(`${url}/?${new URLSearchParams({ branch: family, outer })}`)
  await page.locator('#open').click()
  await page.locator('#subject').waitFor({ timeout: 10000 })
  await settle(page)
}

async function branchExit(page, url, family, outer) {
  await openBranch(page, url, family, outer)
  // Long enough to read several frames of every exit, also when the machine is busy. The dialog leaves before what it holds.
  await page.addStyleTag({ content: `@media (prefers-reduced-motion: no-preference) {
    :root { --opus-motion-fast: 400ms !important; --opus-motion-standard: 400ms !important; }
    [data-scope="dialog"][data-part="content"]:has(#subject) { transition-duration: 200ms !important; animation-duration: 200ms !important; }
  }` })
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion })
    if (reducedMotion === 'reduce') {
      await page.locator('#open').click()
      await settle(page)
    }
    await page.locator('#subject [tabindex="0"], #subject button').last().click({ button: family === 'context-menu' ? 'right' : 'left' })
    await settle(page)
    const { surfaces, closed } = await page.evaluate(async () => {
      const surfaces = [...document.querySelectorAll('[data-scope][data-part="content"][data-state="open"]')]
        .sort((left, right) => Number(right.querySelector('#subject') !== null) - Number(left.querySelector('#subject') !== null))
        .map(element => ({ element, frames: 0, accepts: false, faded: false }))
      const until = performance.now() + 900
      window.opusBranch.closed.length = 0
      window.opusBranch.outer.close()
      while (performance.now() < until) {
        await new Promise(resolve => requestAnimationFrame(resolve))
        for (const surface of surfaces) {
          const { element } = surface
          if (!element.isConnected || element.hidden || element.dataset.state !== 'closed') continue
          surface.frames += 1
          surface.accepts ||= !element.inert || element.contains(document.activeElement)
          surface.faded ||= Number(getComputedStyle(element).opacity) < 0.9
        }
      }
      return { surfaces: surfaces.map(({ frames, accepts, faded }) => ({ frames, accepts, faded })), closed: [...window.opusBranch.closed] }
    })
    assert.equal(surfaces.length, 2)
    for (const { frames, accepts, faded } of surfaces) {
      assert.equal(accepts, false, 'a leaving surface takes no input or focus')
      if (reducedMotion === 'reduce') assert.ok(frames <= 2, `reduced motion shows ${frames} frames`)
      else assert.ok(frames > 2 && faded, `exits: ${JSON.stringify(surfaces)}`)
    }
    assert.deepEqual(closed, ['inner', 'outer'])
  }
}

// The focus a dialog moves after a mouse click is not visible, so a tooltip that mounts with it stays closed.
async function branchTooltip(page, url) {
  await openBranch(page, url, 'tooltip', 'dialog')
  const open = () => page.evaluate(() => [...document.querySelectorAll('[data-scope][data-part="content"][data-state="open"]')].map(element => element.dataset.scope).sort())
  assert.deepEqual(await open(), ['dialog'])
  assert.equal(await page.evaluate(() => document.activeElement.closest('#subject') !== null), true)
  await page.keyboard.press('Escape')
  await settle(page)
  assert.deepEqual(await open(), [])
  // The keyboard opens it from the same focus.
  await page.locator('#open').focus()
  await page.keyboard.press('Enter')
  await settle(page)
  assert.deepEqual(await open(), ['dialog', 'tooltip'])
}

const sheetSurface = page => page.locator('[data-scope][data-part="content"][data-state="open"]').last()
const resizeTo = (page, width) => page.setViewportSize({ width, height: HEIGHT })

async function openSheet(page, url, family, query = {}) {
  await page.goto(`${url}/?${new URLSearchParams({ sheet: family, ...query })}`)
  await page.locator('#subject').waitFor({ timeout: 10000 })
  await openAgain(page, family)
}
async function openAgain(page, family) {
  if (family === 'context-menu') await page.locator('#subject [tabindex="0"]').click({ button: 'right' })
  // The first one: without a portal the popup and its buttons follow in the same container.
  else await page.locator('#subject button[aria-haspopup]').first().click()
  await sheetSurface(page).waitFor({ timeout: 5000 })
}
const placement = page => sheetSurface(page).evaluate(element => element.dataset.placement)
const waitPlacement = (page, name) => page.waitForFunction(expected =>
  [...document.querySelectorAll('[data-scope][data-part="content"][data-state="open"]')].at(-1)?.dataset.placement === expected, name, { timeout: 3000 })
  .catch(async () => { throw new Error(`the placement is ${await placement(page)}, not ${name}`) })
// A calendar's sheet draws no handle and no close control: a press outside closes it, and the control is there for assistive technology only.
const calendar = family => family.startsWith('date')
const base = family => family.startsWith('dialog') ? 'free' : 'anchored'

const calendars = ['date', 'date-range', 'date-time', 'date-time-range']
// The sixth week of its month, which a list with a title cannot show together with the first.
const lastDay = { year: 2026, month: 8, day: 31 }
const openList = (page, url, family, props = {}) => {
  const time = { hour: 9, minute: 30, second: 0, millisecond: 0 }
  const end = { year: 2026, month: 10, day: 2 }
  const defaultValue = {
    'date': lastDay, 'date-range': { start: lastDay, end }, 'date-time': { date: lastDay, time }, 'date-time-range': { start: { date: lastDay, time }, end: { date: end, time } },
  }[family]
  return openSheet(page, url, family, { props: JSON.stringify({ paging: 'scroll', defaultValue, ...props }) })
}
/** Reads the shown list: its month at the top, whether months cover it, how many are drawn, and the focused day. */
const readList = page => page.evaluate(() => {
  const list = document.querySelector('[data-part="month-list"]'), view = list.getBoundingClientRect(), cell = document.activeElement.getBoundingClientRect()
  const months = [...list.querySelectorAll('[data-part="month"]')].map(month => ({ name: month.getAttribute('aria-label'), box: month.getBoundingClientRect() }))
    .filter(({ box }) => box.bottom > view.top + 1 && box.top < view.bottom - 1).sort((first, second) => first.box.top - second.box.top)
  return {
    top: months[0]?.name, position: list.scrollTop, drawn: list.querySelectorAll('[data-part="month"]').length, seen: months.length,
    covered: months.length > 0 && months[0].box.top <= view.top + 1 && months.at(-1).box.bottom >= view.bottom - 1
      && months.every(({ box }, index) => index === 0 || Math.abs(box.top - months[index - 1].box.bottom) < 1),
    focus: document.activeElement.getAttribute('aria-label'), focusSeen: list.contains(document.activeElement) && cell.top >= view.top - 1 && cell.bottom <= view.bottom + 1,
  }
})

/** The first frame that shows the list has the month and the day in place, also while the popup still grows. */
async function listOpening(page, url, family, width) {
  await page.addInitScript(() => {
    window.listFrames = []
    const sample = () => {
      const list = document.querySelector('[data-part="month-list"]'), view = list?.getBoundingClientRect()
      if (view?.height > 0) window.listFrames.push([...list.querySelectorAll('[data-part="month"]')].find(month => month.getBoundingClientRect().bottom > view.top + 1)?.getAttribute('aria-label') ?? 'none')
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await resizeTo(page, width)
  await openList(page, url, family)
  await settle(page)
  assert.deepEqual(await page.evaluate(() => [...new Set(window.listFrames)]), ['August 2026'])
  const opened = await readList(page)
  assert.deepEqual([opened.focusSeen, opened.covered], [true, true], JSON.stringify(opened))
  assert.match(opened.focus, /August 31, 2026/)
  // Another opening starts at the value again.
  await page.locator('[data-part="month-list"]').evaluate(list => { list.scrollTop += 3000 })
  await settle(page)
  assert.notEqual((await readList(page)).top, 'August 2026')
  await page.keyboard.press('Escape')
  await settle(page)
  await openAgain(page, family)
  await settle(page)
  const again = await readList(page)
  assert.deepEqual([again.top, again.focus, again.focusSeen], [opened.top, opened.focus, true])
}

/** The list takes the height the sheet leaves it in every view, and nothing but the list scrolls. */
async function listInSheet(page, url, family) {
  await resizeTo(page, 360)
  await openList(page, url, family)
  await settle(page)
  await page.evaluate(() => { document.body.style.minBlockSize = '3000px' })
  // The choice of a year or month has a content part of its own inside the sheet.
  const shape = () => page.locator('[data-part="content"][data-placement="edge"]').evaluate((element) => {
    const frame = element.querySelector('.opus-overlay-part-frame'), list = [...element.querySelectorAll('.opus-calendar-list')].find(node => node.checkVisibility())
    return { height: element.getBoundingClientRect().height, inner: frame.scrollHeight - frame.clientHeight, rest: frame.scrollTop + window.scrollY, list: list.clientHeight }
  })
  const days = await shape()
  assert.equal(days.height, Math.min(608, HEIGHT * 0.85))
  assert.equal(days.inner, 0, 'the sheet itself has nothing to scroll')
  const box = await page.locator('[data-part="month-list"]').boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  for (const distance of [900, -5000]) {
    const before = (await readList(page)).position
    await page.mouse.wheel(0, distance)
    await settle(page)
    assert.notEqual((await readList(page)).position, before)
    assert.equal((await shape()).rest, 0, 'the sheet and the page stay')
  }
  const choose = page.locator('[data-part="year-view-trigger"]:visible')
  await choose.click()
  for (const cells of ['year', 'month']) {
    await settle(page)
    const { height, inner } = await shape()
    assert.deepEqual([height, inner], [days.height, 0], `the choice of a ${cells}`)
    await page.locator(`.opus-calendar-list[data-cells="${cells}"] [data-part="cell"][tabindex="0"]`).click()
  }
  await settle(page)
  const back = await readList(page)
  assert.deepEqual([back.focusSeen, (await shape()).list], [true, days.list], JSON.stringify(back))
  // Escape leaves the years, the months and then the sheet.
  await choose.click()
  for (const [left, right] of [['year', 'month'], ['month', 'day']]) {
    await settle(page)
    await page.keyboard.press('Escape')
    await settle(page)
    const seen = await page.locator('.opus-calendar-list:visible').evaluateAll(lists => lists.map(list => list.dataset.cells ?? 'day'))
    assert.deepEqual(seen, [right], `Escape in the choice of a ${left}`)
  }
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal(await page.locator('[data-part="content"][data-state="open"]').count(), 0)
}

/**
 * A sheet shows its calendar or one time in the same height, and one step back leads from the time to where it was. A row
 * of the time has the height of a control: `row`.
 */
async function timeInSheet(page, url, { family, paging, row }) {
  const surface = page.locator('[data-part="content"][data-placement="edge"]'), buttons = page.locator('.opus-temporal-picker__times button')
  const read = () => surface.evaluate(element => {
    const frame = element.querySelector('.opus-overlay-part-frame'), box = node => { const { left, right, top, bottom } = node.getBoundingClientRect(); return { left, right, top, bottom } }
    return {
      height: element.getBoundingClientRect().height, still: frame.scrollHeight - frame.clientHeight + frame.scrollTop + window.scrollY === 0 && frame.scrollWidth === frame.clientWidth,
      calendar: element.querySelector('.opus-temporal-picker__calendar').checkVisibility({ visibilityProperty: true }), list: element.querySelector('[data-part="month-list"]')?.scrollTop,
      frame: box(frame), columns: [...element.querySelectorAll('[role="listbox"]')].map(column => ({ ...box(column), chosen: box(column.querySelector('[aria-selected="true"]')), position: column.scrollTop })),
    }
  })
  for (const width of [360, 390]) {
    await resizeTo(page, width)
    await openList(page, url, family, { paging })
    await settle(page)
    await page.evaluate(() => { document.body.style.minBlockSize = '3000px' })
    const days = await read(), focus = await page.evaluate(() => document.activeElement.getAttribute('aria-label'))
    assert.deepEqual([days.calendar, days.still, days.columns.length], [true, true, 0], JSON.stringify(days))
    assert.match(focus, /August 31, 2026/)
    const count = await buttons.count()
    assert.equal(count, family === 'date-time' ? 1 : 2)
    for (let index = 0; index < count; index++) {
      await buttons.nth(index).click()
      await settle(page)
      const time = await read()
      assert.deepEqual([time.height, time.calendar, time.still, time.columns.length], [days.height, false, true, 3], `${width}px: ${JSON.stringify(time)}`)
      for (const { left, right, top, bottom, chosen } of time.columns) {
        assert.ok(left >= time.frame.left && right <= time.frame.right && top >= time.frame.top && bottom - top > 200, `a column in reach: ${JSON.stringify(time)}`)
        assert.ok(chosen.top >= top - 1 && chosen.bottom <= bottom + 1 && Math.abs(chosen.bottom - chosen.top - row) < 1, `the chosen time in view: ${JSON.stringify(time)}`)
      }
      assert.ok(await page.evaluate(() => document.activeElement === document.querySelector('.opus-temporal-picker__time [role="listbox"]')), 'focus in the first column')
      assert.deepEqual(await buttons.evaluateAll(all => all.map(button => button.ariaPressed)), Array.from({ length: count }, (_, at) => String(at === index)))
    }
    // The minutes scroll, and nothing around them does.
    const [, minutes] = (await read()).columns
    await page.mouse.move((minutes.left + minutes.right) / 2, (minutes.top + minutes.bottom) / 2)
    for (const distance of [300, 9000]) {
      await page.mouse.wheel(0, distance)
      await settle(page)
    }
    const scrolled = await read()
    assert.ok(scrolled.columns[1].position > minutes.position && scrolled.still, JSON.stringify(scrolled))
    await page.keyboard.press('Escape')
    await settle(page)
    const back = await read()
    assert.deepEqual([back.height, back.calendar, back.list, back.columns.length], [days.height, true, days.list, 0], JSON.stringify(back))
    assert.ok(await buttons.last().evaluate(button => document.activeElement === button), 'focus on the button of the time')
    // The choice of a year and a month keeps the height too, and Escape leaves it step by step.
    await page.locator('[data-part="year-view-trigger"]:visible').click()
    for (const step of ['years', 'months', 'days']) {
      await settle(page)
      const { height, still } = await read()
      // Lengths in container units round to 1/64 pixel.
      assert.ok(Math.abs(height - days.height) < 0.2 && still, `${step}: ${height} and not ${days.height}`)
      if (step !== 'days') await page.keyboard.press('Escape')
    }
    assert.equal(await surface.getByRole('columnheader').filter({ visible: true }).count(), 7, 'the days again')
    await page.keyboard.press('Escape')
    await settle(page)
    assert.equal(await page.locator('[data-part="content"][data-state="open"]').count(), 0)
  }
}

async function listFling(page, url) {
  await openList(page, url, 'date')
  await settle(page)
  const frames = await page.evaluate(async () => {
    const list = document.querySelector('[data-part="month-list"]'), frame = () => new Promise(requestAnimationFrame), result = []
    // A fling at five screens a tenth of a second, then a jump of the scrollbar.
    for (const distance of [...Array.from({ length: 40 }, () => 280), ...Array.from({ length: 20 }, () => -900), 90_000]) {
      const target = list.scrollTop + distance
      list.scrollTop = target
      await frame()
      await frame()
      const view = list.getBoundingClientRect(), months = [...list.querySelectorAll('[data-part="month"]')].map(month => month.getBoundingClientRect())
      const seen = months.filter(box => box.bottom > view.top + 1 && box.top < view.bottom - 1).sort((first, second) => first.top - second.top)
      result.push({
        covered: seen.length > 0 && seen[0].top <= view.top + 1 && seen.at(-1).bottom >= view.bottom - 1 && seen.every((box, index) => index === 0 || Math.abs(box.top - seen[index - 1].bottom) < 1),
        // One more on each side and the one of the highlighted day.
        extra: months.length - seen.length, moved: Math.abs(list.scrollTop - target) > 1,
      })
    }
    return result
  })
  assert.deepEqual([frames.filter(({ covered }) => !covered).length, Math.max(...frames.map(({ extra }) => extra)), frames.filter(({ moved }) => moved).length], [0, 3, 0])
}

async function listRange(page, url) {
  await openList(page, url, 'date-range', { name: 'stay', form: 'booking', defaultValue: null, defaultHighlightedValue: lastDay })
  await settle(page)
  await page.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<form id="booking"></form>') })
  const list = page.locator('[data-part="month-list"]')
  // Only part of the day is in view, and a press still scrolls nothing.
  const press = async (name) => {
    const day = list.locator(`[data-part="cell"][aria-label*="${name}"]`)
    await day.evaluate((element) => { const port = element.closest('[data-part="month-list"]'); port.scrollTop += element.getBoundingClientRect().top - port.getBoundingClientRect().top + element.clientHeight * 0.4 })
    await page.waitForTimeout(100)
    const before = (await readList(page)).position, box = await day.boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.8)
    await settle(page)
    assert.ok(Math.abs((await readList(page)).position - before) < 1, `pressing ${name} scrolled the list`)
  }
  await press('August 31, 2026')
  await list.evaluate((element) => { element.scrollTop += 500 })
  await page.waitForTimeout(100)
  await press('October 6, 2026')
  assert.deepEqual(await page.evaluate(() => Object.fromEntries(new FormData(document.getElementById('booking')))), { 'stay.start': '2026-08-31', 'stay.end': '2026-10-06' })
}

/** A sheet that becomes a popover and back keeps the month being read, and so does a list that is narrow within one frame. */
async function listResize(page, url) {
  await openList(page, url, 'date')
  await settle(page)
  await page.locator('[data-part="month-list"]').evaluate(list => { list.scrollTop += 2000 })
  await settle(page)
  const { top } = await readList(page)
  for (const [width, expected] of [[900, 'anchored'], [390, 'edge']]) {
    await resizeTo(page, width)
    await waitPlacement(page, expected)
    await settle(page)
    const { top: shown, covered } = await readList(page)
    assert.deepEqual([shown, covered], [top, true], `at ${width}px`)
  }
  const { position } = await readList(page)
  for (const width of ['0px', '80px']) {
    await page.locator('.opus-temporal-picker__calendar').evaluate((calendar, narrow) => {
      const list = calendar.querySelector('[data-part="month-list"]')
      calendar.style.inlineSize = narrow
      // Both make the browser lay the list out, which moves it when it is too low for its position.
      void [list.scrollHeight, list.scrollTop]
      calendar.style.inlineSize = ''
    }, width)
    await settle(page)
    assert.equal((await readList(page)).position, position, `${width} wide for a moment`)
  }
}

async function sheetShape(page, url, family) {
  // The placement of every frame since the surface appeared: a sheet never starts as something else.
  await page.addInitScript(() => {
    window.placements = []
    const sample = () => {
      for (const element of document.querySelectorAll('[data-part="content"]:not([hidden])')) window.placements.push(element.dataset.placement)
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await openSheet(page, url, family)
  await settle(page)
  assert.deepEqual(await page.evaluate(() => [...new Set(window.placements)]), ['edge'])
  const shape = await sheetSurface(page).evaluate((element) => {
    const box = element.getBoundingClientRect(), visible = [...document.querySelectorAll('[data-part="overlay"]')].filter(overlay => overlay.checkVisibility())
    const handles = [...element.querySelectorAll('[data-part="handle"]')], closes = [...element.querySelectorAll('[data-part="close"]')]
    const close = closes[0]?.getBoundingClientRect()
    return {
      box: [box.left, box.right, box.bottom], backdrops: visible.length, handles: handles.length, closes: closes.map(node => node.getAttribute('aria-label')),
      closeInList: closes.some(node => node.closest('[role="listbox"], [role="menu"], [role="tree"]') !== null),
      closeOnTop: close && closes[0].contains(document.elementFromPoint(close.x + close.width / 2, close.y + close.height / 2)),
      arrows: [...element.querySelectorAll('[data-part="arrow"]')].filter(node => node.checkVisibility()).length,
    }
  })
  const drawn = !calendar(family)
  assert.deepEqual(shape, { box: [0, 390, HEIGHT], backdrops: 1, handles: drawn ? 1 : 0, closes: ['Close'], closeInList: false, closeOnTop: drawn, arrows: 0 })
}

async function sheetResize(page, url, family) {
  await openSheet(page, url, family)
  await settle(page)
  const note = page.getByLabel('Note')
  if (await note.count()) await note.fill('kept')
  // A part that only the sheet has, such as its close control, hands focus on inside the overlay.
  const focused = () => page.evaluate(() => window.focusedBefore.isConnected ? document.activeElement === window.focusedBefore
    : window.surfaceBefore.contains(document.activeElement))
  await sheetSurface(page).evaluate((element) => { window.surfaceBefore = element; window.focusedBefore = document.activeElement })
  for (const [width, expected] of [[NARROW + 1, base(family)], [NARROW, 'edge'], [900, base(family)], [390, 'edge']]) {
    await resizeTo(page, width)
    await waitPlacement(page, expected)
    // The new shape is taken at once: nothing fades in or slides again.
    const state = await sheetSurface(page).evaluate((element) => ({
      same: element === window.surfaceBefore, opacity: getComputedStyle(element).opacity,
      entering: element.getAnimations().map(animation => animation.transitionProperty).filter(property => ['opacity', 'translate', 'transform', '--opus-overlay-offset'].includes(property)),
    }))
    assert.deepEqual(state, { same: true, opacity: '1', entering: [] }, `at ${width}px`)
    assert.equal(await focused(), true, `focus at ${width}px`)
    if (await note.count()) assert.equal(await note.inputValue(), 'kept')
    await settle(page)
    const box = await sheetSurface(page).boundingBox()
    assert.ok(box.x >= -0.5 && box.x + box.width <= width + 0.5 && box.y >= 0 && box.y + box.height <= HEIGHT + 0.5, `inside the screen at ${width}px: ${JSON.stringify(box)}`)
  }
}

async function sheetClose(page, url, family) {
  await openSheet(page, url, family)
  const closed = () => page.locator('[data-scope][data-part="content"][data-state="open"]').waitFor({ state: 'detached', timeout: 5000 })
    .catch(() => { throw new Error('the sheet stayed open') })
  const toClose = async () => {
    for (let step = 0; step < 60; step += 1) {
      if (await page.evaluate(() => document.activeElement?.getAttribute('data-part') === 'close')) return
      await page.keyboard.press('Tab')
      assert.equal(await sheetSurface(page).evaluate(element => element.contains(document.activeElement)), true, 'Tab stays inside')
    }
    throw new Error('Tab never reaches the close control')
  }
  // Assistive technology clicks the control where the keyboard has Escape.
  const ways = calendar(family)
    ? [() => page.locator('[data-placement="edge"] [data-part="close"]').evaluate(element => element.click()), () => page.keyboard.press('Escape')]
    : ['Enter', 'Space'].map(key => async () => { await toClose(); await page.keyboard.press(key) })
  for (const close of ways) {
    await settle(page)
    await close()
    await closed()
    await settle(page)
    await openAgain(page, family)
  }
  await settle(page)
  await page.mouse.click(195, 20)
  await closed()
  await settle(page)
  if (calendar(family)) return
  await openAgain(page, family)
  await settle(page)
  const handle = await sheetSurface(page).locator('[data-part="handle"]').boundingBox()
  const x = handle.x + handle.width / 2, y = handle.y + handle.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 40, { steps: 4 })
  assert.equal(Math.round(await sheetSurface(page).evaluate(element => new DOMMatrix(getComputedStyle(element).transform).m42 + parseFloat(getComputedStyle(element).translate.split(' ')[1] ?? '0'))), 40)
  await page.mouse.move(x, y + 200, { steps: 6 })
  await page.mouse.up()
  await closed()
}

/** A sheet that leaves keeps its shape, whatever the screen does meanwhile, and opens in the new one. */
async function sheetExit(page, url) {
  await openSheet(page, url, 'popover')
  await settle(page)
  await page.addStyleTag({ content: ':root { --opus-motion-standard: 1200ms !important; }' })
  await page.locator('[data-part="close"]').click()
  await resizeTo(page, 900)
  await page.waitForTimeout(200)
  assert.deepEqual(await page.locator('[data-scope="popover"][data-part="content"]').evaluate(element => [element.dataset.state, element.dataset.placement, element.hidden]), ['closed', 'edge', false])
  await page.waitForTimeout(1400)
  await openAgain(page, 'popover')
  assert.equal(await placement(page), 'anchored')
}

async function sheetScreens(page, url) {
  const set = change => page.evaluate(value => { Object.assign(window.opusSheet, value) }, change)
  await resizeTo(page, 700)
  await openSheet(page, url, 'popover')
  assert.equal(await placement(page), 'anchored', 'default width')
  await set({ outer: { narrow: '50rem' } })
  await waitPlacement(page, 'edge')
  await set({ inner: { narrow: '20rem' } })
  await waitPlacement(page, 'anchored')
  // A nested provider without a width keeps the outer one.
  await set({ inner: {} })
  await waitPlacement(page, 'edge')
  await set({ inner: { narrow: 'wide' } })
  await waitPlacement(page, 'anchored')
  await set({ inner: undefined, props: { sheet: false } })
  await waitPlacement(page, 'anchored')
}

async function sheetListeners(page, url) {
  await page.addInitScript(() => {
    window.mediaListeners = 0
    for (const [name, step] of [['addEventListener', 1], ['removeEventListener', -1]]) {
      const original = MediaQueryList.prototype[name]
      MediaQueryList.prototype[name] = function (...parameters) {
        if (this.media.includes('width')) window.mediaListeners += step
        return original.apply(this, parameters)
      }
    }
  })
  const count = () => page.evaluate(() => window.mediaListeners)
  await page.goto(`${url}/?sheet=popover`)
  await page.locator('#subject button').waitFor()
  await page.evaluate(() => { window.opusSheet.copies = 200 })
  await page.waitForFunction(() => document.querySelectorAll('#subject button').length === 200)
  assert.equal(await count(), 0, 'closed overlays')
  for (let round = 0; round < 3; round += 1) {
    await page.locator('#subject button').first().click()
    await sheetSurface(page).waitFor()
    assert.equal(await count(), 1, 'one open overlay')
    await settle(page)
    await page.locator('[data-part="close"]').click()
    await settle(page)
    assert.equal(await count(), 0, 'after closing')
  }
  await page.locator('#subject button').first().click()
  await sheetSurface(page).waitFor()
  await page.evaluate(() => { window.opusSheet.shown = false })
  await page.waitForFunction(() => document.querySelectorAll('#subject button').length === 0)
  assert.equal(await count(), 0, 'after unmounting an open overlay')
}

async function sheetMovedDialog(page, url) {
  await resizeTo(page, 900)
  await openSheet(page, url, 'dialog')
  await settle(page)
  const at = async () => { const box = await sheetSurface(page).boundingBox(); return [Math.round(box.x), Math.round(box.y)] }
  const centered = await at()
  const grip = page.locator('.opus-dialog__move button').first()
  const from = await grip.boundingBox()
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2 + 80, from.y + from.height / 2 + 60, { steps: 8 })
  await page.mouse.up()
  await settle(page)
  const moved = await at()
  assert.deepEqual(moved, [centered[0] + 80, centered[1] + 60])
  await resizeTo(page, 390)
  await waitPlacement(page, 'edge')
  await settle(page)
  assert.equal(await grip.count(), 0, 'a sheet has no move controls')
  assert.deepEqual(await sheetSurface(page).evaluate(element => { const box = element.getBoundingClientRect(); return [box.left, box.right, box.bottom] }), [0, 390, HEIGHT])
  await resizeTo(page, 900)
  await waitPlacement(page, 'free')
  await settle(page)
  assert.deepEqual(await at(), moved, 'the position returns')
  await page.locator('[data-part="close"]').click()
  await settle(page)
  await openAgain(page, 'dialog')
  await settle(page)
  assert.deepEqual(await at(), centered, 'the next opening starts in the middle')
}

/** Without the option a popover shows the control in a sheet only; an explicit option decides both. */
async function sheetCloseOption(page, url) {
  for (const [showClose, wide, narrow] of [[undefined, 0, 1], [true, 1, 1], [false, 0, 0]]) {
    await resizeTo(page, 900)
    await openSheet(page, url, 'popover', { props: JSON.stringify({ showClose }) })
    assert.equal(await page.locator('[data-part="close"]').count(), wide, `showClose ${showClose}, anchored`)
    await resizeTo(page, 390)
    await waitPlacement(page, 'edge')
    assert.equal(await page.locator('[data-part="close"]').count(), narrow, `showClose ${showClose}, sheet`)
  }
}

/** Without a portal the sheet stays in its container, which can clip and transform it. */
async function sheetInPlace(page, url) {
  for (const family of ['popover', 'date', 'select', 'cascade-select']) {
    await openSheet(page, url, family, { props: '{"portal":false}', style: 'transform: translateX(10px); overflow: hidden; block-size: 500px; inline-size: 320px;' })
    await settle(page)
    const state = await sheetSurface(page).evaluate((element) => {
      const inner = element.getBoundingClientRect(), outer = document.querySelector('#subject').getBoundingClientRect()
      return { inside: document.querySelector('#subject').contains(element), placement: element.dataset.placement, left: inner.left - outer.left, bottom: outer.bottom - inner.bottom, width: inner.width - outer.width }
    })
    assert.deepEqual(state, { inside: true, placement: 'edge', left: 0, bottom: 0, width: 0 }, family)
  }
}

async function sheetInDialog(page, url) {
  for (const family of ['popover', 'date', 'select', 'menu-button']) {
    await page.goto(`${url}/?sheet=${family}&nested`)
    await page.locator('#subject button').last().waitFor()
    await settle(page)
    await page.locator('#subject button').last().click()
    await page.waitForFunction(() => document.querySelector('[data-scope][data-placement="edge"][data-part="content"][data-state="open"]') !== null)
    await settle(page)
    const order = await page.evaluate(() => {
      const layer = selector => Number(getComputedStyle(document.querySelector(selector)).zIndex)
      return [layer('[data-placement="free"][data-part="content"]'), layer('[data-placement="edge"][data-part="overlay"]'), layer('[data-placement="edge"][data-part="content"]')]
    })
    assert.ok(order[0] < order[1] && order[1] < order[2], `${family} layers: ${order}`)
    if (calendar(family)) await page.mouse.click(195, 20)
    else await page.locator('[data-placement="edge"] [data-part="close"]').click()
    await settle(page)
    assert.equal(await page.locator('[data-placement="free"][data-part="content"]').getAttribute('data-state'), 'open', 'the dialog stays open')
  }
}

async function sheetSubmenu(page, url) {
  await openSheet(page, url, 'menu-button')
  await settle(page)
  await page.getByRole('menuitem', { name: 'More' }).click()
  const inner = page.getByRole('menuitem', { name: 'Inner' })
  await inner.waitFor({ timeout: 3000 })
  await settle(page)
  const box = await inner.boundingBox()
  assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= HEIGHT, `submenu: ${JSON.stringify(box)}`)
  assert.equal(await page.locator('[data-part="sub-content"]').first().getAttribute('data-placement'), 'anchored')
  await inner.click()
  await page.locator('[data-part="content"][data-state="open"]').waitFor({ state: 'detached', timeout: 3000 })
}

function ready(server) {
  return new Promise((resolve, reject) => {
    let log = ''
    const timer = setTimeout(() => reject(new Error(`Opus browser server readiness timeout: ${log}`)), 20000)
    server.once('exit', code => { clearTimeout(timer); reject(new Error(`Opus browser server exited: ${code}: ${log}`)) })
    server.stderr.on('data', chunk => { log = (log + chunk).slice(-4000) })
    server.stdout.on('data', chunk => {
      log = (log + chunk).slice(-4000)
      const match = /browser verification ready: (http:\/\/127\.0\.0\.1:\d+)\//u.exec(log)
      if (match) { clearTimeout(timer); resolve(match[1]) }
    })
  })
}

/** A mouse swipe that starts on the text of a toast moves it, and its exit continues from where the pointer left it. */
async function verifyToastSwipe(page, url) {
  await page.mouse.move(0, 0)
  await page.goto(`${url}/?toast`)
  const root = page.locator('[data-scope="toast"][data-part="root"]')
  await root.waitFor({ timeout: 10000 })
  await settle(page)
  const text = await page.locator('[data-scope="toast"][data-part="title"]').boundingBox()
  const start = { x: text.x + 12, y: text.y + text.height / 2 }
  const read = () => root.evaluate(element => ({ swipe: element.dataset.swipe, state: element.dataset.state, left: Math.round(parseFloat(getComputedStyle(element).translate)),
    selected: getSelection()?.toString() }))
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 30, start.y, { steps: 5 })
  assert.deepEqual(await read(), { swipe: 'move', state: 'open', left: 30, selected: '' })
  await page.mouse.move(start.x + 90, start.y, { steps: 5 })
  // The first frames of the exit, sampled in the page: a round trip would miss them.
  await root.evaluate((element) => {
    window.toastExit = []
    const sample = () => {
      if (!element.isConnected) return
      if (element.dataset.state === 'closed') window.toastExit.push(parseFloat(getComputedStyle(element).translate))
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await page.mouse.up()
  await root.waitFor({ state: 'detached', timeout: 5000 })
  const exit = await page.evaluate(() => window.toastExit)
  assert.ok(exit.length > 0 && exit.every((left, index) => left >= (exit[index - 1] ?? 89.5)), `toast exit: ${exit.join(', ')}`)
}

/**
 * A resting pointer opens the overlay after its delay. One that stops between trigger and surface, on the way there and
 * back, keeps it open; leaving closes it.
 */
async function verifyHoverPath(page, url, hover) {
  const mounting = hover.endsWith('-mounting')
  await page.mouse.move(0, 0)
  await page.goto(`${url}/?hover=${hover}`)
  const trigger = page.locator('#subject button').first(), surface = page.locator('[data-scope][data-part="content"]')
  await trigger.evaluate((element) => {
    window.hoverTimes = {}
    element.addEventListener('pointerenter', () => { window.hoverTimes.entered ??= performance.now() }, { capture: true })
    new MutationObserver((_records, observer) => {
      if (document.querySelector('[data-scope][data-part="content"][data-state="open"]') === null) return
      window.hoverTimes.opened = performance.now(); observer.disconnect()
    }).observe(document.body, { attributes: true, attributeFilter: ['data-state'], childList: true, subtree: true })
  })
  assert.equal(await surface.count(), mounting ? 0 : 1, `${hover}: mounted before it opens`)
  await trigger.hover()
  await page.locator('[data-scope][data-part="content"][data-state="open"]').waitFor({ timeout: 5000 })
  const rested = await page.evaluate(() => window.hoverTimes.opened - window.hoverTimes.entered)
  // A timer may run early by less than a millisecond, and late by any time on a busy machine.
  assert.ok(rested > (hover.startsWith('popover') ? 140 : 500) - 2, `${hover} opened after ${rested} ms`)
  await settle(page)
  // Every state the surface goes through from here on, so a close that reopens is seen as well.
  await surface.evaluate((element) => {
    window.hoverStates = []
    new MutationObserver(() => { window.hoverStates.push(element.dataset.state) }).observe(element, { attributes: true, attributeFilter: ['data-state'] })
  })
  const from = await trigger.boundingBox(), to = await surface.boundingBox()
  const x = to.x + to.width / 2, start = from.y + from.height / 2, end = to.y + to.height / 2
  const [edge, near] = end < start ? [from.y, to.y + to.height] : [from.y + from.height, to.y]
  assert.ok(Math.abs(near - edge) > 40, `${hover}: the gap is ${Math.abs(near - edge)} px`)
  const stops = [start, edge + (near - edge) * 0.25, edge + (near - edge) * 0.75, end]
  for (const y of [...stops, ...stops.toReversed()]) {
    await page.mouse.move(x, y, { steps: 6 })
    await page.waitForTimeout(400)
  }
  assert.deepEqual(await page.evaluate(() => window.hoverStates), [], `${hover} closed on the path`)
  await page.mouse.move(900, 1300, { steps: 6 })
  await page.waitForFunction(() => window.hoverStates.at(-1) === 'closed', null, { timeout: 5000 })
    .catch(() => { throw new Error(`${hover} stayed open after the pointer left`) })
  if (mounting) await surface.waitFor({ state: 'detached', timeout: 5000 })
}

function visibleSurfaces(page) {
  return page.evaluate(() => document.querySelectorAll('[data-scope][data-part="content"]:not([hidden])').length)
}

// Delayed openings, transitions and positioning have all finished before anything is read.
async function settle(page) {
  await page.waitForTimeout(700)
  await page.evaluate(async () => {
    await Promise.all(document.getAnimations().filter(animation => animation.effect?.getTiming().iterations !== Infinity)
      .map(animation => animation.finished.catch(() => {})))
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
}

function describe(page) {
  return page.evaluate(() => {
    const properties = ['position', 'z-index', 'box-sizing', 'min-width', 'max-width', 'min-height', 'max-height', 'padding',
      'border-radius', 'background-color', 'box-shadow', 'backdrop-filter', 'opacity',
      'transition-property', 'transition-duration', 'transition-timing-function', 'animation-name', 'animation-duration']
    const counts = new Map(), record = {}
    for (const element of document.querySelectorAll('[data-scope][data-part]')) {
      const style = getComputedStyle(element)
      const surface = element.dataset.part === 'content' || style.position === 'fixed' || style.position === 'absolute'
      if (!surface || style.visibility === 'hidden' || element.getClientRects().length === 0) continue
      const name = `${element.dataset.scope}/${element.dataset.part}`
      const index = counts.get(name) ?? 0
      counts.set(name, index + 1)
      const box = element.getBoundingClientRect()
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      const look = Object.fromEntries(properties.map(property => [property, style.getPropertyValue(property)]))
      // The room beside the anchor depends on the font of the machine, so the record says only that a popup takes all of it.
      const room = Number.parseFloat(style.getPropertyValue('--sectile-position-available-height'))
      if (Math.abs(Number.parseFloat(look['max-height']) - room) < 1) look['max-height'] = 'available'
      record[`${name}#${index}`] = { onTop: hit !== null && element.contains(hit), ...look }
    }
    return record
  })
}
