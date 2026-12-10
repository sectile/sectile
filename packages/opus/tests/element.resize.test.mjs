import assert from "node:assert/strict";
import test from "node:test";
import { createResizeTargets } from "../dist/utils/element.resize.js";

test("resize observation replaces removed targets and keeps existing subscriptions", () => {
  const observers = [];
  const calls = [];
  class Resize {
    constructor(callback) {
      this.callback = callback;
      observers.push(this);
    }
    observe(target, options) { calls.push(["observe", target.id, options.box]); }
    unobserve(target) { calls.push(["unobserve", target.id]); }
    disconnect() { calls.push(["disconnect"]); }
    notify(...targets) {
      this.callback(targets.map(target => ({ target })), this);
    }
  }

  const document = { defaultView: { ResizeObserver: Resize } };
  const first = { id: "first", ownerDocument: document };
  const kept = { id: "kept", ownerDocument: document };
  const last = { id: "last", ownerDocument: document };
  let measurements = 0;
  const resize = createResizeTargets(() => { measurements++; }, { box: "border-box" });

  resize.setTargets([first, kept, first]);
  const [observer] = observers;
  resize.setTargets([kept, last]);
  assert.equal(observers.length, 1);
  assert.deepEqual(calls, [
    ["observe", "first", "border-box"], ["observe", "kept", "border-box"],
    ["unobserve", "first"], ["observe", "last", "border-box"],
  ]);

  observer.notify(first);
  assert.equal(measurements, 0);
  observer.notify(kept, last);
  assert.equal(measurements, 1);

  resize.disconnect();
  assert.deepEqual(calls.at(-1), ["disconnect"]);
  observer.notify(kept);
  assert.equal(measurements, 1);
});
