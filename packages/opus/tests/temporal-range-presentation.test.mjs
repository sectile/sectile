import assert from "node:assert/strict";
import test from "node:test";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { UIMonthRangePicker, UIYearRangePicker } from "@connextable/ui";

test("period ranges mark their actual endpoints in the initial calendar", async () => {
  const examples = [
    {
      Root: UIMonthRangePicker,
      scope: "month-range-picker",
      value: { start: { year: 2026, month: 1, day: 1 }, end: { year: 2026, month: 11, day: 1 } },
      expected: [["1월", true], ["11월", true], ["10월", false]],
    },
    {
      Root: UIYearRangePicker,
      scope: "year-range-picker",
      value: { start: { year: 2026, month: 1, day: 1 }, end: { year: 2026, month: 1, day: 1 } },
      expected: [["2026년", true], ["2027년", false]],
    },
    {
      Root: UIYearRangePicker,
      scope: "year-range-picker",
      value: { start: { year: 2026, month: 1, day: 1 }, end: { year: 2045, month: 1, day: 1 } },
      expected: [["2026년", true], ["2031년", false]],
    },
  ];

  for (const { Root, scope, value, expected } of examples) {
    const html = await renderToString(createSSRApp({
      render: () => h(Root, { defaultValue: value, defaultOpen: true, position: false }),
    }));

    const cells = new Map([...html.matchAll(/(<button\b[^>]*role="gridcell"[^>]*>)\s*([^<]+)<\/button>/g)]
      .filter(([, tag]) => tag.includes(`data-scope="${scope}"`))
      .map(([, tag, text]) => [text, tag]));
    for (const [text, selected] of expected) {
      const cell = cells.get(text);
      assert.ok(cell, text);
      assert.equal(/\bdata-selected(?=[\s=>])/.test(cell), selected, text);
    }
  }
});
