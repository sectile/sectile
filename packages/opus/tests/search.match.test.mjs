import assert from 'node:assert/strict'
import test from 'node:test'
import { createSearchMatch } from '../dist/utils/search-text.js'

test('the search match follows the current query and keeps Korean initials and composing input', () => {
  const matches = createSearchMatch()
  assert.equal(matches('검증', 'ㄱㅈ'), true)
  assert.equal(matches('검증', '강ㄴ'), false)
  assert.equal(matches('강남', '강ㄴ'), true)
  assert.equal(matches('Alpha', 'alp'), true)
  assert.equal(matches('Alpha', 'beta'), false)
  assert.equal(matches('Alpha', ''), true)
})
