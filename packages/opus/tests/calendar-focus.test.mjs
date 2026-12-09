import assert from "node:assert/strict";
import test from "node:test";
import { createRenderer, h, shallowRef } from "vue";
import CalendarNavigationButton from "../dist/components/temporal/UICalendarNavigationButton.vue.js";

test("removing a calendar navigation button restores lost focus and respects a focus transfer", async () => {
  for (const transferFocus of [false, true]) {
    const body = {};
    const external = {};
    const document = { body, activeElement: body };
    const cell = { focus() { document.activeElement = cell; } };
    const grid = { querySelector: () => cell };
    const header = { parentElement: { querySelector: () => grid } };
    const target = shallowRef({ year: 2026, month: 12, day: 1 });
    let button;

    const renderer = createRenderer({
      createElement(tag) {
        return { tag, ownerDocument: document, props: {}, contains: node => node === button };
      },
      createComment: () => ({}),
      insert(child, parent) {
        child.parentElement = parent;
        child.isConnected = true;
        if (parent === header && child.tag === "button") button = child;
      },
      remove(child) {
        child.isConnected = false;
        if (document.activeElement === child) document.activeElement = body;
      },
      parentNode: child => child.parentElement,
      nextSibling: () => null,
      patchProp(node, key, _previous, value) { node.props[key] = value; },
    });
    const app = renderer.createApp({
      render: () => h(CalendarNavigationButton, {
        direction: 1, unit: "month", scope: "calendar", label: "Next month", target: target.value,
        onNavigate() {
          if (transferFocus) document.activeElement = external;
          target.value = undefined;
        },
      }),
    });
    app.mount(header);
    try {
      document.activeElement = button;
      await button.props.onClick({ currentTarget: button });
      assert.equal(button.isConnected, false);
      assert.equal(document.activeElement, transferFocus ? external : cell);
    } finally {
      app.unmount();
    }
  }
});
