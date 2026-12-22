# Proposal: an Opus `content` family for content pages

Status: Draft. The maintainer settled the scope (components only), the code
block, and the highlighter shape (Opus interface plus an opt-in adapter with the
highlighter library as an optional peer). Decisions D1–D9 below are proposed;
implementation is not yet approved.
Policy revision read: `485b5c681` (`main`)
Inspected sources: `sectile/sectile@485b5c681` working tree with the
uncommitted `Internal*` rename and build-time declaration highlighting; Nuxt UI
`nuxt/ui@v4` (package version 4.13.1) as a comparison point only.

## Decision requested

Approve a new `@sectile/opus/content` family (table of contents, previous/next
links, page header, callout, steps, keyboard key, code block) and a separate
`@sectile/opus/content/shiki` adapter subpath with `shiki` as an optional peer.
Confirm or change D1–D9.

## Problem

Documentation sites, blogs, help centers, changelogs, release notes and policy
pages all need the same small set of reading-page pieces. Opus has none of them,
so every consumer rebuilds them. This repository's documentation app already
has, and each piece is tied to the app:

| Piece | Current implementation (observed) |
| --- | --- |
| Table of contents | `apps/docs/app/components/internal/InternalOutline.vue` (264 lines). It builds on Opus `useScrollSpy` (`activeID`, `headings`, `visibleRange`, `markTarget`, `trackHash`) and `useScrollArea`. It draws an SVG rail through the link boxes, measured with a `ResizeObserver`, and fills the part of the rail whose sections are on screen through `stroke-dasharray`/`stroke-dashoffset`. It keeps the active link scrolled into view and turns into a disclosure (`UIButton` toggle) below a `65rem` container query on the app's `internal-document` container. It also runs its own `MutationObserver` to collect headings for the server-seeded list in `apps/docs/app/utils/internal-outline.ts`. Korean labels are hard-coded. |
| Code block | `InternalCodeBlock.vue` (525 lines). Header with language icon or filename, copy through `UICopyToClipboard` with a status live region, a compact single-line layout, hover-revealed copy, a scroll region, sticky line-number gutter, fold buttons, a resizable height handle, a pending/error/retry state, and `useAsyncData` (Nuxt only) for highlighting. Rendering is `v-html` of Shiki HTML. |
| Highlighting | `apps/docs/app/utils/syntax-highlighting.ts`: `shiki/core` with the JavaScript regex engine, `github-light-high-contrast`/`github-dark-high-contrast`, five grammars loaded lazily, `codeToHtml` with `defaultColor: false`, and a transformer that injects gutter, line-number and fold elements into the HAST. `internal-code-highlight.ts` keeps a 96-entry LRU of promises. `apps/docs/build/example-source-plugin.ts` runs the same function in a Vite plugin at build time and ships the HTML (gzip-compressed in the server bundle). Theme switching is global CSS in `apps/docs/app/styles/docs-appearance.css` (`--shiki-light`/`--shiki-dark`). |
| Page header | Inline markup in `apps/docs/app/app.vue:197`: `h1`, intro paragraph, related links. |
| Keyboard key | Raw `<kbd>` in about 15 docs files, and `InternalInlineText.vue` parses `<kbd>` out of strings. |
| Search | `apps/docs/app/components/internal/InternalSearch.vue` (66 lines) configures `UICommandPalette` in dialog mode; all of its logic is the app's index and grouping. |
| Previous/next, callout, steps | Not present in the docs app. |

Generic versus docs-specific parts of the code block:

- **Generic:** header (label or filename plus an icon slot), copy with status,
  compact single-line layout, scroll region and its accessible name, line
  rendering, line-number gutter, highlighted lines, light/dark token colors,
  pending and error states.
- **Docs-specific:** the language icon map (`apps/docs/app/data/code-languages.ts`),
  example-source plumbing (`ExampleSource`, `prepared`), the route-keyed
  `useAsyncData` cache, Prettier formatting in the build plugin, and, for now,
  folding and the resizable height handle (see D8).

## Comparison: Nuxt UI (verified from source, not a model to copy)

- Content components (`src/runtime/components/content/`): `ContentToc`,
  `ContentSurround`, `ContentNavigation`, `ContentSearch`,
  `ContentSearchButton`. They are registered only when `@nuxt/content` is
  installed, and `ContentToc` takes `links` from Nuxt Content's parsed `toc`.
  Its scroll spy is a component-local `IntersectionObserver` that marks every
  visible heading active.
- Prose components (`src/runtime/components/prose/`) map markdown tags:
  headings, lists, tables, `Pre`, `Code`, `Callout` (plus `Note`, `Tip`,
  `Warning`, `Caution`), `Steps`, `Kbd`, `CodeGroup`, `CodeTree`,
  `CodeCollapse`, `CodePreview`, `Tabs`, `Accordion`, `Card`, `Field`,
  `Badge`, and others.
- Highlighting is not done by Nuxt UI. `ProsePre` renders a filename header, a
  copy button and `<pre><slot /></pre>`; the slot holds spans that Shiki
  produced in the `@nuxtjs/mdc` / Nuxt Content (or Comark) parse step. Its
  `language`, `highlights` and `meta` props are accepted but unused by the
  template; highlighted lines are CSS on classes emitted at parse time
  (`src/theme/prose/pre.ts`). Nuxt UI's `package.json` lists no `shiki`
  dependency or peer; `@nuxt/content` is an optional peer. Sources:
  `src/runtime/components/prose/Pre.vue`, `src/module.ts`,
  `docs/content/docs/4.typography/5.code.md` ("Code blocks are rendered by the
  `ProsePre` component with syntax highlighting powered by Shiki"; themes are
  configured through `content.build.markdown.highlight` or `mdc.highlight`).

The useful lesson is the split: the display component never highlights. The
difference here is that Opus has no markdown pipeline to hand it pre-rendered
children, so it needs an explicit, library-neutral input (D3).

## Recommendations

### Layer fit

No new portable interaction rule is needed. Scroll position, section tracking,
the visible range, hash targeting and scroll-to-section are owned by DOM
(`@sectile/dom/scroll-spy`) and reach Opus through Vue
(`@sectile/vue/scroll-spy`) and the existing Opus `useScrollSpy`. Copy is the
existing `UICopyToClipboard`. Every new component is visual composition: it
renders Vue parts, measures its own layout for drawing, and passes semantics
through. The TOC rail path is presentation geometry derived from rendered link
boxes, not a portable geometry algorithm, so it stays in Opus. If folding is
added later (D8), its expand/collapse state is presentation state of one
component and still needs no new owner; a shared fold-range computation would be
re-evaluated against the reuse order in `docs/agents/rules/architecture.md` at
that point.

### Components (initial scope)

Exported names drop the `UI` prefix in `src/exports/content.ts`, as in every
family; files keep it (`UITableOfContents.vue`). Documentation-app-only names
start with `Internal` (`internal-` in kebab case) and stay in the app: no
exported component, type, function, class name, CSS custom property, container
name or message key in this family carries `Internal`, `Playground` or `Docs`,
including the TOC's container (`internal-document` in the docs app today) and
anything extracted from an `Internal*` file. Built-in text goes into a new
`content` area of `OpusMessages` with English defaults next to the components
and Korean text in `koMessages`.

- **`UITableOfContents`** (first). Extracted from `InternalOutline.vue`.
  - Input: `content` element (or `root`), `selector` or `levels`, `offset`,
    `trackHash`, all forwarded to `useScrollSpy`. Optional `items`
    (`{ id, label, level }[]`) renders the list during SSR and before the spy
    connects; after connection the spy's `headings` are authoritative. This
    replaces the docs app's second `MutationObserver`, because DOM scroll spy
    already observes heading mutations.
  - Rendering: `nav` with a heading, the SVG rail and the fill driven by
    `visibleRange`, `aria-current="location"` on the active link, `markTarget`
    on unmodified clicks, and keep-in-view through `useScrollArea`. Store rail
    segments in an array indexed like `headings` instead of a `Map` by id.
  - Narrow layout: a `collapse` prop, `'auto' | 'never' | 'always'` (D5). Slots
    for the title and for each link label.
  - Bounds: `n` headings (tens, occasionally a few hundred). Measuring is O(n)
    per `ResizeObserver` delivery or heading change; the fill is O(1) per scroll
    snapshot. One `ResizeObserver` while mounted, zero after unmount.
- **`UIPrevNext`** (surround). Props `previous` and `next`, each
  `{ to, title, description? }` or absent; renders `nav` with two `UIAnchor`
  cards so router integration stays where `UIAnchor` already has it. Direction
  labels come from messages. No knowledge of how the order is computed.
- **`UIPageHeader`**. `h1` title (level configurable), description, and slots
  for an eyebrow or breadcrumb, metadata (date, author, reading time) and
  actions. Pure layout.
- **`UICallout`**. A static aside with `tone`
  (`'note' | 'tip' | 'warning' | 'caution'`), optional title and icon slot.
  It is not a live region; transient status messages remain the toast's job.
- **`UISteps`** and **`UIStep`**. An ordered list with numbered markers, a step
  title and body. Pure CSS counters; unrelated to the tab-based `UIStepper`.
- **`UIKbd`**. Styled `kbd`; accepts one key or a sequence, rendering nested
  `kbd` elements per the HTML convention for key combinations.
- **`UICodeBlock`**. See below.

Excluded:

- Markdown parsing, content collections, routing from files, and any static
  `.md` management.
- A built-in highlighter or bundled grammars and themes.
- Sidebar content navigation (`UIDashboardNav*` and `UINavigationMenu` already
  cover it).
- Search. `InternalSearch.vue` shows that the palette already does the work and the
  remaining code is the app's index. A `UIContentSearch` wrapper would add only
  a trigger button with a shortcut hint; that is better delivered as `UIKbd`
  inside the existing `UICommandPalette` trigger slot. Revisit if a second
  consumer repeats the same trigger code.

### Code block and highlighter

**Interface (Opus vocabulary only; packaging rule: no library types in the
public API).** Illustrative shape:

```ts
interface CodeHighlighter {
  highlight(code: string, details: CodeHighlightDetails): HighlightedCode | Promise<HighlightedCode>
}
interface CodeHighlightDetails { readonly language?: string; readonly signal?: AbortSignal }
interface HighlightedCode {
  readonly language: string           // resolved language, 'text' when unsupported
  readonly lines: readonly (readonly CodeToken[])[]
}
interface CodeToken {
  readonly text: string
  readonly light?: string             // color in the light appearance
  readonly dark?: string              // color in the dark appearance
  readonly fontStyle?: number         // bit flags: italic, bold, underline
}
```

Every function and callback takes at most two parameters; new inputs (themes
per call, decorations) extend `CodeHighlightDetails`.

**Tokens, not HTML (D3).**

| Criterion | Token lines | Pre-rendered HTML |
| --- | --- | --- |
| Trust | Text is rendered as Vue text nodes; colors go into a style value. No injection sink. | `v-html` of adapter or consumer output. Safe only if every producer escapes, and a prop that accepts HTML becomes a public XSS sink. |
| Line numbers, highlighted lines, future folding | Opus owns line elements, so these are props. | Needs library transformers (the docs app's HAST transformer) or HTML post-processing. |
| Library neutrality | Any highlighter can produce it. | Ties markup and class names to the library. |
| Light/dark | Each token renders `color: light-dark(light, dark)`, which follows the subtree's `color-scheme` that Opus themes already set (`colorScheme` in `src/styles/theme.runtime.ts`). No global CSS like `docs-appearance.css`. | Library-specific CSS variables and a global theme selector. |
| SSR and prerender | Serializable JSON; renders identically on server and client. | Also serializable. |
| Cost | One object per token and one array per line; roughly comparable payload size to HTML; Vue creates one span per token. | Smallest client work (`innerHTML`). |

Rendering cost is O(tokens) per code change, the same order as the HTML path,
and blocks on a reading page hold at most thousands of tokens. A raw HTML input
is not offered in the first version; if one is ever added it is a separate,
explicitly named trusted-input prop (open question).

**Component behavior.**

- `code` is required. Without a highlighter and without `highlighted`, the block
  renders plain escaped text in the same line structure, with line numbers and
  highlighted lines still working. That is the documented default, not an error
  state.
- `highlighted` (a `HighlightedCode`) renders immediately and skips the
  highlighter; it is used only when it was produced from the same `code` (the
  docs app's `readyHighlight` check generalized). This is how SSR, prerender and
  build-time output plug in.
- Precomputed output is the primary path (D9). Static or server-rendered pages
  highlight at build time or in their own data loading and pass `highlighted`,
  so a reader never downloads the highlighter or waits for colors. For
  highlighted SSR without build-time work, `highlightCode(code, details)` is an
  exported async function that a consumer awaits in its own data loading
  (`useAsyncData` in Nuxt, a loader elsewhere). Opus itself does not depend on
  Nuxt data APIs or require `Suspense`.
- Client highlighting is the fallback for code that only exists in the browser
  (user input, live-edited examples). A highlighter supplied through
  `provideCodeHighlighter()` (or a `highlighter` prop) runs after mount; the
  plain text stays visible while it runs, so there is no layout shift, no empty
  state, and nothing that opens or reveals the block waits on it. Stale results
  are dropped through the `signal`. A failed highlight keeps the plain text and
  reports through an event; there is no retry UI because nothing is missing.
- Evidence for this order, measured on the published documentation site
  (headless Chromium, desktop network): declaration disclosures that
  highlighted on open took about 830 ms the first time, because the click
  fetched Shiki core, the JavaScript regex engine and the TypeScript grammar
  (92 KB gzip) before the panel could open, and about 320 ms afterwards.
  Moving those declarations and member types to build-time highlighting
  removed every highlighter request from the pages. In a local static server
  that adds 80 ms to each response, a declaration then opened in about 220 ms,
  or about 55 ms when pointing at the trigger had already started loading its
  data chunk. The cost is transfer size: the per-letter data chunks grew from
  277 KB to 467 KB gzip in total (the largest from 48 KB to 89 KB), and page
  payloads grew by about 0.5 KB gzip. Most of that is Shiki's HTML, which
  repeats inline theme variables on every token; the token format in D3 would
  carry the same colors more compactly. Blocks that were already precomputed
  showed colors on first paint, and example source disclosures opened in about
  60 ms.
- Props: `language`, `filename`, `label`, `lineNumbers`, `highlightLines`
  (line numbers or ranges), `copy` (default on), `compact` (auto for single-line
  code without a filename). Slots: `icon`, `actions`. Copy copies `code`.

**Shiki adapter (D2, D4).** `@sectile/opus/content/shiki` exports
`createShikiHighlighter(details)`. Details take the consumer's grammar loaders
and themes, mirroring the docs app's lazy `import('shiki/langs/*.mjs')` map, so
the consumer decides what enters its bundle. It defaults to `shiki/core` with
the JavaScript regex engine (no WASM) and converts `codeToTokens` output with
two themes into `HighlightedCode`. The created object caches the core
highlighter and in-flight language loads, as the docs app does now; result
caching stays with the caller.

`shiki` becomes an optional peer of `@sectile/opus` with a tested range.
Nothing outside the adapter subpath imports it.

**Build-time highlighting.** `example-source-plugin.ts` keeps its formatting and
file plumbing, but calls the adapter in Node and emits `HighlightedCode` JSON
(still compressed in the server bundle). `InternalCodeBlock.vue` becomes a
thin docs wrapper: it passes `highlighted`, adds the language icon through the
`icon` slot, and keeps folding and resizing until D8 is decided.

### Subpaths and packaging (D1, D2)

- `@sectile/opus/content` is an ordinary family: `src/exports/content.ts`, an
  `exports` entry, and a line in `src/library-exports.ts`
  (`tests/package.subpaths.test.mjs` checks both). The root entry therefore
  includes the content components, as it includes every family.
- The adapter must not be a family. `library-exports.ts` re-exports every file
  in `src/exports/`, so an adapter there would make the root import `shiki`.
  It lives beside `src/vite.ts` and `src/nuxt.ts` (for example
  `src/content-shiki.ts`) and is published only at `./content/shiki`, the same
  way `./vite` and `./nuxt` sit behind optional peers. It is the first nested
  subpath name; the flat alternative is `./shiki` (D2).
- Breaking mapping: additive only. Consumer fixtures must prove that importing
  `@sectile/opus`, `@sectile/opus/content` and the auto-import registry does not
  resolve `shiki`, and that an isolated install without `shiki` works.

## Rigor and design gate

- Components other than the TOC and the code block: **standard** (ordinary
  rendering, fixed small inputs).
- TOC: **standard**, with the lifecycle rule loaded for its `ResizeObserver`.
  Frequency is per scroll snapshot from the existing spy; work per snapshot is
  O(1).
- Public surface, new subpath and optional peer: **strict** for packaging
  (consumer bundle and install cost).

Strict items: (1) owner: Opus presentation; scroll semantics stay in DOM/Vue.
(2) Cardinalities: headings tens to hundreds; tokens up to thousands per block.
(3) Bounds as above; no retained structure beyond the rendered tokens and the
adapter's language cache, which is bounded by the consumer's grammar map.
(5) Reused: `useScrollSpy`, `useScrollArea`, `UICopyToClipboard`, `UIAnchor`,
`UIButton`, Opus messages. (6) Lifecycle: one `ResizeObserver` per mounted TOC;
one pending highlight per code block, aborted on change and unmount.

## Validation at close

Per `docs/agents/rules/validation.md`, only matching rows:

- Public API change: type fixtures for the family exports, `CodeHighlighter`
  and the adapter's details, and the breaking (additive) mapping.
- Export and dependency change: consumer bundle and tree-shaking fixtures
  (content without `shiki`; the adapter with it), and
  `scripts/consumer-install/run.mjs check`, which the affected verify plan
  omits for Opus surface changes.
- Vue SSR: one fixture each for `UICodeBlock` with `highlighted` (output equals
  hydrated client output) and `UITableOfContents` with `items`.
- Semantic behavior: token conversion from the Shiki adapter against an
  independently written expectation for a small sample, plain-text fallback,
  and a stale-result drop.
- Lifecycle: TOC mount/unmount churn leaves zero observers.
- Browser-only behavior: one scenario for the rail fill against scrolling,
  collapse below the breakpoint, and `aria-current`; contrast of token colors
  is the theme's responsibility and is not re-tested.
- `check:styles` after the CSS lands; docs build as the real consumer.

## Phasing

1. **TOC.** `UITableOfContents`, the `content` family, messages; the docs app
   replaces `InternalOutline.vue` and `internal-outline.ts`.
2. **Small prose pieces.** `UIPageHeader`, `UIPrevNext`, `UICallout`,
   `UISteps`, `UIKbd`; the docs app adopts the header and `UIKbd`, and adds
   previous/next links to guide pages.
3. **Code block without highlighting.** `UICodeBlock`, the interface types,
   plain rendering, line numbers and highlighted lines.
4. **Shiki adapter.** `./content/shiki`, the optional peer, packaging
   fixtures; the docs app moves its runtime and build-time highlighting to the
   adapter and deletes `syntax-highlighting.ts` except grammar and theme choice.

## Proposed decisions

| ID | Topic | Proposal | Alternative |
| --- | --- | --- | --- |
| D1 | Family | One `content` family for all reading-page components. | Spread across existing families (`navigation`, `badge`). |
| D2 | Adapter subpath | `./content/shiki`, outside `src/exports/`. | `./shiki`; a separate package. |
| D3 | Highlight output | Token lines with light and dark colors. | Pre-rendered HTML. |
| D4 | Peer | `shiki` optional peer of `@sectile/opus`. | Regular dependency; consumer-only with no declared range. |
| D5 | TOC narrow layout | `collapse: 'auto'` uses a container query on a documented Opus container name that the page layout sets; `'never'` and `'always'` override. | Viewport media query; always consumer CSS. |
| D6 | TOC indicator | Visible-range fill as the docs app has it, with a `'active'` option that marks only the active link. | Active link only. |
| D7 | Search | No wrapper; document `UICommandPalette` plus `UIKbd`. | `UIContentSearch`. |
| D8 | Folding and resizable height | Stay in the docs app for now. | Extract into `UICodeBlock` in phase 3. |
| D9 | Highlighting time | `highlighted` from build or data loading by default; client highlight after mount only for browser-only code, never blocking reveal. | Client highlight as an equal default; await inside the component (requires `Suspense`). |

## Alternatives

- **Keep these pieces in the docs app.** No new surface, but every consumer
  writing reading pages rebuilds the TOC rail, copy and line rendering, and the
  docs app keeps a duplicate heading observer.
- **Bundle a highlighter.** Simplest API, but adds Shiki grammars and themes to
  every Opus install and violates the zero-cost-for-non-users expectation of the
  packaging rule.
- **Accept highlighted HTML through a slot, as Nuxt UI does.** Works when a
  markdown pipeline produces the children; without one, consumers would need
  `v-html` and the trust problem returns.

## Open questions

- Component names: `UITableOfContents` versus `UIContentToc`, `UIPrevNext`
  versus `UIPageSurround`.
- Should `UIKbd` and `UICallout` live in `content`, or in a more general family
  given that `UIKbd` appears in tooltips and the command palette?
- Is a trusted raw HTML input ever wanted (for example for a consumer's own
  pipeline), and under what name?
- Tested `shiki` peer range: the docs app pins `4.6.1`; the lowest supported
  major is unverified.
- Multi-file or tabbed code (a code group) is not in scope; `UITabs` plus
  several `UICodeBlock`s may be enough.
- The container name and breakpoint for D5 need browser evidence across the
  docs layouts.
