import assert from "node:assert/strict";
import test from "node:test";
import { createRenderer, markRaw, nextTick, shallowRef } from "vue";
import ChartSelectionPreview from "../dist/components/chart/UIChartSelectionPreview.vue.js";
import { chartPointerNavigationKey } from "../dist/components/chart/chart.navigation.js";

test("drag selection follows client pixels inside a scaled and scrolled chart", async t => {
  const listeners = new Map();
  const host = {
    offsetWidth: 400, offsetHeight: 320, clientLeft: 4, clientTop: 8, scrollLeft: 20, scrollTop: 16,
    ownerDocument: { defaultView: null },
    getBoundingClientRect: () => ({ left: 100, top: 50, width: 200, height: 80 }),
    addEventListener(type, listener) { listeners.set(type, listener); },
  };
  class Canvas {
    closest() { return host; }
    matches() { return true; }
    hasPointerCapture() { return true; }
    getBoundingClientRect() { return { left: 112, top: 56, width: 160, height: 60 }; }
  }
  const originalCanvas = Object.getOwnPropertyDescriptor(globalThis, "HTMLCanvasElement");
  Object.defineProperty(globalThis, "HTMLCanvasElement", { configurable: true, value: Canvas });
  t.after(() => {
    if (originalCanvas) Object.defineProperty(globalThis, "HTMLCanvasElement", originalCanvas);
    else delete globalThis.HTMLCanvasElement;
  });

  const preview = markRaw({ parentElement: null, props: {} });
  const navigation = shallowRef(null);
  const app = createRenderer({
    createElement: () => preview,
    insert(child, parent) { child.parentElement = parent; },
    remove(child) { child.parentElement = null; },
    parentNode: child => child.parentElement,
    nextSibling: () => null,
    patchProp(node, key, _previous, value) { node.props[key] = value; },
  }).createApp(ChartSelectionPreview, {
    scope: {
      projection: {
        viewport: { width: 160, height: 60 },
        layout: {
          plot: { x: 10, y: 8, width: 130, height: 42 },
          axes: [{ axis: { id: "x", orientation: "x" } }, { axis: { id: "y", orientation: "y" } }],
        },
      },
    },
  });
  app.provide(chartPointerNavigationKey, navigation);
  app.mount(host);
  t.after(() => app.unmount());
  const canvas = new Canvas();
  const pointer = (type, clientX, clientY) =>
    listeners.get(type)({ pointerId: 1, target: canvas, button: 0, clientX, clientY });

  pointer("pointerdown", 132, 68);
  pointer("pointermove", 135, 71);
  await nextTick();
  assert.equal(preview.props.hidden, true);

  navigation.value = { mode: "select", axes: ["x", "y"] };
  pointer("pointermove", 275, 112);
  await nextTick();
  assert.equal(preview.props.hidden, false);
  assert.deepEqual(preview.props.style, { translate: "80px 80px", width: "240px", height: "152px" });

  pointer("pointercancel");
  await nextTick();
  assert.equal(preview.props.hidden, true);
});
