import assert from "node:assert/strict";
import test from "node:test";
import { useScrollArea } from "@connextable/ui";
import { effectScope } from "vue";

test("scrolling to a descendant uses layout pixels in scaled and RTL scrollports", t => {
  const calls = [];
  const motion = { matches: false };
  const document = { defaultView: { matchMedia: () => motion } };
  let direction = "ltr";
  const scroller = Object.assign(new EventTarget(), {
    ownerDocument: document, offsetWidth: 220, offsetHeight: 120,
    clientWidth: 200, clientHeight: 100, clientLeft: 4, clientTop: 8,
    scrollWidth: 400, scrollHeight: 300, scrollLeft: 12, scrollTop: 80,
    getBoundingClientRect: () => ({ left: 40, top: 15, width: 110, height: 30 }),
    scrollTo(options) { calls.push(options); },
  });
  const target = {
    getBoundingClientRect: () => ({ left: 147, top: 42, width: 15, height: 5 }),
    getClientRects: () => [{}],
  };
  scroller.contains = node => node === target;

  class Observer {
    observe() {}
    disconnect() {}
  }
  const globals = { ResizeObserver: Observer, MutationObserver: Observer, getComputedStyle: () => ({ direction }) };
  const descriptors = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const scope = effectScope();
  t.after(() => {
    scope.stop();
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  Object.assign(globalThis, globals);
  const scroll = scope.run(() => useScrollArea(scroller));

  scroll.scrollToElement(target, { behavior: "smooth" });
  assert.deepEqual(calls[0], { left: 52, top: 100, behavior: "smooth" });

  direction = "rtl";
  scroller.scrollLeft = -100;
  motion.matches = true;
  scroll.scrollToElement(target, { axis: "horizontal", behavior: "smooth" });
  assert.deepEqual(calls[1], { left: -60, top: 80, behavior: "instant" });
});
