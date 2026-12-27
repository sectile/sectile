// Drags Opus lists with a real pointer: how a press becomes a drag, a row that keeps its place, and lists that scroll at an edge.
import assert from 'node:assert/strict'
import { withOpusFixture } from './opus-overlays.mjs'

export function verifyOpusReorder(browser, aliases) {
  return withOpusFixture(aliases, async (url) => {
    // The first load prepares the dependencies, which can reload the page.
    await (await openReorder(browser, url)).close()
    // One after the other: the pages of a Firefox process share the pointer capture, so drags at the same time end each other's.
    const scenarios = [lifted, press, fixed, numbered, scrollVertical, scrollHorizontal, scrollStops, scrollBoard, scrollTabs, scrollTable, scrollPage, scrollWheel, scrollHeading, scrollOff], problems = []
    const page = await openReorder(browser, url)
    page.on('pageerror', error => problems.push(error.message))
    for (const run of scenarios) await run(page).catch(error => problems.push(`${run.name}: ${error.message}`))
    await page.close()
    assert.deepEqual(problems, [])
    return [{ id: 'opus-reorder', scenarios: scenarios.length, result: 'passed' }]
  })
}

async function openReorder(browser, url) {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${url}/reorder`)
  await page.waitForFunction(() => window.opusReorder !== undefined, null, { timeout: 20000 })
    .catch(() => { throw new Error(`Opus reorder fixture did not load: ${errors.join('; ')}`) })
  await page.waitForLoadState('networkidle')
  return page
}

const mount = (page, kind, options) => page.evaluate(([kind, options]) => window.opusReorder.mount(kind, options), [kind, options])
const read = page => page.evaluate(() => window.opusReorder.read())
const button = (page, name) => page.getByRole('button', { name, exact: true })

async function center(locator) {
  const { x, y, width, height } = await locator.boundingBox()
  return [x + width / 2, y + height / 2]
}

/** Presses the element and takes the pointer through the points, given as distances from the press. */
async function drag(page, locator, ...steps) {
  const [x, y] = await center(locator)
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (const [dx, dy] of steps) await page.mouse.move(x + dx, y + dy, { steps: 3 })
  return [x, y]
}

/** The copy under the pointer is drawn outside the list and still has the text of the item, whatever the list states for it. */
async function lifted(page) {
  const handles = { list: '[data-scope$="-reorder"][data-part="item"]', tabs: '[role="tab"]', tags: '[data-scope$="-reorder"][data-part="handle"]' }
  for (const [kind, handle] of Object.entries(handles)) {
    await mount(page, 'styled', { kind })
    await drag(page, page.locator(handle).first(), [12, 12], [20, 20])
    await page.locator('.opus-reorder-lift').waitFor()
    const [item, copy] = await page.evaluate(() => ['[data-scope$="-reorder"][data-part="item"]', '.opus-reorder-lift'].map((selector) => {
      const words = document.createTreeWalker(document.querySelector(selector), NodeFilter.SHOW_TEXT)
      while (words.nextNode() && !words.currentNode.data.trim());
      const style = getComputedStyle(words.currentNode.parentElement)
      return Object.fromEntries(['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'color', 'text-indent'].map(name => [name, style.getPropertyValue(name)]))
    }))
    await page.mouse.up()
    assert.deepEqual(copy, item, kind)
  }
}

/** A press that first moves across the list still drags with a mouse, and one that stays short is a click. */
async function press(page) {
  for (const orientation of ['vertical', 'horizontal']) {
    const along = (across, distance) => orientation === 'vertical' ? [across, distance] : [distance, across]
    await mount(page, 'list', { count: 4, orientation })
    const step = orientation === 'vertical' ? 42 : 82
    await drag(page, button(page, 'r0'), along(8, 3), along(8, step * 2))
    await page.mouse.up()
    assert.deepEqual(await read(page), { order: ['r1', 'r2', 'r0', 'r3'], clicks: [] }, `${orientation} drag`)
    await drag(page, button(page, 'r1'), along(9, 2))
    await page.mouse.up()
    assert.deepEqual(await read(page), { order: ['r1', 'r2', 'r0', 'r3'], clicks: ['r1'] }, `${orientation} click`)
  }
}

/** A row that keeps its place is announced, styled and clicked like the others, and nothing moves it. */
async function fixed(page) {
  await mount(page, 'list', { count: 4, fixed: 'r3' })
  const order = ['r0', 'r1', 'r2', 'r3']
  // The role query reads aria-disabled of the ancestors, as the accessibility tree does.
  await page.getByRole('button', { name: 'r3', exact: true, disabled: false }).waitFor({ timeout: 2000 })
  const style = await page.evaluate(() => [...document.querySelectorAll('li')].map((item) => {
    const { opacity, cursor } = getComputedStyle(item), handle = getComputedStyle(item.querySelector('button'))
    return { opacity, cursor, handle: handle.cursor, touch: handle.touchAction }
  }))
  assert.deepEqual(style.map(({ opacity }) => opacity), ['1', '1', '1', '1'])
  assert.deepEqual([style[0].handle, style[0].touch], ['grab', 'none'])
  assert.notEqual(style[3].handle, 'grab')
  assert.equal(style[3].touch, 'auto')
  await drag(page, button(page, 'r3'), [0, -20], [0, -90])
  await page.mouse.up()
  assert.deepEqual((await read(page)).order, order, 'pointer')
  await button(page, 'r3').click()
  assert.deepEqual((await read(page)).clicks.at(-1), 'r3')
  await page.keyboard.press('Alt+ArrowUp')
  assert.deepEqual((await read(page)).order, order, 'keyboard')
  await button(page, 'r2').focus()
  await page.keyboard.press('Alt+ArrowUp')
  assert.deepEqual((await read(page)).order, ['r0', 'r2', 'r1', 'r3'], 'the others still move')
}

/** The scroll offset of an element, once it is where it is expected or has rested. */
async function settled(page, selector, axis, expected) {
  await page.waitForFunction(([selector, axis, expected]) => {
    const element = document.querySelector(selector), vertical = axis === 'y'
    const offset = vertical ? element.scrollTop : element.scrollLeft
    return expected === 'start' ? offset === 0 : offset >= (vertical ? element.scrollHeight - element.clientHeight : element.scrollWidth - element.clientWidth) - 1
  }, [selector, axis, expected], { timeout: 10000 }).catch(() => { throw new Error(`${selector} did not scroll to its ${expected}`) })
}
const offset = (page, selector, axis = 'y') => page.evaluate(([selector, axis]) => document.querySelector(selector)[axis === 'y' ? 'scrollTop' : 'scrollLeft'], [selector, axis])

/** Holding a drag at either edge brings in the rest of the list, and the row lands under the pointer. */
async function scrollList(page, orientation) {
  const vertical = orientation === 'vertical', axis = vertical ? 'y' : 'x'
  await mount(page, 'list', { count: 30, orientation, size: 200 })
  const box = await page.locator('#scroller').boundingBox()
  const edge = distance => vertical ? [box.x + 60, box.y + distance] : [box.x + distance, box.y + 20]
  await drag(page, button(page, 'r1'), vertical ? [0, 20] : [20, 0])
  await page.mouse.move(...edge(192), { steps: 3 })
  await settled(page, '#scroller', axis, 'end')
  await page.mouse.up()
  const down = (await read(page)).order
  assert.ok(down.indexOf('r1') >= 27, `r1 landed at ${down.indexOf('r1')}`)
  await drag(page, button(page, 'r1'), vertical ? [0, -20] : [-20, 0])
  await page.mouse.move(...edge(8), { steps: 3 })
  await settled(page, '#scroller', axis, 'start')
  await page.mouse.up()
  const up = (await read(page)).order
  assert.ok(up.indexOf('r1') <= 1, `r1 came back to ${up.indexOf('r1')}`)
}
const scrollVertical = page => scrollList(page, 'vertical')
const scrollHorizontal = page => scrollList(page, 'horizontal')

/** Scrolling ends with the drag, away from the edge, and outside the list. */
async function scrollStops(page) {
  // The move takes effect with the next rendering, so the list has to rest before its end rather than at once.
  const rests = async (what) => {
    let before = -1, now = await offset(page, '#scroller')
    while (now !== before) { before = now; await page.waitForTimeout(150); now = await offset(page, '#scroller') }
    assert.ok(now < await page.evaluate(() => { const { scrollHeight, clientHeight } = document.querySelector('#scroller'); return scrollHeight - clientHeight - 100 }), `${what}: the list went on to its end`)
  }
  await mount(page, 'list', { count: 200, size: 200 })
  const box = await page.locator('#scroller').boundingBox()
  const hold = async (y) => {
    const before = await offset(page, '#scroller')
    await page.mouse.move(box.x + 60, box.y + y, { steps: 2 })
    await page.waitForFunction(before => document.querySelector('#scroller').scrollTop > before, before, { timeout: 5000 })
      .catch(() => { throw new Error('a held drag does not scroll') })
  }
  await drag(page, button(page, 'r1'), [0, 20])
  await hold(190)
  await page.mouse.move(box.x + 60, box.y + 100)
  await rests('in the middle')
  await hold(190)
  await page.mouse.move(box.x + 60, box.y + 260)
  await rests('below the list')
  await hold(190)
  await page.keyboard.press('Escape')
  await rests('after Escape')
  await page.mouse.up()
  assert.equal((await read(page)).order[1], 'r1', 'a cancelled drag keeps the order')
}

/**
 * A card keeps the last place when it is carried past the end of its column or out of the board, and takes the nearest
 * one in the gaps. The numbers in the list and on the card under the pointer follow the place that the move leads to.
 */
async function numbered(page) {
  for (const target of [false, true]) {
    await mount(page, 'numbered', { target })
    const what = target ? 'columns that are drop targets' : 'columns without an element'
    const shown = () => page.evaluate(async () => {
      // The copy under the pointer is drawn in the next frame.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const column = side => [...document.querySelectorAll(`#${side} .opus-reorder-projected-item:not(.opus-reorder-leave-active) [data-number]`)].map(item => item.textContent)
      return { left: column('left'), right: column('right'), lift: document.querySelector('.opus-reorder-lift [data-number]')?.textContent }
    })
    const cards = await Promise.all(['r0', 'r1', 'r2', 'r3'].map(id => page.locator(`[data-value="${id}"]`).boundingBox()))
    const right = await page.locator('#right').boundingBox(), left = await page.locator('#left').boundingBox()
    const x = left.x + left.width / 2
    await drag(page, page.locator('[data-value="r0"]'), [0, 12])
    const at = async (x, y, steps = 1) => { await page.mouse.move(x, y, { steps }); return shown() }
    const last = { left: ['1 r1', '2 r2', '3 r3', '4 r0'], right: [], lift: '4 r0' }, second = { left: ['1 r1', '2 r0', '3 r2', '4 r3'], right: [], lift: '2 r0' }
    assert.deepEqual(await at(x, cards[1].y + cards[1].height + 3), second, `${what}: the gap below the second card`)
    assert.deepEqual(await at(left.x + 3, cards[2].y + 3), second, `${what}: the space beside the third card`)
    assert.deepEqual(await at(x, 690), last, `${what}: far below at once`)
    assert.deepEqual(await at(x, left.y + left.height + 20, 3), last, `${what}: just below`)
    if (target) {
      const other = { left: ['1 r1', '2 r2', '3 r3'], right: ['1 r0'], lift: '1 r0' }
      assert.deepEqual(await at(right.x + 20, right.y + 8), other, 'an empty column')
      assert.deepEqual(await at(right.x + right.width + 100, 600, 3), other, 'out of the board from an empty column')
    }
    await at(x, 690)
    await page.mouse.up()
    assert.deepEqual((await read(page)).order, ['left', 'right', 'r1', 'r2', 'r3', 'r0'], `${what}: the drop`)
  }
}

/** Every column scrolls while the pointer is at its edge, and only that one. */
async function scrollBoard(page) {
  await mount(page, 'board')
  const box = await page.locator('#right').boundingBox()
  await drag(page, page.locator('[data-value="left-r1"]'), [20, 10])
  await page.mouse.move(box.x + 60, box.y + 190, { steps: 4 })
  await settled(page, '#right', 'y', 'end')
  assert.equal(await offset(page, '#left'), 0)
  await page.mouse.up()
  const { order } = await read(page)
  assert.ok(order.indexOf('left-r1') > order.indexOf('right-r8'), 'the card lands where the column scrolled to')
}

/** Tabs that can be reordered keep scrolling sideways. */
async function scrollTabs(page) {
  await mount(page, 'tabs')
  const box = await page.locator('.opus-tabs__viewport').boundingBox()
  await drag(page, page.getByRole('tab', { name: 'Tab r1', exact: true }), [20, 0])
  await page.mouse.move(box.x + box.width - 6, box.y + box.height / 2, { steps: 4 })
  await settled(page, '.opus-tabs__viewport', 'x', 'end')
  await page.mouse.up()
  const { order } = await read(page)
  assert.ok(order.indexOf('r1') >= 17, `the tab landed at ${order.indexOf('r1')}`)
}

/** A dragged column reaches the ones that were out of view and stays under the pointer, and the rows do not scroll away. */
async function scrollTable(page) {
  await mount(page, 'table')
  await page.locator('[data-part="cell"]').first().waitFor()
  await page.evaluate(() => { document.querySelector('#scroller').scrollTop = 200 })
  const box = await page.locator('#scroller').boundingBox(), header = id => page.locator('[data-part="column-header"]', { hasText: new RegExp(`^${id}$`) })
  const [, y] = await drag(page, header('r1'), [10, 0])
  await page.mouse.move(box.x + box.width - 8, y - 6, { steps: 4 })
  await page.waitForFunction(() => document.querySelector('#scroller').scrollLeft > 400, null, { timeout: 10000 })
  const lifted = await center(header('r1'))
  assert.ok(Math.abs(lifted[0] - (box.x + box.width - 8)) < 24, `the column is at ${lifted[0]} and the pointer at ${box.x + box.width - 8}`)
  await settled(page, '#scroller', 'x', 'end')
  assert.equal(await offset(page, '#scroller'), 200, 'the rows stay')
  await page.mouse.up()
  await page.waitForTimeout(100)
  const { order } = await read(page)
  assert.ok(order.indexOf('r1') >= 10, `r1 landed at ${order.indexOf('r1')} of ${order.join(' ')}`)
  await page.waitForFunction(() => document.querySelector('[data-reorder-lifted]') === null)
}

/** A list without a container of its own scrolls the page, and only as far as the list goes. */
async function scrollPage(page) {
  await mount(page, 'list', { count: 40, before: 300, after: 1500 })
  const { height } = page.viewportSize()
  const [x] = await drag(page, button(page, 'r1'), [0, 20])
  await page.mouse.move(x, height - 6, { steps: 4 })
  const end = () => page.evaluate(() => document.querySelector('ul').getBoundingClientRect().bottom)
  await page.waitForFunction(height => document.querySelector('ul').getBoundingClientRect().bottom <= height + 1, height, { timeout: 10000 })
    .catch(async () => { throw new Error(`the page did not scroll to the end of the list, which is at ${await end()} of ${height}`) })
  await page.waitForTimeout(200)
  assert.ok(await end() > height - 40, `the page went on past the list, whose end is at ${await end()} of ${height}`)
  await page.mouse.up()
  const { order } = await read(page)
  assert.ok(order.indexOf('r1') >= 38, `r1 landed at ${order.indexOf('r1')}`)
}

/** The drop place follows a wheel while the pointer rests, also for a list that leaves the edges alone. */
async function scrollWheel(page) {
  for (const edgeScroll of [true, false]) {
    await mount(page, 'list', { count: 60, size: 200, edgeScroll })
    await drag(page, button(page, 'r0'), [0, 20], [0, 70])
    await page.mouse.wheel(0, 420)
    await page.waitForFunction(() => document.querySelector('#scroller').scrollTop >= 400, null, { timeout: 5000 })
    await page.waitForTimeout(150)
    await page.mouse.up()
    const place = (await read(page)).order.indexOf('r0')
    assert.ok(place >= 10 && place <= 14, `r0 landed at ${place} with edgeScroll ${edgeScroll}`)
  }
}

/** A row that rests at an edge can be picked up and taken away from it without scrolling the list. */
async function scrollHeading(page) {
  await mount(page, 'list', { count: 60, size: 200 })
  await page.evaluate(() => { document.querySelector('#scroller').scrollTop = 400 })
  const box = await page.locator('#scroller').boundingBox()
  await page.mouse.move(box.x + 60, box.y + 8)
  await page.mouse.down()
  await page.mouse.move(box.x + 60, box.y + 16, { steps: 4 })
  await page.waitForTimeout(200)
  assert.equal(await offset(page, '#scroller'), 400, 'heading away from the edge')
  await page.mouse.move(box.x + 60, box.y + 6, { steps: 3 })
  await page.waitForFunction(() => document.querySelector('#scroller').scrollTop < 400, null, { timeout: 5000 })
    .catch(() => { throw new Error('heading for the edge does not scroll') })
  await page.keyboard.press('Escape')
  await page.mouse.up()
}

/** An application that scrolls on its own turns the edges off. */
async function scrollOff(page) {
  await mount(page, 'list', { count: 30, size: 200, edgeScroll: false })
  const box = await page.locator('#scroller').boundingBox()
  await drag(page, button(page, 'r1'), [0, 20])
  await page.mouse.move(box.x + 60, box.y + 194, { steps: 3 })
  await page.waitForTimeout(300)
  assert.equal(await offset(page, '#scroller'), 0)
  await page.mouse.up()
}
