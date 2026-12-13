import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { parse } from 'postcss'

const source = await readFile(new URL('../src/components/selection/UICheckboxBox.vue', import.meta.url), 'utf8')
const style = parse(source.match(/<style[^>]*>([\s\S]*)<\/style>/u)[1])

function declarations(match) {
  const found = []
  style.walkRules(rule => {
    if (match(rule.selector)) rule.walkDecls(decl => { found.push([decl.prop, decl.value]) })
  })
  return found
}

test('the native control keeps the whole box as its hit area, so no decorative layer above it takes the pointer', () => {
  // The control is a transparent absolutely positioned child. A later layer that is painted over its center
  // (the radio dot, which scales into its own stacking context) would receive the click instead.
  const layers = [
    ['the radio dot', selector => /::after$/u.test(selector)],
    ['the check and minus marks', selector => selector.trim() === '.opus-checkbox__marks'],
  ]
  for (const [name, match] of layers) {
    const found = declarations(match)
    assert.ok(found.length > 0, `${name} has a rule`)
    assert.deepEqual(found.filter(([prop]) => prop === 'pointer-events').map(([, value]) => value).filter(value => value !== 'none'), [])
    assert.ok(found.some(([prop, value]) => prop === 'pointer-events' && value === 'none'), `${name} ignores the pointer`)
  }
})

test('a box whose control refuses a gesture while a request runs dims like a disabled one, though the control stays focusable', () => {
  // Every group selection control is aria-disabled while a request runs, and the one whose request it is is also busy; none is natively disabled for that.
  const refusing = declarations(selector => selector.includes('[aria-disabled="true"]'))
  assert.deepEqual(refusing.filter(([prop]) => prop === 'opacity'), [['opacity', '0.5']])
  assert.ok(refusing.some(([prop, value]) => prop === 'cursor' && value === 'not-allowed'), 'a refused control shows the refusing cursor')
  const busy = declarations(selector => selector.includes('[aria-busy="true"]'))
  assert.ok(busy.some(([prop, value]) => prop === 'cursor' && value === 'progress'))
})
