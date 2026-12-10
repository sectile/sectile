import assert from 'node:assert/strict';
import test from 'node:test';
import { middleDotLines } from './check-copy.mjs';

test('copy check finds literal and encoded middle dots in text files only', () => {
  assert.deepEqual(middleDotLines('a.vue', `ok\nA ${String.fromCodePoint(0x00b7)} B\n&middot;\n&#183;\n&#xB7\n'\\u00b7'\n'\\u{b7}'`), [2, 3, 4, 5, 6, 7]);
  assert.deepEqual(middleDotLines('a.css', 'content: "\\b7";\ncolor: #0b7;'), [1]);
  assert.deepEqual(middleDotLines('a.ts', 'const v = "\\b7";\n&#1830;'), []);
  assert.deepEqual(middleDotLines('a.png', String.fromCodePoint(0x00b7)), []);
});
