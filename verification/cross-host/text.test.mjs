import assert from 'node:assert/strict'
import test from 'node:test'
import { createText as createDOMText } from '@sectile/dom/text'
import { createText as createTerminalText } from '@sectile/terminal/text'
import { createPropertyRandom } from '../support/property.mjs'

const WRITTEN = ['a', 'ab', '한', '😀', '👨‍👩‍👧', 'e\u0301', ' ']
const KEYS = [['ArrowLeft', 'left'], ['ArrowRight', 'right'], ['Home', 'home'], ['End', 'end'], ['Backspace', 'backspace'], ['Delete', 'delete']]

test('a person who writes in a field and in a terminal gets the same text, caret and news', () => {
  const random = createPropertyRandom(0x7E57), told = { DOM: [], terminal: [] }, field = new Field(), seen = new Set()
  const listen = (to) => ({ onValueChange: ({ value, previousValue }) => to.push([value, previousValue]) })
  const DOM = createDOMText({ element: field, ...listen(told.DOM) }), terminal = createTerminalText(listen(told.terminal))
  for (let step = 0; step < 10_000; step += 1) {
    const where = `step ${step}`
    if (step % 50 === 49) {
      const configuration = { readOnly: random.int(0, 3) === 0 }
      field.locked = configuration.readOnly
      assert.deepEqual([DOM, terminal].map((control) => control.configure(configuration).ok), [true, true], where)
    } else if (random.int(0, 3) === 0 && field.value.length < 30) {
      const text = random.pick(WRITTEN)
      field.write(text); terminal.handleKeyboardInput({ key: text, text })
    } else {
      const [key, name] = random.pick(KEYS), shiftKey = random.int(0, 3) === 0
      field.press(key, shiftKey); terminal.handleKeyboardInput({ key: name, shiftKey })
    }
    const { state } = DOM.getSnapshot()
    assert.deepEqual(state, terminal.getSnapshot().state, where)
    assert.deepEqual([field.value, field.selectionStart, field.selectionEnd], [state.snapshot.text, state.snapshot.selection.startCodeUnitOffset, state.snapshot.selection.endCodeUnitOffset], where)
    // A terminal also reports a caret key that has nowhere to go; that is no news.
    assert.deepEqual(told.DOM.splice(0), told.terminal.splice(0), where)
    seen.add(state.snapshot.text)
  }
  assert.ok(seen.size > 500, `${seen.size} texts`)
  DOM.destroy(); terminal.destroy()
})

const GRAPHEMES = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

/** A field as a browser edits it. */
class Field {
  localName = 'input'
  type = 'text'
  value = ''
  selectionStart = 0
  selectionEnd = 0
  selectionDirection = 'none'
  locked = false
  #listeners = new Map()

  addEventListener(type, listener) { this.#listeners.set(type, listener) }
  removeEventListener(type) { this.#listeners.delete(type) }
  setAttribute() {}
  removeAttribute() {}
  matches() { return false }

  setSelectionRange(start, end, direction = 'none') {
    this.selectionStart = start; this.selectionEnd = end; this.selectionDirection = direction
  }

  write(text) {
    if (this.locked) return
    const at = this.selectionStart
    this.value = this.value.slice(0, at) + text + this.value.slice(this.selectionEnd)
    this.setSelectionRange(at + text.length, at + text.length)
    this.#emit('input', { inputType: text === '' ? 'deleteContentBackward' : 'insertText' })
    this.#emit('selectionchange')
  }

  press(key, shiftKey) {
    const { selectionStart: start, selectionEnd: end } = this
    if (key === 'Backspace' || key === 'Delete') {
      if (start === end) {
        const other = key === 'Delete' ? this.#next(end) : this.#previous(start)
        if (other === start || this.locked) return
        this.setSelectionRange(Math.min(start, other), Math.max(start, other))
      }
      this.write('')
      return
    }
    const backward = this.selectionDirection === 'backward', focus = backward ? start : end, anchor = backward ? end : start
    const to = key === 'Home' ? 0 : key === 'End' ? this.value.length
      : key === 'ArrowLeft' ? (start !== end && !shiftKey ? start : this.#previous(focus)) : (start !== end && !shiftKey ? end : this.#next(focus))
    if (!shiftKey) this.setSelectionRange(to, to)
    else this.setSelectionRange(Math.min(anchor, to), Math.max(anchor, to), to < anchor ? 'backward' : to > anchor ? 'forward' : 'none')
    this.#emit('selectionchange')
  }

  #next(offset) { return offset + (GRAPHEMES.segment(this.value.slice(offset))[Symbol.iterator]().next().value?.segment.length ?? 0) }
  #previous(offset) { return offset - ([...GRAPHEMES.segment(this.value.slice(0, offset))].at(-1)?.segment.length ?? 0) }
  #emit(type, details = {}) { this.#listeners.get(type)?.({ type, target: this, ...details }) }
}
