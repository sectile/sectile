import assert from "node:assert/strict";
import test from "node:test";
import { useShortcuts } from "@connextable/ui";
import { effectScope, nextTick, ref } from "vue";

function listen(t, platform, shortcuts, options) {
  const target = Object.assign(new EventTarget(), { navigator: { platform } });
  const document = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: new EventTarget() });
  const scope = effectScope();
  t.after(() => {
    scope.stop();
    if (document) Object.defineProperty(globalThis, "document", document);
    else delete globalThis.document;
  });
  const stop = scope.run(() => useShortcuts(shortcuts, { target, ...options }));
  return { target, stop };
}

function keydown(target, key, options) {
  const event = Object.assign(new Event("keydown", { cancelable: true }), {
    key, code: "", ctrlKey: false, metaKey: false, altKey: false, shiftKey: false,
    getModifierState: () => false, ...options,
  });
  target.dispatchEvent(event);
  return event;
}

test("physical shortcuts use the key position and Primary follows the target platform", async t => {
  const calls = [];
  const { target } = listen(t, "MacIntel", {
    "Code:KeyL": () => calls.push("library"),
    "Primary+Code:KeyZ": () => calls.push("undo"),
    "Mod+K": () => calls.push("search"),
  });
  await nextTick();

  assert.equal(keydown(target, "ㅣ", { code: "KeyL" }).defaultPrevented, true);
  assert.equal(keydown(target, "l", { code: "KeyS" }).defaultPrevented, false);
  assert.equal(keydown(target, "z", { code: "KeyZ", ctrlKey: true }).defaultPrevented, false);
  assert.equal(keydown(target, "z", { code: "KeyZ", ctrlKey: true, metaKey: true }).defaultPrevented, false);
  assert.equal(keydown(target, "z", { code: "KeyZ", metaKey: true }).defaultPrevented, true);
  keydown(target, "k", { ctrlKey: true });
  keydown(target, "k", { metaKey: true });
  assert.deepEqual(calls, ["library", "undo", "search", "search"]);
});

test("a host can override Primary while composition and repeat rules still apply", async t => {
  const primaryModifier = ref();
  let calls = 0;
  const { target, stop } = listen(t, "Win32", {
    "Primary+Code:KeyZ": () => { calls++; },
  }, { primaryModifier });
  await nextTick();

  keydown(target, "z", { code: "KeyZ", ctrlKey: true });
  primaryModifier.value = "meta";
  keydown(target, "z", { code: "KeyZ", ctrlKey: true });
  keydown(target, "z", { code: "KeyZ", metaKey: true });
  assert.equal(calls, 2);

  for (const composition of [{ isComposing: true }, { keyCode: 229 }, { key: "Process" }]) {
    assert.equal(keydown(target, "z", { code: "KeyZ", metaKey: true, ...composition }).defaultPrevented, false);
  }
  assert.equal(keydown(target, "z", { code: "KeyZ", metaKey: true, repeat: true }).defaultPrevented, true);
  assert.equal(calls, 2);

  stop();
  assert.equal(keydown(target, "z", { code: "KeyZ", metaKey: true }).defaultPrevented, false);
});

test("a host can pause a group of shortcuts while its modal is open", async t => {
  const dialog = { open: false };
  const calls = [];
  const { target } = listen(t, "Win32", {
    k: () => calls.push("search"),
    l: () => calls.push("library"),
  }, { enabled: () => !dialog.open });
  await nextTick();

  assert.equal(keydown(target, "k").defaultPrevented, true);

  dialog.open = true;
  assert.equal(keydown(target, "k").defaultPrevented, false);
  assert.equal(keydown(target, "l").defaultPrevented, false);

  dialog.open = false;
  assert.equal(keydown(target, "l").defaultPrevented, true);
  assert.deepEqual(calls, ["search", "library"]);
});
