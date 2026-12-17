## Sectile engineering kernel

Sectile treats performance as part of the behavioral contract for shipped
runtime and package behavior. Priority order: semantic correctness and
invariants, runtime cost, allocation and retained memory, consumer bundle and
install footprint, then compatibility and implementation convenience.
Compatibility applies only when a task requires it.

Treat these priorities as strong defaults subject to analysis and evidence.
When analysis or direct evidence identifies an approach that better serves the
applicable priorities and constraints, adopt it and state the relevant
tradeoffs. Validate the decision at the rigor appropriate to its risk. When
validation contradicts an initial assumption, follow the observed result and
revise the design. When the evidence applies broadly, strengthen this guidance
so later work benefits from it.

### Performance rigor

Choose the lowest rigor that fits the change. Base the choice on execution
frequency, maximum cardinality, retention lifetime, and consumer impact. Use the
highest level indicated by any material risk:

| Rigor | Typical scope | Required analysis |
|---|---|---|
| Light | Repository tooling, release and CI automation, tests, examples, docs, cold error paths, and fixed small inputs | Establish correctness, security, failure handling, and any directly relevant bound. |
| Standard | Ordinary shipped runtime, initialization, user-event work, and bounded collections outside known hot paths | Establish semantic ownership, cardinality, complexity changes, resource cleanup, and focused validation. Measure only a plausible regression. |
| Strict | Core algorithms, hot paths, caches, indexes, projections, frame/input loops, large or unbounded collections, long-lived retained state, and consumer bundle or install cost | Complete the strict design gate and select direct evidence for correctness and performance. |

An explicit performance target requires direct evidence at the selected rigor;
it does not by itself select strict. Light or standard work moves to strict when
analysis reveals unbounded work, frequency amplification, meaningful retained
state, or broad consumer cost.

### Load rules on demand

Classify rigor from the initial read-only scan, then load context progressively.
Always load the target package's nearest `AGENTS.md`. Use this specialist-rule
budget:

| Rigor | Rule loading |
|---|---|
| Light | Load no specialist rule by default. Load one when its concern is the task's primary risk or the change directly edits that contract. |
| Standard | Load each rule directly matching the current work, usually one. |
| Strict | Load the rule governing each strict signal: performance for runtime cost or memory, packaging for bundle or install cost, and lifecycle for long-lived resources. Add architecture only for ownership or boundary work. Load `validation.md` when selecting, writing, or running evidence and at close. |

Load a specialist rule when its concern first becomes concrete:

| Concern | Rule |
|---|---|
| Algorithm, data structure, hot path, cache, index, projection | `docs/agents/rules/performance.md` |
| Semantic ownership, reuse, package boundary, cross-package refactor | `docs/agents/rules/architecture.md` |
| Listener, observer, timer, subscription, scheduled work | `docs/agents/rules/lifecycle.md` |
| Export, dependency, bundle, install, tree-shaking, source map | `docs/agents/rules/packaging.md` |
| Test, benchmark, verification, close | `docs/agents/rules/validation.md` |

For changes in multiple packages, read each package's `AGENTS.md` before editing
that package. Later-discovered concerns add their rule at that point rather than
expanding initial context.

### Strict design gate

For strict work, finish read-only analysis before editing. Settle the applicable
facts below and record only decisions that affect implementation or validation.
Use concise prose instead of a fixed-form report:

1. operation kind and semantic owner;
2. relevant cardinalities and ceilings;
3. incumbent and proposed time, space, allocation, and resource bounds;
4. read/write frequency;
5. existing Core/domain APIs and retained structures considered;
6. public API complexity and lifecycle ownership;
7. validation artifacts that will prove correctness, bounds, cleanup, and
   public-surface behavior at close.

Strict implementation begins after ownership and representation are settled.
Portable semantics belong to Core or one domain owner. DOM, Vue, and Terminal
translate platform input, project state, execute effects, and own platform
resources; they do not reimplement portable transitions.

### Implementation cadence

Add the minimum non-duplicative validation proportional to the selected rigor.
When `docs/agents/rules/validation.md` is loaded under the rule budget above,
its risk matrix governs artifact selection. During implementation, execute only
the narrowest relevant package production build and `git diff --check`;
production builds own implementation typechecking. Defer running tests,
performance and heap measurements, bundle and install gates, browser checks,
generated inventories and docs, and baseline recording to close.

Close once per commit, not once per edit. Gather the related changes, then run
`pnpm verify -- --since=HEAD` for them and the install gate only when a
package's public surface changed; run the upstream-wide `pnpm verify` before a
push or release. Do not edit sources, build, or stop a gate while it runs: the
gate rebuilds `dist` in place, and an interrupted run leaves packages without it
(`docs/agents/rules/validation.md` describes the recovery).

### Source style

TypeScript, JavaScript, and Vue script blocks use single quotes and no
statement semicolons. Keep a semicolon only between statements on one line, and
start a line with `;` when it begins with `(`, `[`, or a template literal.

### Tooling ownership

Before adding a permanent configuration or executable script, inspect its
existing owner, package commands, and nearby shared implementations. Extend that
owner first. A new file needs a distinct compiler environment, input boundary,
semantic responsibility, or process/resource isolation requirement; record that
reason and its caller in the work item. A component or issue name by itself is
not such a boundary.

Package-local configuration, source, tests and commands reference local files
or the public exports/binaries of declared dependencies. This boundary applies
to every workspace package, including documentation, benchmarks and tools.
Cross-package filesystem inspection, report collection and application build
composition are owned and invoked by the repository root. Package commands do
not call upwards scripts, use root-command trampolines, or bypass dependencies
with sibling source aliases. This is a durable repository boundary, not a
restriction on ordinary relative imports within one package.

Shared compiler policy and package-local build/verification operations belong
to the private `@sectile/tooling` development dependency. Consumers use its
configuration export and binaries; it resolves the caller's declared compiler
and operates on explicit caller-owned inputs and outputs. The tooling package
has no product-package dependency or publication surface. Environment and source
inputs stay in each package's `tsconfig.json`; production input overlays inherit
it and state only the input difference. Public declaration fixtures share the
owning package's `type-tests` project and consume published subpaths. Vue SFC
fixtures use their compiler entry and consumer configuration.

Repository-wide operations have one implementation under root `scripts/`;
package-local scripts own genuinely distinct local checks. Check and explicit
update modes share their collector and validation owner; checks remain
read-only. Keep separate workers for actual resource or lifecycle isolation.
Temporary investigations and one-off migration helpers belong in ignored output.

A tooling change updates callers and removes superseded entrypoints together.
Preserve meaningful fixtures, failure propagation and package boundaries. Prove
effective compiler settings and resulting artifacts rather than requiring an
option to be copied into a particular file. File counts are reporting evidence,
not fixed architecture quotas.

### Engineering work records

When reporting findings, claiming work, preparing a PR, reviewing, verifying, or
handing off pilot work, read `docs/engineering/workflow.md` and the matching
repository template. Read policy from the approved default-branch revision and
record that revision separately from the code snapshot under inspection. Keep
incomplete checkpoints and failed checks explicit. Preserve durable evidence
before changing workflow state. Existing implementation and validation rules
continue to determine the required technical evidence.
