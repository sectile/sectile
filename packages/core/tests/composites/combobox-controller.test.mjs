/* Composite evidence: the combobox that every host shares, with an owner that agrees, refuses, rewrites, answers late or brings other candidates */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createComboboxController } from '../../.verification-dist/combobox.js'
import { createTextEditingState } from '../../.verification-dist/text.js'
import { comboboxObservation, powerset, textObservation, unwrap } from '../support.mjs'

const LIST = [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }, { id: 'c', label: 'Alpine' }, { id: 'd', label: 'Delta' }]
const matches = (label, query) => label.toLowerCase().startsWith(query.toLowerCase())
const text = (value) => createTextEditingState(value, { anchorCodeUnitOffset: value.length, focusCodeUnitOffset: value.length })
const write = (controller, value) => controller.handleEvent({ type: 'text', event: {
  type: 'replace', startCodeUnitOffset: 0, endCodeUnitOffset: controller.getSnapshot().state.text.snapshot.text.length, text: value,
  selection: { anchorCodeUnitOffset: value.length, focusCodeUnitOffset: value.length },
} })
const take = (controller, id) => controller.handleEvent({ type: 'accept', id })
const host = (more = {}) => ({
  toEvent: (key) => ({ down: 'next', up: 'previous', enter: 'accept', escape: 'close' })[key] ?? null,
  toEffect: (command) => command,
  unsupported: (key, name) => ({ class: 'transition-rejection', code: 'unsupported-key', message: `${name} has no use for ${key}.` }),
  ...more,
})
const read = (controller) => {
  const { text: field, query, popupOpen, cursor, value } = controller.getSnapshot().state
  return [field.snapshot.text, query, popupOpen, cursor.current, value]
}

/** A combobox that writes down everything that it says, in the order in which it does. */
function traced(options = {}, more = {}) {
  const trace = []
  const say = (name, show = (value) => value) => ({ value }) => trace.push(`${name} ${show(value)}`)
  const controller = unwrap(createComboboxController({
    items: LIST, onValueChange: say('value'), onInputStateChange: say('text', ({ snapshot }) => snapshot.text), onSearch: (query) => trace.push(`search ${query}`),
    onOpenChange: say('open'), onHighlightedValueChange: say('highlight'), onAccept: (id) => trace.push(`accept ${id}`), ...options,
  }, host({ publishEffect: ({ type, id }) => trace.push(id === undefined ? `!${type}` : `!${type} ${id}`), ...more })))
  return { controller, said: () => trace.splice(0) }
}
function random(seed) {
  let state = seed
  return (limit) => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0
    return Math.floor((state / 2 ** 32) * limit)
  }
}

test('an owner that accepts everything gets the same combobox as no owner', () => {
  const lists = [LIST, LIST.slice(1), [LIST[2], LIST[0]], [], LIST.filter(({ id }) => id !== 'c')]
  let open = 0, picked = 0
  for (const held of powerset(['value', 'inputState', 'open', 'highlightedValue'])) for (const policies of [{}, { matches }, { matches, boundary: 'wrap' }]) {
    for (let seed = 1; seed <= 12; seed += 1) {
      const next = random(seed * 7919), said = { free: [], owned: [] }, start = [null, 'b', 'd'][seed % 3]
      const store = Object.fromEntries(held.map((name) => [name, { value: null, inputState: text(''), open: false, highlightedValue: start }[name]]))
      const defaults = { defaultHighlightedValue: start }
      const learn = (name) => ({ value }) => { if (name in store) store[name] = value }
      const listen = (to) => ({ onAccept: (id) => to.push(`accept ${id}`), onSearch: (query) => to.push(`search ${query}`) })
      const effects = (to) => host({ publishEffect: ({ type, id }) => to.push(`!${type} ${id ?? ''}`) })
      const free = unwrap(createComboboxController({ items: LIST, policies, ...defaults, ...listen(said.free) }, effects(said.free)))
      const owned = unwrap(createComboboxController({
        items: LIST, policies, ...defaults, ...store, ...listen(said.owned),
        onValueChange: learn('value'), onInputStateChange: learn('inputState'), onOpenChange: learn('open'), onHighlightedValueChange: learn('highlightedValue'),
      }, effects(said.owned)))
      for (let step = 0; step < 50; step += 1) {
        const where = JSON.stringify({ held, policies, seed, step })
        if (next(8) === 0) {
          const items = [...lists[next(lists.length)]]
          unwrap(free.configure({ items, policies })); unwrap(owned.configure({ items, policies }, { ...store }))
        } else if (next(3) === 0) {
          const words = ['', 'a', 'al', 'Alpha', 'be', 'x'], word = words[next(words.length)]
          assert.equal(write(free, word).ok, write(owned, word).ok, where)
        } else {
          const events = ['open', 'close', 'toggle', 'next', 'next', 'previous', 'accept', 'clear', ...LIST.map(({ id }) => ({ type: 'accept', id }))], event = events[next(events.length)]
          const lead = free.preview(event), allowed = free.handleEvent(event).ok
          assert.deepEqual([lead.ok, owned.preview(event).ok, owned.handleEvent(event).ok], [allowed, allowed, allowed], where)
          if (allowed) assert.deepEqual(lead.value, free.getSnapshot().state, where)
        }
        for (let answers = next(2) + 1; answers > 0; answers -= 1) unwrap(owned.syncControlledValues({ ...store }))
        assert.deepEqual(comboboxObservation(owned.getSnapshot().state), comboboxObservation(free.getSnapshot().state), where)
        // An owner hears of a search once it has given the text, and a step may ask before that; both ask for the same.
        assert.deepEqual([...said.owned.splice(0)].sort(), [...said.free.splice(0)].sort(), where)
        open += free.getSnapshot().state.popupOpen ? 1 : 0; picked += free.getSnapshot().state.value === null ? 0 : 1
      }
    }
  }
  assert.ok(open > 5_000 && picked > 5_000, `${open} open, ${picked} picked`)
})

test('a pick is told as value, text and search, and then as the choice itself', () => {
  const { controller, said } = traced()
  unwrap(write(controller, 'al'))
  assert.deepEqual(said(), ['text al', 'search al', 'open true'])
  unwrap(controller.handleKeyboardInput('down')); unwrap(controller.handleKeyboardInput('down'))
  assert.deepEqual(said(), ['!focus a', 'highlight a', '!focus b', 'highlight b'])
  unwrap(controller.handleKeyboardInput('enter'))
  assert.deepEqual(said(), ['!accept b', '!close-popup', 'value b', 'text Beta', 'search ', 'open false', 'highlight null', 'accept b'])
  assert.deepEqual(read(controller), ['Beta', null, false, null, 'b'])
  // The same candidate again changes no value, and still is a choice.
  unwrap(controller.handleEvent('open')); said(); unwrap(controller.handleKeyboardInput('enter'))
  assert.deepEqual(said(), ['!accept b', '!close-popup', 'open false', 'highlight null', 'accept b'])
})

test('clearing gives up the value and the text together, and leaves the popup as it is', () => {
  const { controller, said } = traced({ defaultValue: 'b' })
  unwrap(controller.handleEvent('clear'))
  assert.deepEqual([read(controller), said()], [['', null, false, null, null], ['value null', 'text ']])
  unwrap(controller.handleEvent('clear')); assert.deepEqual(said(), [])
  unwrap(write(controller, 'al')); unwrap(controller.handleKeyboardInput('down')); said()
  unwrap(controller.handleEvent('clear'))
  assert.deepEqual([read(controller), said()], [['', null, true, null, null], ['text ', 'search ', 'highlight null']])
  unwrap(controller.configure({ items: LIST, readOnly: true })); assert.equal(controller.handleEvent('clear').error.code, 'interaction-read-only')

  // The name of a value goes once its owner gives the value up, and a typed text goes at once.
  const owned = traced({ value: 'b' })
  unwrap(owned.controller.handleEvent('clear')); assert.deepEqual([read(owned.controller), owned.said()], [['Beta', null, false, null, 'b'], ['value null']])
  unwrap(owned.controller.syncControlledValues({ value: 'b' })); assert.deepEqual([read(owned.controller)[0], owned.said()], ['Beta', []])
  unwrap(owned.controller.handleEvent('clear')); owned.said(); unwrap(owned.controller.syncControlledValues({ value: null }))
  assert.deepEqual([read(owned.controller), owned.said()], [['', null, false, null, null], ['text ']])
  unwrap(owned.controller.syncControlledValues({ value: 'b' })); unwrap(write(owned.controller, 'al')); owned.said()
  unwrap(owned.controller.handleEvent('clear')); assert.deepEqual([read(owned.controller), owned.said()], [['', null, true, null, 'b'], ['value null', 'text ', 'search ']])
  unwrap(owned.controller.syncControlledValues({ value: 'b' })); assert.deepEqual(read(owned.controller)[0], 'Beta', 'a value that its owner keeps is named again')
  // A typed text that its owner has not answered yet is taken back.
  const asked = traced({ inputState: text('') })
  unwrap(write(asked.controller, 'al')); asked.said(); unwrap(asked.controller.handleEvent('clear')); assert.deepEqual(asked.said(), ['text '])
})

test('a person who empties the text gives up the value with it, and an owner who does so leaves the value', () => {
  const { controller, said } = traced({ defaultValue: 'b', policies: { matches } })
  unwrap(write(controller, 'Bet')); assert.deepEqual([read(controller)[4], said()], ['b', ['!focus b', 'text Bet', 'search Bet', 'open true', 'highlight b']])
  unwrap(write(controller, ''))
  assert.deepEqual([read(controller), said()], [['', '', true, null, null], ['value null', 'text ', 'search ', 'highlight null']])
  // Closing and opening again brings nothing back, and an empty text that is written once more says nothing.
  unwrap(controller.handleKeyboardInput('escape')); unwrap(controller.handleEvent('open')); said()
  unwrap(write(controller, '')); assert.deepEqual([read(controller), said()], [['', '', true, null, null], []])
  // Writing over the whole text at once, or a space, is no emptying.
  const over = traced({ defaultValue: 'b' })
  unwrap(write(over.controller, ' ')); unwrap(write(over.controller, 'al')); assert.equal(read(over.controller)[4], 'b')

  // An input method that composes over the whole text empties it only when it ends with nothing.
  const compose = (type, value) => unwrap(over.controller.handleEvent({ type: 'text', event: {
    type, text: value, startCodeUnitOffset: 0, endCodeUnitOffset: 2, selection: { anchorCodeUnitOffset: value.length, focusCodeUnitOffset: value.length },
  } }))
  compose('composition-start', ''); assert.equal(read(over.controller)[4], 'b')
  unwrap(over.controller.handleEvent({ type: 'text', event: { type: 'composition-cancel' } })); assert.deepEqual(read(over.controller).slice(0, 2), ['al', 'al'])
  assert.equal(read(over.controller)[4], 'b'); over.said()
  compose('composition-start', 'b'); compose('composition-commit', ''); assert.equal(read(over.controller)[4], null)
  assert.deepEqual(over.said().filter((entry) => entry.startsWith('value')), ['value null'])

  // An owner of the value is asked, and the input stays empty whatever the answer is. Nothing was searched before either.
  for (const answer of ['b', null]) {
    const owned = traced({ value: 'b' })
    unwrap(write(owned.controller, '')); assert.deepEqual([read(owned.controller), owned.said()], [['', '', true, null, 'b'], ['value null', 'text ', 'open true']])
    unwrap(owned.controller.syncControlledValues({ value: answer })); assert.deepEqual([read(owned.controller), owned.said()], [['', '', true, null, answer], []])
  }
  // An owner that empties the text itself is no person who does so, and one that repeats an emptied text agrees with it.
  const writer = traced({ defaultValue: 'b', inputState: text('Beta') })
  unwrap(writer.controller.syncControlledValues({ inputState: text('') })); assert.equal(read(writer.controller)[4], 'b')
  unwrap(writer.controller.syncControlledValues({ inputState: text('Beta') })); writer.said()
  unwrap(write(writer.controller, '')); assert.deepEqual(writer.said(), ['value null', 'text ', 'open true'])
  unwrap(writer.controller.syncControlledValues({ inputState: text('') })); assert.deepEqual(read(writer.controller), ['', '', true, null, null])
  // Nobody empties a field that cannot change.
  const still = traced({ defaultValue: 'b', readOnly: true })
  assert.equal(write(still.controller, '').error.code, 'interaction-read-only'); assert.deepEqual([read(still.controller)[4], still.said()], ['b', []])
})

test('a field whose owner refuses a value keeps what the person wrote, and never shows the refused name', () => {
  const { controller, said } = traced({ value: 'd', policies: { matches } })
  assert.deepEqual(read(controller), ['Delta', null, false, null, 'd'])
  unwrap(write(controller, 'be')); said()
  unwrap(controller.handleKeyboardInput('enter'))
  assert.deepEqual(said(), ['!accept b', '!close-popup', 'value b', 'open false', 'highlight null', 'accept b'])
  assert.deepEqual(read(controller), ['be', 'be', false, null, 'd'])
  unwrap(controller.syncControlledValues({ value: 'd' }))
  assert.deepEqual([read(controller), said()], [['be', 'be', false, null, 'd'], []])
  // Another value than the asked one, and the asked one: the text names what the owner decided.
  unwrap(controller.syncControlledValues({ value: 'a' }))
  assert.deepEqual([read(controller), said()], [['Alpha', null, false, null, 'a'], ['text Alpha', 'search ']])
  unwrap(controller.handleEvent('open')); said(); unwrap(take(controller, 'a'))
  assert.deepEqual(read(controller), ['Alpha', null, false, null, 'a'])
})

test('a text that the owner holds is searched once the owner has it, also when it is the name of the value', () => {
  const { controller, said } = traced({ value: 'a', inputState: text('Alpha'), policies: { matches } })
  const answer = (value, chosen = 'a') => { unwrap(controller.syncControlledValues({ value: chosen, inputState: text(value) })); return [read(controller), said()] }
  unwrap(write(controller, 'Alph')); assert.deepEqual(said(), ['text Alph', 'open true'])
  assert.deepEqual(read(controller), ['Alpha', null, true, null, 'a'])
  assert.deepEqual(answer('Alph'), [['Alph', 'Alph', true, 'a', 'a'], ['!focus a', 'search Alph', 'highlight a']])
  // Typed in full it is still a search, so Enter takes what the person sees.
  unwrap(write(controller, 'Alpha')); said()
  assert.deepEqual(answer('Alpha')[0], ['Alpha', 'Alpha', true, 'a', 'a'])
  // The owner writes something else, and later names the value by itself.
  unwrap(write(controller, 'Alph')); answer('Alph'); unwrap(write(controller, 'Alpha')); said()
  assert.deepEqual(answer('ALP')[0], ['ALP', 'ALP', true, 'a', 'a'])
  assert.deepEqual(answer('Alpha'), [['Alpha', null, true, 'a', 'a'], ['search ']])
  // A repeated old text is no answer yet, and neither the caret nor a refused value takes the question back.
  unwrap(write(controller, 'Alph')); answer('Alph'); unwrap(write(controller, 'Alpha')); answer('Alph')
  unwrap(controller.handleEvent({ type: 'text', event: { type: 'select', selection: { anchorCodeUnitOffset: 0, focusCodeUnitOffset: 0 } } }))
  assert.deepEqual(answer('Alpha')[0], ['Alpha', 'Alpha', true, 'a', 'a'])
  unwrap(write(controller, 'be')); answer('be'); unwrap(controller.handleKeyboardInput('enter'))
  assert.deepEqual(answer('Beta')[0], ['Beta', 'Beta', false, null, 'a'], 'the text of a refused value is a text like any other')
  // The value first and the text a moment later, and the other way round.
  unwrap(write(controller, 'be')); answer('be'); unwrap(controller.handleKeyboardInput('enter')); said()
  assert.deepEqual(answer('be', 'b')[0], ['be', 'be', false, null, 'b'])
  assert.deepEqual(answer('Beta', 'b')[0], ['Beta', null, false, null, 'b'])
})

test('an owner that has not answered yet hears of the whole text each time, also when it is the accepted one again', () => {
  const asked = []
  const { controller, said } = traced({
    value: 'a', inputState: text('Alpha'), policies: { matches },
    onInputStateChange: ({ value, previousValue }) => asked.push([previousValue, value].map(({ snapshot, composition }) => composition === null ? snapshot.text : `(${snapshot.text})`)),
  })
  for (const value of ['Alph', 'Alp', 'Alpha', 'Alpha']) unwrap(write(controller, value))
  assert.deepEqual(asked.splice(0), [['Alpha', 'Alph'], ['Alph', 'Alp'], ['Alp', 'Alpha']], 'the accepted text is told once')
  // One that said nothing to a text is asked for it again.
  unwrap(write(controller, '')); unwrap(write(controller, '')); unwrap(write(controller, 'Alpha'))
  assert.deepEqual(asked.splice(0), [['Alpha', ''], ['', ''], ['', 'Alpha']])
  // Moving with a key writes nothing, and an answer ends the waiting, whatever it says.
  unwrap(write(controller, 'Alph')); unwrap(controller.handleKeyboardInput('down'))
  unwrap(controller.syncControlledValues({ value: 'a', inputState: text('Alpha') })); unwrap(write(controller, 'Alpha'))
  assert.deepEqual(asked.splice(0), [['Alpha', 'Alph']])
  // An owner that takes a composed text as a written one has it searched at once, and the end of the composition adds nothing.
  const compose = (type, value) => controller.handleEvent({ type: 'text', event: { type, text: value, startCodeUnitOffset: 0, endCodeUnitOffset: controller.getSnapshot().state.text.snapshot.text.length, selection: { anchorCodeUnitOffset: value.length, focusCodeUnitOffset: value.length } } })
  const answer = (value) => { unwrap(controller.syncControlledValues({ value: 'a', inputState: text(value) })); return said() }
  said(); unwrap(compose('composition-start', 'b')); assert.deepEqual(answer('b'), ['search b'])
  unwrap(compose('composition-start', 'be')); assert.deepEqual(answer('be'), ['search be'])
  unwrap(compose('composition-commit', 'be')); assert.deepEqual([asked.splice(0), said(), read(controller)], [[['Alpha', '(b)'], ['b', '(be)']], [], ['be', 'be', true, 'b', 'a']])
  // One that has said nothing gets the settled text, and one that keeps the composition has its end told.
  unwrap(compose('composition-start', 'al')); unwrap(compose('composition-commit', 'al'))
  assert.deepEqual([asked.splice(0), read(controller)[0]], [[['be', '(al)'], ['(al)', 'al']], 'be'])
  assert.deepEqual(answer('al'), ['!focus a', 'search al', 'highlight a'])
  // A text that was taken back no longer says how the owner's next one is meant: here it names the value.
  answer('Alph'); unwrap(write(controller, 'Alpha')); unwrap(write(controller, 'Alph')); answer('Alpha')
  assert.deepEqual(read(controller).slice(0, 2), ['Alpha', null])
  // Without an owner every text is told from the one before it.
  const free = traced({ onInputStateChange: ({ value, previousValue }) => asked.push([previousValue.snapshot.text, value.snapshot.text]) }).controller
  asked.length = 0; unwrap(write(free, 'al')); unwrap(take(free, 'a')); unwrap(write(free, 'b'))
  assert.deepEqual(asked, [['', 'al'], ['al', 'Alpha'], ['Alpha', 'b']])
})

test('candidates that arrive for a search offer their first match, and none does while nothing is searched', () => {
  const { controller, said } = traced({ items: [] })
  unwrap(controller.handleEvent('open')); assert.deepEqual(said(), ['open true'])
  unwrap(controller.configure({ items: [...LIST] })); assert.deepEqual([read(controller), said()], [['', null, true, null, null], []])
  unwrap(write(controller, 'al')); assert.deepEqual(said(), ['text al', 'search al'])
  assert.equal(controller.handleKeyboardInput('enter').error.code, 'no-candidate')
  const answer = [LIST[2], LIST[0]]
  unwrap(controller.configure({ items: answer })); assert.deepEqual(said(), ['!focus c', 'highlight c'])
  unwrap(controller.configure({ items: answer })); assert.deepEqual(said(), [], 'the same array brings nothing')
  unwrap(controller.handleKeyboardInput('down')); said()
  unwrap(controller.configure({ items: [...LIST] })); assert.deepEqual(read(controller)[3], 'a', 'a person keeps the place')
  unwrap(controller.configure({ items: answer })); answer.length = 0
  unwrap(controller.configure({ items: answer })); assert.deepEqual(read(controller), ['al', 'al', true, null, null], 'a changed array is read again')
  unwrap(controller.configure({ items: [...LIST] })); unwrap(write(controller, 'alp')); said()
  unwrap(controller.configure({ items: [...LIST] })); assert.deepEqual(said(), ['!focus a', 'highlight a'], 'the same candidates in another array are an answer too')
  // The value outlives its candidate, and so does its name.
  unwrap(controller.configure({ items: [...LIST] })); unwrap(take(controller, 'b')); said()
  unwrap(controller.configure({ items: [] })); assert.deepEqual([read(controller), said()], [['Beta', null, false, null, 'b'], []])
  assert.equal(controller.isDisabled('b'), null)
})

test('a disabled candidate is passed by keys and refused to everyone, and a disabled combobox still closes', () => {
  const { controller, said } = traced({ disabledItems: ['a'], policies: { eligible: (id) => id !== 'c' } })
  assert.deepEqual(['a', 'b', 'c', 'gone'].map((id) => controller.isDisabled(id)), [true, false, true, null])
  unwrap(controller.handleKeyboardInput('down')); assert.equal(read(controller)[3], 'b')
  unwrap(controller.handleKeyboardInput('down')); assert.equal(read(controller)[3], 'd')
  for (const id of ['a', 'c', 'gone']) assert.equal(take(controller, id).error.code, 'combobox-candidate-unavailable')
  unwrap(controller.configure({ items: LIST, disabledItems: ['d'], readOnly: true })); assert.equal(read(controller)[3], 'a'); said()
  assert.equal(controller.handleKeyboardInput('enter').error.code, 'interaction-read-only')
  assert.equal(write(controller, 'x').error.code, 'interaction-read-only')
  unwrap(controller.handleKeyboardInput('down')); assert.equal(read(controller)[3], 'b')
  unwrap(controller.configure({ items: LIST, disabled: true })); said()
  assert.equal(controller.handleKeyboardInput('down').error.code, 'interaction-disabled')
  unwrap(controller.handleKeyboardInput('escape')); assert.deepEqual(said(), ['!close-popup', 'open false', 'highlight null'])
  assert.equal(controller.handleKeyboardInput('escape').ok, false, 'Escape belongs to the surroundings of a closed combobox')
  assert.equal(createComboboxController({ items: LIST, disabledItems: ['gone'] }, host()).error.code, 'disabled-item-outside-domain')
})

test('a popup starts where the person asked for, as long as the owner answers that request', () => {
  const { controller, said } = traced({ open: false })
  const answer = (open) => { unwrap(controller.syncControlledValues({ open })); return [read(controller).slice(2, 4), said()] }
  unwrap(controller.handleKeyboardInput('up')); assert.deepEqual(said(), ['open true', 'highlight d'])
  assert.deepEqual(answer(true), [[true, 'd'], ['!focus d']])
  assert.deepEqual(answer(true), [[true, 'd'], []])
  assert.deepEqual(answer(false), [[false, null], ['!close-popup', 'highlight null']])
  unwrap(controller.handleKeyboardInput('up')); said()
  assert.deepEqual(answer(false), [[false, null], ['highlight null']]); assert.deepEqual(answer(true), [[true, null], []], 'nobody asked for the last one any more')
  unwrap(controller.handleKeyboardInput('down')); said()
  unwrap(controller.handleKeyboardInput('escape')); assert.deepEqual(said(), ['open false'])
  assert.deepEqual(answer(true), [[true, 'a'], []], 'the owner keeps it open and the person in place')
})

test('a host that refuses an opening or a closing changes nothing else', () => {
  let refuses = false, room = true
  const { controller, said } = traced({}, {
    keepsOpen: () => refuses,
    admit: (open) => open && !room ? { ok: false, error: { class: 'resource-rejection', code: 'layer-ceiling-exceeded', message: 'No room.' } } : { ok: true, value: undefined },
  })
  refuses = true
  unwrap(controller.handleKeyboardInput('up')); assert.deepEqual([read(controller), said()], [['', null, false, null, null], []])
  unwrap(write(controller, 'al')); assert.deepEqual([read(controller), said()], [['al', 'al', false, null, null], ['text al', 'search al']])
  refuses = false; unwrap(controller.handleKeyboardInput('down')); said(); refuses = true
  unwrap(controller.handleKeyboardInput('escape')); assert.deepEqual([read(controller), said()], [['al', 'al', true, 'a', null], []])
  unwrap(controller.handleKeyboardInput('enter'))
  assert.deepEqual([read(controller), said()], [['Alpha', null, true, 'a', 'a'], ['!accept a', 'value a', 'text Alpha', 'search ', 'accept a']])
  refuses = false; unwrap(controller.handleKeyboardInput('escape')); said(); room = false
  const kept = controller.getSnapshot()
  assert.equal(controller.handleKeyboardInput('down').error.code, 'layer-ceiling-exceeded'); assert.equal(controller.getSnapshot(), kept)
  // The owner is not asked for what somebody else refused already, and cannot open what has no room either.
  const owned = traced({ open: true }, { keepsOpen: () => true, admit: (open) => open ? { ok: true, value: undefined } : { ok: false, error: { class: 'resource-rejection', code: 'layer-ceiling-exceeded', message: 'Not now.' } } })
  unwrap(owned.controller.handleKeyboardInput('escape')); assert.deepEqual(owned.said(), [])
  assert.equal(owned.controller.syncControlledValues({ open: false }).error.code, 'layer-ceiling-exceeded'); assert.equal(read(owned.controller)[2], true)
  assert.equal(createComboboxController({ items: LIST, defaultOpen: true }, host({ admit: () => ({ ok: false, error: { class: 'resource-rejection', code: 'layer-ceiling-exceeded', message: '' } }) })).error.code, 'layer-ceiling-exceeded')
})

test('an application that gives a value with new candidates does not hear of that value', () => {
  const { controller, said } = traced({ defaultOpen: true })
  unwrap(controller.configure({ items: [...LIST] }, { highlightedValue: 'b' })); assert.deepEqual([read(controller)[3], said()], ['b', ['!focus b']])
  unwrap(controller.configure({ items: [...LIST] }, { value: 'c' })); assert.deepEqual([read(controller), said()], [['Alpine', null, true, 'b', 'c'], ['text Alpine']])
})

test('an owner of the highlight hears of the candidate that takes the place of its own', () => {
  const { controller, said } = traced({ highlightedValue: null, defaultOpen: true })
  unwrap(controller.handleKeyboardInput('down')); assert.deepEqual([read(controller)[3], said()], [null, ['highlight a']])
  unwrap(controller.syncControlledValues({ highlightedValue: 'b' })); assert.deepEqual([read(controller)[3], said()], ['b', ['!focus b']], 'the owner may name another one')
  unwrap(controller.configure({ items: LIST.slice(2) }, { highlightedValue: 'b' })); assert.deepEqual([read(controller)[3], said()], ['c', ['!focus c', 'highlight c']])
  unwrap(controller.syncControlledValues({ highlightedValue: null })); assert.deepEqual([read(controller)[3], said()], [null, []])
  // New candidates are the answer to a search, of which the owner hears although it named none.
  unwrap(write(controller, 'al')); assert.deepEqual(said(), ['text al', 'search al'])
  unwrap(controller.configure({ items: [...LIST] }, { highlightedValue: null })); assert.deepEqual([read(controller)[3], said()], ['a', ['!focus a', 'highlight a']])
  unwrap(controller.syncControlledValues({ highlightedValue: 'a' })); unwrap(controller.handleKeyboardInput('escape'))
  assert.deepEqual([read(controller).slice(2, 4), said()], [[false, 'a'], ['!close-popup', 'open false', 'highlight null']])
  unwrap(controller.syncControlledValues({ highlightedValue: null })); assert.deepEqual(said(), [])

  // A closed popup keeps the candidate that the owner names for its opening, whoever opens it.
  const owned = traced({ open: false, highlightedValue: null })
  unwrap(owned.controller.syncControlledValues({ open: false, highlightedValue: 'd' }))
  unwrap(owned.controller.configure({ items: [...LIST] }, { open: false, highlightedValue: 'd' })); assert.deepEqual([read(owned.controller)[3], owned.said()], ['d', []])
  unwrap(owned.controller.syncControlledValues({ open: true, highlightedValue: 'd' })); assert.deepEqual([read(owned.controller).slice(2, 4), owned.said()], [[true, 'd'], ['!focus d']])
  unwrap(owned.controller.syncControlledValues({ open: false, highlightedValue: 'd' })); assert.deepEqual([read(owned.controller).slice(2, 4), owned.said()], [[false, null], ['!close-popup', 'highlight null']])
})

test('the first opening starts at the default, whatever its owner brings before', () => {
  const { controller, said } = traced({ defaultHighlightedValue: 'd', value: 'b' })
  unwrap(controller.syncControlledValues({ value: 'c' })); unwrap(controller.configure({ items: LIST.slice(0, 3) }, { value: 'c' }))
  assert.deepEqual([read(controller)[3], said()], [null, ['text Alpine', 'highlight null']]); unwrap(controller.configure({ items: [...LIST] }, { value: 'c' }))
  assert.deepEqual(said(), ['highlight d']); unwrap(controller.handleEvent('open')); assert.deepEqual([read(controller)[3], said()], ['d', ['!focus d', 'open true']])
  unwrap(controller.handleEvent('close')); unwrap(controller.syncControlledValues({ value: 'c' })); unwrap(controller.handleEvent('open')); assert.equal(read(controller)[3], 'c')
  // An owner that refuses the opening has heard of it, so what it opens later starts on the value.
  const owned = traced({ defaultHighlightedValue: 'd', open: false, defaultValue: 'b' }).controller
  unwrap(owned.handleEvent('open')); unwrap(owned.syncControlledValues({ open: false })); unwrap(owned.syncControlledValues({ open: true })); assert.equal(read(owned)[3], 'b')
  const opened = traced({ defaultHighlightedValue: 'd', open: false, defaultValue: 'b' }).controller
  unwrap(opened.syncControlledValues({ open: false })); unwrap(opened.syncControlledValues({ open: true })); assert.equal(read(opened)[3], 'd')
})

test('each value is given exactly when the owner holds it, and a composition outlives a new value', () => {
  const { controller } = traced({ value: null, inputState: text('') })
  for (const values of [{}, { value: 'a' }, { value: null, inputState: text(''), open: true }]) assert.equal(controller.syncControlledValues(values).error.code, 'controlled-shape-mismatch')
  const free = traced({ value: null }).controller
  unwrap(free.handleEvent({ type: 'text', event: { type: 'composition-start', startCodeUnitOffset: 0, endCodeUnitOffset: 0, text: 'ㄱ', selection: { anchorCodeUnitOffset: 1, focusCodeUnitOffset: 1 } } }))
  const composing = textObservation(free.getSnapshot().state.text)
  unwrap(free.syncControlledValues({ value: 'b' })); unwrap(free.configure({ items: [...LIST] }, { value: 'b' }))
  assert.deepEqual(textObservation(free.getSnapshot().state.text), composing)
  assert.equal(take(free, 'b').error.code, 'composition-active')
})
