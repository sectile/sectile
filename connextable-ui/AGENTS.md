# Repository instructions

Use `devtools run <name>` from the repository root for project commands. Find command names in `devtools.toml` or with `devtools command list`. Keep `pnpm` invocations inside the configured commands and scripts. Add a named Devtools command for a new package-manager operation.

- Install dependencies with `devtools run install:workspace`.
- Build and type-check with `devtools run build:workspace` and `devtools run typecheck:workspace`.
- Validate the exported documentation with `devtools run check:docs-references` after `devtools run build:workspace`. Each worktree reads its own static build in `apps/docs/.output/public`.
- Start `devtools process start dev:docs` for interactive editing. Check its status with `devtools project status dev:docs`.
- For a one-off check without a declared command, use `devtools run -- <program> <args>`.

## Documentation examples

Read and follow [ui-docs-examples](.agents/skills/ui-docs-examples/SKILL.md) before creating, editing, or reviewing a documentation example, its copyable source, or its guide entry.

Use the [example source contract](docs/component-playground-rollout.md#복사-가능한-예제-소스) for source registration, copying, and API links.
