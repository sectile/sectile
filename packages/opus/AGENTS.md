## Opus presentation boundary

Opus owns visual presentation for Vue: component composition with `@sectile/vue`
parts, styles, design tokens, themes, icons, and the Nuxt, Vite, and Vue
integrations. It has no semantic authority.

- Delegate interaction state, navigation, selection, validation, form
  participation, and domain behavior to the Sectile package that owns them.
  An Opus component may keep presentation state, map props and events, and
  combine public parts; it must not become a second reducer or policy owner.
- Import other Sectile packages only through their public exports. When a
  needed behavior has no public owner, add it to that package on `main` rather
  than reimplementing it here.
- Select Sectile parts with `data-scope` and `data-part` only for the parts
  Sectile publishes. A component Opus builds from another part, such as
  `UIRating` from a radio group or `UIStepper` from tabs, adds an Opus class and
  styles that class, so generic part rules do not restyle it.
- Keep each component family in its own folder under `src/components/`, and
  shared helpers in `src/components/shared/`. Keep style sources and
  stylesheets together in `src/styles/`. Export each public name from exactly
  one family module in `src/exports/`, which is also the `@sectile/opus/<family>`
  subpath. A new family module needs its `package.json` export and a line in
  `src/library-exports.ts`; `tests/package.subpaths.test.mjs` checks both.
- Name non-component files subject first and role second, as the repository
  file-name rule describes. Vue components keep the `UI` prefix (`UIButton.vue`).
- Run `check:styles` after changing CSS or the style manifest.

## Presentation contracts

Keep these records current when the behavior they describe changes:

- [Shared component styles](docs/component-layout.md): surfaces, frames and
  insets, shared motion, style recipes, themes, and clearing values.
- [Shared form control contract](docs/form-control-contract.md): form
  participation and submission keys of each control.
- [Input states and motion](docs/input-states-and-motion.md): read-only and
  disabled states and the initial state of expanding regions.
- [Dashboard and Workspace](docs/dashboard-workspace.md): what the layout
  components own and what the application provides.

## Documentation examples

Read the
[documentation example rules](../../.agents/skills/opus-docs-examples/SKILL.md)
before creating, editing, or reviewing an example in `apps/docs`, its
copyable source, or its guide entry. Examples import only `@sectile/opus`, never
the headless packages or Opus source files. Components, helpers, classes and
CSS variables that only the documentation app uses start with `Internal`
(`internal-` in kebab case). Auto-registered `Internal*` components live in
`apps/docs/app/components/internal/`, where Nuxt registers them under the same
names; `Internal*` components in other folders are imported explicitly. Public
Opus names never carry
`Internal`, `Playground` or `Docs`.

## Type checking

`tsconfig.json` keeps `skipLibCheck` on because the `@nuxt/schema` declarations
import the webpack and rsbuild builders, which Opus does not install. Drop it
when `vue-tsc` passes without it.
