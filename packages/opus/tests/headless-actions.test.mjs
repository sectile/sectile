import assert from "node:assert/strict";
import test from "node:test";
import { CopyToClipboard, createConfirmAction, startAsyncWork, useActionBinding, useAsyncAction } from "@connextable/ui";
import { createSSRApp, effectScope, h, ref, watch } from "vue";
import { renderToString } from "vue/server-renderer";

test("async work starts independently and observes cancellation before a late rejection", async () => {
  const controller = new AbortController();
  const executions = new Map();
  const work = (id, { signal }) => new Promise((resolve, reject) => {
    executions.set(id, { resolve, reject, signal });
  });
  const first = startAsyncWork({ work, input: "first", signal: controller.signal });
  const second = startAsyncWork({ work, input: "second" });
  controller.abort("replaced");
  assert.deepEqual(await first.outcome, { status: "canceled", reason: "replaced" });
  assert.equal(executions.get("first").signal.aborted, true);
  assert.equal(executions.get("second").signal.aborted, false);
  executions.get("first").reject(new Error("late rejection"));
  executions.get("second").resolve(undefined);
  assert.deepEqual(await second.outcome, { status: "succeeded", result: undefined });
  const skipped = startAsyncWork({ work, input: "skipped", signal: controller.signal });
  assert.deepEqual(await skipped.outcome, { status: "canceled", reason: "replaced" });
  assert.equal(executions.has("skipped"), false);
});

test("synchronous work starts immediately and settles at the observation boundary", async () => {
  const failure = new DOMException("request rejected", "AbortError");
  const failed = startAsyncWork({ work: () => { throw failure; }, input: undefined });
  assert.deepEqual(await failed.outcome, { status: "failed", error: failure });
  const canceled = startAsyncWork({ work: () => { throw failure; }, input: undefined });
  canceled.cancel("before observation");
  assert.deepEqual(await canceled.outcome, { status: "canceled", reason: "before observation" });
});

test("a synchronous state subscriber can cancel the reservation before work starts", async () => {
  const scope = effectScope();
  const inputs = [];
  let second;
  const action = scope.run(() => {
    const action = useAsyncAction(input => {
      inputs.push(input);
      return input;
    });
    watch(action.state, state => {
      if (state.status === "pending" && !second) {
        action.cancel("replaced");
        second = true;
        second = action.run("new");
      }
    }, { flush: "sync" });
    return action;
  });
  assert.deepEqual(await action.run("old"), { status: "canceled", reason: "replaced" });
  assert.deepEqual(await second, { status: "succeeded", result: "new" });
  assert.deepEqual(inputs, ["new"]);
  scope.stop();
  assert.equal((await action.run("disposed")).status, "canceled");
});

test("work and abort listeners can invoke the same action without publishing stale state", async () => {
  let insideWork;
  let next;
  const action = useAsyncAction((input, { signal }) => {
    if (input === "next") return input;
    insideWork = action.run("duplicate");
    signal.addEventListener("abort", () => { next = action.run("next"); }, { once: true });
    return Promise.resolve(input);
  });
  const initial = action.run("initial");
  action.cancel("changed");
  assert.deepEqual(await insideWork, { status: "busy" });
  assert.deepEqual(await initial, { status: "canceled", reason: "changed" });
  assert.deepEqual(await next, { status: "succeeded", result: "next" });
  assert.deepEqual(action.state.value, { status: "succeeded", result: "next" });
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
      render: () => h(CopyToClipboard, { value: () => current, copiedDuration: 0 }, {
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

test("action bindings expose owner state and pass each source on the same stack", async () => {
  const pending = ref(true);
  const canInvoke = ref(true);
  const sources = [];
  const first = { id: Symbol("first") };
  const second = { id: Symbol("second") };
  const call = Promise.resolve();
  const binding = useActionBinding({ pending, canInvoke, invoke(source) { sources.push(source); return call; } });
  assert.equal(binding.pending.value, true);
  assert.equal(binding.invoke(first), call);
  assert.deepEqual(sources, [first]);
  canInvoke.value = false;
  assert.equal(binding.invoke(second), undefined);
  await call;
  assert.equal(binding.pending.value, true);
  pending.value = false;
  canInvoke.value = true;
  binding.invoke(second);
  assert.deepEqual(sources, [first, second]);
});

test("confirmed actions run only for accepted requests", async () => {
  const seen = [];
  const action = createConfirmAction({
    createRequest: row => ({ title: "Delete draft?", description: row }),
    execute: row => { seen.push(row); },
  });
  assert.equal(await action(async () => false, "first"), false);
  assert.equal(await action(async request => request.description === "second", "second"), true);
  assert.deepEqual(seen, ["second"]);
});
