// Works Opus controls by key, by pointer and from the page: one action changes a value once, and the focus stays with the person.
import assert from 'node:assert/strict'
import { withOpusFixture } from './opus-overlays.mjs'

/** A control whose arrow keys choose, and one whose current item does not follow a value that the page sets. */
const FOLLOWS = new Set(['tabs', 'radio-group']), STAYS = new Set(['accordion', 'toggle-group-multiple', 'listbox-multiple', 'checkbox-group'])
/** Every option of these is a stop of the Tab key, so the arrows do not move. */
const STOPS = new Set(['checkbox-group'])
const VERTICAL = new Set(['accordion', 'listbox', 'listbox-multiple', 'radio-group'])

export function verifyOpusControls(browser, aliases) {
  return withOpusFixture(aliases, async (url) => {
    const page = await browser.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(`${url}/controls`)
    await page.waitForFunction(() => window.opusControls !== undefined, null, { timeout: 20000 })
      .catch(() => { throw new Error(`Opus controls fixture did not load: ${errors.join('; ')}`) })
    await page.waitForLoadState('networkidle')
    const { choices, popups } = await page.evaluate(() => ({ choices: window.opusControls.choices, popups: window.opusControls.popups }))
    const problems = [...await verifyChoices(page, choices), ...await verifyPopups(page, popups), ...errors]
    await page.close()
    assert.deepEqual(problems, [])
    return [{ id: 'opus-controls', choices: choices.length, popups: popups.length, result: 'passed' }]
  })
}

const read = async (page) => {
  // A control moves the focus after its own update.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve))))
  return page.evaluate(() => window.opusControls.read())
}
const mount = (page, name, value, leaves) => page.evaluate(([name, value, leaves]) => window.opusControls.mount(name, value, leaves), [name, value, leaves])

async function verifyChoices(page, names) {
  const problems = []
  for (const name of names) {
    const list = await page.evaluate(name => window.opusControls.isList(name), name)
    const of = value => list ? [value] : value
    // One more choice joins the first one, or takes its place.
    const chosen = value => list && name !== 'toggle-group' ? ['a', value] : of(value)
    const check = (what, actual, expected) => {
      if (JSON.stringify(actual) !== JSON.stringify(expected)) problems.push(`${name}, ${what}: ${JSON.stringify(actual)} instead of ${JSON.stringify(expected)}`)
    }
    const item = value => page.locator('#subject').getByText(`Option ${value}`, { exact: true }).first()

    await mount(page, name, of('a'))
    await page.locator('#before').focus()
    await page.evaluate(next => window.opusControls.set(next), of('c'))
    let state = await read(page)
    check('a value of the page', [state.chosen, state.focus, state.changes], [['Option c'], 'before', []])
    await page.keyboard.press('Tab')
    check('the Tab key', (await read(page)).focus, STAYS.has(name) ? 'Option a' : 'Option c')

    // The browser itself presses a focused button with Space, and Firefox does so after the key is let go.
    await mount(page, name, of('a'))
    await page.locator('#before').focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press(STOPS.has(name) ? 'Tab' : VERTICAL.has(name) ? 'ArrowDown' : 'ArrowRight')
    await page.keyboard.press(' ')
    state = await read(page)
    check('one press of Space', [state.changes, state.focus], [[chosen('b')], 'Option b'])
    if (!FOLLOWS.has(name)) {
      await page.keyboard.press('Enter')
      const { changes } = await read(page)
      check('one press of Enter at most', changes.length <= 2, true)
    }

    await mount(page, name, of('a'))
    await item('c').click()
    state = await read(page)
    check('a click', [state.changes, state.focus], [[chosen('c')], 'Option c'])
    await mount(page, name, of('a'), true)
    await item('c').click()
    check('a click after which the page moves the focus', (await read(page)).focus, 'after')
  }
  return problems
}

/** A chosen value that arrives from outside shows, and a popup gives the focus back to its button. */
async function verifyPopups(page, names) {
  const problems = []
  for (const name of names) {
    await mount(page, name, 'a')
    await page.locator('#before').focus()
    await page.evaluate(() => window.opusControls.set('b'))
    const trigger = page.locator('#subject [aria-haspopup]').first()
    const shown = await trigger.innerText()
    const before = await read(page)
    if (!/\bb$/u.test(shown.trim()) || before.focus !== 'before') problems.push(`${name}, a value of the page: ${JSON.stringify([shown, before.focus])}`)
    await trigger.press('ArrowDown')
    await page.getByRole('option').nth(2).click()
    await page.waitForFunction(() => document.activeElement?.closest('#subject') !== null, null, { timeout: 2000 }).catch(() => {})
    const after = await read(page)
    if (JSON.stringify(after.changes) !== '["c"]' || !after.focus.endsWith('c')) problems.push(`${name}, a chosen option: ${JSON.stringify(after)}`)
  }
  return problems
}
