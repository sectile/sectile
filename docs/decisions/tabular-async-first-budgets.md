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
