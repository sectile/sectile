import assert from "node:assert/strict";
import test from "node:test";
import { createUIAsyncAction, createUIConfirmAction, UICopyToClipboard } from "@connextable/ui";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";

test("async actions skip an already canceled request and reject a late result", async () => {
  const controller = new AbortController();
  let release;
  let executions = 0;
  const action = createUIAsyncAction(({ requestID }) => {
    executions++;
    return new Promise(resolve => { release = () => resolve(requestID); });
  });
  const request = { signal: controller.signal, requestID: "export" };
  const pending = action(request);
  controller.abort();
  release();
  await assert.rejects(pending, { name: "AbortError" });
  await assert.rejects(action(request), { name: "AbortError" });
  assert.equal(executions, 1);
});

test("the copy slot reads the current text and reports when no value is available", async () => {
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  const writes = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { async writeText(value) { writes.push(value); } },
  });
  try {
    let current = "first";
    let copy;
    await renderToString(createSSRApp({
      render: () => h(UICopyToClipboard, { value: () => current, copiedDuration: 0 }, {
        default: (state) => { copy = state.copy; },
      }),
    }));
    assert.equal(await copy(), true);
    current = "second";
    assert.equal(await copy(), true);
    current = null;
    assert.equal(await copy(), false);
    assert.deepEqual(writes, ["first", "second"]);
  } finally {
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else delete navigator.clipboard;
  }
});

test("confirmed actions run only for accepted requests", async () => {
  const seen = [];
  const action = createUIConfirmAction(
    row => ({ title: "Delete draft?", description: row }),
    row => { seen.push(row); },
  );
  assert.equal(await action(async () => false, "first"), false);
  assert.equal(await action(async request => request.description === "second", "second"), true);
  assert.deepEqual(seen, ["second"]);
});
