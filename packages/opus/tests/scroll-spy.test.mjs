import assert from "node:assert/strict";
import test from "node:test";
import { useScrollSpy } from "@connextable/ui";
import { createRenderer, nextTick } from "vue";

test("scroll spy progresses within each heading interval and follows clamped anchor targets", async (t) => {
  const scroller = Object.assign(new EventTarget(), { scrollTop: 0, scrollHeight: 2400, clientHeight: 400 });
  const viewport = new EventTarget();
  let frame;
  globalThis.window = viewport;
  globalThis.document = { scrollingElement: scroller, documentElement: scroller, body: scroller };
  globalThis.getComputedStyle = () => ({ scrollPaddingTop: "0", scrollMarginTop: "0" });
  globalThis.requestAnimationFrame = (callback) => { frame = callback; return 1; };
  globalThis.cancelAnimationFrame = () => { frame = undefined; };

  const sections = [["intro", 100], ["example", 900], ["summary", 1600], ["api", 1900]].map(([id, offset]) => ({
    id,
    element: {
      isConnected: true,
      getClientRects: () => [{}],
      getBoundingClientRect: () => ({ top: offset - scroller.scrollTop }),
    },
  }));
  let spy;
  const app = createRenderer({ insert() {}, remove() {}, createComment: () => ({}) }).createApp({
    setup() {
      spy = useScrollSpy(sections);
      return () => null;
    },
  });
  app.mount({});
  t.after(() => app.unmount());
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
