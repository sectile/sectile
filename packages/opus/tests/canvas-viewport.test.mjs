import assert from "node:assert/strict";
import test from "node:test";
import { createRenderer, nextTick, reactive, shallowRef } from "vue";
import { useCanvasViewportView } from "../dist/components/canvas/canvas-viewport-view.js";

class GestureSurface extends EventTarget {
  nodeType = 1;
  namespaceURI = "http://www.w3.org/1999/xhtml";
  isConnected = true;
  clientWidth = 400;
  clientHeight = 300;
  ownerDocument = Object.assign(new EventTarget(), {
    defaultView: Object.assign(new EventTarget(), {
      getComputedStyle: () => ({
        width: "400px", height: "300px",
        paddingTop: "0px", paddingRight: "0px", paddingBottom: "0px", paddingLeft: "0px",
        borderTopWidth: "0px", borderRightWidth: "0px", borderBottomWidth: "0px", borderLeftWidth: "0px",
      }),
    }),
  });

  getClientRects() { return [this.getBoundingClientRect()]; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 400, height: 300 }; }
  getRootNode() { return this.ownerDocument; }
  matches() { return false; }
  focus() {}
  setPointerCapture() {}
  releasePointerCapture() {}

  pointer(type, pointerId, clientX, clientY) {
    const event = Object.assign(new Event(type, { cancelable: true }), {
      pointerId, pointerType: "touch", button: 0, isPrimary: pointerId === 1, clientX, clientY,
    });
    this.dispatchEvent(event);
  }
}

test("a canvas pinch zooms around its moving midpoint and clears on capture loss", async t => {
  const surface = new GestureSurface();
  const area = shallowRef(null);
  const props = reactive({ width: 200, height: 100, interactive: true, pixelsPerUnit: 1 });
  const view = shallowRef({ x: 0, y: 0, zoom: 100 });
  let viewport;
  const app = createRenderer({ insert() {}, remove() {}, createComment: () => ({}) }).createApp({
    setup() {
      viewport = useCanvasViewportView(area, props, view);
      return () => null;
    },
  });
  app.mount({});
  t.after(() => app.unmount());
  area.value = surface;
  await nextTick();

  surface.pointer("pointerdown", 1, 150, 140);
  surface.pointer("pointerdown", 2, 250, 140);
  surface.pointer("pointermove", 2, 300, 140);
  assert.deepEqual(view.value, { x: 25, y: 5, zoom: 150 });
  assert.deepEqual(viewport.origin.value, { x: 75, y: 80 });
  assert.equal(viewport.panning.value, true);

  surface.pointer("lostpointercapture", 1, 150, 140);
  surface.pointer("pointermove", 2, 310, 150);
  assert.equal(viewport.panning.value, false);
  assert.deepEqual(view.value, { x: 25, y: 5, zoom: 150 });

  props.interactive = false;
  await nextTick();
  assert.deepEqual(viewport.origin.value, { x: 75, y: 80 });
  viewport.zoomBy(-1000);
  assert.equal(view.value.zoom, 25);
});
