<script setup lang="ts">
import { computed, type VNodeChild } from 'vue'

const props = withDefaults(defineProps<{
  as?: 'div' | 'section' | 'article' | 'aside' | 'li'
  title?: string
  description?: string
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6
}>(), { as: 'div', headingLevel: 3 })

const titleText = computed(() => props.title?.trim())
const descriptionText = computed(() => props.description?.trim())

defineSlots<{
  actions?(): VNodeChild
  default?(): VNodeChild
  footer?(): VNodeChild
}>()
</script>

<template>
  <component :is="as" class="opus-card">
    <div v-if="titleText || descriptionText || $slots['actions']" class="opus-card__header">
      <div v-if="titleText || descriptionText" class="opus-card__heading">
        <component :is="`h${headingLevel}`" v-if="titleText" class="opus-card__title">{{ titleText }}</component>
        <p v-if="descriptionText" class="opus-card__description">{{ descriptionText }}</p>
      </div>
      <div v-if="$slots['actions']" class="opus-card__actions"><slot name="actions" /></div>
    </div>
    <div class="opus-card__body"><slot /></div>
    <div v-if="$slots['footer']" class="opus-card__footer"><slot name="footer" /></div>
  </component>
</template>

<style scoped>
.opus-card {
  --_ui-card-padding-block: var(--opus-card-padding-block, var(--opus-space-md));
  --_ui-card-padding-inline: var(--opus-card-padding-inline, var(--opus-space-md));
  --_ui-card-outer-radius: var(--opus-card-outer-radius, var(--opus-panel-radius));
  --opus-card-inner-radius:
    max(0px, calc(var(--_ui-card-outer-radius) - var(--opus-frame-border-width) - var(--_ui-card-padding-inline))) /
    max(0px, calc(var(--_ui-card-outer-radius) - var(--opus-frame-border-width) - var(--_ui-card-padding-block)));

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: var(--opus-card-gap, var(--opus-space-md));
  box-sizing: border-box;
  min-inline-size: 0;
  padding: var(--_ui-card-padding-block) var(--_ui-card-padding-inline);
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--_ui-card-outer-radius);
  background: var(--opus-color-surface);
}

.opus-card__header,
.opus-card__actions {
  display: flex;
  flex-wrap: wrap;
}

.opus-card__header {
  align-items: center;
  gap: var(--opus-space-sm) var(--opus-space-md);
}

.opus-card__heading {
  display: flex;
  flex: 1 1 min(100%, 8rem);
  flex-direction: column;
  gap: var(--opus-space-2xs);
  min-inline-size: 0;
  line-height: 1.35;
  overflow-wrap: anywhere;
  word-break: keep-all;
}

.opus-card__title,
.opus-card__description {
  margin: 0;
}

.opus-card__title {
  font-size: var(--opus-font-size-body);
  font-weight: var(--opus-font-weight-bold);
}

.opus-card__description {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}

.opus-card__actions {
  align-items: center;
  justify-content: end;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
  max-inline-size: 100%;
  margin-inline-start: auto;
}

.opus-card__body {
  min-inline-size: 0;
  border-radius: var(--opus-card-inner-radius);
}
</style>
