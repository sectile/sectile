# Repository instructions

Use `devtools run <name>` from the repository root for project commands. Find command names in `devtools.toml` or with `devtools command list`. Keep `pnpm` invocations inside the configured commands and scripts. Add a named Devtools command for a new package-manager operation.

- Install dependencies with `devtools run install:workspace`.
- Select local checks with `devtools run verify <check> [check ...]`. Use `devtools run verify --help` for the list and `--dry-run` to see the plan.
- Use `types` for type-checking, `docs-examples` for example tests, and `build docs-references` for a fresh static build with link checks. These selections cover the validation commands in the example skill. The `docs-references` check reads the current worktree's output in `apps/docs/.output/public`.
- The verification queue is shared across UI worktrees on this computer for the current OS user. It waits for available CPU and memory before starting a check and accepts each worktree's identical command plan once while active or queued.
- Start `devtools process start dev:docs` for interactive editing. Check its status with `devtools project status dev:docs`.
- For a one-off check without a declared command, use `devtools run -- <program> <args>`.

## Source layout

- Keep each component family in its own folder under `packages/ui/src/components/`, named after the family or the subsystem it shares (`overlay`, `temporal`, `file`). Add no files directly under `components/`.
- Put internal helpers that several families use in `components/shared/`. Keep style sources and stylesheets together in `packages/ui/src/styles/`.
- In `packages/ui`, name files other than Vue components as dot-separated parts, subject first and then role: `style.manifest.ts`, `chart.motion.test.mjs`, `overlay.surface.css`. Only the first word boundary becomes a dot, so `style.selection-plugin.ts` keeps its later hyphen. Vue components (`UIButton.vue`) and folder names keep their current form, and public package subpaths such as `@connextable/ui/style-check` do not change.
- Export public components in `packages/ui/src/library.exports.ts` from their feature folders. Do not add category modules that re-export several families.
- In `apps/docs/app/components/`, keep `Playground*` components in `playground/` and `Docs*` components in `docs/`. Nuxt registers them under the same names.

## Documentation examples

Read and follow [ui-docs-examples](.agents/skills/ui-docs-examples/SKILL.md) before creating, editing, or reviewing a documentation example, its copyable source, or its guide entry.

Use the [example source contract](docs/component-playground-rollout.md#복사-가능한-예제-소스) for source registration, copying, and API links.
