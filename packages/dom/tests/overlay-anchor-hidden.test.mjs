import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createDialog } from '../.verification-dist/dialog.js'
import { createMenuButton } from '../.verification-dist/menu-button.js'
import { createMenubar } from '../.verification-dist/menubar.js'
import { createPopover } from '../.verification-dist/popover.js'
import { createTooltip } from '../.verification-dist/tooltip.js'
import { resolveAnchorVisibility } from '../.verification-dist/overlay/host/anchor-visibility.js'

const none = { focus: false, modal: false, modalDescendant: false }

test('an anchor that goes out of sight is hidden or asked to close once, and only after it was seen', () => {
  const anchor = {}
  const step = (state, visibility, policy, blockers = none) => resolveAnchorVisibility(state, { anchor, visibility, policy, blockers })

  const unseen = step(undefined, 'hidden', 'hide')
  assert.equal(unseen.action, 'none', 'never seen')
  const seen = step(unseen.state, 'visible', 'hide')
  const hidden = step(seen.state, 'hidden', 'hide')
  assert.deepEqual([hidden.action, hidden.state.hidden], ['hide', true])
  const again = step(hidden.state, 'hidden', 'hide')
  assert.equal(again.action, 'none')
  assert.equal(again.state, hidden.state, 'an unchanged answer keeps the state')
  assert.equal(step(hidden.state, 'visible', 'hide').action, 'show')

  const closing = step(seen.state, 'hidden', 'close')
  assert.equal(closing.action, 'request-close')
  assert.equal(step(closing.state, 'hidden', 'close').action, 'none', 'one request per disappearance')
  const back = step(closing.state, 'visible', 'close')
  assert.equal(step(back.state, 'hidden', 'close').action, 'request-close')

  for (const blocker of ['focus', 'modal', 'modalDescendant']) {
    const blocked = step(seen.state, 'hidden', 'close', { ...none, [blocker]: true })
    assert.deepEqual([blocked.action, blocked.state.requested], ['none', false], blocker)
    assert.equal(step(hidden.state, 'hidden', 'hide', { ...none, [blocker]: true }).action, 'show', blocker)
  }
  assert.equal(step(seen.state, 'hidden', 'keep').action, 'none')
  assert.equal(step(hidden.state, 'hidden', 'keep').action, 'show')

  assert.equal(step(undefined, 'removed', 'hide').action, 'request-close', 'a removed anchor cannot return')
  assert.equal(step(undefined, 'removed', 'keep').action, 'none')

  const replaced = resolveAnchorVisibility(hidden.state, { anchor: {}, visibility: 'hidden', policy: 'hide', blockers: none })
  assert.deepEqual([replaced.action, replaced.state.seen], ['show', false], 'a new anchor starts fresh')
})

test('every policy and blocker combination answers an unseen anchor the same way', () => {
  const anchor = {}
  const flags = [false, true]
  for (const policy of ['keep', 'hide', 'close']) for (const visibility of ['hidden', 'removed'])
    for (const focus of flags) for (const modal of flags) for (const modalDescendant of flags) {
      const blockers = { focus, modal, modalDescendant }
      const seen = resolveAnchorVisibility(undefined, { anchor, visibility: 'visible', policy, blockers }).state
      const { action } = resolveAnchorVisibility(seen, { anchor, visibility, policy, blockers })
      const expected = policy === 'keep' || focus || modal || modalDescendant ? 'none'
        : policy === 'hide' && visibility === 'hidden' ? 'hide' : 'request-close'
      assert.equal(action, expected, JSON.stringify({ policy, visibility, ...blockers }))
    }
})

function fixture() {
  const window = new Window({ url: 'https://sectile.dev/' })
  const frames = []
  window.requestAnimationFrame = (callback) => frames.push(callback)
  window.cancelAnimationFrame = (handle) => { frames[handle - 1] = () => {} }
  window.ResizeObserver = window.IntersectionObserver = class { observe() {} disconnect() {} }
  const document = window.document
  Object.defineProperties(document.documentElement, {
    clientWidth: { configurable: true, value: 400 }, clientHeight: { configurable: true, value: 400 },
  })
  const rect = (element, x, y, width = 40, height = 20) => {
    element.getBoundingClientRect = () => ({ x, y, width, height, top: y, left: x, right: x + width, bottom: y + height })
    element.getClientRects = () => [element.getBoundingClientRect()]
  }
  const make = (name, parent = document.body) => {
    const element = document.createElement(name)
    parent.append(element)
    rect(element, 20, 20)
    return element
  }
  const flush = () => { for (const callback of frames.splice(0)) callback(0) }
  const settle = (popup) => { popup.updatePosition(); flush() }
  return { window, document, rect, make, flush, settle, close: () => window.close() }
}

test('a submenu hides while its parent item is out of sight, and only under a popup menu', () => {
  for (const create of [createMenuButton, createMenubar]) {
    const { window, document, rect, make, flush, close } = fixture()
    const trigger = make('button'), root = make('div'), item = make('div', root), submenu = make('div'), leaf = make('div', submenu)
    const menu = create({ ...(create === createMenubar ? {} : { trigger, list: root }), root, defaultOpen: true,
      items: [{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }] })
    const settle = () => { menu.refresh(); flush() }
    try {
      menu.setItemAttributes(item, 'file'); menu.setItemAttributes(leaf, 'open'); menu.setSubmenuAttributes(submenu, 'file')
      menu.handleEvent('first')
      menu.handleEvent('open-submenu')
      settle()
      assert.equal(menu.getSnapshot().state.openPath[0], 'file')
      // Focus the user cannot see, as a pointer leaves it, does not keep the submenu shown.
      document.activeElement.blur()
      rect(item, 20, 900)
      settle()
      assert.equal(submenu.hasAttribute('data-anchor-concealed'), create === createMenuButton)
      assert.equal(submenu.style.visibility === 'hidden', create === createMenuButton)
      assert.equal(menu.getSnapshot().state.openPath[0], 'file', 'hiding closes nothing')
      rect(item, 20, 20)
      settle()
      assert.equal(submenu.hasAttribute('data-anchor-concealed'), false)
      assert.notEqual(submenu.style.visibility, 'hidden')
      rect(item, 20, 900)
      settle()
      menu.handleEvent('close-submenu')
      assert.equal(submenu.hasAttribute('data-anchor-concealed'), false, 'a closed submenu keeps nothing')
      assert.equal(document.activeElement === submenu, false)
    } finally { menu.destroy(); close() }
  }
})

const escape = (window, target) => {
  const event = new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event
}

test('a popover hides with its anchor, takes no dismissal while hidden and returns as it was', () => {
  const { window, document, rect, make, settle, close } = fixture()
  const trigger = make('button'), root = make('section'), inner = make('button', root), child = make('section')
  const changes = []
  const popover = createPopover({ root, trigger, onOpenChange: (open) => changes.push(open) })
  const nested = createPopover({ root: child, trigger: inner, whenAnchorHidden: 'keep' })
  try {
    popover.handleEvent('open')
    settle(popover)
    nested.handleEvent('open')
    assert.equal(root.dataset.anchorHidden, 'false')

    rect(trigger, 20, 900)
    settle(popover)
    assert.equal(root.dataset.anchorHidden, 'true')
    for (const element of [root, child]) assert.deepEqual([element.style.visibility, element.inert], ['hidden', true])
    // Styles fade on this mark; `data-anchor-hidden` is also written under `keep`, which hides nothing.
    for (const element of [root, child]) assert.equal(element.hasAttribute('data-anchor-concealed'), true)
    escape(window, document.body)
    document.body.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true }))
    assert.deepEqual([popover.getSnapshot().state.open, nested.getSnapshot().state.open, changes], [true, true, [true]])

    popover.syncDismissal({ closeOnEscape: true, closeOnInteractOutside: false })
    popover.syncBehavior({ modal: false, autoFocus: false, restoreFocus: true })
    assert.equal(root.style.visibility, 'hidden', 'configuration keeps it hidden')

    rect(trigger, 20, 20)
    settle(popover)
    for (const element of [root, child]) assert.deepEqual([element.style.visibility, Boolean(element.inert)], ['', false])
    for (const element of [root, child]) assert.equal(element.hasAttribute('data-anchor-concealed'), false)
    escape(window, child)
    assert.deepEqual([nested.getSnapshot().state.open, popover.getSnapshot().state.open], [false, true], 'the newest layer answers Escape again')
  } finally { nested.destroy(); popover.destroy(); close() }
})

test('closing a hidden popover leaves nothing concealed and the next opening starts fresh', () => {
  const { rect, make, settle, close } = fixture()
  const trigger = make('button'), root = make('section')
  const popover = createPopover({ root, trigger })
  try {
    popover.handleEvent('open')
    settle(popover)
    rect(trigger, 20, 900)
    settle(popover)
    popover.handleEvent('close')
    assert.equal(root.style.visibility, '')
    popover.handleEvent('open')
    settle(popover)
    assert.equal(root.style.visibility, '', 'not yet seen in this opening')
    popover.handleEvent('close')
  } finally { popover.destroy(); close() }
})

test('visible focus keeps a popover shown; focus left by a pointer goes to the trigger and comes back', () => {
  const { window, document, rect, make, flush, settle, close } = fixture()
  const trigger = make('button'), root = make('section'), inner = make('button', root), outside = make('button')
  let focusVisible = true
  inner.matches = (selector) => selector === ':focus-visible' ? focusVisible : window.HTMLElement.prototype.matches.call(inner, selector)
  const popover = createPopover({ root, trigger, closeOnFocusLeave: true })
  try {
    popover.handleEvent('open')
    settle(popover)
    inner.focus()
    rect(trigger, 20, 900)
    settle(popover)
    assert.equal(root.style.visibility, '', 'keyboard focus is not hidden')
    outside.focus()
    flush()
    assert.equal(popover.getSnapshot().state.open, false, 'the focus left')

    rect(trigger, 20, 20)
    popover.handleEvent('open')
    settle(popover)
    focusVisible = false
    inner.focus()
    rect(trigger, 20, 900)
    settle(popover)
    assert.equal(root.style.visibility, 'hidden')
    assert.equal(document.activeElement, trigger)
    assert.equal(popover.getSnapshot().state.open, true, 'the hand-off is not a focus leave')
    rect(trigger, 20, 20)
    settle(popover)
    assert.equal(document.activeElement, inner)
  } finally { popover.destroy(); close() }
})

test('a tooltip closes with its anchor and a modal popover stays', () => {
  const { rect, make, settle, close } = fixture()
  const trigger = make('button'), root = make('div'), other = make('button'), panel = make('section')
  const reasons = []
  const tooltip = createTooltip({ root, trigger, onOpenChangeRequest: (details) => reasons.push(details.reason) })
  const modal = createPopover({ root: panel, trigger: other, modal: true })
  try {
    tooltip.handleEvent('open')
    settle(tooltip)
    reasons.length = 0
    rect(trigger, 20, 900)
    settle(tooltip)
    assert.deepEqual([tooltip.getSnapshot().state.open, reasons], [false, ['anchor-hidden']])

    modal.handleEvent('open')
    settle(modal)
    rect(other, 20, 900)
    settle(modal)
    assert.deepEqual([modal.getSnapshot().state.open, panel.style.visibility], [true, ''])
  } finally { tooltip.destroy(); modal.destroy(); close() }
})

test('a refused or unanswered close request leaves the popover shown and is not repeated', () => {
  const { rect, make, settle, close } = fixture()
  const trigger = make('button'), root = make('section')
  let requests = 0
  const popover = createPopover({ root, trigger, whenAnchorHidden: 'close',
    onOpenChangeRequest: (details) => { if (!details.open) { requests += 1; details.cancel() } } })
  try {
    popover.handleEvent('open')
    settle(popover)
    rect(trigger, 20, 900)
    settle(popover)
    settle(popover)
    assert.deepEqual([popover.getSnapshot().state.open, root.style.visibility, requests], [true, '', 1])
  } finally { popover.destroy(); close() }
})

test('a removed anchor asks to close, and one that was never attached does not', () => {
  const { document, make, settle, close } = fixture()
  const trigger = make('button'), root = make('section'), second = make('section')
  const popover = createPopover({ root, trigger })
  const loose = createPopover({ root: second, trigger: document.createElement('button') })
  try {
    popover.handleEvent('open')
    settle(popover)
    loose.handleEvent('open')
    settle(loose)
    trigger.remove()
    settle(popover)
    assert.equal(popover.getSnapshot().state.open, false)
    assert.equal(loose.getSnapshot().state.open, true)
  } finally { popover.destroy(); loose.destroy(); close() }
})

test('a modal dialog opening from a hidden popover finds it shown', () => {
  const { rect, make, settle, close } = fixture()
  const trigger = make('button'), root = make('section'), opener = make('button', root), surface = make('section')
  const popover = createPopover({ root, trigger })
  const dialog = createDialog({ root: surface, trigger: opener })
  try {
    popover.handleEvent('open')
    settle(popover)
    rect(trigger, 20, 900)
    settle(popover)
    assert.equal(root.style.visibility, 'hidden')
    dialog.handleEvent('open')
    assert.equal(root.style.visibility, '')
  } finally { dialog.destroy(); popover.destroy(); close() }
})

test('an unknown policy is refused and keep measures nothing', () => {
  const { rect, make, settle, close } = fixture()
  const trigger = make('button'), root = make('section')
  assert.throws(() => createPopover({ root, trigger, whenAnchorHidden: 'detach' }), /whenAnchorHidden/u)
  const popover = createPopover({ root, trigger, whenAnchorHidden: 'keep' })
  try {
    popover.handleEvent('open')
    settle(popover)
    rect(trigger, 20, 900)
    settle(popover)
    assert.deepEqual([root.style.visibility, root.dataset.anchorHidden], ['', undefined])
    popover.syncPosition({ whenAnchorHidden: 'hide' })
    rect(trigger, 20, 20)
    settle(popover)
    rect(trigger, 20, 900)
    settle(popover)
    assert.equal(root.style.visibility, 'hidden')
    popover.syncPosition({ whenAnchorHidden: 'keep' })
    assert.equal(root.style.visibility, '')
  } finally { popover.destroy(); close() }
})
