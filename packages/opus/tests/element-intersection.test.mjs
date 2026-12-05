import assert from "node:assert/strict";
import test from "node:test";
import { observeElementIntersection } from "../dist/utils/element-intersection.js";

function intersectionEnvironment() {
  const observers = [];
  const document = { defaultView: { IntersectionObserver: class {
    targets = new Set();
    constructor(deliver, options) {
      this.deliver = deliver;
      this.options = options;
      observers.push(this);
    }
    observe(target) { this.targets.add(target); }
    unobserve(target) { this.targets.delete(target); }
    disconnect() { this.targets.clear(); }
  } } };
  return { observers, target: () => ({ ownerDocument: document }) };
}

test("default intersection observations share a document observer and clean up each target", () => {
  const environment = intersectionEnvironment();
  const first = environment.target();
  const second = environment.target();
  const entries = [];
  const stopFirst = observeElementIntersection(first, batch => entries.push(batch));
  const stopSecond = observeElementIntersection(second, batch => entries.push(batch));
  assert.equal(environment.observers.length, 1);
  const [observer] = environment.observers;
  assert.deepEqual(observer.targets, new Set([first, second]));

  const entering = { target: first, isIntersecting: true };
  const leaving = { target: first, isIntersecting: false };
  const secondEntering = { target: second, isIntersecting: true };
  observer.deliver([entering, secondEntering, leaving]);
  assert.deepEqual(entries, [[entering, leaving], [secondEntering]]);

  stopFirst();
  assert.deepEqual(observer.targets, new Set([second]));
  observer.deliver([entering]);
  assert.equal(entries.length, 2);
  stopSecond();
  assert.equal(observer.targets.size, 0);
});

test("a new registration for the same target receives its own initial entry", () => {
  const environment = intersectionEnvironment();
  const target = environment.target();
  const entries = [];
  const stop = observeElementIntersection(target, batch => entries.push(batch));
  const stopOther = observeElementIntersection(environment.target(), () => {});
  const [original] = environment.observers;
  stop();

  const stopReplacement = observeElementIntersection(target, batch => entries.push(batch));
  const replacement = environment.observers.find(observer => observer.targets.has(target));
  assert.ok(replacement && replacement !== original);
  original.deliver([{ target, isIntersecting: true }]);
  assert.deepEqual(entries, []);
  const initial = { target, isIntersecting: false };
  replacement.deliver([initial]);
  assert.deepEqual(entries, [[initial]]);
  stopReplacement();
  stopOther();
});

test("custom intersection options and missing browser support are handled per target", () => {
  const environment = intersectionEnvironment();
  const target = environment.target();
  const root = environment.target();
  const options = { root, threshold: 0.5, rootMargin: "20px" };
  const stop = observeElementIntersection(target, () => {}, options);
  assert.deepEqual(environment.observers[0].options, options);
  stop();
  assert.equal(observeElementIntersection({ ownerDocument: { defaultView: null } }, () => assert.fail()), undefined);
});
