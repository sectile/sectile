/* Composite evidence: Select and Cascade Select keep one popup rule through every event, owner step and refusal */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applySelectEvent, createSelectState, reconcileSelectState, selectIntent, synchronizeSelectState,
} from '../../.verification-dist/select.js'
import {
  applyCascadeSelectEvent, cascadeSelectIntent, createCascadeSelectState, getCascadeSelectColumns,
  isCascadeSelectSelectable, reconcileCascadeSelectState, synchronizeCascadeSelectState,
} from '../../.verification-dist/cascade-select.js'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import { createTree } from '../../.verification-dist/structures/tree.js'
import { powerset, unwrap } from '../support.mjs'

const ids = ['a', 'b', 'c']
const domain = createSequence(ids)
const nodes = [
  { id: 'x', parentID: null }, { id: 'y', parentID: null }, { id: 'z', parentID: null },
  { id: 'x1', parentID: 'x' }, { id: 'x2', parentID: 'x' }, { id: 'y1', parentID: 'y' },
  { id: 'x1a', parentID: 'x1' }, { id: 'x1b', parentID: 'x1' },
]
const tree = createTree(nodes)
const all = nodes.map((node) => node.id)

/** One popup machine seen through the few questions that both share. */
const machines = [
  {
    name: 'Select',
    ids,
    usable: () => true,
    events: ['open', 'close', 'toggle', 'next', 'previous', 'first', 'last', 'select', 'activate',
      ...ids.flatMap((id) => [{ type: 'focus', id }, { type: 'select', id }])],
    create: (input, policies) => createSelectState(domain, { open: input.open, value: input.value, current: input.current }, policies),
    see: (state) => ({ open: state.open, value: state.choice.selection.selected[0] ?? null, current: state.choice.cursor.current }),
    apply: (state, event, policies) => applySelectEvent(domain, state, event, policies),
    take: (state, input, policies) => synchronizeSelectState(domain, state, input, policies),
    keep: (previous, proposed, held) => reconcileSelectState(domain, previous, proposed, held),
    intent: (event, state) => selectIntent(event, state),
    held: (name) => name,
  },
  {
    name: 'CascadeSelect',
    ids: all,
    usable: (id) => isCascadeSelectSelectable(tree, id),
    events: ['open', 'close', 'toggle', 'next', 'previous', 'first', 'last', 'left', 'right', 'select', 'activate',
      ...all.flatMap((id) => [{ type: 'focus', id }, { type: 'select', id }])],
    create: (input, policies) => createCascadeSelectState(tree, { open: input.open, value: input.value, highlighted: input.current }, policies),
    see: (state) => ({ open: state.open, value: state.value, current: state.highlighted }),
    apply: (state, event, policies) => applyCascadeSelectEvent(tree, state, event, policies),
    take: (state, input, policies) => synchronizeCascadeSelectState(tree, state, {
      ...(input.open === undefined ? {} : { open: input.open }),
      ...(input.value === undefined ? {} : { value: input.value }),
      ...(input.current === undefined ? {} : { highlighted: input.current }),
    }, policies),
    keep: (previous, proposed, held) => reconcileCascadeSelectState(tree, previous, proposed,
      { open: held.open, value: held.value, highlighted: held.current }),
    intent: (event, state) => cascadeSelectIntent(tree, event, { open: state.open, highlighted: state.highlighted }),
  },
]

for (const machine of machines) {
  test(`${machine.name} never changes its value while its popup is closed`, () => {
    let steps = 0
    for (const value of [null, ...machine.ids]) {
      for (const current of [undefined, null, ...machine.ids]) {
        for (const open of [false, true]) {
          for (const blocked of [null, ...machine.ids]) {
            const policies = { eligible: (id) => id !== blocked }
            const state = machine.create({ open, value, current })
            for (const event of machine.events) {
              const result = machine.apply(state, event, policies)
              steps += 1
              const context = JSON.stringify({ value, current, open, blocked, event })
              if (!result.ok) {
                assert.equal(result.error.class, 'transition-rejection', context)
                continue
              }
              const before = machine.see(state)
              const after = machine.see(result.value.state)
              const commands = result.value.commands
              if (!open) assert.equal(after.value, value, context)
              // Only an event that says so may change the value.
              if (after.value !== value) assert.equal(machine.intent(event, state), 'mutate', context)
              // Closing is no use of the control, so one that is disabled while it is open can still close.
              if (open && !after.open) assert.equal(machine.intent(event, state), event === 'close' || event === 'toggle' ? 'configure' : 'mutate', context)
              // A popup that closes asks for that once, and rests on its value.
              const closes = commands.filter((command) => command.type === 'close-popup').length
              assert.equal(closes, open && !after.open ? 1 : 0, context)
              if (open && !after.open) assert.equal(after.current, after.value, context)
              // A cursor that a person moved is named by the only focus command, and is usable.
              const focused = commands.filter((command) => command.type === 'focus')
              assert.equal(focused.length <= 1, true, context)
              if (focused.length === 1) assert.equal(focused[0].id, after.current, context)
              if (after.open && after.current !== before.current) {
                assert.equal(focused.length, 1, context)
                assert.notEqual(after.current, blocked, context)
              }
              if (after.open === before.open && after.value === before.value && after.current === before.current
                && !('path' in state)) assert.equal(result.value.state, state, context)
            }
          }
        }
      }
    }
    assert.equal(steps > 1_000, true)
  })

  test(`${machine.name} opens where a person starts, whichever event opens it`, () => {
    for (const value of [null, ...machine.ids]) {
      for (const [event, edge] of [['open', 0], ['toggle', 0], ['activate', 0], ['next', 0], ['previous', -1]]) {
        const opened = unwrap(machine.apply(machine.create({ open: false, value }), event))
        assert.equal(machine.see(opened.state).open, true)
        assert.equal(machine.see(opened.state).value, value)
        const column = machine.name === 'Select' ? ids : getCascadeSelectColumns(tree, opened.state)[0]
        assert.equal(machine.see(opened.state).current, value ?? column.at(edge))
        assert.deepEqual(opened.commands, [{ type: 'focus', id: value ?? column.at(edge) }], `${value} ${event}`)
      }
    }
  })

  test(`${machine.name} that starts open stands where the same closed one opens`, () => {
    for (const value of [null, ...machine.ids]) for (const blocked of [null, ...machine.ids]) {
      const policies = { eligible: (id) => id !== blocked }
      const opened = unwrap(machine.apply(machine.create({ open: false, value }), 'open', policies))
      assert.deepEqual(machine.create({ open: true, value }, policies), opened.state, `${value} ${blocked}`)
      assert.equal(machine.see(machine.create({ open: true, value, current: null }, policies)).current, null)
    }
  })

  test(`${machine.name} takes a new value, cursor and open state from its owner`, () => {
    for (const value of [null, ...machine.ids]) {
      for (const open of [false, true]) {
        for (const current of [null, ...machine.ids]) {
          const state = machine.create({ open, value, current })
          assert.equal(unwrap(machine.take(state, {})), state)
          assert.equal(unwrap(machine.take(state, { value, open })), state)
          for (const next of [null, ...machine.ids]) {
            const taken = machine.see(unwrap(machine.take(state, { value: next })))
            assert.equal(taken.value, next)
            assert.equal(taken.open, open)
            // An open popup leaves the person where they are; a closed one follows its value.
            assert.equal(taken.current, open || next === value ? current : next)
            const given = machine.see(unwrap(machine.take(state, { value: next, current: value })))
            assert.equal(given.current, value)
            const closed = machine.see(unwrap(machine.take(state, { value: next, open: false })))
            if (open) assert.equal(closed.current, next)
          }
          const opened = machine.see(unwrap(machine.take(state, { open: true })))
          if (!open && current === null) assert.notEqual(opened.current, null)
          else assert.equal(opened.current, current)
        }
      }
    }
  })

  test(`${machine.name} holds every refused part and still tells where the person is`, () => {
    for (const held of powerset(['open', 'value', 'current'])) {
      const controlled = Object.fromEntries(['open', 'value', 'current'].map((part) => [part, held.includes(part)]))
      for (const value of [null, ...machine.ids]) {
        for (const open of [false, true]) {
          for (const current of [null, ...machine.ids]) {
            const state = machine.create({ open, value, current })
            const before = machine.see(state)
            for (const event of machine.events) {
              const result = machine.apply(state, event)
              if (!result.ok) continue
              const proposed = machine.see(result.value.state)
              const after = machine.see(machine.keep(state, result.value.state, controlled))
              const context = JSON.stringify({ held, before, proposed, after, event })
              for (const part of held) assert.equal(after[part], before[part], context)
              if (!controlled.open) assert.equal(after.open, proposed.open, context)
              if (!controlled.value) assert.equal(after.value, proposed.value, context)
              if (controlled.current) continue
              if (open && !after.open) assert.equal(after.current, after.value, context)
              // A refused close leaves the person where they are, or on the item that they picked.
              if (open && after.open && !proposed.open) {
                assert.equal(after.current, proposed.value === before.value ? before.current : proposed.value, context)
              }
              if (proposed.open) assert.equal(after.current, proposed.current, context)
            }
          }
        }
      }
    }
  })
}

test('Select and Cascade Select refuse to pick an item while they are closed', () => {
  const select = createSelectState(domain, { value: 'a' })
  for (const event of ['select', { type: 'select', id: 'b' }]) {
    assert.equal(applySelectEvent(domain, select, event).error.code, 'select-popup-closed')
    assert.equal(applyCascadeSelectEvent(tree, createCascadeSelectState(tree, { value: 'z' }),
      typeof event === 'string' ? event : { type: 'select', id: 'y1' }).error.code, 'cascade-select-popup-closed')
  }
})
