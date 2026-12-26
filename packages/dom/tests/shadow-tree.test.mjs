import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createDialog } from '../.verification-dist/dialog.js'
import { createDrawer } from '../.verification-dist/drawer.js'
import { createMenuButton } from '../.verification-dist/menu-button.js'
import { createAnchorFocus } from '../.verification-dist/overlay/host/anchor-focus.js'
import { returnOverlayFocus } from '../.verification-dist/overlay/host/focus-return.js'
import { connectPasswordField } from '../.verification-dist/password-field.js'
import { createPopover, createPopoverHover } from '../.verification-dist/popover.js'
import { connectTelField } from '../.verification-dist/tel-field.js'

const markup = `<button id="trigger">open</button><button id="next">next</button>
  <section id="surface"><button id="first">a</button><input id="second"></section><button id="other">other</button>`

/** The same page in a document and in an open shadow tree between two controls of the document. */
function pages(run) {
  for (const place of ['document', 'shadow tree']) {
    const window = new Window(), { document } = window
    document.body.innerHTML = '<button id="before">before</button><div id="host"></div><button id="after">after</button>'
    const host = document.getElementById('host')
    const root = place === 'document' ? host : host.attachShadow({ mode: 'open' })
    root.innerHTML = markup
    const get = id => root.querySelector(`#${id}`)
    const focused = () => (place === 'document' ? document : root).activeElement?.id ?? document.activeElement?.id ?? null
    try { run({ window, document, root, get, focused, place, host }) } finally { window.close() }
  }
}
const tab = (window, target, shiftKey = false) => {
  const event = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, composed: true, cancelable: true })
  target.dispatchEvent(event)
  return event.defaultPrevented
}

test('the opening focus is given once', () => {
  for (const create of [createDialog, createDrawer, createPopover]) pages(({ get, focused, place }) => {
    const popup = create({ root: get('surface'), trigger: get('trigger'), modal: false, autoFocus: true, ...(create === createPopover ? { position: false } : {}) })
    popup.handleEvent('open')
    assert.equal(focused(), 'first', place)
    get('second').focus(); popup.refresh()
    assert.equal(focused(), 'second', `${place}: a refresh leaves the person where they type`)
    popup.destroy()
  })
})

test('closing gives the focus back, or takes it out of a surface when nobody can have it', () => {
  pages(({ get, focused, place }) => {
    const popup = createDialog({ root: get('surface'), trigger: get('trigger'), modal: false })
    popup.handleEvent('open'); get('second').focus(); popup.handleEvent('close')
    assert.equal(focused(), 'trigger', place)
    popup.handleEvent('open'); get('second').focus(); get('trigger').disabled = true; popup.handleEvent('close')
    assert.notEqual(focused(), 'second', `${place}: no focus stays in a closed surface`)
    get('trigger').disabled = false
    popup.handleEvent('open'); get('other').focus(); popup.handleEvent('close')
    assert.equal(focused(), 'other', `${place}: a control that took the focus keeps it`)
    popup.destroy()
  })
})

test('focus in a component inside the surface counts as focus in the surface', () => {
  const window = new Window(), { document } = window
  document.body.innerHTML = '<button id="trigger">open</button><section id="surface"><div id="component"></div></section>'
  const inner = document.getElementById('component').attachShadow({ mode: 'open' }).appendChild(document.createElement('button'))
  inner.focus()
  returnOverlayFocus(document.getElementById('surface'), undefined, document.getElementById('trigger'))
  assert.equal(document.activeElement.id, 'trigger')
  window.close()
})

test('a hovered popover gives the focus back that went into it', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  pages(({ window, get, focused, place }) => {
    const popover = createPopover({
      root: get('surface'), trigger: get('trigger'), position: false, hover: createPopoverHover({ openDelay: 10, closeDelay: 10 }),
    })
    get('trigger').dispatchEvent(new window.PointerEvent('pointerenter', { pointerType: 'mouse' }))
    t.mock.timers.tick(10)
    assert.deepEqual([popover.getSnapshot().state.open, focused() === 'first'], [true, false], place)
    get('second').focus(); popover.handleEvent('close')
    assert.equal(focused(), 'trigger', place)
    popover.destroy()
  })
})

test('focus handed off by a hidden anchor returns only while nobody else has it', () => {
  pages(({ get, focused, place }) => {
    const anchor = createAnchorFocus({ surfaces: () => [get('surface')], fallback: () => get('trigger') })
    get('first').focus(); anchor.handOff()
    assert.equal(focused(), 'trigger', place)
    anchor.restore(); assert.equal(focused(), 'first', place)
    anchor.handOff(); get('other').focus(); anchor.restore()
    assert.equal(focused(), 'other', place)
  })
})

test('Tab goes on after the trigger, and out of a shadow tree to what follows its host', () => {
  pages(({ window, document, get, focused, place }) => {
    const popover = createPopover({ root: get('surface'), trigger: get('trigger'), position: false, autoFocus: false })
    popover.handleEvent('open'); get('second').focus()
    assert.equal(tab(window, get('second')), true)
    assert.equal(focused(), 'next', place)

    get('second').focus(); popover.handleEvent('open')
    for (const id of ['next', 'other']) get(id).disabled = true
    get('second').focus()
    assert.equal(tab(window, get('second')), true)
    assert.equal(document.activeElement.id, 'after', `${place}: the page goes on behind the host`)
    popover.destroy()
  })
})

test('a modal surface isolates the page around its shadow tree', async () => {
  const window = new Window(), { document } = window
  document.body.innerHTML = '<button id="before"></button><main><div id="host"></div><p id="beside"></p></main>'
  const host = document.getElementById('host'), root = host.attachShadow({ mode: 'open' })
  root.innerHTML = '<p id="inside"></p><div id="holder"><section id="surface"></section><p id="near"></p></div>'
  const isolated = () => [...document.querySelectorAll('[inert]'), ...root.querySelectorAll('[inert]')].map(({ id }) => id).sort()
  const dialog = createDialog({ root: root.getElementById('surface'), defaultOpen: true, modal: true })
  try {
    assert.deepEqual(isolated(), ['before', 'beside', 'inside', 'near'])
    const late = document.createElement('p'); late.id = 'late'; root.append(late)
    await window.happyDOM.waitUntilComplete()
    assert.equal(isolated().includes('late'), true, 'also what arrives later')
    dialog.handleEvent('close')
    assert.deepEqual(isolated(), [])
  } finally { dialog.destroy(); window.close() }
})

test('a menu opened by a press takes the focus to its trigger once', () => {
  pages(({ window, get, focused, place }) => {
    const menu = createMenuButton({ root: get('surface'), list: get('surface'), trigger: get('trigger'), position: false, items: [{ id: 'first', parentID: null }] })
    get('other').focus()
    get('trigger').dispatchEvent(new window.MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail: 1 }))
    assert.equal(menu.getSnapshot().state.open, true)
    assert.notEqual(focused(), 'other', place)
    menu.destroy()
  })
})

test('a submitted or reset form reaches its password and telephone fields', async () => {
  for (const place of ['document', 'shadow tree']) {
    const window = new Window(), { document } = window
    const root = place === 'document' ? document.body : document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' })
    root.innerHTML = '<form><input id="password" type="password"><input id="tel" type="tel"></form><form id="another"></form>'
    const get = id => root.querySelector(`#${id}`), form = root.querySelector('form')
    const resets = []
    const password = connectPasswordField({ input: get('password') })
    const tel = connectTelField({ element: get('tel'), onFormReset: () => { resets.push(place) } })
    try {
      for (const type of ['submit', 'reset']) {
        password.setRevealed(true)
        get('another').dispatchEvent(new window.Event(type, { bubbles: true }))
        assert.equal(password.getRevealed(), true, `${place}: another form`)
        form.dispatchEvent(new window.Event(type, { bubbles: true }))
        assert.equal(password.getRevealed(), false, `${place}: ${type}`)
      }
      await new Promise(resolve => { setTimeout(resolve) })
      assert.deepEqual(resets, [place])
      password.disconnect(); tel.disconnect()
      form.dispatchEvent(new window.Event('reset', { bubbles: true }))
      await new Promise(resolve => { setTimeout(resolve) })
      assert.equal(resets.length, 1)
    } finally { window.close() }
  }
})
