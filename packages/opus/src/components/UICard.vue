<script setup lang="ts">
import { computed, type VNodeChild } from "vue";

const props = withDefaults(defineProps<{
  as?: "div" | "section" | "article" | "aside" | "li";
  title?: string;
  description?: string;
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
}>(), { as: "div", headingLevel: 3 });

const titleText = computed(() => props.title?.trim());
const descriptionText = computed(() => props.description?.trim());

defineSlots<{
  actions?(): VNodeChild;
  default?(): VNodeChild;
  footer?(): VNodeChild;
}>();
</script>

<template>
  <component :is="as" class="ui-card">
    <div v-if="titleText || descriptionText || $slots.actions" class="ui-card__header">
      <div v-if="titleText || descriptionText" class="ui-card__heading ui-control-text" data-ui-control-size="sm">
        <component :is="`h${headingLevel}`" v-if="titleText" class="ui-card__title">{{ titleText }}</component>
        <p v-if="descriptionText" class="ui-card__description">{{ descriptionText }}</p>
      </div>
      <div v-if="$slots.actions" class="ui-card__actions"><slot name="actions" /></div>
    </div>
    <div class="ui-card__body"><slot /></div>
    <div v-if="$slots.footer" class="ui-card__footer"><slot name="footer" /></div>
  </component>
</template>

<style scoped>
.ui-card {
  --_ui-card-padding-block: var(--ui-card-padding-block, var(--ui-space-md));
  --_ui-card-padding-inline: var(--ui-card-padding-inline, var(--ui-space-md));
  --_ui-card-outer-radius: var(--ui-card-outer-radius, var(--ui-panel-radius));
  --ui-card-inner-radius:
    max(0px, calc(var(--_ui-card-outer-radius) - var(--ui-frame-border-width) - var(--_ui-card-padding-inline))) /
    max(0px, calc(var(--_ui-card-outer-radius) - var(--ui-frame-border-width) - var(--_ui-card-padding-block)));

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: var(--ui-card-gap, var(--ui-space-md));
  box-sizing: border-box;
  min-inline-size: 0;
  padding: var(--_ui-card-padding-block) var(--_ui-card-padding-inline);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--_ui-card-outer-radius);
  background: var(--ui-color-surface);
}

.ui-card__header,
.ui-card__actions {
  display: flex;
  flex-wrap: wrap;
}

.ui-card__header {
  align-items: flex-start;
  gap: var(--ui-space-sm) var(--ui-space-md);
}

.ui-card__heading {
  flex: 1 1 min(100%, 8rem);
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: var(--ui-space-2xs);
  word-break: keep-all;
}

.ui-card__title,
.ui-card__description {
  margin: 0;
}

.ui-card__title {
  font-size: var(--ui-font-size-body);
  font-weight: 650;
}

.ui-card__description {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.ui-card__actions {
  align-items: center;
  justify-content: end;
  gap: var(--ui-space-xs);
  min-inline-size: 0;
  max-inline-size: 100%;
  margin-inline-start: auto;
}

.ui-card__body {
  min-inline-size: 0;
  border-radius: var(--ui-card-inner-radius);
}
</style>
