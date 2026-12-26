import assert from 'node:assert/strict'
import test from 'node:test'
import { createAlertDialog } from '../.verification-dist/alert-dialog.js'
import { createDialog } from '../.verification-dist/dialog.js'
import { createDisclosure } from '../.verification-dist/disclosure.js'
import { createDrawer } from '../.verification-dist/drawer.js'
import { createPopover } from '../.verification-dist/popover.js'
import { createTooltip } from '../.verification-dist/tooltip.js'

test('a terminal drawer keeps its side when it closes, and takes another one while it is disabled', () => {
  const drawer = createDrawer({ defaultOpen: true, side: 'left', disabled: true })
  assert.equal(drawer.state.side, 'left')
  assert.equal(drawer.send({ type: 'set-side', side: 'right' }), true)
  assert.equal(drawer.handleKeyboardInput({ key: 'escape' }), true, 'what is open can always be closed')
  assert.deepEqual(drawer.state, { open: false, side: 'right' })
  assert.equal(drawer.send('open'), false)
})

test('a terminal disclosure that is disabled or read-only stays as it is', () => {
  for (const policy of [{ disabled: true }, { readOnly: true }]) {
    const disclosure = createDisclosure({ defaultOpen: true, ...policy })
    assert.equal(disclosure.handleKeyboardInput({ key: 'space' }), false)
    assert.equal(disclosure.send('close'), false)
    assert.equal(disclosure.state.open, true)
  }
})

test('a terminal popup that closes for a reason gives the focus back only when nobody chose another place', () => {
  const restored = []
  for (const reason of [undefined, 'escape', 'focus-leave', 'ancestor-closed']) {
    const dialog = createDialog({ defaultOpen: true, onFocusRestore: () => restored.push(reason) })
    dialog.send(reason === undefined ? 'close' : { type: 'set-open', open: false, reason })
    assert.equal(dialog.state.open, false)
  }
  assert.deepEqual(restored, [undefined, 'escape'])
})

for (const { name, create, opening, closing } of [
  { name: 'Popover', create: createPopover, opening: ['focus'], closing: ['restore'] },
  { name: 'Dialog', create: createDialog, opening: ['focus'], closing: ['restore'] },
  { name: 'AlertDialog', create: createAlertDialog, opening: ['focus', 'announce'], closing: ['restore'] },
  { name: 'Drawer', create: createDrawer, opening: ['focus'], closing: ['restore'] },
  { name: 'Tooltip', create: createTooltip, opening: [], closing: [] },
]) {
  test(`terminal ${name} drains committed commands and observers before the callback errors escape in order`, () => {
    for (const open of [true, false]) {
      const commands = open ? opening : closing
      for (const firstPhase of ['change', ...commands]) {
        for (const failure of [new Error('first callback failed'), undefined, null]) {
          const trace = [], thrown = []
          const fail = (error) => { thrown.push(error); throw error }
          const publish = (phase) => {
            trace.push(phase)
            assert.equal(control.getSnapshot().revision, 1)
            assert.equal(control.state.open, open)
            if (phase === firstPhase) fail(failure)
            if (thrown.length > 0) fail(new Error('later callback failed'))
          }
          const control = create({
            defaultOpen: !open,
            onInitialFocus: () => publish('focus'),
            onFocusRestore: () => publish('restore'),
            onAnnounce: () => publish('announce'),
            onOpenChange: () => publish('change'),
            onUpdate: () => { trace.push('update'); fail(new Error('update failed')) },
          })
          control.subscribe((snapshot) => {
            trace.push(`observer:${snapshot.revision}:${snapshot.state.open}`)
            fail(new Error('observer failed'))
          })
          control.subscribe((snapshot) => trace.push(`later:${snapshot.revision}`))

          assert.throws(
            () => open ? control.send('open') : control.handleKeyboardInput({ key: 'escape' }),
            (error) => {
              assert.deepEqual(error.errors, thrown)
              return true
            },
          )
          assert.ok(Object.is(thrown[0], failure))
          assert.equal(control.state.open, open)
          assert.deepEqual(trace, ['change', ...commands, `observer:1:${open}`, 'later:1', 'update'])
          control.destroy()
        }
      }
    }
  })

  test(`terminal ${name} publishes controlled synchronization once and retains external ownership`, () => {
    for (const synchronize of [false, true]) {
      for (const throws of [false, true]) {
        const failure = new Error('proposal failed')
        const snapshots = []
        const effects = []
        let updates = 0
        const control = create({
          open: false,
          onInitialFocus: () => effects.push('focus'),
          onAnnounce: () => effects.push('announce'),
          onOpenChange: (proposed) => {
            if (synchronize) assert.equal(control.update(proposed).ok, true)
            if (throws) throw failure
          },
          onUpdate: () => { updates += 1 },
        })
        control.subscribe((snapshot) => snapshots.push([snapshot.revision, snapshot.state.open]))
        if (throws) assert.throws(() => control.send('open'), (error) => error === failure)
        else assert.equal(control.send('open'), true)
        const revision = synchronize ? 2 : 1
        assert.deepEqual(snapshots, [[revision, synchronize]])
        assert.deepEqual(effects, synchronize ? opening : [], 'a popup that its owner keeps closed takes no focus')
        assert.equal(updates, 1)
        assert.equal(control.state.open, synchronize)
        assert.equal(control.update(false).ok, true)
        // A value that the control has already makes no new revision.
        assert.deepEqual(snapshots.at(-1), synchronize ? [3, false] : [1, false])
        assert.equal(updates, synchronize ? 2 : 1)
        control.destroy()
      }
    }
  })

  test(`terminal ${name} leaves rejected transitions unpublished`, () => {
    for (const policy of [{}, { disabled: true }]) {
      const trace = []
      const control = create({
        ...policy,
        onInitialFocus: () => trace.push('focus'),
        onAnnounce: () => trace.push('announce'),
        onOpenChange: () => trace.push('change'),
        onUpdate: () => trace.push('update'),
      })
      control.subscribe(() => trace.push('observer'))
      const initial = control.getSnapshot()
      assert.equal(control.send('invalid'), false)
      assert.equal(control.handleKeyboardInput({ key: 'tab' }), false)
      if (policy.disabled) assert.equal(control.send('open'), false)
      assert.equal(control.update(true).ok, false)
      assert.equal(control.getSnapshot(), initial)
      assert.deepEqual(trace, [])
      control.destroy()
    }
  })
}

test('terminal popup reentrant callbacks publish the latest revision without duplicate delivery', () => {
  for (const source of ['focus', 'change', 'subscriber', 'update']) {
    for (const throws of [false, true]) {
      const failure = new Error('reentrant callback failed')
      const snapshots = []
      let updates = 0
      let restores = 0
      const close = () => {
        assert.equal(control.send('close'), true)
        if (throws) throw failure
      }
      const control = createDialog({
        onInitialFocus: () => { if (source === 'focus') close() },
        onFocusRestore: () => { restores += 1 },
        onOpenChange: (open) => { if (source === 'change' && open) close() },
        onUpdate: () => {
          updates += 1
          if (source === 'update' && control.getSnapshot().revision === 1) close()
        },
      })
      control.subscribe((snapshot) => {
        snapshots.push([snapshot.revision, snapshot.state.open])
        if (source === 'subscriber' && snapshot.revision === 1) close()
      })
      if (throws) assert.throws(() => control.send('open'), (error) => error === failure)
      else assert.equal(control.send('open'), true)
      assert.deepEqual(snapshots, ['focus', 'change'].includes(source)
        ? [[2, false]] : [[1, true], [2, false]])
      assert.equal(control.getSnapshot().revision, 2)
      assert.equal(control.state.open, false)
      assert.equal(updates, source === 'update' ? 2 : 1)
      assert.equal(restores, 1)
      control.destroy()
    }
  }
})
