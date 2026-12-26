# Verification pipeline

`pnpm verify` runs a fixed list of stages from `scripts/verify.mjs`. It compares the working tree with the upstream branch, or with another revision through `--since=<revision>`, and takes the packages that the changes affect; `--full` takes every package. The packages come first, in the order of their dependencies. Each has its own list of scripts in `scripts/verify.mjs`, taken from:

1. its tests: reference law suites, 2,000-model differential tests for structures and internal state theories, and host behavior;
2. its production build, which also checks its types;
3. the types that a consumer of its public subpaths sees;
4. checks of its contracts, public surface, semantic API, laws, names, and layout;
5. a check that its output names no platform of another layer;
6. imports of each public subpath, at runtime and in types;
7. its package footprint;
8. a replay of its deterministic implementation verifier.

The stages for the whole workspace follow, as far as the changes call for them: reproducible builds, packed consumers of Form and Vue, the documentation site, cross-host equivalence, workspace boundaries, package structure, semantic authority, complexity contracts, algorithm reuse, public signatures, and consumer bundles. Only `--full` runs the rest: component completeness and its public API, breaking changes, published source maps, the installed size of every package, and lifecycle retention. `pnpm verify -- --explain` prints the stages for the present changes without running them.

The runner buffers each stage and prints only the final summary when verification succeeds. If a stage fails, it prints that stage's captured output. Use `pnpm verify -- --verbose` when live output from every stage is needed.

`pnpm verify:theory` delegates to the package that owns the Python theory model. `pnpm verify:reproducible-build` delegates reproducibility checks to every package that declares one. The DOM and terminal packages test their host mappings independently; the root cross-host suite compares more than 160,000 operations through exported package subpaths. Property checks record their seed and run and deterministically shrink a failing trace before reporting its counterexample.

Core, Form, Temporal, Chart, Virtual, and Tabular each keep a registry of their laws. `check:laws` runs the evidence file of every law and requires a passed test whose title names it. The laws of the Core structures run on the reference model and on the shipped class alike.

Migration-only facts, such as the one-time removal of historical subpaths, are not encoded as permanent negative regression checks.

The component-completeness check is a ratchet. It requires component export parity across
the combined Core and Temporal semantic packages, `@sectile/dom`, `@sectile/terminal`, and `@sectile/vue`, plus one audited
entry and Core, DOM, terminal, and Vue witness for every semantic family. Existing incomplete
areas are listed as migration gaps; new public components cannot add such gaps.

Node tests provide deterministic browser-like DOM coverage, but do not claim real browser or assistive-technology behavior. Follow the [browser and accessibility protocol](browser-accessibility.md) for release-environment evidence.
