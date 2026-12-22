import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createPopoverHover, createPopupTriggerGroup } from '../.verification-dist/popover.js'

function setup(kind, options = {}) {
  const window = new Window()
  const document = window.document
  const [a, b, disabled] = ['a', 'b', 'c'].map((name) => {
    const button = document.createElement('button')
    button.textContent = name
    document.body.append(button)
    return button
  })
  disabled.disabled = true
  const content = document.createElement('div')
  content.id = 'panel'
  document.body.append(content)
  const proposals = []
  let open = false
  // Like a reactive owner, report only changes of the open state.
  const group = createPopupTriggerGroup({
    kind, ...options,
    onOpenChange(next, target, method) {
      proposals.push([next, target?.value, method])
      if (open === next) return
      open = next
      group.sync(open)
    },
  })
  group.setContent(content)
  const unbind = [group.register(a, 'first'), group.register(b, 'second'), group.register(disabled, 'third')]
  return { window, document, a, b, disabled, content, group, proposals, unbind, isOpen: () => open }
}

test('popover triggers open the shared popup for their own value and mark only the active trigger', () => {
  const { window, a, b, disabled, group, proposals, unbind } = setup('popover')
  unbind[0](); a.setAttribute('aria-controls', 'author'); group.register(a, 'first')
  assert.equal(a.getAttribute('aria-haspopup'), 'dialog')
  assert.equal(a.getAttribute('aria-expanded'), 'false')
  a.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true }))
  assert.deepEqual(proposals.at(-1), [true, 'first', 'pointer'])
  assert.deepEqual([a.getAttribute('aria-expanded'), a.getAttribute('aria-controls')], ['true', 'panel'])
  assert.equal(b.getAttribute('aria-expanded'), 'false')
  // Another trigger switches the target while open; the same trigger closes it.
  b.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
  assert.deepEqual(proposals.at(-1), [true, 'second', 'keyboard'])
  assert.equal(group.getActive().element, b)
  assert.deepEqual([a.getAttribute('aria-expanded'), a.getAttribute('aria-controls')], ['false', null])
  b.dispatchEvent(new window.MouseEvent('click', { detail: 0, bubbles: true }))
  assert.deepEqual(proposals.at(-1), [false, 'second', 'pointer'])
  assert.equal(group.getActive().value, 'second')
  const count = proposals.length
  disabled.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true }))
  assert.equal(proposals.length, count)
  assert.equal(group.contains({ target: b, composedPath: () => [b] }), true)
  // Removing the active trigger closes the popup and restores the author's attributes.
  a.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true }))
  group.disconnect()
  assert.deepEqual([a.getAttribute('aria-haspopup'), a.getAttribute('aria-expanded'), a.getAttribute('aria-controls')], [null, null, 'author'])
  a.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true }))
  assert.equal(proposals.length, count + 1)
})

test('removing the active popover trigger closes the shared popup', () => {
  const { window, a, proposals, unbind, group } = setup('popover')
  a.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true }))
  unbind[0]()
  assert.deepEqual(proposals.at(-1), [false, 'first', 'pointer'])
  assert.equal(group.getActive(), undefined)
})

test('tooltip triggers open on hover after the delay, switch at once and close after leaving every part', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { window, a, b, content, group, proposals, isOpen } = setup('tooltip', { openDelay: 500, closeDelay: 140 })
  const pointer = (target, type) => target.dispatchEvent(new window.PointerEvent(type, { pointerType: 'mouse' }))
  pointer(a, 'pointerenter')
  t.mock.timers.tick(499)
  assert.equal(isOpen(), false)
  t.mock.timers.tick(1)
  assert.deepEqual(proposals.at(-1), [true, 'first', 'pointer'])
  assert.equal(a.getAttribute('aria-describedby'), 'panel')
  pointer(a, 'pointerleave')
  pointer(b, 'pointerenter')
  assert.deepEqual(proposals.at(-1), [true, 'second', 'pointer'])
  assert.equal(a.getAttribute('aria-describedby'), null)
  assert.equal(b.getAttribute('aria-describedby'), 'panel')
  // The pointer crosses into the content within the grace period.
  pointer(b, 'pointerleave')
  pointer(content, 'pointerenter')
  t.mock.timers.tick(200)
  assert.equal(isOpen(), true)
  pointer(content, 'pointerleave')
  t.mock.timers.tick(140)
  assert.deepEqual(proposals.at(-1), [false, 'second', 'pointer'])
  assert.equal(b.getAttribute('aria-describedby'), null)
  // Touch never opens, and a press closes.
  b.dispatchEvent(new window.PointerEvent('pointerenter', { pointerType: 'touch' }))
  t.mock.timers.tick(1000)
  assert.equal(isOpen(), false)
  b.focus()
  assert.deepEqual(proposals.at(-1), [true, 'second', 'keyboard'])
  b.dispatchEvent(new window.PointerEvent('pointerdown', { pointerType: 'mouse' }))
  assert.deepEqual(proposals.at(-1), [false, 'second', 'pointer'])
  group.disconnect()
})

test('hover popover triggers open after a rest, switch at once and close after leaving unless focus is inside', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { window, a, b, content, group, proposals, isOpen } = setup('popover', { hover: createPopoverHover({ openDelay: 100, closeDelay: 50 }) })
  const pointer = (target, type, pointerType = 'mouse') => target.dispatchEvent(new window.PointerEvent(type, { pointerType }))
  pointer(a, 'pointerenter')
  t.mock.timers.tick(99)
  assert.equal(isOpen(), false)
  t.mock.timers.tick(1)
  assert.deepEqual(proposals.at(-1), [true, 'first', 'pointer'])
  // While open another trigger takes over at once, and the content keeps it open.
  pointer(a, 'pointerleave'); pointer(b, 'pointerenter')
  assert.deepEqual(proposals.at(-1), [true, 'second', 'pointer'])
  pointer(b, 'pointerleave'); pointer(content, 'pointerenter')
  t.mock.timers.tick(100)
  assert.equal(isOpen(), true)
  pointer(content, 'pointerleave')
  t.mock.timers.tick(50)
  assert.deepEqual(proposals.at(-1), [false, 'second', 'pointer'])
  // Focus inside the content holds a hover opening and blocks hover switching.
  pointer(a, 'pointerenter'); t.mock.timers.tick(100)
  content.dispatchEvent(new window.FocusEvent('focusin'))
  pointer(a, 'pointerleave'); pointer(b, 'pointerenter'); pointer(b, 'pointerleave')
  t.mock.timers.tick(200)
  assert.deepEqual([isOpen(), group.getActive().value], [true, 'first'])
  content.dispatchEvent(new window.FocusEvent('focusout'))
  t.mock.timers.tick(50)
  assert.equal(isOpen(), false)
  // A click on a hover opening keeps it open as a click opening; touch never hovers.
  pointer(a, 'pointerenter'); t.mock.timers.tick(100)
  a.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true }))
  pointer(a, 'pointerleave'); t.mock.timers.tick(200)
  assert.equal(isOpen(), true)
  a.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true }))
  assert.equal(isOpen(), false)
  pointer(b, 'pointerenter', 'touch'); t.mock.timers.tick(200)
  assert.equal(isOpen(), false)
  // Leaving before the rest ends cancels the opening; disconnecting cancels a pending one.
  pointer(b, 'pointerenter'); t.mock.timers.tick(50); pointer(b, 'pointerleave'); t.mock.timers.tick(100)
  assert.equal(isOpen(), false)
  pointer(b, 'pointerenter'); group.disconnect(); t.mock.timers.tick(200)
  assert.equal(isOpen(), false)
  assert.throws(() => createPopupTriggerGroup({ kind: 'tooltip', hover: createPopoverHover(), onOpenChange() {} }), TypeError)
  assert.throws(() => createPopupTriggerGroup({ kind: 'popover', hover: { openDelay: 0, closeDelay: 0 }, onOpenChange() {} }), TypeError)
})

test('a group asks before it proposes and a refused request changes nothing', () => {
  const requests = []
  let refuse = true
  const { window, a, b, group, proposals, isOpen } = setup('popover', {
    onOpenChangeRequest: (details) => {
      requests.push([details.open, details.reason, details.trigger?.textContent])
      if (refuse) details.cancel()
    },
  })
  const click = (element) => element.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true }))
  click(a)
  assert.deepEqual([proposals, isOpen(), group.getActive()], [[], false, undefined])
  const arrow = new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
  a.dispatchEvent(arrow)
  assert.equal(arrow.defaultPrevented, true, 'a refused ArrowDown is still consumed')
  refuse = false
  click(a)
  requests.length = 0
  click(b)
  assert.deepEqual([requests, group.getActive()?.value], [[], 'second'], 'switching triggers asks nothing')
  refuse = true
  click(b)
  assert.deepEqual([requests, isOpen()], [[[false, 'trigger', 'b']], true])
  group.disconnect()
})
