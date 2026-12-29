/* What a carousel, a tags input and an editable keep while their application renders. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const window = createTestWindow({ url: 'https://sectile.dev/' })
const { document } = window
Object.assign(globalThis, {
  window, document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement, HTMLFormElement: window.HTMLFormElement,
  HTMLButtonElement: window.HTMLButtonElement, HTMLInputElement: window.HTMLInputElement, HTMLTextAreaElement: window.HTMLTextAreaElement,
  HTMLSelectElement: window.HTMLSelectElement, FormData: window.FormData, SVGElement: window.SVGElement, Event: window.Event,
  MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window),
})
const { createApp, h, nextTick, shallowRef } = await import('vue')
const {
  CarouselIndicator, CarouselIndicatorGroup, CarouselNext, CarouselPause, CarouselPrevious, CarouselRoot, CarouselScroller, CarouselSlide, CarouselViewport,
} = await import('../.verification-dist/carousel.js')
const {
  EditableCancelTrigger, EditableEditTrigger, EditableInput, EditablePreview, EditableRoot, EditableSubmitTrigger,
} = await import('../.verification-dist/editable.js')
const { FormField, FormRoot } = await import('../.verification-dist/form.js')
const { TagsInputClear, TagsInputInput, TagsInputItem, TagsInputItemDelete, TagsInputRoot } = await import('../.verification-dist/tags-input.js')

const settle = async () => { for (let turn = 0; turn < 8; turn += 1) await nextTick() }
const task = () => new Promise((resolve) => { setTimeout(resolve, 0) })

async function mount(render) {
  const host = document.createElement('div'), outside = document.createElement('button'), errors = []
  document.body.append(outside, host)
  const app = createApp({ render })
  app.config.errorHandler = (error) => { errors.push(error.message) }
  app.config.warnHandler = (message) => { errors.push(message) }
  app.mount(host)
  await settle()
  const part = (name) => host.querySelector(`[data-part="${name}"]`)
  return {
    host, outside, errors, part,
    parts: (name) => [...host.querySelectorAll(`[data-part="${name}"]`)],
    async press(key, target = document.activeElement) {
      const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      target.dispatchEvent(event)
      await settle()
      return event.defaultPrevented
    },
    async click(target) { target.click(); await settle() },
    async type(value, target = part('input'), inputType = 'insertText') {
      target.value = value
      target.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType }))
      await settle()
    },
    dispose() { app.unmount(); host.remove(); outside.remove() },
  }
}

/** Counts the time by hand. */
function clock() {
  const turns = new Map()
  let last = 0
  return {
    starts: () => last, pending: () => turns.size,
    schedule: (callback) => { turns.set(last += 1, callback); return last },
    cancel: (token) => { turns.delete(token) },
    async turn() { for (const [token, callback] of [...turns]) { turns.delete(token); callback() } await settle() },
  }
}

const slidesOf = (slides) => [
  h(CarouselViewport, null, () => slides.map((id) => h(CarouselSlide, { key: id, value: id }, () => id))),
  h(CarouselPrevious), h(CarouselNext), h(CarouselPause),
  h(CarouselIndicatorGroup, null, () => slides.map((id) => h(CarouselIndicator, { key: id, value: id }))),
]

test('a carousel turns on time while its application renders with new labels, rules and slides', async () => {
  const scheduler = clock(), renders = shallowRef(0), slides = shallowRef(['a', 'b', 'c']), told = []
  const view = await mount(() => h(CarouselRoot, {
    slides: [...slides.value], defaultValue: 'a', autoplay: { delayMs: 100, scheduler }, policies: { wrap: true },
    getSlideLabel: (id) => `${id} ${renders.value}`, 'onUpdate:modelValue': (id) => { told.push(id) },
  }, () => slidesOf(slides.value)))
  try {
    assert.equal(scheduler.starts(), 1)
    assert.equal(view.part('viewport').getAttribute('aria-live'), 'off')
    renders.value += 1; await settle()
    assert.equal(scheduler.starts(), 1, 'the slide keeps the time that it has left')
    assert.equal(view.part('slide').getAttribute('aria-label'), 'a 1')
    slides.value = ['a', 'n', 'c']; await settle()
    await scheduler.turn()
    assert.deepEqual(told, ['n'])
    assert.equal(view.parts('slide')[1].hidden, false)
    // A new indicator belongs to the carousel as well.
    await view.click(view.parts('indicator')[2])
    assert.deepEqual(told, ['n', 'c'])
    assert.deepEqual(view.errors, [])
  } finally { view.dispose() }
  assert.equal(scheduler.pending(), 0)
})

test('a carousel stays where a person holds it while its application renders, and starts again only through its owner', async () => {
  const scheduler = clock(), paused = shallowRef(false), answers = shallowRef(true), told = []
  const view = await mount(() => h(CarouselRoot, {
    slides: ['a', 'b'], autoplay: { scheduler }, paused: paused.value, getPauseLabel: (still) => still ? 'Play' : 'Pause',
    'onUpdate:paused': (next) => { told.push(next); if (answers.value) paused.value = next },
  }, () => slidesOf(['a', 'b'])))
  try {
    const root = view.part('root')
    root.dispatchEvent(new window.PointerEvent('pointerenter', { pointerType: 'mouse' })); await settle()
    assert.equal(scheduler.pending(), 0)
    // Each render gives new functions.
    answers.value = false; paused.value = true; await settle(); paused.value = false; await settle()
    assert.equal(scheduler.pending(), 0, 'the pointer is still over the carousel')
    root.dispatchEvent(new window.PointerEvent('pointerleave', { pointerType: 'mouse' })); await settle()
    assert.equal(scheduler.pending(), 1)

    const button = view.part('pause')
    await view.click(button)
    assert.deepEqual(told, [true])
    assert.equal(button.getAttribute('aria-label'), 'Pause', 'its owner did not take it')
    answers.value = true
    await view.click(button)
    assert.equal(button.getAttribute('aria-label'), 'Play')
    assert.equal(scheduler.pending(), 0)
    assert.equal(view.part('viewport').getAttribute('aria-live'), 'polite')
    await view.click(button)
    assert.deepEqual(told, [true, true, false])
    assert.equal(button.getAttribute('aria-label'), 'Pause')
  } finally { view.dispose() }
})

test('a carousel keeps the button that leads nowhere for now in the page of the keyboard', async () => {
  const view = await mount(() => h(CarouselRoot, { slides: ['a', 'b'], policies: { wrap: false } }, () => slidesOf(['a', 'b'])))
  try {
    const next = view.part('next')
    next.focus()
    await view.click(next)
    assert.deepEqual([next.disabled, next.getAttribute('aria-disabled')], [false, 'true'])
    assert.equal(document.activeElement === next, true)
    assert.equal(view.part('previous').getAttribute('aria-disabled'), 'false')
  } finally { view.dispose() }
})

/** Gives a scroller slides of 100 pixels, as the layout of a browser would, and scrolls it. */
function layOut(view, extent) {
  const observers = new Set(), sent = []
  let place = 0
  window.ResizeObserver = class {
    observed = new Set()
    constructor(callback) { this.callback = callback; observers.add(this) }
    observe(element) { this.observed.add(element) }
    disconnect() { this.observed.clear() }
  }
  const slides = (element) => [...element.querySelectorAll('[data-part="slide"]')]
  const read = (get) => ({ configurable: true, get() { return get(this) } })
  const properties = {
    clientWidth: read(() => extent), scrollWidth: read((element) => Math.max(extent, slides(element).length * 100)),
    offsetWidth: read(() => 100), offsetLeft: read((element) => slides(element.parentNode).indexOf(element) * 100),
    scrollLeft: read(() => place),
    scrollTo: { configurable: true, value({ left, behavior }) { sent.push([left, behavior]); if (behavior === 'instant') place = left } },
  }
  const { prototype } = window.HTMLElement, before = Object.fromEntries(Object.keys(properties).map((name) => [name, Object.getOwnPropertyDescriptor(prototype, name)]))
  Object.defineProperties(prototype, properties)
  return {
    sent: () => sent.splice(0),
    async resized(next = extent) { extent = next; for (const { observed, callback } of observers) if (observed.size > 0) callback([]); await settle() },
    async scroll(left) { place = left; view().part('scroller').dispatchEvent(new window.Event('scroll')); await settle() },
    observed: () => [...observers].reduce((sum, { observed }) => sum + observed.size, 0),
    restore() {
      delete window.ResizeObserver
      for (const [name, descriptor] of Object.entries(before)) {
        if (descriptor === undefined) delete prototype[name]
        else Object.defineProperty(prototype, name, descriptor)
      }
    },
  }
}
const scrolledOf = (slides) => [
  h(CarouselPause), h(CarouselScroller, { getScrollBehavior: () => 'smooth' }, () => slides.map((id) => h(CarouselSlide, { key: id, value: id }, () => h('a', { href: '#' }, id)))),
  h(CarouselPrevious), h(CarouselNext),
  h(CarouselIndicatorGroup, null, () => slides.map((id) => h(CarouselIndicator, { key: id, value: id }))),
]

test('a person who scrolls the slides changes the value of the owner, whose renders do not disturb the slides', async () => {
  let view
  const page = layOut(() => view, 100), value = shallowRef('a'), slides = shallowRef(['a', 'b', 'c', 'd']), told = []
  view = await mount(() => h(CarouselRoot, {
    slides: [...slides.value], modelValue: value.value, label: `Photos, ${value.value}`, getSlideLabel: (id) => `Photo ${id}`,
    'onUpdate:modelValue': (id) => { told.push(id); value.value = id },
  }, () => scrolledOf(slides.value)))
  const inView = () => view.parts('indicator').map((dot) => dot.hasAttribute('data-in-view') ? '1' : '0').join('')
  const reachable = () => view.parts('slide').map((slide) => slide.inert === true ? '0' : '1').join('')
  try {
    assert.deepEqual([view.parts('slide').map(({ hidden }) => hidden), inView()], [[false, false, false, false], '1000'])
    await page.resized()
    assert.deepEqual([reachable(), page.sent()], ['1000', [[0, 'instant']]])
    await page.scroll(60)
    await page.scroll(100)
    assert.deepEqual([told, page.sent(), inView()], [['b'], [], '0100'])
    await new Promise((resolve) => { setTimeout(resolve, 200) })
    assert.equal(reachable(), '0100')

    await view.click(view.part('next'))
    assert.deepEqual([told, page.sent(), reachable()], [['b', 'c'], [[200, 'smooth']], '0010'])
    await page.scroll(200)
    value.value = 'a'; await settle()
    assert.deepEqual([told.length, page.sent()], [2, [[0, 'smooth']]])
    await page.scroll(0)

    await page.resized(250)
    assert.deepEqual([inView(), reachable(), view.part('scroller').getAttribute('aria-live')], ['1100', '1110', 'polite'])
    await view.click(view.part('next'))
    assert.deepEqual([told.at(-1), inView(), page.sent()], ['c', '0011', [[0, 'instant'], [150, 'smooth']]])
    slides.value = ['d', 'a']; await settle(); await page.resized()
    assert.deepEqual([value.value, view.parts('slide').length, inView(), reachable()], ['a', 2, '11', '11'])
    assert.deepEqual(view.errors, [])
  } finally { view.dispose(); page.restore() }
  assert.equal(page.observed(), 0)
})

const tagsOf = (value) => [
  ...value.map((tag, index) => h(TagsInputItem, { key: tag, index }, () => h(TagsInputItemDelete))), h(TagsInputInput), h(TagsInputClear),
]

test('a tags input follows its owner without losing the person who is on a tag', async () => {
  const value = shallowRef(['a', 'b', 'c']), told = [], said = []
  const view = await mount(() => h(TagsInputRoot, {
    modelValue: value.value, 'onUpdate:modelValue': (next) => { told.push(next); value.value = next },
    onAnnounce: ({ added, removed, skipped }) => { said.push([added, removed, skipped]) },
  }, { default: (state) => tagsOf(state.value) }))
  const at = () => view.parts('item-delete').findIndex((element) => element === document.activeElement)
  try {
    view.part('input').focus()
    await view.press('ArrowLeft')
    assert.equal(at(), 2)
    value.value = ['a', 'c']; await settle()
    assert.equal(at(), 1, 'the tag moved with the person on it')
    assert.equal(view.parts('item-delete')[1].tabIndex, 0)
    value.value = ['a']; await settle()
    assert.equal(at(), 0, 'the last tag takes the place of the one that is gone')
    assert.deepEqual([told, said], [[], []])
    value.value = ['a', 'b', 'c']; await settle()
    await view.click(view.part('clear'))
    assert.deepEqual(told, [[]], 'one step takes all tags')
    assert.deepEqual(said, [[[], ['a', 'b', 'c'], []]])
    assert.equal(document.activeElement === view.part('input'), true)
    assert.deepEqual(view.errors, [])
  } finally { view.dispose() }
})

test('a tags input hears of a list that its owner changes in place', async () => {
  const { reactive } = await import('vue')
  const value = reactive(['a'])
  const view = await mount(() => h(TagsInputRoot, { modelValue: value }, { default: (state) => tagsOf(state.value) }))
  try {
    value.push('b'); await settle()
    assert.equal(view.parts('item').length, 2)
    value.splice(0, 1); await settle()
    assert.equal(view.part('item-delete').getAttribute('aria-label'), 'Remove b')
  } finally { view.dispose() }
})

test('a tags input keeps a text that is being composed while its application renders with new rules', async () => {
  const limit = shallowRef(5), text = shallowRef(''), told = []
  const view = await mount(() => h(TagsInputRoot, {
    defaultValue: ['a'], inputValue: text.value, policies: { maxTags: limit.value, normalize: (tag) => tag.trim() },
    'onUpdate:inputValue': (next) => { text.value = next }, 'onUpdate:modelValue': (next) => { told.push(next) },
  }, { default: (state) => tagsOf(state.value) }))
  try {
    const input = view.part('input')
    input.focus()
    input.dispatchEvent(new window.CompositionEvent('compositionstart', { bubbles: true }))
    input.value = '한'
    input.dispatchEvent(new window.InputEvent('input', { bubbles: true, isComposing: true }))
    limit.value = 2; await settle()
    assert.equal(input.value, '한')
    input.dispatchEvent(new window.CompositionEvent('compositionend', { bubbles: true, data: '한' })); await settle()
    assert.equal(text.value, '한')
    assert.equal(view.part('input') === input, true)
    await view.press('Enter', input)
    assert.deepEqual(told, [['a', '한']])
    assert.deepEqual([text.value, input.value], ['', ''])
    await view.type('b', input); await view.press('Enter', input)
    assert.deepEqual([told.length, input.value], [1, 'b'], 'the new limit holds')
  } finally { view.dispose() }
})

test('a tags input goes back to its first tags and text with its form', async () => {
  const view = await mount(() => h(FormRoot, null, () => h(FormField, { name: 'tags' }, () =>
    h(TagsInputRoot, { defaultValue: ['a'], defaultInputValue: 'typed' }, { default: (state) => tagsOf(state.value) }))))
  try {
    const input = view.part('input')
    assert.equal(input.value, 'typed')
    await view.press('Enter', input)
    assert.deepEqual([view.parts('item').length, input.value], [2, ''])
    view.host.querySelector('form').reset(); await task(); await settle()
    assert.deepEqual([view.parts('item').length, input.value], [1, 'typed'])
    // The text can be changed as before.
    await view.type('typed,'); await settle()
    assert.deepEqual([view.parts('item').length, input.value], [2, ''])
  } finally { view.dispose() }
})

const editorOf = (props = {}) => [
  h(EditablePreview, { key: props.preview }), h(EditableInput, { multiline: props.multiline ?? false }),
  h(EditableEditTrigger), h(EditableSubmitTrigger), h(EditableCancelTrigger),
]

test('an editable goes on with its text when the page gives it other elements and rules', async () => {
  const given = shallowRef({ multiline: false, preview: 'one' }), told = [], states = []
  const view = await mount(() => h(EditableRoot, {
    defaultValue: 'first', policies: { validate: (text) => text.length > 0 }, submitOnBlur: true, 'onUpdate:modelValue': (next) => { told.push(next) },
  }, { default: (state) => { states.push(state); return editorOf(given.value) } }))
  try {
    await view.click(view.part('preview'))
    await view.type('second')
    given.value = { multiline: true, preview: 'one' }; await settle()
    const area = view.part('input')
    assert.deepEqual([area.tagName, area.value, area.hidden], ['TEXTAREA', 'second', false])
    assert.equal(document.activeElement === area, true)
    assert.deepEqual(told, [], 'an element that is only replaced leaves nobody')
    given.value = { multiline: true, preview: 'two' }; await settle()
    await view.click(view.part('submit-trigger'))
    assert.deepEqual(told, ['second'])
    assert.equal(document.activeElement === view.part('preview'), true)
    await view.press('Enter')
    assert.equal(states.at(-1).editing, true, 'the new preview opens an edit')
    await view.type('')
    assert.equal(states.at(-1).invalid, true)
    assert.deepEqual(view.errors, [])
  } finally { view.dispose() }
})

test('an editable that can no longer be edited ends the edit and tells its owner', async () => {
  const disabled = shallowRef(false), readonly = shallowRef(false), told = [], editing = []
  const view = await mount(() => h(EditableRoot, {
    modelValue: 'first', disabled: disabled.value, readonly: readonly.value, submitOnBlur: true,
    'onUpdate:modelValue': (next) => { told.push(next) }, onEditingChange: (next) => { editing.push(next) },
  }, () => editorOf()))
  try {
    await view.click(view.part('preview')); await view.type('second')
    readonly.value = true; await settle()
    assert.deepEqual([view.part('input').hidden, view.part('input').value], [true, 'first'])
    assert.equal(document.activeElement === view.part('preview'), true)
    assert.deepEqual([told, editing], [[], [true, false]])
    assert.deepEqual(view.errors, [])
  } finally { view.dispose() }
})

test('a form submits what an open editable commits, and a refused text keeps it', async () => {
  const sent = []
  const view = await mount(() => h(FormRoot, { onSubmit: ({ values }) => { sent.push(values) } }, () => [
    h(FormField, { name: 'title', messages: (issue) => `ko:${issue}` }, () => h(EditableRoot, {
      defaultValue: 'first', policies: { normalize: (text) => text.trim(), validate: (text) => text.length > 2 },
    }, () => editorOf())),
    h('button', { type: 'submit' }),
  ]))
  try {
    const form = view.host.querySelector('form'), input = view.part('input')
    await view.click(view.part('preview')); await view.type(' ab ')
    form.requestSubmit(); await task(); await settle()
    assert.deepEqual(sent, [])
    assert.equal(input.validationMessage, 'ko:invalid-format')
    await view.type(' abc ')
    assert.equal(input.validationMessage, '')
    form.requestSubmit(); await task(); await settle()
    assert.deepEqual(sent.map(({ title }) => title), ['abc'])
    assert.equal(input.hidden, true)

    await view.click(view.part('preview')); await view.type('later')
    form.reset(); await task(); await settle()
    assert.deepEqual([input.hidden, input.value], [true, 'first'])
    assert.deepEqual(view.errors, [])
  } finally { view.dispose() }
})
