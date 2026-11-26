import assert from "node:assert/strict";
import test from "node:test";
import { checkStyleSource } from "@connextable/ui/style-check";

test("pointer hover rules require a hover-capable media query when enabled", () => {
  const source = `.item {
    &:hover { color: var(--ui-color-accent); }
    &:focus-visible { color: var(--ui-color-focus); }
    @media (hover: hover) and (pointer: fine) {
      &:hover { color: var(--ui-color-accent); }
    }
  }`;
  assert.deepEqual(checkStyleSource(source, "item.css"), []);
  assert.deepEqual(checkStyleSource(source, "item.css", { requireHoverMedia: true }).map(({ rule, line }) => [rule, line]), [
    ["hover-media", 2],
  ]);
});

test("style checks identify managed overrides even when the value is a valid token", () => {
  const issues = checkStyleSource(`<template><button>Save</button></template>
    <style scoped>
    button { padding-inline: var(--ui-space-2xs); }
    :deep(.ui-button__icon) { color: var(--app-ink); }
    </style>`, "App.vue");
  assert.deepEqual(issues.filter(issue => issue.rule === "owned-property").map(issue => issue.line), [3, 4]);
  assert.equal(issues.some(issue => issue.rule === "style-token"), true);
});

test("style checks reject unknown fallback tokens, wrong categories and unverifiable view bindings", () => {
  const issues = checkStyleSource(`<template><div :style="dynamic" data-ui-style-slot="root" /></template>
    <style>.own-layout { gap: var(--ui-color-accent, var(--ui-missing)); }</style>`, "App.vue");
  assert.deepEqual(issues.map(issue => issue.rule).sort(), ["dynamic-style", "reserved-marker", "token-kind", "unknown-token"]);
});

test("selection-dependent hover or press fills use the shared feedback state", () => {
  const issues = checkStyleSource(`@media (hover: hover) {
    .row:hover:not([aria-selected="true"]) { background: var(--ui-color-surface-hover); }
    .row:hover:not(:--ui-feedback-suppressed) { background: var(--ui-color-surface-hover); }
  }
  .row[aria-selected="true"] { background: var(--ui-color-selected); }
  .row[aria-selected="true"]:focus-visible { outline: 2px solid var(--ui-color-focus); }
  .row[aria-selected="true"]:active { border-color: var(--ui-color-accent); }`, "item.css", { requireSharedFeedbackState: true });
  assert.deepEqual(issues.map(({ rule, line }) => [rule, line]), [["feedback-state", 2], ["feedback-state", 7]]);
});

test("component-local layout and semantic token expressions remain available", () => {
  const issues = checkStyleSource(`.picker-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: calc(var(--ui-space-xs) * 2);
    color: var(--ui-color-text);
  }`, "picker.css");
  assert.deepEqual(issues, []);
});

test("CSS casing preserves managed-property and token checks", () => {
  const issues = checkStyleSource(`BUTTON { PADDING: 2px; }
    .ui-button { MIN-BLOCK-SIZE: 3rem; }
    .local { COLOR: VAR(/* token */ --ui-color-text); }
    .local { GAP: VAR(--ui-color-text); }
    .local { COLOR: VAR(--UI-color-text); }`, "app.css");
  assert.deepEqual(issues.map(({ rule, line }) => [rule, line]), [
    ["owned-property", 1], ["owned-property", 2], ["token-kind", 4], ["style-token", 5],
  ]);
});

test("template style and role checks use attribute names and literal v-bind keys", () => {
  const issues = checkStyleSource(`<template>
    <div STYLE="color: red" DATA-UI-STYLE-ROLE="button"></div>
    <div v-bind="{ 'style': runtimeStyle, 'data-part': 'button' }"></div>
    <div v-bind="{ ['style']: runtimeStyle }"></div>
    <div v-bind="{ title: 'style: example' }"></div>
  </template>`, "App.vue");
  assert.deepEqual(issues.map(({ rule, line }) => [rule, line]), [
    ["owned-property", 2], ["style-token", 2], ["reserved-marker", 2], ["reserved-marker", 3],
    ["dynamic-style", 3], ["dynamic-style", 4],
  ]);
});
