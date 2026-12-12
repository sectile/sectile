---
title: Tabular async-first budgets
description: Package ceilings raised by the implementation units of the Tabular async-first contracts.
---

# Tabular async-first budgets

Status: Accepted
Date: 2026-12-12

## Context

[Tabular async-first contracts](tabular-async-first-contracts.md) adds code to packages whose ceilings had almost no headroom when the work started (measured on `fac96a716`: Core JavaScript 108 bytes, Tabular JavaScript 1,101 bytes, Virtual JavaScript 850 bytes). Each implementation unit records its own measured increase here, per `docs/agents/rules/packaging.md`: the previous ceiling, the measured delta, the contributors, the alternatives considered and the new ceiling. Package-local JavaScript ceilings are strict upper bounds on the unminified `dist` JavaScript of the package.

## Core text matching (Q9)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Core package JavaScript | 474,000 B | 473,891 B | 480,257 B | +6,366 B | 481,000 B |

Contributor: the new `@sectile/core/text-match` subpath (`createTextMatcher`, `tryCreateTextMatcher`), a single module with its jamo tables, the Knuth–Morris–Pratt scanner and its documentation comments. No existing module changed size apart from two error codes in the type-only `error-code` module.

Alternatives considered:

- Keeping matching in Opus, where it was before, fails the record's server requirement (A9): Tabular `contains`, `starts-with` and `search` must run without Vue, and a domain must not import a host.
- Placing it in Tabular would leave Opus Combobox, TreeSelect and the command palette with a second implementation of the same semantics, which `docs/agents/rules/architecture.md` treats as a blocker.
- Precomputed lookup strings instead of the arithmetic syllable decomposition would trade a few hundred bytes of code for larger tables and a per-call allocation, which the strict cost contract rules out.

Consumer impact: the subpath is focused, side-effect free and imported only by consumers that match text; root and other subpath closures are unchanged. Opus loses its own helper (`isSearchMatch`, about 1 KB of source) and imports the Core subpath instead.

## Built-in sort and filter policies (Q1–Q6)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 178,000 B | 176,898 B | 187,171 B | +10,273 B | 188,000 B |

Contributors: the `@sectile/tabular/policies` module (4.6 KB: four comparators, nine predicates, the compile step per frozen descriptor), the decorate-sort-undecorate client sort with null placement and comparator failure handling in `source/source.js`, the `toggle-column-sort` cycle and eviction rule in `profiles/table-state.js`, the `set-filter`, `remove-filter` and `clear-filters` events and the change-reason mapping in `profiles/data-table.js` and `source/query.js`, and capability enforcement in `model/model.js`.

Alternatives considered:

- Shipping the policies from the root or `./source` entry would raise no new subpath but would put them in every source consumer's closure; a separate subpath keeps the 4.6 KB out of consumers that supply their own policies, and the tree-shaking gate would not see the saving otherwise.
- Dropping the date fast path and the per-kind compile step would save a few hundred bytes but measured 8 times slower for 100,000 dates (314 ms against 37.5 ms) and re-parsed filter values per record, both of which the strict rigor rules out.
- Sorting with `getValue` inside the comparator, as before, is the smaller code but made 2,257,800 reads for 100,000 records; the read-once index sort is the contract in the record (Q5).
- Leaving the toggle in DOM would have duplicated the cycle in Vue and Terminal, which the architecture rule forbids; the profile owns it.

Consumer impact: root and other subpath closures grow only by the event handling in the profiles; the policies subpath is imported on demand. The ceiling keeps about 830 bytes of headroom.

The consumer install baseline (`verification/consumer-install/baseline.json`) was re-recorded after this unit, because its relative 5% payload allowance for `@sectile/tabular` (packed JavaScript 319,957 B to 335,304 B across the install categories) no longer held. The alternative of tightening the unit to fit the old allowance would have meant dropping the policies subpath or the read-once sort, both rejected above. The same recording also carries the Core text matcher recorded by the previous unit.

## Load status, failed requests and announcements (A1–A4)

| Package and category | Previous ceiling | Before | Measured | Delta | New ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tabular package JavaScript | 188,000 B | 187,171 B | 190,192 B | +3,021 B | 191,000 B |

Contributors: `getTabularLoadStatus` with its blank-search rule in `model/model.js`; the `failed` request state, `failRequest` and the settle path with `announceSettledLoad` and the stored dedupe key in `profiles/data-table.js` and `profiles/table-state.js`; the shared request-outcome path in `profiles/grid.js`, which serves DataGrid and DataTreeGrid.

Alternatives considered:

- Storing the status in `TabularState` would save the derivation function but add a field every transition must keep consistent with the request state and the accepted view; deriving it costs about 700 bytes and cannot disagree with the data.
- Leaving the announcement dedupe to each host would save about 500 bytes here and duplicate the rule in DOM, Vue and Terminal; the stored key keeps it portable and survives a retry after failure.
- Keeping failures out of Tabular, as the previous Vue-only `error` ref did, would drop the `failed` state and `failRequest`, but then the initial-versus-refetch distinction, the retryable flag and the announcement could not be portable, which the record requires (A2, A4).
- Sharing one outcome path between the table and grid profiles instead of two copies is already applied.

Consumer impact: the root closure grows by the status derivation and the failure path; subpath closures are unchanged. The ceiling keeps about 800 bytes of headroom. The consumer install baseline was re-recorded after this unit.
