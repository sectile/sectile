import assert from "node:assert/strict";
import test from "node:test";
import { createSSRApp, effectScope, h, watch } from "vue";
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger, Sheet, SheetContent, SheetTitle, SheetTrigger, useOverlay } from "@connextable/ui";
import { renderToString } from "vue/server-renderer";
import { overlayRuntime } from "../dist/components/overlay/overlay.controller.js";
import { renderedElements } from "./rendered.markup.mjs";

test("a nested Sheet owns its parts and renders its own layout", async () => {
  const warnings = [];
  function renderApp(app) {
    app.config.warnHandler = message => warnings.push(message);
    return renderToString(app);
  }
  function render(trigger) {
    return renderApp(createSSRApp({
      render: () => h(Drawer, { open: true }, () => h(DrawerContent, null, () => [
        h(DrawerTitle, null, () => "Outer panel"),
        h(Sheet, { open: true }, () => [
          h(trigger, null, () => "Open sheet"),
          h(SheetContent, { size: "sm", block: true }, () => h(SheetTitle, null, () => "Inner sheet")),
        ]),
      ])),
    }));
  }
  const html = await render(SheetTrigger);
  const elements = renderedElements(html);
  const outer = elements.find(({ attrs }) => attrs.get("class")?.split(" ").includes("ui-drawer-panel"));
  const inner = elements.find(({ attrs }) => attrs.get("class")?.split(" ").includes("ui-sheet-panel"));
  assert.ok(outer && inner);
  assert.equal(inner.attrs.get("data-size"), "sm");
  assert.equal(inner.attrs.get("data-block"), "true");
  assert.match(html, /Open sheet/);
  assert.match(html, /Inner sheet/);
  assert.deepEqual(warnings, []);
  await assert.rejects(render(DrawerTrigger), /requires its Drawer provider instance/);
  await assert.rejects(renderApp(createSSRApp({ render: () => h(DrawerTrigger) })), /requires its Drawer provider instance/);
  assert.ok(warnings.length > 0);
  assert.ok(warnings.every(message => message.startsWith("Unhandled error during execution of setup function")));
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
