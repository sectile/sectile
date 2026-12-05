import assert from "node:assert/strict";
import test from "node:test";
import { createChartController } from "@sectile/chart/controller";
import { projectCandlestickMarks } from "../dist/components/chart/chart-candlesticks.js";
import { alignChartTimeTicks, createChartFrameTween, easeChartProgress } from "../dist/components/chart/chart-motion.js";
import { createUIChartRenderer } from "../dist/components/chart/chart-renderer.js";

const viewport = { width: 800, height: 250 };
const startTime = Date.UTC(2026, 0, 1);
const seconds = value => startTime + value * 1_000;
const hourLabel = hour => `${hour}:00`;

function definition(kind, x, data) {
  return {
    coordinate: { kind: "cartesian", axes: [
      { id: "x", orientation: "x", field: "x", ...x },
      { id: "y", orientation: "y", field: "y", scale: "linear", domain: { kind: "numeric", minimum: 0, maximum: 100 } },
    ] },
    layers: [{ id: "readings", kind, data, xAxis: "x", yAxis: "y" }],
  };
}

function timeSeries(last, revision = 0) {
  const data = Array.from({ length: 41 }, (_, index) => {
    const id = last - 40 + index;
    return { id, x: seconds(id), y: 50 + id % 18 + (id === last ? revision : 0) };
  });
  return definition("line", {
    scale: "temporal", ticks: 6,
    domain: { kind: "temporal", minimum: seconds(last - 39), maximum: seconds(last) },
  }, data);
}

function hourlyBars(last, current = 18) {
  const data = Array.from({ length: 8 }, (_, index) => {
    const id = last - 7 + index;
    return { id, x: hourLabel(id), y: id === last ? current : 40 + id };
  });
  return definition("bar", { scale: "categorical", ticks: 8 }, data);
}

function projections(t, first, ...updates) {
  const controller = createChartController({ definition: first });
  t.after(() => controller.dispose());
  return [first, ...updates].map((next, index) => {
    if (index) assert.ok(controller.replaceDefinition(next).ok);
    const result = controller.project({ viewport });
    assert.ok(result.ok);
    return result.value;
  });
}

function axisTick(frame, value) {
  const tick = frame.layout.axes[0].ticks.find(tick => tick.value === value);
  assert.ok(tick, `Expected a tick for ${value}`);
  return tick;
}

function markX(frame, id) {
  const [batch] = frame.batches;
  const index = batch.identityIndices.findIndex(identity => frame.identities[identity] === id);
  assert.ok(index >= 0, `Expected a mark for ${id}`);
  if (batch.type === "polyline") return batch.positions[index * 2];
  return batch.rectangles[index * 4] + batch.rectangles[index * 4 + 2] / 2;
}

function barHeight(frame, id) {
  const [batch] = frame.batches;
  const index = batch.identityIndices.findIndex((identity, index) => (frame.identities[identity] ?? batch.retainedIDs?.get(index)) === id);
  assert.ok(index >= 0, `Expected a bar for ${id}`);
  return batch.rectangles[index * 4 + 3];
}

function assertAligned(first, second) {
  assert.ok(Math.abs(first - second) < 0.001, `Expected ${first} to align with ${second}`);
}

const candleLayers = { open: "open", high: "high", low: "low", close: "close" };

function candleChart(price) {
  const { coordinate } = definition("scatter", { scale: "linear", domain: { kind: "numeric", minimum: 0, maximum: 4 } }, []);
  return { coordinate, layers: Object.entries(price).map(([field, y]) => ({
    kind: "scatter", id: field, xAxis: "x", yAxis: "y",
    data: [{ id: `${field}-2`, x: 2, y }, ...(field === "close" ? [] : [{ id: `${field}-1`, x: 1, y }])],
  })) };
}

test("candles keep their four source identities and follow the animated frame", t => {
  const price = { open: 40, high: 85, low: 15, close: 70 };
  const [before, after] = projections(t, candleChart({ ...price, close: 55 }), candleChart(price));
  const { marks } = projectCandlestickMarks(after, candleLayers);
  assert.equal(marks.length, 1);
  const [candle] = marks;
  const [x, y] = after.layout.axes.map(axis => axis.scale);
  assertAligned(candle.x, x.normalize(2));
  for (const [field, value] of Object.entries(price)) {
    assertAligned(candle[field], y.normalize(value));
  }
  assert.deepEqual(new Set(candle.ids), new Set(["open-2", "high-2", "low-2", "close-2"]));

  const middle = createChartFrameTween(before, after)(0.5);
  const [moving] = projectCandlestickMarks(middle, candleLayers).marks;
  assert.ok(moving.close > candle.close && moving.close < y.normalize(55));
  assertAligned(moving.high, candle.high);
});

test("candlestick wicks follow the authored layers when their values do not enclose the body", t => {
  const price = { open: 40, high: 85, low: 65, close: 55 };
  const [frame] = projections(t, candleChart(price));
  const [candle] = projectCandlestickMarks(frame, candleLayers).marks;
  const y = frame.layout.axes[1].scale;
  assertAligned(candle.high, y.normalize(price.high));
  assertAligned(candle.low, y.normalize(price.low));
  assertAligned(candle.open, y.normalize(price.open));
  assertAligned(candle.close, y.normalize(price.close));
});

test("a rolling time window carries readable clock ticks and line points through the same edges", t => {
  const [before, after] = projections(t, timeSeries(119), timeSeries(120)).map(alignChartTimeTicks);
  const tween = createChartFrameTween(before, after);
  const first = tween(0);
  const incoming = axisTick(first, seconds(120));
  assert.ok(incoming.position > before.layout.plot.x + before.layout.plot.width);
  assertAligned(incoming.position, markX(first, 120));

  const middle = tween(0.5);
  for (const time of [90, 100, 110].map(seconds)) {
    const tick = axisTick(middle, time);
    assert.equal(tick.opacity, 1);
    assert.ok(tick.position < axisTick(before, time).position);
    assert.ok(tick.position > axisTick(after, time).position);
    assertAligned(tick.position, markX(middle, (time - startTime) / 1_000));
  }
  assert.ok(axisTick(middle, seconds(80)).position < before.layout.plot.x);
});

test("an incoming hourly label follows its bar from the right and keeps its position when interrupted", t => {
  const [before, after, revised] = projections(t, hourlyBars(17), hourlyBars(18), hourlyBars(18, 36));
  const tween = createChartFrameTween(before, after);
  const first = tween(0);
  const labelX = axisTick(first, hourLabel(18)).position;
  assert.ok(labelX > before.layout.plot.x + before.layout.plot.width);
  assertAligned(labelX, markX(first, 18));
  const middle = tween(0.65);
  const current = axisTick(middle, hourLabel(18)).position;
  const height = barHeight(middle, 18);
  assertAligned(current, markX(middle, 18));
  assert.ok(axisTick(middle, hourLabel(10)).position < axisTick(before, hourLabel(10)).position);

  const retarget = createChartFrameTween(middle, revised);
  const resumed = retarget(0);
  assertAligned(axisTick(resumed, hourLabel(18)).position, current);
  assertAligned(markX(resumed, 18), current);
  assertAligned(barHeight(resumed, 18), height);
  assertAligned(axisTick(retarget(1), hourLabel(18)).position, axisTick(revised, hourLabel(18)).position);
});

test("categorical bars ease into and out of changes in height", t => {
  const [before, accumulated, advanced] = projections(t, hourlyBars(17), hourlyBars(17, 36), hourlyBars(18));
  const accumulate = createChartFrameTween(before, accumulated);
  const advance = createChartFrameTween(accumulated, advanced);
  const times = [0, 0.1, 0.2, 0.9, 1].map(easeChartProgress);
  const changes = [
    { name: "accumulating bar", samples: times.map(progress => barHeight(accumulate(progress), 17)),
      from: barHeight(before, 17), to: barHeight(accumulated, 17) },
    { name: "incoming bar", samples: times.map(progress => barHeight(advance(progress), 18)),
      from: 0, to: barHeight(advanced, 18) },
    { name: "departing bar", samples: times.map(progress => -barHeight(advance(progress), 10)),
      from: -barHeight(accumulated, 10), to: 0 },
  ];
  for (const { name, samples, from, to } of changes) {
    const [start, first, second, late, finish] = samples;
    assertAligned(start, from);
    assertAligned(finish, to);
    assert.ok(start < first && second < late && late < finish, name);
    assert.ok(first - start < second - first, `${name} accelerates from the start`);
    assert.ok(finish - late < second - first, `${name} slows toward its destination`);
  }
});

test("continuous heatmap playback releases cells and ticks once they leave the plot", t => {
  const columns = 12;
  const regions = ["a", "b", "c", "d", "e"];
  const updates = Array.from({ length: 100 }, (_, first) => {
    const data = Array.from({ length: columns }, (_, offset) => first + offset)
      .flatMap(column => regions.map(region => ({ id: `${column}-${region}`, x: `minute-${column}`, y: region, count: column % 20 })));
    return {
      coordinate: { kind: "cartesian", axes: [
        { id: "x", orientation: "x", field: "x", scale: "categorical", ticks: columns },
        { id: "y", orientation: "y", field: "y", scale: "categorical" },
      ] },
      layers: [{ id: "readings", kind: "heatmap", data, xAxis: "x", yAxis: "y", valueField: "count" }],
    };
  });
  let [shown, ...targets] = projections(t, ...updates);
  for (const target of targets) {
    shown = createChartFrameTween(shown, target, false, "x")(0.8);
    assert.ok(shown.batches[0].identityIndices.length <= (columns + 2) * regions.length);
    assert.ok(shown.layout.axes[0].ticks.length <= columns + 2);
  }
});

function canvasRenderer(t, { observe = false } = {}) {
  const labels = new Map();
  const lineVertices = [];
  const frames = new Map();
  const preference = { matches: false };
  let time = 0;
  let requests = 0;
  let paints = 0;
  let notify;
  const noop = () => {};
  const context = {
    arc: noop, beginPath: noop, clip: noop, moveTo: noop, rect: noop, restore: noop, fill: noop,
    save: noop, setLineDash: noop, setTransform: noop, stroke: noop,
    clearRect() { paints++; labels.clear(); lineVertices.length = 0; },
    fillText(label, x) { labels.set(label, x); },
    measureText(text) { return { width: text.length * 6 }; },
    lineTo(x, y) { if (this.lineWidth === 2.5) lineVertices.push([x, y]); },
  };
  const view = {
    performance: { now: () => time },
    matchMedia: () => preference,
    requestAnimationFrame(callback) { frames.set(++requests, callback); return requests; },
    cancelAnimationFrame(id) { frames.delete(id); },
    IntersectionObserver: observe ? class {
      constructor(callback) { notify = callback; }
      observe() {}
      disconnect() { notify = undefined; }
    } : undefined,
  };
  const canvas = {
    ...viewport, ownerDocument: { defaultView: view }, addEventListener: noop, removeEventListener: noop,
    closest: () => null, getContext: () => context,
  };
  const globals = {
    Path2D: class { rect() {} },
    getComputedStyle: () => ({ fontSize: "12px", fontFamily: "sans-serif", getPropertyValue: () => "220ms" }),
  };
  for (const [name, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  const renderer = createUIChartRenderer(() => canvas, () => false, () => undefined, () => undefined,
    () => true, () => "auto", () => undefined);
  t.after(() => renderer.disconnect());
  return {
    renderer, labels, lineVertices, preference,
    get requests() { return requests; },
    get paints() { return paints; },
    get pendingFrames() { return frames.size; },
    setTime(now) { time = now; },
    frame(now) {
      time = now;
      const callbacks = [...frames.values()];
      frames.clear();
      for (const callback of callbacks) callback(now);
    },
    setVisible(isIntersecting) { notify?.([{ target: canvas, isIntersecting }]); },
  };
}

test("a value revision during a rolling window preserves its frame and scroll deadline", t => {
  const [before, after, revised] = projections(t, timeSeries(119), timeSeries(120), timeSeries(120, 8))
    .map(alignChartTimeTicks);
  const canvas = canvasRenderer(t);
  canvas.renderer.render(before);
  canvas.renderer.render(after);
  canvas.frame(100);
  canvas.setTime(125);
  const requests = canvas.requests;
  canvas.renderer.render(revised);
  assert.equal(canvas.requests, requests);

  canvas.frame(150);
  const from = axisTick(before, seconds(100)).position;
  const to = axisTick(after, seconds(100)).position;
  assertAligned(canvas.labels.get("00:01:40"), to + (from - to) * (1 - 150 / 220) ** 2);
  canvas.frame(220);
  assertAligned(canvas.labels.get("00:01:40"), to);
  assert.equal(canvas.pendingFrames, 0);
});

test("offscreen charts defer painting and use the latest projection for bitmap reads and reentry", t => {
  const [before, after, revised] = projections(t, timeSeries(119), timeSeries(120), timeSeries(121)).map(alignChartTimeTicks);
  const canvas = canvasRenderer(t, { observe: true });
  canvas.renderer.render(before);
  canvas.renderer.render(after);
  assert.equal(canvas.paints, 0);
  assert.equal(canvas.pendingFrames, 0);
  canvas.renderer.paintPending();
  assert.equal(canvas.paints, 1);
  assertAligned(canvas.labels.get("00:01:40"), axisTick(after, seconds(100)).position);
  canvas.setVisible(true);
  assert.equal(canvas.paints, 1);

  canvas.renderer.render(revised);
  assert.equal(canvas.pendingFrames, 1);
  canvas.setVisible(false);
  assert.equal(canvas.pendingFrames, 0);
  canvas.renderer.render(before);
  assert.equal(canvas.paints, 1);
  canvas.setVisible(true);
  assert.equal(canvas.paints, 2);
  assertAligned(canvas.labels.get("00:01:40"), axisTick(before, seconds(100)).position);

  canvas.preference.matches = true;
  canvas.renderer.render(after);
  assert.equal(canvas.pendingFrames, 0);
  assertAligned(canvas.labels.get("00:01:40"), axisTick(after, seconds(100)).position);
});

test("line painting keeps boundary crossings and skips segments outside the plot", t => {
  const [projection] = projections(t, timeSeries(119));
  const { x, y, width } = projection.layout.plot;
  const [batch] = projection.batches;
  const row = y + 20;
  const positions = Float32Array.of(x - 30, row, x - 15, row, x + 20, row, x + width + 15, row, x + width + 30, row);
  const canvas = canvasRenderer(t);
  canvas.renderer.render({ ...projection, batches: [{ ...batch, positions, offsets: Uint32Array.of(0, 5) }] });
  assert.deepEqual(canvas.lineVertices, [[x + 20, row], [x + width + 15, row]]);
});
