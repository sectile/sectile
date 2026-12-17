import { performance } from 'node:perf_hooks'
import { Window } from 'happy-dom'
import { createForm } from '../dist/form/form.js'

const sizes = [100, 250, 500, 1_000]
const interactionSizes = [20, 50, 100, 200]
const warmupRuns = 2
const measuredRuns = 7
const keystrokes = 20
const window = new Window({ url: 'https://sectile.dev/form-initialization-benchmark' })
const previous = {
  FormData: globalThis.FormData,
  HTMLElement: globalThis.HTMLElement,
  Node: globalThis.Node,
}
const originalCompareDocumentPosition = window.Node.prototype.compareDocumentPosition
let comparisons = 0

const median = (values) => [...values].sort((left, right) => left - right)[Math.floor(values.length / 2)]
const measure = (sample) => {
  for (let runIndex = 0; runIndex < warmupRuns; runIndex += 1) sample()
  const runs = Array.from({ length: measuredRuns }, sample)
  const durations = runs.map((run) => run.durationMs)
  return {
    medianMs: median(durations),
    minMs: Math.min(...durations),
    maxMs: Math.max(...durations),
    compareDocumentPositionCalls: {
      min: Math.min(...runs.map((run) => run.comparisonCount)),
      max: Math.max(...runs.map((run) => run.comparisonCount)),
    },
  }
}

// One wrapped, required text field per participant; the first two fields form
// a cross-field pair checked by `validate`.
function createFields(size) {
  const form = window.document.createElement('form')
  const participants = []
  for (let index = 0; index < size; index += 1) {
    const wrapper = window.document.createElement('div')
    const input = window.document.createElement('input')
    input.name = `field${index}`
    input.required = true
    input.value = `value ${index}`
    wrapper.append(input)
    form.append(wrapper)
    participants.push({ id: `field${index}`, element: wrapper, semanticControl: input })
  }
  window.document.body.append(form)
  return { form, participants }
}

function validate(values) {
  const issues = []
  if (values.field0 !== values.field1) {
    issues.push({ message: 'Fields differ.', path: ['field1'], relatedPaths: [['field0']] })
  }
  for (const [key, value] of Object.entries(values)) {
    if (value === '') issues.push({ message: `${key} is required.`, path: [key] })
  }
  return { issues }
}

function subscribeFields(connection, participants) {
  const disposers = [connection.subscribeForm((state) => state.valid, () => {})]
  for (const participant of participants) {
    disposers.push(connection.subscribeField(participant.id, (field) => field?.issues, () => {}))
  }
  return () => { for (const dispose of disposers) dispose() }
}

function typeInto(input, values) {
  comparisons = 0
  const startedAt = performance.now()
  for (let key = 0; key < keystrokes; key += 1) {
    input.value = values[key % values.length]
    input.dispatchEvent(new window.Event('input', { bubbles: true }))
  }
  return { durationMs: (performance.now() - startedAt) / keystrokes, comparisonCount: comparisons }
}

const interactionWorkloads = {
  // Host-framework mount: an empty connection followed by one registration per field.
  registration(size) {
    const { form, participants } = createFields(size)
    return {
      sample() {
        comparisons = 0
        const startedAt = performance.now()
        const connection = createForm({ form, validate })
        for (const participant of participants) connection.registerParticipant(participant)
        const durationMs = performance.now() - startedAt
        const comparisonCount = comparisons
        connection.destroy()
        return { durationMs, comparisonCount }
      },
      cleanup: () => form.remove(),
    }
  },
  // Rows added after mount: each new row is inserted between existing rows and registered.
  'row-insertion'(size) {
    const { form, participants } = createFields(size)
    const half = Math.floor(size / 2)
    return {
      sample() {
        for (const participant of participants.slice(half)) participant.element.remove()
        const connection = createForm({ form, validate })
        for (const participant of participants.slice(0, half)) connection.registerParticipant(participant)
        comparisons = 0
        const startedAt = performance.now()
        for (let index = half; index < size; index += 1) {
          form.insertBefore(participants[index].element, participants[index - half].element)
          connection.registerParticipant(participants[index])
        }
        const durationMs = performance.now() - startedAt
        const comparisonCount = comparisons
        connection.destroy()
        return { durationMs, comparisonCount }
      },
      cleanup: () => form.remove(),
    }
  },
  // Full target/order refresh of every field, as hosts do after control discovery.
  'target-refresh'(size) {
    const { form, participants } = createFields(size)
    const connection = createForm({ form, participants, validate })
    return {
      sample() {
        comparisons = 0
        const startedAt = performance.now()
        for (const participant of participants) connection.refreshParticipant(participant.id)
        return { durationMs: performance.now() - startedAt, comparisonCount: comparisons }
      },
      cleanup: () => { connection.destroy(); form.remove() },
    }
  },
  // Fallback bound: every refresh follows a move of a registered row.
  'moved-target-refresh'(size) {
    const { form, participants } = createFields(size)
    const connection = createForm({ form, participants, validate })
    return {
      sample() {
        comparisons = 0
        const startedAt = performance.now()
        for (const participant of participants) {
          form.append(participant.element)
          connection.refreshParticipant(participant.id)
        }
        return { durationMs: performance.now() - startedAt, comparisonCount: comparisons }
      },
      cleanup: () => { connection.destroy(); form.remove() },
    }
  },
  // Per keystroke: interaction validation of a cross-field pair with a summary region.
  'typing-validation'(size) {
    const { form, participants } = createFields(size)
    const summary = window.document.createElement('div')
    form.before(summary)
    const connection = createForm({ form, participants, validate, summary, validateOn: ['input'] })
    const dispose = subscribeFields(connection, participants)
    const input = participants[1].semanticControl
    return {
      sample: () => typeInto(input, ['value', 'value 0']),
      cleanup: () => { dispose(); connection.destroy(); form.remove(); summary.remove() },
    }
  },
  // Per keystroke: submission revalidation after an empty form failed to submit,
  // with one native and one custom issue per field announced through the summary.
  'empty-submission-revalidation'(size) {
    const { form, participants } = createFields(size)
    for (const participant of participants) participant.semanticControl.value = ''
    const summary = window.document.createElement('div')
    form.before(summary)
    const connection = createForm({ form, participants, validate, summary, onSubmit() {} })
    const dispose = subscribeFields(connection, participants)
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
    if (connection.state.validation.status !== 'invalid') {
      throw new Error('The empty submission benchmark requires an invalid submission state.')
    }
    const input = participants[2].semanticControl
    return {
      sample: () => typeInto(input, ['', 'x']),
      cleanup: () => { dispose(); connection.destroy(); form.remove(); summary.remove() },
    }
  },
}

try {
  globalThis.FormData = window.FormData
  globalThis.HTMLElement = window.HTMLElement
  globalThis.Node = window.Node
  window.Node.prototype.compareDocumentPosition = function compareDocumentPosition(other) {
    comparisons += 1
    return originalCompareDocumentPosition.call(this, other)
  }

  const measurements = []
  for (const size of sizes) {
    const form = window.document.createElement('form')
    const participants = []
    for (let index = 0; index < size; index += 1) {
      const input = window.document.createElement('input')
      input.name = `field${index}`
      input.value = String(index)
      form.append(input)
      participants.push({ id: `field${index}`, element: input })
    }
    window.document.body.append(form)

    const run = () => {
      comparisons = 0
      const startedAt = performance.now()
      const connection = createForm({ form, participants })
      const durationMs = performance.now() - startedAt
      const comparisonCount = comparisons
      connection.destroy()
      return { durationMs, comparisonCount }
    }

    measurements.push({ participants: size, ...measure(run) })
    form.remove()
  }

  const workloads = []
  for (const [name, create] of Object.entries(interactionWorkloads)) {
    for (const size of interactionSizes) {
      const { sample, cleanup } = create(size)
      try {
        workloads.push({ workload: name, participants: size, ...measure(sample) })
      } finally {
        cleanup()
      }
    }
  }

  process.stdout.write(`${JSON.stringify({
    benchmark: 'ISSUE-134:dom-form-initial-participants',
    warmupRuns,
    measuredRuns,
    measurements,
    interaction: {
      benchmark: 'dom:form-registration-and-interaction',
      keystrokesPerSample: keystrokes,
      workloads,
    },
  }, null, 2)}\n`)
} finally {
  window.Node.prototype.compareDocumentPosition = originalCompareDocumentPosition
  globalThis.FormData = previous.FormData
  globalThis.HTMLElement = previous.HTMLElement
  globalThis.Node = previous.Node
  window.close()
}
