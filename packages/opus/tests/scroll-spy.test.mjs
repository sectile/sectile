import assert from "node:assert/strict";
import test from "node:test";
import { useScrollSpy } from "@connextable/ui";
import { createRenderer, nextTick } from "vue";

test("scroll spy progresses within each heading interval and follows clamped anchor targets", async (t) => {
  const scroller = Object.assign(new EventTarget(), { scrollTop: 0, scrollHeight: 2400, clientHeight: 400 });
  const viewport = new EventTarget();
  let frame;
  const globals = {
    window: viewport,
    document: { scrollingElement: scroller, documentElement: scroller, body: scroller },
    getComputedStyle: () => ({ scrollPaddingTop: "0", scrollMarginTop: "0" }),
    requestAnimationFrame: (callback) => { frame = callback; return 1; },
    cancelAnimationFrame: () => { frame = undefined; },
  };
  const originals = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  let app;
  t.after(() => {
    try {
      app?.unmount();
    } finally {
      for (const [key, descriptor] of originals) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else delete globalThis[key];
      }
    }
  });
  Object.assign(globalThis, globals);

  const sections = [["intro", 100], ["example", 900], ["summary", 1600], ["api", 1900]].map(([id, offset]) => ({
    id,
    element: {
      isConnected: true,
      getClientRects: () => [{}],
      getBoundingClientRect: () => ({ top: offset - scroller.scrollTop }),
    },
  }));
  let spy;
  app = createRenderer({ insert() {}, remove() {}, createComment: () => ({}) }).createApp({
    setup() {
      spy = useScrollSpy(sections);
      return () => null;
    },
  });
  app.mount({});
  await nextTick();

  function readAt(top) {
    scroller.scrollTop = top;
    viewport.dispatchEvent(new Event("scroll"));
    const callback = frame;
    frame = undefined;
    callback?.(0);
    return [spy.activeId.value, spy.sectionProgress.value];
  }

  assert.deepEqual(readAt(0), ["intro", 0]);
  assert.deepEqual(readAt(496), ["intro", 0.5]);
  assert.deepEqual(readAt(895), ["intro", 799 / 800]);
  assert.deepEqual(readAt(896), ["example", 0]);
  assert.deepEqual(readAt(1246), ["example", 0.5]);
  assert.deepEqual(readAt(895), ["intro", 799 / 800]);
  assert.deepEqual(readAt(2000), ["api", 1]);

  scroller.scrollHeight = 1900;
  viewport.dispatchEvent(new Event("resize"));
  assert.deepEqual(readAt(1500), ["api", 1]);
  spy.markTarget("summary");
  assert.deepEqual(readAt(1500), ["summary", 0.5]);
});
