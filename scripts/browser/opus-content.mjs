// Reads Opus content that depends on a real layout or a real press: cut-off text without motion, listbox options with a slot,
// reversed rulers, the steps of a button that is held, checkable menu items, panels that
// follow an open state of the page, and the pages of a table that a server answers.
import assert from 'node:assert/strict'
import { withOpusFixture } from './opus-overlays.mjs'

export function verifyOpusContent(browser, aliases) {
  return withOpusFixture(aliases, async (url) => {
    // The first load prepares the dependencies, which can reload the page.
    await (await openContent(browser, url)).close()
    // One page for each group: Firefox does not load many of them at the same time.
    const groups = [[stillText, slidingText, owned], [options, rulers, holding], [canvas, menus, remote]], problems = []
    await Promise.all(groups.map(async (group) => {
      const page = await openContent(browser, url)
      page.on('pageerror', error => problems.push(error.message))
      for (const run of group) await run(page).catch(error => problems.push(`${run.name}: ${error.message}`))
      await page.close()
    }))
    assert.deepEqual(problems, [])
    return [{ id: 'opus-content', scenarios: groups.flat().length, result: 'passed' }]
  })
}

async function openContent(browser, url) {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${url}/content`)
  await page.waitForFunction(() => window.opusContent !== undefined, null, { timeout: 20000 })
    .catch(() => { throw new Error(`Opus content fixture did not load: ${errors.join('; ')}`) })
  await page.waitForLoadState('networkidle')
  return page
}

const mount = (page, kind, options) => page.evaluate(([kind, options]) => window.opusContent.mount(kind, options), [kind, options])
const panel = '.opus-overflow-text__whole'

/** Where the visible text of a button and the panel with its whole text are. */
function readText(page) {
  return page.evaluate((selector) => {
    const rect = (element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      const { left, top, right, bottom } = range.getBoundingClientRect()
      return { left, top, right, bottom }
    }
    const shown = document.querySelector(selector), box = shown?.getBoundingClientRect()
    return {
      cut: rect(document.querySelector('#long .opus-overflow-text__track')),
      next: document.querySelector('#next').getBoundingClientRect().left,
      whole: shown && { text: shown.textContent, ...rect(shown), hidden: shown.getAttribute('aria-hidden'), onTop: shown.contains(document.elementFromPoint(box.right - 4, box.top + box.height / 2)) },
      moved: document.getAnimations().length,
      revealing: document.querySelectorAll('[data-revealed]').length,
    }
  }, panel)
}

/** Without motion, the whole text appears where the cut-off text begins, for a pointer and for the keyboard. */
async function stillText(page) {
  for (const [name, media, options] of [['the preference', 'reduce', {}], ['the token', 'no-preference', { motion: '0s' }]]) {
    await page.emulateMedia({ reducedMotion: media })
    await mount(page, 'text', options)
    const before = await readText(page)
    for (const [by, show, hide] of [
      ['pointer', () => page.hover('#long'), () => page.mouse.move(600, 600)],
      ['keyboard', async () => { await page.focus('#next'); await page.keyboard.press('Shift+Tab') }, () => page.keyboard.press('Tab')],
    ]) {
      await show()
      await page.waitForSelector(panel, { timeout: 3000 }).catch(() => { throw new Error(`${name}, ${by}: no text appeared`) })
      const { whole, cut, moved, revealing } = await readText(page)
      assert.equal(whole.text, await page.evaluate(() => window.opusContent.long), `${name}, ${by}`)
      assert.ok(Math.abs(whole.left - before.cut.left) <= 1 && Math.abs(whole.top - before.cut.top) <= 1, `${name}, ${by}: ${JSON.stringify({ whole, before })}`)
      assert.ok(whole.right > before.next && whole.onTop, `${name}, ${by}: the text is cut off`)
      assert.deepEqual([cut, moved, revealing, whole.hidden], [before.cut, 0, 0, 'true'], `${name}, ${by}: something moved`)
      await hide()
      await page.waitForSelector(panel, { state: 'detached', timeout: 3000 })
    }
  }

  // Escape removes the text without moving the pointer, and it does not stay behind in a page that scrolls.
  await page.hover('#long')
  await page.waitForSelector(panel)
  await page.keyboard.press('Escape')
  await page.waitForSelector(panel, { state: 'detached', timeout: 3000 })
  await page.mouse.move(600, 600)
  await page.hover('#long')
  await page.waitForSelector(panel)
  await page.evaluate(() => { document.querySelector('#column').scrollTop = 200 })
  await page.waitForSelector(panel, { state: 'detached', timeout: 3000 })

  for (const [target, options] of [['#short', {}], ['#long', { disabled: true }]]) {
    await mount(page, 'text', { motion: '0s', ...options })
    await page.hover(target)
    await page.waitForTimeout(500)
    assert.equal(await page.locator(panel).count(), 0, `${target} ${JSON.stringify(options)}`)
  }
}

/** With motion the text slides as before, and no panel appears. */
async function slidingText(page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await mount(page, 'text')
  await page.hover('#long')
  await page.waitForSelector('#long [data-revealed]', { timeout: 3000 })
  assert.equal(await page.locator(panel).count(), 0)
}

/** The content of an option replaces its label; the selection, the typed search and the indicator stay. */
async function options(page) {
  await mount(page, 'list')
  const read = () => page.evaluate(() => [...document.querySelectorAll('[role="option"]')].map(option => ({
    text: [...option.querySelectorAll('time, strong')].map(part => part.textContent).join(' '), label: option.querySelectorAll('[data-part="item-text"]').length,
    indicator: option.querySelector('[data-part="item-indicator"]')?.dataset.state, selected: option.querySelector('strong').dataset.selected, disabled: option.querySelector('strong').dataset.disabled,
  })))
  const row = (text, selected = false, disabled = false) =>
    ({ text, label: 0, indicator: selected ? 'checked' : 'unchecked', selected: String(selected), disabled: String(disabled) })
  assert.deepEqual(await read(), [row('09:41 Saved'), row('09:42 Locked', false, true), row('09:43 Upload failed'), row('09:44 Restored')])
  await page.getByText('Saved').click()
  await page.getByText('Locked').click({ force: true })
  assert.deepEqual((await read()).map(option => option.selected), ['true', 'false', 'false', 'false'])
  await page.keyboard.press('u')
  await page.keyboard.press('Enter')
  assert.deepEqual((await read())[2], row('09:43 Upload failed', true), 'the typed letter finds the label, not the content')

  await mount(page, 'list', { rendered: ['upload'] })
  assert.deepEqual((await read()).map(option => option.text), ['09:43 Upload failed'])
}

/** The labeled marks of a ruler, from left to right, with their distance from its left edge. */
function readRuler(page, selector) {
  return page.evaluate((selector) => {
    const ruler = document.querySelector(`${selector} .opus-ruler`), { left, width } = ruler.getBoundingClientRect()
    return [...ruler.querySelectorAll('.opus-ruler__label:not([data-hidden])')].map(label => ({
      value: Number(label.textContent), at: (label.parentElement.getBoundingClientRect().left - left) / (width - 1), end: label.getBoundingClientRect().right <= left + width + 1,
    })).sort((a, b) => a.at - b.at)
  }, selector)
}

/** A reversed ruler mirrors the normal one: zero is at the right edge and every label is on a whole interval. */
async function rulers(page) {
  await mount(page, 'rulers')
  await page.waitForFunction(() => document.querySelectorAll('#plain .opus-ruler__label').length > 3)
  const plain = await readRuler(page, '#plain')
  assert.equal(plain[0].value, 0)
  for (const id of ['#reversed', '#descending']) {
    const marks = await readRuler(page, id)
    assert.deepEqual(marks.map(mark => mark.value), plain.map(mark => mark.value).reverse(), id)
    for (const mark of marks) assert.ok(Math.abs(mark.at - (1 - mark.value / 315)) < 0.005 && mark.end, `${id} ${JSON.stringify(mark)}`)
  }
}

/** A held button repeats its step until it is released or left, or until the bound, and the click that ends it adds none. */
async function holding(page) {
  const start = async (options) => {
    await mount(page, 'steps', options)
    const { x, y, width, height } = await page.locator('[data-part="increment"]').boundingBox()
    await page.mouse.move(x + width / 2, y + height / 2)
    return { over: () => page.mouse.move(x + width / 2, y + height / 2), away: () => page.mouse.move(x + width / 2, y + height + 200) }
  }
  const read = () => page.evaluate(() => Number(document.querySelector('input').value))
  const reach = value => page.waitForFunction(value => Number(document.querySelector('input').value) >= value, value, { timeout: 5000 })
  /** The value that stays, long after a repetition or a late click would have changed it. */
  const settled = async (context, change = 0) => {
    const value = await read()
    await page.waitForTimeout(600)
    assert.equal(await read(), value, `${context}: the value went on changing`)
    const { released } = await page.evaluate(() => window.steps)
    if (released !== null) assert.equal(value, released + change, `${context}: steps after the release`)
    return value
  }
  await page.evaluate(() => {
    window.steps = { released: null }
    window.addEventListener('pointerdown', () => { window.steps.released = null }, true)
    window.addEventListener('pointerup', () => { window.steps.released = Number(document.querySelector('input').value) }, true)
  })

  const pointer = await start({ value: 3, max: 99 })
  await page.mouse.down(); await page.mouse.up()
  assert.equal(await settled('a short press', 1), 4)
  await page.mouse.down(); await reach(8); await page.mouse.up()
  const held = await settled('a hold')
  await page.keyboard.press('Enter')
  assert.equal(await read(), held + 1, 'the key after a hold steps once')
  await page.evaluate(() => document.querySelector('[data-part="increment"]').click())
  assert.equal(await read(), held + 2, 'a click without a pointer steps once')

  await page.mouse.down(); await reach(held + 5); await pointer.away()
  const left = await settled('leaving the button')
  await pointer.over(); await page.mouse.up()
  assert.equal(await settled('a return to the button'), left)
  await page.mouse.down(); await pointer.away(); await pointer.over(); await page.mouse.up()
  assert.equal(await settled('a press that left before it repeated', 1), left + 1)

  await start({ value: 3, max: 10 })
  await page.mouse.down(); await reach(10)
  assert.deepEqual(await page.evaluate(() => [document.querySelector('[data-part="increment"]').disabled, document.activeElement.dataset.part]), [true, 'input'])
  await page.mouse.up()
  assert.equal(await settled('the bound'), 10)
  await page.click('[data-part="decrement"]')
  assert.equal(await settled('the other button', -1), 9)
}

/** Checkable commands keep every label in one column, and Space changes them once in an open menu that keeps its focus. */
async function menus(page) {
  const menu = { button: '[data-scope="menu-button"][data-part="list"]', bar: '#bar [data-part="sub-content"], [data-sectile-submenu-for="view"]', inline: '#inline [role="menu"]' }
  const item = (scope, id) => page.locator(menu[scope]).first().locator(`[data-sectile-menu-id="${id}"]`).first()
  const open = async (scope) => {
    await mount(page, 'menus')
    if (scope === 'button') await page.getByRole('button', { name: 'View' }).click()
    if (scope === 'bar') await page.click('#bar [data-sectile-menu-id="view"]')
    await item(scope, 'plain').waitFor()
    // The entry motion moves the labels.
    await page.waitForFunction(() => document.getAnimations().every(({ playState }) => playState !== 'running'))
  }
  const read = (scope, id) => item(scope, id).evaluate(element => ({
    role: element.getAttribute('role'), checked: element.getAttribute('aria-checked'), focused: element === document.activeElement,
    marked: element.querySelector('.opus-menu-item__check')?.childElementCount ?? null,
  }))
  const invoked = () => page.evaluate(() => window.opusContent.invoked)

  for (const scope of ['button', 'bar', 'inline']) {
    await open(scope)
    const labels = await Promise.all(['grid', 'icon', 'small', 'large', 'plain', 'off', 'more'].map(id => item(scope, id).evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents([...element.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.data.trim() !== ''))
      return Math.round(range.getBoundingClientRect().left)
    })))
    assert.equal(new Set(labels).size, 1, `${scope}: labels start at ${labels.join(', ')}`)
    assert.deepEqual(await read(scope, 'small'), { role: 'menuitemradio', checked: 'true', focused: false, marked: 1 })

    await item(scope, 'grid').focus()
    await page.keyboard.press('Space')
    // A button could still be clicked by the browser when the key comes up.
    await page.waitForTimeout(100)
    assert.deepEqual([await invoked(), await read(scope, 'grid')], [['grid'], { role: 'menuitemcheckbox', checked: 'false', focused: true, marked: 0 }], scope)
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Space')
    assert.deepEqual([(await read(scope, 'small')).checked, (await read(scope, 'large')).checked], ['false', 'true'], scope)
    await page.keyboard.type('cl'); await page.waitForTimeout(600)
    assert.equal((await read(scope, 'plain')).focused, true, `${scope}: typed letters find an item`)
    await page.keyboard.press('Space')
    assert.deepEqual(await invoked(), ['grid', 'large', 'plain'], `${scope}: Space runs a plain item`)
    // A plain item closes the menu; an inline one has nothing to close.
    await item(scope, 'plain').waitFor({ state: scope === 'inline' ? 'visible' : 'hidden', timeout: 5000 })
  }

  // A menubar item is a native button, which Space could press twice.
  await mount(page, 'menus')
  await page.focus('#bar [data-sectile-menu-id="pin"]')
  await page.keyboard.press('Space'); await page.waitForTimeout(100)
  assert.deepEqual(await invoked(), ['pin'])

  // The submenu stays open next to the menu, and a click closes both.
  await open('button')
  await item('button', 'more').focus()
  await page.keyboard.press('ArrowRight')
  const inner = page.locator('[data-sectile-submenu-for="more"] [data-sectile-menu-id="inner"]').first()
  await page.waitForFunction(() => document.activeElement?.dataset.sectileMenuId === 'inner')
  await page.keyboard.press('Space')
  assert.deepEqual([await inner.getAttribute('aria-checked'), await inner.isVisible(), await item('button', 'more').isVisible()], ['true', true, true])
  await item('button', 'grid').click()
  await item('button', 'grid').waitFor({ state: 'hidden' })
  assert.deepEqual(await invoked(), ['inner', 'grid'])
}

/** A panel whose open state the page owns: it waits for its trigger, asks once for each input, and changes with the answer. */
async function owned(page) {
  const shown = '[data-state="open"] input[aria-label="Reason"]'
  const set = next => page.evaluate(value => window.opusContent.set(value), next)
  const asked = () => page.evaluate(() => window.opusContent.invoked.splice(0))
  const settled = async (family, open) => {
    await page.waitForFunction(([selector, open]) => (document.querySelector(selector) !== null) === open
      && document.getAnimations().every(({ playState }) => playState !== 'running'), [shown, open], { timeout: 5000 })
      .catch(() => { throw new Error(`${family}: the panel did not become ${open ? 'open' : 'closed'}`) })
    // A second change would follow within this time.
    await page.waitForTimeout(100)
    assert.equal(await page.locator(shown).count(), open ? 1 : 0, family)
  }
  for (const family of ['popover', 'dialog', 'drawer']) {
    await mount(page, 'owned', { family })
    if (family === 'popover') {
      await set({ hidden: true, open: true })
      await page.waitForTimeout(200)
      assert.equal(await page.locator(shown).count(), 0, 'nothing to place it next to')
      await set({ hidden: false })
      await settled(family, true)
      await set({ open: false })
      await settled(family, false)
      assert.deepEqual(await asked(), [])
    }
    const trigger = page.getByRole('button', { name: 'Ask' })
    await trigger.click()
    await settled(family, false)
    assert.deepEqual(await asked(), [true], family)
    await set({ open: true })
    await settled(family, true)
    assert.equal(await page.evaluate(selector => document.activeElement.contains(document.querySelector(selector)) || document.querySelector(selector).closest('[role="dialog"]').contains(document.activeElement), shown), true, `${family}: focus moves inside`)
    await page.locator(shown).focus()
    await page.keyboard.press('Escape')
    await settled(family, true)
    assert.deepEqual(await asked(), [false], `${family}: Escape`)
    assert.equal(await page.evaluate(selector => document.activeElement === document.querySelector(selector), shown), true, `${family}: a refused close keeps the focus`)
    await page.mouse.click(5, 690)
    await settled(family, true)
    assert.deepEqual(await asked(), [false], `${family}: a press outside`)

    const bodies = await page.evaluate(() => window.opusContent.bodies)
    // The owner changes its mind while the panel leaves.
    await set({ open: false })
    await page.waitForTimeout(40)
    await set({ open: true })
    await settled(family, true)
    assert.equal(await page.evaluate(() => window.opusContent.bodies), bodies + 1, `${family}: a new body`)
    await set({ open: false })
    await settled(family, false)
    assert.equal(await trigger.evaluate(element => element === document.activeElement), true, `${family}: focus returns to the trigger`)
    assert.deepEqual(await asked(), [], family)
  }
}

/** A table asks its server for one page at a time: the rows and the focus stay until the answer, and only the newest request counts. */
async function remote(page) {
  const asked = async (count) => {
    await page.waitForFunction(count => window.opusContent.requests.length >= count, count, { timeout: 5000 })
    const requests = await page.evaluate(() => window.opusContent.requests.map(({ page, cursor, signal }) => ({ page, cursor, aborted: signal.aborted })))
    assert.equal(requests.length, count, 'requests')
    return requests.at(-1)
  }
  const reply = (index, kind = 'answer') => page.evaluate(([index, kind]) => window.opusContent.requests[index][kind](), [index, kind])
  const titles = () => page.evaluate(() => [...document.querySelectorAll('tbody tr')].map(row => row.querySelector('td')?.textContent.trim()).filter(text => text?.startsWith('Book')))
  const book = (from, to) => Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => `Book ${from + (from <= to ? index : -index)}`)
  const shows = async (expected, context) => {
    await page.waitForFunction(first => document.querySelector('tbody td')?.textContent.trim() === first, expected[0], { timeout: 5000 }).catch(() => {})
    assert.deepEqual(await titles(), expected, context)
  }
  const focused = () => page.evaluate(() => document.activeElement.getAttribute('aria-label'))
  const button = name => page.getByRole('button', { name, exact: true })

  await mount(page, 'remote', { cursors: true })
  assert.deepEqual(await asked(1), { page: 1, cursor: null, aborted: false })
  await reply(0)
  await shows(book(1, 5), 'the first page')
  await button('Next page').focus()
  // Four pages forward and two back with the same button under the finger; the cursors come from the answers.
  for (const [step, [name, target, cursor]] of [
    ['Next page', 2, '5'], ['Next page', 3, '10'], ['Next page', 4, '15'], ['Next page', 5, '20'], ['Previous page', 4, '15'], ['Previous page', 3, '10'],
  ].entries()) {
    if (await focused() !== name) await button(name).focus()
    const before = await titles()
    await page.keyboard.press('Enter')
    assert.deepEqual(await asked(step + 2), { page: target, cursor, aborted: false }, name)
    assert.deepEqual([await titles(), await focused()], [before, name], 'the rows and the focus wait for the page')
    // A second press finds the page on its way.
    await page.keyboard.press('Enter')
    await asked(step + 2)
    await reply(step + 1)
    await shows(book(target * 5 - 4, Math.min(23, target * 5)), `page ${target}`)
    assert.equal(await focused(), name, 'the focus stays when the page has arrived')
    if (target === 5) assert.equal(await button(name).getAttribute('aria-disabled'), 'true', 'no page follows the last one')
  }

  await mount(page, 'remote', { cursors: false })
  await reply(0)
  await shows(book(1, 5), 'the first page with a total')
  await button('Page 3').click()
  await asked(2)
  await reply(1, 'fail')
  await button('Try again').waitFor()
  assert.deepEqual(await titles(), book(1, 5), 'a failed page leaves the rows')
  await button('Try again').click()
  assert.equal((await asked(3)).page, 3)
  await reply(2)
  await shows(book(11, 15), 'the page after a second try')

  // Two sort requests in a row: the first is given up, and its late answer changes nothing.
  await button('Sort by Title').click()
  await asked(4)
  await button('Sort by Title').click()
  assert.deepEqual(await asked(5), { page: 1, cursor: null, aborted: false })
  assert.equal(await page.evaluate(() => window.opusContent.requests[3].signal.aborted), true, 'the replaced request is given up')
  await reply(3)
  await page.waitForTimeout(100)
  assert.deepEqual(await titles(), book(11, 15), 'a late answer changes nothing')
  await reply(4)
  await shows(book(23, 19), 'the newest answer')

  await button('Filter Title').click()
  await page.getByRole('searchbox').fill('Book 2')
  assert.equal((await asked(6)).page, 1)
  await reply(5)
  await shows(book(23, 20).concat('Book 2'), 'the matching books')
  assert.equal(await button('Page 1').count(), 0, 'one page needs no pager')
}

/** The marks of a canvas keep to its content while it moves, whichever edge an axis counts from, and the grid follows them. */
async function canvas(page) {
  for (const reverse of [[], ['x'], ['y'], ['x', 'y']]) for (const view of [null, { x: 0, y: 0, zoom: 60 }, { x: 70, y: -45, zoom: 130 }, { x: -90, y: 80, zoom: 240 }]) {
    await mount(page, 'canvas', { reverse, view })
    await page.waitForSelector('.opus-canvas-viewport[data-projected]')
    const { axes, sheet, grid } = await page.evaluate(() => {
      const box = (element) => { const { left, top, right, bottom, width, height } = element.getBoundingClientRect(); return { left, top, right, bottom, width, height } }
      const sheet = document.querySelector('.opus-canvas-viewport__sheet'), style = getComputedStyle(sheet)
      const marks = side => [...document.querySelectorAll(`.opus-canvas-viewport__rail--${side} .opus-ruler__tick[data-major]`)].map(tick => ({ value: Number(tick.textContent), ...box(tick) }))
      return { axes: { x: marks('horizontal'), y: marks('vertical') }, sheet: box(sheet), grid: { size: style.backgroundSize.split(', ')[0].split(' ').map(Number.parseFloat), position: style.backgroundPosition } }
    })
    const context = `${reverse.join('')} ${JSON.stringify(view)}`
    for (const [axis, units, near, far, length] of [['x', 315, 'left', 'right', 'width'], ['y', 410, 'top', 'bottom', 'height']]) {
      const reversed = reverse.includes(axis), scale = sheet[length] / units, marks = axes[axis]
      const interval = Math.abs(marks[1].value - marks[0].value)
      assert.ok(marks.length > 1 && marks.every(mark => Number.isInteger(mark.value / interval)), `${context} ${axis}: ${marks.map(mark => mark.value)}`)
      for (const mark of marks) {
        const expected = reversed ? sheet[far] - mark.value * scale : sheet[near] + mark.value * scale
        assert.ok(Math.abs(mark[near] - expected) <= 1.5, `${context} ${axis}: ${mark.value} is at ${mark[near]}, not ${expected}`)
      }
      // A sheet that is smaller than its area shows the origin and the negative values beyond it.
      if (view?.zoom === 60) assert.ok(marks.some(mark => mark.value === 0) && marks.some(mark => mark.value < 0), `${context} ${axis}: ${marks.map(mark => mark.value)}`)
      assert.ok(Math.abs(grid.size[axis === 'x' ? 0 : 1] - interval * scale) < 0.01, `${context} ${axis}: the grid has other intervals than the ruler`)
    }
    assert.equal(grid.position.split(', ')[0], `${reverse.includes('x') ? '100%' : '0%'} ${reverse.includes('y') ? '100%' : '0%'}`, context)
  }
}
