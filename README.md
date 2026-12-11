# Sectile

Renderer-neutral interaction semantics for interfaces that must behave consistently across hosts.

Core defines the interaction rules. Host packages translate native input into them and project the result, while markup, data, and styling stay with the application.

## Packages

**Domains**

| Package | Responsibility | Hosts |
| --- | --- | --- |
| [`@sectile/core`](packages/core) | Structures, interaction state, transitions, and validation | DOM, Terminal, Vue |
| [`@sectile/temporal`](packages/temporal) | Civil dates, wall-clock time, calendars, and pickers | DOM, Terminal, Vue |
| [`@sectile/chart`](packages/chart) | Chart models, scales, projections, queries, and interaction | DOM, Vue |
| [`@sectile/form`](packages/form) | Field composition, validation, submission, and reset | DOM, Vue |
| [`@sectile/tabular`](packages/tabular) | Tables, grids, selection, grouping, and cell editing | DOM, Vue |
| [`@sectile/virtual`](packages/virtual) | Collection extents, viewport layout, measurement, and anchoring | DOM, Vue |

**Hosts and components**

| Package | Responsibility |
| --- | --- |
| [`@sectile/dom`](packages/dom) | Browser input, focus, ARIA, and element bindings |
| [`@sectile/terminal`](packages/terminal) | Terminal input, Unicode layout, and TTY integration |
| [`@sectile/vue`](packages/vue) | Headless Vue components backed by the DOM host |
| [`@sectile/opus`](packages/opus) | Styled Vue components, design tokens, and themes |

Vue builds on the DOM host, and Opus styles the Vue components without adding interaction rules of its own.

## Principles

- One semantic model across every supported host
- Explicit controlled and uncontrolled ownership
- Typed failures and failure-atomic transitions
- Exact text, decimal, range, and unit operations

## Documentation

- [Package guides and examples](docs/)
- [Sectile theory](docs/references/sectile-theory.md)
- [Opus documentation site source](apps/docs)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [work-item protocol](docs/engineering/workflow.md). The canonical repository check is `pnpm verify`.
