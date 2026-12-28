import assert from 'node:assert/strict'
import test from 'node:test'
import { createChartController } from '../../.verification-dist/controller.js'
import { chartEaseInOut, chartEaseOut, getChartFrameDatumID, getChartFrameLayerID, getChartFrameValueRange } from '../../.verification-dist/frame.js'
import { createChartMotionPlanner } from '../../.verification-dist/motion.js'
import { chartKinds, createRandom, randomProjections, viewport } from './random-charts.mjs'

const seeds = 100
const geometryKeys = ['positions', 'rectangles', 'cells', 'arcs']
const tolerance = 0.01

function opacityOf(batch, index) {
  return (batch.batchOpacity ?? 1) * (batch.markOpacity?.[index] ?? 1)
}

/** The wicks, whiskers, medians and caps of a batch, each from its upper left to its lower right end. */
function strokesOf(frame, batch) {
  const { endpoints, roles, segments } = batch.draw
  return Array.from(roles, (role, index) => {
    const [x1, y1, x2, y2] = segments.subarray(index * 4, index * 4 + 4)
    const mark = endpoints[index * 2]
    return { mark, role, datum: getChartFrameDatumID(frame, batch, mark), opacity: opacityOf(batch, mark),
      values: [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)] }
  })
}

/** At every moment the wicks and whiskers hang from their body, and both are equally opaque. */
function assertWholeMarks(frame, message) {
  for (const batch of frame.batches.filter(({ draw }) => draw?.roles)) {
    const layer = getChartFrameLayerID(frame, batch)
    const body = frame.batches.find(other => other.type === 'rectangle' && getChartFrameLayerID(frame, other) === layer
      && other.departing?.identities === batch.departing?.identities)
    const rows = new Map(Array.from(body?.identityIndices ?? [], (identity, row) => [identity, row]))
    const { plot } = frame.layout
    for (const { mark, opacity, role, values: [left, top, right, bottom] } of strokesOf(frame, batch)) {
      const row = rows.get(batch.identityIndices[mark])
      // Far outside the plot, where nothing is drawn, the packed numbers are too coarse to compare.
      const shown = right >= plot.x && left <= plot.x + plot.width && bottom >= plot.y && top <= plot.y + plot.height
      if (row === undefined || !shown || (role !== 1 && role !== 2)) continue
      const [x, y, width, height] = body.rectangles.subarray(row * 4, row * 4 + 4)
      if (Math.max(Math.abs(x), width) > 1e6) continue
      assert.ok(Math.abs(role === 1 ? top - (y + height) : bottom - y) < tolerance, `${message}: stroke ${role} of ${mark} hangs from its body: ${[top, bottom, y, height]}`)
      assert.ok(left > x - tolerance && right < x + width + tolerance, `${message}: stroke ${role} of ${mark} is over its body`)
      assert.ok(Math.abs(opacity - opacityOf(body, row)) < tolerance, `${message}: stroke ${role} of ${mark} is as opaque as its body`)
    }
  }
}

/** Every ring of a whole is closed: each slice starts where the one before it ends, all the way round. */
function assertClosedRings(frame, message) {
  const rings = new Map()
  for (const { arcs } of frame.batches.filter(batch => batch.type === 'arc')) {
    for (let offset = 0; offset < arcs.length; offset += 6) {
      const [,, inner,, start, end] = arcs.subarray(offset, offset + 6)
      const ring = [...rings.keys()].find(radius => Math.abs(radius - inner) < tolerance) ?? inner
      rings.set(ring, [...rings.get(ring) ?? [], [start, end]])
    }
  }
  for (const [ring, slices] of rings) {
    slices.sort((first, second) => first[0] - second[0] || first[1] - second[1])
    let edge = 0
    for (const [start, end] of slices) {
      assert.ok(Math.abs(start - edge) < 1e-3, `${message}: ring ${ring} is closed at ${edge}: ${JSON.stringify(slices)}`)
      edge = end
    }
    assert.ok(Math.abs(edge - Math.PI * 2) < 1e-3, `${message}: ring ${ring} is closed at its end`)
  }
}

/** The tiles of a treemap that are at one level, which the length of their ids tells, lie beside each other. */
function assertTilesApart(frame, message) {
  const tiles = frame.batches.filter(batch => batch.type === 'rectangle').flatMap(batch => Array.from(batch.identityIndices, (_, index) => {
    const [x, y, width, height] = batch.rectangles.subarray(index * 4, index * 4 + 4)
    return { id: String(getChartFrameDatumID(frame, batch, index)), left: x, top: y, right: x + width, bottom: y + height }
  }))
  for (const [index, tile] of tiles.entries()) {
    for (const other of tiles.slice(index + 1)) {
      if (tile.id.length !== other.id.length) continue
      const [across, down] = [Math.min(tile.right, other.right) - Math.max(tile.left, other.left), Math.min(tile.bottom, other.bottom) - Math.max(tile.top, other.top)]
      assert.ok(across < tolerance || down < tolerance, `${message}: ${tile.id} covers ${other.id} by ${across} x ${down}`)
    }
  }
}

/** The lines and areas of a radial chart lie on its spokes, which is where their names are. */
function assertOnSpokes(frame, message) {
  if (!frame.radialGuides) return
  const { center, spokes } = frame.radialGuides
  for (const batch of frame.batches) {
    const [first, stride] = batch.type === 'polygon' ? [2, 6] : [0, 2]
    assert.equal(batch.positions.length, spokes.length * stride, `${message}: ${batch.type} has a vertex on every spoke`)
    spokes.forEach(({ x, y }, index) => {
      const [across, down] = [batch.positions[first + index * stride] - center.x, batch.positions[first + index * stride + 1] - center.y]
      assert.ok(Math.abs(across * y - down * x) < tolerance && across * x + down * y > -tolerance, `${message}: vertex ${index} of a ${batch.type} is on its spoke`)
    })
  }
}

/** The surface each visible series and the outer ring of a radial chart cover. */
function radialSurfaces(frame) {
  if (!frame.radialGuides) return []
  const surface = points => points.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = points[(index + 1) % points.length]
    return sum + (x * nextY - nextX * y) / 2
  }, 0)
  const { center, radius, spokes } = frame.radialGuides
  return [surface(spokes.map(({ x, y }) => [x * radius, y * radius])), ...frame.batches
    .filter(batch => batch.type === 'polyline' && (batch.batchOpacity ?? 1) > tolerance)
    .map(({ positions }) => surface(Array.from({ length: positions.length / 2 }, (_, index) => [positions[index * 2] - center.x, positions[index * 2 + 1] - center.y])))
    .sort((first, second) => first - second)]
}

/** Where a value lies between those that a host gives its lightest and its darkest color. */
function shadeOf(batch, value) {
  const [minimum, maximum] = getChartFrameValueRange(batch)
  return Math.min(1, Math.max(0, (value - minimum) / (maximum - minimum)))
}

/** Only the ticks that the next chart does not have say that they leave. */
function assertLeavingTicks(frame, target, message) {
  for (const { axis, ticks } of frame.layout?.axes ?? []) {
    const stay = new Set(target.layout.axes.find(other => other.axis.id === axis.id).ticks.map(({ value }) => value))
    for (const { value, leaving } of ticks) assert.equal(leaving, stay.has(value) ? undefined : true, `${message}: tick ${value} of ${axis.id}`)
  }
}

/** What a person can see: where each mark is, its color and size and how opaque it is, by layer, part and datum. */
function visibleMarks(frame) {
  const marks = new Map()
  for (const batch of frame.batches) {
    if (batch.draw?.roles) {
      for (const { datum, opacity, role, values } of strokesOf(frame, batch)) {
        if (opacity < tolerance || (Math.abs(values[2] - values[0]) < tolerance && Math.abs(values[3] - values[1]) < tolerance)) continue
        marks.set(`stroke:${role}:${String(getChartFrameLayerID(frame, batch))}:${String(datum)}`, { values, opacity })
      }
    }
    if (batch.type === 'polyline' || batch.type === 'polygon') continue
    const key = geometryKeys.find(name => batch[name])
    const stride = batch[key].length / batch.identityIndices.length
    for (let index = 0; index < batch.identityIndices.length; index += 1) {
      const values = Array.from(batch[key].subarray(index * stride, (index + 1) * stride))
      if (opacityOf(batch, index) < tolerance) continue
      if (batch.type === 'rectangle' && (values[2] < tolerance || values[3] < tolerance)) continue
      if (batch.type === 'arc' && Math.abs(values[5] - values[4]) < tolerance) continue
      // A cell that sums up several datums is known by its place alone.
      const datum = getChartFrameDatumID(frame, batch, index) ?? values.join()
      const id = `${batch.type}:${batch.part ?? 0}:${String(getChartFrameLayerID(frame, batch))}:${String(datum)}`
      // Where two pictures of a datum crossfade, the stronger one stands for it.
      if ((marks.get(id)?.opacity ?? 0) > opacityOf(batch, index)) continue
      marks.set(id, {
        values, opacity: opacityOf(batch, index), radius: batch.radii?.[index], color: batch.colors?.slice(index * 4, index * 4 + 4),
        ...(batch.type === 'cell' ? { shade: shadeOf(batch, values[4]) } : {}),
      })
    }
  }
  return marks
}

function insidePlot(projection, id, { values }) {
  const plot = projection.layout?.plot
  if (!plot || id.startsWith('arc')) return true
  const [x, y, width = 0, height = 0] = id.startsWith('point') ? values.slice(0, 2)
    : id.startsWith('stroke') ? [values[0], values[1], values[2] - values[0], values[3] - values[1]] : values
  return x + width > plot.x + tolerance && x < plot.x + plot.width - tolerance && y + height > plot.y + tolerance && y < plot.y + plot.height - tolerance
}

/** Every place a line runs over and an area covers inside the plot, by layer, in steps of `raster` pixels. */
function visiblePaths(frame, plot, raster) {
  const places = new Map()
  const [right, bottom] = [plot.x + plot.width, plot.y + plot.height]
  const mark = (key, x, y) => {
    if (x < plot.x - tolerance || x > right + tolerance || y < plot.y - tolerance || y > bottom + tolerance) return
    if (!places.has(key)) places.set(key, new Set())
    places.get(key).add(`${Math.round(x / raster)},${Math.round(y / raster)}`)
  }
  for (const batch of frame.batches) {
    const key = `${batch.type}:${String(getChartFrameLayerID(frame, batch))}`
    if (batch.type === 'polyline' && !batch.draw?.roles) {
      if ((batch.batchOpacity ?? 1) < 0.02) continue
      const segments = batch.draw ? Array.from({ length: batch.draw.segments.length / 4 }, (_, index) => batch.draw.segments.subarray(index * 4, index * 4 + 4))
        : Array.from(batch.offsets.subarray(1)).flatMap((end, run) => Array.from({ length: Math.max(0, end - batch.offsets[run] - 1) },
            (_, index) => batch.positions.subarray((batch.offsets[run] + index) * 2, (batch.offsets[run] + index) * 2 + 4)))
      for (const [x1, y1, x2, y2] of segments) {
        // Points that lie at one place have no line between them.
        const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1))
        if (!steps) continue
        for (let step = 0; step <= steps; step += 1) mark(key, x1 + (x2 - x1) * step / steps, y1 + (y2 - y1) * step / steps)
      }
    }
    if (batch.type !== 'polygon') continue
    for (let index = 0; index < batch.identityIndices.length; index += 1) {
      if (opacityOf(batch, index) < 0.02) continue
      const corners = Array.from(batch.triangles.subarray(index * 3, index * 3 + 3), vertex => [batch.positions[vertex * 2], batch.positions[vertex * 2 + 1]])
      const side = ([ax, ay], [bx, by], x, y) => (bx - ax) * (y - ay) - (by - ay) * (x - ax)
      const [left, end, top, under] = [Math.max(plot.x, Math.min(...corners.map(([x]) => x))), Math.min(right, Math.max(...corners.map(([x]) => x))),
        Math.max(plot.y, Math.min(...corners.map(([, y]) => y))), Math.min(bottom, Math.max(...corners.map(([, y]) => y)))]
      for (let x = Math.ceil(left / raster) * raster; x <= end; x += raster) {
        for (let y = Math.ceil(top / raster) * raster; y <= under; y += raster) {
          const sides = corners.map((corner, place) => side(corner, corners[(place + 1) % 3], x, y))
          if (sides.every(value => value >= 0) || sides.every(value => value <= 0)) mark(key, x, y)
        }
      }
    }
  }
  return places
}

/** No part of a line or an area is there in one picture and missing in the other. */
function assertSamePaths(actual, expected, projection, message) {
  const plot = projection.layout?.plot ?? { x: 0, y: 0, ...projection.viewport }
  const raster = 8
  const [first, second] = [actual, expected].map(frame => visiblePaths(frame, plot, raster))
  for (const [way, from, to] of [['appears', first, second], ['vanishes', second, first]]) {
    for (const [key, places] of from) {
      const others = to.get(key) ?? new Set()
      const lost = [...places].filter((place) => {
        const [column, row] = place.split(',').map(Number)
        return ![-1, 0, 1].some(across => [-1, 0, 1].some(down => others.has(`${column + across},${row + down}`)))
      })
      assert.equal(lost.length, 0, `${message}: a part of ${key} ${way} at ${lost.slice(0, 4).map(place => place.split(',').map(value => value * raster).join()).join(' ')}`)
    }
  }
}

function assertSameMarks(actual, expected, projection, message) {
  assertSamePaths(actual, expected, projection, message)
  const [first, second] = [actual, expected].map(frame => new Map([...visibleMarks(frame)].filter(([id, mark]) => insidePlot(projection, id, mark))))
  assert.deepEqual([...first.keys()].sort(), [...second.keys()].sort(), message)
  for (const [id, mark] of first) {
    const other = second.get(id)
    mark.values.forEach((value, index) => assert.ok(Math.abs(value - other.values[index]) < tolerance, `${message} ${id}[${index}]: ${value} ${other.values[index]}`))
    assert.ok(Math.abs(mark.opacity - other.opacity) < tolerance, `${message} ${id} opacity`)
    assert.ok(mark.radius === other.radius || Math.abs(mark.radius - other.radius) < tolerance, `${message} ${id} radius: ${mark.radius} ${other.radius}`)
    assert.deepEqual(mark.color, other.color, `${message} ${id} color`)
    assert.ok(mark.shade === other.shade || Math.abs(mark.shade - other.shade) < tolerance, `${message} ${id} shade: ${mark.shade} ${other.shade}`)
  }
  assert.deepEqual(pathColors(actual), pathColors(expected), `${message} colors of paths`)
  const [shapes, others] = [actual, expected].map(radialSurfaces)
  assert.equal(shapes.length, others.length, `${message} series`)
  // A spoke that has all but gone no longer bends the lines through its neighbors, so 1% of the outer ring may differ.
  shapes.forEach((shape, index) => assert.ok(Math.abs(shape - others[index]) < others[0] * 0.01, `${message} surface ${index}: ${shape} ${others[index]}`))
}

/** The first color of each path and area that a person can see, by layer and part. */
function pathColors(frame) {
  const paths = frame.batches.filter(batch => (batch.type === 'polyline' || batch.type === 'polygon') && (batch.batchOpacity ?? 1) > tolerance
    && batch.identityIndices.some((_, index) => (batch.markOpacity?.[index] ?? 1) > tolerance))
  return [...new Set(paths.map(batch => [batch.type, batch.part ?? 0, String(getChartFrameLayerID(frame, batch)),
    ...(batch.draw?.colors ?? batch.colors ?? []).slice(0, 4)].join()))].sort()
}

/** A frame that later frames of its motion cannot write into. */
function copyFrame(frame) {
  return { ...frame, batches: frame.batches.map(batch => Object.fromEntries(Object.entries(batch).map(([key, value]) => [key, ArrayBuffer.isView(value) ? value.slice() : value]))) }
}

/** Every number a projection owns, copied. */
function snapshot(projection) {
  return structuredClone(projection.batches.map(({ representatives: _, revision: __, ...batch }) => batch))
}

for (const kind of Object.keys(chartKinds)) {
  test(`CHT-11: ${kind}: a motion starts at what is on screen, ends at its target and leaves both projections alone`, () => {
    let motions = 0
    let interruptions = 0
    for (let seed = 0; seed < seeds; seed += 1) {
      const steps = randomProjections(kind, seed, 4)
      const random = createRandom(seed + 1)
      const plan = createChartMotionPlanner({ duration: 100 })
      let running = null
      let now = 0
      for (let index = 1; index < steps.length; index += 1) {
        const { projection: previous, frame: from } = steps[index - 1]
        const { projection: next, frame: target } = steps[index]
        const message = `${kind} ${seed} ${index}`
        const owned = [snapshot(previous), snapshot(next)]
        const onScreen = running && now < running.end ? copyFrame(running.at(now)) : undefined
        const motion = plan(previous, target, { now, running, from })
        if (motion === null) {
          running = null
          continue
        }
        // The same chart again changes nothing about a motion on its way.
        if (motion === running) continue
        motions += 1
        assert.equal(motion.target, target)
        const start = motion.at(motion.start)
        if (onScreen) {
          interruptions += 1
          assertSameMarks(start, onScreen, previous, `${message} interrupted`)
        } else assertSameMarks(start, from, previous, `${message} start`)
        for (const share of [0, 0.2, 0.7, 1]) {
          const between = motion.at(motion.start + (motion.end - motion.start) * share)
          assertWholeMarks(between, message)
          assertLeavingTicks(between, next, `${message} at ${share}`)
          assertClosedRings(between, `${message} at ${share}`)
          assertOnSpokes(between, `${message} at ${share}`)
          if (kind === 'treemap') assertTilesApart(between, `${message} at ${share}`)
          for (const batch of between.batches) {
            for (const key of [...geometryKeys, 'markOpacity', 'radii']) assert.ok(batch[key]?.every(Number.isFinite) ?? true, `${message} ${batch.type} ${key}`)
            assert.ok(batch.colors === undefined || batch.type === 'polygon' || batch.type === 'polyline' || batch.colors.length === batch.identityIndices.length * 4, `${message} colors`)
            assert.ok((batch.batchOpacity ?? 1) >= 0 && (batch.batchOpacity ?? 1) <= 1, `${message} opacity`)
          }
        }
        const end = motion.at(motion.end)
        assertSameMarks(end, target, next, `${message} end`)
        assert.ok(end.batches.every(batch => !batch.departing || (batch.batchOpacity ?? 1) === 0 || batch.type === 'arc'), `${message} leaves nothing behind`)
        assert.deepEqual([snapshot(previous), snapshot(next)], owned, `${message} keeps its projections`)
        running = motion
        // A motion that is interrupted a second time gives up what has faded the longest, so every other one runs through.
        now = index % 2 ? motion.start + (motion.end - motion.start) * random.pick([0.15, 0.4, 0.85]) : motion.end
      }
    }
    assert.ok(motions > seeds, `${motions} motions`)
    assert.ok(interruptions > seeds / 2, `${interruptions} interruptions`)
  })
}

function lineDefinition(rows, x = { scale: 'categorical' }) {
  return {
    coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', ...x }, { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 100 } }] },
    layers: [{ id: 'values', kind: 'bar', xAxis: 'x', yAxis: 'y', data: rows.map(([id, y]) => ({ id, x: `c${id}`, y })) }],
  }
}

function project(t, definitions) {
  const controller = createChartController({ definition: definitions[0] })
  t.after(() => controller.dispose())
  return definitions.map((definition, index) => {
    if (index) assert.ok(controller.replaceDefinition(definition).ok)
    return controller.project({ viewport }).value
  })
}

test('the planner asks for a duration by kind, only when a motion can start', (t) => {
  const [first, values, categories] = project(t, [
    lineDefinition([[1, 10], [2, 20]]), lineDefinition([[1, 30], [2, 20]]), lineDefinition([[1, 30], [3, 20]]),
  ])
  const asked = []
  const plan = createChartMotionPlanner({ duration: (kind) => { asked.push(kind); return kind === 'categories' ? 400 : 200 } })
  assert.equal(plan(first, values, { now: 10 }).end, 210)
  assert.equal(plan(values, categories, { now: 10 }).end, 410)
  assert.deepEqual(asked, ['values', 'categories'])
  assert.equal(plan(first, first, { now: 10 }), null)
  assert.equal(plan(first, values, { now: 10, view: 'moving' }), null)
  assert.equal(asked.length, 2)
  for (const duration of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) assert.equal(createChartMotionPlanner({ duration })(first, values, { now: 0 }), null)
})

test('a running motion carries on where nothing changed and ends where the viewport did', (t) => {
  const [first, second] = project(t, [lineDefinition([[1, 10], [2, 20]]), lineDefinition([[1, 30], [2, 20]])])
  const plan = createChartMotionPlanner({ duration: 100 })
  const running = plan(first, second, { now: 0 })
  assert.equal(plan(second, second, { now: 50, running }), running)
  assert.equal(plan(second, second, { now: 100, running }), null)
  const controller = createChartController({ definition: lineDefinition([[1, 10]]) })
  t.after(() => controller.dispose())
  const narrow = { ...second, viewport: { ...second.viewport, width: second.viewport.width - 40 } }
  assert.equal(plan(second, narrow, { now: 50, running }), null)
})

test('a value that changes while a window rolls on leaves the roll on its own clock', (t) => {
  const rows = first => Array.from({ length: 5 }, (_, index) => [first + index, 40 + index])
  const [first, rolled, revised] = project(t, [lineDefinition(rows(1)), lineDefinition(rows(2)), lineDefinition(rows(2).with(-1, [6, 90]))])
  const plan = createChartMotionPlanner({ duration: 100 })
  const running = plan(first, rolled, { now: 0 })
  assert.equal(running.rolling.id, 'x')
  const next = plan(rolled, revised, { now: 40, running })
  assert.equal(next.end, 100)
  assert.equal(next.rolling.id, 'x')
  assert.equal(plan(rolled, revised, { now: 40, running, view: 'settled' }).end, 140)
})

test('the frames of one motion share their typed arrays', (t) => {
  const points = shift => ({
    coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'linear' }, { id: 'y', orientation: 'y', scale: 'linear' }] },
    layers: [{ id: 'points', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: Array.from({ length: 2_000 }, (_, id) => ({ id: id + shift, x: id, y: (id * 7 + shift) % 100 })) }],
  })
  const [first, second] = project(t, [points(0), points(3)])
  const motion = createChartMotionPlanner({ duration: 100 })(first, second, { now: 0 })
  const arrays = now => motion.at(now).batches.flatMap(batch => [batch.positions, batch.markOpacity, batch.identityIndices])
  const early = arrays(10)
  assert.ok(early.length > 0)
  arrays(60).forEach((array, index) => assert.equal(array, early[index]))
})

test('a cell passes the colors in between, and a color that rests keeps its array for the renderer', (t) => {
  const definition = values => ({
    coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'categorical' }, { id: 'y', orientation: 'y', scale: 'categorical' }] },
    layers: [{ id: 'heat', kind: 'heatmap', xAxis: 'x', yAxis: 'y', data: values.map((value, id) => ({ id, x: `c${id}`, y: 'r', value })) }],
  })
  const [first, second, third] = project(t, [definition([0, 50, 100]), definition([0, 100, 100]), definition([0, 100])])
  const motion = createChartMotionPlanner({ duration: 100, easing: progress => progress })(first, second, { now: 0 })
  const [before, after] = [first, second].map(({ batches }) => batches[0].colors)
  const colors = [0, 50, 100].map(now => motion.at(now).batches[0].colors)
  assert.deepEqual(colors[0], before)
  assert.equal(colors[2], after)
  assert.notDeepEqual(before.subarray(4, 8), after.subarray(4, 8))
  for (let channel = 0; channel < 12; channel += 1) assert.ok(Math.abs(colors[1][channel] - (before[channel] + after[channel]) / 2) <= 1, `channel ${channel}`)
  const resting = createChartMotionPlanner({ duration: 100 })(second, third, { now: 0 })
  assert.equal(resting.at(50).batches.find(batch => !batch.departing).colors, third.batches[0].colors)
})

test('points that get or lose a size crossfade, because the host alone knows how large the others are', (t) => {
  const definition = sized => ({
    coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'linear' }, { id: 'y', orientation: 'y', scale: 'linear' }] },
    layers: [{ id: 'dots', kind: 'scatter', xAxis: 'x', yAxis: 'y', ...(sized ? { size: { getValue: () => 5, maximumRadius: 18 } } : {}), data: [{ id: 'a', x: 1, y: 1 }, { id: 'b', x: 2, y: 2 }] }],
  })
  const [sized, plain] = project(t, [definition(true), definition(false)])
  for (const [previous, next] of [[sized, plain], [plain, sized]]) {
    const batches = createChartMotionPlanner({ duration: 100, easing: progress => progress })(previous, next, { now: 0 }).at(25).batches
    assert.deepEqual(batches.map(batch => [batch.departing !== undefined, batch.batchOpacity, batch.radii !== undefined]),
      [[true, 0.75, previous === sized], [false, 0.25, next === sized]])
  }
})

test('what leaves stays above what it was drawn above, also when another change interrupts it', (t) => {
  const definition = ids => ({
    coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'linear' }, { id: 'y', orientation: 'y', scale: 'linear' }] },
    layers: ids.map((id, index) => ({ id, kind: 'scatter', xAxis: 'x', yAxis: 'y', data: [{ id: `${id}-1`, x: 0, y: index }, { id: `${id}-2`, x: 9, y: 9 }] })),
  })
  const [first, second, third] = project(t, [definition(['a', 'b', 'c', 'd']), definition(['b', 'd', 'e']), definition(['d', 'e'])])
  const plan = createChartMotionPlanner({ duration: 100 })
  const order = frame => frame.batches.map(batch => `${getChartFrameLayerID(frame, batch)}${batch.departing ? '-' : ''}`).join(' ')
  const running = plan(first, second, { now: 0 })
  assert.equal(order(running.at(0)), 'a- b c- d e')
  assert.equal(order(plan(second, third, { now: 40, running }).at(40)), 'a- b- c- d e')
})

test('a chart whose series change on every frame draws a bounded number of leaving batches', (t) => {
  const definitions = Array.from({ length: 40 }, (_, step) => {
    const definition = lineDefinition([[1, 10 + step], [2, 20]])
    return { ...definition, layers: [{ ...definition.layers[0], id: `series ${step}` }] }
  })
  const plan = createChartMotionPlanner({ duration: 100 })
  let running = null
  let most = 0
  project(t, definitions).reduce((previous, next, step) => {
    running = plan(previous, next, { now: step, running })
    most = Math.max(most, running.at(step).batches.length)
    return next
  })
  assert.ok(most > 4 && most <= 9, `${most} batches`)
})

test('an unchanged picture of summed cells stays, and a changed one crossfades with the one before', (t) => {
  const heat = values => ({
    coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'linear' }, { id: 'y', orientation: 'y', scale: 'linear' }] },
    layers: [{ id: 'heat', kind: 'heatmap', projection: { kind: 'aggregate', reduction: 'mean' }, xAxis: 'x', yAxis: 'y',
      data: Array.from({ length: 60 }, (_, id) => ({ id, x: id % 12, y: Math.floor(id / 12), value: values(id) })) }],
  })
  const [first, second] = project(t, [heat(id => id), heat(id => 60 - id)])
  const plan = createChartMotionPlanner({ duration: 100, easing: progress => progress })
  const opacities = frame => frame.batches.map(batch => batch.batchOpacity ?? 1)
  const motion = plan(first, second, { now: 0 })
  assert.deepEqual([0, 25, 100].map(now => opacities(motion.at(now))), [[1, 0], [0.75, 0.25], [0, 1]])
  assert.deepEqual(opacities(plan(first, { ...second, batches: first.batches }, { now: 0 })?.at(0) ?? first), [1])
})

test('the easing decides the way and both easings run from start to end', (t) => {
  const [first, second] = project(t, [lineDefinition([[1, 10], [2, 20]]), lineDefinition([[1, 30], [2, 20]])])
  const height = frame => frame.batches[0].rectangles[3]
  const linear = createChartMotionPlanner({ duration: 100, easing: progress => progress })(first, second, { now: 0 })
  assert.ok(Math.abs(linear.at(50).progress - 0.5) < 1e-9)
  assert.equal(createChartMotionPlanner({ duration: 100 })(first, second, { now: 0 }).at(50).progress, chartEaseOut(0.5))
  assert.ok(height(linear.at(25)) < height(linear.at(75)))
  assert.equal(linear.at(-20).progress, 0)
  assert.equal(linear.at(900).progress, 1)
  for (const ease of [chartEaseOut, chartEaseInOut]) {
    assert.equal(ease(0), 0)
    assert.equal(ease(1), 1)
    for (let step = 1; step <= 20; step += 1) assert.ok(ease(step / 20) >= ease((step - 1) / 20))
  }
})
