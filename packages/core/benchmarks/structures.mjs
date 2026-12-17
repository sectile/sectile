import { performance } from 'node:perf_hooks'
import { createGrid } from '../dist/structures/grid.js'
import { createRange } from '../dist/structures/range.js'
import { applySequencePatch, createSequence } from '../dist/structures/sequence.js'
import { createTree } from '../dist/structures/tree.js'
import { createTextMatcher } from '../dist/text-match.js'

const unwrap = (result) => {
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}

const sequence = createSequence(Array.from({ length: 100_000 }, (_, index) => `i${index}`))
const range = createRange({ origin: '0', step: '0.01', count: 10_000_000 })
const grid = createGrid(Array.from({ length: 300 }, (_, row) =>
  Array.from({ length: 300 }, (_, column) => `c${row}-${column}`),
))
const treeNodes = Array.from({ length: 100_000 }, (_, index) => ({
  id: `n${index}`,
  parentID: index === 0 ? null : `n${Math.floor((index - 1) / 3)}`,
}))
const tree = createTree(treeNodes)
const words = ['강남', '서울', '맛집', '카페', '판교', '회의실', '보고서', '디자인', 'Seoul', 'Café', 'Report', 'Design']
const titles = Array.from({ length: 10_000 }, (_, index) =>
  `${words[index % words.length]} ${words[(index * 7) % words.length]} ${index}`)
const composing = ['ㄱ', '가', '강', '강ㄴ', '강나', '강남']
const latin = ['c', 'ca', 'caf', 'cafe']

measure('sequence indexOf', 100_000, () => sequence.indexOf('i99999'))
measure('sequence prepend patch', 1_000, () => applySequencePatch(sequence, {
  type: 'splice', index: 0, deleteCount: 0, inserted: ['inserted'],
}, { maxItems: 100_001 }))
measure('range valueAt', 100_000, () => range.valueAt(9_999_999))
measure('grid positionOf', 100_000, () => grid.positionOf('c299-299'))
measure('tree parentOf', 100_000, () => tree.parentOf('n99999'))
measure('tree construct 100000', 10, () => createTree(treeNodes))
// One expansion toggle of a tree view: normalize the open branches, then project the visible rows.
measure('tree expansion toggle 100000', 1_000, () => tree.visible(tree.normalizeExpansion(['n0', 'n1', 'n4', 'n2'])))
// One keystroke of a 10,000-title search, per query.
measure('text-match composing 10000', composing.length, (index) => matchAll(composing[index]))
measure('text-match base latin 10000', latin.length, (index) => matchAll(latin[index], { sensitivity: 'base' }))

function matchAll(query, options) {
  const matcher = createTextMatcher(query, options)
  let count = 0
  for (const title of titles) if (matcher.test(title)) count += 1
  return count
}

function measure(name, iterations, operation) {
  const start = performance.now()
  for (let index = 0; index < iterations; index += 1) operation(index)
  const elapsed = performance.now() - start
  console.log(JSON.stringify({ name, iterations, milliseconds: Number(elapsed.toFixed(3)) }))
}
