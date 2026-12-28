// Reads the colors of a theme with values for both palettes in every way that a page chooses a palette. Only an engine resolves the switches.
import assert from 'node:assert/strict'
import { withOpusFixture } from './opus-overlays.mjs'

/** What the system prefers, what the document, the outer scope and the inner scope choose, and the palettes that the two scopes show. */
const CASES = [
  ['light', undefined, undefined, undefined, 'light', 'light'],
  ['dark', undefined, undefined, undefined, 'dark', 'dark'],
  ['dark', 'light', undefined, undefined, 'light', 'light'],
  ['light', 'dark', undefined, undefined, 'dark', 'dark'],
  ['light', 'system', undefined, undefined, 'light', 'light'],
  ['dark', 'light', 'system', undefined, 'dark', 'dark'],
  ['light', undefined, 'light', 'dark', 'light', 'dark'],
  ['dark', undefined, 'dark', 'light', 'dark', 'light'],
  ['dark', 'dark', 'light', 'system', 'light', 'dark'],
]

export function verifyOpusTheme(browser, aliases) {
  return withOpusFixture(aliases, async (url) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 700 }, reducedMotion: 'reduce' }), problems = []
    page.on('pageerror', error => problems.push(error.message))
    await page.goto(`${url}/theme`)
    await page.waitForFunction(() => window.opusTheme !== undefined, null, { timeout: 20000 })
      .catch(() => { throw new Error(`Opus theme fixture did not load: ${problems.join('; ')}`) })
    await page.waitForLoadState('networkidle')
    const expected = await page.evaluate(() => window.opusTheme.expected)
    const check = async (what, id, palette) => {
      const colors = await page.evaluate(id => window.opusTheme.read(id), id)
      if (JSON.stringify(colors) !== JSON.stringify(expected[palette])) problems.push(`${what}, ${id}: ${JSON.stringify(colors)} instead of the ${palette} ${JSON.stringify(expected[palette])}`)
    }
    for (const [system, root, outer, inner, outside, inside] of CASES) {
      const what = `system ${system}, document ${root ?? '-'}, outer ${outer ?? '-'}, inner ${inner ?? '-'}`
      await page.emulateMedia({ media: 'screen', colorScheme: system })
      await page.evaluate(([root, outer, inner]) => window.opusTheme.choose(root, outer, inner), [root, outer, inner])
      await check(what, 'outer', outside)
      await check(what, 'inner', inside)
      for (const [id, palette] of [['outer', outside], ['inner', inside]]) {
        await page.getByRole('button', { name: `Open ${id}` }).click()
        await page.locator(`#${id}-panel`).waitFor()
        await check(`${what}, panel`, `${id}-panel`, palette)
        await page.keyboard.press('Escape')
        await page.locator(`#${id}-panel`).waitFor({ state: 'hidden' })
      }
      // Paper is light, whatever the screen shows.
      await page.emulateMedia({ media: 'print', colorScheme: system })
      await check(`${what}, printed`, 'outer', 'light')
      await check(`${what}, printed`, 'inner', 'light')
    }
    await verifyAtOnce(page, problems)
    await page.close()
    assert.deepEqual(problems, [])
    return [{ id: 'opus-theme', cases: CASES.length, result: 'passed' }]
  })
}

/** The page takes the colors of another palette at once, whoever chose it, while a control still fades its own under the pointer. */
async function verifyAtOnce(page, problems) {
  await page.emulateMedia({ media: 'screen', colorScheme: 'light', reducedMotion: 'no-preference' })
  await page.evaluate(() => window.opusTheme.choose())
  await page.waitForTimeout(300)
  const { theme, page: whole, moves, held } = await page.evaluate(() => window.opusTheme.fades())
  if (theme > 0 || whole > 0) problems.push(`${theme} colors fade after a change of the theme and ${whole} after one of the scheme`)
  if (!moves) problems.push('a part stops its motion when the theme changes')
  if (held) problems.push('the fades are held after the change')
  const system = page.evaluate(() => window.opusTheme.watch(500))
  await page.emulateMedia({ media: 'screen', colorScheme: 'dark', reducedMotion: 'no-preference' })
  const faded = await system
  if (faded > 0) problems.push(`${faded} colors fade after a change of the system`)
  const pointed = page.evaluate(() => window.opusTheme.watch(500))
  await page.locator('#outer > .fill').hover()
  if (await pointed === 0) problems.push('a button under the pointer does not fade')
}
