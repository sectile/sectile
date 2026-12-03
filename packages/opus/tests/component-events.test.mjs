import assert from "node:assert/strict";
import test from "node:test";
import { AsyncAction, Tabs, useComponentEvent } from "@connextable/ui";
import { createRenderer, effectScope, h, isReadonly, isRef, nextTick, shallowRef, watch } from "vue";

function createNode() {
  return { parent: null, children: [], props: {} };
}

function createTestRenderer() {
  const remove = (child) => {
    if (!child.parent) return;
    const siblings = child.parent.children;
    siblings.splice(siblings.indexOf(child), 1);
    child.parent = null;
  };
  return createRenderer({
    insert(child, parent, anchor) {
      remove(child);
      parent.children.splice(anchor ? parent.children.indexOf(anchor) : parent.children.length, 0, child);
      child.parent = parent;
    },
    remove,
    createElement: createNode,
    createText: createNode,
    createComment: createNode,
    patchProp: (node, key, _previous, value) => { node.props[key] = value; },
    setText() {},
    setElementText() {},
    parentNode: child => child.parent,
    nextSibling: child => child.parent?.children[child.parent.children.indexOf(child) + 1] ?? null,
  });
}

test("event callbacks and snapshots follow the selected instance and dispose with their scope", async (t) => {
  const renderer = createTestRenderer();
  const first = shallowRef(null);
  const second = shallowRef(null);
  const target = shallowRef(null);
  const scope = effectScope();
  const imperative = [];
  const declarative = [];
  const started = [];
  const selectedValues = [];
  let firstAction;
  let secondAction;
  const { latest, succeeded } = scope.run(() => {
    useComponentEvent(target, "change:status", context => imperative.push(context));
    const latest = useComponentEvent(target, "change:status");
    const succeeded = useComponentEvent(target, "change:status", { select: context => context.current === "succeeded" });
    watch(succeeded, value => selectedValues.push(value), { flush: "sync" });
    return { latest, succeeded };
  });
  const work = input => { started.push(input); return input; };
  const app = renderer.createApp({
    render() {
      return [
        h(AsyncAction, { ref: first, work, "onChange:status": context => {
          declarative.push(context);
          if (context.current === "pending") firstAction.cancel("aborted by listener");
        } }, { default: action => { firstAction = action; return null; } }),
        h(AsyncAction, { ref: second, work }, { default: action => { secondAction = action; return null; } }),
      ];
    },
  });
  t.after(() => { scope.stop(); app.unmount(); });
  app.mount(createNode());
  await nextTick();

  target.value = first.value;
  assert.ok(isRef(latest) && isReadonly(latest));
  assert.equal(latest.value, undefined);
  assert.equal(succeeded.value, undefined);
  assert.deepEqual(await firstAction.run("first"), { status: "canceled", reason: "aborted by listener" });
  assert.deepEqual(await secondAction.run("second"), { status: "succeeded", result: "second" });
  assert.deepEqual(imperative, [
    { previous: "idle", current: "pending", reason: "start" },
    { previous: "pending", current: "idle", reason: "canceled", detail: { cause: "aborted by listener" } },
  ]);
  assert.deepEqual(imperative, declarative);
  assert.equal(latest.value, imperative.at(-1));
  assert.deepEqual(selectedValues, [false]);
  assert.deepEqual(started, ["second"]);

  target.value = second.value;
  assert.equal(latest.value, undefined);
  assert.equal(succeeded.value, undefined);
  await firstAction.run("ignored");
  assert.equal(latest.value, undefined);
  await secondAction.run("third");
  assert.deepEqual(imperative.slice(2), [
    { previous: "succeeded", current: "pending", reason: "start" },
    { previous: "pending", current: "succeeded", reason: "succeeded", detail: { result: "third" } },
  ]);
  assert.equal(latest.value, imperative.at(-1));
  assert.deepEqual(selectedValues, [false, undefined, false, true]);

  scope.stop();
  await secondAction.run("after scope disposal");
  assert.equal(imperative.length, 4);
  assert.equal(latest.value.detail.result, "third");
  assert.deepEqual(selectedValues, [false, undefined, false, true]);
});

test("tab highlight transitions start from the focused choice after initialization and reconciliation", async (t) => {
  const items = shallowRef(["first", "second"]);
  const transitions = [];
  const target = createNode();
  const app = createTestRenderer().createApp({
    render: () => h(Tabs, {
      items: items.value,
      defaultValue: "first",
      "onChange:highlightedValue": context => transitions.push(context),
    }),
  });
  t.after(() => app.unmount());
  app.mount(target);

  const descend = node => [node, ...node.children.flatMap(descend)];
  function focusSecondTab() {
    const tabs = descend(target).filter(node => node.props.role === "tab");
    assert.equal(tabs[0]?.props.tabindex, 0);
    assert.equal(tabs[1]?.props.tabindex, -1);
    tabs[1].props.onFocus({ currentTarget: { matches: selector => selector === ":focus" } });
  }

  focusSecondTab();
  items.value = ["first", "third"];
  await nextTick();
  focusSecondTab();

  assert.deepEqual(transitions, [
    { previous: "first", current: "second", reason: "highlight" },
    { previous: "first", current: "third", reason: "highlight" },
  ]);
});
