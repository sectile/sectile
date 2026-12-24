// Submits Opus controls empty and with typed text: the message comes from the application, never from the browser, and a value
// that was just typed is sent.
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
/** What a person types into each input, and what the form then sends. */
const TYPED = {
  'tel': [['010 1234 5678'], ['01012345678']],
  'number': [['12'], ['12']],
  'quantity': [['12'], ['12']],
  'spin': [['12'], ['12']],
  'color': [['#112233'], ['#112233']],
  'date': [['2026-01-02'], ['2026. 01. 02.']],
  'time': [['09:30'], ['오전 09:30']],
  'date-time': [['2026-01-02 09:30'], ['2026. 01. 02. 오전 09:30']],
  'date-range': [['2026-01-02', '2026-01-05'], ['2026. 01. 02.', '2026. 01. 05.']],
  'time-range': [['09:30', '10:30'], ['오전 09:30', '오전 10:30']],
  'date-time-range': [['2026-01-02', '09:30', '2026-01-05', '10:30'], ['2026. 01. 02.', '오전 09:30', '2026. 01. 05.', '오전 10:30']],
}
const KOREAN = /[가-힣]/

export function verifyOpusForm(browser, aliases) {
  return withOpusFixture(aliases, async (url) => {
    // The first load prepares the dependencies, which can reload the page.
    const first = await openForm(browser, url)
    const { controls, typed } = await first.evaluate(() => ({ controls: window.opusForm.controls, typed: window.opusForm.typed }))
    await first.close()
    assert.deepEqual(typed, Object.keys(TYPED))
    const problems = (await Promise.all([
      onPage(browser, url, page => verifyFields(page, controls)),
      onPage(browser, url, verifyBubbles),
      onPage(browser, url, page => verifyTyped(page, false)),
      onPage(browser, url, page => verifyTyped(page, true)),
    ])).flat()
    assert.deepEqual(problems, [])
    return [{ id: 'opus-form', controls: controls.length, bubbles: Object.keys(FILLS).length, typed: typed.length, result: 'passed' }]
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

/** A form that submits while a text is still being typed sends its value once, and a text the control refuses keeps the form. */
async function verifyTyped(page, plain) {
  const problems = []
  const enter = async (name, owned, texts) => {
    await page.evaluate(([control, ...options]) => window.opusForm.mountTyped(control, ...options), [name, plain, owned])
    for (const [index, text] of texts.entries()) {
      if (index > 0) await page.keyboard.press('Tab')
      await page.keyboard.press('ControlOrMeta+A')
      await page.keyboard.type(text)
    }
    await page.evaluate(() => window.opusForm.submit())
    return page.evaluate(() => new Promise(resolve => setTimeout(() => resolve(window.opusForm.read()), 50)))
  }
  for (const [name, [texts, values]] of Object.entries(TYPED)) {
    for (const owned of [false, true]) {
      const state = await enter(name, owned, texts)
      if (state.submits !== 1 || JSON.stringify(state.sent) !== JSON.stringify(values)) problems.push(`${name} just typed, plain ${plain}, owned ${owned}: ${JSON.stringify(state)}`)
    }
    const refused = await enter(name, false, [...texts.slice(0, -1), 'zz'])
    if (!KOREAN.test(plain ? refused.native : refused.shown) || !refused.focused || refused.submits > 0) problems.push(`${name} with a refused text, plain ${plain}: ${JSON.stringify(refused)}`)
  }
  return problems
}
