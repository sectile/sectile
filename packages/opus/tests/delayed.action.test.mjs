import assert from "node:assert/strict";
import test from "node:test";
import { effectScope } from "vue";
import { useDelayedAction } from "../dist/utils/delayed.action.js";

test("a hover action can be superseded, canceled or disposed before its timer runs", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const scope = effectScope();
  t.after(() => scope.stop());
  const { schedule, cancel } = scope.run(useDelayedAction);
  const delivered = [];
  const later = (name, delay) => schedule(() => delivered.push(name), delay);

  later("obsolete", 140);
  t.mock.timers.tick(100);
  later("replacement", 140);
  t.mock.timers.tick(139);
  assert.deepEqual(delivered, []);
  t.mock.timers.tick(1);
  assert.deepEqual(delivered, ["replacement"]);

  later("stale close", 180);
  later("switch", 0);
  assert.deepEqual(delivered, ["replacement", "switch"]);
  later("canceled", 180);
  cancel();
  t.mock.timers.tick(180);
  later("disposed", 140);
  scope.stop();
  later("after disposal", 0);
  t.mock.timers.tick(180);
  assert.deepEqual(delivered, ["replacement", "switch"]);
});
