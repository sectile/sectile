import assert from "node:assert/strict";
import test from "node:test";
import { createSSRApp, effectScope, h, watch } from "vue";
import { Drawer, DrawerTrigger, Sheet, SheetTrigger, useOverlay } from "@connextable/ui";
import { renderToString } from "vue/server-renderer";
import { overlayRuntime } from "../dist/components/catalog/overlay-controller.js";

test("a nested Sheet cannot adopt a Drawer trigger from an enclosing Drawer", async () => {
  function render(trigger) {
    return renderToString(createSSRApp({
      render: () => h(Drawer, null, {
        default: () => h(Sheet, null, { default: () => h(trigger, null, () => "Open panel") }),
      }),
    }));
  }
  assert.match(await render(SheetTrigger), /Open panel/);
  await assert.rejects(render(DrawerTrigger), /requires its Drawer provider instance/);
});

test("requests coalesce by key, replace only preparation, and retain data until exit", async () => {
  const loads = [];
  const controller = useOverlay({
    key: input => input.id,
    load: (input, { signal }) => new Promise(resolve => loads.push({ input, signal, resolve })),
  });
  const runtime = controller[overlayRuntime];
  const port = { available: () => true, presented: () => true };
  const detach = runtime.attach(port);
  const sourceA = { id: Symbol("first") };
  const sourceB = { id: Symbol("second") };

  const first = controller.requestOpen({ id: "A" });
  const latest = controller.requestOpen({ id: "B" }, sourceA);
  assert.equal(controller.requestOpen({ id: "B" }, sourceB), latest);
  assert.equal(loads.length, 2);
  assert.equal(loads[0].signal.aborted, true);
  assert.deepEqual(await first, { status: "canceled" });
  assert.equal(controller.open.value, false);
  assert.equal(runtime.feedback.value.source, sourceA);
  loads[0].resolve("outdated");
  loads[1].resolve("prepared");
  assert.deepEqual(await latest, { status: "accepted", data: "prepared" });
  assert.deepEqual(runtime.view.value, { open: true, ready: true, data: "prepared", source: sourceA });
  assert.deepEqual(await controller.requestOpen({ id: "A" }), { status: "busy" });

  const closing = controller.close();
  assert.equal(controller.close(), closing);
  assert.equal(runtime.view.value.data, "prepared");
  assert.deepEqual(await controller.requestOpen({ id: "B" }), { status: "busy" });
  runtime.afterClose(port);
  await closing;
  assert.equal(runtime.view.value.ready, false);
  detach();
});

test("a synchronous close at commit and a disappearing display cancel the request", async () => {
  const owner = effectScope();
  let available = true;
  let resolve;
  const controller = owner.run(() => useOverlay({ load: () => new Promise(ready => { resolve = ready; }) }));
  const runtime = controller[overlayRuntime];
  const port = { available: () => available, presented: () => false };
  assert.deepEqual(await controller.requestOpen(), { status: "unavailable" });
  runtime.attach(port);
  const stop = watch(controller.open, open => { if (open) void controller.close(); }, { flush: "sync" });
  const interrupted = controller.requestOpen();
  resolve(undefined);
  assert.deepEqual(await interrupted, { status: "canceled" });
  assert.equal(runtime.view.value.ready, false);
  stop();

  const removed = controller.requestOpen();
  available = false;
  runtime.availabilityChanged(port);
  resolve("too late");
  assert.deepEqual(await removed, { status: "canceled" });
  assert.equal(controller.pending.value, false);
  owner.stop();
});

test("an input error subscriber can start a new request without losing its pending feedback", async () => {
  const error = new Error("invalid key");
  let resolve;
  const controller = useOverlay({
    key(input) { if (input === "invalid") throw error; return input; },
    load: () => new Promise(ready => { resolve = ready; }),
  });
  const detach = controller[overlayRuntime].attach({ available: () => true, presented: () => false });
  let replacement;
  const stop = watch(controller.error, cause => {
    if (cause) replacement = controller.requestOpen("valid");
  }, { flush: "sync" });

  assert.deepEqual(await controller.requestOpen("invalid"), { status: "failed", error });
  assert.ok(replacement);
  assert.equal(controller.pending.value, true);
  assert.equal(controller.error.value, undefined);
  resolve("prepared");
  assert.deepEqual(await replacement, { status: "accepted", data: "prepared" });
  stop();
  detach();
});

test("disposing the overlay while resolving a key prevents the load", async () => {
  const scope = effectScope();
  let loads = 0;
  const controller = scope.run(() => useOverlay({
    load: () => { loads++; },
    key(input) { scope.stop(); return input; },
  }));
  controller[overlayRuntime].attach({ available: () => true, presented: () => false });

  assert.deepEqual(await controller.requestOpen("query"), { status: "canceled" });
  assert.equal(loads, 0);
  assert.equal(controller.pending.value, false);
});
