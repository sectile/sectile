import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { DateRangeField, TemporalProvider } from '@sectile/opus'

// Built-in temporal output is en-US by default; these expectations read Korean month and year labels.
const formatting = { locale: 'ko-KR-u-hc-h23', timeZone: 'Asia/Seoul' }

test('period ranges mark their actual endpoints in the initial calendar', async () => {
  const examples = [
    {
      granularity: 'month',
      scope: 'month-range-picker',
      value: { start: { year: 2026, month: 1, day: 1 }, end: { year: 2026, month: 11, day: 1 } },
      expected: [['1월', true], ['11월', true], ['10월', false]],
    },
    {
      granularity: 'year',
      scope: 'year-range-picker',
      value: { start: { year: 2026, month: 1, day: 1 }, end: { year: 2026, month: 1, day: 1 } },
      expected: [['2026년', true], ['2027년', false]],
    },
    {
      granularity: 'year',
      scope: 'year-range-picker',
      value: { start: { year: 2026, month: 1, day: 1 }, end: { year: 2045, month: 1, day: 1 } },
      expected: [['2026년', true], ['2031년', false]],
    },
  ]

  for (const { granularity, scope, value, expected } of examples) {
    const html = await renderToString(createSSRApp({
      render: () => h(TemporalProvider, { formatting }, () =>
        h(DateRangeField, { granularity, picker: true, portal: false, defaultValue: value, defaultOpen: true, position: false })),
    }))

    const cells = new Map([...html.matchAll(/(<button\b[^>]*role="gridcell"[^>]*>)\s*([^<]+)<\/button>/g)]
      .filter(([, tag]) => tag.includes(`data-scope="${scope}"`))
      .map(([, tag, text]) => [text, tag]))
    for (const [text, selected] of expected) {
      const cell = cells.get(text)
      assert.ok(cell, text)
      assert.equal(/\bdata-selected(?=[\s=>])/.test(cell), selected, text)
    }
  }
})

test('range calendars enable navigation only toward periods with selectable dates', async () => {
  const april = { year: 2026, month: 4, day: 1 }
  const examples = [
    { granularity: 'month', min: april, max: { ...april, month: 9 }, previous: false, next: false },
    { granularity: 'year', min: { year: 2025, month: 1, day: 1 }, max: { year: 2030, month: 12, day: 31 }, previous: false, next: false },
    { granularity: 'year', min: { year: 2019, month: 1, day: 1 }, max: { year: 2030, month: 12, day: 31 }, previous: true, next: false },
  ]
  for (const { granularity, min, max, previous, next } of examples) {
    const html = await renderToString(createSSRApp({
      render: () => h(DateRangeField, {
        granularity, min, max, defaultHighlightedValue: april, picker: true, portal: false, defaultOpen: true, position: false,
      }),
    }))
    const part = granularity === 'month' ? 'year' : 'page'
    // Both buttons stay in place; the one without selectable dates beyond it is disabled.
    const enabled = direction => new RegExp(`<button(?![^>]*\\sdisabled[ >=])[^>]*data-part="${direction}-${part}"`).test(html)
    assert.match(html, new RegExp(`data-part="previous-${part}"`))
    assert.match(html, new RegExp(`data-part="next-${part}"`))
    assert.equal(enabled('previous'), previous, granularity)
    assert.equal(enabled('next'), next, granularity)
  }
})
