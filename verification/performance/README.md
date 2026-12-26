# Performance verification

Performance verification is a workload catalog, not one indivisible suite.
Each workload is classified by five independent selector axes: owner, type,
domain, scale, and evidence. The same catalog can therefore answer a narrow
question without constructing or executing unrelated fixtures.

Targeted screening is the ordinary developer tool. It uses the `screening`
measurement profile, three sequential isolated Node processes, three measured
batches, a 10 ms target batch, and a coarse 20% regression band. With no explicit
selector it runs representative-scale timing for the requested owner; selectors
narrow it further.

```sh
pnpm performance:check -- chart --type projection
pnpm performance:check -- core --type query --domain selection-expression
pnpm performance:check -- virtual --type mutation --domain spatial
pnpm performance:check -- core --evidence allocation
pnpm performance:compare -- tabular --type query
```

Types are `construct`, `query`, `mutation`, `transition`, `projection`, and
`primitive`. Scales are `representative`, `scaling`, and `stress`. Evidence is
`timing`, `allocation`, or `retention`. Multiple selectors of the same axis form
a union; different axes intersect.

Packages without registered central workloads are reported as skipped. The
runner never substitutes another package's workloads. Chart is a first-class
owner alongside Core, Tabular, and Virtual.

Certification controls statistical rigor, not workload scope. It uses the
`certification` measurement profile, at least ten sequential isolated Node
processes, five measured batches, two warmup batches, and a 20 ms target batch.
Initial timing calibration runs until it has observed at least 1 ms of work or
reaches the workload's bounded warmup count, whichever comes first. Timing
iterations are then calibrated only from that observed cost, bounded from one to
one million operations per batch. Runtime workloads do not use their memory
iteration count as a timing floor, while the runner calibration workload keeps its
one-million-operation floor so the cross-process noise check remains meaningful.
With no selectors it certifies the full catalog; the same rigor can be applied to
one shard.

```sh
pnpm performance:certify
pnpm performance:certify -- chart --type projection
pnpm performance:certify -- core --type query --domain selection-expression --scale scaling
pnpm performance:record
pnpm performance:record -- chart --type projection
pnpm performance:record -- chart --profile screening --scale representative --evidence timing
pnpm performance:promote -- .tasks/performance/runs/<run-id>/report.json
```

A full certification measures timing and allocation across all registered
shards, plus retained heap for shards with a retention contract. A selected
certification measures only the requested owner,
type, domain, scale, and evidence. Each worker executes timing, allocation, and
retention as separate evidence lanes. Timing completes before allocation or any
retained-GC work, while an allocation-only or retention-only selection runs only
the calibration timing plus its requested memory lane. Timing and allocation are
the default evidence for registered metrics. Allocation repetition is workload-
specific and uses the minimum bounded amplification needed to keep the intended
heap signal measurable; bulk chart operations avoid redundant repeats once a
single operation already produces multi-megabyte evidence. Retention is opt-in
for operations that mutate or populate long-lived owner state or caches, so the
retention lane does not construct unrelated stateless workload groups.
Retained-heap sampling uses three GC passes; across all registered retention
scales, the third-to-fourth
pass delta stayed below the 64 KiB comparison floor while one or two passes did
not. Within each lane,
selected fixtures are constructed as lazy related-metric groups; one group
completes before the next fixture group is created, so unrelated large fixtures
do not extend each other's retained lifetime. Certification is for release,
nightly or dedicated benchmark runs, or an explicit selected/full
investigation. It is not part of ordinary `pnpm verify` or `pnpm verify:full`.

Measurement protocol 11 warms each fresh allocation workload with the same two
calibrated batches used for timing, then collects garbage and samples the fixed
allocation loop. A local consumed-result sink keeps global numeric-boxing costs
outside the sample. Each process records its allocation warmup count. The result
is transient heap growth after warmup, not total allocated bytes or cold-start
cost. Retention still measures newly retained owner state without this warmup;
warming retention first would hide the state that lane is intended to observe.

Every command that actually measures performance creates a retained session
under `.tasks/performance/runs/<run-id>/`. The progress manifest is written
before the first worker starts, each isolated worker report is immutable once
written, and complete runs add `report.json`. Interrupted runs therefore retain
their completed process reports. Invalid calibration, comparison failures, and
regressions retain their reports and terminal status.

`record` accepts a non-quick certification run and writes it under an exact
environment partition plus its workload-selection ID. The environment partition
includes the measurement worker's Node/V8 versions and runtime options, OS/CPU,
the workload fingerprint, the measurement profile, and explicit measurement,
statistics, and GC protocol versions. Worker runtime options preserve the ordered
`execArgv` actually used by the worker plus its inherited, trimmed `NODE_OPTIONS`;
parent-runner flags that are not forwarded to workers are not measurement metadata.
Changing benchmark semantics or switching between `screening` and `certification`
therefore selects a new baseline partition even when the runtime and hardware are
unchanged. A selected
baseline can coexist with the full baseline for the same compatible measurement
environment. `performance:promote` accepts certification reports, including selected
certification shards; three-process screenings and quick runs cannot become
authoritative baselines. A screening-profile baseline is authoritative when it is
recorded with ten isolated processes; ordinary three-process screening can then
compare against it without changing the measurement profile.

Without an explicit `--baseline`, comparison first looks for the exact selected
baseline. A broader selector may be used only when it resolves to the identical
metric set; extra workloads can change JIT, cache, and GC state and are
therefore a different measurement context. In practice, owner-level baselines
serve owner-level checks, while narrower type or domain checks record their own
exact shard baseline. Full certification still requires the complete catalog.
Certification timing regressions require median, p95, and separated
isolated-process distributions with the calibrated strict band. Screening uses
the isolated-process median plus batch-sample p95 corroboration with a minimum
20% band; it does not treat the p95 of only three process medians as stable tail
evidence.

Full certification reports historical complete-dist byte ratios but uses the
existing consumer-install payload allowance for package admission. Comparison
records the policy path, SHA-256, byte ceilings and owner. Category, absolute-size
and installed-payload checks remain separate required gates. See the
[package-budget decision](../../docs/engineering/package-boundary.md) for the
prior and replacement ceilings; this does not change runtime or heap bands.

Performance timing is conditional evidence. The default performance contract is
structural: complexity, deterministic work, and resource bounds. Timing evidence
is required when an operation has an explicit latency or throughput target, a
registered performance-sensitive timing owner is changed, or a representation
or crossover decision depends on measured cost. A timing failure is diagnostic
evidence to classify; unrelated code must not be optimized merely to restore a
noisy global baseline.

Task-local timing evidence retains the package target explicitly:

```sh
pnpm performance:check -- core --work-item WI-013 --output .tasks/aux/WI-013-performance.json
```

`compare` and `check` retain their current run and `comparison.json` in the
session directory and replace `.tasks/performance/latest-comparison.json`.
`--output` additionally copies the comparison to the requested task path. The
work-item flag is rejected without an output path.

Reports include the workload fingerprint, implementation/build fingerprint,
measurement-worker Node/V8/runtime-option metadata, OS/architecture/CPU metadata,
measured package footprints, process resource usage, and registered browser-only
counters. Comparison refuses a runtime, hardware, worker-option, or workload-schema
mismatch. Build fingerprints may differ because comparison exists to evaluate code
changes.

`--quick` is a smoke mode. It validates workload construction, execution,
calibration, and retained run artifacts with one isolated process, without
selecting or comparing an authoritative baseline. It cannot produce work-item
evidence or replace a baseline.

## Node 24.21 allocation-protocol-11 reference

The full-catalog protocol-11 reference is environment partition
`57c2416a5746aba9b80e57ef95210b88639edad093b759b31bb02a5459c6b95c`.
It measures the nine prepared release artifacts from pre-optimization source
`9357a4e74ec077fc408bd4360d6e9b2a8221cf80`. These were local tarballs, not
published registry artifacts. The optimized candidate did not supply this
baseline. Their extracted complete-dist totals match the preserved failed
protocol-10 release run `2026-10-23T09-49-05-386Z-110-2ba00f17`.

The isolated source snapshot uses its own extracted package dependencies.
Only `scripts/performance/{config,measurement,worker,check,run}.mjs` and
`scripts/consumer-install/check.mjs` are overlaid from
`1870761a6c09a85771d9ca461e81e66856437aad`, identically to the candidate.
Workloads, statistics and GC are unchanged. With Node 24.21.0, recording ran
`node scripts/performance/run.mjs record --all --certify --profile certification --prepared`,
then the retained report was promoted through `performance:promote`.

Run `2026-10-23T11-07-21-133Z-62-9eb020a2` completed ten isolated processes and
all 234 metrics. Its build fingerprint is
`8c3d1370252abea28617ef351a22ad86c90d13d8c9b1f1d8d3ddf787d11ddfbf`.
Historical protocol-10 partitions remain unchanged and cannot be selected for
protocol-11 comparisons. Timing, allocation and retention tolerance formulas
remain unchanged; replacing the measurement procedure requires a new compatible
reference, rather than rewriting old measurements.

The [October 23 comparison](release-2026-10-23-comparison.json) records candidate
`d6c2e0f596548cdf2e31e87f61b685a0006e5078`: ten processes, all 234 metrics,
a 5% timing band, and zero detected regressions. Median observations on this
Node/host/workload set are:

| Registered operation | Before | Candidate | Timing change |
| --- | ---: | ---: | ---: |
| Tabular warm resolution, 1,000 rows | 3.740 us | 1.284 us | -65.7% |
| Core indexed forward nearest, 2D, 1,000 points | 1.867 us | 1.563 us | -16.3% |
| Core packed nearest, 2D, 1,000 points | 2.896 us | 2.884 us | -0.4%, within noise |

Chart cached projection's fixed allocation loops show transient heap growth
falling from about 20.0 MB to 24.7–34.7 KB. These are heap deltas, not total
allocated bytes. Chart timing was more variable (up to 17.3% relative MAD), so
the allocation result is the stronger evidence for that correction. The earlier
candidate passed the global gate but slowed the small packed Core query;
alternating before/after probes reproduced that cost. Restoring its incumbent
public-result conversion boundary removed it before final certification.
The five historical footprint failures are resolved by the shared existing
package-admission policy described above, not by claiming those packages shrank.

## Historical Node 24.21 tagged-source certification reference

The protocol-10 full-catalog reference for Node v24.21.0 and its workload-file
fingerprint is environment partition
`b750109d2af09bf9d48a818e9fc7e6534a834b39ecf72af72ed6175a2dcbd323`.
It measures production builds of `release-2026-09-21.1`, source commit
`b14ae98749ee7845f3530e18d0f1fbd2c2ec124b`, not the release candidate.
Dependencies were installed from that tag's frozen lockfile. Product source,
package manifests and build tooling remained tagged; this is tagged-source
evidence, not an independently verified npm-artifact measurement.

The isolated reference used `scripts/performance/run.mjs` and `provenance.mjs`
from `03533c90a61d61f9bb42c4c9405d7a31fa067b53`. Those are the only runner
files changed since the tag. Workload definitions, schema, measurement,
statistics and GC protocols are identical; the runner overlay replaces
schema-only fingerprinting with workload-file fingerprinting and checks that
definitions stay unchanged during measurement. The preserved overlay has
SHA-256 `49f993189b3e41262fb02a15abc96b3ea787dce24a3fe345a37fb1d9cfdb824b`.

Recorded on 2026-10-06, the reference uses ten isolated processes, five batches
per process, `--expose-gc`, no `NODE_OPTIONS`, and all 234 metrics. The workload
fingerprint is
`cbf7f5d3252d241a095fd4a7bfb110b51151413cc00dd1b2b546064c0a2e3223`.
The selector file is
`all-owners__all-types__all-domains__all-scales__all-evidence.json`, SHA-256
`446d183e873136611bd63b866cf245502980e3d8bcf9c36849d92daf7966a5cc`,
and build fingerprint
`ed1d1681af88b247e2c89d333f2849badb22116297bbcba6b17765b4e5bcde99`.
Run `2026-10-06T07-34-32-819Z-39-866a66b0` was promoted unchanged through
`performance:promote`. Existing partitions and comparison ceilings remain
intact.

### Candidate comparison on 2026-10-06

The candidate runtime is
`03533c90a61d61f9bb42c4c9405d7a31fa067b53`. Commit
`900ab99652fd7f1070bf9a05b5fa6f984d9cb864` adds only the reference and its
documentation; runtime artifacts stayed unchanged during measurement.
`pnpm verify:release -- --unit performance-certification` completed ten
processes in run `2026-10-06T07-44-00-989Z-123-067b9fb9` and **failed** with
six regressions, reproducing the six findings from the retained earlier
candidate report. Runtime, hardware, worker flags, workload keys and protocol
metadata match the reference. Calibration is valid; the existing timing band
is 5% and the allocation band is 10%.

The generated [comparison](release-2026-10-06-comparison.json) uses the
production comparison kernel and preserves all 233 non-calibration metrics
and nine package footprints. Ratios below are candidate/reference; a ratio
above one means greater measured cost.

| Workload | Timing median ratio | Allocation peak-delta median ratio | Failed lane |
|---|---|---|---|
| Chart cached projection, 10k | 1.351 | 8.494 | Timing and allocation |
| Chart cached projection, 100k | 0.873 | 8.947 | Allocation |
| Chart cached projection, 1m | 0.912 | 7.811 | Allocation |
| Core indexed forward, 2d/1k | 1.046 | 1.238 | Allocation |
| Core nearest, 32d/1k | 0.081 | 2.386 | Allocation |
| Tabular warm resolve, 1k | 1.449 | Below comparison floor | Timing |

All package footprints are within the existing ceiling; the largest increase
is Chart at 1.25%. Core nearest 32d is substantially faster despite its
allocation regression. Allocation evidence measures repeated-operation heap
peak deltas, not retained leaks or per-call total allocated bytes.

Static contributors are the correctness changes that capture Chart projection
input before cache lookup (`152fb8243fe0d668516be194a5fed6d61dbfa84d`), capture
Core metric coordinates in an operation-local array
(`40fe58ea984dfebc3fe37e204d335f88203b2866`), and normalize Tabular requests
before warm-cache access (`d3f4e3b686d2b0b10344a1f7e56e13b7c51379c1`). This
comparison does not revert those protections or claim a completed repair.
Package publication was not dispatched because performance certification failed.

### Maintainer release decision — 2026-10-06

- Record ID / Work ID / Run ID: package-release-20261006-acceptance / package-release-20261006 / 20261006-publication
- Actor / role: Codex / release operator under direct maintainer instruction
- Inspected source and approved default-branch policy commit: `ef067f4e3ecc71b5148c73c7a832aa5ad434c197`
- Record schema: sectile-records/v1 checkpoint; independent review: N/A (direct maintainer release request, no independent approval claimed)

The maintainer accepted the measured costs above and explicitly requested
publication of the existing Sectile packages. This is a release-specific
acceptance of the six reproduced performance failures, not a passing
certification, repaired runtime, new baseline, or relaxed comparison ceiling.
Preserve the input-capture correctness protections and existing thresholds.
Chart allocation remains the principal measured cost; the allocation lane
does not establish a retained-memory leak. Browser and manual IME checks were
not run; the maintainer owns browser validation.

Deterministic release verification completed in local run
`2026-10-06T07-17-21-347Z-75`; the failed public-signature check was subsequently
repaired and passed in `2026-10-06T07-28-40-565Z-76`. Performance certification
remains Failed as recorded above. Those local verification records are not
registry publication evidence. Runtime source is unchanged since the measured
candidate; subsequent commits preserve evidence only.

Publication is Pending at this checkpoint. The root release command will
produce the package versions, source commit and tags; GitHub Actions will pack,
publish through OIDC and compare registry SHA-512 integrity against the packed
artifacts. Public documentation remains local-only. This release does not
include new theme or Vue UI packages. Confirm the completed Actions run and
registry artifacts before reporting released status.

### Published-artifact verification — v1

- Record ID / Work ID / Run ID: package-release-20261006-published / package-release-20261006 / 20261006-publication
- Verifier / role: Codex / Verifier and release operator (no independent review claimed)
- Verified at: 2026-10-06T08:41:18Z
- Phase: Published artifact
- Source full SHA: `c8cf39be109bebe08c30b9adf05cbe143b3c6925`
- Template version / approved policy commit: sectile-records/v1 / `ef067f4e3ecc71b5148c73c7a832aa5ad434c197`
- Accepted criteria: the release-specific maintainer decision above; publish existing packages and keep public documentation local-only.
- Environment: WSL Linux, Node v24.21.0; clean source snapshot.

[Release Actions run 37435427292](https://github.com/sectile/sectile/actions/runs/37435427292)
completed successfully. The [GitHub release](https://github.com/sectile/sectile/releases/tag/release-2026-10-06.1)
was published at 2026-10-06T08:40:22Z. Its eight tarballs were downloaded from
`npm-packages-release-2026-10-06.1` (artifact SHA-256
`67d402b7d5b06de5376ae0ae2761276a43e47634df4457fb1a2e5345968ba66f`,
Actions retention: seven days). A direct registry read and the production
`assertRegistryArtifact` helper confirmed each package name, version and
SHA-512 against the actual tarball bytes. Every npm `latest` tag matched.

| Package | Version | Verified registry integrity |
|---|---|---|
| @sectile/core | 0.14.8 | `sha512-2oSFyD1YU4QDd0PI5SmOQ7bragltPpsQmevIB8wZj7uk4fbxrOtq6y6/M8PwuK6fKBq/UtkJyMEmPWs192uwtQ==` |
| @sectile/chart | 0.15.7 | `sha512-3RaZ846eIBzzWmKfsDKTDjzWAzYK2tXcMmIifSySJ/mX1mnoHWhzfaVBJjWojy3/bsbkf2iUF+xznCKtFr9o4A==` |
| @sectile/form | 0.14.10 | `sha512-NGvNiZBwMpcat3tu7+ctz/gaPwnm4k1PCrYxW7HQlm7gi7b5I18nZMrx+3ncl7lC4i33j3VcOpjSD1UakgylWA==` |
| @sectile/temporal | 0.14.10 | `sha512-J1ZG9gCdtDWFA+vhg+hSr81S3KSIZ2usMF1yeS3CeKMlXafJAVE1K9xD+ChEI6Z1WqEQc1vu0da6joPf/0Vb8w==` |
| @sectile/virtual | 0.15.6 | `sha512-5MZtMaU0YX2cwE8npk3kOKHPBlfefKm2jkPK2CCpXLyXWvAAYMMrHk4d7XVe7WChKVhCdKfNAgPQAqt1kKnIRA==` |
| @sectile/tabular | 0.16.3 | `sha512-FrQXN05A2IVQZ19el/gHMR1jKdRZob39CE+CHNXcw7Zx7yhj/rMSWPFm6sGUDo0+10AR3xT4/sjWJAh2rSPsdg==` |
| @sectile/dom | 0.18.3 | `sha512-vKesHOfOYx/h/OeOiKqqod/t0Mj8YEhwQVJJs6GXfYpW5AHvupTgJmNtZcObyooHOwjhi/y6F9A8+CB1t0d5mw==` |
| @sectile/vue | 0.18.3 | `sha512-GncoW4JZ4VKk38ZlD+fHGHh78xROinR7a+pQ4RZQoXu8lhgfibmzBj/GiU9G/P0zqicCYWHzdemWmB41zvKu+w==` |

GitHub Pages API readback returned HTTP 404. Terminal was unchanged and was
not republished. Publication and registry verification: Passed. Statistical
performance certification: Failed, accepted for this release only. Browser
and manual IME validation: Not run. Conclusion: the requested package release
is published and verified; performance remediation is not claimed. Local
tarball copies remain under `.tmp/release-artifacts-20261006` as supplemental
evidence; exact registry identities above survive Actions artifact expiry.

The local candidate report has SHA-256
`f4e686fddb32fb4b11ad88735346282be2e1a7ea1a5bdd11cbf61464e382bb21`;
the canonical comparison has SHA-256
`af2e7fcdeb6bc2fd3861770fc23c1bf35e898a469f1a7fd21a513e343a2df8aa`.
Raw worker reports and the instrumented reference worktree remain local under
`.tasks` and `.tmp`; the reference, generated comparison and source identities
are preserved in this repository. No native-browser or IME result is claimed.

## Schema 7 published certification reference

The preserved published-artifact reference for schema 7 is environment partition
`f6e20f816693ec2b0bbdb67eacb8e90b20ce625ee6bd98fa11833f2b73949b52`.
It was recorded on 2026-09-13 from the exact latest independently published npm
artifacts listed below, not from the release candidate. Every package tag is an
ancestor of the candidate and every tarball was checked against npm registry
integrity before extraction into an isolated dependency root. The measurement
harness was copied unchanged from `80465aad0426969de7d54c3d8ce4ec36b25b1c81`.

The reference uses performance schema 7, measurement protocol 10, statistics
protocol 2, GC protocol 2, the effective worker runtime options
`--expose-gc` / no `NODE_OPTIONS`, ten isolated processes, five batches per
process, and the full 234-metric catalog. Its selector file is
`all-owners__all-types__all-domains__all-scales__all-evidence.json`, with SHA-256
`dff7d8d58681dbec1d7e8981051644b6244ff4e3809de7958cf0692fc87fabd9` and build
fingerprint `258eb923f10cfe5c3b1a608bee6493b72a61d55593409f0a73df3adefd0f8e10`.

| Published artifact | Version | Tarball SHA-256 |
|---|---|---|
| `@sectile/core` | 0.14.5 | `0d3ab99005cf3041505ebaf82078040fccaf1e6e9653f112a374a38e35c537bb` |
| `@sectile/chart` | 0.15.3 | `fd9269634a531ec5cf72e0488e6148945f38e54647a5c20b56ed1225f2d8c440` |
| `@sectile/form` | 0.14.7 | `cf1d983c9840c217b07b1aba950faebbb8402ad73a9961a9901e7081b4fe6aea` |
| `@sectile/tabular` | 0.15.2 | `a4d677163e262381b7c9e13312cad321d1430f2ee33f1e63c5f374fe49af1c81` |
| `@sectile/temporal` | 0.14.7 | `e2811eeabb392dcf746d489b6e15986945a2c7f3ba052e43e5d6a7c02cb53f50` |
| `@sectile/virtual` | 0.15.2 | `58196f7929736b48b5713928d1c1290b236cc97d32aa2e6ffebc998b83e94305` |
| `@sectile/dom` | 0.17.0 | `b24fa2c0b42eb7702d132832e8e89dc8c38f6228443d9f2f9ca4a58024f66547` |
| `@sectile/terminal` | 0.14.6 | `9496ccfe56c740b5e98c276083f85b13fc252b40745763ec0a7b644efe76e484` |
| `@sectile/vue` | 0.17.0 | `c0238924373a9c68540fc3cfe4fe2e47006b7f59a6fd92917e9e451a9876f77a` |

The candidate certification report from run
`2026-09-13T09-44-46-759Z-641007-2bcae2e5` has SHA-256
`f438915645ba1f3062a538e45f1fdc9a54c62d1eb27b8cf6d53bbb79a378fd60`
and build fingerprint
`523e61c32b6fe2b51abbd49c5700c226f5153755acd3ef9c81ad46d7f6531bef`.
Direct comparison against the published reference passed all 234 metrics with
zero timing, allocation, retained-heap, or package-footprint regressions under
the calibrated five-percent certification band. The largest package-footprint
increase is Vue at 1.67 percent, followed by DOM at 1.46 percent.

## Recovered full certification reference

This preserved reference predates performance schema 7 worker-runtime provenance.
It remains historical evidence but is intentionally not comparable with or selectable
for schema 7 reports; authoritative comparisons require a newly recorded baseline
from the exact worker runtime environment.

The full reference in environment partition
`933652c83112df2b038ebf25ee0f49bb867b465e448838e959f3227b14ab8380`
measures the published package state at `release-2026-09-05.2`
(`b87e69be6fec8dd7071010f5185911fb74b9c970`). The exact npm artifacts below
were checked against registry SHA-512 integrity and their Git release manifests,
then extracted into an isolated root with local dependency links confined to
that artifact set. The measurement harness, root tool manifest and lockfile
were copied unchanged from `4a516d8c113d569eede553b110bcca90d91058b4`.
This measures previously shipped JavaScript with the current protocol.

The reference uses measurement protocol 10, statistics protocol 2, GC protocol
2, ten isolated processes and the full 228-metric catalog. Its selector file is
`all-owners__all-types__all-domains__all-scales__all-evidence.json`, with SHA-256
`13adedda5d51de1bbbae5140eb47f33bc516a3008a801629691de16b799d5314` and build
fingerprint `071f66ae6f28794953f1ed84313ee84fc94a9cac135b851183f027f61ad64476`.
The report was promoted unchanged through the existing `performance:promote`
command. Earlier environment partitions remain intact.

| Published artifact | Version | Tarball SHA-256 |
|---|---|---|
| `@sectile/core` | 0.14.2 | `78b407477a7f4c02b25fd403938828f0e6a787016370c55b1ab59b9e12c57fda` |
| `@sectile/chart` | 0.15.1 | `62c5359ed5528aa1b74581daae00ee8e7fc5855282e9aeb3ff3a7db9693cc526` |
| `@sectile/form` | 0.14.2 | `f92dd446304dcf54139971015b31c7de80563231be1d07f2d2f83544f9f506eb` |
| `@sectile/tabular` | 0.15.0 | `690cd1bebb607db900c6eefb529732ec9cb5ab8f6bc83178ba172dd31640f451` |
| `@sectile/temporal` | 0.14.2 | `a39195f020906039022930dbc6ccbe3cab49a47b92af3f1b975278b87b70eb28` |
| `@sectile/virtual` | 0.15.0 | `e854914da82028107efc1eab558ddbe20699685257e7726e5133af63ff6eccdd` |
| `@sectile/dom` | 0.16.1 | `3076541d7477308b3cc119ab6f273caa707e8e0f5ab11ff2730abb5652cae707` |
| `@sectile/terminal` | 0.14.2 | `4a95755492312d82f4dbc711668d97fde0237ed9694379e7f1d56df23e33ee00` |
| `@sectile/vue` | 0.16.1 | `d59599eef451ebf4e7bfcbda420f41e0ffef5d5451ad4ac2baad336f4a36874b` |

The preserved current report from run
`2026-09-07T12-50-43-241Z-136859-cf8a2a0f` has build fingerprint
`8cda85c3456d5eda10c0a21223ddb5ed25eccebdbb089927623ff74feb4b231c`.
Its runtime, hardware, harness and protocol metadata match this reference.
The original schema-6 report validator and comparator passed with zero regressions,
including the nine package footprints, using the existing calibrated 5% band and
existing memory-comparison rules. Schema-7 baseline selection deliberately does not
resolve to this reference because its measurement-worker runtime options were not
recorded.
