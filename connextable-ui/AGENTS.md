# Repository instructions

Use `devtools run <name>` from the repository root for project commands. Find command names in `devtools.toml` or with `devtools command list`. Keep `pnpm` invocations inside the configured commands and scripts. Add a named Devtools command for a new package-manager operation.

- Install dependencies with `devtools run install:workspace`.
- Build and type-check with `devtools run build:workspace` and `devtools run typecheck:workspace`.
- Check the docs service with `devtools project status dev:docs`. Start it with `devtools process start dev:docs` when needed, then use `devtools run check:docs-references` against the bound service.
- For a one-off check without a declared command, use `devtools run -- <program> <args>`.
