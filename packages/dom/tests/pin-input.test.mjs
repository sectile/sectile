import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { unwrap } from '@sectile/core/result'
import {
  connectPinInput, createPinInput, createPinInputController, getPinInputInputAttributes, getPinInputRootAttributes,
} from '../.verification-dist/pin-input.js'

const DIGITS = { accept: (character) => /^\d$/.test(character) }
/** The microtasks of an event, which are over before the next one. */
const settle = () => new Promise((resolve) => { setTimeout(resolve) })

/** A pin input between two buttons. The events are those of a person, unless `script` says otherwise. */
function onPage(t, { length = 4, ...options } = {}) {
  const window = new Window({ url: 'https://sectile.dev/pin' }), { document } = window
  t.after(() => window.happyDOM.close())
  const root = document.createElement('div'), before = document.createElement('button'), after = document.createElement('button')
  const cells = Array.from({ length }, () => document.createElement('input'))
  root.append(...cells)
  document.body.append(before, root, after)
  const values = [], completed = []
  let updates = 0
  const pin = createPinInput({
    root, inputs: cells, onValueChange: (value) => { values.push(value) }, onComplete: (value) => { completed.push(value) },
    onUpdate: () => { updates += 1 }, ...options,
  })
  const emit = (cell, type, init = {}, Type = window.Event) => {
    const { script = false, ...rest } = init, event = new Type(type, { bubbles: true, cancelable: true, ...rest })
    if (!script) Object.defineProperty(event, 'isTrusted', { value: true })
    for (const name of ['isComposing', 'inputType', 'data', 'clipboardData']) {
      if (name in rest) Object.defineProperty(event, name, { value: rest[name], configurable: true })
    }
    cell.dispatchEvent(event)
    return event.defaultPrevented
  }
  const focused = () => cells.indexOf(document.activeElement)
  return {
    window, document, root, cells, before, after, pin, values, completed, emit, focused,
    updates: () => updates,
    key: (key, init) => emit(cells[focused()], 'keydown', { key, ...init }, window.KeyboardEvent),
    /** Types as a browser does: a key that is not taken puts its text into the cell. */
    type: (text) => {
      for (const data of text) {
        const cell = cells[focused()]
        if (emit(cell, 'beforeinput', { inputType: 'insertText', data }, window.InputEvent)) continue
        cell.value = data
        emit(cell, 'input', { inputType: 'insertText', data }, window.InputEvent)
      }
    },
    write: (index, text, init) => { cells[index].value = text; emit(cells[index], 'input', init, window.InputEvent) },
    paste: (index, text) => emit(cells[index], 'paste', { clipboardData: { getData: () => text } }),
    shown: () => cells.map(({ value }) => value || '_').join(''),
    place: () => { const { current, inserting } = pin.getSnapshot().state; return `${current}${inserting ? '|' : ''}` },
    caret: () => { const { selectionStart, selectionEnd } = cells[focused()]; return [selectionStart, selectionEnd] },
  }
}

test('a pin input shows its cells from left to right, also in what a server renders', (t) => {
  const { root, cells, pin, shown } = onPage(t, { defaultValue: '12', label: 'Code' })
  const read = (element, ...names) => names.map((name) => element.getAttribute(name))
  assert.deepEqual(read(root, 'role', 'dir', 'aria-label', 'aria-disabled'), ['group', 'ltr', 'Code', null])
  assert.deepEqual([shown(), cells.map(({ tabIndex }) => tabIndex)], ['12__', [-1, -1, 0, -1]])
  assert.deepEqual(read(cells[0], 'maxlength', 'inputmode', 'aria-label'), ['4', 'numeric', 'Code digit 1 of 4'])
  assert.deepEqual(read(cells[3], 'maxlength', 'aria-label'), ['1', 'Code digit 4 of 4'])

  unwrap(pin.configure({ length: 4, label: 'Key', readOnly: true }))
  assert.deepEqual([read(root, 'aria-label'), read(cells[1], 'aria-label'), cells.every(({ readOnly }) => readOnly)], [['Key'], ['Key digit 2 of 4'], true])
  assert.equal(pin.handleEvent({ type: 'input', value: '3' }), false)
  unwrap(pin.configure({ length: 4, disabled: true }))
  assert.deepEqual([read(root, 'aria-label', 'aria-disabled'), cells.every(({ disabled }) => disabled)], [[null, 'true'], true])

  const controller = unwrap(createPinInputController({ length: 6, value: '123456', label: 'Key', disabled: true }))
  assert.deepEqual(getPinInputRootAttributes(controller), { role: 'group', dir: 'ltr', 'aria-label': 'Key', 'aria-disabled': 'true' })
  assert.deepEqual([0, 5].map((index) => getPinInputInputAttributes(controller, index)), [{ tabindex: -1, maxlength: 6 }, { tabindex: 0, maxlength: 1 }])
  assert.equal(createPinInputController({ length: 0 }).error.code, 'invalid-pin-input-length')
})

test('names and input modes of an author stay, and a connection leaves without a trace', (t) => {
  const { root, cells, pin, window } = onPage(t, { length: 2 })
  assert.equal(cells[0].getAttribute('aria-label'), 'PIN digit 1 of 2')
  pin.disconnect(); pin.disconnect()
  assert.deepEqual([root, ...cells].map((element) => element.getAttribute('aria-label')), [null, null, null])
  root.setAttribute('aria-label', 'Own'); cells[0].setAttribute('aria-label', 'First'); cells[1].setAttribute('inputmode', 'text')
  const second = createPinInput({ root, inputs: cells, label: 'Code' })
  assert.deepEqual([root, ...cells].map((element) => element.getAttribute('aria-label')), ['Own', 'First', 'Code digit 2 of 2'])
  assert.deepEqual(cells.map((cell) => cell.getAttribute('inputmode')), ['numeric', 'text'])
  second.disconnect()
  assert.deepEqual([root, ...cells].map((element) => element.getAttribute('aria-label')), ['Own', 'First', null])
  cells[0].focus()
  cells[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  assert.deepEqual([second.getSnapshot().state.current, second.handleEvent('next')], [0, false])
})

test('typing walks through the cells, and a removal leaves room for what comes next', (t) => {
  const { cells, key, type, shown, place, caret, focused, values, completed } = onPage(t, { policies: DIGITS })
  cells[0].focus()
  type('1x2 34')
  assert.deepEqual([shown(), focused(), values, completed], ['1234', 3, ['1', '12', '123', '1234'], ['1234']])
  assert.deepEqual(caret(), [0, 1], 'the character that typing replaces is selected')
  assert.ok(key('ArrowLeft')); assert.ok(key('ArrowLeft'))
  assert.equal(focused(), 1)
  assert.ok(key('Delete'))
  assert.deepEqual([shown(), place(), focused(), caret()], ['134_', '1|', 1, [0, 0]])
  type('2')
  assert.deepEqual([shown(), focused(), completed], ['1234', 2, ['1234', '1234']])
  type('9')
  assert.deepEqual([shown(), focused()], ['1294', 3])
  assert.ok(key('Backspace')); assert.ok(key('Backspace'))
  assert.deepEqual([shown(), focused()], ['12__', 2])
  for (const name of ['Tab', 'Enter', 'Escape', 'a']) assert.equal(key(name), false)
})

test('a shortcut of the browser is left to it', (t) => {
  const { cells, key, place, shown } = onPage(t, { defaultValue: '123' })
  cells[1].focus()
  for (const name of ['ArrowLeft', 'ArrowRight', 'Backspace', 'Delete']) {
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) assert.equal(key(name, { [modifier]: true }), false, `${modifier} ${name}`)
  }
  assert.deepEqual([place(), shown()], ['1', '123_'])
})

test('what a phone or a menu does to a cell is read from it', (t) => {
  const { cells, emit, write, shown, focused, values, window, key } = onPage(t, { defaultValue: '1234' })
  cells[3].focus()
  key('Unidentified')
  write(3, '', { inputType: 'deleteByCut' })
  assert.deepEqual([shown(), values], ['123_', ['123']])
  cells[1].focus()
  assert.ok(emit(cells[1], 'beforeinput', { inputType: 'deleteContentBackward' }, window.InputEvent))
  assert.deepEqual([shown(), focused()], ['13__', 1])
  assert.ok(emit(cells[1], 'beforeinput', { inputType: 'deleteContentBackward' }, window.InputEvent))
  assert.deepEqual([shown(), focused()], ['3___', 0])
  assert.equal(emit(cells[0], 'beforeinput', { inputType: 'insertCompositionText', data: '7' }, window.InputEvent), false)
  // A filled cell that takes one more character holds two.
  write(0, '73')
  assert.deepEqual([shown(), focused()], ['73__', 1])
  cells[0].focus(); cells[1].focus()
  write(1, '38')
  assert.deepEqual([shown(), focused()], ['78__', 2])
})

test('a press on the own cell shows again what a typed character does', (t) => {
  const { cells, emit, key, caret, window } = onPage(t, { defaultValue: '1234' })
  cells[1].focus()
  cells[1].setSelectionRange(1, 1)
  emit(cells[1], 'click', {}, window.MouseEvent)
  assert.deepEqual(caret(), [0, 1])
  key('Delete')
  cells[1].setSelectionRange(1, 1)
  emit(cells[1], 'click', {}, window.MouseEvent)
  assert.deepEqual(caret(), [0, 0])
})

test('a whole code that lands in one cell fills all of them', (t) => {
  const { cells, write, paste, shown, focused, completed, type } = onPage(t, { policies: DIGITS, defaultValue: '1' })
  cells[0].focus()
  write(0, '1234')
  assert.deepEqual([shown(), focused(), completed], ['1234', 3, ['1234']])
  cells[2].focus()
  assert.ok(paste(2, '56-78'))
  assert.deepEqual([shown(), focused()], ['5678', 3])
  assert.ok(paste(1, '12a'))
  assert.equal(shown(), '5678', 'one refused character refuses the text')
  assert.equal(paste(1, ''), false)
  cells[1].focus()
  type('9')
  assert.ok(paste(2, '11'))
  assert.deepEqual([shown(), completed.at(-1)], ['5911', '5911'])
})

test('an input method keeps its cell until it is done, and the next plain event is read', (t) => {
  const { cells, emit, write, shown, values, focused, key, window } = onPage(t)
  cells[0].focus()
  emit(cells[0], 'compositionstart')
  write(0, 'ㅅ', { isComposing: true })
  assert.equal(key('ArrowRight', { isComposing: true }), false)
  assert.deepEqual([values, cells[0].value], [[], 'ㅅ'])
  emit(cells[0], 'compositionend')
  assert.deepEqual([shown(), values, focused()], ['ㅅ___', ['ㅅ'], 1])
  // The event that some browsers send after the composition tells nothing new, and a suggestion does.
  emit(cells[0], 'input', { inputType: 'insertCompositionText' }, window.InputEvent)
  assert.deepEqual(values, ['ㅅ'])
  write(1, '서')
  assert.deepEqual([shown(), values], ['ㅅ서__', ['ㅅ', 'ㅅ서']])
})

test('an input method can type in front of a character', (t) => {
  const { cells, emit, write, key, shown, focused } = onPage(t, { defaultValue: 'acd' })
  cells[1].focus()
  key('Backspace')
  assert.deepEqual([shown(), cells[0].getAttribute('maxlength'), cells[1].getAttribute('maxlength')], ['ad__', '4', '2'])
  emit(cells[1], 'compositionstart')
  write(1, 'bd', { isComposing: true })
  emit(cells[1], 'compositionend')
  assert.deepEqual([shown(), focused(), cells[1].getAttribute('maxlength'), cells[2].getAttribute('maxlength')], ['abd_', 2, '1', '2'])
})

test('focus is never answered with another focus, and a press leads to the first empty cell', async (t) => {
  const { cells, pin, emit, focused, place, type, shown, root, window } = onPage(t, { length: 6, defaultValue: '12' })
  let moves = 0
  root.addEventListener('focusin', () => { moves += 1; assert.ok(moves < 50, 'the focus goes back and forth') })
  cells[0].focus(); cells[1].focus()
  await settle()
  assert.deepEqual([focused(), place(), moves], [1, '1', 2])
  cells[4].focus()
  assert.deepEqual([focused(), place(), cells[4].tabIndex], [4, '4', 0])
  type('3')
  assert.deepEqual([shown(), focused()], ['123___', 3])
  moves = 0
  assert.ok(emit(cells[5], 'mousedown', { button: 0 }, window.MouseEvent))
  assert.deepEqual([focused(), moves], [3, 0], 'the focus is there already')
  cells[0].focus(); moves = 0
  assert.ok(emit(cells[5], 'mousedown', { button: 0 }, window.MouseEvent))
  assert.deepEqual([focused(), moves], [3, 1])
  for (const [index, button] of [[1, 0], [3, 0], [5, 2]]) assert.equal(emit(cells[index], 'mousedown', { button }, window.MouseEvent), false)
  pin.focusCurrent()
  assert.equal(focused(), 3)
})

test('an application that moves the focus in a callback keeps it', async (t) => {
  for (const [name, expected] of [['button', -1], ['first', 0]]) {
    const page = onPage(t, { onComplete: () => { (name === 'button' ? page.after : page.cells[0]).focus() } })
    page.cells[0].focus()
    page.paste(0, '1234')
    await settle()
    assert.deepEqual([page.shown(), page.focused()], ['1234', expected])
    assert.equal(page.document.activeElement, name === 'button' ? page.after : page.cells[0])
  }
  const { pin, before, focused, write, cells, document } = onPage(t)
  before.focus()
  write(0, '1', { script: true })
  assert.equal(document.activeElement, before, 'a script that fills a cell does not call the person there')
  pin.handleEvent({ type: 'input', value: '2' })
  assert.equal(focused(), 2)
  assert.equal(cells[1].value, '2')
})

test('a text that was not read yet stays through another configuration, unless the owner answered with another code', (t) => {
  for (const [value, answered, expected] of [['', '', '7___'], ['', '8', '8___'], ['12', '12', '17__']]) {
    const page = onPage(t, { value }), index = value === '' ? 0 : 1
    page.cells[index].focus()
    page.cells[index].value = '7'
    unwrap(page.pin.configure({ length: 4, policies: { accept: () => true } }, { value: answered }))
    assert.equal(page.shown(), expected)
    page.write(index, page.cells[index].value)
    assert.deepEqual(page.values, answered === '8' ? [] : [`${value.slice(0, index)}7`])
    assert.equal(page.shown().replaceAll('_', ''), answered, 'the text belongs to its owner')
  }
  const page = onPage(t, { defaultValue: '12' })
  page.cells[0].value = '9'
  page.pin.refresh()
  assert.equal(page.shown(), '12__', 'an application can have the code shown again')
})

/** A pin input whose owner answers each code a moment later. */
function owned(t, answer, options) {
  let held = options.value
  const page = onPage(t, { ...options, onValueChange: (next) => {
    page.values.push(next)
    held = answer(next, held)
    queueMicrotask(() => { unwrap(page.pin.syncControlledValues({ value: held })) })
  } })
  return page
}

test('an owner that keeps, changes, refuses or clears a code takes the person along', async (t) => {
  const echo = owned(t, (next) => next, { value: '1234' })
  echo.cells[1].focus()
  echo.key('Delete'); await settle()
  assert.deepEqual([echo.shown(), echo.place(), echo.caret()], ['134_', '1|', [0, 0]])
  echo.type('2'); await settle()
  assert.deepEqual([echo.shown(), echo.focused(), echo.values], ['1234', 2, ['134', '1234']])

  const upper = owned(t, (next) => next.toUpperCase(), { value: 'ABCD' })
  upper.cells[2].focus()
  for (const step of [() => upper.key('Backspace'), () => upper.key('Backspace'), () => upper.type('b'), () => upper.type('c')]) { step(); await settle() }
  assert.deepEqual([upper.shown(), upper.focused()], ['ABCD', 3])

  const refuses = owned(t, (_next, held) => held, { value: '' })
  refuses.cells[0].focus()
  refuses.type('1'); await settle()
  assert.deepEqual([refuses.shown(), refuses.focused(), refuses.values], ['____', 0, ['1']])

  const clears = owned(t, (next) => next.length === 4 ? '' : next, { value: '123' })
  clears.cells[3].focus()
  clears.type('9'); await settle()
  assert.deepEqual([clears.shown(), clears.focused(), clears.completed], ['____', 0, ['1239']])
  clears.after.focus()
  unwrap(clears.pin.syncControlledValues({ value: '12' }))
  assert.equal(clears.document.activeElement, clears.after, 'a new code does not call the person back')
})

const ORDERS = [[0, 1, 2, 3, 4, 5], [5, 4, 3, 2, 1, 0], [2, 0, 5, 1, 4, 3], [5, 0, 1, 2, 3, 4], [2, 0, 1, 3, 4, 5]]

test('a password manager may fill the cells in any order', async (t) => {
  for (const order of ORDERS) {
    for (const [name, make] of [
      ['kept by itself', () => onPage(t, { length: 6 })], ['held by an owner', () => owned(t, (next) => next, { length: 6, value: '' })],
    ]) {
      for (const pause of [settle, () => {}]) {
        const page = make()
        for (const index of order) {
          const cell = page.cells[index]
          if (page.document.activeElement === cell) cell.blur()
          cell.focus()
          page.write(index, String(index + 1), { script: true })
          await pause()
        }
        await settle()
        assert.deepEqual([page.shown(), page.completed], ['123456', ['123456']], `${name} ${order}`)
        assert.ok(page.values.every((value) => '123456'.startsWith(value)), `${name} ${order} ${page.values}`)
      }
    }
  }
})

test('characters that wait for a cell leave with the script that wrote them', async (t) => {
  const start = () => {
    const page = onPage(t, { length: 4 })
    page.cells[2].focus()
    page.write(2, '3', { script: true })
    page.write(3, '4', { script: true })
    assert.deepEqual([page.shown(), page.values], ['__34', []])
    return page
  }
  const keyed = start()
  keyed.key('Shift')
  assert.equal(keyed.shown(), '____')
  const left = start()
  left.after.focus(); await settle()
  assert.equal(left.shown(), '____')
  const pressed = start()
  pressed.emit(pressed.cells[0], 'mousedown', { button: 0 }, pressed.window.MouseEvent)
  assert.equal(pressed.shown(), '____')
  const reset = start()
  for (const cell of reset.cells) cell.value = ''
  reset.pin.refresh()
  reset.write(0, '1', { script: true }); reset.write(1, '2', { script: true })
  assert.deepEqual([reset.shown(), reset.values], ['12__', ['1', '12']])
  const locked = onPage(t, { readOnly: true })
  locked.write(2, '3', { script: true })
  assert.equal(locked.shown(), '____')
})

test('another count of cells keeps the code, the place and the focus', (t) => {
  const { document, root, cells, pin } = onPage(t, { length: 6 }), told = []
  pin.disconnect()
  const controller = unwrap(createPinInputController({ length: 6, value: '12345', onValueChange: (value) => told.push(value) }))
  const connection = connectPinInput({ controller, root })
  cells.forEach((cell, index) => { connection.setInputAttributes(cell, index) })
  cells[1].focus()
  unwrap(connection.configure({ length: 4 }, { value: '12345' }))
  assert.deepEqual([told, controller.getSnapshot().state.current], [['1234'], 1])
  assert.equal(cells[0].getAttribute('maxlength'), '4')
  assert.deepEqual(cells.map(({ value, disabled }) => [value, disabled]),
    [['1', false], ['2', false], ['3', false], ['4', false], ['', true], ['', true]], 'the cells that are left over rest')
  assert.equal(cells[5].getAttribute('aria-label'), null)
  cells[1].dispatchEvent(new document.defaultView.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
  assert.deepEqual(told, ['1234', '134'])
  assert.equal(document.activeElement, cells[1])
  unwrap(connection.configure({ length: 6 }, { value: '12345' }))
  assert.deepEqual([cells.map(({ value }) => value).join(''), cells[5].disabled, cells[5].getAttribute('aria-label')], ['12345', false, 'PIN digit 6 of 6'])
  cells[4].focus()
  unwrap(connection.configure({ length: 3 }, { value: '123' }))
  assert.equal(document.activeElement, cells[2], 'the person is not left in a cell that is gone')
  assert.equal(connection.configure({ length: 0 }).error.code, 'invalid-pin-input-length')
  connection.releaseInput(cells[2], 0); connection.releaseInput(cells[2], 2)
  cells[2].value = '9'
  cells[2].dispatchEvent(new document.defaultView.Event('input', { bubbles: true }))
  assert.equal(controller.getSnapshot().state.values.join(''), '123')
  connection.disconnect()
})
