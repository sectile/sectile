import assert from "node:assert/strict";
import test from "node:test";
import { effectScope, shallowRef } from "vue";
import { placeChartTooltipHorizontally, useChartTooltipHoverKey } from "../dist/components/chart/chart-tooltip.js";

const bounds = { start: 8, end: 392, gap: 8 };

test("a chart tooltip keeps its side as its content changes near the canvas edge", () => {
  const wide = placeChartTooltipHorizontally(300, 100, bounds, "right");
  const narrow = placeChartTooltipHorizontally(300, 76, bounds, wide.side);
  const wider = placeChartTooltipHorizontally(300, 104, bounds, narrow.side);
  const oppositeEdge = placeChartTooltipHorizontally(42, 104, bounds, wider.side);

  assert.deepEqual(wide, { side: "left", x: 192 });
  assert.deepEqual(narrow, { side: "left", x: 216 });
  assert.deepEqual(wider, { side: "left", x: 188 });
  assert.deepEqual(oppositeEdge, { side: "right", x: 50 });
});

test("a chart tooltip stays inside the canvas when neither side can fit its full width", () => {
  assert.deepEqual(placeChartTooltipHorizontally(200, 320, bounds, "left"), { side: "left", x: 8 });
  assert.deepEqual(placeChartTooltipHorizontally(200, 320, bounds, "right"), { side: "right", x: 72 });
});

test("a passing hit on an overlapping chart mark keeps the presented tooltip target", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const scope = effectScope();
  t.after(() => scope.stop());
  const hit = shallowRef("line");
  const presented = scope.run(() => useChartTooltipHoverKey(hit, () => true));

  hit.value = "bar";
  t.mock.timers.tick(16);
  assert.equal(presented.value, "line");
  hit.value = "line";
  t.mock.timers.tick(32);
  assert.equal(presented.value, "line");
});

test("chart tooltip pointer retargeting follows continuous movement and yields to keyboard focus", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const scope = effectScope();
  t.after(() => scope.stop());
  const hit = shallowRef();
  const pointer = shallowRef(true);
  const presented = scope.run(() => useChartTooltipHoverKey(hit, () => pointer.value));

  hit.value = "first";
  assert.equal(presented.value, "first");
  hit.value = "second";
  t.mock.timers.tick(16);
  hit.value = "third";
  t.mock.timers.tick(16);
  assert.equal(presented.value, "third");

  hit.value = "fourth";
  pointer.value = false;
  assert.equal(presented.value, "fourth");
  pointer.value = true;
  hit.value = "fifth";
  hit.value = undefined;
  t.mock.timers.tick(32);
  assert.equal(presented.value, undefined);
});
