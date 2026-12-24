// Submits every required Opus control empty: the text comes from the messages of the application, never from the browser.
import assert from 'node:assert/strict'
import { withOpusFixture } from './opus-overlays.mjs'

/** How a person fills the controls whose empty value makes the browser open a bubble, by key as the bubble can cover them. */
const FILLS = {
  'text': page => page.keyboard.type('a'),
  'number': page => page.keyboard.type('12\t'),
  'checkbox': page => page.locator('[role="checkbox"]').press(' '),
  'radio-group': page => page.locator('[role="radio"]').first().press(' '),
  'listbox': page => page.locator('[role="listbox"]').press('Enter'),
  'date': page => page.keyboard.type('2026-01-02\t'),
}
const KOREAN = /[가-힣]/

export function verifyOpusForm(browser, aliases) {
  return withOpusFixture(aliases, async (url) => {
    // The first load prepares the dependencies, which can reload the page.
    const first = await openForm(browser, url)
    const controls = await first.evaluate(() => window.opusForm.controls)
    await first.close()
    const problems = (await Promise.all([
      onPage(browser, url, page => verifyFields(page, controls)),
      onPage(browser, url, verifyBubbles),
    ])).flat()
    assert.deepEqual(problems, [])
    return [{ id: 'opus-form', controls: controls.length, bubbles: Object.keys(FILLS).length, result: 'passed' }]
  })
}

async function openForm(browser, url) {
  const page = await browser.newPage({ locale: 'en-US' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${url}/form`)
  await page.waitForFunction(() => window.opusForm !== undefined, null, { timeout: 20000 })
    .catch(() => { throw new Error(`Opus form fixture did not load: ${errors.join('; ')}`) })
  await page.waitForLoadState('networkidle')
  return page
}

async function onPage(browser, url, run) {
  const page = await openForm(browser, url)
  const problems = []
  page.on('pageerror', error => problems.push(error.message))
  try { return [...await run(page), ...problems] }
  finally { await page.close() }
}

const submit = page => page.locator('button:not([type="button"])', { hasText: 'Submit' }).click()
const read = page => page.evaluate(() => window.opusForm.read())

/** The FormField of each control shows the text, the control takes focus, and nothing is sent. */
async function verifyFields(page, controls) {
  const problems = []
  for (const name of controls) {
    await page.evaluate(control => window.opusForm.mount(control, false), name)
    await submit(page)
    const state = await page.waitForFunction(() => window.opusForm.read().shown && window.opusForm.read(), null, { timeout: 2000 })
      .then(handle => handle.jsonValue(), () => read(page))
    if (!KOREAN.test(state.shown) || !state.focused || state.submits > 0) problems.push(`${name} in a FormField: ${JSON.stringify(state)}`)
  }
  return problems
}

/** Without a FormField the browser shows the text, and a value sends the form. */
async function verifyBubbles(page) {
  const problems = []
  for (const [name, fill] of Object.entries(FILLS)) {
    await page.evaluate(control => window.opusForm.mount(control, true), name)
    await submit(page)
    const refused = await read(page)
    if (!KOREAN.test(refused.native) || !refused.focused || refused.submits > 0) problems.push(`${name} in a plain form: ${JSON.stringify(refused)}`)
    await fill(page)
    await submit(page)
    const sent = await read(page)
    if (sent.submits !== 1) problems.push(`${name} with a value: ${JSON.stringify(sent)}`)
  }
  return problems
}
