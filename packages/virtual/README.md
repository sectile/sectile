# @sectile/virtual

[![npm](https://img.shields.io/npm/v/@sectile/virtual)](https://www.npmjs.com/package/@sectile/virtual)
[![license](https://img.shields.io/npm/l/@sectile/virtual)](https://github.com/sectile/sectile/blob/main/packages/virtual/LICENSE)

Renderer-neutral list, masonry, track-grid, and spatial layout engines.

```sh
npm install @sectile/virtual
```

## Highlights

- **Large surfaces**: long lists, two-axis grids, masonry, and free-form spatial layouts.
- **Measured sizes**: real measurements replace estimates without moving what the user is reading.
- **Stable scroll position**: anchoring keeps the viewport in place when items are added or resized.
- **Runs anywhere**: layout state works in workers, on the server, or with a custom renderer.

## Entry points

| Area | Entries |
| --- | --- |
| Layouts | `linear-layout`, `track-grid-layout`, `partitioned-track-grid-layout`, `masonry-layout`, `spatial-layout` |
| Building blocks | `collection`, `extent-index`, `layout`, `surface` |

Browser and Vue hosts: `@sectile/dom/virtual` and `@sectile/vue/virtual/*`.

## Learn more

- [Documentation](https://github.com/sectile/sectile/blob/main/docs/packages/virtual.md)
- [Changelog](https://github.com/sectile/sectile/blob/main/packages/virtual/CHANGELOG.md)
