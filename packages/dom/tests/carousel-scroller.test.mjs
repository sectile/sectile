import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { unwrap } from '@sectile/core/result'
import { connectCarousel, connectCarouselScroller, createCarouselController } from '../.verification-dist/carousel.js'

const SLIDES = ['a', 'b', 'c', 'd', 'e']

/**
 * A page that lays slides of one size out and scrolls them. It tells of a new size and of a scroll when the test says so,
 * and a smooth scroll goes only as far as the test lets it.
 */
function onPage(t, { slides = SLIDES, size = 100, gap = 0, extent = size, way = 1, orientation, owner = 'none', ...options } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const window = new Window({ url: 'https://sectile.dev/carousel' }), { document } = window
  t.after(() => window.happyDOM.close())
  const vertical = orientation === 'vertical', layout = { size, gap, extent, slides }
  const observers = new Set(), scrolls = [], heard = []
  window.ResizeObserver = class {
    observed = new Set()
    constructor(callback) { this.callback = callback; observers.add(this) }
    observe(element) { this.observed.add(element) }
    disconnect() { this.observed.clear() }
  }
  const names = vertical
    ? { client: 'clientHeight', full: 'scrollHeight', offset: 'offsetTop', length: 'offsetHeight', scroll: 'scrollTop' }
    : { client: 'clientWidth', full: 'scrollWidth', offset: 'offsetLeft', length: 'offsetWidth', scroll: 'scrollLeft' }
  const root = document.createElement('section'), scroller = document.createElement('div')
  document.body.append(root)
  root.append(scroller)
  let place = 0
  const full = () => Math.max(layout.extent, layout.slides.length * (layout.size + layout.gap) - layout.gap)
  Object.defineProperties(scroller, {
    [names.client]: { get: () => layout.extent }, [names.full]: { get: () => layout.extent === 0 ? 0 : full() },
    [names.scroll]: { get: () => place },
    scrollTo: { value: ({ behavior, ...to }) => {
      const offset = to[vertical ? 'top' : 'left']
      scrolls.push([offset, behavior])
      if (behavior === 'instant') place = offset
    } },
  })
  const elements = new Map()
  const slide = (id) => {
    if (elements.has(id)) return elements.get(id)
    const element = document.createElement('div')
    element.append(document.createElement('button'))
    Object.defineProperties(element, {
      [names.offset]: { get: () => way * layout.slides.indexOf(id) * (layout.size + layout.gap) },
      [names.length]: { get: () => layout.extent === 0 ? 0 : layout.size },
      inert: { value: false, writable: true },
    })
    elements.set(id, element)
    return element
  }

  const held = { value: 'a' }
  const controller = unwrap(createCarouselController({
    slides, ...(orientation === undefined ? {} : { orientation }), ...options, ...(owner === 'none' ? {} : held),
    onValueChange: (value) => { heard.push(value); held.value = owner === 'accepts' ? value : held.value },
    onPausedChange: (paused) => { heard.push(paused ? 'paused' : 'resumed') },
  }))
  const carousel = connectCarousel({ controller, root })
  const connect = (more) => {
    const connection = connectCarouselScroller({ controller, scroller, handleEvent: (event) => { carousel.handleEvent(event) }, ...more })
    for (const id of layout.slides) { scroller.append(slide(id)); connection.setSlide(slide(id), id) }
    return connection
  }
  const resized = () => { for (const observer of observers) if (observer.observed.size > 0) observer.callback([]) }
  return {
    window, document, controller, carousel, scroller, slide, heard, connect, resized, observers,
    current: () => controller.getSnapshot().state.cursor.current,
    /** Where the page sent the slides since the last question. */
    sent: () => scrolls.splice(0),
    /** The browser scrolls to these places, one frame after the other. */
    scroll: (...places) => { for (const next of places) { place = next; scroller.dispatchEvent(new window.Event('scroll')) } },
    touch: () => { scroller.dispatchEvent(new window.Event('touchstart')) },
    wait: (delayMs) => { t.mock.timers.tick(delayMs) },
    answer: () => { unwrap(carousel.syncControlledValues(held)) },
    lay: (change) => { Object.assign(layout, change) },
    move: (next) => { place = next },
    reachable: () => layout.slides.filter((id) => !slide(id).inert).join(''),
  }
}

test('the slide that a person scrolls to becomes the current one, once and halfway', (t) => {
  const page = onPage(t), connection = page.connect()
  page.resized()
  assert.deepEqual([page.current(), page.reachable(), page.sent()], ['a', 'a', [[0, 'instant']]])
  page.scroll(20, 40, 49)
  assert.deepEqual(page.heard, [])
  page.scroll(60, 80, 100)
  assert.deepEqual([page.heard, page.current()], [['b'], 'b'])
  assert.equal(page.reachable(), 'a', 'nothing changes in the slides while they move')
  page.wait(150)
  assert.deepEqual([page.reachable(), page.sent()], ['b', []])
  page.scroll(160, 260, 400)
  page.wait(150)
  assert.deepEqual([page.heard, page.reachable()], [['b', 'c', 'd', 'e'], 'e'])
  page.scroll(380, 400)
  page.wait(150)
  assert.deepEqual([page.heard.length, page.sent()], [4, []])
  connection.disconnect()
})

test('a slide that becomes current in another way is scrolled to, and the ones on the way are not told', (t) => {
  const page = onPage(t), connection = page.connect()
  page.resized()
  page.sent()
  page.carousel.handleEvent('last')
  assert.deepEqual([page.sent(), page.reachable(), page.heard], [[[400, 'smooth']], 'e', ['e']])
  page.scroll(100, 200, 300, 399.5, 400)
  page.wait(1000)
  assert.deepEqual([page.heard, page.current(), page.sent()], [['e'], 'e', []])
  // Another press while the slides move sends them on.
  page.carousel.handleEvent('previous')
  page.scroll(390, 330)
  page.carousel.handleEvent('previous')
  page.scroll(320, 200)
  page.wait(1000)
  assert.deepEqual([page.sent(), page.heard], [[[300, 'smooth'], [200, 'smooth']], ['e', 'd', 'c']])
  connection.disconnect()
})

test('a person who takes the slides on their way says where they go', (t) => {
  const page = onPage(t), connection = page.connect()
  page.resized()
  page.carousel.handleEvent({ type: 'focus', id: 'd' })
  page.sent()
  page.scroll(50, 150)
  page.touch()
  // The way to the slide goes on, as the finger may only scroll the page.
  page.scroll(180)
  assert.deepEqual(page.heard, ['d'])
  page.scroll(140, 100)
  page.wait(150)
  assert.deepEqual([page.heard, page.current(), page.sent(), page.reachable()], [['d', 'b'], 'b', [], 'b'])
  connection.disconnect()
})

test('slides that stop on their way without a person, or do not begin, are put in their place', (t) => {
  const page = onPage(t), connection = page.connect()
  page.resized()
  page.sent()
  page.carousel.handleEvent('next')
  page.wait(1000)
  page.carousel.handleEvent('next')
  page.scroll(110, 130)
  page.wait(150)
  assert.deepEqual(page.sent(), [[100, 'smooth'], [100, 'instant'], [200, 'smooth'], [200, 'instant']])
  page.scroll(200)
  page.wait(5000)
  assert.deepEqual([page.heard, page.sent()], [['b', 'c'], []])
  connection.disconnect()
})

test('a slide that its owner refuses goes back, and an answer that comes later does not move the slides twice', (t) => {
  const refusing = onPage(t, { owner: 'refuses' }), connection = refusing.connect()
  refusing.resized()
  refusing.sent()
  refusing.scroll(60, 100)
  refusing.answer()
  assert.deepEqual([refusing.heard, refusing.current(), refusing.sent()], [['b'], 'a', []])
  refusing.wait(150)
  assert.deepEqual(refusing.sent(), [[0, 'smooth']])
  connection.disconnect()

  t.mock.timers.reset()
  const accepting = onPage(t, { owner: 'accepts' }), other = accepting.connect()
  accepting.resized()
  accepting.sent()
  accepting.scroll(60)
  accepting.answer()
  accepting.scroll(100)
  accepting.wait(150)
  assert.deepEqual([accepting.heard, accepting.current(), accepting.sent(), accepting.reachable()], [['b'], 'b', [], 'b'])
  other.disconnect()
})

test('a button that is pressed while a person still moves the slides wins', (t) => {
  const page = onPage(t), connection = page.connect()
  page.resized()
  page.scroll(60, 100)
  page.sent()
  page.carousel.handleEvent('last')
  assert.deepEqual(page.sent(), [[400, 'smooth']])
  page.scroll(150, 300, 400)
  assert.deepEqual(page.heard, ['b', 'e'])
  connection.disconnect()
})

test('a person who begins to scroll stops the rotation', (t) => {
  const scheduler = { schedule: () => 1, cancel: () => {} }
  for (const [stopOnInteraction, heard] of [[true, ['paused']], [false, []]]) {
    const page = onPage(t, { autoplay: { scheduler, stopOnInteraction } }), connection = page.connect()
    page.resized()
    page.scroll(10, 0)
    assert.deepEqual(page.heard, heard)
    connection.disconnect()
    t.mock.timers.reset()
  }
})

test('several slides are shown together, as many as fit, and the end of the way shows the last ones', (t) => {
  const page = onPage(t, { size: 100, gap: 10, extent: 250, policies: { wrap: false } }), connection = page.connect()
  page.resized()
  assert.deepEqual([page.controller.getPosition().visible, page.reachable()], [2, 'abc'])
  page.sent()
  page.carousel.handleEvent('next')
  assert.deepEqual([page.current(), page.sent(), page.reachable()], ['c', [[220, 'smooth']], 'cde'])
  page.scroll(220)
  page.carousel.handleEvent('next')
  assert.deepEqual([page.current(), page.sent(), page.controller.canMove('next')], ['d', [[290, 'smooth']], false])
  page.scroll(290)
  assert.equal(page.reachable(), 'cde', 'a slide of which a part is shown can be pressed')
  // The last one is shown already.
  page.carousel.handleEvent({ type: 'focus', id: 'e' })
  assert.deepEqual([page.current(), page.sent()], ['e', []])
  page.scroll(280, 290)
  page.wait(150)
  assert.equal(page.current(), 'e')
  page.lay({ extent: 1000 })
  page.move(0)
  page.resized()
  assert.deepEqual([page.controller.getPosition().visible, page.reachable(), page.current()], [5, 'abcde', 'e'])
  assert.deepEqual(page.heard, ['c', 'd', 'e'])
  connection.disconnect()
})

test('another size keeps the current slide in its place at once and tells nobody', (t) => {
  const page = onPage(t, { defaultValue: 'c' }), connection = page.connect()
  page.resized()
  assert.deepEqual(page.sent(), [[200, 'instant']])
  page.lay({ size: 180, extent: 180 })
  page.resized()
  assert.deepEqual(page.sent(), [[360, 'instant']])
  // The browser may scroll before it tells of the size.
  page.lay({ size: 90, extent: 90 })
  page.scroll(300)
  page.scroll(180)
  page.resized()
  assert.deepEqual([page.sent(), page.heard, page.current()], [[[180, 'instant']], [], 'c'])
  // A tab that is not shown has no sizes, and a browser may forget the place.
  page.lay({ extent: 0 })
  page.resized()
  page.carousel.handleEvent('next')
  page.lay({ extent: 90 })
  page.scroll(0)
  page.resized()
  assert.deepEqual([page.sent(), page.heard, page.current()], [[[270, 'instant']], ['d'], 'd'])
  connection.disconnect()
})

test('other slides keep the current one in its place, and new names do not disturb a person', (t) => {
  const page = onPage(t, { defaultValue: 'b' }), connection = page.connect()
  page.resized()
  page.sent()
  page.scroll(160)
  unwrap(page.carousel.configure({ slides: [...SLIDES], label: 'Photos' }))
  page.scroll(200)
  assert.deepEqual([page.current(), page.sent()], ['c', []])
  page.wait(150)

  const next = ['z', ...SLIDES]
  page.lay({ slides: next })
  unwrap(page.carousel.configure({ slides: next }))
  connection.setSlide(page.slide('z'), 'z')
  page.resized()
  assert.deepEqual([page.current(), page.sent(), page.reachable()], ['c', [[300, 'instant']], 'c'])
  page.lay({ slides: ['z', 'a'] })
  unwrap(page.carousel.configure({ slides: ['z', 'a'] }))
  for (const id of ['b', 'c', 'd', 'e']) connection.releaseSlide(page.slide(id), id)
  page.resized()
  assert.deepEqual([page.current(), page.sent(), page.reachable()], ['a', [[100, 'instant']], 'a'])
  connection.disconnect()
})

test('slides that a person scrolled before the scripts came stay there', (t) => {
  const page = onPage(t, { owner: 'accepts' })
  page.move(200)
  const connection = page.connect()
  page.resized()
  page.answer()
  page.wait(150)
  assert.deepEqual([page.heard, page.current(), page.sent(), page.reachable()], [['c'], 'c', [], 'c'])
  connection.disconnect()
  // A page that comes back shows what its owner chose meanwhile.
  page.controller.handleEvent('first')
  page.answer()
  const again = page.connect()
  page.resized()
  assert.deepEqual([page.current(), page.sent()], ['a', [[0, 'instant']]])
  again.disconnect()
})

test('nobody moved the slides where a style sheet begins with the current one', (t) => {
  const page = onPage(t, { owner: 'accepts' })
  page.controller.handleEvent('last')
  page.answer()
  page.move(400)
  const connection = page.connect(), before = page.heard.length
  page.resized()
  page.wait(150)
  assert.deepEqual([page.heard.slice(before), page.current(), page.reachable()], [[], 'e', 'e'])
  connection.disconnect()
})

test('slides from right to left and from top to bottom', (t) => {
  for (const options of [{ way: -1, direction: 'rtl' }, { orientation: 'vertical' }]) {
    const page = onPage(t, options), connection = page.connect(), sign = options.way ?? 1
    page.resized()
    page.sent()
    page.scroll(60 * sign, 100 * sign)
    page.wait(150)
    page.carousel.handleEvent('last')
    assert.deepEqual([page.heard, page.sent(), page.reachable()], [['b', 'e'], [[400 * sign, 'smooth']], 'e'], JSON.stringify(options))
    connection.disconnect()
    t.mock.timers.reset()
  }
})

test('less motion, or none at all', (t) => {
  const page = onPage(t)
  let reduced = false
  page.window.matchMedia = () => ({ matches: reduced })
  const connection = page.connect()
  page.resized()
  page.sent()
  page.carousel.handleEvent('next')
  page.scroll(100)
  reduced = true
  page.carousel.handleEvent('next')
  assert.deepEqual(page.sent(), [[100, 'smooth'], [200, 'instant']])
  connection.disconnect()
  const still = page.connect({ getScrollBehavior: (scroller) => scroller === page.scroller ? 'instant' : 'smooth' })
  page.resized()
  page.carousel.handleEvent('next')
  assert.deepEqual(page.sent().at(-1), [300, 'instant'])
  still.disconnect()
})

test('a slide keeps the focus that it has, and a connection that ends leaves nothing behind', (t) => {
  const page = onPage(t), connection = page.connect()
  page.resized()
  page.slide('a').firstChild.focus()
  page.carousel.handleEvent('next')
  assert.equal(page.reachable(), 'ab')
  page.document.activeElement.blur()
  page.carousel.handleEvent('next')
  assert.equal(page.reachable(), 'c')
  connection.disconnect()
  assert.equal(page.reachable(), 'abcde')
  page.sent()
  page.scroll(400)
  page.carousel.handleEvent('next')
  page.wait(5000)
  assert.deepEqual([page.sent(), page.heard, [...page.observers].every(({ observed }) => observed.size === 0)], [[], ['b', 'c', 'd'], true])
  // Connections that come and go keep one listener each.
  for (let turn = 0; turn < 20; turn += 1) page.connect().disconnect()
  const last = page.connect()
  page.resized()
  page.sent()
  page.scroll(400)
  assert.deepEqual(page.heard, ['b', 'c', 'd', 'e'])
  last.disconnect()
})
