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
    const problems = [...await verifyChoices(page, choices), ...await verifyPopups(page, popups)]
    const collections = stepsOn(page), fields = stepsOn(page)
    await verifyCollections(page, collections)
    await verifyFields(page, fields)
    await page.close()
    assert.deepEqual([...problems, ...collections.problems, ...fields.problems, ...errors], [])
    return [{
      id: 'opus-controls', choices: choices.length, popups: popups.length, collectionSteps: collections.count(), fieldSteps: fields.count(), result: 'passed',
    }]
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

/**
 * What a person or the page does to a control whose values the page keeps. Each check names what should be there
 * afterwards: the focus, and whatever else matters for it.
 */
function stepsOn(page) {
  const problems = []
  let steps = 0, subject = ''
  return {
    problems, count: () => steps,
    press: async (...keys) => { for (const key of keys) await page.keyboard.press(key) },
    button: name => page.getByRole('button', { name, exact: true }),
    text: value => page.getByText(value, { exact: true }),
    change: (values, given) => page.evaluate(([values, given]) => window.opusControls.change(values, given ?? undefined), [values, given]),
    async show(name, values = {}) {
      subject = name
      await page.evaluate(([name, values]) => window.opusControls.show(name, values), [name, values])
      await page.locator('#before').focus()
    },
    async check(what, expected) {
      steps += 1
      // A control moves the focus after its own update.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve))))
      const state = await page.evaluate(() => window.opusControls.state())
      for (const [name, value] of Object.entries(expected)) {
        if (JSON.stringify(state[name]) !== JSON.stringify(value)) problems.push(`${subject}, ${what}: ${name} is ${JSON.stringify(state[name])} instead of ${JSON.stringify(value)}`)
      }
    },
  }
}

/** Trees, grids and a feed. A control that the page changes leaves the focus where the person is. */
async function verifyCollections(page, { press, button, text, change, show, check }) {
  const grid = () => show('tree-grid', { highlightedValue: 'guide:name', editMode: 'navigation', expandedValue: ['docs'] })
  /** Opens the name of a row with the button in its cell and types another one. */
  const rename = async (id, name) => {
    await grid()
    await button(`Rename ${id}`).click()
    await check('a button of the cell opens the edit', { focus: `textbox New name of ${id}`, editMode: 'editing' })
    await press('ControlOrMeta+a')
    await (name === '' ? press('Delete') : page.keyboard.type(name))
  }
  const open = { editMode: 'editing', highlightedValue: 'guide:name' }, saved = { editMode: 'navigation', names: { docs: 'Documents', guide: 'Manual', tour: 'Tour', music: 'Music' } }

  await grid()
  await change({ highlightedValue: 'music:note' })
  await check('the page moves the cursor', { focus: 'before', changes: [] })
  await change({ highlightedValue: 'guide:name' })
  await change({ expandedValue: [] })
  await check('the page closes the row of the cursor', { focus: 'before', highlightedValue: 'docs:name', changes: [['highlightedValue', 'docs:name']] })
  await press('Tab', 'F2', 'ControlOrMeta+a')
  await page.keyboard.type('Papers')
  await press('Enter')
  await check('Enter saves the edit', { focus: 'gridcell > Papers', editMode: 'navigation' })
  await press('F2')
  await page.keyboard.type('no')
  await press('Escape')
  await check('Escape gives the text back', { focus: 'gridcell > Papers', editMode: 'navigation' })

  await rename('guide', 'Manual')
  await text('Note music').click()
  await check('a press on another cell', { ...saved, focus: 'gridcell Note music Mark', highlightedValue: 'music:note' })
  await rename('guide', 'Manual')
  await button('Mark tour').click()
  await check('a press on a button in another cell', { ...saved, focus: 'button Mark tour', highlightedValue: 'tour:note' })
  await rename('guide', 'Manual')
  await button('Open docs').click()
  await check('a press that hides the cell', { ...saved, focus: 'gridcell > Documents', highlightedValue: 'docs:name', expandedValue: [] })
  await rename('guide', 'Manual')
  await button('Rename tour').click()
  await check('the edit of another cell', { focus: 'textbox New name of tour', editMode: 'editing', highlightedValue: 'tour:name', names: saved.names })
  for (const [key, focus, highlightedValue] of [['Tab', 'button Mark guide', 'guide:note'], ['Shift+Tab', 'button Mark docs', 'docs:note']]) {
    await rename('guide', 'Manual')
    await press(key)
    await check(`${key} in the editor`, { ...saved, focus, highlightedValue })
  }
  await rename('guide', 'Manual')
  await page.locator('#after').click()
  await check('a press outside', { ...saved, focus: 'after' })

  await rename('guide', '')
  await text('Note music').click()
  await check('a refused text and a press on another cell', { ...open, focus: 'textbox New name of guide' })
  await button('Open docs').click()
  await check('a refused text and a press that hides the cell', { ...open, focus: 'textbox New name of guide', expandedValue: ['docs'] })
  await button('Mark tour').click()
  await check('a refused text and a press on a button', { ...open, focus: 'button Mark tour', changes: [['mark', 'tour']] })
  await page.locator('#after').click()
  await check('a refused text and a press outside', { ...open, focus: 'after' })
  await page.getByRole('textbox').click()
  await page.keyboard.type('Manual')
  await press('Enter')
  await check('a corrected text', { ...saved, focus: 'gridcell Manual' })

  await show('grid', { highlightedValue: null, modelValue: 'b' })
  await press('Tab')
  await check('a first visit', { focus: 'gridcell Letter b', highlightedValue: 'b', changes: [['highlightedValue', 'b']] })
  await press('ArrowDown', ' ')
  await check('an arrow and Space', { focus: 'gridcell Letter d', modelValue: 'd' })
  await text('Letter a').click()
  await check('a press', { focus: 'gridcell Letter a', highlightedValue: 'a', modelValue: 'a' })

  for (const name of ['tree-view', 'checkbox-tree']) {
    await show(name, { expandedValues: [], modelValue: [] })
    await change({ expandedValues: ['docs'] })
    await check('the page opens a branch', { focus: 'before', changes: [] })
    await press('Tab')
    await check('a first visit', { focus: 'treeitem Documents', changes: [] })
    await press('ArrowDown', ' ')
    await check('an arrow and Space', { focus: 'treeitem Guide', modelValue: ['guide'], changes: [['modelValue', ['guide']]] })
    await change({ expandedValues: [] })
    await check('the page closes the branch of a person', { focus: 'treeitem Documents', changes: [] })
    await press('ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft')
    await check('arrows open and close a branch', { focus: 'treeitem Documents', expandedValues: [] })
    await text('Music').click()
    await check('a press', { focus: 'treeitem Music', expandedValues: [], modelValue: name === 'tree-view' ? ['music'] : ['guide', 'music'] })
  }

  await show('feed')
  await change({}, { items: ['second', 'third', 'fourth'], start: 1, revision: 1 })
  await check('the page adds an item', { focus: 'before', changes: [] })
  await button('Like third').click()
  await check('a press on a button in an item', { focus: 'button Like third' })
  await press('PageDown')
  await check('the key of a person in an item', { focus: 'article fourth' })
  await button('Earlier').press('Enter')
  await press('Enter')
  await check('one request, and the focus stays at its button', { focus: 'button Earlier', changes: [['request', 'before', 'second']] })
  await change({}, { items: ['first', 'second', 'third', 'fourth'], start: 0, revision: 2, requestGeneration: 1 })
  await check('the answer', { focus: 'button Earlier' })

  await show('tree-select', { modelValue: [] })
  await page.getByRole('combobox').click()
  await press('ArrowDown')
  await page.getByRole('treeitem').filter({ hasText: 'Music' }).hover()
  await page.mouse.down()
  await check('a held press on a row', { focus: 'combobox File', modelValue: [] })
  await page.mouse.up()
  await check('a press on a row', { focus: 'combobox File', modelValue: ['music'] })
  await page.keyboard.type('gui')
  await press('ArrowDown', 'Enter')
  await check('a row found by its name', { focus: 'combobox File', modelValue: ['guide'] })
}

/** Texts among other controls, and slides that turn. The text keeps its keys, and nobody loses their place. */
async function verifyFields(page, { press, button, change, show, check }) {
  const type = (text) => page.keyboard.type(text), outside = page.locator('#after')
  await show('tags-input', { modelValue: ['red', 'green', 'blue'], inputValue: '' })
  await press('Tab')
  await type('yllow')
  await press('ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft')
  await type('e')
  await check('the arrows in a text', { focus: 'textbox Skills', caret: 'ye|llow', modelValue: ['red', 'green', 'blue'] })
  await press('Home', 'ArrowLeft', 'ArrowLeft')
  await check('the arrows at the start of a text', { focus: 'button Remove green', inputValue: 'yellow' })
  await press('Delete')
  await check('Delete on a tag', { focus: 'button Remove blue', modelValue: ['red', 'blue'], inputValue: 'yellow', changes: [['modelValue', ['red', 'blue']]] })
  await press('ArrowRight', 'End')
  await type(',')
  await check('a comma', { focus: 'textbox Skills', caret: '|', modelValue: ['red', 'blue', 'yellow'] })
  await press('ArrowLeft')
  await change({ modelValue: ['red', 'blue'] })
  await check('the page takes the tag of a person', { focus: 'button Remove blue', changes: [] })
  await button('Remove red').click()
  await check('a press on a tag', { focus: 'button Remove blue', modelValue: ['blue'] })
  await change({ inputValue: 'ab' }, { maxTags: 1 })
  await page.getByRole('textbox').click()
  await press('End')
  await type('c')
  await press('Backspace')
  await check('a full list', { focus: 'textbox Skills', caret: 'a|', modelValue: ['blue'] })

  const rewrite = async (text) => { await press('ControlOrMeta+a'); await type(text) }
  await show('editable', { modelValue: 'First' })
  await button('First').click()
  await rewrite('Second')
  await press('Escape')
  await check('Escape', { focus: 'button First', modelValue: 'First', changes: [] })
  await press('Enter')
  await check('Enter on the text that is shown', { focus: 'textbox Title', caret: 'First|' })
  await rewrite('Second')
  await press('Enter')
  await check('Enter in the text', { focus: 'button Second', modelValue: 'Second', changes: [['modelValue', 'Second']] })
  await press(' ')
  await rewrite('Third')
  await outside.click()
  await check('a press outside', { focus: 'after', modelValue: 'Third' })
  await button('Third').click()
  await rewrite('x')
  await press('Enter')
  await check('Enter in a refused text', { focus: 'textbox Title', caret: 'x|', modelValue: 'Third', changes: [] })
  await outside.click()
  await check('a refused text and a press outside', { focus: 'after', modelValue: 'Third' })
  await page.getByRole('textbox').click()
  await button('Cancel editing').click()
  await check('the button that cancels', { focus: 'button Third', modelValue: 'Third', changes: [] })
  await button('Third').click()
  await rewrite('Fourth')
  await button('Save changes').click()
  await check('the button that saves', { focus: 'button Fourth', modelValue: 'Fourth' })
  await press('Enter')
  await change({}, { readonly: true })
  await check('the page ends the edit', { focus: 'button Fourth', changes: [] })

  await show('carousel', { modelValue: 'one' })
  await button('Next slide').click()
  await press('Enter', 'Enter')
  await check('the last slide', { focus: 'button Next slide', modelValue: 'three', changes: [['modelValue', 'two'], ['modelValue', 'three']] })
  await page.getByRole('tab', { name: 'Slide one' }).click()
  await press('ArrowRight')
  await check('the arrows on the dots', { focus: 'tab Slide two', modelValue: 'two' })
  await page.getByRole('textbox', { name: 'Note two' }).click()
  await type('ab')
  await press('ArrowLeft')
  await check('the arrows in a text of a slide', { focus: 'textbox Note two', caret: 'a|b', modelValue: 'two' })
  await page.locator('#before').focus()
  await page.getByText('Photo two').hover()
  await change({ modelValue: 'one' }, { autoplay: { delayMs: 150 } })
  await page.waitForTimeout(500)
  await check('a pointer over a slide', { modelValue: 'one', changes: [] })
  await outside.hover()
  await page.waitForFunction(() => window.opusControls.state().modelValue === 'two', null, { timeout: 2000 }).catch(() => {})
  await page.getByRole('textbox', { name: 'Note two' }).focus()
  await page.waitForTimeout(500)
  await check('the focus in a slide', { focus: 'textbox Note two', modelValue: 'two' })
}
