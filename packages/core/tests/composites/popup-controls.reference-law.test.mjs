/* Composite evidence: what opens and closes, as a full table of states and events, and with an owner of the open state */
import assert from 'node:assert/strict'
import test from 'node:test'
import * as alertDialog from '../../.verification-dist/alert-dialog.js'
import * as dialog from '../../.verification-dist/dialog.js'
import * as disclosure from '../../.verification-dist/disclosure.js'
import * as drawer from '../../.verification-dist/drawer.js'
import { returnsFocus } from '../../.verification-dist/layer-stack.js'
import * as popover from '../../.verification-dist/popover.js'
import * as tooltip from '../../.verification-dist/tooltip.js'
import { unwrap } from '../support.mjs'

const REASONS = [
  'escape', 'interact-outside', 'focus-leave', 'close-button', 'trigger', 'select', 'swipe', 'anchor-hidden', 'programmatic', 'ancestor-closed',
]
const STAYS = ['focus-leave', 'ancestor-closed']
const FOCUS = [{ type: 'request-initial-focus' }], RESTORE = [{ type: 'request-focus-restore' }]
const changed = (open) => [{ type: 'open-changed', open }]
/** What each family asks for once it is open, and once it is closed. */
const FAMILIES = {
  dialog: { create: dialog.tryCreateDialogState, apply: dialog.applyDialogEvent, control: dialog.createDialogController, opened: FOCUS, closed: RESTORE },
  'alert dialog': {
    create: alertDialog.tryCreateAlertDialogState, apply: alertDialog.applyAlertDialogEvent, control: alertDialog.createAlertDialogController,
    opened: [...FOCUS, { type: 'announce-alert' }], closed: RESTORE,
  },
  popover: { create: popover.tryCreatePopoverState, apply: popover.applyPopoverEvent, control: popover.createPopoverController, opened: FOCUS, closed: RESTORE },
  drawer: { create: drawer.tryCreateDrawerState, apply: drawer.applyDrawerEvent, control: drawer.createDrawerController, opened: FOCUS, closed: RESTORE },
  tooltip: { create: tooltip.tryCreateTooltipState, apply: tooltip.applyTooltipEvent, control: tooltip.createTooltipController, opened: changed(true), closed: changed(false) },
  disclosure: {
    create: disclosure.tryCreateDisclosureState, apply: disclosure.applyDisclosureEvent, control: disclosure.createDisclosureController,
    opened: changed(true), closed: changed(false), page: true,
  },
}
const EVENTS = ['open', 'close', 'toggle', { type: 'set-open', open: true }, { type: 'set-open', open: false }]
const target = (open, event) => (event === 'toggle' ? !open : typeof event === 'object' ? event.open : event === 'open')

test('every family opens and closes by one table and asks for something only when it really changes', () => {
  for (const [name, { create, apply, opened, closed }] of Object.entries(FAMILIES)) for (const open of [false, true]) {
    for (const event of EVENTS) {
      const label = `${name} ${open} ${JSON.stringify(event)}`, state = unwrap(create(open)), update = unwrap(apply(state, event)), next = target(open, event)
      assert.equal(update.state.open, next, label)
      assert.equal(update.state === state, next === open, label)
      assert.deepEqual(update.commands, next === open ? [] : next ? opened : closed, label)
      for (const value of [update, update.state, update.commands, ...update.commands]) assert.ok(Object.isFrozen(value), label)
    }
    const state = unwrap(create(open))
    for (const event of ['set-open', 'escape', '', undefined, 1, {}, { type: 'open' }, { type: 'set-open' }, { type: 'set-open', open: 1 }, { type: 'constructor' }]) {
      const refused = apply(state, event)
      assert.equal(refused.ok, false, `${name} ${JSON.stringify(event)}`); assert.equal(refused.error.class, 'transition-rejection')
    }
    assert.equal(apply({ ...state, open: 'yes' }, 'close').ok, false, name)
  }
})

test('the focus goes back by the reason of a close', () => {
  assert.deepEqual(REASONS.filter((reason) => !returnsFocus(reason)), STAYS)
  assert.equal(returnsFocus(undefined), true)
  for (const name of ['dialog', 'alert dialog', 'popover', 'drawer']) {
    const { create, apply } = FAMILIES[name], state = unwrap(create(true))
    for (const reason of [undefined, ...REASONS]) {
      const event = { type: 'set-open', open: false, ...(reason === undefined ? {} : { reason }) }
      assert.deepEqual(unwrap(apply(state, event)).commands, STAYS.includes(reason) ? [] : RESTORE, `${name} ${reason}`)
    }
  }
})

/** A control that writes down everything that it asks for and tells, in the order in which it does. */
function traced({ control }, options = {}, host = {}) {
  const trace = []
  const controller = unwrap(control({
    onOpenChange: (open) => trace.push(open ? 'opens' : 'closes'),
    onInitialFocus: () => trace.push('focus'), onFocusRestore: () => trace.push('restore'), onAnnounce: () => trace.push('announce'),
    ...options,
  }, {
    toEvent: (key) => ({ escape: 'close', enter: 'toggle' })[key] ?? null,
    unsupported: (key, name) => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: `${name} has no use for ${key}.` }),
    publishEffect: (command) => trace.push(command.type), complete: () => trace.push('complete'), ...host,
  }))
  return { controller, trace, said: () => trace.splice(0), open: () => controller.getSnapshot().state.open }
}
const told = ({ opened, closed }, open) => (open ? opened : closed).flatMap(({ type }) =>
  ({ 'request-initial-focus': ['focus'], 'request-focus-restore': ['restore'], 'announce-alert': ['announce'] })[type] ?? [])
const asked = ({ opened, closed }, open) => (open ? opened : closed).map(({ type }) => type)

test('an owner that accepts gets the same control as no owner, and one that refuses hears only the question', () => {
  for (const [name, family] of Object.entries(FAMILIES)) for (const start of [false, true]) {
    const free = traced(family, { defaultOpen: start })
    const store = { open: start }
    const owned = traced(family, { open: start, onOpenChange: (open) => { store.open = open; owned.trace.push(open ? 'opens' : 'closes') } })
    const kept = traced(family, { open: start })
    for (const event of [...EVENTS, ...EVENTS.toReversed(), 'toggle', 'toggle', 'close', 'close']) {
      const label = `${name} from ${start} ${JSON.stringify(event)}`, before = free.open(), next = target(before, event)
      unwrap(free.controller.handleEvent(event))
      assert.equal(free.open(), next, label)
      assert.deepEqual(free.said(), next === before ? ['complete'] : [...asked(family, next), next ? 'opens' : 'closes', ...told(family, next), 'complete'], label)

      unwrap(owned.controller.handleEvent(event))
      assert.equal(owned.open(), before, label)
      assert.deepEqual(owned.said(), next === before ? ['complete'] : [next ? 'opens' : 'closes', 'complete'], label)
      unwrap(owned.controller.syncControlledValue(store.open))
      assert.equal(owned.open(), next, label)
      assert.deepEqual(owned.said(), next === before ? [] : [...asked(family, next), ...told(family, next), 'complete'], label)

      const state = kept.controller.getSnapshot().state, wanted = target(start, event)
      unwrap(kept.controller.handleEvent(event)); unwrap(kept.controller.syncControlledValue(start))
      assert.equal(kept.controller.getSnapshot().state, state, label)
      assert.deepEqual(kept.said(), wanted === start ? ['complete'] : [wanted ? 'opens' : 'closes', 'complete'], label)
    }
  }
})

test('an answer from inside the question keeps its reason, and a later one has none', () => {
  const ways = {
    inside: (controller) => ({ onOpenChange: (open) => { unwrap(controller().syncControlledValue(open)) } }),
    later: () => ({}),
  }
  for (const name of ['dialog', 'alert dialog', 'popover', 'drawer']) for (const [way, options] of Object.entries(ways)) for (const reason of REASONS) {
    const label = `${name} ${way} ${reason}`, control = traced(FAMILIES[name], { open: true, ...options(() => control.controller) })
    unwrap(control.controller.handleEvent({ type: 'set-open', open: false, reason }))
    if (way === 'later') unwrap(control.controller.syncControlledValue(false))
    assert.equal(control.open(), false, label)
    const goesBack = way === 'later' || !STAYS.includes(reason)
    assert.equal(control.said().includes('restore'), goesBack, label)
  }
  // A question that the owner refused leaves nothing behind for a close of its own.
  const { controller, said } = traced(FAMILIES.dialog, { open: true })
  unwrap(controller.handleEvent({ type: 'set-open', open: false, reason: 'focus-leave' })); said()
  unwrap(controller.syncControlledValue(true)); unwrap(controller.syncControlledValue(false))
  assert.deepEqual(said(), ['request-focus-restore', 'restore', 'complete'])
})

test('what is open can be closed while it is disabled, and a disclosure stays as it is', () => {
  for (const [name, family] of Object.entries(FAMILIES)) for (const open of [false, true]) for (const event of EVENTS) {
    const { controller } = traced(family, { defaultOpen: open, disabled: true }), label = `${name} ${open} ${JSON.stringify(event)}`
    const leaves = family.page !== true && !target(open, event)
    assert.equal(controller.handleEvent(event).ok, leaves, label)
    assert.equal(controller.getSnapshot().state.open, leaves ? false : open, label)
  }
  const { controller } = traced(FAMILIES.dialog)
  assert.equal(controller.getInteraction().disabled, false)
  unwrap(controller.syncInteraction({ disabled: true }))
  assert.equal(controller.getInteraction().disabled, true)
  assert.equal(controller.handleEvent('open').error.code, 'interaction-disabled')
  assert.equal(controller.syncInteraction({ disabled: 'yes' }).ok, false); assert.equal(controller.getInteraction().disabled, true)
  assert.equal(controller.handleKeyboardInput('enter').error.code, 'interaction-disabled')
  const moved = traced(FAMILIES.drawer, { defaultOpen: true, disabled: true, side: 'left' }).controller
  unwrap(moved.handleEvent({ type: 'set-side', side: 'top' })); assert.equal(moved.getSnapshot().state.side, 'top')
  const readOnly = traced(FAMILIES.disclosure, { readOnly: true }).controller
  assert.equal(readOnly.handleEvent('open').error.code, 'interaction-read-only')
})

test('a host can ask where an event leads before it sends the event', () => {
  for (const [name, family] of Object.entries(FAMILIES)) for (const open of [false, true]) for (const disabled of [false, true]) {
    for (const event of [...EVENTS, 'escape', undefined]) {
      const label = `${name} ${open} ${disabled} ${JSON.stringify(event)}`
      const free = traced(family, { defaultOpen: open, disabled }), owned = traced(family, { open, disabled })
      const before = [free.controller.getSnapshot(), owned.controller.getSnapshot()], leads = [free, owned].map(({ controller }) => controller.preview(event))
      assert.equal(free.controller.getSnapshot(), before[0], label); assert.equal(owned.controller.getSnapshot(), before[1], label)
      assert.deepEqual([free.said(), owned.said()], [[], []], label)
      const result = free.controller.handleEvent(event)
      for (const lead of leads) {
        assert.equal(lead.ok, result.ok, label)
        if (lead.ok) assert.deepEqual(lead.value, free.controller.getSnapshot().state, label)
        else assert.equal(lead.error.code, result.error.code, label)
      }
    }
  }
})

test('a key that changes nothing is left to what is around the control', () => {
  for (const [name, family] of Object.entries(FAMILIES)) {
    const { controller, said } = traced(family)
    const before = controller.getSnapshot()
    for (const key of ['escape', 'x']) {
      const left = controller.handleKeyboardInput(key)
      assert.equal(left.ok, false, name); assert.equal(left.error.code, 'unsupported-dom-key', name)
    }
    assert.equal(controller.getSnapshot(), before); assert.deepEqual(said(), [])
    unwrap(controller.handleKeyboardInput('enter')); assert.equal(controller.getSnapshot().state.open, true)
    unwrap(controller.handleKeyboardInput('escape')); assert.equal(controller.getSnapshot().state.open, false)
  }
  const plain = unwrap(dialog.createDialogController({}, {}))
  assert.equal(plain.handleKeyboardInput('escape').error.code, 'unsupported-input')
})

test('a host without room keeps the control closed, whoever asks', () => {
  const full = { class: 'resource-rejection', code: 'item-ceiling-exceeded', message: 'There is no room for another layer.' }
  for (const [name, family] of Object.entries(FAMILIES)) {
    let room = false
    const admit = (open) => (open && !room ? { ok: false, error: full } : { ok: true, value: open })
    const made = (options) => family.control(options, { admit })
    assert.equal(made({ defaultOpen: true }).error.code, full.code, name); assert.equal(made({ open: true }).error.code, full.code, name)
    const free = unwrap(made({})), owned = unwrap(made({ open: false, onOpenChange: () => {} }))
    assert.equal(free.handleEvent('open').error.code, full.code, name); assert.equal(free.getSnapshot().state.open, false, name)
    assert.equal(owned.syncControlledValue(true).error.code, full.code, name); assert.equal(owned.getSnapshot().state.open, false, name)
    room = true
    unwrap(free.handleEvent('open')); unwrap(owned.syncControlledValue(true))
    assert.equal(free.getSnapshot().state.open && owned.getSnapshot().state.open, true, name)
  }
})

test('only the owner of the open state gives one, and only a boolean', () => {
  for (const [name, { control }] of Object.entries(FAMILIES)) {
    assert.equal(control({ open: 'yes' }, {}).ok, false, name); assert.equal(control({ defaultOpen: 1 }, {}).ok, false, name)
    assert.equal(unwrap(control({}, {})).syncControlledValue(true).ok, false, name)
    const owned = unwrap(control({ open: false }, {})), before = owned.getSnapshot()
    for (const value of [undefined, null, 'yes', 1]) assert.equal(owned.syncControlledValue(value).ok, false, `${name} ${value}`)
    assert.equal(owned.getSnapshot(), before, name); assert.equal(unwrap(owned.syncControlledValue(false)), before, name)
  }
})
