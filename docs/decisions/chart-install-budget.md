# Chart install budget

Status: Accepted
Date: 2026-09-02

## Context

The Chart model and projection changes add two required runtime kernels:

- raw model and patch cardinality preflight, including the non-variadic large-insert path;
- `cloneChartProjection()`, which isolates every public binary buffer while preserving the zero-copy borrowed projection path.

The packed-install check applies a five-percent plus 32-byte tolerance to each package category. The measured Chart runtime and source-map categories exceeded their previous effective gates; Chart declarations, other files, the tarball, every installed dependency tree, and every other package remained within their existing gates.

## Decision

Update only the two exceeded Chart category baselines. Do not refresh unaffected package or category budgets.

| Category | Previous baseline | Previous effective gate | Measured | Delta | Approved baseline | New effective gate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Runtime JavaScript | 192,559 B | 202,219 B | 203,274 B | +10,715 B (+5.56%) | 203,274 B | 213,470 B |
| Source maps | 146,400 B | 153,752 B | 154,278 B | +7,878 B (+5.38%) | 154,278 B | 162,024 B |

The measured category file counts move from 16 to 17. No runtime dependency is added.

## Consumer impact

Consumers that install `@sectile/chart` receive 10,715 additional bytes of uncompressed runtime JavaScript and 7,878 additional bytes of source maps relative to the previous baseline. Source maps are publication/debugging artifacts rather than executed code. The clone path allocates only when explicitly requested; ordinary controller projections retain their existing cached, borrowed-buffer path. The preflight path replaces late rejection and an uncontained large-insert `RangeError` with bounded validation.

The existing Chart tarball budget remains unchanged because the measured tarball stayed within its prior gate. Bundle fixtures separately cover the focused projection-clone surface, and no unrelated install baseline is changed.

## Chart families and Form configuration diagnostics, 2026-12-06

The new Chart families add packed fills and strokes, shared renderer paths, and three focused layout entries. The table records the packed payload categories that exceeded the previous gates. npm and pnpm both installed the ordinary Vue consumer without adding optional Chart or Form peers. Independent Vite and esbuild fixtures verify that a Cartesian controller import excludes the hierarchy, flow, and radar engines and that each focused entry retains only its own engine.

| Package and category | Previous baseline | Measured and recorded |
| --- | ---: | ---: |
| Chart runtime JavaScript | 228,314 B | 317,631 B |
| Chart declarations | 57,171 B | 79,419 B |
| Chart source maps | 173,458 B | 245,202 B |
| DOM runtime JavaScript | 1,052,017 B | 1,106,310 B |
| DOM source maps | 797,536 B | 840,204 B |

The package-local Chart JavaScript cap is 320,000 bytes. The Form state adds one reserved configuration issue and checks the submit generation before replay. Its incumbent runtime measures 74,961 bytes, so the package-local cap is 75,284 bytes. The Form packed-install categories pass their existing budgets. The existing five-percent category tolerance and optional-peer rules apply to the measured baselines.

## Opus owner extensions, 2026-12-11

Moving Opus behavior into its owners adds public Chart and Temporal API: clock-aligned temporal ticks, treemap spacing, the column and axis-band queries, the candlestick layer (B5, B6, B1, B2, B7 in `docs/engineering/proposals/ui-consolidation-audit.md`) and the time-range picker model (B34). Only the categories below exceeded their gates; every other package, category, tarball and install tree passes its recorded baseline, which stays unchanged.

| Package and category | Previous baseline | Previous gate | Measured and recorded |
| --- | ---: | ---: | ---: |
| Chart declarations | 83,262 B | 87,458 B | 88,877 B |
| Temporal declarations | 61,577 B | 64,688 B | 64,861 B |
| Temporal source maps | 100,289 B | 105,336 B | 105,734 B |

Chart runtime JavaScript measures 332,399 bytes against its 335,987-byte gate, and Temporal runtime JavaScript 137,703 bytes against 138,299. The package-local caps move to 333,000 bytes for Chart and 138,000 bytes for Temporal. No runtime dependency is added. Opus measures smaller than its baseline in every category because its own geometry and paint-coordinate rebuilds were removed.
