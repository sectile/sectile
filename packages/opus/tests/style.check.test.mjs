import assert from 'node:assert/strict'
import test from 'node:test'
import { checkStyleSource } from '@sectile/opus/style-check'

test('pointer hover rules require a hover-capable media query when enabled', () => {
  const source = `.item {
    &:hover { color: var(--opus-color-accent); }
    &:focus-visible { color: var(--opus-color-focus); }
    @media (hover: hover) and (pointer: fine) {
      &:hover { color: var(--opus-color-accent); }
    }
  }`
  assert.deepEqual(checkStyleSource(source, 'item.css'), [])
  assert.deepEqual(checkStyleSource(source, 'item.css', { requireHoverMedia: true }).map(({ rule, line }) => [rule, line]), [
    ['hover-media', 2],
  ])
})

test('a role color fills an area, and what is read or drawn as a line takes the ink or the line of the role', () => {
  const issues = checkStyleSource(`.a { color: var(--opus-color-accent); }
  .b { --opus-part-ink: var(--opus-color-danger-hover); }
  .c { border-inline-end: 1px solid color-mix(in srgb, var(--opus-color-success) 40%, transparent); }
  .d { box-shadow: inset 0 -2px var(--opus-color-warning); }
  .e { --opus-part-border: var(--opus-color-accent); }
  .f { background: var(--opus-color-accent); }
  .g { background: var(--opus-part-fill, var(--opus-color-danger)); }
  .h { background: var(--opus-color-accent); color: var(--opus-color-on-accent); }
  .i { background: var(--opus-color-accent); box-shadow: inset 0 0 0 1px var(--opus-color-accent-line); }
  .j { background: color-mix(in srgb, var(--opus-color-danger) 8%, var(--opus-color-surface)); color: var(--opus-color-danger-ink); }
  .k { background: var(--opus-color-accent-line); accent-color: var(--opus-color-accent); border-color: var(--opus-color-accent-line); }
  .l { background: var(--opus-color-accent); color: var(--opus-color-on-danger); }`, 'part.css', { library: true })
  assert.deepEqual(issues.filter(issue => issue.rule === 'color-role').map(({ line }) => line), [1, 2, 3, 4, 5, 6, 7, 12])
  assert.equal(checkStyleSource('.a { color: var(--opus-color-accent); }', 'app.css').length, 0)
})

test('style checks identify managed overrides even when the value is a valid token', () => {
  const issues = checkStyleSource(`<template><button>Save</button></template>
    <style scoped>
    button { padding-inline: var(--opus-space-2xs); }
    :deep(.opus-button__icon) { color: var(--app-ink); }
    </style>`, 'App.vue')
  assert.deepEqual(issues.filter(issue => issue.rule === 'owned-property').map(issue => issue.line), [3, 4])
  assert.equal(issues.some(issue => issue.rule === 'style-token'), true)
})

test('style checks reject unknown fallback tokens, wrong categories and unverifiable view bindings', () => {
  const issues = checkStyleSource(`<template><div :style="dynamic" data-opus-style-slot="root" /></template>
    <style>.own-layout { gap: var(--opus-color-accent, var(--opus-missing)); }</style>`, 'App.vue')
  assert.deepEqual(issues.map(issue => issue.rule).sort(), ['dynamic-style', 'reserved-marker', 'token-kind', 'unknown-token'])
})

test('selection-dependent hover or press fills use the shared feedback state', () => {
  const issues = checkStyleSource(`@media (hover: hover) {
    .row:hover:not([aria-selected="true"]) { background: var(--opus-color-surface-hover); }
    .row:hover:not(:--opus-feedback-suppressed) { background: var(--opus-color-surface-hover); }
  }
  .row[aria-selected="true"] { background: var(--opus-color-selected); }
  .row[aria-selected="true"]:focus-visible { outline: 2px solid var(--opus-color-focus); }
  .row[aria-selected="true"]:active { border-color: var(--opus-color-accent); }`, 'item.css', { requireSharedFeedbackState: true })
  assert.deepEqual(issues.map(({ rule, line }) => [rule, line]), [['feedback-state', 2], ['feedback-state', 7]])
})

test('interaction feedback transitions come from one shared definition', () => {
  const issues = checkStyleSource(`.a { transition: background-color var(--opus-motion-fast) var(--opus-ease-out); }
  .b { transition: color 100ms, border-color 100ms; }
  .c { transition-property: box-shadow; }
  .opus-d { transition: var(--opus-transition-feedback); }
  .e { transition: transform var(--opus-motion-standard) var(--opus-ease-out); }
  .f { transition: background-color 100ms, rotate 100ms; }
  .g { transition: none; }
  .h { transition: 150ms ease color; }
  .i { transition: rotate 100ms, var(--opus-transition-feedback); }`, 'part.css', { library: true })
  // A mixed list or a reordered shorthand still names a feedback property; a list with the shared definition does not.
  assert.deepEqual(issues.filter(issue => issue.rule === 'feedback-transition').map(({ line }) => line), [1, 2, 3, 6, 8])
  assert.deepEqual(issues.filter(issue => issue.rule === 'redundant-feedback-transition').map(({ line }) => line), [4])
})

test('a transition or animation takes its length from the motion tokens', () => {
  const issues = checkStyleSource(`.a { animation: spin 1.4s linear infinite; }
  .b { animation: spin calc(var(--opus-motion-standard) * 1400 / 220) linear infinite; }
  .c { transition: opacity var(--opus-motion-fast) ease 300ms; }
  .d { transition-duration: 0s; }
  .e { animation-duration: 500ms; }
  .f { animation: spin calc(100ms * 3) linear; }
  .g { transition: color var(--opus-motion-fast), opacity 2s; }
  .h { --opus-chart-enter-duration: 720ms; }`, 'motion.css', { library: true })
  // A delay, a zero length and a length read by script are not lengths of motion.
  assert.deepEqual(issues.filter(issue => issue.rule === 'motion-duration').map(({ line }) => line), [1, 5, 6, 7])
  assert.equal(checkStyleSource('.a { animation: spin 1.4s linear infinite; }', 'motion.css').length, 0)
})

test('only a theme sets a theme token, and a frame states its own geometry beside it', () => {
  const source = `:root, [data-opus-theme] { --opus-motion-fast: 0ms !important; }
  .panel { --opus-frame-padding: 8px; }
  .panel { &[data-size="xs"] { --opus-radius-lg: 0px; } }
  .panel { --opus-own-frame-padding: 8px; --opus-panel-gutter: 8px; }`
  const issues = checkStyleSource(source, 'frame.css', { library: true })
  assert.deepEqual(issues.filter(issue => issue.rule === 'theme-token').map(({ line }) => line), [2, 3])
  assert.equal(checkStyleSource('[data-opus-theme] { --opus-frame-padding: 8px; }', 'theme.css', { library: true }).length, 0)
})

test('the size of a control has one default and its heights one scale', () => {
  const issues = checkStyleSource(`.a { min-block-size: var(--opus-control-size-height, var(--opus-control-height-sm)); }
  .b { font: 500 var(--opus-control-size-font, var(--opus-font-size-body))/1.35 var(--opus-font-sans); }
  .c { min-block-size: 2.75rem; }
  .d { --opus-row-height: calc(2.25rem + 2px); }
  .e { min-block-size: var(--opus-row-height, 2.75rem); }
  .f { min-block-size: var(--opus-control-size-height); padding-inline: var(--opus-control-size-padding-inline); }
  .g { inline-size: var(--opus-control-size-icon, 1rem); }
  .h { block-size: 1.75rem; min-inline-size: 5rem; }`, 'size.css', { library: true })
  // An icon stands outside a control too, and a mark that is no control may happen to be as high as one.
  assert.deepEqual(issues.filter(issue => issue.rule === 'control-size').map(({ line }) => line), [1, 2, 3, 4, 5])
  assert.equal(checkStyleSource('.a { min-block-size: 2.75rem; }', 'app.css').length, 0)
})

test('a text takes one of the four sizes of the theme', () => {
  const source = `.a { font-size: 0.8125rem; }
  .b { font: var(--opus-font-weight-medium) 13px/1.35 var(--opus-font-sans); }
  .c { font-size: var(--opus-font-size-caption); }
  .d { font-size: max(16px, 1em); }
  .e { font: var(--opus-font-weight-medium) calc(1.5 * var(--opus-font-size-heading))/1.15 var(--opus-font-sans); }
  .f { font-size: 0.75em; }`
  assert.deepEqual(checkStyleSource(source, 'text.css', { library: true }).filter(issue => issue.rule === 'font-size').map(({ line }) => line), [1, 2])
  assert.equal(checkStyleSource('.a { font-size: 0.8125rem; }', 'app.css').length, 0)
})

test('the padding of a control never adds to the height of its size', () => {
  const source = `.a { min-block-size: var(--opus-control-size-height); padding: var(--opus-space-xs) var(--opus-space-md); }
  .b { min-block-size: var(--opus-option-row-height); padding-block: var(--opus-space-2xs); }
  .c { min-block-size: var(--opus-control-size-height); padding: 0 var(--opus-space-md) var(--opus-space-xs); }
  .d { min-block-size: var(--opus-control-size-height); padding: var(--opus-control-size-inset) var(--opus-space-md); }
  .e { min-block-size: 0; padding: var(--opus-space-xs); }
  .f { min-block-size: var(--opus-control-size-height); padding-block: min(var(--opus-space-sm), var(--opus-control-size-padding-block)); }`
  assert.deepEqual(checkStyleSource(source, 'row.css', { library: true }).filter(issue => issue.rule === 'control-size').map(({ line }) => line), [1, 2, 3])
})

test('a text takes one of the three weights of the theme', () => {
  const source = `.a { font-weight: 600; }
  .b { font: 500 1rem/1.35 var(--opus-font-sans); }
  .c { font-weight: bold; }
  .d { font: 1rem/1.35 var(--opus-font-sans); }
  .e { font: var(--opus-font-weight-medium) 1rem/1.35 var(--opus-font-sans); }
  .f { font-weight: var(--opus-font-weight-semibold); }
  .g { font: inherit; font-weight: inherit; }`
  const lines = options => checkStyleSource(source, 'weight.css', options).filter(issue => issue.rule === 'font-weight').map(({ line }) => line)
  assert.deepEqual(lines({ library: true }), [1, 2, 3, 4])
  assert.deepEqual(lines({}), [])
})

test('the current place has the accent, and a chosen row and an open branch the neutral ground', () => {
  const source = `.a[aria-current]:not([aria-current="false"]) { background: var(--opus-color-selected); }
  .b:is([aria-current="page"], [aria-expanded="true"]) { background-color: var(--opus-color-selected); }
  .c { &[aria-current] { background: var(--opus-color-selected); } }
  .d[aria-current]:not([aria-current="false"]) { background: var(--opus-color-accent-soft); }
  .e[aria-selected="true"], .e[aria-current="date"] { background: var(--opus-color-selected); }
  .f[aria-expanded="true"]:not([aria-current="false"]) { background: var(--opus-color-selected); }`
  const lines = options => checkStyleSource(source, 'place.css', options).filter(issue => issue.rule === 'current-place').map(({ line }) => line)
  assert.deepEqual(lines({ library: true }), [1, 2, 3])
  assert.deepEqual(lines({}), [])
})

test('a focus ring stays inside its element', () => {
  const source = `.a:focus-visible { outline: var(--opus-focus-ring-width) solid var(--opus-color-focus); }
  .b:focus-visible { outline: var(--opus-focus-ring-width) solid var(--opus-color-focus); outline-offset: 2px; }
  .c:focus-visible { outline-offset: var(--opus-space-2xs); }
  .d { outline: var(--opus-focus-ring-width) dashed var(--opus-color-focus); outline-offset: 0; }
  .e:focus-visible { outline: var(--opus-focus-ring-width) solid var(--opus-color-focus); outline-offset: var(--opus-focus-ring-offset); }
  .f:focus-visible { outline: var(--opus-focus-ring-width) solid var(--opus-color-focus); outline-offset: var(--opus-focus-ring-mark-offset); }
  .g:focus-visible { outline: var(--opus-focus-ring-width) solid transparent; outline-offset: calc(-1 * var(--opus-focus-ring-width)); }
  .h { outline: none; }`
  const lines = options => checkStyleSource(source, 'ring.css', options).filter(issue => issue.rule === 'ring-inside').map(({ line }) => line)
  assert.deepEqual(lines({ library: true }), [1, 2, 3, 4])
  assert.deepEqual(lines({}), [])
})

test('one rule colors the hint of every control', () => {
  const source = '.a::placeholder { color: var(--opus-color-placeholder); }', rules = (file, options) => checkStyleSource(source, file, options).map(issue => issue.rule)
  assert.deepEqual(rules('src/styles/field-control.css', { library: true }), ['hint-color'])
  assert.deepEqual(rules('src/styles/input-state.css', { library: true }), [])
  assert.deepEqual(rules('app.css'), [])
})

test('a preferred width is written so that a grid track can shrink the element', () => {
  const issues = checkStyleSource(`.a { inline-size: 22rem; max-inline-size: 100%; }
  .b { inline-size: var(--opus-calendar-width, 20rem); max-inline-size: 100%; }
  .c { inline-size: min(100%, 22rem); max-inline-size: 100%; }
  .d { inline-size: 100%; max-inline-size: 100%; }
  .e { inline-size: calc(var(--text) + 1rem); max-inline-size: 100%; }
  .f { inline-size: 1rem; }
  .g { inline-size: min(100%, 22rem); contain: inline-size; contain-intrinsic-inline-size: 22rem; }
  .h { inline-size: min(var(--opus-available-inline-size), 22rem); contain: inline-size; contain-intrinsic-inline-size: min(22rem, 100cqi); }
  .i { inline-size: min(var(--opus-available-inline-size), 22rem); contain: inline-size; contain-intrinsic-inline-size: 22rem; }`, 'width.css', { library: true })
  assert.deepEqual(issues.filter(issue => issue.rule === 'preferred-width').map(({ line }) => line), [1, 2, 7, 7, 9])
  for (const options of [{}, { library: true, componentAppearanceClasses: new Set(['opus-button']) }]) {
    assert.deepEqual(checkStyleSource('.a { inline-size: 22rem; max-inline-size: 100%; }', 'width.css', options), [], 'an application lays out its own elements')
  }
})

test('the shared feedback transition alone is redundant unless it overrides or reaches what the base rule cannot', () => {
  const issues = checkStyleSource(`.opus-a { transition: var(--opus-transition-feedback); }
  .opus-b { transition: var(--opus-transition-feedback) !important; }
  .opus-c::placeholder { transition: var(--opus-transition-feedback); }
  :deep(.opus-d) { transition: var(--opus-transition-feedback); }
  [data-scope="e"][data-part="f"]::before { transition: var(--opus-transition-feedback); }
  .opus-f { transition: rotate 100ms, var(--opus-transition-feedback); }
  .card .card__arrow { transition: var(--opus-transition-feedback); }
  .card:hover button { transition: var(--opus-transition-feedback); }`, 'part.css', { library: true })
  // An element without an Opus class, part or role is not reached by the base rule, so it keeps the declaration.
  assert.deepEqual(issues.filter(issue => issue.rule === 'redundant-feedback-transition').map(({ line }) => line), [1, 5, 8])
})

test('a text is cut only where its rest can be shown', () => {
  const cut = '.opus-name { overflow: hidden; text-overflow: ellipsis; }'
  const rules = (file, options = { library: true }) => checkStyleSource(cut, file, options).map(({ rule }) => rule)
  assert.deepEqual(rules('src/styles/field-layout.css'), ['cut-text'])
  for (const file of ['src/components/overflow-text/UIOverflowText.vue', 'src/styles/tabular.css']) {
    const source = file.endsWith('.vue') ? `<style scoped>${cut}</style>` : cut
    assert.deepEqual(checkStyleSource(source, file, { library: true }), [])
  }
  assert.deepEqual(rules('app.css', {}), [], 'an application decides for itself')
})

test('component-local layout and semantic token expressions remain available', () => {
  const issues = checkStyleSource(`.picker-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: calc(var(--opus-space-xs) * 2);
    color: var(--opus-color-text);
  }`, 'picker.css')
  assert.deepEqual(issues, [])
})

test('CSS casing preserves managed-property and token checks', () => {
  const issues = checkStyleSource(`BUTTON { PADDING: 2px; }
    .opus-button { MIN-BLOCK-SIZE: 3rem; }
    .local { COLOR: VAR(/* token */ --opus-color-text); }
    .local { GAP: VAR(--opus-color-text); }
    .local { COLOR: VAR(--OPUS-color-text); }`, 'app.css')
  assert.deepEqual(issues.map(({ rule, line }) => [rule, line]), [
    ['owned-property', 1], ['owned-property', 2], ['token-kind', 4], ['style-token', 5],
  ])
})

test('documentation keeps library appearance and styles its own layout and content', () => {
  const issues = checkStyleSource(`<template>
    <UIDashboardSidebar style="--opus-dashboard-sidebar-background: white">
      <h2 class="docs-heading">Navigation</h2>
    </UIDashboardSidebar>
  </template>
  <style>
    .docs-shell { --opus-dashboard-sidebar-divider: transparent; }
    .docs-shell :deep(.opus-dashboard-nav-item__media) {
      &:hover { color: var(--opus-color-accent-ink); }
    }
    .opus-dashboard-sidebar > .docs-heading { color: var(--opus-color-text); }
    .docs-shell .opus-dashboard-sidebar { position: sticky; }
    .docs-shell:has(.opus-dashboard-sidebar) { background: var(--opus-color-surface); }
  </style>`, 'Docs.vue', {
    library: true,
    componentAppearanceClasses: new Set(['opus-dashboard-sidebar', 'opus-dashboard-nav-item__media']),
  })
  assert.deepEqual(issues.map(({ rule, line }) => [rule, line]), [
    ['component-appearance', 7], ['component-appearance', 9], ['component-appearance', 2],
  ])
})

test('template style and role checks use attribute names and literal v-bind keys', () => {
  const issues = checkStyleSource(`<template>
    <div STYLE="color: red" DATA-OPUS-STYLE-ROLE="button"></div>
    <div v-bind="{ 'style': runtimeStyle, 'data-part': 'button' }"></div>
    <div v-bind="{ ['style']: runtimeStyle }"></div>
    <div v-bind="{ title: 'style: example' }"></div>
  </template>`, 'App.vue')
  assert.deepEqual(issues.map(({ rule, line }) => [rule, line]), [
    ['owned-property', 2], ['style-token', 2], ['reserved-marker', 2], ['reserved-marker', 3],
    ['dynamic-style', 3], ['dynamic-style', 4],
  ])
})
