// Reads Opus content that depends on a real layout or a real press: cut-off text without motion, listbox options with a slot,
// reversed rulers, the steps of a button that is held, checkable menu items, panels that
// follow an open state of the page, the pages that a server answers for a table, a grid and a list, content that is waited for,
// and the frames of pictures.
import assert from 'node:assert/strict'
import { withOpusFixture } from './opus-overlays.mjs'

export function verifyOpusContent(browser, aliases) {
  return withOpusFixture(aliases, async (url) => {
    // The first load prepares the dependencies, which can reload the page.
    await (await openContent(browser, url)).close()
    // One page for each group: Firefox does not load many of them at the same time.
    const groups = [[stillText, slidingText, answersAtOnce, covered, owned], [options, rulers, holding, content, frames, together], [canvas, menus, pages, retries, query]], problems = []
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

/** Every place that cuts a text gives its ellipsis up as soon as the pointer comes, moves the line after that, and puts both back. */
async function answersAtOnce(page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await mount(page, 'cuts')
  const problems = []
  for (const id of ['text', 'tree', 'progress', 'status', 'table', 'grid']) {
    const box = (await page.evaluateHandle(id => [...document.querySelectorAll(`#${id} :is(.opus-overflow-text__viewport, [data-part="cell"])`)]
      .find(box => box.clientWidth > 0 && box.scrollWidth > box.clientWidth + 1) ?? null, id)).asElement()
    if (box === null) { problems.push(`${id}: no text is cut`); continue }
    const becomes = (cut, moved, what) => page.waitForFunction(([box, cut, moved]) => {
      const line = window.opusContent.line(box)
      return line.cut === cut && line.moved === moved
    }, [box, cut, moved], { timeout: 3000 }).catch(() => { problems.push(`${id}: ${what}`) })
    await becomes(true, false, 'the text is not cut before the pointer comes')
    // Two frames after the pointer came, long before the line moves.
    const first = box.evaluate(box => new Promise(resolve => document.addEventListener('pointerover', () => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.opusContent.line(box))))
    }, { once: true })))
    const { x, y, width, height } = await box.boundingBox()
    await page.mouse.move(x + width / 2, y + height / 2)
    if ((await first).cut) problems.push(`${id}: the ellipsis stays when the pointer comes`)
    await becomes(false, true, 'the line does not move')
    await page.mouse.move(700, 600)
    await becomes(true, false, 'the text is not put back')
  }
  assert.deepEqual(problems, [])
}

/** Escape hides what the pointer shows over a dialog, and only the next one closes the dialog. */
async function covered(page) {
  const dialog = page.getByRole('dialog')
  // The dialog grows while it opens, and the chart in it is drawn at the size it has in the end.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await mount(page, 'covered')
  await page.getByRole('button', { name: 'Ask' }).click()
  await page.waitForFunction(() => document.querySelector('#chart canvas')?.getBoundingClientRect().width === 320 && document.getAnimations().length === 0, null, { timeout: 5000 })
  assert.deepEqual(await page.locator('#chart canvas').evaluate((canvas) => [canvas.width / devicePixelRatio, canvas.height / devicePixelRatio - canvas.clientHeight]), [320, 0])

  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [name, target, shown] of [['text', '#long', panel], ['chart', '#chart canvas', '#chart [role="tooltip"][data-open="true"]']]) {
    await mount(page, 'covered')
    await page.getByRole('button', { name: 'Ask' }).click()
    await dialog.waitFor()
    const box = await page.locator(target).boundingBox()
    // Low in the first bar, or in the middle of the text.
    const at = name === 'chart' ? [box.width * .35, box.height * .75] : [box.width / 2, box.height / 2]
    await page.mouse.move(box.x + at[0] - 4, box.y + at[1])
    await page.mouse.move(box.x + at[0], box.y + at[1])
    await page.locator(shown).waitFor({ timeout: 3000 }).catch(() => { throw new Error(`${name}: nothing was shown`) })
    await page.keyboard.press('Escape')
    await page.locator(shown).waitFor({ state: 'hidden', timeout: 3000 })
    assert.equal(await dialog.isVisible(), true, `${name}: the dialog was closed too`)
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden', timeout: 3000 })
    await page.mouse.move(890, 690)
  }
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
    await page.keyboard.type('cl')
    assert.equal((await read(scope, 'plain')).focused, true, `${scope}: typed letters find an item`)
    // A Space right after the letters belongs to the name. No name goes on with it, so the next one acts.
    await page.keyboard.press('Space')
    assert.deepEqual(await invoked(), ['grid', 'large'], `${scope}: Space goes on with a typed name`)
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

/** Reads and answers the requests that the books of the fixture wait for. */
function booksOf(page) {
  const titles = () => page.evaluate(() => [...document.querySelectorAll('tbody td, [role="gridcell"], li')].map(cell => cell.textContent.trim()).filter(text => text.startsWith('Book')))
  return {
    titles,
    async asked(count, context = 'requests') {
      await page.waitForFunction(count => window.opusContent.requests.length >= count, count, { timeout: 5000 }).catch(() => {})
      const requests = await page.evaluate(() => window.opusContent.requests.map(({ page, cursor, signal }) => ({ page, cursor, aborted: signal.aborted })))
      assert.equal(requests.length, count, context)
      return requests.at(-1)
    },
    reply: (index, kind = 'answer') => page.evaluate(([index, kind]) => window.opusContent.requests[index][kind](), [index, kind]),
    book: (from, to) => Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => `Book ${from + (from <= to ? index : -index)}`),
    async shows(expected, context) {
      await page.waitForFunction(first => [...document.querySelectorAll('tbody td, [role="gridcell"], li')].find(cell => cell.textContent.trim().startsWith('Book'))?.textContent.trim() === first, expected[0], { timeout: 5000 }).catch(() => {})
      assert.deepEqual(await titles(), expected, context)
    },
    focused: () => page.evaluate(() => document.activeElement.getAttribute('aria-label')),
    button: name => page.getByRole('button', { name, exact: true }),
  }
}

/** A table, a grid and a list ask their server for one page at a time: what is shown and the focus stay until the answer. */
async function pages(page) {
  const { asked, book, button, focused, reply, shows, titles } = booksOf(page)
  for (const shape of ['table', 'grid', 'list']) {
    await mount(page, 'books', { shape, kind: 'cursors' })
    assert.deepEqual(await asked(1), { page: 1, cursor: null, aborted: false }, shape)
    await reply(0)
    await shows(book(1, 5), `${shape}: the first page`)
    await button('Next page').focus()
    // Four pages forward and two back with the same button under the finger; the cursors come from the answers.
    for (const [step, [name, target, cursor]] of [
      ['Next page', 2, '5'], ['Next page', 3, '10'], ['Next page', 4, '15'], ['Next page', 5, '20'], ['Previous page', 4, '15'], ['Previous page', 3, '10'],
    ].entries()) {
      const context = `${shape}, ${name} to ${target}`
      if (await focused() !== name) await button(name).focus()
      const before = await titles()
      await page.keyboard.press('Enter')
      assert.deepEqual(await asked(step + 2, context), { page: target, cursor, aborted: false }, context)
      assert.deepEqual([await titles(), await focused()], [before, name], `${context}: what is shown and the focus wait for the page`)
      if (name === 'Next page') {
        // No cursor leads further yet, so a second press asks for nothing.
        await page.keyboard.press('Enter')
        await asked(step + 2, context)
      }
      await reply(step + 1)
      await shows(book(target * 5 - 4, Math.min(23, target * 5)), context)
      assert.equal(await focused(), name, `${context}: the focus stays when the page has arrived`)
      if (target === 5) assert.equal(await button(name).getAttribute('aria-disabled'), 'true', `${context}: no page follows the last one`)
    }

    // A total offers every page at once. A page that is asked for before the last one came gives that up.
    await mount(page, 'books', { shape, kind: 'total' })
    await reply(0)
    await shows(book(1, 5), `${shape}: the first page with a total`)
    await button('Page 5').click()
    await asked(2, shape)
    await button('Page 4').click()
    assert.deepEqual(await asked(3, shape), { page: 4, cursor: null, aborted: false }, shape)
    assert.equal(await page.evaluate(() => window.opusContent.requests[1].signal.aborted), true, `${shape}: the replaced request is given up`)
    await reply(2)
    await reply(1)
    await shows(book(16, 20), `${shape}: the page that was asked for last`)
    await page.waitForTimeout(100)
    assert.deepEqual(await titles(), book(16, 20), `${shape}: a late answer changes nothing`)
  }
}

/** A failed page leaves what is shown, and a retry by the keyboard keeps the focus in the table, the grid or the list. */
async function retries(page) {
  const { asked, book, button, reply, shows, titles } = booksOf(page)
  for (const shape of ['table', 'grid', 'list']) {
    await mount(page, 'books', { shape, kind: 'total' })
    await asked(1, shape)
    // The first load fails too, when there is nothing to show beside the failure.
    await reply(0, 'fail')
    for (const [request, before, after] of [[2, [], book(1, 5)], [4, book(1, 5), book(11, 15)]]) {
      const context = `${shape}, retry ${request / 2}`
      if (request === 4) {
        await button('Page 3').click()
        await asked(3, context)
        await reply(2, 'fail')
      }
      await button('Try again').waitFor()
      assert.deepEqual(await titles(), before, `${context}: a failure leaves what is shown`)
      await button('Try again').focus()
      await page.keyboard.press('Enter')
      assert.equal((await asked(request, context)).page, request === 2 ? 1 : 3, context)
      await reply(request - 1)
      await shows(after, `${context}: the page after a second try`)
      assert.equal(await page.evaluate(() => document.activeElement.matches('table, table *, [role="grid"], [role="grid"] *, [data-scope="async-content"]')), true,
        `${context}: focus is on ${await page.evaluate(() => document.activeElement.outerHTML.slice(0, 120))}`)
    }
  }
}

/** A sort and a filter of a table and a grid start at the first page, and only the newest request counts. */
async function query(page) {
  const { asked, book, button, reply, shows, titles } = booksOf(page)
  for (const shape of ['table', 'grid']) {
    await mount(page, 'books', { shape, kind: 'total' })
    await asked(1, shape)
    await reply(0)
    await button('Page 3').click()
    await asked(2, shape)
    await reply(1)
    await shows(book(11, 15), shape)
    // Two sort requests in a row: the first is given up, and its late answer changes nothing.
    await button('Sort by Title').click()
    await asked(3, shape)
    await button('Sort by Title').click()
    assert.deepEqual(await asked(4, shape), { page: 1, cursor: null, aborted: false })
    assert.equal(await page.evaluate(() => window.opusContent.requests[2].signal.aborted), true, `${shape}: the replaced request is given up`)
    await reply(2)
    await page.waitForTimeout(100)
    assert.deepEqual(await titles(), book(11, 15), `${shape}: a late answer changes nothing`)
    await reply(3)
    await shows(book(23, 19), `${shape}: the newest answer`)

    await button('Filter Title').click()
    await page.getByRole('searchbox').fill('Book 2')
    assert.equal((await asked(5, shape)).page, 1)
    await reply(4)
    await shows(book(23, 20).concat('Book 2'), `${shape}: the matching books`)
    assert.equal(await button('Page 1').count(), 0, `${shape}: one page needs no pager`)
  }
}

/** Content that is waited for shows how that goes in its place, says each step once, and keeps the focus that its button had. */
async function content(page) {
  const read = () => page.evaluate(() => {
    const root = document.querySelector('#content'), at = (element) => element && Math.round(element.getBoundingClientRect().top * 10) / 10
    const notice = root.querySelector(':scope > [data-part="notice"]'), content = root.querySelector(':scope > [data-part="content"]')
    return {
      notice: notice?.dataset.notice, seen: notice && Number(getComputedStyle(notice).opacity), content: content && Number(getComputedStyle(content).opacity),
      after: at(document.querySelector('#after')), top: at(content?.firstElementChild), wide: document.documentElement.scrollWidth > innerWidth,
      focus: root === document.activeElement, said: window.said.splice(0),
    }
  })
  const set = async (next, wait = 500) => {
    await page.evaluate(next => new Promise((resolve) => { window.opusContent.set(next); requestAnimationFrame(() => requestAnimationFrame(resolve)) }), next)
    await page.waitForTimeout(wait)
    return read()
  }
  const items = count => Array.from({ length: count }, (_, index) => `Order ${index + 1} `)
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion })
    await mount(page, 'content')
    await page.evaluate(() => {
      window.said = []
      const status = document.querySelector('#content + [role="status"]')
      new MutationObserver(() => { if (status.textContent) window.said.push(status.textContent) }).observe(status, { childList: true, characterData: true, subtree: true })
    })
    const { after } = await read()
    // The wait takes its place at once and shows after a moment, with motion and without.
    const early = await set({ status: 'pending' }, 0)
    assert.deepEqual([early.notice, early.seen, early.after, early.said], ['loading', 0, after, []], reducedMotion)
    const late = await set({})
    assert.deepEqual([late.seen, late.after, late.said], [1, after, ['Loading…']], reducedMotion)
    const failed = await set({ status: 'failed' })
    assert.deepEqual([failed.notice, failed.seen, failed.after, failed.said], ['error', 1, after, ['Couldn’t load the content.']])

    const retry = page.getByRole('button', { name: 'Try again' })
    await retry.focus()
    await page.keyboard.press('Enter')
    assert.deepEqual(await page.evaluate(() => window.opusContent.invoked), ['retry'])
    const again = await set({ status: 'pending' })
    assert.deepEqual([again.focus, again.after, again.said], [true, after, ['Loading…']], 'the content keeps the focus of its button')
    const ready = await set({ status: 'ready', data: items(3) })
    assert.deepEqual([ready.notice, ready.focus, ready.after, ready.said], [undefined, true, after, ['Loaded.']])
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Open', 'the next stop is the content')

    // A short reload changes nothing to see, and a long one dims the content where it is.
    const quick = await set({ status: 'pending' }, 60)
    assert.deepEqual([quick.content, quick.top], [1, ready.top])
    const slow = await set({})
    assert.deepEqual([slow.content.toFixed(1), slow.top, slow.said], ['0.6', ready.top, []])
    const kept = await set({ status: 'failed' })
    assert.deepEqual([kept.content, kept.top, kept.after, kept.said], [1, ready.top, after, ['Couldn’t load the content.']], 'a failed reload fits beside the content')
    const empty = await set({ status: 'ready', data: [] })
    assert.deepEqual([empty.notice, empty.focus, empty.after, empty.said], ['empty', true, after, ['Nothing to show.']])

    // Under long content the notice stays in view, below the content it is about.
    const long = await set({ data: items(80) }, 0)
    await set({ status: 'failed' }, 100)
    const place = () => page.evaluate(() => {
      const box = document.querySelector('#content > [data-part="notice"]').getBoundingClientRect(), content = document.querySelector('#content > [data-part="content"]').getBoundingClientRect()
      const hit = document.elementFromPoint(box.left + 6, box.top + box.height / 2)
      return { inView: box.top >= 0 && box.bottom <= innerHeight, onTop: hit?.closest('[data-part="notice"]') !== null, below: box.top >= content.bottom, top: Math.round((content.top + scrollY) * 10) / 10 }
    })
    const over = await place()
    assert.deepEqual([over.inView, over.onTop, over.below, long.wide], [true, true, false, false])
    await page.evaluate(() => { document.querySelector('#after').scrollIntoView({ block: 'end' }) })
    const end = await place()
    assert.deepEqual([end.inView, end.onTop, end.below, end.top], [true, true, true, over.top], 'at the end nothing is covered')
    await page.evaluate(() => { scrollTo(0, 0) })
  }
  await page.emulateMedia({ reducedMotion: null })

  // The shapes that an application draws for the wait stand where the content will.
  await mount(page, 'content', { shaped: true })
  const place = () => page.evaluate(() => { const { left, top, width } = document.querySelector('#content ul').getBoundingClientRect(); return { left, top, width } })
  await set({ status: 'pending' }, 0)
  const shapes = await place()
  await set({ status: 'ready', data: items(2) }, 0)
  assert.deepEqual(shapes, await place(), 'the shapes of the content have its place')
}

/** A server for pictures that answers when the check says so. */
async function holdPictures(page) {
  const held = new Map()
  await page.route('**/picture/*', (route) => { held.set(new URL(route.request().url()).pathname.split('/').at(-1), route) })
  return async (name, { width = 96, height = 64, broken = false } = {}) => {
    for (let turn = 0; !held.has(String(name)); turn++) {
      if (turn > 100) throw new Error(`Picture ${name} was not asked for`)
      await page.waitForTimeout(20)
    }
    // Chromium shows the picture of an answer whose status is an error, so a broken one has none.
    await held.get(String(name)).fulfill({ status: broken ? 404 : 200, contentType: 'image/svg+xml', headers: { 'cache-control': 'no-store' },
      body: broken ? '' : `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="teal"/></svg>` })
  }
}

/** A picture has the size that it is given before it comes, also in a narrower place, and moves nothing when it comes or fails. */
async function frames(page) {
  const answer = await holdPictures(page), long = 'A long text that takes the place of a picture that cannot be shown'
  const cases = [
    [{ width: 40, height: 30 }, '', '40x30'], [{ width: 400, height: 300 }, '', '400x300'], [{ width: '400', height: '300' }, 'inline-size: 200px', '200x150'],
    [{ width: 400, height: 300 }, 'display: grid; inline-size: 200px', '200x150'], [{ width: 400, height: 300 }, 'display: flex; inline-size: 200px', '200x150'],
    [{ ratio: '16/9' }, 'inline-size: 320px', '320x180'], [{ ratio: 1, width: 90 }, 'display: grid; inline-size: max-content', '90x90'], [{ ratio: 2, height: 40 }, '', '80x40'],
    [{ width: 400, height: 300, style: 'inline-size: 100%' }, 'inline-size: 480px', '480x360'], [{ width: 90, height: 60, fit: 'contain' }, 'inline-size: fit-content', '90x60'],
    [{ width: 100, height: 60, alt: long }, 'inline-size: fit-content', '100x60', { broken: true }], [{ width: 100, height: 60, src: undefined, alt: long }, '', '100x60', null],
  ]
  await mount(page, 'frames', { frames: cases.map(([props, place]) => [props, place]) })
  const read = () => page.evaluate(() => [...document.querySelectorAll('.place')].map((place) => {
    const size = (element) => { const { width, height } = element.getBoundingClientRect(); return `${Math.round(width * 10) / 10}x${Math.round(height * 10) / 10}` }
    return { frame: size(place.firstElementChild), place: size(place), top: Math.round(place.getBoundingClientRect().top) }
  }))
  const before = await read()
  assert.deepEqual(before.map(({ frame }) => frame), cases.map(([, , size]) => size))
  // One picture is flatter than its frame and the next one taller.
  await Promise.all(cases.map(([, , , reply = {}], index) => reply && answer(index, { ...index % 2 ? { width: 100, height: 900 } : { width: 900, height: 100 }, ...reply })))
  await page.waitForFunction(() => [...document.querySelectorAll('.opus-image')].every(frame => /ready|error/.test(frame.dataset.status)))
  assert.deepEqual(await read(), before)
  await mount(page, 'frames', { frames: [[{ src: '/picture/natural' }, 'inline-size: fit-content']] })
  await answer('natural')
  await page.waitForSelector('.opus-image[data-status="ready"]')
  assert.equal((await read())[0].frame, '96x64', 'without a size it has the one of the picture')
  await page.unroute('**/picture/*')
}

/** The pictures of a group appear together, also when one fails, and one that is added later appears by itself. */
async function together(page) {
  const answer = await holdPictures(page)
  const read = () => page.evaluate(() => [...document.querySelectorAll('.opus-image')].map((frame) => {
    const image = frame.querySelector('img'), loading = frame.querySelector('.opus-image__loading')
    return [image.alt, frame.dataset.status, image.hidden ? 'gone' : getComputedStyle(image).opacity, loading ? getComputedStyle(loading).visibility : 'none'].join(' ')
  }))
  const come = name => page.waitForFunction((name) => { const image = document.querySelector(`img[alt="${name}"]`); return image.complete && image.naturalWidth > 0 }, name)
  await mount(page, 'together')
  await answer('b')
  await come('b')
  await page.waitForTimeout(300)
  assert.deepEqual(await read(), ['a loading 0 visible', 'b loading 0 visible', 'c loading 0 visible'], 'a picture that has come waits for the others')
  await answer('a')
  await answer('c', { broken: true })
  await page.waitForSelector('.opus-image[data-status="ready"]')
  await page.waitForTimeout(400)
  assert.deepEqual(await read(), ['a ready 1 hidden', 'b ready 1 hidden', 'c error gone none'])
  await page.evaluate(() => window.opusContent.set({ names: ['a', 'b', 'd'] }))
  await page.waitForSelector('img[alt="d"]')
  assert.deepEqual((await read()).map(line => line.split(' ').slice(0, 3).join(' ')), ['a ready 1', 'b ready 1', 'd loading 0'])

  // The markup of a server has no status until a script reads it. It shows its pictures by itself after three seconds.
  const served = await page.evaluate(() => {
    const frame = document.querySelector('img[alt="d"]').parentElement.cloneNode(true), image = frame.querySelector('img')
    frame.removeAttribute('data-status')
    document.querySelector('#app').append(frame)
    const before = getComputedStyle(image).opacity
    for (const animation of image.getAnimations()) animation.currentTime = 3001
    return [before, getComputedStyle(image).opacity]
  })
  assert.deepEqual(served, ['0', '1'])
  await page.unroute('**/picture/*')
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
