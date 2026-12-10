import assert from "node:assert/strict";
import test from "node:test";
import { useScrollSpy } from "@connextable/ui";
import { createRenderer, nextTick } from "vue";

test("scroll spy progresses within each heading interval and follows clamped anchor targets", t => assertScrollSpy(t));
test("scroll spy tracks the same heading intervals inside a scaled scrollport", t => assertScrollSpy(t, 0.5));

async function assertScrollSpy(t, scale) {
  const origin = scale ? 50 + 4 * scale : 0;
  const scroller = Object.assign(new EventTarget(), {
    scrollTop: 0, scrollHeight: 2400, clientHeight: 400, clientTop: 4, clientLeft: 4,
    offsetWidth: 240, offsetHeight: 408,
    getBoundingClientRect: () => ({ left: 0, top: 50, width: 240 * scale, height: 408 * scale }),
    scrollTo({ top }) { this.scrollTop = top; },
  });
  const viewport = new EventTarget();
  const root = scale ? scroller : undefined;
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
      getBoundingClientRect: () => ({ top: origin + (offset - scroller.scrollTop) * (scale ?? 1) }),
    },
  }));
  let spy;
  app = createRenderer({ insert() {}, remove() {}, createComment: () => ({}) }).createApp({
    setup() {
      spy = useScrollSpy(sections, { root });
      return () => null;
    },
  });
  app.mount({});
  await nextTick();

  function readAt(top) {
    scroller.scrollTop = top;
    (root ?? viewport).dispatchEvent(new Event("scroll"));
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
  assert.equal(spy.scrollToSection("example"), true);
  assert.equal(scroller.scrollTop, 900);
}
