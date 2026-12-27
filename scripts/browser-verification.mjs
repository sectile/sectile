// Dedicated browser/OS process lifetime; fixtures remain Vue-package owned.
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { basename, resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import { chromium, firefox, webkit } from 'playwright'
import { publishedPackageDirectories } from './lib/published-packages.mjs'
import { validateTarballEntries } from './lib/packed-package-contract.mjs'

const nativeIME = process.argv.includes('--macos-ime')
const shardArgument = process.argv.find(argument => argument.startsWith('--shard='))
const tarballArgument = process.argv.find(argument => argument.startsWith('--tarball-directory='))
const engineArgument = process.argv.find(argument => argument.startsWith('--engine='))
const engine = engineArgument?.slice('--engine='.length) ?? 'chromium'
const engines = { chromium, firefox, webkit }
assert.ok((Object.hasOwn(engines, engine) || engine === 'safari') && (!nativeIME || engine === 'chromium'), 'invalid browser verification engine')
const browserType = engines[engine]
assert.deepEqual(process.argv.slice(2).filter(argument => argument !== '--macos-ime' && argument !== shardArgument && argument !== tarballArgument && argument !== engineArgument && argument !== '--record-opus'), [], 'unexpected browser verification argument')
const recordOpus = process.argv.includes('--record-opus')
assert.notEqual(tarballArgument?.slice('--tarball-directory='.length), '', 'tarball directory must not be empty')
const tarballDirectory = resolve(tarballArgument?.slice('--tarball-directory='.length) ?? '.tasks/verification/publication-packs')
const shard = shardArgument?.slice('--shard='.length).split('/').map(Number) ?? [1,1]
assert.ok(shard.length === 2 && shard.every(Number.isSafeInteger) && shard[0] >= 1 && shard[0] <= shard[1] && shard[1] <= 4, 'invalid browser shard')
if (nativeIME) assert.equal(process.platform, 'darwin', 'native macOS IME verification requires macOS')
if (engine === 'safari') assert.equal(process.platform, 'darwin', 'Safari verification requires macOS')
const output = '.tasks/browser'; mkdirSync(output, { recursive: true })
const report = { sha: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), engine, nativeIME, status: 'running', results: [] }
// Root owns artifact composition. The package server receives explicit aliases;
// it never reads sibling packages or reaches upwards for workspace policy.
const packedRoot = resolve(output, 'packages')
rmSync(packedRoot, { recursive: true, force: true })
const aliases = []
report.artifacts = []
for (const name of publishedPackageDirectories) {
  const manifest = JSON.parse(readFileSync(`packages/${name}/package.json`, 'utf8'))
  const tarball = join(tarballDirectory, `sectile-${name}-${manifest.version}.tgz`)
  // Preparation owns complete package admission. Recheck extraction safety,
  // then load the bytes once instead of repeating its full verification.
  validateTarballEntries(execFileSync('tar', ['-tzf', tarball], { encoding: 'utf8' }).trim().split('\n'))
  const directory = join(packedRoot, name); mkdirSync(directory, { recursive: true })
  execFileSync('tar', ['-xzf', tarball, '-C', directory])
  const packed = JSON.parse(readFileSync(join(directory, 'package/package.json'), 'utf8'))
  assert.equal(packed.name, manifest.name); assert.equal(packed.version, manifest.version)
  for (const [subpath, entry] of Object.entries(packed.exports)) {
    const target = typeof entry === 'string' ? entry : entry.import ?? entry.default
    if (typeof target !== 'string' || !/\.(?:js|css)$/u.test(target)) continue
    aliases.push({ find: packed.name + (subpath === '.' ? '' : subpath.slice(1)), replacement: resolve(directory, 'package', target) })
  }
  report.artifacts.push({ name: packed.name, version: packed.version, sha256: createHash('sha256').update(readFileSync(tarball)).digest('hex') })
}
aliases.sort((a,b) => b.find.length - a.find.length)
const server = spawn(process.execPath, ['packages/vue/scripts/serve-browser-verification.mjs'], {
  env: { ...process.env, SECTILE_BROWSER_PORT: '0', SECTILE_BROWSER_ALIASES: JSON.stringify(aliases) }, stdio: ['ignore', 'pipe', 'pipe'],
})
let browser, context, page, source, inputProcess, nativeSource
const swift = '.tasks/browser/input-source'
const nativeKeys = codes => {
  assert.ok(codes.every(code => Number.isInteger(code) && code >= 0 && code < 128))
  execFileSync(swift, ['--type', ...codes.map(String)], { timeout: 10000 })
}
const typeNative = codes => new Promise((resolve, reject) => {
  assert.ok(codes.every(code => Number.isInteger(code) && code >= 0 && code < 128))
  const child = inputProcess = spawn(swift, ['--type', ...codes.map(String)], { stdio: ['ignore', 'ignore', 'pipe'] })
  let errors = ''
  child.stderr.on('data', data => { errors = (errors + data).slice(-4000) })
  const timer = setTimeout(() => { child.kill('SIGTERM'); reject(new Error('native typing timeout')) }, 10000)
  child.once('error', error => { clearTimeout(timer); reject(error) })
  child.once('exit', code => {
    clearTimeout(timer); if (inputProcess === child) inputProcess = undefined
    if (code === 0) resolve(); else reject(new Error(`native typing failed: ${code}: ${errors}`))
  })
})
function waitForServer() {
  return new Promise((resolve, reject) => {
    let log = ''
    const timer = setTimeout(() => reject(new Error(`browser server readiness timeout: ${log}`)), 20000)
    server.once('exit', code => { clearTimeout(timer); reject(new Error(`browser server exited: ${code}: ${log}`)) })
    server.stderr.on('data', chunk => { log = (log + chunk).slice(-4000) })
    server.stdout.on('data', chunk => {
      log = (log + chunk).slice(-4000)
      const match = /browser verification ready: (http:\/\/127\.0\.0\.1:\d+)\//u.exec(log)
      if (match) { clearTimeout(timer); resolve(match[1]) }
    })
  })
}

async function runPlaywright(url) {
  browser = await browserType.launch({ headless: !nativeIME, ...(engine === 'chromium' && process.env['SECTILE_CHROMIUM_PATH'] ? { executablePath: process.env['SECTILE_CHROMIUM_PATH'] } : {}) })
  context = await browser.newContext()
  await context.tracing.start({ screenshots: true, snapshots: true })
  page = await context.newPage()
  const warnings = [], errors = []
  const observePage = target => {
    target.on('console', message => { if (/Blocked aria-hidden/u.test(message.text())) warnings.push(message.text()) })
    target.on('pageerror', error => errors.push(error.message))
  }
  observePage(page)
  await page.goto(`${url}/interactions`)
  await page.waitForFunction(() => window.sectileProbe !== undefined)
  const catalog = await page.evaluate(() => window.sectileProbe.inputFamilies)
  const selected = catalog.filter((_, index) => index % shard[1] === shard[0] - 1)
  const fields = nativeIME ? ['native','native-textarea', ...selected.filter(id => id !== 'native' && id !== 'native-textarea')]
    : engine === 'chromium' ? selected : []
  report.shard = shard; report.families = selected
  for (const id of fields) {
    if(id !== 'pin') {
      await page.evaluate(id=>window.sectileProbe.reference(id),id)
      await page.locator('#native-reference').focus();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.type('abc')
      await page.keyboard.press('ControlOrMeta+z')
    }
    const nativeUndo = id === 'pin' ? undefined : await page.locator('#native-reference').inputValue()
    if(id !== 'pin') await page.evaluate(()=>document.querySelector('#native-reference').remove())
    await page.evaluate(id => window.sectileProbe.field(id), id)
    const initial = await page.locator(`#${id}`).inputValue()
    if (id === 'pin') {
      // A filled cell takes a typed character at a collapsed caret on either side of its own and moves on.
      await page.locator('#pin').focus(); await page.keyboard.type('1234')
      for (const [cell, caret, key] of [['#pin', 1, '9'], ['#pin-1', 0, '8']]) {
        await page.locator(cell).focus(); await page.locator(cell).evaluate((input, at) => input.setSelectionRange(at, at), caret)
        await page.keyboard.press(key)
      }
      await page.waitForFunction(() => window.sectileProbe.nativeState().value === '9834' && document.activeElement?.id === 'pin-2')
      report.results.push({ id, history: 'specialized per-cell admission; checked through native composition', replace: 'passed' }); continue
    }
    await page.locator(`#${id}`).focus(); await page.keyboard.press('ControlOrMeta+a')
    await page.evaluate(() => { window.sectileProbe.valueWrites.length = 0 })
    await page.keyboard.type('abc')
    if (/^(date|time|datetime)-(start|end)$/u.test(id))
      assert.equal((await page.evaluate(() => window.sectileProbe.nativeState())).rangeDraft, 'abc', `${id}: native range owner did not observe the edit`)
    if (id === 'picker') assert.equal(await page.locator('#picker').getAttribute('placeholder'), 'YYYY-MM-DD', 'picker field binding was not initialized')
    assert.deepEqual(await page.evaluate(() => window.sectileProbe.valueWrites), [], `${id}: accepted native edit caused a value/selection projection`)
    await page.keyboard.press('ControlOrMeta+z')
    const undone = await page.locator(`#${id}`).inputValue()
    assert.equal(undone, nativeUndo ?? initial, `${id}: native undo; writes=${JSON.stringify(await page.evaluate(()=>window.sectileProbe.valueWrites.slice(-12)))}`)
    await page.keyboard.press('ControlOrMeta+Shift+z')
    assert.equal(await page.locator(`#${id}`).inputValue(), 'abc', `${id}: native redo`)
    report.results.push({ id, undoRedo: 'passed' })
  }
  if (!nativeIME) {
    await page.evaluate(() => window.sectileProbe.navigationMenu())
    const item = (target, id) => target.locator('[data-navigation-probe="' + id + '"]')
    const expectNavigation = async (target, focused, expanded) => {
      assert.deepEqual(await target.evaluate(() => window.sectileProbe.navigationMenuState()), {
        focused, expanded, highlighted: [focused],
      })
    }
    const navigate = async (key, focused) => {
      await page.keyboard.press(key)
      await page.waitForFunction(id => document.activeElement?.getAttribute('data-navigation-probe') === id, focused)
    }
    await item(page, 'docs').click()
    await item(page, 'guide').waitFor({ state: 'visible' })
    await expectNavigation(page, 'docs', ['docs'])
    await navigate('Enter', 'guide')
    await expectNavigation(page, 'guide', ['docs'])

    await item(page, 'more').click()
    await item(page, 'api').waitFor({ state: 'visible' })
    await expectNavigation(page, 'more', ['docs', 'more'])
    await navigate('ArrowRight', 'api')
    await expectNavigation(page, 'api', ['docs', 'more'])
    await navigate('Escape', 'more')
    await item(page, 'api').waitFor({ state: 'hidden' })
    await expectNavigation(page, 'more', ['docs'])
    await navigate('Escape', 'docs')
    await item(page, 'guide').waitFor({ state: 'hidden' })
    await expectNavigation(page, 'docs', [])

    await item(page, 'docs').click()
    await item(page, 'docs').click()
    await item(page, 'guide').waitFor({ state: 'hidden' })
    await expectNavigation(page, 'docs', [])
    await item(page, 'unavailable').click({ force: true })
    assert.equal(await item(page, 'unavailable').getAttribute('aria-expanded'), 'false')
    assert.equal(await item(page, 'blocked').isVisible(), false)

    await item(page, 'docs').focus()
    await navigate('ArrowDown', 'guide')
    await expectNavigation(page, 'guide', ['docs'])
    await item(page, 'guide').click()
    await page.waitForURL(/#navigation-guide$/u)
    await item(page, 'guide').waitFor({ state: 'hidden' })
    report.results.push({ id: 'navigation-submenu-mouse-and-keyboard', result: 'passed' })

    if (engine === 'chromium') {
      const touchContext = await browser.newContext({ hasTouch: true })
      try {
        const touch = await touchContext.newPage()
        observePage(touch)
        await touch.goto(new URL('/interactions', url).href)
        await touch.waitForFunction(() => window.sectileProbe !== undefined)
        await touch.evaluate(() => window.sectileProbe.navigationMenu())
        await item(touch, 'docs').tap()
        await item(touch, 'guide').waitFor({ state: 'visible' })
        await expectNavigation(touch, 'docs', ['docs'])
        await item(touch, 'more').tap()
        await item(touch, 'api').waitFor({ state: 'visible' })
        await expectNavigation(touch, 'more', ['docs', 'more'])
        report.results.push({ id: 'navigation-submenu-touch', result: 'passed' })
      } finally { await touchContext.close() }
    }

    await page.evaluate(() => window.sectileProbe.rendersInHandlers())
    const focusedID = id => page.waitForFunction(expected => document.activeElement?.id === expected, id, { timeout: 5_000 })
      .catch(async () => assert.fail(`focus is on ${await page.evaluate(() => document.activeElement?.id)} instead of ${id}`))
    await page.locator('#tool-a').focus()
    for (const id of ['tool-b', 'tool-c']) { await page.keyboard.press('ArrowRight'); await focusedID(id) }
    await page.locator('#rendered-spin').focus(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('57')
    assert.equal(await page.locator('#rendered-spin').inputValue(), '57', 'typed text survives the render of its own input event')
    await page.keyboard.press('Enter')
    assert.equal(await page.locator('#rendered-spin').getAttribute('aria-valuenow'), '57')
    const track = await page.locator('#rendered-track').boundingBox()
    await page.mouse.move(track.x + 20, track.y + 10); await page.mouse.down()
    for (const x of [60, 100, 140]) await page.mouse.move(track.x + x, track.y + 10)
    await page.mouse.up()
    assert.equal(await page.locator('#rendered-thumb').getAttribute('aria-valuenow'), '70', 'a drag survives the renders of its own moves')
    const actions = page.getByRole('button', { name: 'Actions' })
    await actions.focus(); await page.keyboard.press('ArrowDown')
    await focusedID('action-x')
    await page.keyboard.press('Escape'); await focusedID(await actions.getAttribute('id'))
    report.results.push({ id: 'renders-in-handlers', result: 'passed' })

    await page.evaluate(() => window.sectileProbe.treeSelectLabel())
    const treeInput = page.getByRole('combobox', { name: 'Tree' })
    const treeValue = page.locator('#tree-value')
    assert.equal(await treeValue.textContent(), 'Oak')
    assert.equal(await treeValue.isVisible(), true)
    assert.equal(await treeInput.getAttribute('aria-describedby'), 'tree-help tree-value')
    await treeInput.focus()
    assert.equal(await treeValue.isVisible(), false)
    await treeInput.press('End')
    await treeInput.press('ArrowDown')
    await page.getByRole('treeitem', { name: 'Birch' }).click()
    assert.equal(await treeValue.isVisible(), true)
    assert.equal(await treeValue.textContent(), 'Birch')
    assert.deepEqual(await treeInput.evaluate(element => [element.value, element.selectionStart, element.ownerDocument.activeElement === element]), ['o', 1, true])
    await treeInput.press('ArrowDown')
    assert.equal(await treeValue.isVisible(), false)
    await treeInput.fill('bir')
    assert.equal(await treeInput.inputValue(), 'bir')
    await treeInput.fill('')
    await treeInput.press('Escape')
    assert.equal(await treeValue.isVisible(), true)
    assert.equal(await treeValue.textContent(), 'Birch')
    assert.equal(await treeInput.evaluate(element => new FormData(element.closest('form')).get('tree')), 'birch')
    await page.evaluate(() => window.sectileProbe.treeSelectLabel(true))
    await treeInput.press('ArrowDown')
    await page.getByRole('treeitem', { name: 'Birch' }).click()
    assert.equal(await treeInput.getAttribute('aria-expanded'), 'true')
    assert.equal(await treeValue.isVisible(), false)
    assert.equal(await treeValue.textContent(), 'Oak')
    report.results.push({ id: 'tree-select-idle-selection-label', result: 'passed' })

    await page.evaluate(() => window.sectileProbe.remoteGroupSelection())
    const group = page.getByRole('checkbox', { name: 'Remote group' })
    assert.equal(await group.getAttribute('aria-checked'), 'mixed')
    await group.click()
    assert.equal(await group.getAttribute('aria-busy'), 'true')
    assert.equal(await group.isDisabled(), true)
    await page.evaluate(() => window.sectileProbe.remoteGroup.membership(2))
    assert.equal(await group.getAttribute('data-state'), 'unavailable')
    assert.deepEqual((await page.evaluate(() => window.sectileProbe.remoteGroup.reply(0, ['b']))).selected, ['a', 'outside'])
    await page.evaluate(() => window.sectileProbe.remoteGroup.refresh())
    await group.click()
    assert.equal((await page.evaluate(() => window.sectileProbe.remoteGroup.reply(1, null))).error, 'group-selection-failed')
    assert.equal(await group.isDisabled(), false)
    await group.click()
    assert.deepEqual((await page.evaluate(() => window.sectileProbe.remoteGroup.reply(2, ['b']))).selected, ['a', 'outside', 'b'])
    await page.evaluate(() => window.sectileProbe.remoteGroup.refresh())
    assert.equal(await group.isChecked(), true)
    await group.click()
    assert.deepEqual((await page.evaluate(() => window.sectileProbe.remoteGroup.reply(3, ['a', 'b']))).selected, ['outside'])
    report.results.push({ id: 'remote-group-selection', result: 'passed' })

    await page.evaluate(() => window.sectileProbe.field('date'))
    const input = page.locator('#date')
    await input.fill('2026-08-22')
    await input.press('Enter')
    await input.focus()
    await input.press('End')
    for (let i = 0; i < 4; i++) await input.press('ArrowLeft')
    await input.press('1')
    assert.equal(await input.inputValue(), '2026-1-22')
    assert.equal(await input.evaluate(element => element.selectionStart), 6)
    await input.press('0')
    await input.press('Enter')
    assert.equal(await input.inputValue(), '2026-10-22')

    await input.fill('2026-08-22')
    await input.press('Enter')
    await input.press('End')
    for (let i = 0; i < 4; i++) await input.press('ArrowLeft')
    await input.press('ArrowUp')
    assert.equal(await input.inputValue(), '2026-09-22')
    for (let i = 0; i < 3; i++) await input.press('ArrowRight')
    await input.press('1')
    assert.equal(await input.inputValue(), '2026-09-1')
    await input.press('9')
    await input.press('Enter')
    assert.equal(await input.inputValue(), '2026-09-19')
    assert.notEqual(await input.getAttribute('aria-invalid'), 'true')
    report.results.push({ id: 'date-segment-keyboard', result: 'passed' })

    for (const direction of ['forward', 'backward']) {
      await page.evaluate(() => window.sectileProbe.dateClipboard())
      await input.fill('2026-08-22'); await input.press('Enter')
      await page.locator('#clipboard-source').selectText()
      await page.keyboard.press('ControlOrMeta+c')
      await input.focus()
      await input.evaluate((element, direction) => element.setSelectionRange(8, 10, direction), direction)
      await page.keyboard.press('ControlOrMeta+v')
      assert.equal(await input.inputValue(), '2026-08-19')
      await page.keyboard.press('x')
      assert.equal(await input.inputValue(), '2026-08-19')
      assert.deepEqual(await page.evaluate(() => window.sectileProbe.dateClipboardEvents), [
        { type: 'paste', trusted: true, text: '19' }, { type: 'rejection', trusted: true, prevented: true },
      ])
      await page.keyboard.press('ControlOrMeta+z')
      assert.equal(await input.inputValue(), '2026-08-22')
      await page.keyboard.press('ControlOrMeta+Shift+z')
      assert.equal(await input.inputValue(), '2026-08-19')
    }
    report.results.push({ id: 'date-segment-clipboard-and-undo', result: 'passed' })

    await page.evaluate(() => window.sectileProbe.timePickerPrecision())
    const timePrecision = page.locator('#time-precision')
    assert.equal(await timePrecision.inputValue(), '09:30:01.125')
    assert.deepEqual(await page.evaluate(() => window.sectileProbe.timePrecision('minute')), ['time-field-format-precision-loss'])
    assert.equal(await timePrecision.evaluate(element => element === window.sectileProbe.timePrecisionInput), true)
    assert.equal(await timePrecision.inputValue(), '09:30:01.125')
    await page.evaluate(async () => { await window.sectileProbe.timePrecision('millisecond'); await window.sectileProbe.timePickerChoice() })
    assert.equal(await timePrecision.inputValue(), '09:45:01.125')
    report.results.push({ id: 'time-picker-precision-recovery', result: 'passed' })

    await page.evaluate(() => window.sectileProbe.dateTimeRangeChoices(true))
    await page.getByRole('button', { name: 'Choose date and times' }).click()
    for (const [endpoint, minute] of [['Start', '15'], ['End', '45']]) {
      await page.getByRole('group', { name: `${endpoint} choices` }).getByRole('listbox', { name: 'Minutes' })
        .getByRole('option', { name: minute, exact: true }).click()
      assert.equal(await page.getByRole('textbox', { name: `${endpoint} input` }).inputValue(), `00·${minute}`)
    }
    assert.deepEqual(await page.evaluate(() => window.sectileProbe.dateTimeRangeProposals), [])
    await page.getByRole('gridcell', { name: '22', exact: true }).click()
    await page.getByRole('gridcell', { name: '24', exact: true }).click()
    assert.deepEqual(await page.evaluate(() => window.sectileProbe.dateTimeRangeProposals), [{
      start: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 0, minute: 15, second: 0, millisecond: 0 } },
      end: { date: { year: 2026, month: 8, day: 24 }, time: { hour: 0, minute: 45, second: 0, millisecond: 0 } },
    }])
    const combined = page.getByRole('textbox', { name: 'Start display' })
    assert.equal(await combined.inputValue(), '2026-08-22 @ 00·15')
    assert.equal(await combined.getAttribute('readonly'), '')
    report.results.push({ id: 'datetime-range-stage-time-before-dates', result: 'passed' })

    await page.evaluate(() => window.sectileProbe.composedTrigger('menu'))
    const opener = page.locator('[data-composed-native]')
    await opener.click()
    await page.waitForFunction(() => window.sectileProbe.composed.open)
    assert.equal(await opener.evaluate(element => element.ownerDocument.activeElement === element), true)
    await page.keyboard.press('Tab')
    await page.waitForFunction(() => !window.sectileProbe.composed.open)
    report.results.push({ id: 'menu-pointer-and-tab', result: 'passed' })
    // The owner closes with `v-model` while the browser moves the focus; one Tab must still arrive.
    for (const kind of ['menu', 'popover']) for (const from of ['trigger', 'content']) for (const target of [true, false]) {
      // A popover can be entered from its trigger, so only the browser knows whether that Tab leaves it.
      if (kind === 'popover' && from === 'trigger' && !target) continue
      const scenario = [kind, from, target ? 'input' : 'page end'].join(' ')
      await page.evaluate(([kind, target]) => window.sectileProbe.composedTrigger(kind, { closeOnFocusLeave: true }).then(() => {
        if (target) document.querySelector('[data-composed-native]').after(Object.assign(document.createElement('input'), { id: 'after-composed' }))
      }), [kind, target])
      await opener.click()
      await page.waitForFunction(() => window.sectileProbe.composed.open)
      if (from === 'content') await page.getByRole(kind === 'menu' ? 'menu' : 'dialog').focus()
      await page.keyboard.press('Tab')
      await page.waitForFunction(() => !window.sectileProbe.composed.open, null, { timeout: 5_000 }).catch(() => assert.fail(scenario + ': Tab closes'))
      if (target) assert.equal(await page.evaluate(() => document.activeElement.id), 'after-composed', scenario)
      assert.deepEqual(await page.evaluate(() => window.sectileProbe.composed.requests), [true, false], scenario)
      report.results.push({ id: 'overlay-tab-leaves', scenario, result: 'passed' })
    }

    await page.evaluate(() => window.sectileProbe.escapeOwnership())
    const nativeDialog = page.locator('#escape-native')
    const nativeOpener = page.locator('#escape-native-open')
    const selectTrigger = page.locator('#escape-select-trigger')
    await nativeOpener.click()
    await selectTrigger.press('Escape')
    await nativeDialog.waitFor({ state: 'hidden' })
    await nativeOpener.click()
    await selectTrigger.press('Space')
    const option = page.getByRole('option', { name: 'Name' })
    await option.waitFor({ state: 'visible' })
    await option.press('Escape')
    assert.equal(await selectTrigger.getAttribute('aria-expanded'), 'false')
    assert.equal(await selectTrigger.evaluate(element => element.ownerDocument.activeElement === element), true)
    assert.equal(await nativeDialog.evaluate(element => element.open), true)
    await page.keyboard.press('Escape')
    await nativeDialog.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => window.sectileProbe.escapeResult.cancels), 2)

    await page.locator('[data-escape-opener]').click()
    const editor = page.locator('#escape-number')
    const editorDialog = page.locator('[data-escape-editor]')
    await editor.fill('13')
    await editor.press('Escape')
    assert.equal(await editorDialog.isVisible(), true)
    assert.equal(await editor.inputValue(), '12')
    await editor.press('Escape')
    await editorDialog.waitFor({ state: 'hidden' })
    assert.deepEqual(await page.evaluate(() => window.sectileProbe.escapeResult.commits), [])
    report.results.push({ id: 'escape-draft-and-selection-ownership', result: 'passed' })

    const contextMenu = page.locator('[data-context-content]')
    const contextTrigger = page.locator('[data-context-trigger]')
    const rename = page.getByRole('menuitem', { name: 'Rename' })
    const contextCaller = page.locator('#context-open-at')
    const near = async (x, y) => {
      await page.waitForFunction(([left, top]) => {
        const rect = document.querySelector('[data-context-content]').getBoundingClientRect()
        return Math.abs(rect.x - left) < 1 && Math.abs(rect.y - top) < 1
      }, [x, y])
    }
    for (const controlled of [false, true]) {
      await page.evaluate(value => window.sectileProbe.contextInvocation(value), controlled)
      await contextCaller.click()
      await contextMenu.waitFor({ state: 'visible' })
      await near(240, 185)
      await page.waitForFunction(() => document.activeElement.textContent === 'Rename')
      await rename.press('Escape')
      await contextMenu.waitFor({ state: 'hidden' })
      assert.equal(await contextCaller.evaluate(element => element.ownerDocument.activeElement === element), true)
    }
    const canvas = await contextTrigger.boundingBox()
    assert.ok(canvas)
    await contextTrigger.click({ button: 'right', position: { x: 23, y: 19 } })
    assert.equal(await contextMenu.isVisible(), false)
    const point = await page.evaluate(() => window.sectileProbe.contextPointer)
    assert.ok(point)
    await page.locator('#context-reconfigure').click()
    await page.locator('#context-accept').click()
    await near(...point)
    await page.waitForFunction(() => document.activeElement.textContent === 'Rename')
    await rename.press('Escape')
    await contextMenu.waitFor({ state: 'hidden' })
    await contextTrigger.click({ button: 'right', position: { x: 23, y: 19 } })
    await page.locator('#context-reject').click()
    await page.locator('#context-accept').click()
    await near(canvas.x, canvas.y + canvas.height)
    report.results.push({ id: 'context-menu-opening-and-focus-return', result: 'passed' })
  }
  if (nativeIME) {
    execFileSync('swiftc', ['scripts/browser/macos-input-source.swift', '-o', swift], { timeout: 60000, stdio: 'inherit' })
    await page.bringToFront()
    const application = basename(chromium.executablePath())
    assert.match(application, /^[A-Za-z -]+$/u)
    execFileSync('osascript', ['-e', `tell application "System Events" to set frontmost of first process whose name is "${application}" to true`], { timeout: 10000 })
    for (const family of fields) for (const reference of ['native','native-textarea'].includes(family) ? [false] : [true,false]) {
      report.current = { family, reference }
      // Isolate each OS text-input client in its own browser process. Document
      // replacement and source switching did not isolate the plain HTML peers.
      // The continuation below stays in one input and process across its clear.
      await context.tracing.stop(); await browser.close()
      browser = await chromium.launch({ headless: false, ...(process.env['SECTILE_CHROMIUM_PATH'] ? { executablePath: process.env['SECTILE_CHROMIUM_PATH'] } : {}) })
      context = await browser.newContext(); await context.tracing.start({ screenshots: true, snapshots: true })
      page = await context.newPage(); observePage(page)
      await page.goto(`${url}/interactions`); await page.waitForFunction(() => window.sectileProbe !== undefined)
      await page.bringToFront()
      execFileSync('osascript', ['-e', `tell application "System Events" to set frontmost of first process whose name is "${application}" to true`], { timeout: 10000 })
      const id = reference ? 'native-reference' : family
      const selected = nativeSource ??= JSON.parse(execFileSync(swift, [], { encoding: 'utf8' }))
      source ??= selected.previous
      const menuScript = `on run argv
        set targetName to item 1 of argv
        tell application "System Events"
          repeat with processName in {"TextInputMenuAgent", "SystemUIServer", "ControlCenter"}
            if exists process (processName as text) then
              tell process (processName as text)
                repeat with bar in menu bars
                  repeat with entry in menu bar items of bar
                    try
                      click entry
                      delay 0.2
                      if exists menu item targetName of menu 1 of entry then
                        click menu item targetName of menu 1 of entry
                        return processName as text
                      end if
                    end try
                    key code 53
                  end repeat
                end repeat
              end tell
            end if
          end repeat
        end tell
        error "Native input menu item unavailable: " & targetName
      end run`
      // Select both through the focused application's OS menu. CLI TIS selection
      // alone does not reset Chromium's per-application input-method context.
      for (const name of [selected.asciiName, selected.name])
        execFileSync('osascript', ['-e', menuScript, name], { timeout: 20000, stdio: ['ignore', 'pipe', 'inherit'] })
      await page.evaluate(({family,reference}) => reference ? window.sectileProbe.reference(family) : window.sectileProbe.field(family), {family,reference})
      await page.evaluate(() => { window.sectileProbe.nativeMutations.length = 0 })
      await page.locator(`#${id}`).focus()
      // The CLI's source query is diagnostic; the focused browser's actual
      // composition events and committed text are the authoritative witness.
      await page.bringToFront()
      await page.locator(`#${id}`).click()
      if (id === 'native') {
        // Cold input-method startup can precede its marked-text session. Prime
        // that OS session on the plain input before measuring the three fields.
        await typeNative([5, 40, 1, 36])
        await page.waitForFunction(() => window.sectileProbe.events.some(event => event.id === 'native' && event.type === 'compositionend'), null, { timeout: 5000 })
        report.imeWarmup = await page.locator('#native').inputValue()
        execFileSync(swift, ['--type', '--command', '0'], { timeout: 10000 })
        nativeKeys([51])
        await page.waitForFunction(() => document.querySelector('#native').value === '')
        await page.evaluate(() => { window.sectileProbe.events.length = 0; window.sectileProbe.writes.length = 0 })
      }
      execFileSync(swift, ['--type', '--command', '0'], { timeout: 10000 })
      // Keep one native typing session; no source-query process interrupts IME.
      await Promise.all([
        typeNative(family === 'pin' ? [5,40,1] : [5,40,1,15,46,3]),
        page.waitForFunction(id => window.sectileProbe.events.some(event => event.id === id && event.type === 'compositionstart'), id, { timeout: 5000 })
          .then(() => reference ? undefined : page.evaluate(() => window.sectileProbe.reconfigure())),
      ])
      const expected = family === 'pin' ? '한' : '한글'
      assert.equal(await page.locator(`#${id}`).inputValue(), expected, `${id}: live composition value`)
      assert.equal(await page.evaluate(() => document.activeElement.id), id, `${id}: composition focus`)
      assert.deepEqual(await page.evaluate(() => window.sectileProbe.writes), [], `${id}: framework rewrote a live composition`)
      const multiline = await page.locator(`#${id}`).evaluate(element => element.tagName === 'TEXTAREA')
      nativeKeys([36])
      ;(report.sources ??= []).push(JSON.parse(execFileSync(swift, ['--inspect'], { encoding: 'utf8' })))
      // Return commits the IME and retains the native textarea newline action.
      // The representation case is still an input when Return is delivered.
      const committed = multiline ? `${expected}\n` : expected
      if (reference || ['native','native-textarea','text','combo','text-uncontrolled','textarea','text-representation','combo-uncontrolled','tree-select','tree-select-uncontrolled'].includes(id))
        await page.waitForFunction(({id,committed}) => document.querySelector(`#${id}`).value === committed, {id,committed})
      if (id === 'text' || id === 'combo') await page.waitForFunction(id => window.sectileProbe.models()[id] === '한글', id)
      const events = await page.evaluate(id => window.sectileProbe.events.filter(event => event.id === id), id)
      assert.ok(events.some(event => event.type === 'compositionstart'), `${id}: input bypassed the OS IME`)
      assert.ok(events.some(event => event.type === 'compositionend'), `${id}: composition never committed`)
      if (id === 'pin') assert.equal((await page.evaluate(() => window.sectileProbe.nativeState())).value, '한')
      if (id === 'tags') assert.deepEqual((await page.evaluate(() => window.sectileProbe.nativeState())).tags, ['한글'])
      if (id.startsWith('tree-select')) assert.equal((await page.evaluate(() => window.sectileProbe.nativeState())).value, expected)
      if (id === 'tree-select-uncontrolled') {
        assert.equal(await page.locator(`#${id}`).getAttribute('data-display'), 'query')
        // Tabbing away closes the popup the typed query opened, and the idle label returns. Tab needs a next control
        // in the page: without one the native keyboard leaves for the browser chrome and later keys never arrive.
        await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<button type="button" id="after-field">After</button>'))
        await page.locator(`#${id}`).press('Tab')
        assert.equal(await page.evaluate(() => document.activeElement.id), 'after-field', `${id}: Tab target`)
        assert.equal(await page.locator('[data-scope=tree-select][data-part=value]').textContent(), 'Selected root')
        assert.equal(await page.locator('[data-scope=tree-select][data-part=value]').isVisible(), true)
        await page.locator(`#${id}`).focus()
        await page.locator('#after-field').evaluate(element => element.remove())
      }
      if (family === 'tags') {
        // OS setup must not hide a same-input continuation defect. Match
        // the token's accepted clear with the same write on its plain HTML peer.
        if (reference) await page.locator(`#${id}`).evaluate(element => { element.value = '' })
        await typeNative([5,40,1,15,46,3,5,40,1])
        // After a programmatic clear the OS may produce different text even on
        // the plain peer. Preserve its native output rather than correcting IME.
        const observed = await page.locator(`#${id}`).inputValue()
        const continued = await page.evaluate(id => window.sectileProbe.events.filter(event => event.id === id), id)
        assert.ok(continued.slice(events.length).some(event => event.type === 'compositionstart'), `${id}: continuation bypassed IME`)
        assert.equal(observed, continued.filter(event => event.type === 'input').at(-1).value, `${id}: continued native output was rewritten`)
        nativeKeys([36])
        if (!reference) assert.deepEqual((await page.evaluate(() => window.sectileProbe.nativeState())).tags, ['한글',observed])
        report.results.push({ family, reference, continuation: 'native-output-preserved', requested: '한글한', observed })
      }
      report.results.push({ id, family, reference, text: await page.locator(`#${id}`).inputValue(),
        compositionStarts: events.filter(event=>event.type==='compositionstart').length,
        compositionEnds: events.filter(event=>event.type==='compositionend').length, frameworkWrites: 0, reconfigured: !reference })
      // Remove both committed syllables and the textarea's native newline.
      if (await page.locator(`#${id}`).isVisible() && await page.locator(`#${id}`).inputValue() === committed && family !== 'pin') {
        nativeKeys(Array.from(committed, () => 51))
        await page.waitForFunction(id => document.querySelector(`#${id}`).value === '', id)
        if (id === 'text' || id === 'combo') await page.waitForFunction(id => window.sectileProbe.models()[id] === '', id)
      }
      assert.deepEqual(await page.evaluate(() => window.sectileProbe.writes), [], `${id}: framework rewrote a live composition`)
      if (reference) await page.locator('#native-reference').evaluate(element => element.remove())
    }
    assert.deepEqual(await page.evaluate(() => window.sectileProbe.writes), [], 'framework rewrote a live composition')
  } else if (engine === 'chromium') {
    const positioning = await page.evaluate(() => window.sectileProbe.positioning())
    assert.equal(positioning.rows.length, 96)
    for (const row of positioning.rows) {
      assert.equal(row.nativeRoute, 'css-anchor', JSON.stringify(row))
      assert.equal(row.jsRoute, 'javascript', JSON.stringify(row))
      assert.ok(Math.abs(row.native.x - row.js.x) <= 0.5 && Math.abs(row.native.y - row.js.y) <= 0.5, JSON.stringify(row))
    }
    assert.equal(positioning.size.route, 'css-anchor')
    assert.ok(Math.abs(positioning.size.height - positioning.size.expected) <= 0.5, JSON.stringify(positioning.size))
    assert.equal(positioning.scroll.route, 'css-anchor')
    assert.equal(positioning.scroll.delta, 80)
    assert.ok(Math.abs(positioning.scroll.anchorX - positioning.scroll.popupX) <= 0.5, JSON.stringify(positioning.scroll))
    report.results.push({ id: 'positioning', ...positioning })
    const anchorHidden = await page.evaluate(() => window.sectileProbe.anchorHidden())
    for (const row of anchorHidden.rows) {
      const shown = { open: true, visibility: 'visible' }, detail = JSON.stringify(row)
      const state = ({ open, visibility }) => ({ open, visibility })
      const keep = row.policy.startsWith('keep')
      // A removed anchor cannot return, so hiding asks to close instead.
      const closes = !keep && (row.policy === 'close' || row.name === 'removed')
      assert.deepEqual(state(row.before), shown, detail)
      assert.deepEqual(state(row.gone), closes ? { open: false, visibility: 'closed' } : keep ? shown : { open: true, visibility: 'hidden' }, detail)
      assert.deepEqual(state(row.back), closes ? { open: false, visibility: 'closed' } : shown, detail)
      assert.deepEqual(row.reasons, closes ? ['anchor-hidden'] : [], detail)
      if (!closes && !keep) assert.equal(row.gone.inert, true, detail)
      if (row.policy === 'keepCSS') assert.equal(row.route, 'css-anchor', detail)
      else assert.equal(row.route, 'javascript', detail)
    }
    // Under a hidden popup the tooltip is hidden with it rather than judged on its own anchor.
    assert.deepEqual(anchorHidden.nested, { outer: 'hidden', open: true, visibility: 'hidden', back: 'visible' })
    for (const row of anchorHidden.passed) {
      assert.deepEqual([row.under, row.over, row.reasons], [false, true, [row.input === 'escape' ? 'escape' : 'interact-outside']], row.input)
    }
    await page.evaluate(() => window.sectileProbe.anchorFocus())
    const focusState = () => page.evaluate(() => window.sectileProbe.anchorFocusProbe.sample())
    const focusScroll = (y) => page.evaluate((y) => window.sectileProbe.anchorFocusProbe.scroll(y), y)
    const inside = page.locator('[data-focus-panel] button')
    await inside.click(); await focusScroll(600)
    assert.deepEqual(await focusState(), { visibility: 'hidden', focus: 'trigger' })
    await focusScroll(0)
    assert.deepEqual(await focusState(), { visibility: 'visible', focus: 'inside' })
    // A key press makes the focus visible; the popover then stays with it.
    await page.keyboard.press('Shift'); await inside.focus(); await focusScroll(600)
    assert.deepEqual(await focusState(), { visibility: 'visible', focus: 'inside' })
    await page.evaluate(() => window.sectileProbe.anchorFocusProbe.dispose())
    report.results.push({ id: 'popup-anchor-hidden', result: 'passed' })
    for (const kind of ['popover', 'tooltip']) for (const tracking of ['animation-frame', 'events']) {
      const result = await page.evaluate(([kind, tracking]) => window.sectileProbe.anchorRetargeting(kind, tracking), [kind, tracking])
      const route = tracking === 'animation-frame' ? 'javascript' : 'css-anchor'
      assert.equal(result.initial.route, route)
      assert.equal(result.initial.x, 120)
      assert.equal(result.pending.x, route === 'javascript' ? 120 : 350)
      assert.equal(result.pending.visible, true)
      assert.equal(result.placed.x, 350)
      assert.equal(result.placed.hit, true)
      assert.equal(result.placed.retained, true)
      if (kind === 'popover') assert.equal(result.placed.focused, true)
      if (route === 'javascript') {
        assert.equal(result.superseding.x, 350)
        assert.equal(result.latest.x, 560)
        assert.equal(result.closed, true)
        assert.deepEqual(result.positioned, [{ target: 1, x: 350 }, { target: 2, x: 560 }])
      } else {
        // Nothing measures the anchor on this route, so the popup stays visible without it.
        assert.equal(result.detached.visible, true)
        assert.equal(result.reattached.x, 350)
        assert.equal(result.reattached.hit, true)
        assert.equal(result.switching.route, 'css-anchor')
        assert.equal(result.switching.x, 350)
        assert.equal(result.fallback.route, 'javascript')
        assert.equal(result.fallback.x, 350)
        assert.equal(result.fallback.anchorName, '')
        assert.equal(result.native.route, 'css-anchor')
        assert.equal(result.native.x, 350)
        assert.deepEqual(result.positioned, [{ target: 1, x: 350 }])
      }
      report.results.push({ id: 'popup-anchor-retargeting', kind, route, result: 'passed' })
    }
    for (const kind of ['popover', 'menu']) {
      await page.evaluate(kind => window.sectileProbe.composedTrigger(kind), kind)
      const button = page.locator('[data-composed-native]'), original = await button.elementHandle()
      assert.equal(await button.count(), 1)
      // A tooltip opens on visible focus only; the earlier pointer steps leave focus non-visible until a key press.
      await page.keyboard.press('Shift'); await button.focus(); await page.getByRole('tooltip').waitFor({ state: 'visible' })
      await page.keyboard.press('Enter')
      await page.waitForFunction(() => window.sectileProbe.composed.open)
      await page.evaluate(() => window.sectileProbe.moveComposed())
      assert.equal(await button.evaluate((element, saved) => element === saved, original), true)
      await page.getByRole(kind === 'menu' ? 'menu' : 'dialog').focus()
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => !window.sectileProbe.composed.open)
      await page.evaluate(() => window.sectileProbe.disableComposed())
      assert.equal(await button.isDisabled(), true)
      const count = await page.evaluate(() => window.sectileProbe.composed.requests.length)
      await button.evaluate(element => element.click())
      assert.equal(await page.evaluate(() => window.sectileProbe.composed.requests.length), count)
      assert.deepEqual(await page.evaluate(() => window.sectileProbe.composed.errors), [])
      await original.dispose(); report.results.push({ id: 'composed-trigger', kind, passed: true })
    }
    const toast = await page.evaluate(() => window.sectileProbe.toast())
    assert.deepEqual(toast, { prevented: false, focused: 'toast-input', queueUnchanged: true, count: 0 })
    await page.keyboard.press('F8')
    assert.equal(await page.evaluate(() => document.activeElement.id), 'toast-viewport')
    report.results.push({ id: 'toast-keyless', ...toast, shortcut: 'passed' })
    const defects = await page.evaluate(() => window.sectileProbe.defects())
    assert.equal(defects.initialFocus, 'visible')
    assert.equal(defects.placeholder, 'Enter a number')
    assert.deepEqual(defects.spin, { errors: [], text: '0.16', focused: true })
    assert.deepEqual(defects.moved, { errors: [], text: '2' })
    assert.equal(defects.rejected.text, '2')
    assert.equal(defects.rejected.errors.length, 1)
    for (const item of defects.keys) assert.equal(item.value, item.scenario === 'root' ? 'b' : 'a', JSON.stringify(item))
    report.results.push(defects)
    for (const portal of [false, true]) for (const controlled of [false, true]) {
      await page.evaluate(options => window.sectileProbe.popups(...options), [portal, controlled])
      await page.locator('#parent-trigger').focus(); await page.keyboard.press('Enter')
      await page.locator('#child-trigger').focus(); await page.keyboard.press('Enter')
      await page.locator('#child-close').waitFor({ state: 'visible' })
      await page.keyboard.press('Escape')
      assert.equal(await page.evaluate(() => document.activeElement.id), 'child-trigger')
      await page.keyboard.press('Tab')
      assert.notEqual(await page.evaluate(() => document.activeElement.id), 'child-close')
      const cdp = await context.newCDPSession(page)
      const tree = await cdp.send('Accessibility.getFullAXTree')
      assert.ok(!tree.nodes.some(node => !node.ignored && node.role?.value === 'button' && node.name?.value === 'Close child'))
      await cdp.detach()
      await page.keyboard.press('Escape')
      assert.equal(await page.evaluate(() => document.activeElement.id), 'parent-trigger')
      await page.keyboard.press('Tab')
      assert.notEqual(await page.evaluate(() => document.activeElement.id), 'child-close')
      report.results.push({ portal, controlled, closed: true })
    }
    for (const closeOnFocusLeave of [false, true]) {
      // A portaled popover keeps the page's tab order around its trigger.
      await page.evaluate(option => window.sectileProbe.popoverTab(option), closeOnFocusLeave)
      const focused = () => page.evaluate(() => document.activeElement.id)
      const expanded = expected => page.waitForFunction(value => document.querySelector('#tab-trigger').getAttribute('aria-expanded') === value, String(expected))
      for (const [from, key, to] of [['#tab-first', 'Shift+Tab', 'tab-trigger'], ['#tab-last', 'Tab', 'tab-after']]) {
        if (await page.locator('#tab-trigger').getAttribute('aria-expanded') !== 'true') await page.locator('#tab-trigger').click()
        await expanded(true)
        await page.locator('[data-tab-panel]').waitFor({ state: 'visible' })
        assert.equal(await page.locator('[data-tab-panel]').evaluate(panel => panel.closest('#probe') === null), true)
        await page.locator(from).focus(); await page.keyboard.press(key)
        assert.equal(await focused(), to)
        await expanded(!closeOnFocusLeave)
      }
      report.results.push({ id: 'portaled-popover-tab-order', closeOnFocusLeave, result: 'passed' })
    }
    for (const kind of ['menu-button', 'context-menu', 'select', 'cascade-select', 'combobox', 'tree-select', 'date-picker', 'time-picker']) for (const unmountOnExit of [false, true]) {
      // An editable field keeps focus and names its active item, as a time column does; the others focus the item itself.
      const editable = kind === 'combobox' || kind === 'tree-select'
      const inside = { focus: editable ? 'trigger' : kind === 'time-picker' ? 'list' : 'first', active: 'first' }
      const openingKey = { 'context-menu': 'Shift+F10', 'date-picker': 'Enter', 'time-picker': 'Enter' }[kind] ?? 'ArrowDown'
      const detail = `${kind}, unmountOnExit ${unmountOnExit}`
      await page.evaluate(options => window.sectileProbe.popupMenu(...options), [kind, unmountOnExit])
      const sample = () => page.evaluate(() => window.sectileProbe.popupMenuProbe.sample())
      const scroll = (name, top) => page.evaluate(([name, top]) => window.sectileProbe.popupMenuProbe.scroll(name, top), [name, top])
      const until = expected => page.waitForFunction(expected => {
        const state = window.sectileProbe.popupMenuProbe.sample()
        return Object.entries(expected).every(([key, value]) => state[key] === value)
      }, expected, { timeout: 5000 }).catch(async () => { assert.fail(`${detail}: ${JSON.stringify(expected)} became ${JSON.stringify(await sample())}`) })
      const closed = { open: false, visible: false, mounted: !unmountOnExit }
      const trigger = page.locator('[data-menu-probe=trigger]')
      const openByKey = async () => {
        await trigger.focus(); await page.keyboard.press(openingKey)
        await until({ open: true, visible: true, home: 'one', ...(opened ? {} : inside) })
        // A choice keeps its highlight while closed, so a later arrow opens it one item further.
        if (opened && (await sample()).active !== 'first') await page.keyboard.press('ArrowUp')
        await until(inside)
        opened = true
      }
      let opened = false
      assert.equal((await sample()).mounted, !unmountOnExit, detail)
      // A portaled popup keeps the page's tab order around its trigger.
      for (const [key, focus] of [['Tab', 'after'], ['Shift+Tab', editable ? 'before' : 'trigger']]) {
        await openByKey(); await page.keyboard.press(key)
        await until({ ...closed, focus })
      }
      assert.deepEqual(await page.evaluate(() => window.sectileProbe.popupMenuProbe.reasons), ['focus-leave', 'focus-leave'], detail)
      // A keyboard user keeps the popup they are in; it follows its trigger through both scrollers. The focus of an
      // editable field scrolls away with it, and so does its popup.
      await openByKey()
      const { offset } = await sample()
      for (const [name, top] of [['inner', 10], ['outer', 10], ['inner', 400], ['inner', 0], ['outer', 0]]) {
        await scroll(name, top)
        await until({ open: true, visible: !editable || top < 400, offset, ...inside })
      }
      await page.keyboard.press('Escape'); await until({ ...closed, focus: 'trigger' })
      // A pointer user's popup hides with its trigger and returns with it. Focus left visible by the keys would carry over.
      if (editable) await openByKey()
      else {
        await page.evaluate(() => { document.activeElement.blur() })
        await trigger.click(kind === 'context-menu' ? { button: 'right', position: { x: 12, y: 7 } } : {})
      }
      await until({ open: true, visible: true })
      if (kind === 'context-menu') {
        const content = await page.locator('[data-menu-content]').boundingBox()
        const [x, y] = await page.evaluate(() => window.sectileProbe.popupMenuProbe.pointer)
        assert.ok(Math.abs(content.x - x) < 1 && Math.abs(content.y - y) < 1, `${detail}: opened at ${JSON.stringify(content)} for ${x},${y}`)
      }
      for (const name of ['inner', 'outer']) {
        await scroll(name, 400); await until({ open: true, visible: false })
        await scroll(name, 0); await until({ open: true, visible: true })
      }
      await page.keyboard.press('Escape'); await until(closed)
      if (editable) {
        // Text opens the popup, mounting it on the way, and an input method composes on through that.
        await trigger.focus(); await page.keyboard.type('f')
        await until({ open: true, visible: true, focus: 'trigger' })
        await page.keyboard.press('Escape'); await until(closed)
        await trigger.fill(''); await page.keyboard.press('Escape'); await until(closed)
        if (engine === 'chromium') {
          const cdp = await context.newCDPSession(page)
          for (const text of ['ㅎ', '하', '한']) await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
          assert.equal(await trigger.inputValue(), '한', detail)
          await cdp.send('Input.insertText', { text: '한' })
          await until({ open: true, visible: true, focus: 'trigger' })
          assert.equal(await trigger.inputValue(), '한', detail)
          await cdp.detach()
          await trigger.fill('')
        }
        await page.keyboard.press('Escape'); await until(closed)
      }
      // Moving the portal keeps the open popup and its focus.
      await openByKey()
      await page.evaluate(() => window.sectileProbe.popupMenuProbe.move())
      await until({ open: true, visible: true, home: 'two', ...inside })
      report.results.push({ id: 'portaled-popup', kind, unmountOnExit, result: 'passed' })
    }
    {
      // The list follows the caret and stays at the edge of the field once the caret scrolls out of it.
      await page.evaluate(() => window.sectileProbe.caretCombobox())
      await page.locator('#caret-input').focus(); await page.keyboard.type('a long query that scrolls its own field')
      const placed = (expected) => page.waitForFunction(expected => {
        const state = window.sectileProbe.caretState()
        return state.visible && state.below && state.left >= -1 && state.left <= state.width + 1 && state.scrolled === expected.scrolled
          && (expected.start ? state.left < 24 : state.left > state.width / 2)
      }, expected, { timeout: 5000 }).catch(async () => { assert.fail(`caret: ${JSON.stringify(expected)} became ${JSON.stringify(await page.evaluate(() => window.sectileProbe.caretState()))}`) })
      await placed({ scrolled: true, start: false })
      await page.keyboard.press('Home'); await placed({ scrolled: false, start: true })
      await page.keyboard.press('End'); await placed({ scrolled: true, start: false })
      await page.evaluate(() => { document.querySelector('#caret-input').scrollLeft = 0 })
      await placed({ scrolled: false, start: false })
      report.results.push({ id: 'caret-anchored-combobox', result: 'passed' })
    }
    for (const compound of [false, true]) {
      await page.evaluate(compound => window.sectileProbe.retainedDrawer(compound), compound)
      const trigger = await page.locator('#retained-trigger').elementHandle()
      await page.locator('#retained-trigger').click()
      await page.locator('[data-retained-panel][role=dialog]').waitFor()
      await page.locator('#retained-input').focus()
      await page.keyboard.press('Escape')
      await page.locator('[data-retained-panel]:not([data-placement])').waitFor()
      assert.equal(await page.locator('#retained-trigger').evaluate((element, original) => element === original, trigger), true)
      assert.equal(await page.evaluate(() => document.activeElement.id), 'retained-trigger')
      await trigger.dispose()
      report.results.push({ retainedDrawer: true, compound, restored: true })
    }
    await page.evaluate(() => window.sectileProbe.mediaGesture())
    await page.locator('#media-image').click()
    assert.equal(await page.evaluate(() => document.activeElement.id), 'media-button')
    await page.keyboard.press('Space')
    assert.equal(await page.evaluate(() => window.sectileProbe.mediaStats.activations), 2)
    const image = await page.locator('#media-image').boundingBox()
    await page.mouse.move(image.x + 30, image.y + 30); await page.mouse.down()
    await page.mouse.move(image.x + 65, image.y + 35, { steps: 3 }); await page.mouse.up()
    await page.locator('#media-ordinary').click()
    const media = await page.evaluate(() => window.sectileProbe.mediaStats)
    assert.equal(media.activations, 2); assert.equal(media.ordinary, 1); assert.equal(media.starts, 1)
    assert.ok(media.moves > 0); assert.deepEqual(media.ends, ['complete'])
    report.results.push({ media })
    await page.evaluate(() => window.sectileProbe.reorder())
    await page.locator('#reorder-a').focus(); await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown')
    let reorder = await page.evaluate(() => window.sectileProbe.reorderState())
    assert.deepEqual(reorder.items, ['a','b','c']); assert.deepEqual(reorder.preview.value.ids, ['b','a','c'])
    assert.equal(reorder.changes.length, 0); assert.equal(reorder.interaction.sourceID, 'a')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Space'); await page.keyboard.press('End'); await page.keyboard.press('Enter')
    reorder = await page.evaluate(() => window.sectileProbe.reorderState())
    assert.deepEqual(reorder.items, ['b','c','a']); assert.equal(reorder.changes.length, 1)
    assert.equal(reorder.interaction.sourceID, null); assert.equal(await page.evaluate(() => document.activeElement.id), 'reorder-a')
    report.results.push({ reorderPreview: 'passed' })
  }
  if (!nativeIME) {
    const topLayer = await page.evaluate(() => window.sectileProbe.topLayerPositioning())
    assert.equal(topLayer.length, 6)
    for (const row of topLayer) {
      if (row.mode === 'native' && engine === 'chromium') assert.equal(row.route, 'css-anchor', JSON.stringify(row))
      if (row.mode !== 'native') assert.equal(row.route, 'javascript', JSON.stringify(row))
      for (const sample of [row.before, row.scrolled]) {
        assert.equal(sample.side, 'bottom', JSON.stringify(row))
        assert.ok(Math.abs(sample.dx) <= 1 && Math.abs(sample.dy) <= 1, JSON.stringify(row))
      }
    }
    report.results.push({ id: 'top-layer-positioning', rows: topLayer })
    // A top-layer host paints above a maximal z-index cover in Core order;
    // Sectile still owns modality, Escape dismissal, refusal and focus return.
    const hostStage = stage => page.evaluate(value => window.sectileProbe.topLayerHost(value), stage)
    const opened = await hostStage('open')
    assert.deepEqual(opened, { popover: true, refused: true, focused: true, attributes: ['manual', 'manual'], hits: ['popover', 'refused', 'cover'] })
    const modal = await hostStage('modal')
    assert.deepEqual(modal, { popover: true, overlay: true, dialog: true, focused: true, inert: true, hits: ['dialog', 'overlay', 'overlay'] })
    // A completed move paints the moved surface back in layer order.
    assert.deepEqual(await hostStage('moved'), { overlay: true, dialog: true, focused: true, hits: ['dialog', 'overlay'] })
    await page.keyboard.press('Escape')
    const dismissed = await hostStage('dismissed')
    assert.deepEqual(dismissed, { popover: true, overlay: false, dialog: false, dialogAttribute: null, focused: true, hits: ['popover'] })
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
    assert.deepEqual(await hostStage('refused'), { refused: true, open: true })
    assert.deepEqual(await hostStage('cleanup'), { shown: 0, attributes: 0 })
    report.results.push({ id: 'top-layer-host', opened, modal, dismissed })
    // An open overlay changes its placement without losing what the user was doing.
    for (const topLayer of [false, true]) for (const trapFocus of [undefined, false]) {
      const switchStage = (stage, options) => page.evaluate(([value, given]) => window.sectileProbe.placementSwitch(value, given), [stage, options])
      const label = JSON.stringify({ topLayer, trapFocus })
      const kept = { open: true, child: true, concealed: false, focused: true, value: 'draft text', selection: [2, 5], scrollTop: 140, childInert: false, moved: false, events: [] }
      const anchored = { ...kept, placement: 'anchored', side: 'bottom', backdrop: null, inert: false, locked: false, guards: 0 }
      const edge = { ...kept, placement: 'edge', side: 'right', backdrop: 'edge', inert: true, locked: true, guards: trapFocus === false ? 0 : 2 }
      assert.deepEqual(await switchStage('open', { topLayer, ...(trapFocus === undefined ? {} : { trapFocus }) }), anchored, label)
      assert.deepEqual(await switchStage('edge'), edge, label)
      if (trapFocus === undefined) {
        await switchStage('typing')
        for (let press = 0; press < 6; press++) {
          await page.keyboard.press(press < 3 ? 'Tab' : 'Shift+Tab')
          assert.equal(await switchStage('inside'), true, `${label}: Tab ${press}`)
        }
        await switchStage('refocus')
      }
      // Leaving and re-entering a text field may change its selection, which is the browser's own rule.
      const returned = await switchStage('anchored')
      assert.deepEqual(trapFocus === undefined ? { ...returned, selection: kept.selection } : returned, anchored, label)
      assert.deepEqual(await switchStage('cleanup'), { guards: 0, overflow: '', inert: 0 }, label)
      report.results.push({ id: 'placement-switch', topLayer, trapFocus: trapFocus ?? null, result: 'passed' })
    }
    // The same through the `sheet` prop of the Vue roots, and an opening that paints as a sheet at once.
    for (const kind of ['popover', 'dialog', 'select', 'menu-button', 'date-picker']) {
      const sheetStage = (stage, options) => page.evaluate(([value, given]) => window.sectileProbe.vueSheet(value, given), [stage, options])
      const anchored = kind !== 'dialog'
      await sheetStage('mount', { kind, handle: true })
      // A pointer leaves the focus of a select or menu on its trigger; the keyboard moves it to an item.
      if (['select', 'menu-button'].includes(kind)) await page.locator('[data-sheet-trigger]').press('ArrowDown')
      else await page.locator('[data-sheet-trigger]').click()
      await page.waitForFunction(() => document.querySelector('[data-probe-sheet]')?.dataset.state === 'open')
      await page.evaluate(() => new Promise(resolve => { requestAnimationFrame(() => requestAnimationFrame(resolve)) }))
      assert.equal(await sheetStage('touch'), true, `${kind}: focus is inside before the change`)
      const kept = { state: 'open', same: true, focused: true, kept: ['select', 'menu-button'].includes(kind) ? null : ['draft text', 2, 5, 140], log: [] }
      const base = { ...kept, placement: anchored ? 'anchored' : 'free', slot: false, backdrop: !anchored, locked: false, outsideInert: false }
      const read = ({ atBottom, beside, ...rest }) => { if (rest.placement === 'edge') assert.equal(atBottom, true, `${kind}: at the bottom`); else if (anchored) assert.equal(beside, true, `${kind}: beside its trigger`); return rest }
      assert.deepEqual(read(await sheetStage('read')), base, kind)
      assert.deepEqual(read(await sheetStage('sheet')), { ...kept, placement: 'edge', slot: true, backdrop: true, locked: true, outsideInert: true }, kind)
      assert.deepEqual(read(await sheetStage('base')), base, kind)
      await sheetStage('sheet')
      const grip = await page.locator('#sheet-handle').boundingBox()
      await page.mouse.move(grip.x + 100, grip.y + 8)
      await page.mouse.down()
      await page.mouse.move(grip.x + 100, grip.y + 60, { steps: 4 })
      await page.mouse.move(grip.x + 100, grip.y + 130, { steps: 4 })
      await page.mouse.up()
      await page.waitForFunction(() => document.querySelector('[data-probe-sheet]')?.dataset.state !== 'open')
      assert.deepEqual((await sheetStage('read')).log, ['request:false:swipe', 'update:false'], kind)
      assert.deepEqual(await sheetStage('cleanup'), { guards: 0, overflow: '', inert: 0 }, kind)

      await sheetStage('mount', { kind, handle: false })
      const painted = await sheetStage('open-as-sheet')
      assert.ok(painted.length > 0 && painted.every(([placement, bottom, wide]) => placement === 'edge' && bottom && wide), `${kind}: ${JSON.stringify(painted)}`)
      assert.deepEqual(await sheetStage('cleanup'), { guards: 0, overflow: '', inert: 0 }, kind)
      report.results.push({ id: 'vue-sheet', kind, result: 'passed' })
    }
    // A focused, hovered toast viewport stays above top-layer layers, including a replay.
    const toastStage = stage => page.evaluate(value => window.sectileProbe.topLayerToast(value), stage)
    const retained = { focused: true, paused: true, focusouts: 0, leaves: 0 }
    assert.deepEqual(await toastStage('prepare'), { region: false, attribute: null, ...retained, hits: ['viewport', 'cover', 'cover'] })
    await page.mouse.move(200, 450)
    assert.deepEqual(await toastStage('open'), { region: true, attribute: 'manual', ...retained, hits: ['viewport', 'popover', 'cover'] })
    const stacked = await toastStage('stack')
    assert.deepEqual(stacked, { region: true, attribute: 'manual', ...retained, hits: ['viewport', 'popover', 'second'] })
    await page.mouse.move(201, 451)
    assert.deepEqual(await toastStage('read'), stacked)
    assert.deepEqual(await toastStage('close'), { region: false, attribute: null, ...retained, hits: ['viewport', 'cover', 'cover'] })
    assert.deepEqual(await toastStage('cleanup'), { attributes: 0 })
    report.results.push({ id: 'top-layer-toast', stacked })
    // Find-in-page through a browser-initiated text fragment: an accepted match
    // opens the disclosure; a refused accordion match is re-hidden after reveal.
    const finder = await context.newPage()
    observePage(finder)
    const found = {}
    for (const [target, needle] of [['disclosure', 'disclosure%20needle'], ['accordion', 'accordion%20needle']]) {
      await finder.goto(`${url}/until-found#:~:text=${needle}`)
      await finder.waitForFunction(() => window.sectileUntilFound !== undefined)
      await finder.waitForTimeout(300)
      found[target] = await finder.evaluate(() => window.sectileUntilFound())
    }
    await finder.close()
    const matched = found.disclosure.log.some(entry => entry[0] === 'beforematch')
    if (engine === 'chromium') assert.ok(matched, JSON.stringify(found))
    if (matched) {
      assert.deepEqual(found.disclosure.disclosure, { open: true, hidden: null }, JSON.stringify(found))
      assert.deepEqual(found.accordion.accordion, { open: false, hidden: 'until-found' }, JSON.stringify(found))
      assert.ok(found.accordion.log.some(entry => entry[0] === 'proposal'), JSON.stringify(found))
    } else {
      // Without the reveal path every hidden value stays hidden and closed.
      assert.equal(found.disclosure.disclosure.open, false)
      assert.notEqual(found.disclosure.disclosure.hidden, null)
    }
    report.results.push({ id: 'hidden-until-found', matched, supported: found.disclosure.supported })
    await page.evaluate(() => window.sectileProbe.reorderColumns())
    const todoCard = page.locator('#lane-todo [data-part="handle"]')
    const doneCard = page.locator('#lane-done [data-part="handle"]')
    const focusedInLane = (lane) => page.waitForFunction(id =>
      document.activeElement?.matches(`#lane-${id} [data-part="handle"]`), lane)
    assert.equal(await page.locator('#reorder-board').getAttribute('role'), 'group')
    assert.equal(await page.locator('#lane-todo').getAttribute('role'), 'list')
    assert.equal(await page.locator('#lane-done').getAttribute('role'), 'group')
    await todoCard.focus()
    await page.keyboard.press('Alt+ArrowRight')
    await focusedInLane('done')
    await todoCard.waitFor({ state: 'detached' })
    assert.equal(await page.locator('#lane-todo').getAttribute('role'), 'group')
    assert.equal(await page.locator('#lane-done').getAttribute('role'), 'list')
    assert.equal(await doneCard.count(), 1)
    await page.keyboard.press('Alt+ArrowLeft')
    await focusedInLane('todo')
    await page.evaluate(() => window.sectileProbe.setReorderColumnBehavior('reject'))
    await page.keyboard.press('Alt+ArrowRight')
    await focusedInLane('todo')
    await doneCard.waitFor({ state: 'detached' })
    await page.evaluate(() => window.sectileProbe.setReorderColumnBehavior('exit'))
    await page.keyboard.press('Alt+ArrowRight')
    await doneCard.waitFor()
    await todoCard.waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => document.activeElement.id), 'outside-board')
    await page.evaluate(() => window.sectileProbe.setReorderColumnBehavior('accept'))
    await doneCard.dragTo(page.locator('#lane-todo'))
    await todoCard.waitFor()
    await doneCard.waitFor({ state: 'detached' })
    report.results.push({ id: 'reorder-column-focus-handoff', result: 'passed' })
    await page.evaluate(() => window.sectileProbe.reorderNested())
    await page.locator('#move-leaf').focus()
    for (const [key, parent] of [['Alt+ArrowRight', 'parent'], ['Alt+ArrowLeft', 'root']]) {
      await page.keyboard.press(key)
      await page.waitForFunction(parent => document.activeElement.id === 'move-leaf'
        && document.activeElement.parentElement.dataset.parentId === parent, parent)
    }
    report.results.push({ id: 'reorder-tree-focus-handoff', result: 'passed' })
    await page.evaluate(async () => {
      const { mountChartNavigationFixture } = await import('/chart-navigation-fixture.mjs')
      window.chartNavigationFixture = await mountChartNavigationFixture()
    })
    try {
      const chartState = () => page.evaluate(() => window.chartNavigationFixture.state())
      const hit = await page.evaluate(() => window.chartNavigationFixture.hit())
      await page.mouse.move(hit.x + 12, hit.y)
      await page.mouse.down()
      assert.equal(await page.locator('#pointer-zoom').getAttribute('aria-disabled'), null)
      await page.mouse.move(hit.x, hit.y)
      assert.deepEqual((await chartState()).navigation, { mode: 'pan', axes: ['x'] })
      await page.mouse.up()
      const dragged = await chartState()
      assert.deepEqual(dragged.clicks, [true])
      assert.deepEqual(dragged.selection, [], 'a consumed drag at the domain limit does not select')
      await page.mouse.click(hit.x, hit.y)
      assert.deepEqual((await chartState()).selection, [hit.id])
      await page.evaluate(() => window.chartNavigationFixture.append(720_000))
      assert.deepEqual((await chartState()).view, { kind: 'continuous', minimum: 120_000, maximum: 720_000 })
      await page.mouse.move(hit.x, hit.y)
      await page.mouse.down()
      await page.mouse.move(hit.x + 14, hit.y)
      const before = await chartState()
      assert.equal(before.capture, true)
      assert.ok(before.view.maximum < 720_000)
      await page.evaluate(() => window.chartNavigationFixture.append(800_000))
      const appended = await chartState()
      assert.equal(appended.count, 4)
      assert.deepEqual(appended.errors, [])
      assert.equal(appended.capture, true)
      assert.deepEqual(appended.view, before.view)
      await page.mouse.move(hit.x + 22, hit.y)
      assert.ok((await chartState()).view.maximum < before.view.maximum)
      const ownedView = (await chartState()).view
      for (const id of ['pointer-pan', 'pointer-zoom', 'pointer-reset']) {
        const control = page.locator(`#${id}`)
        assert.equal(await control.getAttribute('aria-disabled'), 'true')
        await control.focus()
        await page.keyboard.press('Enter')
        assert.equal(await control.evaluate(el => el.ownerDocument.activeElement === el), true)
        assert.deepEqual((await chartState()).view, ownedView)
      }
      const independentView = (await chartState()).independentView
      await page.locator('#independent-zoom').focus()
      await page.keyboard.press('Enter')
      assert.notDeepEqual((await chartState()).independentView, independentView)
      assert.deepEqual((await chartState()).view, ownedView)
      await page.mouse.up()
      const settled = await chartState()
      assert.equal(settled.capture, false)
      assert.equal(settled.navigation, null)
      assert.deepEqual(settled.navigationEvents, ['pan', null, 'pan', null])
      assert.equal(await page.locator('#pointer-zoom').getAttribute('aria-disabled'), null)
      await page.locator('#pointer-zoom').focus()
      await page.keyboard.press('Enter')
      assert.notDeepEqual((await chartState()).view, ownedView)
      await page.mouse.move(hit.x, hit.y)
      await page.mouse.down()
      await page.mouse.move(hit.x + 18, hit.y)
      assert.equal(await page.locator('#pointer-pan').getAttribute('aria-disabled'), 'true')
      await page.evaluate(() => window.chartNavigationFixture.cancel())
      await page.mouse.up()
      assert.equal(await page.locator('#pointer-pan').getAttribute('aria-disabled'), null)
      assert.deepEqual(settled.errors, [])
      report.results.push({ id: 'chart-live-navigation-and-trailing-window', result: 'passed' })
    } finally {
      await page.evaluate(() => window.chartNavigationFixture.dispose())
    }
    const { scrollCoverage, settlement } = await page.evaluate(async () => {
      const { runVirtualScrollCoverageScenarios, runVirtualElementScrollSettlementScenarios } =
        await import('/high-level-document-virtual-fixture.mjs')
      return { scrollCoverage: await runVirtualScrollCoverageScenarios(),
        settlement: await runVirtualElementScrollSettlementScenarios() }
    })
    report.results.push({ id: 'virtual-scroll-coverage', ...scrollCoverage })
    assert.equal(scrollCoverage.ok, true, JSON.stringify(scrollCoverage))
    report.results.push({ id: 'virtual-element-scroll-settlement', ...settlement })
    assert.equal(settlement.ok, true, JSON.stringify(settlement))
    const virtualSizing = await page.evaluate(async () => {
      const { runLiveVirtualSizePolicyScenarios } = await import('/high-level-document-virtual-fixture.mjs')
      return runLiveVirtualSizePolicyScenarios()
    })
    report.results.push({ id: 'virtual-size-policy-transitions', ...virtualSizing })
    assert.equal(virtualSizing.ok, true, JSON.stringify(virtualSizing))
    if (engine === 'chromium') {
      const { verifyNativeVirtualScrollbar } = await import('./browser/virtual-scrollbar.mjs')
      report.results.push(await verifyNativeVirtualScrollbar(chromium, url))
    }
    // Computed styles are engine specific, so the record belongs to one engine and runs once.
    if (engine === 'chromium' && shard[0] === 1) {
      const { verifyOpusOverlays } = await import('./browser/opus-overlays.mjs')
      report.results.push(...await verifyOpusOverlays(browser, aliases, recordOpus))
    }
    if (shard[0] === 1) {
      const { verifyOpusLayout } = await import('./browser/opus-layout.mjs')
      report.results.push(...await verifyOpusLayout(browser, aliases))
      const { verifyOpusForm } = await import('./browser/opus-form.mjs')
      report.results.push(...await verifyOpusForm(browser, aliases))
      const { verifyOpusControls } = await import('./browser/opus-controls.mjs')
      report.results.push(...await verifyOpusControls(browser, aliases))
      const { verifyOpusReorder } = await import('./browser/opus-reorder.mjs')
      report.results.push(...await verifyOpusReorder(browser, aliases))
      const { verifyOpusContent } = await import('./browser/opus-content.mjs')
      report.results.push(...await verifyOpusContent(browser, aliases))
      const { verifyOpusTheme } = await import('./browser/opus-theme.mjs')
      report.results.push(...await verifyOpusTheme(browser, aliases))
    }
  }
  assert.deepEqual(warnings, [])
  assert.deepEqual(errors, [])
  await context.tracing.stop()
}

try {
  const url = await waitForServer()
  if (engine === 'safari') {
    const { verifySafari } = await import('./browser/safari.mjs')
    await verifySafari(url, report)
  } else {
    await runPlaywright(url)
  }
  report.status = 'passed'
} catch (error) {
  report.status = 'failed'; report.error = error.stack
  if (page !== undefined) report.observed = await page.evaluate(() => ({ active: document.activeElement?.id,
    inputs: [...document.querySelectorAll('input')].map(input => ({ id: input.id, value: input.value })),
    events: window.sectileProbe?.events, writes: window.sectileProbe?.writes, valueWrites: window.sectileProbe?.valueWrites, nativeMutations: window.sectileProbe?.nativeMutations,
  })).catch(() => undefined)
  await context?.tracing.stop({ path: `${output}/trace.zip` }).catch(() => {})
  throw error
} finally {
  inputProcess?.kill('SIGTERM')
  try { if (source !== undefined) execFileSync(swift, [source], { timeout: 10000 }) }
  finally {
    await browser?.close()
    server.kill('SIGTERM')
    writeFileSync(`${output}/result.json`, `${JSON.stringify(report, null, 2)}\n`)
  }
}
console.log(JSON.stringify(report))
