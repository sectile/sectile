import assert from "node:assert/strict";
import test from "node:test";
import { UIBadge } from "@connextable/ui";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";

function renderBadge(props, label) {
  return renderToString(createSSRApp({ render: () => h(UIBadge, props, () => label) }));
}

test("badge labels render with optional decorative markers", async () => {
  const plain = await renderBadge({}, "PDF");
  assert.match(plain, /data-tone="neutral"/);
  assert.match(plain, /PDF/);
  assert.doesNotMatch(plain, /aria-hidden/);

  const dotted = await renderBadge({ tone: "warning", dot: true }, "검토 대기");
  assert.match(dotted, /data-tone="warning"/);
  assert.match(dotted, /aria-hidden="true"/);
  assert.match(dotted, /검토 대기/);

  const icon = () => h("svg");
  const withIcon = await renderBadge({ tone: "success", dot: true, icon }, "완료");
  assert.match(withIcon, /aria-hidden="true"[^>]*><svg/);
  assert.equal([...withIcon.matchAll(/aria-hidden="true"/g)].length, 1);
  assert.match(withIcon, /완료/);
});
