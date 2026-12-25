import { Window } from 'happy-dom'

/** A page with one form and what a person does to its inputs. */
export function formPage() {
  const window = new Window({ url: 'http://localhost/' }), { document } = window
  const form = document.createElement('form')
  document.body.append(form)
  const addInput = (attributes = {}) => {
    const input = document.createElement('input')
    for (const [name, value] of Object.entries(attributes)) input.setAttribute(name, value)
    form.append(input)
    return input
  }
  const send = (target, type, init = {}) => {
    const constructor = window[type.startsWith('mouse') ? 'MouseEvent' : type === 'keydown' ? 'KeyboardEvent' : 'Event']
    const event = new constructor(type, { bubbles: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event
  }
  return {
    window, document, form, addInput, send,
    press: (input, key, init = {}) => send(input, 'keydown', { key, ...init }),
    type(input, value, caret = value.length) {
      input.value = value; input.setSelectionRange(caret, caret); send(input, 'input')
    },
    // happy-dom does not announce the entries of a form.
    submitted() {
      const formData = new window.FormData(form), event = new window.Event('formdata', { bubbles: true })
      Object.defineProperty(event, 'formData', { value: formData })
      form.dispatchEvent(event)
      return [...formData].map(([name, value]) => [name, typeof value === 'string' ? value : value.name])
    },
    close: () => window.happyDOM.abort(),
  }
}

export const selection = ({ selectionStart, selectionEnd }) => [selectionStart, selectionEnd]
