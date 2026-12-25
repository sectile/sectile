// Reads Opus content that depends on a real layout: cut-off text without motion, listbox options with a slot, and reversed rulers.
import assert from 'node:assert/strict'
import { withOpusFixture } from './opus-overlays.mjs'

export function verifyOpusContent(browser, aliases) {
  return withOpusFixture(aliases, async (url) => {
    // The first load prepares the dependencies, which can reload the page.
    await (await openContent(browser, url)).close()
    // One page for each group: Firefox does not load many of them at the same time.
    const groups = [[stillText, slidingText], [options, rulers], [canvas]], problems = []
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
