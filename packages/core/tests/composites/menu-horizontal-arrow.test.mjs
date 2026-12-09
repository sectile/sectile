import assert from 'node:assert/strict';
import test from 'node:test';
import { createTree } from '../../.verification-dist/structures/tree.js';
import { createMenuState, resolveMenuHorizontalArrow } from '../../.verification-dist/menu.js';

// file > (new, recent > (one)), edit > (undo), help
const tree = createTree([
  { id: 'file', parentID: null }, { id: 'new', parentID: 'file' }, { id: 'recent', parentID: 'file' }, { id: 'one', parentID: 'recent' },
  { id: 'edit', parentID: null }, { id: 'undo', parentID: 'edit' }, { id: 'help', parentID: null },
]);
const at = (current, openPath) => createMenuState(tree, true, current, openPath);

test('menubar horizontal arrows follow the APG menubar tree positions', () => {
  const cases = [
    // [current, openPath, arrow, expected]
    [null, [], 'next', 'next'],
    [null, [], 'previous', 'previous'],
    ['file', [], 'next', 'next-root'],
    ['file', [], 'previous', 'previous-root'],
    ['new', ['file'], 'next', 'next-root'],
    ['new', ['file'], 'previous', 'previous-root'],
    ['recent', ['file'], 'next', 'open-submenu'],
    ['recent', ['file'], 'previous', 'previous-root'],
    ['one', ['file', 'recent'], 'next', 'next-root'],
    ['one', ['file', 'recent'], 'previous', 'close-submenu'],
  ];
  for (const [current, openPath, arrow, expected] of cases) {
    assert.equal(resolveMenuHorizontalArrow(tree, at(current, openPath), 'menubar', arrow), expected, `${current} ${arrow}`);
  }
});

test('navigation menu horizontal arrows move roots at root level and levels inside panels', () => {
  const cases = [
    [null, [], 'next', 'next-root'],
    [null, [], 'previous', 'previous-root'],
    ['edit', [], 'next', 'next-root'],
    ['edit', [], 'previous', 'previous-root'],
    ['new', ['file'], 'next', 'open-submenu'],
    ['recent', ['file'], 'previous', 'close-submenu'],
  ];
  for (const [current, openPath, arrow, expected] of cases) {
    assert.equal(resolveMenuHorizontalArrow(tree, at(current, openPath), 'navigation-menu', arrow), expected, `${current} ${arrow}`);
  }
});
