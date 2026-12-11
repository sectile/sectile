# Opus style prefix consumer cost

Accepted on 2026-12-11 for P7 of the Opus consolidation
([proposal](../engineering/proposals/ui-consolidation.md)). Before its first release, `@sectile/opus`
renames its style prefix from `ui` to `opus`: design tokens `--opus-*`, classes, keyframes and view
transition names `opus-*`, data attributes `data-opus-*`, and cascade layers `opus.*`. Components keep
the `UI` prefix. The decision covers only the Opus consumer-bundle records; no other package, fixture
identity, dependency or comparison formula changes.

## Consumer impact

Each renamed occurrence is two bytes longer. The compressed cost stays under one percent because the
repeated prefix compresses well, and no fixture exceeded its previous ceiling. The alternatives were to
keep `ui`, which would leave a prefix that collides with other libraries and does not name the package,
or a shorter prefix, which would no longer match the package name. A consistent `opus` name across every
style hook is worth the measured cost before `0.1.0` makes the names public.

## Measurement

Node 24; existing `scripts/consumer-bundles/run.mjs record`, both bundlers, minification enabled. Each
triple is raw / gzip / Brotli bytes, esbuild then Vite.

| Consumer | Previous | Accepted |
|---|---|---|
| `@sectile/opus/styles.css` (esbuild) | 403195 / 51274 / 39746 | 416367 / 51702 / 39946 |
| `@sectile/opus/styles.css` (Vite) | 403731 / 51329 / 39731 | 416899 / 51775 / 39946 |
| `@sectile/opus/base.css` (esbuild) | 320 / 200 / 149 | 328 / 201 / 150 |
| `@sectile/opus/base.css` (Vite) | 371 / 201 / 146 | 377 / 203 / 149 |
| `@sectile/opus` namespace (esbuild) | 2496495 / 724916 / 562444 | 2498345 / 725007 / 562732 |

The other Opus JavaScript records move by tens of bytes for the same reason. The consumer-install check
passes against its existing Opus records.
