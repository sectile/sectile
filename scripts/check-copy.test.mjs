import assert from 'node:assert/strict'
import test from 'node:test'
import { middleDotLines, proseMiddleDotLines } from './check-copy.mjs'

test('copy check finds literal and encoded middle dots in text files only', () => {
  assert.deepEqual(middleDotLines('a.vue', `ok\nA ${String.fromCodePoint(0x00b7)} B\n&middot;\n&#183;\n&#xB7\n'\\u00b7'\n'\\u{b7}'`), [2, 3, 4, 5, 6, 7])
  assert.deepEqual(middleDotLines('a.css', 'content: "\\b7";\ncolor: #0b7;'), [1])
  assert.deepEqual(middleDotLines('a.ts', 'const v = "\\b7";\n&#1830;'), [])
  assert.deepEqual(middleDotLines('a.png', String.fromCodePoint(0x00b7)), [])
})

test('docs check finds middle dots in prose, fenced code, and inline code of Markdown files only', () => {
  const dot = String.fromCodePoint(0x00b7)
  const document = [
    `시간${dot}공간`,
    '```ts',
    `const a = '${dot}'`,
    '```',
    `inline code \`${dot}\``,
    '&middot;',
    'clean',
  ].join('\n')
  assert.deepEqual(proseMiddleDotLines('a.md', document), [1, 3, 5, 6])
  assert.deepEqual(proseMiddleDotLines('a.ts', document), [])
})

test('prose check exempts only the line below a standalone directive that states a reason', () => {
  const dot = String.fromCodePoint(0x00b7)
  const directive = (reason) => `<!-- check-copy-ignore-next-line:${reason} -->`
  const exempted = [directive(' names the unit separator'), `a ${dot} b`].join('\n')
  assert.deepEqual(proseMiddleDotLines('a.md', exempted), [])
  assert.deepEqual(proseMiddleDotLines('a.md', `${exempted}\nc ${dot} d`), [3])
  const document = [
    directive(''),
    `c ${dot} d`,
    directive('   '),
    ` ${directive(' leading space')}`,
    `e ${dot} f`,
    directive(' stale'),
    'clean',
    `${directive(' trailing text')} x`,
    `g ${dot} h`,
  ].join('\n')
  assert.deepEqual(proseMiddleDotLines('a.md', document), [1, 2, 3, 4, 5, 6, 8, 9])
})
