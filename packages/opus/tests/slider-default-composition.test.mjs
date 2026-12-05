import assert from "node:assert/strict";
import test from "node:test";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { MultiThumbSlider, Slider } from "@connextable/ui";
import { renderedElements } from "./rendered-markup.mjs";

function render(component, props, content) {
  return renderToString(createSSRApp({ render: () => h(component, props, content) }));
}

test("slider roots supply default handles and allow a custom composition", async () => {
  const single = await render(Slider, { label: "밝기", defaultValue: "40" });
  const handles = html => renderedElements(html).filter(({ attrs }) => attrs.get("role") === "slider");
  assert.deepEqual(handles(single).map(({ attrs }) => attrs.get("aria-valuenow")), ["40"]);
  const range = await render(MultiThumbSlider, { thumbs: ["low", "high"], defaultValue: ["20", "80"] });
  assert.deepEqual(handles(range).map(({ attrs }) => attrs.get("aria-valuenow")), ["20", "80"]);
  assert.equal(renderedElements(range).find(({ tag }) => tag === "output")?.text, "20 – 80");
  const composed = await render(Slider, {}, () => h("span", "custom slider"));
  assert.match(composed, /custom slider/);
  assert.equal(handles(composed).length, 0);
});

test("an explicit empty slider slot takes precedence over default controls", async () => {
  for (const [component, props] of [[Slider, {}], [MultiThumbSlider, { thumbs: ["low", "high"] }]]) {
    const html = await render(component, props, () => []);
    assert.doesNotMatch(html, /role="slider"/);
    assert.doesNotMatch(html, /<output/);
  }
});
