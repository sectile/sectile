import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createPopupTriggerGroup } from '../.verification-dist/popover.js'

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
