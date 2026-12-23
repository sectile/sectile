import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createTimePickerPopup } from '../.verification-dist/temporal/time-picker.js'

const rect = (element, x, y, width, height) => {
  element.getBoundingClientRect = () => ({ x, y, left: x, top: y, width, height, right: x + width, bottom: y + height })
  element.getClientRects = () => [element.getBoundingClientRect()]
}

function page() {
  const window = new Window({ width: 800, height: 600 }), { document } = window
  document.body.innerHTML = `<div id="field"><input id="input"><button id="trigger">open</button></div><button id="outside">next</button>
    <section id="surface"><button id="close">x</button>
      <div id="hours" role="listbox" tabindex="0"></div><div id="minutes" role="listbox" tabindex="0"></div></section>`
  const get = (id) => document.getElementById(id)
  return { window, document, field: get('field'), input: get('input'), trigger: get('trigger'), outside: get('outside'),
    surface: get('surface'), hours: get('hours'), minutes: get('minutes') }
}

test('a time picker popup moves focus into its first enabled column and returns it to the trigger', () => {
  const { window, document, trigger, surface, hours, minutes } = page()
  const requests = []
  const popup = createTimePickerPopup({ root: surface, trigger, position: false,
    onOpenChangeRequest: ({ open, reason }) => { requests.push([open, reason]) } })
  try {
    trigger.focus()
    trigger.click()
    assert.equal(popup.getSnapshot().state.open, true)
    assert.equal(document.activeElement.id, 'hours')
    assert.equal(surface.getAttribute('role'), 'dialog')
    assert.notEqual(surface.getAttribute('aria-modal'), 'true')
    hours.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    assert.equal(popup.getSnapshot().state.open, false)
    assert.equal(document.activeElement.id, 'trigger')
    hours.setAttribute('aria-disabled', 'true')
    trigger.click()
    assert.equal(document.activeElement.id, 'minutes')
    minutes.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, composed: true, relatedTarget: document.getElementById('outside') }))
    assert.equal(popup.getSnapshot().state.open, false, 'focus that leaves closes it by default')
    assert.deepEqual(requests, [[true, undefined], [false, 'escape'], [true, undefined], [false, 'focus-leave']])
  } finally { popup.destroy(); window.close() }
})

test('a time picker popup lines up with the start of its field, before and after its options change', () => {
  const { window, field, trigger, surface } = page()
  const frames = []
  window.requestAnimationFrame = (callback) => { frames.push(callback); return frames.length }
  window.cancelAnimationFrame = () => {}
  const flush = () => { for (const frame of frames.splice(0)) frame(0) }
  rect(field, 100, 100, 200, 30); rect(trigger, 270, 100, 30, 30); rect(surface, 0, 0, 120, 200)
  const popup = createTimePickerPopup({ root: surface, trigger, anchor: field, defaultOpen: true, closeOnFocusLeave: false })
  try {
    flush()
    assert.equal(surface.dataset.align, 'start')
    popup.syncPosition({ side: 'bottom' }); flush()
    assert.equal(surface.dataset.align, 'start')
    popup.syncPosition({ align: 'center' }); flush()
    assert.equal(surface.dataset.align, 'center')
  } finally { popup.destroy(); window.close() }
})
