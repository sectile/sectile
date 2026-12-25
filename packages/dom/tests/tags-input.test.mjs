import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { unwrap } from '@sectile/core/result'
import { createTagsInput } from '../.verification-dist/tags-input.js'

const settle = async () => { for (let turn = 0; turn < 6; turn++) await Promise.resolve() }

/** A tags input on a page that renders one removal button for each tag, as an application does. */
function onPage(t, options = {}) {
  const window = new Window({ url: 'https://sectile.dev/tags' }), { document } = window
  t.after(() => window.happyDOM.close())
  const add = (tag, parent) => {
    const element = document.createElement(tag)
    parent.append(element)
    return element
  }
  const outside = add('button', document.body), root = add('div', document.body), list = add('div', root), input = add('input', root)
  const buttons = [], values = [], inputValues = [], announcements = []
  let updates = 0
  const render = () => {
    const { tags: rendered } = tags.getSnapshot().state
    while (buttons.length > rendered.length) {
      const button = buttons.pop()
      tags.releaseTag(button)
      button.remove()
    }
    rendered.forEach((_, index) => tags.setTagAttributes(buttons[index] ??= add('button', list), index))
  }
  const tags = createTagsInput({
    root, input,
    onValueChange: (value) => values.push(value),
    onInputValueChange: (value) => inputValues.push(value),
    onAnnounce: (change) => announcements.push(change),
    // An application renders in a microtask.
    onUpdate: () => { updates += 1; queueMicrotask(render) },
    ...options,
  })
  render()
  const press = (target, key, init = {}) => {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  const type = (text, inputType = 'insertText', isComposing = false) => {
    input.value = text
    input.dispatchEvent(Object.assign(new window.Event('input', { bubbles: true }), { inputType, isComposing }))
  }
  const compose = (phase) => { input.dispatchEvent(new window.Event(`composition${phase}`, { bubbles: true })) }
  const paste = (text) => {
    const event = Object.assign(new window.Event('paste', { bubbles: true, cancelable: true }), {
      clipboardData: { getData: (format) => format === 'text/plain' ? text : '' },
    })
    input.dispatchEvent(event)
    return event.defaultPrevented
  }
  const state = () => tags.getSnapshot().state
  return {
    window, document, outside, root, input, buttons, values, inputValues, announcements, tags, state, render, press, type, compose, paste,
    get updates() { return updates },
  }
}
const assertFocus = (document, element) => {
  assert.ok(document.activeElement === element, `the focus is elsewhere: ${document.activeElement?.outerHTML.slice(0, 160)}`)
}

test('DOM tags input leaves the arrows and the deleting keys to the text', async (t) => {
  const { document, input, buttons, state, press, type, tags } = onPage(t, { defaultValue: ['one', 'two'] })
  input.focus()
  type('abc')
  input.setSelectionRange(1, 1)
  for (const key of ['ArrowLeft', 'ArrowRight', 'Backspace', 'Delete', 'Home', 'End']) assert.equal(press(input, key), false, key)
  input.setSelectionRange(0, 2)
  assert.equal(press(input, 'ArrowLeft'), false, 'a selection collapses first')
  input.setSelectionRange(0, 0)
  assert.equal(press(input, 'Backspace'), false, 'there is still a text, so no tag is meant')
  assert.deepEqual(state().tags, ['one', 'two'])
  assert.equal(press(input, 'ArrowLeft', { shiftKey: true }), false)
  assert.equal(press(input, 'ArrowLeft', { altKey: true }), false)
  assert.equal(state().current, null)
  assert.equal(press(input, 'ArrowLeft'), true)
  assert.equal(state().current, 1)
  await settle()
  assertFocus(document, buttons[1])
  tags.disconnect()
})

test('DOM tags input leads the arrows from tag to tag and back into the text', async (t) => {
  const { document, input, buttons, state, press, tags } = onPage(t, { defaultValue: ['one', 'two'] })
  input.focus()
  press(input, 'ArrowLeft'); await settle()
  press(buttons[1], 'ArrowLeft'); await settle()
  assertFocus(document, buttons[0])
  assert.deepEqual(buttons.map((button) => button.tabIndex), [0, -1])
  press(buttons[0], 'ArrowRight'); await settle()
  press(buttons[1], 'ArrowRight'); await settle()
  assert.equal(state().current, null)
  assertFocus(document, input)
  tags.disconnect()
})

test('DOM tags input follows the reading direction', (t) => {
  const { root, buttons, state, press, tags } = onPage(t, { direction: 'rtl', defaultValue: ['one', 'two'] })
  tags.handleEvent({ type: 'focus-tag', index: 0 })
  press(buttons[0], 'ArrowLeft')
  assert.equal(state().current, 1)
  assert.equal(root.getAttribute('dir'), 'rtl')
  tags.disconnect()
})

test('DOM tags input takes keys only from its text and its tags', (t) => {
  const { document, root, state, press, tags } = onPage(t, { defaultValue: ['one', 'two'] })
  const other = document.createElement('button')
  root.append(other)
  tags.handleEvent({ type: 'focus-tag', index: 0 })
  for (const key of ['Backspace', 'Delete', 'ArrowRight', 'Enter']) assert.equal(press(other, key), false, key)
  assert.deepEqual(state().tags, ['one', 'two'])
  assert.equal(state().current, 0)
  tags.disconnect()
})

test('DOM tags input removes the last tag for Backspace in the empty text', (t) => {
  const { input, state, press, type, tags } = onPage(t, { defaultValue: ['one', 'two'] })
  input.focus()
  type('x')
  assert.equal(press(input, 'Backspace'), false)
  type('', 'deleteContentBackward')
  assert.equal(press(input, 'Backspace'), true)
  assert.deepEqual(state().tags, ['one'])
  assert.equal(state().current, null)
  assert.equal(press(input, 'Backspace'), true)
  assert.equal(press(input, 'Backspace'), false, 'nothing is left to remove')
  tags.disconnect()
})

test('DOM tags input passes the focus on when the tag that holds it is removed', async (t) => {
  const { document, outside, input, buttons, state, press, tags } = onPage(t, { defaultValue: ['one', 'two', 'three'] })
  buttons[2].focus()
  assert.equal(state().current, 2)
  press(buttons[2], 'Delete'); await settle()
  assert.deepEqual(state().tags, ['one', 'two'])
  assertFocus(document, buttons[1])
  buttons[1].click(); await settle()
  buttons[0].click(); await settle()
  assert.deepEqual(state().tags, [])
  assertFocus(document, input)
  // An application that clears the tags leaves the focus where a person has it.
  outside.focus()
  tags.handleEvent({ type: 'add', value: 'four' }); await settle()
  assertFocus(document, outside)
  tags.disconnect()
})

test('DOM tags input enters a tag that a person focuses, and leaves it for the text', async (t) => {
  const page = onPage(t, { defaultValue: ['one', 'two'], readOnly: true }), { document, input, buttons, state, tags } = page
  buttons[0].focus(); await settle()
  assert.equal(state().current, 0)
  assertFocus(document, buttons[0])
  input.focus(); await settle()
  assert.equal(state().current, null)
  assertFocus(document, input)
  const { updates } = page
  input.dispatchEvent(new page.window.Event('focus'))
  assert.equal(page.updates, updates, 'the same focus twice is no news')
  tags.disconnect()
})

test('DOM tags input clears every tag at once', async (t) => {
  const { values, announcements, state, tags } = onPage(t, { defaultValue: ['one', 'two', 'three'] })
  tags.handleEvent('clear')
  assert.deepEqual(state().tags, [])
  assert.deepEqual(values, [[]])
  assert.deepEqual(announcements, [{ added: [], removed: ['one', 'two', 'three'], skipped: [] }])
  tags.disconnect()
})

test('DOM tags input splits a pasted text around the caret and tells what it did', async (t) => {
  const { input, values, announcements, state, type, paste, tags } = onPage(t, {
    defaultValue: ['dom'], splitPaste: true, policies: { maxTags: 4 },
  })
  type('xy'); await settle()
  input.setSelectionRange(1, 1)
  assert.equal(paste('single'), false)
  assert.equal(paste('a,\n dom ,b\r\nc'), true)
  assert.deepEqual(state().tags, ['dom', 'xa', 'b', 'cy'])
  assert.equal(input.value, '')
  assert.deepEqual(values, [['dom', 'xa', 'b', 'cy']])
  assert.deepEqual(announcements, [{ added: ['xa', 'b', 'cy'], removed: [], skipped: [' dom '] }])
  assert.equal(paste(',,'), false)
  assert.equal(paste('d,e'), true)
  assert.deepEqual(announcements.at(-1), { added: [], removed: [], skipped: ['d', 'e'] })
  assert.equal(values.length, 1)
  unwrap(tags.configure({ splitPaste: false }))
  assert.equal(paste('vue, core'), false)
  tags.disconnect()
})

test('DOM tags input takes a comma as a key, not as a part of a pasted text', async (t) => {
  const { input, state, type, tags } = onPage(t)
  type('one'); type('one,'); await settle()
  assert.deepEqual(state().tags, ['one'])
  assert.equal(input.value, '')
  type('a, b', 'insertFromPaste'); await settle()
  assert.deepEqual(state().tags, ['one'])
  assert.equal(input.value, 'a, b')
  tags.disconnect()
})

test('DOM tags input leaves a text to its input method until it is done', async (t) => {
  const { input, state, type, compose, press, tags } = onPage(t)
  compose('start')
  type('ㅎ', 'insertCompositionText', true)
  assert.equal(state().draft, '')
  assert.equal(input.value, 'ㅎ')
  input.value = '한'
  compose('end')
  assert.equal(state().draft, '한')
  // Firefox sends the text once more. Another text after a composition is a new one.
  const { revision } = tags.getSnapshot()
  type('한', 'insertCompositionText')
  assert.equal(tags.getSnapshot().revision, revision)
  type('한글', 'insertText')
  assert.equal(state().draft, '한글')

  compose('start')
  input.value = '한글로'
  assert.equal(press(input, 'Enter', { isComposing: true }), false)
  assert.deepEqual(state().tags, [])
  compose('end'); await settle()
  assert.deepEqual(state().tags, ['한글로'], 'one press adds what was composed')
  assert.equal(input.value, '')
  tags.disconnect()
})

test('DOM tags input adds a tag for a comma that an input method composed with the text', async (t) => {
  const { input, state, compose, tags } = onPage(t)
  compose('start')
  input.value = '한,'
  compose('end'); await settle()
  assert.deepEqual(state().tags, ['한'])
  assert.equal(input.value, '')
  tags.disconnect()
})

test('DOM tags input shows the text of an owner after the owner has answered', async (t) => {
  let inputValue = '', value = [], refuse = false
  const page = onPage(t, {
    value, inputValue,
    onValueChange: (next) => { value = next; queueMicrotask(() => page.tags.syncControlledValues({ value, inputValue })) },
    onInputValueChange: (next) => {
      if (!refuse) inputValue = next
      queueMicrotask(() => page.tags.syncControlledValues({ value, inputValue }))
    },
  })
  const { input, state, type, compose, press, tags } = page
  type('ab')
  assert.equal(input.value, 'ab', 'the field is left alone until the owner has answered')
  await settle()
  assert.equal(input.value, 'ab')
  refuse = true
  type('abc'); await settle()
  assert.equal(input.value, 'ab', 'an owner that keeps its text gets it back')
  refuse = false
  compose('start')
  input.value = '제어'
  press(input, 'Enter', { isComposing: true })
  compose('end'); await settle()
  assert.deepEqual(state().tags, ['제어'])
  assert.equal(state().draft, '')
  assert.equal(input.value, '')
  tags.disconnect()
})

test('DOM tags input keeps the caret when only the rules change', async (t) => {
  const { input, root, type, tags } = onPage(t, { defaultValue: ['one'], label: 'Topics' })
  type('abcd')
  input.setSelectionRange(2, 2)
  unwrap(tags.configure({ label: 'Subjects', policies: { maxTags: 2 } })); await settle()
  assert.equal(root.getAttribute('aria-label'), 'Subjects')
  assert.equal(input.value, 'abcd')
  assert.equal(input.selectionStart, 2)
  unwrap(tags.configure({ disabled: true }))
  assert.equal(input.disabled, true)
  assert.equal(root.getAttribute('aria-disabled'), 'true')
  unwrap(tags.configure({ readOnly: true }))
  assert.equal(input.disabled, false)
  assert.equal(input.readOnly, true)
  assert.equal(root.getAttribute('aria-disabled'), null)
  assert.equal(tags.handleEvent({ type: 'remove', index: 0 }), false)
  tags.disconnect()
})

test('DOM tags input follows tags that its owner takes away', async (t) => {
  const { document, buttons, state, tags } = onPage(t, { value: ['one', 'two', 'three'] })
  buttons[2].focus()
  assert.equal(state().current, 2)
  unwrap(tags.syncControlledValues({ value: ['one'] })); await settle()
  assert.deepEqual(state().tags, ['one'])
  assert.equal(state().current, 0)
  assertFocus(document, buttons[0])
  tags.disconnect()
})

test('DOM tags input names the removal of each tag and keeps names that a page wrote', (t) => {
  const calls = []
  const { buttons, tags, input, root } = onPage(t, {
    defaultValue: ['서울', '부산'],
    removeLabel: (value, index) => { calls.push([value, index]); return index === 0 ? `${value} 삭제` : undefined },
  })
  assert.deepEqual(buttons.map((button) => button.getAttribute('aria-label')), ['서울 삭제', 'Remove 부산'])
  assert.deepEqual(calls, [['서울', 0], ['부산', 1]])
  buttons[0].setAttribute('aria-labelledby', 'tag-delete-label')
  tags.setTagAttributes(buttons[0], 0)
  assert.equal(buttons[0].getAttribute('aria-label'), null)
  tags.disconnect()
  tags.disconnect()
  assert.equal(buttons[1].getAttribute('aria-label'), null, 'a name that the tags input gave ends with it')
  buttons[1].click()
  input.dispatchEvent(new input.ownerDocument.defaultView.Event('input'))
  assert.deepEqual(tags.getSnapshot().state.tags, ['서울', '부산'])
  assert.equal(root.getAttribute('aria-label'), null)
})

test('DOM tags input does nothing after it was disconnected in the middle of an event', async (t) => {
  const { document, outside, buttons, input, state, press, compose, tags } = onPage(t, { defaultValue: ['one', 'two'] })
  compose('start')
  input.value = 'stale'
  press(input, 'Enter', { isComposing: true })
  tags.handleEvent({ type: 'focus-tag', index: 1 })
  tags.disconnect()
  outside.focus()
  compose('end'); await settle()
  assert.deepEqual(state().tags, ['one', 'two'])
  assert.equal(input.value, 'stale')
  assert.ok(document.activeElement !== buttons[1])
})
