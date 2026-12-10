import assert from "node:assert/strict";
import test from "node:test";
import { createRenderer } from "vue";
import { useLightboxTransition } from "../dist/components/lightbox/lightbox.item-transition.js";
import { prefersReducedMotion } from "../dist/utils/reduced.motion.js";

test("lightbox commits a pending change when the document enables reduced motion", async t => {
  const motion = Object.assign(new EventTarget(), { matches: false });
  let queryCount = 0;
  let update;
  let commits = 0;
  let skips = 0;
  const { promise: finished, resolve: finish } = Promise.withResolvers();
  const document = {
    defaultView: { matchMedia: () => { queryCount++; return motion; } },
    documentElement: { dataset: {} },
    startViewTransition(callback) {
      update = callback;
      return {
        ready: Promise.resolve(),
        finished,
        skipTransition() { skips++; finish(); },
      };
    },
  };
  const media = { ownerDocument: document, style: { viewTransitionName: "original" } };
  let transition;
  const app = createRenderer({ insert() {}, remove() {}, createComment: () => ({}) }).createApp({
    setup() {
      transition = useLightboxTransition(() => true);
      return () => null;
    },
  });
  app.mount({});
  t.after(() => app.unmount());

  assert.equal(prefersReducedMotion(document), false);
  transition.start("open", () => { commits++; }, { media }, () => ({}));
  assert.equal(transition.isRunning(), true);
  assert.equal(queryCount, 1);

  motion.matches = true;
  motion.dispatchEvent(new Event("change"));
  await update();
  assert.equal(skips, 1);
  assert.equal(commits, 1);
  assert.equal(transition.isRunning(), false);
  assert.equal(media.style.viewTransitionName, "original");
});
