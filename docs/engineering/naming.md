# Naming

Canonical initialisms remain visually intact in project-owned identifiers.

- In prose, use the standard spelling: `UTF-16`, `ID`, `API`, `JSON`, `IME`.
- At the start of a lower-camel identifier, use lowercase: `id`, `ids`, `apiVersion`, `utf16Length`.
- Inside a lower-camel identifier or in PascalCase, preserve capitals: `parentID`, `publicAPI`, `packageJSON`, `isWellFormedUTF16`, `StableID`.
- In screaming-snake constants, keep word boundaries: `DEFAULT_MAX_ID_CODE_UNITS`.
- Preserve names owned by external APIs, protocols, packages, and files exactly as published.
- In the name of a prop or an event of a Vue component, an initialism is one word: `getId`, `getSourceIds`, `activeIdChange`.

Vue puts a hyphen before every capital of such a name, so `getID` is `get-i-d` in a template, and `get-id` does not
reach it: Vue takes `get-id` for an attribute without a warning. Only what a template writes follows this rule. The
values that a slot or an event passes, exposed methods, composables, and the functions and options of the other
packages keep their capitals: `rowId` on a component, `rowID` in the cell address that it stands for. The component
translates one into the other where it calls its owner. `findSplitComponentNames` of `@sectile/tooling` checks the
public components of Vue and Opus in the tests of each package.

The naming gate rejects legacy mixed-case spellings used by earlier revisions of this repository.

Behavior names state their layer and input:

- `create*` constructs and validates an immutable value.
- `apply*Event` applies a semantic event without owning state or executing host effects.
- `handle*Input` is a state-owning adapter/controller operation.
- `to*Event` and `to*Effect` are host-boundary projections.
- `*Update` is the successful `state + commands` result of applying an event.

`transition` remains a theory and failure-taxonomy term. Public operations do not use `step*` or `transition*` because neither name identifies the input being processed.

## Source file names

These rules apply to `packages/*/src/**/*.ts` and `packages/*/src/**/*.vue`. Folders, including layer folders such as `internal/composites` and `internal/reference`, keep their names. A single-file component is named after its component in PascalCase (`UIButton.vue`, `MountOnce.vue`) and shares only the unique-name rule below; the other rules describe TypeScript files.

- A file is named `<subject>[.<role>].ts`. The subject is the complete concept name in kebab-case (`cascade-select`, `file-input`, `data-grid`); a dot never splits a compound subject. The optional role names the file's part of that subject and comes from the closed role list in `verification/package-structure/file-names.json`.
- A public entry file is named after its subpath: the last subpath segment (`./date-field` → `fields/date-field.ts`), or the whole subpath joined with hyphens when the last segment alone does not name the subject (`./virtual/grid` → `virtual/virtual-grid.ts`). Entry files take no role.
- A role alone is not a name. A file that is only a part of something takes the subject of its folder, or of its package when the folder names no subject: `tabular/grid/contracts.ts` is `data-grid.contracts.ts`, and `internal/result.ts` in Chart is `chart.result.ts`. Public entry files are exempt because their subpath already names them.
- File names are unique within a package, and `index.ts` appears only at the source root. When one subject is implemented in several layers, the public entry keeps the bare subject and the other files take their layer role: `combobox.ts`, `internal/composites/combobox.composite.ts`, and `internal/reference/composites/combobox.reference.ts`. A layer role applies to every subject file in that layer folder, so the folder reads uniformly.
- A file that implements a public facade of the same subject takes the `runtime` role (`virtual/virtual-core.runtime.ts` behind `virtual-core.ts`).
- A name that already identifies one subject keeps its form (`bar-planner.ts`, `query-index.ts`). A rename never changes a public subpath name.

The package-structure check enforces these rules for every product source file and accepts no exceptions. A new role is added to the list in `verification/package-structure/file-names.json` together with the first file that needs it.
