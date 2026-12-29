import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createOverflowReveal, placeWholeText } from '../.verification-dist/overflow-reveal.js'

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms) })

/** A list of boxes, each with the width of its line. Its connection waits for no time, so a rest ends in the next task. */
function fixture(t, texts, { covers = false, direction = 'ltr', prepares = false } = {}) {
  const window = new Window({ url: 'http://localhost/' }), { document } = window
  const sizes = new Set()
  window.ResizeObserver = class {
    constructor(callback) { this.callback = callback; this.targets = new Set(); sizes.add(this) }
    observe(target) { this.targets.add(target); this.callback([]) }
    disconnect() { this.targets.clear() }
  }
  const root = document.createElement('div')
  root.style.direction = direction
  document.body.append(root)
  const boxes = texts.map(([html, width]) => {
    const box = document.createElement('p')
    box.innerHTML = html
    box.measured = 0
    Object.defineProperty(box, 'clientWidth', { get: () => box.width ?? 100 })
    Object.defineProperty(box, 'scrollWidth', { get: () => { box.measured += 1; return width } })
    root.append(box)
    return box
  })
  const log = []
  const connection = createOverflowReveal({
    root, delay: 0,
    find: (target) => target.closest('p'),
    ...(prepares && { prepare: (box) => {
      const name = boxes.indexOf(box)
      log.push(`prepare ${name}`)
      return () => { log.push(`put back ${name}`) }
    } }),
    show: ({ box, hidden, direction }) => {
      const name = boxes.indexOf(box)
      log.push(`show ${name} ${hidden} ${direction}`)
      return { covers, hide: () => { log.push(`hide ${name}`) } }
    },
  })
  const point = (type, target, init = {}) => target.dispatchEvent(new window.PointerEvent(type, { bubbles: true, pointerType: 'mouse', ...init }))
  t.after(() => { connection.disconnect(); return window.happyDOM.close() })
  return {
    window, document, root, boxes, log, connection, point,
    take: () => log.splice(0),
    /** The boxes a resize is followed on. */
    followed: () => [...sizes].flatMap((observer) => [...observer.targets]).map((box) => boxes.indexOf(box)),
    resized: () => { for (const observer of sizes) if (observer.targets.size > 0) observer.callback([]) },
    rest: async (target, init) => { point('pointerover', target, init); await wait(5) },
  }
}

test('a rest shows text that is cut off, once, and leaving puts it back', async (t) => {
  const { boxes, take, rest, point, followed } = fixture(t, [['long <b>text</b>', 160], ['short', 100], ['longer', 180]])
  await rest(boxes[0])
  assert.deepEqual(take(), ['show 0 60 ltr'])
  assert.deepEqual(followed(), [0], 'only the box under the pointer is observed')
  await rest(boxes[0].querySelector('b'))
  assert.deepEqual(take(), [], 'a move inside the box starts nothing new')
  await rest(boxes[1])
  assert.deepEqual(take(), ['hide 0'], 'text that fits is not shown')
  assert.equal(boxes[1].measured, 1)
  await rest(boxes[2])
  point('pointerout', boxes[2])
  await wait(5)
  assert.deepEqual(take(), ['show 2 80 ltr', 'hide 2'])
  assert.deepEqual(followed(), [])
})

test('a passing pointer, a finger and a drag measure nothing', async (t) => {
  const { boxes, take, rest, point } = fixture(t, [['one', 160], ['two', 160]])
  point('pointerover', boxes[0])
  point('pointerover', boxes[1])
  point('pointerout', boxes[1])
  await wait(5)
  await rest(boxes[0], { pointerType: 'touch' })
  await rest(boxes[0], { buttons: 1 })
  assert.deepEqual(take(), [])
  assert.deepEqual(boxes.map((box) => box.measured), [0, 0])
})

test('a box is prepared as soon as the pointer comes, and put back when it leaves', async (t) => {
  const { boxes, take, rest, point, connection } = fixture(t, [['one', 160], ['short', 100], ['<a href="/two">two</a>', 160]], { prepares: true })
  point('pointerover', boxes[0])
  assert.deepEqual([take(), boxes[0].measured], [['prepare 0'], 0], 'before the delay and without a measurement')
  await wait(5)
  assert.deepEqual(take(), ['show 0 60 ltr'])
  await rest(boxes[1])
  assert.deepEqual(take(), ['hide 0', 'put back 0', 'prepare 1'], 'text that fits is prepared too')
  await rest(boxes[2])
  assert.deepEqual(take(), ['put back 1'], 'a control stays as it is')
  await rest(boxes[0], { pointerType: 'touch' })
  assert.deepEqual(take(), [])
  await rest(boxes[0])
  boxes[0].textContent = 'another'
  await wait(10)
  assert.deepEqual(take(), ['prepare 0', 'show 0 60 ltr', 'hide 0', 'put back 0', 'prepare 0', 'show 0 60 ltr'])
  connection.disconnect()
  assert.deepEqual(take(), ['hide 0', 'put back 0'])
})

test('text that holds a control stays where it is', async (t) => {
  const { boxes, take, rest } = fixture(t, [['<a href="/one">one</a>', 160], ['<span tabindex="-1">two</span>', 160]])
  for (const box of boxes) await rest(box)
  assert.deepEqual(take(), [])
})

test('a focus that is visible rests on its box too, and the pointer goes first', async (t) => {
  const { document, boxes, take, rest, point } = fixture(t, [['one', 160], ['two', 160]], { direction: 'rtl' })
  boxes[0].tabIndex = 0
  let visible = true
  boxes[0].matches = (selector) => selector === ':focus-visible' ? visible && document.activeElement === boxes[0] : false
  boxes[0].focus()
  await wait(40)
  assert.deepEqual(take(), ['show 0 60 rtl'])
  await rest(boxes[1])
  assert.deepEqual(take(), ['hide 0', 'show 1 60 rtl'])
  point('pointerout', boxes[1])
  await wait(5)
  assert.deepEqual(take(), ['hide 1', 'show 0 60 rtl'], 'the focus is still there')
  boxes[0].blur()
  await wait(40)
  assert.deepEqual(take(), ['hide 0'])
  visible = false
  boxes[0].focus()
  await wait(40)
  assert.deepEqual(take(), [], 'a focus that a press left behind is not shown')
})

test('a new text and a new width are measured again', async (t) => {
  const { boxes, take, rest, resized, connection } = fixture(t, [['one', 160]])
  await rest(boxes[0])
  take()
  boxes[0].textContent = 'another'
  await wait(10)
  assert.deepEqual(take(), ['hide 0', 'show 0 60 ltr'])
  resized()
  assert.deepEqual(take(), [], 'the same width changes nothing')
  boxes[0].width = 140
  resized()
  await wait(5)
  assert.deepEqual(take(), ['hide 0', 'show 0 20 ltr'])
  connection.refresh()
  await wait(5)
  assert.deepEqual(take(), ['hide 0', 'show 0 20 ltr'])
})

test('Escape hides text that covers its neighbours and goes no further, and a scroll hides it for a moment', async (t) => {
  const { window, document, boxes, take, rest } = fixture(t, [['one', 160]], { covers: true })
  const heard = []
  document.addEventListener('keydown', (event) => { heard.push(event.key) })
  const press = (key, init) => {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    document.body.dispatchEvent(event)
    return event.defaultPrevented
  }
  await rest(boxes[0])
  take()
  window.dispatchEvent(new window.Event('scroll'))
  assert.deepEqual(take(), ['hide 0'])
  await wait(5)
  assert.deepEqual(take(), ['show 0 60 ltr'])
  assert.deepEqual([press('a'), press('Escape', { isComposing: true }), take()], [false, false, []])
  assert.equal(press('Escape'), true)
  assert.deepEqual([take(), heard.splice(0)], [['hide 0'], ['a', 'Escape']])
  await wait(5)
  assert.deepEqual(take(), [], 'it stays hidden until the pointer rests again')
  assert.equal(press('Escape'), false)
  assert.deepEqual(heard, ['Escape'], 'the next one is for what is below')
  // The pointer is still there: a browser announces it again from the panel that is gone, or from nowhere.
  for (const relatedTarget of [document.createElement('span'), null]) await rest(boxes[0], { relatedTarget })
  assert.deepEqual(take(), [])
  await rest(boxes[0], { relatedTarget: document.body })
  assert.deepEqual(take(), ['show 0 60 ltr'], 'Safari can keep quiet about a pointer that left the panel')
})

test('text that slides in its own box leaves Escape alone, and a connection that ends puts it back', async (t) => {
  const { window, document, boxes, take, rest, connection, followed } = fixture(t, [['one', 160]])
  await rest(boxes[0])
  const event = new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  document.body.dispatchEvent(event)
  assert.deepEqual([event.defaultPrevented, take()], [false, ['show 0 60 ltr']])
  connection.disconnect()
  assert.deepEqual([take(), followed()], [['hide 0'], []])
  await rest(boxes[0])
  assert.deepEqual(take(), [])
})

test('a panel begins where the text begins and stays in the window', (t) => {
  const window = new Window({ url: 'http://localhost/' }), { document } = window
  t.after(() => window.happyDOM.close())
  Object.defineProperties(document.documentElement, { clientWidth: { value: 400 }, clientHeight: { value: 300 } })
  const text = document.createElement('span'), panel = document.createElement('span')
  document.body.append(text, panel)
  let shown = 0
  panel.setAttribute('popover', 'manual')
  panel.showPopover = () => { shown += 1 }
  Object.assign(panel.style, { paddingLeft: '8px', paddingRight: '12px', paddingTop: '4px' })
  Object.defineProperties(panel, { clientLeft: { value: 1 }, clientTop: { value: 1 } })
  const place = (cut, size, direction = 'ltr') => {
    panel.style.direction = direction
    text.getBoundingClientRect = () => new window.DOMRect(cut[0], cut[1], cut[2], 20)
    panel.getBoundingClientRect = () => new window.DOMRect(0, 0, size[0], size[1])
    placeWholeText(panel, text)
    return [panel.style.left, panel.style.top]
  }
  assert.deepEqual(place([50, 60, 100], [200, 30]), ['41px', '55px'])
  assert.deepEqual([shown, panel.style.getPropertyValue('--sectile-position-anchor-width')], [1, '100px'])
  assert.deepEqual(place([150, 60, 100], [200, 30], 'rtl'), ['63px', '55px'], 'the right edges of the texts meet')
  assert.deepEqual(place([300, 290, 80], [200, 30]), ['192px', '262px'])
  assert.deepEqual(place([4, 2, 80], [600, 30]), ['8px', '8px'], 'a panel wider than the window keeps its start')
})
