import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createDialog } from '../.verification-dist/dialog.js'
import { createAlertDialog } from '../.verification-dist/alert-dialog.js'
import { createDrawer } from '../.verification-dist/drawer.js'
import { createNumberField } from '../.verification-dist/number-field.js'
import { createPopover } from '../.verification-dist/popover.js'
import { createSelect as connectSelect } from '../.verification-dist/select.js'
import { acquireModalEffects } from '../.verification-dist/overlay/modal/effects.js'

const createSelect = options => connectSelect({ list: options.popup, ...options })

test('retained popup moves preserve only existing focus and retire cancelled or stale captures', () => {
  for (const create of [createDialog, createDrawer, createPopover]) {
    const window = new Window(), document = window.document
    const first = document.createElement('section'), second = document.createElement('section'), outside = document.createElement('button')
    const root = document.createElement('section'), input = document.createElement('input')
    root.append(input); first.append(root); document.body.append(first, second, outside)
    const popup = create({ root, defaultOpen: true, modal: false, autoFocus: false, trapFocus: false })
    const move = () => { const destination = root.parentNode === first ? second : first; root.remove(); destination.append(root); input.blur() }
    try {
      input.value = 'Retained draft'; input.focus(); input.setSelectionRange(2, 6)
      const state = popup.getSnapshot(); popup.prepareMove(); move(); popup.completeMove()
      assert.ok(document.activeElement === input); assert.ok(popup.getSnapshot() === state)
      assert.equal(input.value, 'Retained draft'); assert.equal(input.selectionStart, 2); assert.equal(input.selectionEnd, 6)
      popup.prepareMove(); move(); outside.focus(); popup.completeMove()
      assert.ok(document.activeElement === outside, 'an intentional external focus change wins')
      const foreign = new Window()
      try {
        input.focus(); popup.prepareMove(); foreign.document.body.append(root)
        foreign.document.body.tabIndex = -1; foreign.document.body.focus(); popup.completeMove()
        assert.ok(foreign.document.activeElement !== input, 'adoption into another native root does not consume the capture')
      } finally { first.append(root); foreign.close() }
      input.focus(); popup.prepareMove(); move(); popup.completeMove(false); popup.completeMove()
      assert.ok(document.activeElement !== input, 'cancellation clears the capture and does not replay initial focus')
      for (const attribute of ['disabled', 'hidden', 'inert', 'aria-hidden']) {
        input.focus(); popup.prepareMove(); move(); input.setAttribute(attribute, attribute === 'aria-hidden' ? 'true' : '')
        popup.completeMove(); assert.ok(document.activeElement !== input); input.removeAttribute(attribute)
      }
      input.focus(); popup.prepareMove(); move(); popup.handleEvent('close'); popup.handleEvent('open'); popup.completeMove()
      assert.ok(document.activeElement !== input, 'a new opening does not consume an older move capture')
      input.focus(); popup.prepareMove(); move(); popup.suspend(); popup.completeMove()
      assert.ok(document.activeElement !== input); popup.resume()
      input.focus(); popup.prepareMove(); move(); popup.disconnect(); popup.completeMove()
      assert.ok(document.activeElement !== input); assert.equal(document.querySelectorAll('[data-sectile-focus-guard]').length, 0)
    } finally { popup.destroy(); window.close() }
  }
})

test('popups opened from a modal stay interactive when their surfaces live outside it', () => {
  const window = new Window(), document = window.document
  const element = (tag, parent) => parent.appendChild(document.createElement(tag))
  const background = element('main', document.body)
  const dialogRoot = element('section', document.body)
  const popoverTrigger = element('button', dialogRoot)
  const popoverRoot = element('div', element('div', document.body))
  const selectTrigger = element('button', popoverRoot)
  const selectPopup = element('div', document.body)
  const unrelated = element('div', document.body)
  const interactive = surface => surface.closest('[inert], [aria-hidden="true"]') === null
  const dialog = createDialog({ root: dialogRoot, defaultOpen: true })
  const popover = createPopover({ root: popoverRoot, trigger: popoverTrigger, position: false })
  const select = createSelect({ root: selectTrigger, trigger: selectTrigger, popup: selectPopup, items: ['a'], position: false })
  const other = createPopover({ root: unrelated, defaultOpen: true, position: false })
  try {
    assert.equal(interactive(unrelated), false, 'a layer the modal did not open stays isolated')
    popover.handleEvent('open')
    assert.equal(interactive(popoverRoot), true)
    select.handleEvent('open')
    assert.equal(interactive(selectPopup), true, 'a grandchild of the modal is allowed')
    assert.equal(interactive(popoverRoot), true)
    assert.equal(interactive(background), false)
    assert.equal(interactive(unrelated), false)
    popover.handleEvent('close')
    assert.equal(interactive(selectPopup), false, 'a released descendant returns to isolation')
    assert.equal(interactive(popoverRoot), false)
    dialog.handleEvent('close')
    assert.equal(interactive(background), true)
    assert.equal(interactive(selectPopup), true)
  } finally { other.destroy(); select.destroy(); popover.destroy(); dialog.destroy(); window.close() }
})

test('a popup rendered inside a modal does not isolate the rest of the modal', () => {
  const window = new Window(), document = window.document
  const background = document.body.appendChild(document.createElement('main'))
  const dialogRoot = document.body.appendChild(document.createElement('section'))
  const trigger = dialogRoot.appendChild(document.createElement('button'))
  const popoverRoot = dialogRoot.appendChild(document.createElement('div'))
  const dialog = createDialog({ root: dialogRoot, defaultOpen: true })
  const popover = createPopover({ root: popoverRoot, trigger, position: false, retainExit: true })
  try {
    let generation
    for (const event of ['open', 'close']) {
      popover.handleEvent(event)
      if (event === 'open') popover.subscribeLayerPresentation(value => { generation = value.generation })
      assert.equal(trigger.inert, false, `after ${event}`)
      assert.equal(background.inert, true, `after ${event}`)
    }
    popover.completeLayerExit(generation)
    assert.equal(trigger.inert, false)
  } finally { popover.destroy(); dialog.destroy(); window.close() }
})

test('an exiting descendant of a modal stays reachable until its exit completes', () => {
  const window = new Window(), document = window.document
  const dialogRoot = document.body.appendChild(document.createElement('section'))
  const trigger = dialogRoot.appendChild(document.createElement('button'))
  const popoverRoot = document.body.appendChild(document.createElement('div'))
  const dialog = createDialog({ root: dialogRoot, defaultOpen: true })
  const popover = createPopover({ root: popoverRoot, trigger, position: false, retainExit: true })
  try {
    let generation
    popover.handleEvent('open')
    popover.subscribeLayerPresentation(value => { generation = value.generation })
    popover.handleEvent('close')
    // While it paints its exit the modal leaves it alone; once released it is outside the modal again.
    assert.equal(popoverRoot.getAttribute('aria-hidden'), null)
    popover.completeLayerExit(generation)
    assert.equal(popoverRoot.getAttribute('aria-hidden'), 'true')
  } finally { popover.destroy(); dialog.destroy(); window.close() }
})

test('a retained move never retries previously unavailable initial focus over an external owner', () => {
  const window = new Window(), document = window.document
  const root = document.createElement('section'), destination = document.createElement('div'), outside = document.createElement('button')
  document.body.append(root, destination, outside)
  const popup = createDialog({ root, defaultOpen: true, modal: false, autoFocus: true, trapFocus: false })
  try {
    const input = document.createElement('input'); root.append(input); outside.focus()
    popup.prepareMove(); root.remove(); destination.append(root); popup.completeMove()
    assert.ok(document.activeElement === outside, 'moving the same open surface is not a new initial-focus attempt')
  } finally { popup.destroy(); window.close() }
})

test('accepted ancestor closure quarantines a controlled child that refuses model closure', () => {
  const window = new Window(), document = window.document
  const background = document.createElement('main'), parentRoot = document.createElement('section'), trigger = document.createElement('button'), root = document.createElement('section')
  parentRoot.append(trigger); document.body.append(background, parentRoot, root); document.body.style.overflow = 'auto'
  const reasons = [], parent = createDialog({ root: parentRoot, defaultOpen: true, autoFocus: false })
  const child = createDialog({ root, trigger, open: true, retainExit: true, autoFocus: false,
    onOpenChange: (open, { reason }) => reasons.push([open, reason]) })
  try {
    parent.handleEvent('close')
    assert.equal(child.getSnapshot().state.open, true, 'controlled refusal preserves accepted model')
    assert.deepEqual(reasons, [[false, 'ancestor-closed']]); assert.equal(child.getLayerOrder(), null)
    assert.equal(child.getActive(), false); assert.equal(root.hidden, true)
    assert.equal(background.inert, false); assert.equal(document.body.style.overflow, 'auto')
    assert.equal(document.querySelectorAll('[data-sectile-focus-guard]').length, 0)
    child.refresh(); assert.equal(child.getLayerOrder(), null); assert.equal(root.hidden, true)
  } finally { child.destroy(); parent.destroy(); window.close() }
})

test('a refusing child keeps its place for its exit after an ancestor closed, and nothing else', () => {
  const window = new Window(), document = window.document
  const parentRoot = document.createElement('section'), trigger = document.createElement('button'), root = document.createElement('section')
  parentRoot.append(trigger); document.body.append(parentRoot, root)
  let generation
  const phases = [], placed = () => [root.hasAttribute('data-side'), root.style.position]
  const parent = createDialog({ root: parentRoot, defaultOpen: true, retainExit: true, manageVisibility: false, autoFocus: false })
  const child = createPopover({ root, trigger, open: true, retainExit: true, manageVisibility: false, autoFocus: false })
  // A subscription lasts for one opening.
  const follow = () => child.subscribeLayerPresentation(snapshot => { generation = snapshot.generation; if (snapshot.phase !== phases.at(-1)) phases.push(snapshot.phase) })
  follow()
  try {
    const open = placed()
    assert.notEqual(open[1], '')
    for (const end of ['complete', 'reopen', 'complete']) {
      phases.length = 0
      parent.handleEvent('close')
      assert.deepEqual(phases, ['exiting'], end)
      assert.equal(child.getActive(), false); assert.equal(child.getLayerOrder(), null); assert.equal(root.inert, true)
      assert.deepEqual(placed(), open, 'an exit plays where the popup was')
      document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      assert.equal(child.getSnapshot().state.open, true)
      if (end !== 'reopen') {
        assert.equal(child.completeLayerExit(generation).ok, true)
        assert.deepEqual(phases, ['exiting', 'closed'])
        assert.deepEqual(placed(), [false, ''], 'the finished exit gives its place back')
      }
      parent.handleEvent('open'); child.resume(); assert.equal(follow().ok, true)
      assert.equal(phases.at(-1), 'active'); assert.equal(child.getActive(), true); assert.equal(root.inert, false)
      assert.deepEqual(placed(), open)
    }
  } finally { child.destroy(); parent.destroy(); window.close() }
  assert.deepEqual(placed(), [false, ''])
})

test('native modal suspension releases isolation and guards without a close or focus-return effect', () => {
  const window = new Window(), document = window.document
  const background = document.createElement('main'), trigger = document.createElement('button'), root = document.createElement('section')
  root.tabIndex = -1; document.body.append(background, trigger, root); document.body.style.overflow = 'auto'
  let restores = 0, requests = 0
  const popup = createDialog({ root, trigger, open: true, onFocusRestore: () => { restores++ }, onOpenChange: () => { requests++ } })
  try {
    assert.equal(background.inert, true); assert.equal(document.querySelectorAll('[data-sectile-focus-guard]').length, 2)
    for (let turn = 0; turn < 3; turn++) {
      popup.suspend(); assert.equal(background.inert, false); assert.equal(document.body.style.overflow, 'auto')
      assert.equal(document.querySelectorAll('[data-sectile-focus-guard]').length, 0); assert.equal(root.hidden, true)
      assert.equal(restores, 0); assert.equal(requests, 0); assert.equal(popup.getSnapshot().state.open, true)
      trigger.focus(); popup.resume(); assert.ok(document.activeElement === trigger, 'reactivation does not replay initial focus')
      assert.equal(document.body.style.overflow, 'hidden'); assert.equal(background.inert, true)
    }
    popup.suspend(); popup.disconnect(); popup.resume(); assert.equal(document.body.style.overflow, 'auto')
    assert.equal(background.inert, false); assert.equal(document.querySelectorAll('[data-sectile-focus-guard]').length, 0)
  } finally { popup.destroy(); window.close() }
})

test('invocation focus targets restore only on accepted close while still usable', () => {
  for (const create of [createDialog, createDrawer, createPopover]) {
    const window = new Window(), document = window.document
    const target = document.createElement('button'), trigger = document.createElement('button'), root = document.createElement('section')
    root.tabIndex = -1; document.body.append(target, trigger, root)
    const calls = [], focus = target.focus.bind(target)
    target.focus = options => { calls.push(options); focus(options) }
    const popup = create({ root, trigger, open: true, modal: false, autoFocus: true, restoreFocusTarget: target })
    try {
      assert.ok(document.activeElement === root)
      popup.handleEvent('close'); assert.equal(calls.length, 0, 'a refused controlled request does not restore focus')
      assert.ok(popup.syncBehavior({ modal: false, autoFocus: true, restoreFocus: true, trapFocus: false }).ok)
      popup.syncControlledValue(false); assert.ok(document.activeElement === target); assert.deepEqual(calls, [{ preventScroll: true }])
      for (const unavailable of ['disabled', 'hidden', 'inert', 'detached']) {
        popup.syncControlledValue(true); const count = calls.length
        if (unavailable === 'detached') target.remove(); else target.setAttribute(unavailable, '')
        popup.syncControlledValue(false); assert.equal(calls.length, count, 'an unavailable initiating target is not focused')
        target.removeAttribute(unavailable); document.body.append(target)
      }
      popup.syncControlledValue(true); const count = calls.length; popup.disconnect()
      assert.equal(calls.length, count, 'disposal does not synthesize accepted closure')
    } finally { popup.destroy(); window.close() }
  }
})

test('live focus-return targets replace only future close effects and reject invalid references atomically', () => {
  for (const create of [createDialog, createDrawer, createPopover]) {
    const window = new Window(), document = window.document
    const first = document.createElement('button'), replacement = document.createElement('button'), trigger = document.createElement('button')
    const root = document.createElement('section'), input = document.createElement('input'); root.append(input)
    document.body.append(first, replacement, trigger, root)
    const behavior = { modal: false, autoFocus: true, restoreFocus: true, trapFocus: false }
    assert.throws(() => create({ root, trigger, defaultOpen: true, restoreFocusTarget: '#not-an-element', ...behavior }), /focus return.*element/i)
    const popup = create({ root, trigger, defaultOpen: true, restoreFocusTarget: first, ...behavior })
    try {
      const snapshot = popup.getSnapshot()
      assert.ok(document.activeElement === input)
      assert.ok(popup.syncBehavior({ ...behavior, restoreFocusTarget: replacement }).ok)
      assert.ok(document.activeElement === input, 'target configuration does not replay opening focus')
      assert.ok(popup.getSnapshot() === snapshot, 'configuration is not a state transition')
      const rejected = popup.syncBehavior({ ...behavior, modal: true, restoreFocusTarget: '#not-an-element' })
      assert.equal(rejected.ok, false); assert.equal(root.getAttribute('aria-modal'), 'false')
      popup.handleEvent('close'); assert.ok(document.activeElement === replacement, 'rejection preserves the admitted target')
      popup.handleEvent('open'); assert.ok(popup.syncBehavior({ ...behavior, restoreFocusTarget: null }).ok)
      assert.ok(document.activeElement === input)
      popup.handleEvent('close'); assert.ok(document.activeElement === trigger, 'explicit clear restores Trigger fallback')
    } finally { popup.destroy(); window.close() }
  }
})

test('popup focus return falls back to its trigger when the requested target disappears or is disabled', () => {
  for (const create of [createDialog, createAlertDialog, createDrawer, createPopover]) {
    const window = new Window(), document = window.document
    const trigger = document.createElement('button'), target = document.createElement('button')
    const root = document.createElement('section'), input = document.createElement('input')
    root.append(input); document.body.append(trigger, target, root)
    const popup = create({ root, trigger, defaultOpen: true, autoFocus: true, restoreFocus: true, restoreFocusTarget: target })
    try {
      assert.equal(document.activeElement, input)
      target.disabled = true
      popup.handleEvent('close')
      assert.equal(document.activeElement, trigger)
      popup.handleEvent('open')
      assert.equal(document.activeElement, input)
      target.remove()
      popup.handleEvent('close')
      assert.equal(document.activeElement, trigger)
    } finally { popup.destroy(); window.close() }
  }
})

test('an initial focus target that arrives before the panel is shown still gets the opening focus', () => {
  for (const create of [createDialog, createAlertDialog, createDrawer, createPopover]) {
    const window = new Window(), document = window.document
    const trigger = document.createElement('button'), root = document.createElement('section'), first = document.createElement('input'), target = document.createElement('input')
    root.append(first, target); document.body.append(trigger, root)
    const popup = create({ root, trigger, modal: true, autoFocus: true, manageVisibility: false, retainExit: true, position: false })
    const behavior = { modal: true, autoFocus: true, restoreFocus: true, trapFocus: true, initialFocus: target }
    root.hidden = true; popup.handleEvent('open')
    assert.equal(popup.syncBehavior(behavior).ok, true)
    root.hidden = false; popup.refresh()
    assert.equal(document.activeElement === target, true, create.name)
    // Once the opening has moved focus, another target waits for the next opening.
    popup.syncBehavior({ ...behavior, initialFocus: first }); popup.refresh()
    assert.equal(document.activeElement === target, true, create.name)
    popup.destroy(); window.close()
  }
})

test('the opening focus goes to the element marked with autofocus unless an initial focus target is named', () => {
  for (const create of [createDialog, createAlertDialog, createDrawer, createPopover]) {
    const window = new Window(), document = window.document
    const trigger = document.createElement('button'), root = document.createElement('section')
    const [close, disabled, heading, field] = ['button', 'input', 'h2', 'input'].map(name => root.appendChild(document.createElement(name)))
    const group = root.appendChild(document.createElement('div'))
    document.body.append(trigger, root)
    disabled.disabled = true
    heading.tabIndex = -1
    const popup = create({ root, trigger, modal: true, autoFocus: true, position: false })
    const opened = () => {
      popup.handleEvent('open')
      const active = document.activeElement
      popup.handleEvent('close')
      return active
    }
    // Neither an element that takes no focus nor a disabled one is a target, so the first tabbable one stays.
    group.setAttribute('autofocus', ''); disabled.setAttribute('autofocus', '')
    assert.ok(opened() === close, create.name)
    field.setAttribute('autofocus', '')
    assert.ok(opened() === field, create.name)
    heading.setAttribute('autofocus', '')
    assert.ok(opened() === heading, `${create.name}: outside the Tab order`)
    popup.syncBehavior({ modal: true, autoFocus: true, restoreFocus: true, trapFocus: true, initialFocus: close })
    assert.ok(opened() === close, `${create.name}: named target`)
    popup.destroy(); window.close()
  }
})

test('dialog-family behavior updates preserve focus and paint while reconciling native effects and future openings', () => {
  for (const create of [createDialog, createAlertDialog, createDrawer, createPopover]) {
    const window = new Window(), document = window.document
    const background = document.createElement('main'), trigger = document.createElement('button')
    const root = document.createElement('section'), first = document.createElement('input'), second = document.createElement('input')
    root.append(first, second); document.body.append(background, trigger, root); document.body.style.overflow = 'auto'
    let observers = 0, released = 0
    const Observer = window.MutationObserver
    window.MutationObserver = class extends Observer {
      constructor(callback) { super(callback); observers++ }
      disconnect() { super.disconnect(); released++ }
    }
    const popup = create({ root, trigger, modal: false, autoFocus: false, trapFocus: false,
      defaultOpen: true, retainExit: true, manageVisibility: false, position: false, closeOnInteractOutside: true })
    let paint; popup.subscribeLayerPresentation(value => { paint = value })
    const active = paint, state = popup.getSnapshot(); second.focus()
    const behavior = { modal: true, autoFocus: true, restoreFocus: false, trapFocus: true,
      label: 'Updated', initialFocus: first, interactOutsideExclusions: [background] }
    if (create !== createAlertDialog) {
      const nativeFailure = new Error('native projection failure'), setAttribute = trigger.setAttribute.bind(trigger)
      let rejectProjection = true
      trigger.setAttribute = (name, value) => {
        if (name === 'aria-hidden' && value === 'true' && rejectProjection) { rejectProjection = false; throw nativeFailure }
        setAttribute(name, value)
      }
      assert.throws(() => popup.syncBehavior(behavior), error => error === nativeFailure)
      assert.equal(document.body.style.overflow, 'auto'); assert.equal(released, observers)
      popup.refresh()
    } else assert.equal(popup.syncBehavior(behavior).ok, true)
    assert.equal(paint, active); assert.equal(popup.getSnapshot(), state); assert.equal(document.activeElement, second)
    assert.equal(root.getAttribute('aria-label'), 'Updated'); assert.equal(root.getAttribute('aria-modal'), 'true')
    assert.equal(background.inert, false); assert.equal(trigger.inert, true)
    assert.equal(document.body.style.overflow, 'hidden'); assert.equal(document.querySelectorAll('[data-sectile-focus-guard]').length, 2)
    assert.equal(popup.syncBehavior({ ...behavior, trapFocus: 'invalid' }).error.code, 'dom.popup-options-invalid')
    if (create === createAlertDialog) assert.equal(popup.syncBehavior({ ...behavior, modal: false }).error.code, 'dom.popup-options-invalid')
    assert.equal(paint, active); assert.equal(root.getAttribute('aria-label'), 'Updated')
    for (let index = 0; index < 32; index++) {
      const guard = document.querySelector('[data-sectile-focus-guard]')
      popup.syncBehavior({ ...behavior, trapFocus: false, interactOutsideExclusions: [] })
      assert.equal(document.querySelectorAll('[data-sectile-focus-guard]').length, 0)
      guard?.dispatchEvent(new window.Event('focus')); assert.equal(document.activeElement, second)
      assert.equal(background.inert, true)
      popup.syncBehavior(behavior); assert.equal(document.querySelectorAll('[data-sectile-focus-guard]').length, 2)
    }
    assert.equal(observers, create === createAlertDialog ? 1 : 2)
    assert.equal(released, create === createAlertDialog ? 0 : 1)
    document.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, composed: true }))
    const exiting = paint; assert.equal(exiting.phase, 'exiting'); assert.equal(exiting.generation, active.generation)
    assert.equal(document.activeElement, second); assert.equal(document.body.style.overflow, 'auto')
    popup.syncBehavior({ ...behavior, modal: create === createAlertDialog, restoreFocus: true, label: undefined })
    assert.equal(paint, exiting); assert.equal(root.hasAttribute('aria-label'), false)
    assert.equal(document.querySelectorAll('[data-sectile-focus-guard]').length, 0)
    popup.handleEvent('open'); assert.equal(document.activeElement, first)
    popup.handleEvent('close'); assert.equal(document.activeElement, trigger)
    popup.destroy(); assert.equal(document.querySelectorAll('[data-sectile-focus-guard]').length, 0)
    assert.equal(released, observers); assert.equal(document.body.style.overflow, 'auto')
    window.close()
  }
})

test('enabling or updating a lower modal respects the higher canonical modal owner', () => {
  const window = new Window(), document = window.document
  const lower = document.createElement('section'), upper = document.createElement('section'), background = document.createElement('main')
  document.body.append(background, lower, upper)
  const first = createDialog({ root: lower, modal: false, trapFocus: false, autoFocus: false, defaultOpen: true })
  const second = createDialog({ root: upper, trapFocus: false, autoFocus: false, defaultOpen: true })
  const behavior = { modal: true, trapFocus: false, autoFocus: false, restoreFocus: false }
  first.syncBehavior(behavior); assert.equal(lower.inert, true); assert.equal(upper.inert, false)
  first.syncBehavior({ ...behavior, trapFocus: true }); assert.equal(lower.inert, true); assert.equal(upper.inert, false)
  second.syncBehavior({ ...behavior, modal: false }); assert.equal(lower.inert, false); assert.equal(upper.inert, true)
  first.destroy(); second.destroy(); assert.equal(background.inert, false); assert.equal(upper.inert, false); window.close()
})

test('dom:modal-isolation:canonical-order-work reads each owned canonical rank once per refresh', () => {
  for (const size of [32, 256]) {
    const window = new Window(), document = window.document, effects = [], surfaces = []
    let reads = 0
    for (let index = 0; index < size; index++) {
      const surface = document.createElement('section'); surfaces.push(surface); document.body.append(surface)
      effects.push(acquireModalEffects(surface, [], () => { reads++; return size - index }))
    }
    let branchReads = 0
    const branches = Array.from({ length: size * 2 }, () => {
      const branch = document.createElement('div')
      Object.defineProperty(branch, 'isConnected', { get() { branchReads++; return false } })
      return branch
    })
    reads = 0; effects[0].update(branches); assert.equal(reads, size); assert.equal(branchReads, branches.length)
    assert.equal(surfaces[0].inert, false); assert.equal(surfaces.at(-1).inert, true)
    for (const effect of effects) effect.release()
    assert.ok(surfaces.every(surface => !surface.inert)); assert.equal(document.body.style.overflow, ''); window.close()
  }
})

test('modal dialog isolates background, locks scroll, handles document Escape, and restores state', () => {
  const window = new Window()
  const document = window.document
  const background = document.createElement('main')
  const trigger = document.createElement('button')
  const surface = document.createElement('section')
  const close = document.createElement('button')
  surface.append(close)
  document.body.append(background, trigger, surface)
  document.body.style.overflow = 'auto'

  const dialog = createDialog({ root: surface, trigger })
  dialog.handleEvent('open')

  assert.equal(background.inert, true)
  assert.equal(background.getAttribute('aria-hidden'), 'true')
  assert.equal(trigger.inert, true)
  assert.equal(document.body.style.overflow, 'hidden')
  assert.equal(document.activeElement, close)

  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  assert.equal(dialog.getSnapshot().state.open, false)
  assert.equal(background.inert, false)
  assert.equal(background.hasAttribute('aria-hidden'), false)
  assert.equal(trigger.inert, false)
  assert.equal(document.body.style.overflow, 'auto')
  assert.equal(document.activeElement, trigger)
  dialog.disconnect()
})

test('dialog preserves native Tab during composition and wraps through focus guards', () => {
  const window = new Window()
  const document = window.document
  const surface = document.createElement('section')
  const first = document.createElement('input')
  const second = document.createElement('input')
  surface.append(first, second)
  document.body.append(surface)
  const dialog = createDialog({ root: surface })
  dialog.handleEvent('open')
  const startGuard = document.querySelector('[data-sectile-focus-guard="start"]')
  const endGuard = document.querySelector('[data-sectile-focus-guard="end"]')
  assert.ok(startGuard)
  assert.ok(endGuard)

  first.focus()
  const tab = new window.KeyboardEvent('keydown', {
    key: 'Tab',
    bubbles: true,
    cancelable: true,
  })
  first.dispatchEvent(tab)
  assert.equal(tab.defaultPrevented, false)
  assert.equal(document.activeElement, first)

  second.focus()
  const composingTab = new window.KeyboardEvent('keydown', {
    key: 'Tab',
    bubbles: true,
    cancelable: true,
    isComposing: true,
  })
  second.dispatchEvent(composingTab)
  assert.equal(composingTab.defaultPrevented, false)
  assert.equal(document.activeElement, second)

  second.dispatchEvent(new window.CompositionEvent('compositionend', {
    bubbles: true,
    data: '글',
  }))
  assert.equal(document.activeElement, second)
  endGuard.focus()
  assert.equal(document.activeElement, first)

  const shiftTab = new window.KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey: true,
    bubbles: true,
    cancelable: true,
  })
  first.dispatchEvent(shiftTab)
  assert.equal(shiftTab.defaultPrevented, false)
  startGuard.focus()
  assert.equal(document.activeElement, second)

  const composingEscape = new window.KeyboardEvent('keydown', {
    key: 'Escape',
    bubbles: true,
    cancelable: true,
    isComposing: true,
  })
  first.dispatchEvent(composingEscape)
  assert.equal(composingEscape.defaultPrevented, false)
  assert.equal(dialog.getSnapshot().state.open, true)
  dialog.handleEvent('close')
  assert.equal(document.querySelector('[data-sectile-focus-guard]'), null)
  dialog.handleEvent('open')
  assert.equal(document.querySelectorAll('[data-sectile-focus-guard]').length, 2)
  dialog.disconnect()
  assert.equal(document.querySelector('[data-sectile-focus-guard]'), null)
})

test('nested modal effects restore the parent isolation before the page', () => {
  const window = new Window()
  const document = window.document
  const background = document.createElement('main')
  const outer = document.createElement('section')
  const inner = document.createElement('section')
  document.body.append(background, outer, inner)
  const first = createDialog({ root: outer })
  const second = createDialog({ root: inner })

  first.handleEvent('open')
  second.handleEvent('open')
  assert.equal(outer.inert, true)
  assert.equal(inner.inert, false)
  second.handleEvent('close')
  assert.equal(background.inert, true)
  assert.equal(outer.inert, false)
  assert.equal(document.body.style.overflow, 'hidden')
  first.handleEvent('close')
  assert.equal(background.inert, false)
  assert.equal(document.body.style.overflow, '')
  first.disconnect()
  second.disconnect()
})

test('nested modal effects remain isolated when the parent closes first', () => {
  const window = new Window()
  const document = window.document
  const background = document.createElement('main')
  const outer = document.createElement('section')
  const inner = document.createElement('section')
  document.body.append(background, outer, inner)
  const first = createDialog({ root: outer })
  const second = createDialog({ root: inner })

  first.handleEvent('open')
  second.handleEvent('open')
  first.handleEvent('close')
  assert.equal(background.inert, true)
  assert.equal(outer.inert, true)
  assert.equal(inner.inert, false)
  assert.equal(document.body.style.overflow, 'hidden')
  second.handleEvent('close')
  assert.equal(background.inert, false)
  assert.equal(outer.inert, false)
  assert.equal(document.body.style.overflow, '')
  first.disconnect()
  second.disconnect()
})

test('modal isolation covers background nodes added while open', async () => {
  const window = new Window()
  const document = window.document
  const surface = document.createElement('section')
  document.body.append(surface)
  const dialog = createDialog({ root: surface })
  dialog.handleEvent('open')
  const lateBackground = document.createElement('aside')
  document.body.append(lateBackground)
  await window.happyDOM.waitUntilComplete()
  assert.equal(lateBackground.inert, true)
  assert.equal(lateBackground.getAttribute('aria-hidden'), 'true')
  dialog.handleEvent('close')
  assert.equal(lateBackground.inert, false)
  assert.equal(lateBackground.hasAttribute('aria-hidden'), false)
  dialog.disconnect()
})

test('modal isolation releases detached background history after one observer refresh', async () => {
  for (const size of [16, 256, 2_048]) {
    const window = new Window()
    const document = window.document
    const surface = document.createElement('section')
    document.body.append(surface)
    const dialog = createDialog({ root: surface })
    dialog.handleEvent('open')
    const backgrounds = Array.from({ length: size }, () => document.createElement('aside'))
    document.body.append(...backgrounds)
    await window.happyDOM.waitUntilComplete()
    assert.equal(backgrounds.every((element) => element.inert && element.getAttribute('aria-hidden') === 'true'), true)

    let detachedRestores = 0
    for (const element of backgrounds) {
      const removeAttribute = element.removeAttribute.bind(element)
      element.removeAttribute = (name) => {
        if (name === 'aria-hidden' && !element.isConnected) detachedRestores += 1
        removeAttribute(name)
      }
      element.remove()
    }
    await window.happyDOM.waitUntilComplete()
    assert.equal(detachedRestores, size, `${size} removed backgrounds restore exactly once`)

    detachedRestores = 0
    const marker = document.createElement('aside')
    document.body.append(marker)
    await window.happyDOM.waitUntilComplete()
    assert.equal(detachedRestores, 0, `${size} removed backgrounds are absent from later isolation work`)
    assert.equal(marker.inert, true)

    dialog.handleEvent('close')
    assert.equal(detachedRestores, 0, `${size} removed backgrounds are absent from final cleanup`)
    assert.equal(marker.inert, false)
    assert.equal(marker.hasAttribute('aria-hidden'), false)

    const afterRelease = document.createElement('aside')
    document.body.append(afterRelease)
    await window.happyDOM.waitUntilComplete()
    assert.equal(afterRelease.inert, false)
    assert.equal(afterRelease.hasAttribute('aria-hidden'), false)
    dialog.disconnect()
  }
})

test('modal isolation keeps the original live baseline across repeated refreshes', async () => {
  const window = new Window()
  const document = window.document
  const background = document.createElement('main')
  background.inert = true
  background.setAttribute('aria-hidden', 'false')
  const surface = document.createElement('section')
  document.body.append(background, surface)
  const dialog = createDialog({ root: surface })
  dialog.handleEvent('open')

  for (let cycle = 0; cycle < 3; cycle += 1) {
    const marker = document.createElement('aside')
    document.body.append(marker)
    await window.happyDOM.waitUntilComplete()
    assert.equal(background.inert, true)
    assert.equal(background.getAttribute('aria-hidden'), 'true')
    marker.remove()
    await window.happyDOM.waitUntilComplete()
  }

  dialog.handleEvent('close')
  assert.equal(background.inert, true)
  assert.equal(background.getAttribute('aria-hidden'), 'false')
  dialog.disconnect()
})

test('dialog visibility ownership restores exact baseline and preserves consumer changes', () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('section')
  root.setAttribute('hidden', 'until-found')
  document.body.append(root)
  const dialog = createDialog({ root })

  assert.equal(root.getAttribute('hidden'), '')
  dialog.handleEvent('open')
  assert.equal(root.getAttribute('hidden'), null)
  dialog.disconnect()
  assert.equal(root.getAttribute('hidden'), 'until-found')

  const consumerRoot = document.createElement('section')
  document.body.append(consumerRoot)
  const consumerDialog = createDialog({ root: consumerRoot })
  assert.equal(consumerRoot.getAttribute('hidden'), '')
  consumerRoot.setAttribute('hidden', 'until-found')
  consumerDialog.disconnect()
  assert.equal(consumerRoot.getAttribute('hidden'), 'until-found')
})

test('initial focus retries after a framework makes managed content visible', () => {
  const window = new Window()
  const document = window.document
  const trigger = document.createElement('button')
  const surface = document.createElement('section')
  const close = document.createElement('button')
  surface.append(close)
  document.body.append(trigger, surface)
  surface.hidden = true
  trigger.focus()

  const dialog = createDialog({ root: surface, trigger, manageVisibility: false })
  dialog.handleEvent('open')
  assert.notEqual(document.activeElement, close)
  assert.equal(dialog.syncBehavior({
    modal: true, autoFocus: true, restoreFocus: true, trapFocus: true, label: 'Updated while hidden',
  }).ok, true)
  surface.hidden = false
  dialog.refresh()
  assert.equal(document.activeElement === close, true)
  dialog.disconnect()
})

test('dialog overlay uses the common interact-outside dismissal path', () => {
  const window = new Window()
  const document = window.document
  const background = document.createElement('main')
  const overlay = document.createElement('div')
  overlay.setAttribute('aria-hidden', 'true')
  const surface = document.createElement('section')
  document.body.append(background, overlay, surface)
  let asked
  const dialog = createDialog({ root: surface, overlay, onOpenChangeRequest: (details) => { asked = details } })

  dialog.handleEvent('open')
  assert.equal(background.inert, true)
  assert.equal(overlay.inert, false)
  assert.equal(overlay.getAttribute('aria-hidden'), 'true')
  overlay.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, composed: true }))

  assert.equal(asked?.reason, 'interact-outside')
  assert.equal(asked?.event?.target, overlay)
  assert.equal(dialog.getSnapshot().state.open, false)
  dialog.disconnect()
})

test('interact-outside can be cancelled or excluded for specific elements', () => {
  const window = new Window()
  const document = window.document
  const ignored = document.createElement('aside')
  const ignoredChild = document.createElement('button')
  const overlay = document.createElement('div')
  const surface = document.createElement('section')
  ignored.append(ignoredChild)
  document.body.append(ignored, overlay, surface)
  let outsideCalls = 0
  const dialog = createPopover({
    root: surface,
    modal: true,
    position: false,
    interactOutsideExclusions: [ignored],
    onOpenChangeRequest: (details) => {
      if (details.reason !== 'interact-outside') return
      outsideCalls += 1
      details.cancel()
    },
  })

  dialog.handleEvent('open')
  assert.equal(ignored.inert, false)
  const pointer = () => new window.PointerEvent('pointerdown', { button: 0, bubbles: true, composed: true, cancelable: true })
  const excluded = pointer(); ignoredChild.dispatchEvent(excluded)
  assert.equal(excluded.defaultPrevented, false, 'author-owned input exclusions preserve native focus')
  assert.equal(outsideCalls, 0)
  assert.equal(dialog.getSnapshot().state.open, true)

  const outside = pointer(); overlay.dispatchEvent(outside)
  assert.equal(outside.defaultPrevented, true, 'modal focus protection cancels the original pointer default')
  assert.equal(outsideCalls, 1)
  assert.equal(dialog.getSnapshot().state.open, true)
  dialog.disconnect()
})

test('modal pointer focus respects admitted portalled surfaces and the highest modal boundary', () => {
  const window = new Window(), document = window.document
  const parentRoot = document.createElement('section'), childRoot = document.createElement('section'), nestedRoot = document.createElement('section')
  const trigger = document.createElement('button'), childButton = document.createElement('button'), outside = document.createElement('div')
  parentRoot.append(trigger); childRoot.append(childButton); document.body.append(parentRoot, childRoot, nestedRoot, outside)
  const parent = createDialog({ root: parentRoot, defaultOpen: true, autoFocus: false, closeOnInteractOutside: false })
  const child = createPopover({ root: childRoot, trigger, defaultOpen: true, autoFocus: false, closeOnInteractOutside: false, position: false })
  let nested
  const down = (target, button = 0) => {
    const event = new window.PointerEvent('pointerdown', { button, bubbles: true, composed: true, cancelable: true })
    target.dispatchEvent(event); return event.defaultPrevented
  }
  try {
    assert.equal(down(childButton), false, 'a higher portalled child retains normal input focus')
    assert.equal(down(parentRoot), false); assert.equal(down(outside), true)
    assert.equal(down(outside, 2), false, 'secondary pointer behavior is unchanged')
    nested = createDialog({ root: nestedRoot, defaultOpen: true, autoFocus: false, closeOnInteractOutside: false })
    assert.equal(down(childButton), true, 'a higher modal excludes lower input surfaces')
    assert.equal(down(nestedRoot), false)
    nested.destroy(); nested = undefined
    assert.equal(down(childButton), false, 'closing the higher modal restores its parent input branch')
    parent.syncBehavior({ modal: false, trapFocus: false, autoFocus: false, restoreFocus: true })
    assert.equal(down(outside), false, 'nonmodal outside input passes through')
  } finally { nested?.destroy(); child.destroy(); parent.destroy(); window.close() }
})

test('modal outside guard precedes reentrant close or disposal in the outside callback', () => {
  for (const action of ['close', 'disconnect']) {
    const window = new Window(), document = window.document
    const root = document.createElement('section'), outside = document.createElement('div'); document.body.append(root, outside)
    let observed = false, popup
    popup = createDialog({ root, defaultOpen: true, autoFocus: false, onOpenChangeRequest: details => {
      if (details.reason !== 'interact-outside') return
      observed = details.event.defaultPrevented
      if (action === 'close') popup.handleEvent('close'); else popup.disconnect()
    } })
    try {
      const event = new window.PointerEvent('pointerdown', { button: 0, bubbles: true, composed: true, cancelable: true })
      outside.dispatchEvent(event); assert.equal(observed, true); assert.equal(event.defaultPrevented, true)
      assert.equal(popup.getLayerOrder(), null)
    } finally { popup.destroy(); window.close() }
  }
})

test('closing a higher modal does not hand pointer focus protection to the lower modal mid-dispatch', () => {
  for (const reverse of [false, true]) {
    const window = new Window(), document = window.document
    const lowerRoot = document.createElement('section'), upperRoot = document.createElement('section')
    const outside = document.createElement('button'); document.body.append(lowerRoot, upperRoot, outside)
    const lowerOptions = { root: lowerRoot, autoFocus: false, closeOnInteractOutside: false }
    const upperOptions = { root: upperRoot, autoFocus: false, trapFocus: false }
    const first = createDialog(reverse ? upperOptions : lowerOptions)
    const second = createDialog(reverse ? lowerOptions : upperOptions)
    const [lower, upper] = reverse ? [second, first] : [first, second]
    try {
      lower.handleEvent('open'); upper.handleEvent('open')
      assert.equal(upper.syncLayerParent(lowerRoot).ok, true)
      const pointer = new window.PointerEvent('pointerdown', { button: 0, bubbles: true, composed: true, cancelable: true })
      outside.dispatchEvent(pointer)
      assert.equal(upper.getSnapshot().state.open, false)
      assert.equal(lower.getSnapshot().state.open, true)
      assert.equal(pointer.defaultPrevented, false)
      outside.dispatchEvent(pointer)
      assert.equal(pointer.defaultPrevented, true, 'redispatch selects the newly exposed guard')
    } finally { upper.destroy(); lower.destroy(); window.close() }
  }
})

test('outside callbacks preserve native propagation on the original pointer event', () => {
  for (const method of ['stopPropagation', 'stopImmediatePropagation']) {
    const window = new Window(), document = window.document
    const upperRoot = document.createElement('section'), lowerRoot = document.createElement('section')
    const outside = document.createElement('button'); document.body.append(lowerRoot, upperRoot, outside)
    const calls = []
    const upper = createDialog({ root: upperRoot, autoFocus: false, onOpenChangeRequest(details) {
      if (details.reason !== 'interact-outside') return
      calls.push('upper')
      details.cancel()
      details.event[method]()
    } })
    const lower = createDialog({ root: lowerRoot, autoFocus: false, onOpenChangeRequest(details) { if (!details.open) calls.push('lower') } })
    try {
      lower.handleEvent('open'); upper.handleEvent('open')
      assert.equal(upper.syncLayerParent(lowerRoot).ok, true)
      outside.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, bubbles: true, composed: true, cancelable: true }))
      assert.deepEqual(calls, ['upper'])
      assert.equal(lower.getSnapshot().state.open, true)
      assert.equal(upper.getSnapshot().state.open, true)
    } finally { upper.destroy(); lower.destroy(); window.close() }
  }
})

test('a committed Escape remains consumed when the close callback throws', () => {
  for (const upperKind of ['dialog', 'select']) {
    const window = new Window(), document = window.document
    const upperRoot = document.createElement('section'), lowerRoot = document.createElement('section')
    const outside = document.createElement('button'), trigger = document.createElement('button')
    document.body.append(lowerRoot, upperRoot, outside, trigger)
    const failure = new Error('failed close callback')
    const errors = []
    window.addEventListener('error', (event) => { errors.push(event.error); event.preventDefault() })
    const onOpenChange = (open) => { if (!open) throw failure }
    const upper = upperKind === 'dialog'
      ? createDialog({ root: upperRoot, autoFocus: false, onOpenChange })
      : createSelect({ root: upperRoot, popup: upperRoot, trigger, items: ['a'], position: false, onOpenChange })
    const lower = createDialog({ root: lowerRoot, autoFocus: false })
    const escape = () => new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    try {
      lower.handleEvent('open'); upper.handleEvent('open')
      assert.equal(upper.syncLayerParent(lowerRoot).ok, true)
      const first = escape(); outside.dispatchEvent(first)
      assert.equal(first.defaultPrevented, true)
      assert.deepEqual(errors, [failure])
      assert.equal(upper.getSnapshot().state.open, false)
      assert.equal(lower.getSnapshot().state.open, true)
      outside.dispatchEvent(escape())
      assert.equal(lower.getSnapshot().state.open, false)
      assert.deepEqual(errors, [failure])
    } finally { upper.destroy(); lower.destroy(); window.close() }
  }
})

test('Escape cancels a focused draft before dismissing its dialog', () => {
  const window = new Window(), document = window.document
  const trigger = document.createElement('button'), root = document.createElement('section')
  const fieldElement = document.createElement('input')
  root.append(fieldElement); document.body.append(trigger, root)
  const changes = []
  const dialog = createDialog({ root, trigger, defaultOpen: true })
  const field = createNumberField({ input: fieldElement, defaultValue: '12', onValueChange: change => changes.push(change.value) })
  const escape = target => target.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  try {
    fieldElement.focus()
    fieldElement.value = '13'; fieldElement.setSelectionRange(2, 2)
    fieldElement.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }))
    assert.equal(field.getText(), '13'); assert.equal(field.getValue(), '12')
    assert.equal(escape(fieldElement), false)
    assert.equal(dialog.getSnapshot().state.open, true)
    assert.equal(document.activeElement, fieldElement)
    assert.equal(field.getText(), '12'); assert.deepEqual(changes, [])
    assert.equal(escape(fieldElement), false)
    assert.equal(dialog.getSnapshot().state.open, false)
    assert.deepEqual(changes, [])
  } finally { field.destroy(); dialog.destroy(); window.close() }
})

test('a target that replaces the top layer cannot retarget the same Escape', () => {
  const window = new Window(), document = window.document
  const lowerRoot = document.createElement('section'), upperRoot = document.createElement('section')
  const target = document.createElement('button')
  document.body.append(lowerRoot, upperRoot, target)
  const lower = createPopover({ root: lowerRoot, defaultOpen: true, position: false })
  const upper = createPopover({ root: upperRoot, defaultOpen: true, position: false })
  const escape = () => target.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  try {
    target.addEventListener('keydown', () => {
      upper.handleEvent('close')
      upper.handleEvent('open')
    }, { once: true })
    assert.equal(escape(), true)
    assert.equal(upper.getSnapshot().state.open, true)
    assert.equal(lower.getSnapshot().state.open, true)
    assert.equal(escape(), false)
    assert.equal(upper.getSnapshot().state.open, false)
    assert.equal(lower.getSnapshot().state.open, true)
  } finally { upper.destroy(); lower.destroy(); window.close() }
})

test('Select returns focus on accepted Escape and leaves Escape available when closed', () => {
  for (const controlled of [false, true]) {
    const window = new Window(), document = window.document
    const root = document.createElement('section'), popup = document.createElement('div')
    const trigger = document.createElement('button'), item = document.createElement('button')
    popup.append(item); root.append(trigger, popup); document.body.append(root)
    const changes = []
    const select = createSelect({ root, popup, trigger, items: ['a'], position: false, onOpenChange: open => changes.push(open),
      ...(controlled ? { open: true } : { defaultOpen: true }) })
    select.setItemAttributes(item, 'a')
    const escape = target => target.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    try {
      item.focus()
      assert.equal(escape(item), false)
      assert.deepEqual(changes, [false])
      if (controlled) {
        assert.equal(select.getSnapshot().state.open, true)
        assert.equal(document.activeElement, item)
        assert.equal(select.syncControlledValues({ open: false }).ok, true)
      }
      assert.equal(select.getSnapshot().state.open, false)
      assert.equal(document.activeElement, trigger)
      assert.equal(escape(trigger), true)
      assert.deepEqual(changes, [false])
    } finally { select.destroy(); window.close() }
  }
})
