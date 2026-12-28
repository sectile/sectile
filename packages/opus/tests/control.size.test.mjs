import assert from 'node:assert/strict'
import test from 'node:test'
import { componentExports } from './published.types.mjs'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const { edged, edgedButtons, sized, withoutDefault } = await import('./browser/sized-controls.mjs')

/** The frames of the date fields, which are measured with the fields that draw them. */
const drawnByTheControl = ['DateFieldAnchor', 'DateRangeFieldAnchor']
const steps = ['lg', 'md', 'sm', 'xl', 'xs']

test('every exported control with a size is measured in the browsers, at every size and without one', () => {
  const measured = new Set([...Object.keys(sized), ...Object.keys(withoutDefault)].map(name => name.split(' ')[0]))
  const exported = componentExports('size', values => steps.join() === values.toSorted().join())
  assert.deepEqual([...measured].toSorted(), exported.filter(name => !drawnByTheControl.includes(name)).toSorted())
})

test('every exported control with an icon at its end is measured in the browsers, and takes one in front too', () => {
  const measured = [...edged, ...edgedButtons].toSorted(), front = componentExports('icon')
  assert.deepEqual(measured, [...componentExports('trailingIcon'), 'MenuButtonTrigger'].toSorted())
  assert.deepEqual(measured.filter(name => !front.includes(name)), [])
})
