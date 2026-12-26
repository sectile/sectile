import assert from 'node:assert/strict'
import test from 'node:test'
import {
  MAX_ANCHORED_LAYOUT_CANDIDATES,
  solveAnchoredLayout,
  trySolveAnchoredLayout,
} from '../../.verification-dist/structures/anchored-layout.js'

test('one example of side, align, offset, padding, flip, shift, size, arrow and hidden each', () => {
  const base = {
    reference: { x: 100, y: 100, width: 40, height: 40 },
    floating: { width: 80, height: 50 },
    boundary: { x: 0, y: 0, width: 300, height: 300 },
  }
  assert.deepEqual(solveAnchoredLayout({ ...base, side: 'bottom', align: 'center', offset: 4, flip: false }).rect, {
    x: 80, y: 144, width: 80, height: 50,
  })
  const flipped = solveAnchoredLayout({ ...base, reference: { ...base.reference, y: 250 }, side: 'bottom', offset: 5 })
  assert.equal(flipped.side, 'top')
  assert.equal(flipped.rect.y, 195)
  assert.equal(flipped.candidateCount, MAX_ANCHORED_LAYOUT_CANDIDATES)
  const shifted = solveAnchoredLayout({ ...base, reference: { x: 0, y: 100, width: 10, height: 10 }, padding: 10, flip: false })
  assert.equal(shifted.rect.x, 10)
  assert.deepEqual(shifted.availableSize, { width: 280, height: 180 })
  const arrow = solveAnchoredLayout({ ...base, side: 'bottom', arrow: { width: 10, height: 6 }, arrowPadding: 4 })
  assert.deepEqual(arrow.arrow, { x: 35, y: -3, centerOffset: 0 })
  assert.equal(solveAnchoredLayout({ ...base, reference: { x: 400, y: 400, width: 10, height: 10 } }).referenceHidden, true)
})

test('shift preserves the anchor gap when floating content exceeds the placement axis', () => {
  const vertical = solveAnchoredLayout({
    reference: { x: 130, y: 80, width: 40, height: 40 },
    floating: { width: 280, height: 160 },
    boundary: { x: 0, y: 0, width: 300, height: 200 },
    side: 'bottom',
    offset: 8,
    padding: 8,
  })
  assert.equal(vertical.side, 'bottom')
  assert.equal(vertical.rect.y, 128)

  const horizontal = solveAnchoredLayout({
    reference: { x: 80, y: 130, width: 40, height: 40 },
    floating: { width: 160, height: 280 },
    boundary: { x: 0, y: 0, width: 200, height: 300 },
    side: 'right',
    offset: 8,
    padding: 8,
  })
  assert.equal(horizontal.side, 'right')
  assert.equal(horizontal.rect.x, 128)
})

test('cross-axis overflow that shift repairs does not move the popup to another side', () => {
  const base = {
    reference: { x: 920, y: 300, width: 60, height: 30 },
    floating: { width: 300, height: 200 },
    boundary: { x: 0, y: 0, width: 1000, height: 800 },
    side: 'bottom',
    offset: 8,
  }
  const near = solveAnchoredLayout(base)
  assert.deepEqual([near.side, near.rect.x, near.rect.y], ['bottom', 700, 338])
  const opposite = solveAnchoredLayout({ ...base, reference: { ...base.reference, y: 700 } })
  assert.deepEqual([opposite.side, opposite.rect.x, opposite.rect.y], ['top', 700, 492])
  const submenu = solveAnchoredLayout({ ...base, reference: { x: 100, y: 760, width: 60, height: 30 }, side: 'right', align: 'start' })
  assert.deepEqual([submenu.side, submenu.rect.y], ['right', 600])
  // Without shift the cross-axis overflow stays, so a perpendicular side is still the better fit.
  assert.equal(solveAnchoredLayout({ ...base, shift: false }).side, 'left')
  // Neither side of the preferred axis fits.
  assert.equal(solveAnchoredLayout({ ...base, floating: { width: 300, height: 500 } }).side, 'left')
  // Wider than the boundary: the cross excess is unavoidable on every side of the preferred axis.
  assert.equal(solveAnchoredLayout({ ...base, floating: { width: 1200, height: 200 } }).side, 'bottom')
})

test('solver agrees with an independent scalar candidate reference', () => {
  const sides = ['top', 'right', 'bottom', 'left']
  const aligns = ['start', 'center', 'end']
  for (let fixture = 0; fixture < 128; fixture += 1) {
    const input = {
      reference: { x: (fixture * 37) % 240 - 30, y: (fixture * 53) % 190 - 20, width: 10 + fixture % 41, height: 8 + fixture % 29 },
      floating: { width: 12 + fixture % 83, height: 10 + fixture % 57 },
      boundary: { x: -10, y: -5, width: 220, height: 170 },
      side: sides[fixture % sides.length],
      align: aligns[fixture % aligns.length],
      offset: fixture % 7,
      padding: { top: 3, right: 5, bottom: 7, left: 11 },
      flip: fixture % 5 !== 0,
      shift: fixture % 7 !== 0,
    }
    const actual = solveAnchoredLayout(input)
    const expected = solveReference(input)
    assert.deepEqual({ rect: actual.rect, side: actual.side, candidateCount: actual.candidateCount }, expected)
    assert.ok(actual.candidateCount <= MAX_ANCHORED_LAYOUT_CANDIDATES)
  }
})

/** Places, sizes and policies in every relation to each other, the same in every run. A unit of 0.1 gives sums that round. */
function* layouts(count, unit = 1) {
  let seed = 7
  const next = (limit) => { seed = (seed * 48_271) % 2_147_483_647; return seed % limit }
  const length = (from, limit) => (from + next(limit)) * unit
  for (let index = 0; index < count; index += 1) {
    yield {
      reference: { x: length(-60, 520), y: length(-60, 420), width: length(0, 90), height: length(0, 60) },
      floating: { width: length(20, 260), height: length(20, 220) },
      boundary: { x: length(-15, 30), y: length(-15, 30), width: length(260, 140), height: length(200, 120) },
      side: ['top', 'right', 'bottom', 'left'][next(4)], align: ['start', 'center', 'end'][next(3)],
      offset: length(0, 12), padding: { top: length(0, 9), right: length(0, 9), bottom: length(0, 9), left: length(0, 9) },
      flip: next(3) !== 0, shift: next(3) !== 0, arrow: { width: length(4, 14), height: length(4, 14) }, arrowPadding: length(0, 24),
    }
  }
}

test('the available size is the largest popup that stays inside on the side that was chosen', () => {
  let grown = 0
  for (const unit of [1, 0.1]) for (const input of layouts(3_000, unit)) {
    const { side, availableSize } = solveAnchoredLayout(input)
    if (availableSize.width === 0 || availableSize.height === 0) continue
    const fixed = { ...input, side, flip: false }
    // Where even a popup without any size lies outside, as beside an anchor that is out of sight, no size fits.
    if (solveAnchoredLayout({ ...fixed, floating: { width: 0, height: 0 } }).overflow.total > 1e-9) continue
    const same = solveAnchoredLayout({ ...fixed, floating: availableSize })
    assert.ok(same.overflow.total < 1e-9, JSON.stringify([input, availableSize, same]))
    // A popup of just this size stays on its side although it could go to another one.
    assert.equal(solveAnchoredLayout({ ...input, side, flip: true, floating: availableSize }).side, side)
    const { padding, boundary } = input
    const inner = { width: boundary.width - padding.left - padding.right, height: boundary.height - padding.top - padding.bottom }
    for (const axis of ['width', 'height']) {
      const larger = solveAnchoredLayout({ ...fixed, floating: { ...availableSize, [axis]: availableSize[axis] + 1 } })
      assert.ok(larger.overflow.total > 0.4, `${axis} ${JSON.stringify([input, availableSize])}`)
      if (availableSize[axis] < inner[axis]) grown += 1
    }
  }
  assert.ok(grown > 1_000)
})

test('the arrow points at the middle of the anchor as far as the popup and its padding allow', () => {
  const met = { inside: 0, start: 0, end: 0 }
  for (const input of layouts(3_000)) {
    const { rect, side, arrow } = solveAnchoredLayout(input), { reference, arrow: size, arrowPadding } = input
    const [along, extent, across] = side === 'top' || side === 'bottom' ? ['x', 'width', 'y'] : ['y', 'height', 'x']
    const thick = extent === 'width' ? 'height' : 'width'
    const middle = rect[along] + arrow[along] + size[extent] / 2, anchor = reference[along] + reference[extent] / 2
    assert.ok(Math.abs(middle + arrow.centerOffset - anchor) < 1e-9)
    const free = rect[extent] - size[extent], from = Math.min(arrowPadding, free / 2)
    assert.ok(arrow[along] >= from - 1e-9 && arrow[along] <= free - from + 1e-9)
    if (Math.abs(arrow.centerOffset) < 1e-9) met.inside += 1
    else if (arrow.centerOffset < 0) { assert.ok(Math.abs(arrow[along] - from) < 1e-9); met.start += 1 }
    else { assert.ok(Math.abs(arrow[along] - free + from) < 1e-9); met.end += 1 }
    // The middle of the arrow lies on the edge of the popup that faces the anchor.
    assert.equal(arrow[across] + size[thick] / 2, side === 'top' || side === 'left' ? rect[thick] : 0)
  }
  assert.ok(Object.values(met).every((count) => count > 100), JSON.stringify(met))
  // Too short for its padding at both ends, so the arrow stands in the middle.
  const short = { reference: { x: 0, y: 50, width: 10, height: 10 }, floating: { width: 30, height: 20 }, boundary: { x: 0, y: 0, width: 200, height: 200 } }
  assert.equal(solveAnchoredLayout({ ...short, arrow: { width: 10, height: 10 }, arrowPadding: 24 }).arrow.x, 10)
})

test('an anchor is hidden when no part of it is in the boundary, and the overflow names each edge', () => {
  let hidden = 0
  for (const input of layouts(3_000)) {
    const { rect, referenceHidden, overflow } = solveAnchoredLayout(input), { reference, boundary, padding } = input
    const parts = [
      reference.x + reference.width - boundary.x, boundary.x + boundary.width - reference.x,
      reference.y + reference.height - boundary.y, boundary.y + boundary.height - reference.y,
    ]
    // Where the two only touch, a line or a point still counts as inside and a rectangle does not.
    if (parts.every((part) => part !== 0)) assert.equal(referenceHidden, parts.some((part) => part < 0))
    if (referenceHidden) hidden += 1
    const over = {
      top: boundary.y + padding.top - rect.y, left: boundary.x + padding.left - rect.x,
      right: rect.x + rect.width - boundary.x - boundary.width + padding.right,
      bottom: rect.y + rect.height - boundary.y - boundary.height + padding.bottom,
    }
    for (const [edge, value] of Object.entries(over)) assert.ok(Math.abs(overflow[edge] - Math.max(0, value)) < 1e-9, edge)
  }
  assert.ok(hidden > 200)
})

test('a padding larger than the boundary, and a place that no number can hold, give an answer or a refusal', () => {
  const base = { reference: { x: 10, y: 10, width: 10, height: 10 }, floating: { width: 20, height: 20 }, boundary: { x: 0, y: 0, width: 100, height: 100 } }
  assert.deepEqual(solveAnchoredLayout({ ...base, padding: 400 }).availableSize, { width: 0, height: 0 })
  const far = { x: Number.MAX_VALUE, y: 0, width: 10, height: 10 }
  assert.equal(trySolveAnchoredLayout({ ...base, reference: far, floating: { width: Number.MAX_VALUE, height: 10 }, offset: Number.MAX_VALUE, side: 'right', flip: false }).error?.code, 'invalid-geometry')
  for (const input of [null, undefined, {}, { ...base, reference: null }, { ...base, floating: undefined }, { ...base, boundary: 1 }]) {
    assert.equal(trySolveAnchoredLayout(input).error.class, 'construction')
  }
})

test('invalid solver boundaries reject without partial output', () => {
  const base = { reference: { x: 0, y: 0, width: 1, height: 1 }, floating: { width: 1, height: 1 }, boundary: { x: 0, y: 0, width: 10, height: 10 } }
  assert.equal(trySolveAnchoredLayout({ ...base, offset: Number.NaN }).error.code, 'invalid-geometry')
  assert.equal(trySolveAnchoredLayout({ ...base, floating: { width: -1, height: 1 } }).error.code, 'invalid-geometry')
  assert.equal(trySolveAnchoredLayout({ ...base, padding: -1 }).error.code, 'invalid-geometry')
  assert.equal(trySolveAnchoredLayout({ ...base, arrowPadding: -1 }).error.code, 'invalid-geometry')
})

function solveReference(input) {
  const sides = ['top', 'right', 'bottom', 'left']
  const preferred = sides.indexOf(input.side)
  const candidates = input.flip === false
    ? [input.side]
    : [input.side, sides[(preferred + 2) % 4], sides[(preferred + 1) % 4], sides[(preferred + 3) % 4]]
  const padding = input.padding
  const inner = {
    x: input.boundary.x + padding.left,
    y: input.boundary.y + padding.top,
    width: input.boundary.width - padding.left - padding.right,
    height: input.boundary.height - padding.top - padding.bottom,
  }
  const fitsAlongAxis = (side) => {
    const rect = place(input.reference, input.floating, side, input.align, input.offset)
    return side === 'top' || side === 'bottom'
      ? rect.y >= inner.y && rect.y + rect.height <= inner.y + inner.height
      : rect.x >= inner.x && rect.x + rect.width <= inner.x + inner.width
  }
  const settled = input.shift === false ? undefined : candidates.slice(0, 2).find(fitsAlongAxis)
  let best = null
  for (const side of settled === undefined ? candidates : [settled]) {
    const rect = place(input.reference, input.floating, side, input.align, input.offset)
    const overflow = Math.max(0, inner.x - rect.x) + Math.max(0, inner.y - rect.y)
      + Math.max(0, rect.x + rect.width - inner.x - inner.width)
      + Math.max(0, rect.y + rect.height - inner.y - inner.height)
    if (best === null || overflow < best.overflow) best = { side, rect, overflow }
  }
  if (input.shift !== false) {
    if (best.side === 'top' || best.side === 'bottom') {
      best.rect.x = clamp(best.rect.x, inner.x, inner.x + inner.width - best.rect.width)
    } else {
      best.rect.y = clamp(best.rect.y, inner.y, inner.y + inner.height - best.rect.height)
    }
  }
  delete best.overflow
  return { rect: best.rect, side: best.side, candidateCount: candidates.length }
}

function place(reference, floating, side, align, offset) {
  const x = align === 'start' ? reference.x : align === 'end' ? reference.x + reference.width - floating.width : reference.x + (reference.width - floating.width) / 2
  const y = align === 'start' ? reference.y : align === 'end' ? reference.y + reference.height - floating.height : reference.y + (reference.height - floating.height) / 2
  if (side === 'top') return { x, y: reference.y - floating.height - offset, ...floating }
  if (side === 'bottom') return { x, y: reference.y + reference.height + offset, ...floating }
  if (side === 'left') return { x: reference.x - floating.width - offset, y, ...floating }
  return { x: reference.x + reference.width + offset, y, ...floating }
}

function clamp(value, minimum, maximum) { return maximum < minimum ? minimum : Math.min(Math.max(value, minimum), maximum) }
