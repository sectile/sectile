# @sectile/chart

[![npm](https://img.shields.io/npm/v/@sectile/chart)](https://www.npmjs.com/package/@sectile/chart)
[![license](https://img.shields.io/npm/l/@sectile/chart)](https://github.com/sectile/sectile/blob/main/packages/chart/LICENSE)

Renderer-neutral chart models, scales, projections, queries, and interaction.

```sh
npm install @sectile/chart
```

## Highlights

- **Chart types**: line, scatter, bar, heatmap, pie, and donut, plus candlestick, treemap, sunburst, Sankey, and radar.
- **Stable records**: record IDs keep selection and hover in place when data changes.
- **Any renderer**: packed projections feed Canvas, SVG, or an export pipeline, and queries handle hit testing.
- **Explicit limits**: a representative limit reports when detail does not fit instead of dropping marks silently.

## Entry points

| Area | Entries |
| --- | --- |
| Definition | `definition`, `model`, `scale`, `layout` |
| Rendering | `projection`, `query`, `view` |
| Interaction | `controller`, `interaction` |
| Series types | `candlestick`, `hierarchy`, `flow`, `radar` |

Browser and Vue hosts: `@sectile/dom/chart` and `@sectile/vue/chart`.

## Learn more

- [Documentation](https://github.com/sectile/sectile/blob/main/docs/packages/chart.md)
- [Changelog](https://github.com/sectile/sectile/blob/main/packages/chart/CHANGELOG.md)
