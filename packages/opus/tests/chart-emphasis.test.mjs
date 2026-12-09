import assert from "node:assert/strict";
import test from "node:test";
import { createChartSeriesRecede } from "../dist/components/chart/chart-emphasis.js";

test("other series recede while one is in focus and return when focus clears", () => {
  const recede = createChartSeriesRecede();
  const series = ["desktop", "mobile"];

  assert.equal(recede.set("desktop", series, 0, true), true);
  assert.equal(recede.set("desktop", series, 10, true), false);
  const halfway = recede.level("mobile", 80);
  assert.ok(halfway > 0 && halfway < 1);
  assert.equal(recede.running(80), true);
  assert.equal(recede.level("desktop", 200), 0);
  assert.ok(Math.abs(recede.opacity("mobile", 200) - 0.2) < 1e-9);
  assert.equal(recede.running(200), false);

  recede.set(undefined, series, 300, true);
  assert.equal(recede.level("mobile", 300), 1);
  assert.equal(recede.level("mobile", 500), 0);
});

test("a focus change during a fade continues from the current level", () => {
  const recede = createChartSeriesRecede();
  const series = ["desktop", "mobile"];
  recede.set("desktop", series, 0, true);
  const before = recede.level("mobile", 80);
  recede.set("mobile", series, 80, true);
  assert.equal(recede.level("mobile", 80), before);
  assert.equal(recede.level("mobile", 400), 0);
  assert.equal(recede.level("desktop", 400), 1);
});

test("without motion the focus applies at once", () => {
  const recede = createChartSeriesRecede();
  recede.set("desktop", ["desktop", "mobile"], 0, false);
  assert.equal(recede.level("mobile", 0), 1);
  assert.equal(recede.running(0), false);
});
