import { Window } from 'happy-dom'
import { createForm } from '../../.verification-dist/form/form.js'

export const task = () => new Promise(resolve => { setTimeout(resolve) })

/** Runs with a form of named inputs, and with the globals the Form reads. */
export async function withForm(names, run) {
  const window = new Window({ url: 'https://sectile.dev/forms' }), { document } = window, previous = {}
  for (const name of ['FormData', 'HTMLElement', 'Node']) { previous[name] = globalThis[name]; globalThis[name] = window[name] }
  const root = document.createElement('form')
  const inputs = names.map(name => { const input = document.createElement('input'); input.name = name; root.append(input); return input })
  document.body.append(root)
  const calls = { validate: 0, schema: 0, submitted: [] }
  const schema = { '~standard': { version: 1, vendor: 'test', validate: value => { calls.schema += 1; return { value } } } }
  const connections = []
  const create = (participants, options = {}) => {
    const form = createForm({
      form: root, participants, schema, validate: () => { calls.validate += 1; return {} },
      onSubmit: ({ formData }) => { calls.submitted.push(Object.fromEntries(formData)) }, ...options,
    })
    connections.push(form)
    return form
  }
  try { await run({ window, document, root, inputs, calls, create, connections }) }
  finally {
    for (const connection of connections.reverse()) connection.destroy()
    Object.assign(globalThis, previous)
    window.close()
  }
}

export const type = (window, input, text) => {
  input.value = text
  input.setSelectionRange(text.length, text.length)
  input.dispatchEvent(new window.InputEvent('input', { inputType: 'insertText', bubbles: true }))
}
