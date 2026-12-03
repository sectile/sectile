# Repository instructions

Use `devtools run <name>` from the repository root for project commands. Find command names in `devtools.toml` or with `devtools command list`. Keep `pnpm` invocations inside the configured commands and scripts. Add a named Devtools command for a new package-manager operation.

- Install dependencies with `devtools run install:workspace`.
- Build and type-check with `devtools run build:workspace` and `devtools run typecheck:workspace`.
- Validate the exported documentation with `devtools run check:docs-references` after `devtools run build:workspace`. Each worktree reads its own static build in `apps/docs/.output/public`.
- Start `devtools process start dev:docs` for interactive editing. Check its status with `devtools project status dev:docs`.
- For a one-off check without a declared command, use `devtools run -- <program> <args>`.
