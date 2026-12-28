<script setup lang="ts">
import { CheckedIcon, IndeterminateIcon } from '../shared/icons'
import { choiceRecipe } from '../shared/control.style'

const { mark } = choiceRecipe()
</script>

<template>
  <span class="opus-checkbox__box">
    <slot name="control" />
    <span class="opus-checkbox__marks" aria-hidden="true">
      <slot>
        <CheckedIcon v-bind="mark" class="opus-checkbox__mark opus-checkbox__mark--checked" :stroke-width="3" />
        <IndeterminateIcon v-bind="mark" class="opus-checkbox__mark opus-checkbox__mark--mixed" :stroke-width="3" />
      </slot>
    </span>
  </span>
</template>

<style scoped>
.opus-checkbox__box {
  /* As large as the icon of the control and its border, and as in the default size outside a control. */
  --opus-choice-box-size: calc(var(--opus-control-size-icon, var(--opus-icon-size-md)) + 0.125rem);

  position: relative;
  display: inline-grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  inline-size: var(--opus-choice-box-size);
  block-size: var(--opus-choice-box-size);
  border: 1px solid var(--opus-refused-line, var(--opus-choice-mark-line, var(--opus-color-border-strong)));
  border-radius: var(--opus-radius-xs);
  background: var(--opus-choice-mark-fill, var(--opus-color-raised));
  color: var(--opus-color-on-accent);
  vertical-align: middle;
}

:is(.opus-checkbox, [data-scope="checkbox-group"][data-part="item"], [data-scope="checkbox-tree"][data-part="item"]):is([aria-checked="true"], [aria-checked="mixed"]) .opus-checkbox__box,
.opus-checkbox__box:has(> .opus-checkbox__control:is(:checked, :indeterminate, [aria-checked="true"], [aria-checked="mixed"])) {
  --opus-choice-mark-ring-color: var(--opus-color-on-accent);

  /* The mark tells the state on the fill, so the box draws no line. */
  border-color: var(--opus-refused-line, transparent);
  background: var(--opus-color-accent);
  color: var(--opus-color-on-accent);
}

/* Read-only keeps the mark and gives up the fill, which asks for a press. */
:is(.opus-checkbox, [data-scope="checkbox-group"][data-part="item"], [data-scope="checkbox-tree"][data-part="item"]):is([aria-readonly="true"], [aria-readonly="true"] *):is([aria-checked="true"], [aria-checked="mixed"]) .opus-checkbox__box {
  --opus-choice-mark-ring-color: var(--opus-color-focus);

  border-color: var(--opus-refused-line, var(--opus-choice-mark-line, var(--opus-color-accent-line)));
  background: var(--opus-choice-mark-fill, var(--opus-color-raised));
  color: var(--opus-color-accent-line);
}

.opus-checkbox__box > :slotted(.opus-checkbox__control) {
  position: absolute;
  inset: -1px;
  box-sizing: border-box;
  inline-size: calc(100% + 2px);
  block-size: calc(100% + 2px);
  min-inline-size: 0;
  min-block-size: 0;
  max-inline-size: none;
  margin: 0;
  padding: 0;
  border: 0;
  opacity: 0;
  cursor: pointer;
}

/* A control that holds one choice among several is a radio: a ring with a dot instead of a filled box with a mark. */
/* A radio group with nothing chosen is `:indeterminate`, which must not fill the ring like a mixed checkbox. */
.opus-checkbox__box:has(> .opus-checkbox__control:is([type="radio"], [role="radio"])) {
  --opus-choice-mark-ring-color: var(--opus-color-focus);

  border-color: var(--opus-refused-line, var(--opus-choice-mark-line, var(--opus-color-border-strong)));
  border-radius: 50%;
  background: var(--opus-color-raised);
}

.opus-checkbox__box:has(> .opus-checkbox__control:is([type="radio"], [role="radio"])) > .opus-checkbox__marks {
  display: none;
}

.opus-checkbox__box:has(> .opus-checkbox__control:is([type="radio"], [role="radio"]))::after {
  inline-size: calc(var(--opus-choice-box-size) / 2);
  block-size: calc(var(--opus-choice-box-size) / 2);
  border-radius: 50%;
  background: var(--opus-color-accent-line);
  content: "";
  opacity: 0;
  pointer-events: none;
  scale: 0.5;
  transition:
    opacity var(--opus-motion-fast) var(--opus-ease-out),
    scale var(--opus-motion-fast) var(--opus-ease-out);
}

.opus-checkbox__box:has(> .opus-checkbox__control:is([type="radio"], [role="radio"]):is(:checked, [aria-checked="true"])) {
  border-color: var(--opus-refused-line, var(--opus-choice-mark-line, var(--opus-color-accent-line)));
  background: var(--opus-color-raised);
}

.opus-checkbox__box:has(> .opus-checkbox__control:is([type="radio"], [role="radio"]):is(:checked, [aria-checked="true"]))::after {
  opacity: 1;
  scale: 1;
}

/*
 * Forced colors replaces every background with Canvas, which would hide the dot, and draws the border the same
 * checked or not. The ring takes system colors and the dot Highlight, as the radio group's ring does; the check
 * and minus marks stroke with currentColor, which stays readable, so they need nothing.
 */
@media (forced-colors: active) {
  .opus-checkbox__box:has(> .opus-checkbox__control:is([type="radio"], [role="radio"])) {
    --opus-choice-mark-ring-color: Highlight;

    forced-color-adjust: none;
    border-color: ButtonText;
    background: Canvas;
  }

  .opus-checkbox__box:has(> .opus-checkbox__control:is([type="radio"], [role="radio"]))::after {
    background: Highlight;
  }

  .opus-checkbox__box:has(> .opus-checkbox__control:is([type="radio"], [role="radio"]):is(:checked, [aria-checked="true"])) {
    border-color: Highlight;
    background: Canvas;
  }
}

/* The control lies over the box and is not seen, so the box shows its focus, as the mark of a choice does (choice.css). */
.opus-checkbox__box:has(> .opus-checkbox__control:focus-visible) {
  --opus-choice-mark-ring: solid;
  --opus-choice-mark-line: var(--opus-color-focus);
}

.opus-checkbox__box:has(> .opus-checkbox__control:disabled) {
  opacity: 0.5;
}

.opus-checkbox__box > :slotted(.opus-checkbox__control:disabled) {
  cursor: not-allowed;
}

/* A control that refuses a gesture while a request runs keeps the focus, so its box shows the refusal the way a disabled one shows its state. */
.opus-checkbox__box:has(> .opus-checkbox__control[aria-disabled="true"]) {
  opacity: 0.5;
}

.opus-checkbox__box > :slotted(.opus-checkbox__control[aria-disabled="true"]) {
  cursor: not-allowed;
}

/* The control whose request runs is refused too, and shows that it waits; this rule follows the one above. */
.opus-checkbox__box > :slotted(.opus-checkbox__control[aria-busy="true"]) {
  cursor: progress;
}

.opus-checkbox__marks {
  display: grid;
  place-items: center;
  pointer-events: none;
}

.opus-checkbox__mark {
  grid-area: 1 / 1;
}

:is(.opus-checkbox, [data-scope="checkbox-group"][data-part="item"], [data-scope="checkbox-tree"][data-part="item"])[aria-checked="true"] .opus-checkbox__mark--checked,
.opus-checkbox__box:has(> .opus-checkbox__control:is(:checked:not(:indeterminate), [aria-checked="true"])) .opus-checkbox__mark--checked,
:is(.opus-checkbox, [data-scope="checkbox-tree"][data-part="item"])[aria-checked="mixed"] .opus-checkbox__mark--mixed,
.opus-checkbox__box:has(> .opus-checkbox__control:is(:indeterminate, [aria-checked="mixed"])) .opus-checkbox__mark--mixed {
  opacity: 1;
  scale: 1;
}
</style>
