/* The parts of a settings page, an editor and a shop: a row of settings, a key hint, an avatar, a breadcrumb, a placeholder and the picture of a card. */
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/screen-parts' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLTextAreaElement: window.HTMLTextAreaElement, HTMLSelectElement: window.HTMLSelectElement,
  HTMLButtonElement: window.HTMLButtonElement, HTMLFormElement: window.HTMLFormElement, HTMLFieldSetElement: window.HTMLFieldSetElement,
  HTMLImageElement: window.HTMLImageElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  getComputedStyle: window.getComputedStyle.bind(window),
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver, IntersectionObserver: window.IntersectionObserver,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
const { createApp, createSSRApp, h, nextTick } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const {
  AppProvider, Avatar, Breadcrumb, Button, Card, FormField, Kbd, Menu, RadioGroup, Skeleton, Switch, koMessages,
} = await import('@sectile/opus')

async function mounted(t, content) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render: content })
  app.mount(host)
  t.after(() => { app.unmount(); host.remove() })
  await new Promise(resolve => setTimeout(resolve, 20))
  return host
}
const html = content => renderToString(createSSRApp({ render: content }))

test('a row of settings names and describes its control without a Form', async t => {
  const row = (label, control) => h(FormField, { label, description: `${label} text`, layout: 'row' }, control)
  const host = await mounted(t, () => [
    row('Notifications', () => h(Switch, { modelValue: true })),
    row('Mode', () => h(RadioGroup, { modelValue: 'a', variant: 'segmented', options: [{ value: 'a', label: 'A' }] })),
    row('Export', () => h(Button, () => 'Export')),
  ])
  const [notifications, mode, exported] = host.querySelectorAll('.opus-form-field')
  const named = (field, control) => {
    const text = field.querySelector('.opus-form-field__label')
    const labelled = control.getAttribute('aria-labelledby')?.split(' ').includes(text.id) || text.htmlFor === control.id
    assert.ok(labelled, control.outerHTML)
    assert.ok(control.getAttribute('aria-describedby').split(' ').includes(field.querySelector('.opus-form-field__description').id))
  }
  named(notifications, notifications.querySelector('[role="switch"]'))
  named(mode, mode.querySelector('[role="radiogroup"]'))
  assert.equal(exported.querySelector('.opus-form-field__label').tagName, 'SPAN', 'a button names itself')
  assert.deepEqual([...notifications.children].map(child => child.className.split(' ')[0]), ['opus-form-field__texts', 'opus-form-field__control', 'opus-form-field__error'])
})

test('the browser words the constraint of a field without a Form', async t => {
  const host = await mounted(t, () => h('form', h(FormField, { label: 'Name', required: true }, () => h('input', { name: 'name' }))))
  const invalid = new window.Event('invalid', { cancelable: true })
  host.querySelector('input').dispatchEvent(invalid)
  assert.equal(invalid.defaultPrevented, false)
})

test('a key hint writes a shortcut as the platform does', async t => {
  const hint = async shortcut => (await mounted(t, () => h(Kbd, { shortcut }))).textContent
  const { navigator } = window
  const on = platform => Object.defineProperty(navigator, 'platform', { configurable: true, value: platform })
  const before = navigator.platform
  t.after(() => on(before))
  on('MacIntel')
  assert.equal(await hint('Mod+K'), '⌘K')
  assert.equal(await hint('Shift+Mod+ArrowUp'), '⇧⌘↑')
  on('Win32')
  assert.equal(await hint('Mod+K'), 'Ctrl+K')
  assert.equal(await hint('Primary+Shift+Code:KeyZ'), 'Ctrl+Shift+Z')
  assert.equal(await hint('Mod + K Mod + S'), 'Ctrl+K Ctrl+S')
  assert.equal(await hint('Mod+Plus'), 'Ctrl++')
  assert.equal(await hint('Escape'), 'Esc')
  assert.equal(await hint('⌘K'), '⌘K', 'other text stays as it is')
  const menu = await mounted(t, () => h(Menu, { label: 'Menu', items: [{ id: 'save', label: 'Save', parentID: null, shortcut: 'Mod+S' }] }))
  assert.equal(menu.querySelector('.opus-kbd').textContent, 'Ctrl+S')
  assert.match(await html(() => h(Kbd, () => 'Fn')), />(?:<!--\[-->)?Fn/u)
})

test('one component draws the keys', () => {
  const root = new URL('../src/', import.meta.url)
  const owners = globSync('**/*.{vue,ts,css}', { cwd: root }).filter(file => /<kbd\b|h\('kbd'|[\s>]kbd\b[^-\w]*[{,:]/u.test(readFileSync(new URL(file, root), 'utf8')))
  assert.deepEqual(owners, ['components/kbd/UIKbd.vue'])
})

test('an avatar shows the first letters until its picture is there', async t => {
  const initials = async name => (await mounted(t, () => h(Avatar, { name }))).querySelector('.opus-avatar__fallback').textContent
  assert.equal(await initials('Jane van Doe'), 'JD')
  assert.equal(await initials('김하늘'), '김')
  assert.equal(await initials(' “sectile” '), 'S')
  assert.equal(await initials(''), '')

  const host = await mounted(t, () => [h(Avatar, { name: 'Jane Doe', src: '/jane.png' }), h(Avatar, { name: 'Jane Doe', alt: '' })])
  const [named, beside] = host.children
  assert.equal(named.getAttribute('role'), 'img')
  assert.equal(named.getAttribute('aria-label'), 'Jane Doe')
  assert.equal(named.querySelector('img').alt, '', 'the name is said once')
  const picture = named.querySelector('img')
  assert.equal(picture.hidden, false)
  Object.defineProperties(picture, { complete: { value: true }, decode: { value: () => Promise.reject(new Error('broken')) } })
  picture.dispatchEvent(new window.Event('error'))
  await new Promise(resolve => setTimeout(resolve))
  assert.equal(picture.hidden, true)
  assert.equal(beside.getAttribute('aria-hidden'), 'true')
  assert.equal(beside.getAttribute('role'), null)
})

test('a breadcrumb links every place but the current one', async () => {
  const items = [{ label: 'Home', href: '/' }, { label: 'Team' }, { label: 'Settings', href: '/settings' }]
  const text = await html(() => h(AppProvider, { messages: koMessages }, () => h(Breadcrumb, { items })))
  assert.match(text, /<nav[^>]*aria-label="현재 위치"/u)
  assert.equal([...text.matchAll(/<a\b/gu)].length, 1)
  assert.match(text, /<span[^>]*aria-current="page"[\s\S]*Settings/u)
  assert.equal([...text.matchAll(/opus-breadcrumb__separator/gu)].length, 2)
})

test('a placeholder says nothing and has as many lines as the text', async () => {
  const text = await html(() => [h(Skeleton, { lines: 3 }), h(Skeleton, { shape: 'circle', size: 'sm' })])
  assert.equal([...text.matchAll(/opus-skeleton__line/gu)].length, 3)
  assert.equal([...text.matchAll(/aria-hidden="true"/gu)].length, 2)
  assert.match(text, /data-shape="circle"[^>]*data-opus-control-size="sm"/u)
})

test('the picture of a card stands above its title, and an empty body takes no room', async () => {
  const text = await html(() => h(Card, { title: 'Shirt' }, { media: () => h('img', { src: '/shirt.png', alt: '' }) }))
  assert.ok(text.indexOf('opus-card__media') < text.indexOf('opus-card__title'))
  assert.doesNotMatch(text, /opus-card__body/u)
})

test('the cards of a radio group start at the start edge', async () => {
  const text = await html(() => h(RadioGroup, { variant: 'card', modelValue: null, options: [{ value: 'a', label: 'A' }] }))
  assert.match(text, /data-variant="card"/u)
  const css = readFileSync(new URL('../src/styles/choice.css', import.meta.url), 'utf8')
  assert.doesNotMatch(css, /justify-content:(?!\s*start)/u)
})
