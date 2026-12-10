<script setup lang="ts">
import { FileText } from '@lucide/vue'
import { computed, onMounted, ref, useTemplateRef, watchEffect } from 'vue'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { defineRecipe } from '../shared/recipe-variants'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'

const props = defineProps<{ file?: File | null | undefined; placeholder?: string; preview?: boolean; size?: ControlSize | undefined }>()
const row = useTemplateRef<HTMLDivElement>('row')
const name = computed(() => props.file?.name ?? props.placeholder ?? '파일 선택')
const mounted = ref(false)
const image = ref('')
const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })
const fileRowRecipe = defineRecipe({
  slots: { root: { class: 'ui-field-control ui-inset-frame ui-file-row' } },
  variants: {
    picker: { present: { root: { 'data-pickable': '' } } },
    value: { empty: { root: { 'data-empty': 'true' } } },
  },
})

onMounted(() => { mounted.value = true })
watchEffect((onCleanup) => {
  const file = props.file
  if (!mounted.value || !props.preview || !file?.type.startsWith('image/')) return
  const url = URL.createObjectURL(file)
  image.value = url
  onCleanup(() => {
    URL.revokeObjectURL(url)
    image.value = ''
  })
})

function formatSize(bytes: number) {
  if (bytes < 1024) return `${number.format(bytes)} B`
  if (bytes < 1024 ** 2) return `${number.format(bytes / 1024)} KB`
  return `${number.format(bytes / 1024 ** 2)} MB`
}
</script>

<template>
  <div
    ref="row"
    v-bind="{
      ...fileRowRecipe({ picker: $slots['picker'] ? 'present' : undefined, value: file ? undefined : 'empty' }).root,
      ...controlRecipe({ size }).root,
    }"
  >
    <span class="ui-file-row__preview" aria-hidden="true">
      <img v-if="image" :src="image" alt="" @error="image = ''">
      <slot v-else name="icon"><FileText /></slot>
    </span>
    <div class="ui-file-row__details">
      <strong :title="file?.name">
        <UIOverflowText :text="$slots['name'] ? undefined : name" :preserve-extension="!!file" :trigger="row">
          <template v-if="$slots['name']" #default><slot name="name">{{ name }}</slot></template>
        </UIOverflowText>
      </strong>
      <small v-if="file">{{ formatSize(file.size) }}</small>
      <slot name="metadata" />
    </div>
    <div v-if="$slots['actions'] || $slots['picker']" class="ui-file-row__actions" data-ui-button-context="inset">
      <slot name="actions" />
      <div v-if="$slots['picker']" class="ui-file-row__picker" data-ui-button-context="row-picker"><slot name="picker" /></div>
    </div>
    <slot />
  </div>
</template>

<style scoped>
.ui-file-row {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  column-gap: var(--ui-space-sm);
  min-inline-size: 0;
  block-size: var(--ui-control-size-height);
  padding: var(--ui-frame-padding);
}

@media (hover: hover) {
  .ui-file-row:has(.ui-file-row__picker button:enabled:not([aria-disabled="true"]):hover) {
    background: var(--ui-color-surface-hover);
  }
}

.ui-file-row:has(.ui-file-row__picker button:enabled:not([aria-disabled="true"]):active) {
  background: var(--ui-color-surface-active);
}

.ui-file-row:has(.ui-file-row__picker button:focus-visible) {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: var(--ui-focus-ring-offset);
}

.ui-file-row[data-disabled] {
  background: var(--ui-color-surface-muted);
}

.ui-file-row[data-disabled] .ui-file-row__details strong {
  color: var(--ui-color-disabled);
}

.ui-file-row__preview {
  display: grid;
  place-items: center;
  inline-size: var(--ui-inset-size);
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--ui-inset-radius);
  color: var(--ui-color-text-muted);
}

.ui-file-row__preview img {
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}

.ui-file-row__preview :deep(svg) {
  inline-size: var(--ui-control-size-icon);
  block-size: var(--ui-control-size-icon);
}

.ui-file-row__details {
  display: flex;
  align-items: baseline;
  gap: var(--ui-space-sm);
  min-inline-size: 0;
}

.ui-file-row__details strong {
  min-inline-size: 0;
  color: var(--ui-color-text);
  font-weight: inherit;
}

.ui-file-row__details small,
.ui-file-row__details :slotted(small) {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ui-file-row[data-empty] .ui-file-row__details strong {
  color: var(--ui-color-placeholder);
}

.ui-file-row__actions {
  display: flex;
  flex-wrap: nowrap;
  justify-content: end;
  gap: var(--ui-space-xs);
}

.ui-file-row__picker :deep(button) {
  position: static;
}

.ui-file-row__picker :deep(button:focus-visible) {
  outline: none;
}

.ui-file-row__picker :deep(button)::after {
  position: absolute;
  inset: 0;
  border-radius: var(--ui-control-size-radius);
  content: "";
}

.ui-file-row[data-pickable] .ui-file-row__actions > :deep(button) {
  position: relative;
  z-index: 1;
}

</style>
