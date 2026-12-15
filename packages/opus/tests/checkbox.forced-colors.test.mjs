import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { parse } from 'postcss'

const source = await readFile(new URL('../src/components/selection/UICheckboxBox.vue', import.meta.url), 'utf8')
const style = parse(source.match(/<style[^>]*>([\s\S]*)<\/style>/u)[1])

const forced = []
style.walkAtRules('media', atRule => {
  if (/forced-colors:\s*active/u.test(atRule.params)) atRule.walkRules(rule => forced.push(rule))
})
const declared = (rule, prop) => rule.nodes.find(node => node.type === 'decl' && node.prop === prop)?.value
const ruleFor = test => forced.find(rule => test(rule.selector))

test('a radio box keeps its dot and its checked ring in forced colors', () => {
  assert.ok(forced.length >= 3, 'the radio box has forced-colors rules')
  const ring = ruleFor(selector => selector.includes('[type="radio"]') && !selector.includes('::after') && !selector.includes(':checked') && !selector.includes('focus-visible'))
  assert.equal(declared(ring, 'forced-color-adjust'), 'none', 'the ring and dot keep the colors the rules give them')
  assert.equal(declared(ring, 'border-color'), 'ButtonText')
  assert.equal(declared(ring, 'background'), 'Canvas')
  const dot = ruleFor(selector => selector.endsWith('::after'))
  assert.equal(declared(dot, 'background'), 'Highlight', 'a dot of Canvas would vanish on the Canvas ring')
  const checked = ruleFor(selector => selector.includes(':checked'))
  assert.equal(declared(checked, 'border-color'), 'Highlight', 'the checked ring differs from the unchecked one')
})

test('the forced-colors rules are placed after the radio rules they override', () => {
  const dotRule = style.nodes.find(node => node.type === 'rule' && node.selector.endsWith('::after'))
  const media = style.nodes.find(node => node.type === 'atrule' && /forced-colors/u.test(node.params))
  assert.ok(style.nodes.indexOf(media) > style.nodes.indexOf(dotRule), 'equal specificity is settled by order')
  const lastRadio = style.nodes.filter(node => node.type === 'rule' && node.selector.includes('[type="radio"]')).at(-1)
  assert.ok(style.nodes.indexOf(media) > style.nodes.indexOf(lastRadio))
})

test('check and minus marks stroke with the current color, which forced colors keeps readable', () => {
  const marks = style.nodes.filter(node => node.type === 'rule' && node.selector.includes('.opus-checkbox__mark'))
  assert.ok(marks.length > 0)
  for (const rule of marks) assert.equal(declared(rule, 'background'), undefined)
  assert.match(source, /<CheckedIcon v-bind="mark"/u)
  assert.equal(forced.some(rule => declared(rule, 'forced-color-adjust') === 'none' && !rule.selector.includes('[type="radio"]')), false, 'the checkbox itself is left to forced colors')
})
