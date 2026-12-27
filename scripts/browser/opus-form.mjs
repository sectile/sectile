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
  'price': [['₩12,000'], ['12000']],
  'weight': [['1.200,5'], ['1200.5']],
  'spin': [['12'], ['12']],
  'color': [['#112233'], ['#112233']],
  'date': [['2026-01-02'], ['2026-01-02']],
  'time': [['09:30'], ['09:30']],
  'date-time': [['2026-01-02 09:30'], ['2026-01-02T09:30']],
  'date-range': [['2026-01-02', '2026-01-05'], ['2026-01-02', '2026-01-05']],
  'time-range': [['09:30', '10:30'], ['09:30', '10:30']],
  'date-time-range': [['2026-01-02', '09:30', '2026-01-05', '10:30'], ['2026-01-02', '09:30', '2026-01-05', '10:30']],
}
const KOREAN = /[가-힣]/
/** Controls whose empty state has no text in the place of a value. */
const HINTLESS = [
  'checkbox', 'switch', 'radio-group', 'radio-group-segmented', 'rating', 'listbox', 'listbox-multiple', 'checkbox-group', 'checkbox-tree', 'transfer', 'file-card', 'time-list',
  'calendar', 'calendar-weeks', 'calendar-months', 'range-calendar', 'range-calendar-weeks', 'range-calendar-years', 'native',
]

export function verifyOpusForm(browser, aliases) {
  return withOpusFixture(aliases, async (url) => {
    // The first load prepares the dependencies, which can reload the page.
    const first = await openForm(browser, url)
    await first.waitForLoadState('networkidle')
    const { controls, refusable, fields, typed } = await first.evaluate(() => {
      const { controls, refusable, fields, typed } = window.opusForm
      return { controls, refusable, fields, typed }
    })
    await first.close()
    assert.deepEqual(typed, Object.keys(TYPED))
    const problems = (await Promise.all([
      onPage(browser, url, page => verifyFields(page, controls)),
      onPage(browser, url, async page => [
        ...await verifyRefused(page, refusable), ...await verifyRefused(page, fields, { variant: 'soft' }), ...await verifyLooks(page, fields),
        ...await verifyText(page, refusable), ...await verifyHints(page, controls, 'en-US'), ...await verifyHints(page, controls, 'ko-KR'),
      ]),
      onPage(browser, url, async page => [...await verifyBubbles(page), ...await verifyNumbers(page)]),
      onPage(browser, url, page => verifyTyped(page, false)),
      onPage(browser, url, page => verifyTyped(page, true)),
    ])).flat()
    assert.deepEqual(problems, [])
    return [{ id: 'opus-form', controls: controls.length, refused: refusable.length, bubbles: Object.keys(FILLS).length, typed: typed.length, result: 'passed' }]
  })
}

async function openForm(browser, url) {
  const page = await browser.newPage({ locale: 'en-US' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${url}/form`)
  await page.waitForFunction(() => window.opusForm !== undefined, null, { timeout: 20000 })
    .catch(() => { throw new Error(`Opus form fixture did not load: ${errors.join('; ')}`) })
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

/** Every control with a problem shows a line in the danger color, and tells it where the focus is. */
async function verifyRefused(page, names, look) {
  const problems = []
  for (const name of names) {
    const { before, after, told } = await page.evaluate(([control, props]) => window.opusForm.refused(control, props), [name, look])
    if (before.length > 0) problems.push(`${name} has the line of a refusal without a problem: ${before.join(', ')}`)
    if (after.length === 0) problems.push(`${name} shows no line although its value is refused`)
    if (!told) problems.push(`${name} does not tell that its value is refused where the focus is`)
  }
  return problems
}

/** Every field has a line as an outline, and is filled without one as `soft`. */
async function verifyLooks(page, fields) {
  const problems = []
  for (const name of fields) {
    const [outline, soft] = await page.evaluate(async field => [await window.opusForm.look(field, 'outline'), await window.opusForm.look(field, 'soft')], name)
    if (outline.lined === 0 || outline.filled > 0 || soft.lined > 0 || soft.filled === 0) problems.push(`${name} looks as an outline like ${JSON.stringify(outline)} and soft like ${JSON.stringify(soft)}`)
  }
  return problems
}

/** The texts of every control and of the field around it have the font and the weights of the theme. */
async function verifyText(page, names) {
  const problems = []
  for (const name of names) {
    for (const text of await page.evaluate(control => window.opusForm.foreignText(control), name)) problems.push(`${name} in a FormField has ${text}`)
  }
  return problems
}

/** The hint of every empty control has one color, and its place is wide enough for it at every size. */
async function verifyHints(page, names, locale) {
  const problems = [], none = new Set(names)
  await page.setViewportSize({ width: 1280, height: 720 })
  for (const name of names.filter(name => name !== 'native')) {
    for (const size of ['xs', 'sm', 'md', 'lg', 'xl']) {
      for (const { text, colored, cut } of await page.evaluate(options => window.opusForm.hints(...options), [name, locale, size])) {
        none.delete(name)
        if (!colored) problems.push(`${name} in ${locale} colors its hint ${text} on its own`)
        if (cut > 0.5) problems.push(`${name} in ${locale} at ${size} cuts ${cut.toFixed(1)}px from its hint ${text}`)
      }
    }
  }
  if ([...none].sort().join() !== [...HINTLESS].sort().join()) problems.push(`Controls without a hint: ${[...none].join(', ')}`)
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

/** Where the browser puts the caret by the text under the pointer, and what a form sends, for numbers that show in a format. */
async function verifyNumbers(page) {
  const problems = [], price = page.getByLabel('Price 1')
  const check = (what, actual, expected) => {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) problems.push(`${what}: ${JSON.stringify(actual)} instead of ${JSON.stringify(expected)}`)
  }
  const texts = () => page.evaluate(() => [...document.querySelectorAll('form input:not([type="hidden"])')].map(input => input.value))
  const active = () => page.evaluate(() => { const { value, selectionStart, selectionEnd } = document.activeElement; return [value, selectionStart, selectionEnd] })
  const events = () => page.evaluate(() => window.opusForm.events.splice(0))
  /** Where the text of the first price has this many characters before it. */
  const place = count => price.evaluate((input, count) => {
    const style = getComputedStyle(input), box = input.getBoundingClientRect(), text = document.body.appendChild(document.createElement('span'))
    for (const name of ['font', 'fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric', 'letterSpacing']) text.style[name] = style[name]
    text.textContent = input.value.slice(0, count)
    const { width } = text.getBoundingClientRect()
    text.remove()
    return { x: box.left + Number.parseFloat(style.paddingLeft) + width, y: box.top + box.height / 2 }
  }, count)
  const leave = () => page.getByRole('button', { name: 'Before' }).focus()
  const rest = ['₩1,234,567', '₩1,000', '1.234,50', '₩5,000']

  await page.evaluate(() => window.opusForm.mountNumbers())
  check('at rest', await texts(), rest)
  for (const [count, digits] of [[6, 4], [3, 1], [10, 7]]) {
    const { x, y } = await place(count)
    await page.mouse.click(x, y)
    check(`a press after ${count} characters`, await active(), ['1234567', digits, digits])
    await leave()
  }
  const from = await place(3), to = await place(8)
  await page.mouse.move(from.x, from.y); await page.mouse.down()
  check('while the press lasts', (await active())[0], '₩1,234,567')
  await page.mouse.move(to.x, to.y, { steps: 4 }); await page.mouse.up()
  check('a selection by the pointer', await active(), ['1234567', 1, 5])
  await leave()
  await page.mouse.dblclick(from.x, from.y)
  check('a double press', await active(), ['1234567', 0, 7])
  await leave()
  await page.keyboard.press('Tab')
  check('the Tab key', await active(), ['1234567', 0, 7])
  check('one field in use', await texts(), ['1234567', ...rest.slice(1)])
  await page.keyboard.press('End'); await page.keyboard.press('ArrowLeft'); await leave()
  await price.focus()
  check('a return to the field', await active(), ['1234567', 6, 6])
  await page.getByLabel('Fixed').focus()
  check('a field that is only read', await texts(), rest)
  check('without an edit', await events(), [])

  await price.focus(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.type('25'); await leave()
  check('an edit', [await events(), (await texts())[0]], [['input 2', 'input 25', 'change 25', 'value 25'], '₩25'])
  check('the entries of the form', await page.evaluate(() => [...new FormData(document.querySelector('form'))].map(entry => entry.join())),
    ['price,25', 'price,1000', 'weight,1234.5', 'fixed,5000'])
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
