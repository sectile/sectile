# Proposal: consolidate the UI repository as `@sectile/opus`

Status: Ready for release (S, P1 to P5, the audit fixes, D8, and P7 on `main`;
P6 waits for the maintainer to run `pnpm release`)
Policy revision read: `12ef57ded` (`main`)
Inspected sources: `sectile/sectile@12ef57ded`, the UI repository at `e20c987ec` (release `0.12.1`)

## Goal

Move the separate UI repository into this repository as a first-party styled tier,
`@sectile/opus`, with its full history. After consolidation, give its design
tokens and classes Opus names. Sectile and its packages do not refer to the
source project; its look is the Opus default theme.

Non-goals for the consolidation itself: changing component behavior, redesigning
tokens, merging the two documentation sites, or moving semantics out of the
existing owners.

## Maintainer decisions

Recorded 2026-12-10:

1. UI is adapted to Sectile while it is imported, on the import branch in this
   repository. The UI repository receives no alignment work and no sunset
   changes from this plan.
2. Before the import, Sectile adopts one file naming rule (phase S) that the
   imported UI files also follow. Sectile keeps its layer folders; only file
   names change.
3. The rule names the complete subject first and adds a role after a dot. It
   does not adopt UI's mechanical "first word boundary becomes a dot" rule.
4. The UI repository receives no further updates until the move. P3 imports its
   final `main`, and UI file names are corrected on the import branch (A14).
5. The package is `@sectile/opus`, after opus sectile, the finished inlay
   assembled from cut pieces. It is a styled Vue tier and stays Vue-only:
   another framework would need its own styled package, not an addition to this
   one. A generic name such as `@sectile/ui` would suggest a framework-neutral
   package, and `@sectile/vue-ui` was declined. The package description, its
   peers, and its README state that it is for Vue.

## Current facts

| Fact | UI repository | Sectile |
| --- | --- | --- |
| Packages | `packages/ui`, `apps/docs` (Nuxt) | nine product packages, `docs` (Vite), `tools/tooling` |
| Size (measured at `88cced7`) | ~40k lines, 171 Vue SFCs, 31 CSS files, 34 test files, 7 exports | ~130k product source lines, 664 `.ts` source files |
| Sectile usage | public exports of `vue`, `chart`, `temporal`, `virtual`, `core`, `form`, `tabular`; no `dom` import | — |
| Pinned versions | latest releases (`vue@0.30.2`, `chart@0.19.0`, `core@0.17.0`, …) | `workspace:*` internally; `main` has unreleased breaking `1e04eec74` |
| Removed APIs still used | `@sectile/vue/rating` (`selection/rating.ts`), `@sectile/vue/stepper` (`navigation/tabbed.composition.ts`), `@sectile/vue/toggle-group` (form props to be checked) | removed or narrowed by `1e04eec74` |
| Implementation paths | `apps/docs/build/public-api-types.ts` names `@sectile/vue/dist/…` and `@sectile/form/dist/…` declaration files | boundary check rejects `dist` specifiers |
| Build | `vite build` + `vue-tsc` + PostCSS token plugin | `sectile-build production` (tsc only, no SFC/CSS) |
| Tooling | `devtools` runner, `scripts/verify.py`, pnpm 12.26.0 with `catalog:`, Node 26.x | root `scripts/`, pnpm 11.29.0, Node >= 24 (CI 24.x) |
| File naming | dot-separated subject and role; only the first word boundary becomes a dot (`AGENTS.md`). All 210 renames in `c98487a33` replaced exactly the first hyphen, and no file keeps a hyphen before its first dot. | kebab-case; no dotted source names |
| Peers | `nuxt` (required), `vite`, `vue`; `vue-router` is a dependency | — |
| Tokens | ~470 `--ui-*` variables; `style-metadata.ts` + `defineTheme()` | — |
| Brand coupling | package name, Vite/Nuxt plugin names, `configKey`, theme `Symbol`, link key, generated `.d.ts` name, brand-named style-token at-rule (~8 files) | — |
| License | Apache-2.0 (+ NOTICE) | MIT |
| Responsibility and boundaries | UI logic that duplicates, lacks, or bypasses a Sectile owner; recorded in [ui-consolidation-audit.md](ui-consolidation-audit.md) at `e20c987ec` | Resolved after the import, not before |

## Strict design gate

Packaging, package boundaries, and consumer install/bundle cost are all
affected, so this work is strict.

1. **Operation kind and owner.** Package consolidation plus a new presentation
   tier. `@sectile/opus` owns visual composition, styling, tokens, themes, and
   framework integrations (Vite/Nuxt). It owns no portable transitions; all
   interaction semantics stay with Core, domains, DOM, and Vue.
2. **Cardinalities.** One new published package, one new docs app, ~171 SFCs,
   ~470 tokens, 31 stylesheets. Phase S renames 146 of Sectile's 664
   source files. The consumer-facing cost is bundle and CSS size, bounded by the
   existing component set.
3. **Bounds.** No runtime algorithm changes. Consumer closure and bundle bytes
   for existing Sectile packages must not change; phase S changes module paths
   only. Measure `@sectile/opus` JS/CSS raw/gzip/brotli and install footprint as
   new baselines; they are not compared against ceilings of the source package,
   since none exist.
4. **Frequency.** Build-time and component-render work only; unchanged from the
   current package.
5. **Existing APIs considered.** UI already consumes public exports only, except
   the docs build file above. During the switch to the workspace API, any
   UI-local logic that duplicates an owner export is replaced by that export
   (architecture rule reuse order).
6. **Public API and lifecycle.** New package name and renamed integration
   identifiers form a migration surface for consumers of the source package; no new
   long-lived resources. Phase S keeps every public subpath name; only `dist`
   file locations behind them move.
7. **Close evidence.** Listed under Validation at close.

Dependency direction after consolidation:

```text
Opus ──> Vue + Core + domains   (public subpaths only; never DOM internals or another host)
```

## Implementation decisions

Confirmed by the maintainer on 2026-12-10, as recommended:

| ID | Decision | Confirmed |
| --- | --- | --- |
| D1 | License | Relicense UI as MIT. All 751 commits of the UI repository (read with `gh` at `e20c987ec`) have one author, the maintainer, who confirmed the relicense; the Apache-2.0 `NOTICE` names the source project as copyright holder. The package carries an MIT `LICENSE` with the copyright line `Copyright (c) 2026 jinyongp`, matching the repository `LICENSE`, and no `NOTICE`. The docs catalog's own MIT `LICENSE` stays. |
| D2 | First `@sectile/opus` version | `0.1.0`, an independent version line like every Sectile package; it does not continue the source package's `0.12.1`. Amended in P5 from `0.13.0`. Release planning reads the explicit `publishedPackageDirectories` list, so Opus joins it only in P5; at that point it needs a seed tag, because a package without a tag must match the last joint release `v0.14.1` and count every commit since it, and the imported UI history is not part of that release. The manifest starts at `0.0.0`, and the local tag `@sectile/opus@0.0.0` marks the import commit `e458aca67`, so the first plan counts only the commits made in Sectile and bumps to `0.1.0`. |
| D3 | Docs app location | New workspace glob `apps/*` with `apps/opus-docs`; keep Nuxt for now. `check-workspace-boundaries` scans only `docs`, `packages`, `benchmarks`, and `tools`, so it must also scan `apps`. Amended 2026-12-11: the app is `apps/docs`, package `@sectile/docs`, because the rest of the Sectile documentation moves into it later; the earlier site in `docs` becomes `@sectile/legacy-docs` until then. Older entries below keep the `apps/opus-docs` path they were written with. |
| D4 | Toolchain | Opus adopts Sectile's pnpm and Node policy on import; drop `devtools.toml` and `verify.py`; replace `catalog:` specifiers. Confirm on the import branch that no Node 26-only API is used. |
| D5 | Integration peers | `nuxt` and `vue-router` become optional peers; the link component stays injection-based. Amended in P5: `vue-router` is no peer at all, because no Opus module references it. |
| D6 | Docs domain and old package | Out of scope: the old package and its deployment are not handled from Sectile (amended by D10 and in P6). |

Confirmed by the maintainer on 2026-12-10, after the import began:

| ID | Decision | Confirmed |
| --- | --- | --- |
| D7 | Export policy (A7) | Keep the root entry and add one subpath per public component family beside it, such as `@sectile/opus/button`. Auto-import keeps using the root registry. |
| D8 | Locale (audit E) | English is the default and only fallback; other languages are configurable, and Korean ships as a provided locale. Dates, numbers, and time zones follow the caller's locale instead of fixed `ko-KR` and `Asia/Seoul`. The runtime message layer (Opus-owned or `vue-i18n`) is chosen during that work under a dependency review. [x18n](https://x18n.dev/) is a development and CI tool for locale resources, not a runtime library; its use for missing, unused, and mismatched keys is reviewed in the same work. |
| D9 | Docs site language (A12) | Korean only, as it is today; an English site with locale routing is not planned, because translating its prose and examples is out of proportion to the release. The built-in text of the package is English by default (D8), and the site passes `koMessages`. Engineering records are English. |
| D10 | Docs hosting | Follow Sectile's current docs practice; Sectile has no docs deployment, so P6 adds none and leaves the old deployment alone. |
| D11 | Source maps for Vite output | JavaScript with original source has an external map. Modules without original source (SFC wrappers, barrels, plugin helpers, `auto.imports.js`) have no map: the tooling removes empty maps and their `sourceMappingURL` comments, and the source-map policy requires maps only where a source exists. |
| D12 | Compiler strictness (A2) | Every Sectile base option except `isolatedDeclarations`, which `vue-tsc` declarations do not need. `skipLibCheck` stays on for the integration entries. |
| D13 | Name prefixes | Components keep the `UI` prefix (`UIButton`). Design tokens become `--opus-*` and CSS classes `opus-*`, renamed together with P7. |
| D14 | Order before the first release | The audit fixes (groups A to E) and P7 land before P6, so `0.1.0` ships with the final boundaries and token names. |

## Phases

Work lands as commits on `main`; there are no pull requests. Each S commit
lands on its own and leaves `main` building and checked. P2 to P4 are prepared
on a local import branch and land on `main` together once the P5 gates pass.

Order: S, P1, P2, P3, P4, P5 (merge to `main`), the audit fixes from
[ui-consolidation-audit.md](ui-consolidation-audit.md), P7, then P6 (D14).

### S. Sectile file naming (before the import)

The rule is recorded in `docs/engineering/naming.md` ("Source file names") and
covers `packages/*/src/**/*.ts`; layer folders do not change. In short: a file
is `<subject>[.<role>].ts` with the complete subject in kebab-case; a public
entry file is named after its subpath; a role alone is not a name; file names
are unique within a package, and a layer role applies to every subject file in
its layer folder. Test file names are outside phase S.

The role list and the rename map live in
`verification/package-structure/file-names.json`. The map holds 146 renames:
core 44, dom 31, vue 20, temporal 16, chart 13, virtual 8, form 6, tabular 5,
terminal 3. Applying the map to the current tree satisfies every rule above.

- **S0. Rule and rename map (docs and data only).** `naming.md` section and
  `file-names.json`.
- **S1. Check.** Add the file-name check to the existing package-structure
  check, not to a new script. It reads `file-names.json`: the role list, and the
  pending renames as the only accepted violations. Confirm that every inventory
  naming source or `dist` paths regenerates through its update mode.
- **S2. Renames, one commit per package, in dependency order:** core → chart,
  form, tabular, temporal, virtual → dom → terminal, vue. Each commit contains
  `git mv`, import specifiers, `exports` targets, regenerated inventories, the
  package's layouts in `package-structure.md`, other documentation paths, and
  removal of the package's pending entries, with no other content changes.
  Affected inventories include the package-structure manifest, algorithm reuse,
  complexity contracts, semantic authority, representation crossovers, core
  layers, entrypoint migrations, consumer bundles, and breaking-change
  baselines.
- **S3. Enforce.** When no pending rename remains, remove the map from
  `file-names.json` and make the check enforcing.

Bulk path rewriting in S2 needs explicit authorization when it starts.

Progress: phase S is complete on `main`. S0 is `6e24f1224` and S1 is
`f418eefc2`. S2 landed as `f598ab043` (core), `0d217ff34` (chart), `86c49d647`
(form), `e702d32fa` (tabular), `a8bb08cfd` (temporal), `fa57f3c97` (virtual),
`9d116f151` and `51c4d091f` (dom), `45036aeb7` (terminal) and `26bf9daef`
(vue). Beyond paths, S2 raised Chart's JavaScript ceiling by 500 bytes for its
longer specifiers (`package-boundary.md`) and corrected two consumer-bundle
guards that named renamed files. S3 removed the rename map, and the check now
rejects every naming violation.

### P1. Tier and authority definitions (docs and policy only)

- Update `docs/engineering/package-boundary.md` and
  `docs/agents/rules/architecture.md` with the styled tier, its dependency
  direction, and authority (presentation only).

Progress: done on `main`. The other items first planned here need the package
in the workspace, because `semantic-authority.json` and the package-structure
manifest validate each package's `package.json`. They move to P3 (authority and
structure classification, `packages/opus/AGENTS.md`) and P6 (README package table
and host coverage, once the package is published).

### P2. Tooling for SFC and CSS packages

`sectile-build` compiles TypeScript only, and Sectile Vue has no SFCs. Extend
`@sectile/tooling` instead of adding a parallel build (tooling ownership rule):

- add an SFC-aware production/verification mode that resolves the caller's
  declared `vue`/`@vue/compiler-sfc` and `typescript`;
- keep the PostCSS token plugin as package-local source in `packages/opus`;
- extend `sectile-check-build` reproducibility coverage to emitted CSS;
- reuse `sectile-typecheck-sfc` for declaration checks.

Decide bundled versus per-file output first (A6); it determines A3. Prove the
effective output against the current `vite build` output (export map, emitted
files, declarations, CSS) before switching.

The parity proof builds UI, and UI is built only inside this repository, so P2
runs on the import branch after the P3 merge and A14, before the other
adaptation commits.

Done on the import branch (A6 decided by the maintainer on 2026-12-10: Vite run
by the shared tooling):

- `sectile-build` treats a package with a `vite.config.ts` as an SFC package.
  It runs the package's Vite config through the caller's `vite`, then emits
  declarations with the caller's `vue-tsc` from `tsconfig.build.json`.
- The tooling fixes the output policy: `dist`, one module per source module
  under `src`, ES2022, external source maps without `sourcesContent`, no JSDoc
  comments, Vite's JavaScript minifier off, and the shared whitespace
  compaction afterwards.
- The stylesheet keeps Vite's minifier and the package's own `cssTarget`, the
  Vite 8 baseline browsers, so the CSS output does not change.
- SFC packages build production output only. Opus tests run against `dist`.
- Vite emits no map for modules without original source (barrels, plugin
  helpers, and the generated `auto.imports.js`) and empty maps for SFC wrapper
  modules. Compaction leaves both as emitted. D11 settles the policy: P5 makes
  the tooling drop the empty maps and the policy check accept sourceless
  modules without a map.
- The build guard accepts a package that declares `@sectile/tooling`, instead
  of a `@sectile/` name, because Opus keeps its old name until P4.
- Opus declarations come from one `tsconfig.build.json` that extends a new
  `tsconfig.json`. `skipLibCheck` is on because the integration entries reach
  Nuxt and unplugin declarations that do not check without their optional
  peers. The former integrations project is removed. A2 revisits these
  settings. The docs public API reader still loads that project by path (a
  boundary fix after the import) and now states its own in-memory emit
  options, since the project no longer carries them.
- `check:styles` no longer runs inside the Opus build; P5 runs it.
- `sectile-typecheck-sfc` uses the TypeScript 7 bridge, which Opus adopts with
  A4 (done; see the A4 row).

Parity against the Vite build of the same tree:

- File set: the same 885 files, plus 512 source maps.
- `styles.css`, `base.css`, `style.manifest.json`, and `public.registry.json`
  are byte-identical.
- All 521 modules import in Node with the same export names.
- 349 of 360 declarations are identical. The other 11 differ only in the order
  of union and object members, because the entries now share one program.
- JavaScript grows from 1,064,594 to 1,247,926 bytes, because identifiers are no
  longer mangled. Consumer bundle sizes are measured in P5.
- The Opus tests, docs build, `check:references`, and docs typecheck pass, and
  `sectile-check-build` reproduces the output.
- The nine TypeScript packages get the same compiler arguments as before in
  both modes.

### P3. History-preserving import and adaptation

1. In a scratch clone of the UI repository, run
   `git filter-repo --to-subdirectory-filter <tmp>` and move `packages/ui` to
   `packages/opus` and `apps/docs` to `apps/opus-docs`.
2. Merge into a local import branch with `--allow-unrelated-histories`.
3. Remove `devtools.toml`, `scripts/verify.py`, and the repository-level
   workflows; map `check-copy`, `check-styles`, `check-catalog-references`,
   `check-docs`, and `check-npm-types` either to package-local commands or to
   root `scripts/` when they inspect across packages.
   Done on the import branch:
   - `check-copy` became root `scripts/check-copy.mjs` (`pnpm check:copy`),
     scoped to `packages/opus` and `apps/opus-docs`, because Sectile's own
     docs use the middle dot.
   - `check-styles` was already package-local in both packages.
   - `check-catalog-references` and its `docs-interaction-styles` helper moved
     to `apps/opus-docs/build/` (`pnpm check:references`).
   - `check-docs` was only the devtools readiness probe for `dev:docs`, and was
     removed with `devtools.toml`.
   - `check-npm-types` and its fixtures moved to
     `verification/consumer-install/opus/` unchanged; P5 adapts them to the
     consumer-install owner.
   - `pack-npm-release.mjs`, `verify.py`, the workflows, and
     `.github/npm/packages.yml` were removed; Sectile's packing, release, and
     CI replace them (P5, A11).
   - Root `.gitignore` gained the Opus build outputs.
   The rest of the imported repository root belongs to other axes: `package.json`,
   `pnpm-lock.yaml`, `pnpm-workspace.yaml`, and `.node-version` to A5;
   `README.md`, `docs/`, `AGENTS.md`, and `.agents/` to A12 and step 5;
   `LICENSE` and `NOTICE` to A13.
4. Adapt UI on the same branch, one commit per axis below. A14 comes first,
   directly after the merge, and contains only renames with their import and
   path updates, so later adaptation commits work on the final file names and
   `git log --follow` traces each file across the rename.
5. Classify `@sectile/opus` in `verification/semantic-authority.json` and
   `verification/package-structure/manifest.json` as a presentation owner with
   no semantic authority, and add `packages/opus/AGENTS.md` with the local rules
   (styles, tokens, docs examples). Both moved here from P1.
   Done on the import branch for semantic authority: Opus joins the dependency
   graph with its seven Sectile dependencies and no component or domain
   authority, and the root `README.md` and `PRODUCT.md` list it as the styled
   tier. `check:boundaries` now scans `apps/*`; it accepts bundler queries on
   public subpaths, the root declares `@sectile/opus` for the verification
   fixtures, and the docs no longer watch the root lockfile. The package-structure
   manifest and the three file-name roles move to P5, because that check covers
   only published packages and Opus joins `publishedPackageDirectories` there.
   Until then, the release test that requires every public package to be
   registered fails for Opus.

| # | Axis | UI repository | Sectile | Direction on the import branch |
| --- | --- | --- | --- | --- |
| A2 | Compiler strictness | `strict` only | base adds `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `noPropertyAccessFromIndexSignature`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, and others | Re-measure (1,096 errors at `88cced7`, concentrated in `components/chart`). Enable flag by flag, mechanical flags first, up to every base option except `isolatedDeclarations` (D12). Done: the Opus project enables every base option except `isolatedDeclarations`; `skipLibCheck` stays on. Six options needed no change. `noPropertyAccessFromIndexSignature` (425 sites, mostly `$slots`, `slots`, and `attrs`) and `noImplicitReturns` (36) were fixed at the compiler-reported positions with bracket access and an explicit `return undefined`. `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` (654 errors, 377 in charts) were fixed by hand. Indexes in range by construction use `!`. Other sites handle `undefined` with the same result as before. Opus-owned optional types accept `| undefined`. Values passed to other packages omit undefined keys. Vue's `defineProps` keeps `undefined` in optional values while `@sectile/vue` components declare defaulted props without it, so Opus drops undefined keys before forwarding props (`definedProps`); Vue already applied the defaults for those keys. A `<script setup>` prop with `| undefined` compiles to `type: null` in development, but production output carries no type for non-Boolean props either way, so the shipped props are unchanged. The bridge also drops a module whose declaration fails without reporting it, so each production build now fails when a JavaScript module built from source has no declaration. |
| A3 | Module resolution | `Bundler`, extensionless imports | `NodeNext`, explicit `.js` | Not needed: A6 kept Vite, so `Bundler` resolution stays. |
| A4 | Compiler and framework versions | TS 6.0.3, `vue-tsc` 3.4.1, Vite 8.4.1, Vue 3.5.47 | TS 7.0.2 (+ `typescript-sfc` bridge 6.0.3), `vue-tsc` 3.4.1, Vite 7.3.8, Vue 3.5.47 (re-read 2026-12-10; `vue-tsc` and Vue already match) | One version set; Sectile adopts Vite 8 in its own commit, UI adopts TS 7 with the SFC bridge. Until then the lockfile holds Vite 7.3.8 for Sectile and 8.4.1 for Opus, so the P2 parity build compares like with like. Done: `df68de313` moved the docs site, the Vue tests, and the Virtual benchmark to Vite 8.4.1, so Vite 7 left the lockfile. Opus follows Sectile's other SFC project, the docs site. It keeps `typescript` 6.0.3, because `@vitejs/plugin-vue` resolves imported prop types through the TypeScript 6 JavaScript API and Volar requires `typescript` below 7. Type checking and declarations run on the TypeScript 7 bridge (`typescript-sfc`): `sectile-build` runs `vue-tsc` through the same launcher as `sectile-typecheck-sfc`, and Opus gained a `typecheck` script over all of `src`. The bridge writes no files under `noEmitOnError` and still exits 0, so SFC builds turn that option off and fail on the exit status. Each production build now also fails when a `types` file named in `exports` is missing. The bridge's declarations match the TypeScript 6 output up to union and member order, alias expansion of `VNodeChild`, and a template literal in place of an equal string literal. Under the tsgo checker, `UIForm` bound `@submit.capture.self` to `FormRoot`'s `onSubmit` prop type. It now binds `onSubmitCapture` explicitly; at runtime the listener still reaches the native form, which a new test checks. The Opus docs app keeps `typescript` 6.0.3 for `nuxt typecheck`. |
| A5 | Package manager and runtime | pnpm 12 with `catalog:` and `minimumReleaseAge`; Node 26 | pnpm 11; Node `>=24`, CI 24.x | UI joins Sectile's lockfile and runtime (D4). Done on the import branch before P2, so the parity build runs here: `apps/*` joined the workspace, `catalog:` became the exact catalog versions, and UI's root `package.json`, lockfile, workspace file, and `.node-version` were removed. Existing importers changed only in peer context (`jiti` beside Vite 7.3.8). On Node 24 the Opus build, its 209 tests, and the docs `check:styles`, `test:examples`, and `nuxt typecheck` pass. The built output has the same 885 files as the published 0.12.1, and `styles.css` differs only in the scope hashes derived from the moved file paths. Opus still depends on the released `@sectile/*` versions until P4. |
| A6 | Build model | Vite library bundle + `vue-tsc` declarations + PostCSS token plugin | per-file `tsc` via `sectile-build` | Vite run by `sectile-build`, with the output policy fixed by the tooling (P2). |
| A7 | Export policy | one root barrel (~490 lines) + Vite/Nuxt auto-import | focused subpaths; aggregate exports discouraged | Add per-component subpaths beside the root entry (D7). Done on the import branch: 40 family modules in `src/exports/` are the subpaths, one per public folder under `src/components/` plus `component`, `theme`, `preferences`, and `utils` for the authoring helpers. Each `@sectile/vue` re-export belongs to the family that uses it. The root re-exports every family, a test requires each public name in exactly one family with the same value as the root, and the style manifest reads component sources from the family modules (its component map is unchanged). |
| A8 | Export conditions | `types` + `import` | `types` + `import` + `default` | Add `default`. Done on the import branch for every JavaScript entry; the two stylesheet exports stay plain paths. |
| A9 | Code style | double quotes, semicolons | single quotes, semicolons | Target for both: single quotes, no semicolons. Sectile reformats in its own commit on `main`; UI is reformatted on the import branch. Each reformat is listed in `.git-blame-ignore-revs`. Done: `5a8efa3f5` reformatted `main`, and `8ad9317e4` reformatted the import branch. Two docs-site source checks read double-quoted page text, and one of them then passed without checking any example; `2a219b3ac` makes them accept either quote. The rewrite kept each file's syntax tree and line count. A statement that starts with `(`, `[`, or a template literal now starts with `;`. A semicolon stays only between two statements on one line. The root `AGENTS.md` records the rule. Without semicolons, the `controller-rebuild` algorithm-reuse detector matched past the end of a `watch` call, so it now also stops at the call's closing line (`68dd94e03`). Seven Vue watchers that reconnect had been hidden by a semicolon inside their callbacks; they are now inventoried under WI-040. The docs site formats displayed example code with the same single-quote style. |
| A10 | Commands and verification | `devtools` runner, `scripts/verify.py` (Python) | root Node scripts, `pnpm verify` | Package scripts for local checks; cross-package checks under root `scripts/`. Done on the import branch with P3 step 3: builds and type checks no longer chain the local checks (`check:styles`, `test:examples`), which the P5 `opus` unit runs on their own. |
| A11 | Release | single package, manual publish workflow, no changelog | independent package tags, Releaseway changelogs | Seed `packages/opus/CHANGELOG.md` in P4, since its heading must match the new package name; seed tag per D2 in P5. The changelog is seeded on the import branch. |
| A12 | Language of records | Korean README and engineering docs | English repository records | Translate engineering records to English; the docs site stays Korean (D9). Done on the import branch: the style, form control, input state, and dashboard contracts are in English in `packages/opus/docs/`, and the docs example rules, merged with the example source and reference maintenance rules of the rollout logs, are the `opus-docs-examples` skill in `.agents/skills/`. The completed catalog audit, public API cleanup, playground and reference rollout logs, release guide, README, and `AGENTS.md` were retired; they remain in the imported repository root of `db871a6c2`. Their one open finding, reverse <kbd>Tab</kbd> into the DataGrid basic example, joins P5 browser verification. |
| A13 | License | Apache-2.0 + NOTICE | MIT | MIT with the jinyongp copyright line, no NOTICE (D1). Done on the import branch: `packages/opus/LICENSE` matches the repository `LICENSE`, the manifest says `MIT` and publishes only `dist` (npm adds `LICENSE` and `README.md`), and both `NOTICE` files and the UI root `LICENSE` are removed. The docs catalog `LICENSE` stays. |
| A14 | File naming | first word boundary becomes a dot | phase S rule | Rename files whose first dot splits a compound subject or a non-subject word, such as `spin.button.ts` → `spin-button.ts`, `cascade.select.ts` → `cascade-select.ts`, `multi.thumb-slider.ts` → `multi-thumb-slider.ts`, `description.list-types.ts` → `description-list.types.ts`, and `with.clearable.ts` (no subject before the dot). Names whose first word is already the subject and whose second word is a listed role, such as `select.context.ts`, stay. Each file is decided in the import branch rename map. Done in `9dee73d05` on the import branch: 145 TypeScript and 18 CSS files renamed with their references, and no relative import left unresolved. CSS follows the same grammar, so `overlay.surface.css` became `overlay-surface.css`. Type-only files take `contracts`, style recipes take `style`, and nested `index.ts` barrels take their folder's subject. The names add three roles (`composition`, `events`, `motion`) to `file-names.json` when Opus joins the package-structure check in step 5. |

### P4. Rename and dependency switch

- The source package name → `@sectile/opus`; dependencies to `workspace:*`.
- Rename the plugin names, `configKey` (`sectileOpus`), theme `Symbol`, link key,
  generated declaration name, and the PostCSS at-rule.
- Resolve the unreleased breaking changes in `1e04eec74` using
  `docs/engineering/breaking-changes.md`: rebuild the rating component on
  `radio-group`, the stepped navigation on `tabs` with manual activation, and
  drop any `name`, `form`, or `required` use on `ToggleGroupRoot`.
- Replace the `@sectile/*/dist/…` declaration paths in
  `apps/opus-docs/build/public-api-types.ts` with public exports.
- Apply D5 to the manifest.
- Add an entrypoint migration note for consumers of the source package.

Done on the import branch:

- The rename covers `packages/opus`, `apps/opus-docs`, and
  `verification/consumer-install/opus`. The docs header shows the icon and the
  `Sectile Opus` name; the old wordmark images and the Cloudflare
  `wrangler.toml` are removed (D10). The site URL comes from
  `NUXT_PUBLIC_SITE_URL`; without it the build emits no canonical URLs and no
  sitemap, and `check:references` requires the sitemap only when `robots.txt`
  announces one.
- `vue-router` became an optional peer, and the manifest follows D5.
- `UIRating` renders `RadioGroupRoot` horizontally with
  `aria-roledescription="rating"` and keeps the old public events.
  `UIStepper` renders `TabsRoot` with manual activation, `role="group"`, and
  `aria-roledescription="stepper"`. Opus owns the step value, and its
  previous and next actions ask `@sectile/core/tabs` for the nearest eligible
  step without wrapping. Styles select the `ui-rating*` and `ui-stepper*`
  classes, and the generic tabs rules exclude the stepper parts.
- `UIToggleGroup` passes no `name`, `form`, or `required` and renders no hidden
  inputs; a form contract test asserts it.
- The other `main` changes that reach Opus styles: closed panels with
  `hidden="until-found"` stay searchable, and the toast `<ol>` list inside the
  viewport drops its list spacing.
- The docs read dependency type descriptions through the public subpaths
  `@sectile/vue/form` and `@sectile/form/schema`, so workspace links resolve
  them, and a removed export fails the build.
- `packages/opus/CHANGELOG.md` starts with `# @sectile/opus` (A11), and the
  README carries the migration note.
- Results: the Opus build, 210 tests, and `check:styles` pass. The docs build
  (with and without a site URL), `nuxt typecheck`, `check:styles`, and
  `test:examples` pass. The rating, stepper, and toast pages match the pre-P4
  build in a browser, and stepping, rating selection, and toast stacking work.
- Resolved: `check:references` failed on duplicate
  `sectile-tabular-header-*` ids on the data table, data grid, and data tree
  grid pages. `@sectile/dom` derived header ids from the header node alone, so
  two tables on one page shared ids and the second table's `headers` pointed at
  the first. SSR in `dea7f3f1d` made this visible; the mounted connection did
  the same before. `739fd01fe` on `main` adds an `idPrefix` to the tabular
  connections and their SSR projections, and Vue gives each Provider its own
  prefix. After merging it, `check:references` passes.
- Resolved with A4: with both Vite 7 and 8 in the lockfile, pnpm hoisted Vite 7
  for packages that read `vite` types without declaring it, such as
  `@nuxt/schema`. The Opus Nuxt module passes its plugin with Nuxt's own
  parameter type, so the Opus build does not depend on the hoisted version.
  The docs `nuxt typecheck` rejected `build.rolldownOptions` in
  `nuxt.config.ts` under the hoisted Vite 7. `main` now uses Vite 8 only, and
  the check passes.

### P5. Gates and CI

- Register `@sectile/opus` in consumer bundles (JS and CSS), consumer install,
  source maps, public signatures, breaking baseline, and reproducible builds.
  Consumer install takes over `verification/consumer-install/opus/`: the
  TypeScript 5.9, 6, 7, and 7 with the SFC bridge matrix, the Vite, Vue, and
  Nuxt consumers, and the `apps/opus-docs` installation examples, installed
  from local tarballs instead of the registry.
- Run `check:copy`, Opus `check:styles`, and docs `check:styles`,
  `test:examples`, `typecheck`, and `check:references` in the `opus` unit; UI ran
  the first four on every pull request.
- Add an `opus` verification unit and select it from `packages/opus/**` and
  `apps/opus-docs/**` changes, so Opus-only changes do not run every semantic gate.
- Add Opus docs examples to browser verification where they already have tests.
  Include reverse <kbd>Tab</kbd> into the DataGrid basic example after its cells
  render, which the retired catalog audit left open; `016535c68` on `main` may
  already cover it.
- Add Opus to `publishedPackageDirectories`, release planning, and publish (with
  the D2 seed tag).

P5 decisions made on the import branch:

- Third-party runtime dependencies stay forbidden for every package except
  Opus, whose exact allowlist is `@lucide/vue`, `postcss`, `postcss-value-parser`,
  `unimport`, and `unplugin-vue-components` (its icons and its Vite and Nuxt
  integrations). Any addition fails the consumer-install gate.
- The packed-package contract and the source-map policy run Opus in a bundled
  mode: stylesheets are its only side effects, JSON build assets are allowed,
  JavaScript without original source has no map (D11), and the compiled
  stylesheets ship without maps because their sources are not published.
- The package-structure gate reads Opus `.vue` script blocks and skips the Opus
  runtime graph, because Vite chunks the output. Opus joined with no exceptions:
  public-name type resolution moved from the library facade into the
  `PublicLibrary` interface, which the root entry completes, removing a type cycle
  through every family. File names gained the `composition`, `events`, and
  `motion` roles (A14); DOM `overlay/presence/motion.ts` became
  `presence.motion.ts`, four Opus family barrels were folded into their subpath
  modules, and family implementations behind a same-named subpath take the
  `runtime` role.
- D5 amended: Opus no longer declares `vue-router` at all. Its published
  declarations imported `RouteLocationRaw`, so a TypeScript 7 consumer without
  the router, or with npm nesting it under `nuxt`, failed with TS2307. Link
  destinations are now the Opus type `LinkDestination` (`string | object`),
  passed unchanged to the injected link component; no Opus module references
  the router.
- The Opus consumer type matrix (TypeScript 5.9, 6, 7, and 7 with the SFC
  bridge) installs every Sectile package from its packed tarball and fails if
  any resolves from the registry.
- D2 amended: Opus takes its own version line, first released as `0.1.0`, with
  the `0.0.0` seed tag on the import commit.

### P6. Release

- Release `@sectile/opus` at the D2 version.
- Add Opus to the README package table and host coverage paragraph (moved here
  from P1).
- The source repository and its npm package are outside this plan: Sectile
  does not deprecate, archive, or document them, and the Opus README and
  changelog do not mention them.
- No docs deployment is added (D10). UI deployed `.output/public` to the
  its Cloudflare Pages project by hand-run workflow; that workflow
  was removed in P3 step 3, and the old deployment is left as it is.

Prepared on `main`: the README table and host coverage paragraph already name
Opus (P1). `release:check` passes for the 10 packages, and `release:plan` takes
Opus from `0.0.0` to `0.1.0`. The other packages take the bumps their own
commits call for, minor for Core, Chart, Temporal, Terminal, Tabular, DOM, and
Vue and patch for Form and Virtual, so one release set ships them together.
`pnpm pack` holds `dist`, the README, the license, and the manifest, which
now names the root declarations in `types` like the other packages. Running
`pnpm release` pushes `main` and the tags and starts the publishing workflow,
so the maintainer runs it.

### P7. Token generalization

Runs after the audit fixes and before P6 (D14), so `0.1.0` ships with the
final token names, and its visual changes stay out of the import commits.

- Rename the design tokens from `--ui-*` to `--opus-*` and the CSS classes from
  `ui-*` to `opus-*`; components keep the `UI` prefix (D13).
- Record the CSS size impact as a bundle decision if baselines move.

The current values stay the Opus default theme; no preset is named after the
source project, because Sectile does not refer to it. Splitting the tokens into
primitive, semantic, and component tiers and emitting DTCG token JSON are left
for after `0.1.0`: both add to the token surface without renaming it, so D14
does not need them before the first release.

Done on `main`: the rename also covers the names that share the prefix, so a
consumer meets one name everywhere: `data-ui-*` attributes become `data-opus-*`,
the cascade layers `ui.*` become `opus.*`, and keyframes, view transition names,
and counters move with the classes. CSS generic font families such as
`ui-sans-serif` keep their names.

## Validation at close (per phase as applicable)

- Phase S, per package: production build and package tests pass; the public
  subpath set and type shapes are unchanged, with declaration relocations
  recorded in the signature records; consumer bundle bytes are unchanged and
  module lists differ only in paths; source maps, boundaries, semantic authority,
  complexity contracts, and the module DAG pass; `git log --follow` on a renamed
  file shows its earlier history.
- `pnpm verify` affected plan, including `package-structure`,
  `check:boundaries`, `check:semantic-authority`, and the new `opus` unit.
- `@sectile/opus` build output parity with the pre-move `vite build` (P2/P4).
- Opus test suite (`packages/opus/tests`) and docs example tests passing in place.
- Consumer bundle/install/source-map baselines recorded for `@sectile/opus`;
  existing packages' baselines unchanged.
- `git log --follow` on a moved UI file shows pre-import history (P3).
- Packed tarball contains `dist`, declarations, CSS, an MIT LICENSE per D1.

## Risks

- **Build parity (P2)** is the largest unknown; SFC compilation inside the shared
  tool may not match Vite's output byte-for-byte. Parity is judged on exports,
  declarations, and behavior, not bytes.
- **Long-lived import branch.** P3 and P4 land together, so the import branch
  must be rebased over Sectile changes until every adaptation passes.
- **Path churn (S2).** Moving `dist` files is invisible to consumers that use
  public subpaths. Anything that names `dist` paths directly, such as the UI docs
  build file, breaks and is fixed in P4.
- **CI time** grows with a second docs app and browser examples; the `opus`
  verification unit keeps Opus-only changes scoped.
- **Coupled releases**: semantic breaking changes now break Opus in the same change.
  This is intended, but it raises the cost of Vue/DOM changes.
