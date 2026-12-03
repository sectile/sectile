import assert from "node:assert/strict";
import test from "node:test";
import { AsyncAction, Tabs, defineComponentHandlers, useComponentEvent } from "@connextable/ui";
import { createRenderer, h, isReadonly, isRef, mergeProps, nextTick, shallowRef, watch } from "vue";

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

test("event bindings follow the bound instance and preserve reentrant event order", async (t) => {
  const renderer = createTestRenderer();
  const target = shallowRef("first");
  const observed = [];
  const declarative = [];
  const started = [];
  const selectedValues = [];
  let firstAction;
  let secondAction;
  const work = input => { started.push(input); return input; };
  const { latest, bindings } = useComponentEvent("AsyncAction", "change:status", {
    props: { work },
    onEvent: context => observed.push(context),
  });
  const succeeded = useComponentEvent("AsyncAction", "change:status", {
    select: context => context.current === "succeeded",
  });
  const stop = watch(succeeded.latest, value => selectedValues.push(value), { flush: "sync" });
  const renderBindings = name => target.value === name ? mergeProps(bindings, succeeded.bindings) : { work };
  const app = renderer.createApp({
    render() {
      return [
        h(AsyncAction, mergeProps({ "onChange:status": context => {
          declarative.push(context);
          if (context.current === "pending") firstAction.cancel("aborted by listener");
        } }, renderBindings("first")), { default: action => { firstAction = action; return null; } }),
        h(AsyncAction, renderBindings("second"), { default: action => { secondAction = action; return null; } }),
      ];
    },
  });
  t.after(() => { stop(); app.unmount(); });
  app.mount(createNode());
  await nextTick();

  assert.ok(isRef(latest) && isReadonly(latest));
  assert.equal(latest.value, undefined);
  assert.equal(succeeded.latest.value, undefined);
  assert.deepEqual(await firstAction.run("first"), { status: "canceled", reason: "aborted by listener" });
  assert.deepEqual(await secondAction.run("second"), { status: "succeeded", result: "second" });
  assert.deepEqual(observed, [
    { previous: "idle", current: "pending", reason: "start" },
    { previous: "pending", current: "idle", reason: "canceled", detail: { cause: "aborted by listener" } },
  ]);
  assert.deepEqual(observed, declarative);
  assert.equal(latest.value, observed.at(-1));
  assert.deepEqual(selectedValues, [false]);
  assert.deepEqual(started, ["second"]);

  target.value = "second";
  await nextTick();
  const previous = latest.value;
  await firstAction.run("ignored");
  assert.equal(latest.value, previous);
  await secondAction.run("third");
  assert.deepEqual(observed.slice(2), [
    { previous: "succeeded", current: "pending", reason: "start" },
    { previous: "pending", current: "succeeded", reason: "succeeded", detail: { result: "third" } },
  ]);
  assert.equal(latest.value, observed.at(-1));
  assert.deepEqual(selectedValues, [false, true]);

  target.value = undefined;
  await nextTick();
  await secondAction.run("after removing bindings");
  assert.equal(observed.length, 4);
  assert.equal(latest.value.detail.result, "third");
  assert.deepEqual(selectedValues, [false, true]);
});

test("handler bindings convert event names and preserve the form schema", () => {
  const schema = {};
  const submit = () => ({ ok: true });
  assert.deepEqual(defineComponentHandlers("Form", { schema, "submit:form": submit }), {
    schema, "onSubmit:form": submit,
  });
  const update = () => {};
  assert.deepEqual(defineComponentHandlers("FileInput", { "update:modelValue": update }), {
    "onUpdate:modelValue": update,
  });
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
