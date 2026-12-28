// Uses the settings page, the editor and the shop of the docs as a reader does, in a wide and in a narrow window. They show
// that Opus alone draws such applications, so a change that breaks one of them breaks a promise of the library.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { chromium, firefox } from 'playwright'

const engines = { chromium, firefox }
const option = name => process.argv.find(argument => argument.startsWith(`--${name}=`))?.slice(name.length + 3)
const names = option('engine')?.split(',') ?? Object.keys(engines)
assert.ok(names.every(name => Object.hasOwn(engines, name)), 'Usage: node scripts/browser/docs-screens.mjs [--engine=chromium,firefox] [--url=<served docs>]')

const windows = { wide: { width: 1440, height: 900 }, narrow: { width: 390, height: 844 } }
const text = page => locator => page.locator(locator).textContent().then(value => value.trim())
const height = locator => locator.evaluate(element => element.offsetHeight)
const luminance = locator => locator.evaluate((element) => {
  const [red, green, blue] = getComputedStyle(element).backgroundColor.match(/[\d.]+/g).map(Number)
  return red + green + blue
})

/** What a reader does on each screen. `narrow` tells where a list stands behind a button. */
const screens = {
  async settings(page, narrow) {
    const section = async (name) => {
      if (narrow && !await page.getByRole('navigation', { name: '설정' }).isVisible()) await page.locator('.opus-dashboard-sidebar__toggle').click()
      await page.getByRole('navigation', { name: '설정' }).getByText(name, { exact: true }).click()
      await page.getByRole('heading', { name, level: 1 }).waitFor()
    }
    const language = page.getByRole('button', { name: '언어' })
    assert.equal(await height(language), 28, 'a control of the compact settings is 28px high')
    await section('모양')
    await page.getByRole('radio', { name: '넉넉하게' }).click()
    const card = page.locator('.settings-content .opus-card').first(), light = await luminance(card)
    await page.getByRole('radio', { name: '어둡게' }).click()
    await page.waitForTimeout(400)
    assert.ok(await luminance(card) < light / 2, 'a card turns dark with the theme')
    await section('일반')
    assert.equal(await height(language), 44, 'a control of the spacious settings is 44px high')
    await section('구성원')
    const members = page.getByRole('list', { name: '구성원 목록' }).getByRole('listitem'), before = await members.count()
    await page.getByRole('textbox', { name: '초대할 이메일' }).fill('hana@example.com')
    await page.getByRole('button', { name: '초대', exact: true }).click()
    await members.filter({ hasText: 'hana@example.com' }).waitFor()
    assert.equal(await members.count(), before + 1)
  },
  async editor(page, narrow) {
    const read = text(page), status = '.opus-status-bar', writing = page.locator('.writing-text')
    await page.locator('.writing-editor').getByRole('button', { name: /검색/ }).click()
    await page.getByRole('combobox').fill('안내 메일')
    await page.keyboard.press('Enter')
    await page.getByRole('tab', { name: /안내 메일/, selected: true }).waitFor()
    await writing.fill('몇일 뒤에 보냅니다.')
    assert.match(await read(status), /저장 안 된 문서 1개/)
    if (narrow) await page.getByRole('button', { name: '도우미 열기' }).click()
    await page.getByRole('button', { name: '맞춤법 보기' }).click()
    await page.getByRole('button', { name: '모두 고치기' }).click()
    if (narrow) await page.keyboard.press('Escape')
    await page.waitForFunction(() => document.querySelector('.writing-text')?.value === '며칠 뒤에 보냅니다.')
    await writing.press('ControlOrMeta+s')
    await page.waitForFunction(selector => document.querySelector(selector).textContent.includes('모두 저장됨'), status)
    if (narrow) await page.getByRole('button', { name: '문서 목록 열기' }).click()
    await page.getByRole('treeitem', { name: '권한.md' }).click()
    await page.getByRole('tab', { name: /권한/, selected: true }).waitFor()
    if (narrow) await page.getByRole('dialog', { name: '문서 목록' }).waitFor({ state: 'hidden' })
    await page.getByRole('button', { name: '권한.md 닫기' }).click()
    await page.getByRole('tab', { name: /권한/ }).waitFor({ state: 'detached' })
  },
  async product(page) {
    const total = page.locator('.shop-total'), add = page.getByRole('button', { name: '담기', exact: true })
    assert.equal(await height(add), 52, 'a large button of the spacious shop is 52px high')
    await page.getByRole('radio', { name: /열다섯 송이/ }).click()
    await page.getByRole('radio', { name: '꽃병' }).click()
    await page.waitForFunction(() => document.querySelector('.shop-total').textContent.includes('57,000'))
    await add.click()
    const cart = page.getByRole('dialog', { name: '장바구니' })
    await cart.getByText('열다섯 송이, 꽃병 포장', { exact: false }).waitFor()
    await cart.getByRole('button', { name: '주문하기' }).click()
    await cart.getByText('주문을 받았습니다', { exact: false }).waitFor()
    await page.keyboard.press('Escape')
    await cart.waitFor({ state: 'hidden' })
    assert.ok(await total.isVisible())
  },
}

/** Everything a reader can press is inside the window, so nothing is cut at its edge. */
const cut = page => page.evaluate(() => [...document.querySelectorAll('button, input, a, [role="tab"], [role="treeitem"]')].flatMap((element) => {
  const { left, right, width } = element.getBoundingClientRect()
  // A row of tabs that scrolls sideways keeps the rest of them outside, and a panel leaves through the edge.
  const outside = element.closest('[role="tablist"], [data-state="closed"], [inert]')
  if (width < 2 || !element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || outside || left >= -1 && right <= innerWidth + 1) return []
  return `${element.getAttribute('aria-label') ?? element.textContent.trim()} at ${Math.round(left)} to ${Math.round(right)}`
}))

async function verify(browser, url, screen, size) {
  const page = await browser.newPage({ viewport: windows[size], locale: 'ko-KR' }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  try {
    await page.goto(`${url}/showcase/${screen}`, { waitUntil: 'networkidle' })
    page.setDefaultTimeout(8000)
    await screens[screen](page, size === 'narrow')
    const { scrolls, width } = await page.evaluate(() => ({ scrolls: document.documentElement.scrollWidth, width: innerWidth }))
    if (scrolls > width) errors.push(`the page is ${scrolls}px wide in a window of ${width}px`)
    errors.push(...await cut(page))
  } catch (error) { errors.push(error.message) }
  finally { await page.close() }
  return errors.map(error => `${browser.browserType().name()}, ${screen}, ${size}: ${error}`)
}

/**
 * A reader who saved an appearance gets the page in it at once. The page without the scripts of the app is what the reader
 * sees while they load, so it has to show its text and look as it does when the app is ready.
 */
async function verifyFirstPaint(browser, url) {
  const saved = { sidebarCollapsed: true, appearance: { dashboard: 'flush', theme: 'dark', accent: 'teal', corners: 'rounded', density: 'spacious' } }
  const look = async (cookie, scripts) => {
    const context = await browser.newContext({ viewport: windows.wide, locale: 'ko-KR' })
    try {
      if (cookie) await context.addCookies([{ name: 'docs-preferences', value: encodeURIComponent(JSON.stringify(cookie)), url }])
      if (!scripts) await context.route(/\/_nuxt\/.*\.js$/, route => route.abort())
      const page = await context.newPage()
      await page.goto(`${url}/components/slider`, { waitUntil: scripts ? 'networkidle' : 'load' })
      if (scripts) await page.waitForFunction(() => !document.documentElement.hasAttribute('data-opus-sidebar-collapsed'))
      return await page.evaluate(() => {
        const title = document.querySelector('h1'), current = document.querySelector('.internal-panel-navigation [aria-current="page"]')
        const style = getComputedStyle(current), box = title.getBoundingClientRect()
        return {
          visible: title.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
          title: [box.x, box.y].map(Math.round).join(' '),
          height: current.getBoundingClientRect().height,
          corners: style.borderRadius,
          accent: style.color,
          ground: getComputedStyle(document.querySelector('.internal-dashboard')).backgroundColor,
        }
      })
    } finally { await context.close() }
  }
  try {
    const [early, ready, plain] = await Promise.all([look(saved, false), look(saved, true), look(undefined, false)])
    assert.ok(early.visible, 'the text shows before the app is ready')
    assert.deepEqual(early, ready, 'the page keeps its look when the app is ready')
    const same = Object.keys(plain).filter(key => key !== 'visible' && plain[key] === early[key])
    assert.deepEqual(same, [], 'each choice of the reader changes the page')
    return []
  } catch (error) { return [`${browser.browserType().name()}, first paint: ${error.message}`] }
}

/** The accent of the two lists beside a page marks the page that is open and no other, also under the pointer. */
async function verifyCurrentPage(browser, url) {
  const page = await browser.newPage({ viewport: windows.wide, locale: 'ko-KR' })
  try {
    await page.goto(`${url}/components/slider`, { waitUntil: 'networkidle' })
    const lists = page.locator('#internal-section-sidebar, .internal-panel-navigation')
    const accented = () => lists.locator('a').evaluateAll((links) => {
      const accent = getComputedStyle(links.find(link => link.getAttribute('aria-current') === 'page')).color
      return links.filter(link => getComputedStyle(link).color === accent).map(link => link.textContent.trim())
    })
    assert.deepEqual(await accented(), ['Slider'])
    const other = page.locator('.internal-panel-navigation').getByRole('link', { name: 'Button', exact: true })
    const color = () => other.evaluate(link => getComputedStyle(link).color), rest = await color()
    await other.hover()
    await page.waitForTimeout(400)
    const name = await page.locator('.internal-panel-navigation .opus-dashboard-nav-group__label').first().evaluate(label => getComputedStyle(label).color)
    assert.notEqual(rest, name, 'an item is lighter than the name of its group')
    assert.equal(await color(), name, 'an item under the pointer has the text color')
    return []
  } catch (error) { return [`${browser.browserType().name()}, current page: ${error.message}`] }
  finally { await page.close() }
}

/** The docs as their host serves them, built again when their sources changed. */
async function serve() {
  const port = await new Promise((resolve, reject) => {
    const probe = createServer().on('error', reject).listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => resolve(port)) })
  })
  const server = spawn(process.execPath, [fileURLToPath(new URL('../serve-docs.mjs', import.meta.url)), String(port)], { stdio: ['ignore', 'pipe', 'inherit'] })
  await new Promise((resolve, reject) => {
    server.once('exit', code => reject(new Error(`the docs server ended with ${code}`)))
    server.stdout.on('data', chunk => { if (String(chunk).includes('docs on ')) resolve() })
  })
  return { url: `http://127.0.0.1:${port}`, close: () => server.kill() }
}

const docs = option('url') === undefined ? await serve() : { url: option('url'), close() {} }
try {
  const problems = (await Promise.all(names.map(async (name) => {
    const executablePath = name === 'chromium' ? process.env['SECTILE_CHROMIUM_PATH'] : undefined
    const browser = await engines[name].launch(executablePath ? { executablePath } : {})
    try {
      return (await Promise.all([
        verifyFirstPaint(browser, docs.url),
        verifyCurrentPage(browser, docs.url),
        ...Object.keys(screens).flatMap(screen => Object.keys(windows).map(size => verify(browser, docs.url, screen, size))),
      ])).flat()
    } finally { await browser.close() }
  }))).flat()
  assert.deepEqual(problems, [])
  console.log(`${Object.keys(screens).length} example screens work in ${names.join(' and ')}, wide and narrow, a saved appearance shows from the first paint, and the accent marks the open page alone`)
} finally { docs.close() }
