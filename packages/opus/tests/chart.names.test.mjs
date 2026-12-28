import assert from 'node:assert/strict'
import test from 'node:test'
import { createChartFlowController } from '@sectile/chart/flow'
import { getChartFrameDatumID } from '@sectile/chart/frame'
import { createChartHierarchyController } from '@sectile/chart/hierarchy'
import { createChartMotionPlanner } from '@sectile/chart/motion'
import { chartMarkDetails, withMarkDetails } from '../dist/components/chart/chart-mark-details.js'
import { treemapSpacing } from '../dist/components/chart/chart-treemap.js'
import { createChartMarkNames } from '../dist/components/chart/chart-mark-names.js'

const viewport = { width: 800, height: 400 }
const style = { font: '500 12px sans-serif', textHeight: 12, nameColor: 'black', nameChip: 'white' }

function nodes(weights) {
  const parents = new Set(Object.keys(weights).map(id => id.split('-')[0]))
  return [{ id: 'all', parentID: null }, ...[...parents].flatMap(parent => [{ id: parent, parentID: 'all' },
    ...Object.entries(weights).filter(([id]) => id.startsWith(`${parent}-`)).map(([id, weight]) => ({ id, label: id.split('-')[1], parentID: parent, weight }))])]
}

// Every name starts with another letter, so it can be told from the others when it is shortened.
const wholes = [
  { 'product-search': 40, 'product-mobile': 30, 'growth-content': 20, 'infra-hosting': 25 },
  { 'product-search': 25, 'product-mobile': 30, 'product-voice': 18, 'growth-content': 35, 'infra-hosting': 25, 'design-brand': 20 },
  { 'product-mobile': 45, 'growth-content': 12, 'growth-events': 24, 'design-brand': 30 },
]

function flow(stages, links) {
  return {
    stages: stages.map((ids, index) => ({ id: `stage-${index}`, nodes: ids.map(id => ({ id, label: id })) })),
    links: links.map(([source, target, weight]) => ({ id: `${source}>${target}`, source, target, weight })),
  }
}

const flows = [
  flow([['seoul', 'busan'], ['hub'], ['shop', 'home']], [['seoul', 'hub', 30], ['busan', 'hub', 20], ['hub', 'shop', 30], ['hub', 'home', 20]]),
  // The hub moves to the left half, which moves its name to the other side.
  flow([['seoul', 'busan', 'daegu'], ['hub'], ['store'], ['shop', 'home']],
    [['seoul', 'hub', 30], ['busan', 'hub', 20], ['daegu', 'hub', 25], ['hub', 'store', 75], ['store', 'shop', 45], ['store', 'home', 30]]),
  flow([['busan', 'daegu'], ['hub'], ['shop']], [['busan', 'hub', 20], ['daegu', 'hub', 25], ['hub', 'shop', 45]]),
]

const charts = {
  treemap: { colors: 3, definitions: wholes.map(weights => ({ nodes: nodes(weights), layout: 'treemap', treemap: treemapSpacing })), create: createChartHierarchyController },
  sunburst: { colors: 7, definitions: wholes.map(weights => ({ nodes: nodes(weights), layout: 'sunburst' })), create: createChartHierarchyController },
  sankey: { colors: 4, definitions: flows, create: createChartFlowController },
}

function projections(t, { definitions, create }) {
  const owner = create(definitions[0])
  t.after(() => owner.controller.dispose())
  const chart = withMarkDetails(owner, id => owner.getDatum(id)?.parentID)
  return definitions.map((definition, index) => {
    if (index) assert.ok(chart.replace(definition).ok)
    return chart.controller.project({ viewport }).value
  })
}

/** What the painter writes, by name. A name can be painted twice while its mark comes back. */
function paint(names, frame) {
  const painted = []
  const context = {
    save() {}, restore() {}, beginPath() {}, roundRect() {}, fill() {},
    measureText: text => ({ width: text.length * 7 }),
    fillText(text, x, y) { painted.push({ text, x, y, alpha: this.globalAlpha, align: this.textAlign }) },
  }
  names.paint(context, frame, { style, reveal: 1 })
  return painted
}

/** Where the names of a frame belong: on their tiles, in the middle of their slices, or beside their nodes. */
function places(frame) {
  const found = new Map()
  for (const batch of frame.batches) {
    if (batch.type !== 'rectangle' && batch.type !== 'arc') continue
    const details = chartMarkDetails(batch.departing ?? frame)
    batch.identityIndices.forEach((_, mark) => {
      const id = getChartFrameDatumID(frame, batch, mark)
      const { label, tile } = details.get(id)
      const at = []
      if (batch.type === 'arc') {
        const [x, y, inner, outer, start, end] = batch.arcs.subarray(mark * 6, mark * 6 + 6)
        at.push({ x: x + Math.cos((start + end) / 2) * (inner + outer) / 2, y: y + Math.sin((start + end) / 2) * (inner + outer) / 2 })
      } else {
        const [x, y, width, height] = batch.rectangles.subarray(mark * 4, mark * 4 + 4)
        if (tile) at.push({ x: x + 9, y: y + Math.min(height, 28) / 2 })
        else at.push({ x: x - 6, y: y + height / 2 }, { x: x + width + 6, y: y + height / 2 })
      }
      found.set(label, [...found.get(label) ?? [], ...at])
    })
  }
  return found
}

const near = (first, second, distance) => Math.hypot(first.x - second.x, first.y - second.y) < distance

for (const [kind, chart] of Object.entries(charts)) {
  test(`the names of a ${kind} stay with their marks while these move, join and leave`, t => {
    const [first, second, third] = projections(t, chart)
    const names = createChartMarkNames()
    const plan = createChartMotionPlanner({ duration: 100 })
    let before = paint(names, first)
    assert.ok(before.length >= 3)
    // A name without enough room is shortened, down to its first letters.
    const writes = ({ text }, label) => text === label || (text.endsWith('…') && label.startsWith(text.slice(0, -1)))
    const strength = (painted, label) => painted.filter(name => writes(name, label)).reduce((sum, { alpha }) => sum + alpha, 0)
    const show = (frame, message) => {
      const painted = paint(names, frame)
      for (const [label, spots] of places(frame)) {
        for (const name of painted.filter(name => writes(name, label))) {
          // The header of a small group is lower than 28 pixels, so its name can be a little higher.
          assert.ok(spots.some(spot => near(spot, name, 6)), `${message}: ${label} is at its mark`)
        }
        const change = Math.abs(strength(painted, label) - strength(before, label))
        assert.ok(change < 0.2, `${message}: ${label} changes by ${change}`)
      }
      before = painted
    }

    let running = plan(first, second, { now: 0 })
    names.move(second)
    for (let now = 0; now <= 60; now += 1) show(running.at(now), `first motion at ${now}`)
    // The next data arrives before the motion ends.
    running = plan(second, third, { now: 60, running, from: running.at(60) })
    names.move(third)
    for (let now = 60; now < running.end; now += 1) show(running.at(now), `interrupted motion at ${now}`)
    show(third, 'at rest')
    assert.deepEqual(before, paint(createChartMarkNames(), third))
    assert.ok(before.every(({ alpha }) => alpha === 1))
  })

  test(`the marks of a ${kind} keep their colors while others join and leave`, t => {
    const details = projections(t, chart).map(projection => chartMarkDetails(projection))
    // Only what shows a color of the palette takes one: a branch, a slice or a link, but no node of a flow.
    const used = new Set(Array.from(details[0].values(), ({ colorIndex }) => colorIndex).filter(index => index !== undefined))
    assert.deepEqual([...used].sort(), Array.from({ length: chart.colors }, (_, index) => index))
    for (const [index, next] of details.slice(1).entries()) {
      const kept = [...next].filter(([id]) => details[index].has(id))
      assert.ok(kept.length > 0 && kept.length < next.size)
      for (const [id, { colorIndex }] of kept) assert.equal(colorIndex, details[index].get(id).colorIndex, `${id} keeps its color`)
    }
  })
}
