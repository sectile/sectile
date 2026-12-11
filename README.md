# Sectile

Renderer-neutral interaction semantics for interfaces that must behave consistently across hosts.

Core defines the interaction rules. Host packages translate native input into them and project the result, while markup, data, and styling stay with the application.

## Layers

```mermaid
flowchart TB
  subgraph components [Vue components]
    opus["@sectile/opus<br/>styled"]
    vue["@sectile/vue<br/>headless"]
  end
  subgraph hosts [Hosts]
    dom["@sectile/dom"]
    terminal["@sectile/terminal"]
  end
  subgraph domains [Domains]
    chart["@sectile/chart"]
    form["@sectile/form"]
    tabular["@sectile/tabular"]
    virtual["@sectile/virtual"]
    temporal["@sectile/temporal"]
  end
  core["@sectile/core<br/>interaction rules"]

  opus --> vue
  vue --> dom
  dom -. optional .-> domains
  terminal --> temporal
  domains --> core
  hosts --> core
```

Solid arrows are dependencies; the dotted arrow marks optional peer integrations.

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

Opus styles the Vue components without adding interaction rules of its own.

## Principles

- One semantic model across every supported host
- Explicit controlled and uncontrolled ownership
- Typed failures and failure-atomic transitions
- Exact text, decimal, range, and unit operations

## Documentation

- [Documentation site](https://sectile.github.io): the Sectile docs app, which covers Opus today and will take in the other package guides
- [Package guides](docs/packages): the earlier guides for the headless packages, kept until they move into the docs app
- [Sectile theory](docs/references/sectile-theory.md)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [work-item protocol](docs/engineering/workflow.md). The canonical repository check is `pnpm verify`.
