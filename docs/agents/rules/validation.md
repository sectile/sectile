## Validation cadence

Load this rule when planning or running verification and when entering close.

### During implementation

Finish read-only analysis and the design gate before edits. Each work item adds
the minimum validation code needed to make close an execution-and-fix phase
rather than a test-authoring phase. Add a validation artifact only when it
catches a plausible regression, directly proves an acceptance criterion, and
does not duplicate an existing check.

| Change | Minimum evidence |
|---|---|
| Documentation only | `git diff --check` |
| Bug fix | failing reproduction and one regression assertion |
| Semantic behavior | representative accepted or rejected path needed to define the contract |
| Behavior-preserving refactor | existing coverage or one before/after differential |
| Hot operation | result equivalence and deterministic work counter |
| Representation change | crossover evidence and adversarial fallback |
| Lifecycle/resource change | ownership churn and zero-resource cleanup |
| Public API change | type fixture and breaking mapping |
| Export or dependency change | consumer bundle, install, and tree-shaking fixture |
| Vue SSR/hydration change | SSR or hydration fixture for the affected behavior |
| Browser-only DOM behavior | focused browser scenario |
| Style, size or layout of Opus components | `pnpm check:docs-screens`, which uses the three example applications of the docs in two engines |
| Source-map policy change | source-map fixture |

Choose only matching rows. Prefer extending an existing fixture over creating a
new file. Do not duplicate one fact across unit, integration, differential, and
browser layers. Do not add a runtime test for a condition already guaranteed by
the type system or an existing invariant check. Performance counters, browser
fixtures, bundle fixtures, and crossover evidence are conditional, not default.

### Canonical behavior, not rejected alternatives

When behavior changes from A to B, test the positive canonical behavior B. The
request to choose B does not create a permanent requirement that A must never be
chosen again. Remove or replace obsolete A tests; do not append a negative test,
test name, fixture, comment, or manifest entry whose only purpose is preserving
the history that A was rejected. This is a rejected-alternative lock-in test.

A negative assertion is justified only when it defines B's observable contract,
rejects invalid input, protects a durable safety/security/data invariant, or the
task explicitly requires a permanent prohibition. Record the durable reason in
that case. Express ordinary preference changes as current positive behavior and
keep superseded alternatives out of active validation artifacts.

Validation code must exercise the production export or a shared production
kernel. Benchmark-only replicas, implementation-detail assertions, and
source-existence checks are insufficient. Do not record a measured baseline or
generated output during implementation.

For each coherent batch execute only:

1. the narrowest affected package production build;
2. `git diff --check`.

Production builds use the package's `tsconfig.json` through the shared
`sectile-build` binary from its declared `@sectile/tooling` development dependency.
These builds own implementation typechecking. A package with a distinct
production input set expresses only that difference in an inherited
`tsconfig.build.json` overlay; language and environment policy stay in the
package project.
Static source inspection and validation-code authoring may continue. Do not run
tests, full workspace builds, performance or heap probes,
bundle/install gates, browser checks, generated inventory updates, generated
docs, or baseline recording during ordinary implementation.

### Verification scopes

`pnpm verify` derives affected packages and conditional workspace gates from the upstream diff and fails fast by default. `pnpm verify -- <package>` anchors that analysis to the requested package and expands only when its changed runtime surface affects dependents; add `--exact` to force package-only verification. Use `--explain` to inspect the plan without executing it and `--continue` only when collecting multiple failures is intentional.

The upstream diff includes every unpushed commit, so a branch far ahead of its upstream re-verifies all of them on each run. Verify a commit with `pnpm verify -- --since=HEAD`, which takes the working tree and untracked files against the revision after which the change begins (`HEAD` for work not yet committed, `HEAD~n` for the last n commits). Run the upstream-wide `pnpm verify` once before a push or release. `--base=<sha>` is the CI form and compares committed changes only; it cannot be combined with `--since`.

`pnpm verify` rebuilds every selected package's `dist` in place (it deletes it first), and `scripts/consumer-install/run.mjs check` packs that `dist`. Building, editing sources, or stopping either while it runs leaves a package without `dist` or checks a mixed state. Wait for the result before editing sources or building. If a run was interrupted, rebuild the package and the dependencies it consumes with `pnpm --filter "@sectile/<package>..." run build`. Run `consumer-install` only when a published package's public surface, exports, or packaging changed; a style, documentation, or example change does not need it.

Deterministic verification units are the canonical execution boundary for broad close work. Run `pnpm verify:prepare` once when the selected units consume built workspace artifacts, inspect stable unit IDs with `pnpm verify:units`, then execute one unit at a time with `pnpm verify:unit -- <id>`. Unit execution does not clean the workspace or implicitly execute another verification unit. The unit catalog exposes explicit `requires` dependencies when one verification unit needs another artifact-producing unit first. Consumer-bundle verification is package-scoped and automatically sharded when a package exceeds the fixture budget (`consumer-bundles:<package>:<index>-of-<count>`), while small packages keep `consumer-bundles:<package>`. Root/direct closure pairs stay in the same deterministic shard.

`pnpm verify:full` is an aggregate convenience wrapper over the deterministic unit plan, not a task-local or agent iteration boundary. It remains available for explicit one-command repository-wide runs and preserves dependency-wave parallelism. The documentation app (`apps/docs`) builds in the Opus documentation unit whenever Opus is selected; release verification also adds explicit repository-wide performance certification and may reuse artifacts already produced by deterministic package builds.

### Close

Close first checks that the current verification plan covers each affected
contract and that every selected unit has one passing result for the tested SHA.
Historical work-item lists and source-string markers are records, not recurring
proof that current behavior was exercised. Missing validation code reopens the owning work item.
Close then owns execution, diagnosis, fixes, and reruns in dependency order:

1. affected-contract and verification-plan coverage check;
2. targeted tests, then full tests;
3. workspace typecheck and build;
4. semantic authority, complexity, reuse, and crossover checks;
5. targeted performance, allocation, or retained-heap runs only when the change selects that evidence;
6. consumer bundle, tree-shaking, pack, install, declaration, and source maps;
7. browser, SSR, hydration, focus, ARIA, and lifecycle verification;
8. generated documentation and inventory refresh;
9. every required deterministic verification unit, executed individually in dependency order, then clean-worktree review; use `pnpm verify:full` only when an explicit aggregate repository-wide run is required.

Statistical performance certification is separate from ordinary and full deterministic verification. Certification rigor may be applied to one selected workload shard (owner, type, domain, scale, evidence) or to the full catalog. Run full-catalog certification only for release certification, nightly or dedicated benchmark execution, or an explicit full-performance request. A timing regression is diagnostic evidence to classify; do not optimize unrelated code merely to restore a noisy global baseline.

Fix failures at the owning layer and rerun only failed or affected layers until
clean. Record new baselines only after implementation and validation fixes are
stable. A skipped check states the exact gap and residual risk.
