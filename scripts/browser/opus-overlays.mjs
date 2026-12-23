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

export async function verifyOpusOverlays(browser, aliases, update) {
  const server = spawn(process.execPath, ['packages/opus/scripts/serve-browser-verification.mjs'], {
    env: { ...process.env, SECTILE_BROWSER_PORT: '0', SECTILE_BROWSER_ALIASES: JSON.stringify(aliases) }, stdio: ['ignore', 'pipe', 'pipe'],
  })
  // Tall enough that popups reach their own size limits instead of the font-dependent space around the trigger.
  const context = await browser.newContext({ viewport: { width: 1000, height: 1400 }, colorScheme: 'light', reducedMotion: 'no-preference' })
  try {
    const url = await ready(server)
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
    for (const hover of ['tooltip', 'popover', 'shared-tooltip']) await verifyHoverPath(page, url, hover)
    assert.deepEqual(errors, [])
    if (update) writeFileSync(RECORD, `${JSON.stringify(record, null, 2)}\n`)
    else assert.deepEqual(record, JSON.parse(readFileSync(RECORD, 'utf8')), 'Opus overlay styles differ from the record')
    return { id: 'opus-overlay-styles', families: families.length, recorded: update }
  } finally {
    await context.close()
    server.kill('SIGTERM')
  }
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

/** A pointer that stops between trigger and surface, on the way there and back, keeps the overlay open; leaving closes it. */
async function verifyHoverPath(page, url, hover) {
  await page.mouse.move(0, 0)
  await page.goto(`${url}/?hover=${hover}`)
  const trigger = page.locator('#subject button').first(), surface = page.locator('[data-scope][data-part="content"]')
  await trigger.hover()
  await page.locator('[data-scope][data-part="content"][data-state="open"]').waitFor({ timeout: 5000 })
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
      record[`${name}#${index}`] = {
        onTop: hit !== null && element.contains(hit),
        ...Object.fromEntries(properties.map(property => [property, style.getPropertyValue(property)])),
      }
    }
    return record
  })
}
