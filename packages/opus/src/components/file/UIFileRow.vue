<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef, watchEffect } from 'vue'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { TextFileIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { defineRecipe } from '../shared/recipe-variants'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'
import { useFileSizeFormat } from './file-size'
import { fileMessages } from './file.messages'

const props = defineProps<{
  file?: File | null | undefined
  /** The row stands for several files: it says how many are selected and announces a change of the number. */
  selection?: { id: string; count: number } | undefined
  placeholder?: string
  preview?: boolean
  size?: ControlSize | undefined
}>()
const row = useTemplateRef<HTMLDivElement>('row')
const messages = useMessages('file', fileMessages)
const filled = computed(() => !!props.file || !!props.selection?.count)
const name = computed(() => props.file?.name
  ?? (props.selection?.count ? messages.value.selectedCount(props.selection.count) : props.placeholder ?? messages.value.chooseFile))
const mounted = ref(false)
const image = ref('')
const fileSize = useFileSizeFormat()
const fileRowRecipe = defineRecipe({
  slots: { root: { class: 'opus-field-control opus-inset-frame opus-file-row' } },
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
</script>

<template>
  <div
    ref="row"
    v-bind="{
      ...fileRowRecipe({ picker: $slots['picker'] ? 'present' : undefined, value: filled ? undefined : 'empty' }).root,
      ...controlRecipe({ size }).root,
    }"
  >
    <span class="opus-file-row__preview" aria-hidden="true">
      <img v-if="image" :src="image" alt="" @error="image = ''">
      <slot v-else name="icon"><TextFileIcon /></slot>
    </span>
    <div class="opus-file-row__details">
      <strong :id="selection?.id" :role="selection && 'status'" :title="file?.name" :class="{ 'opus-placeholder': !filled }">
        <UIOverflowText :text="$slots['name'] ? undefined : name" :preserve-extension="!!file" :trigger="row">
          <template v-if="$slots['name']" #default><slot name="name">{{ name }}</slot></template>
        </UIOverflowText>
      </strong>
      <small v-if="file">{{ fileSize.format(file.size) }}</small>
      <slot name="metadata" />
    </div>
    <div v-if="$slots['actions'] || $slots['picker']" class="opus-file-row__actions" data-opus-button-context="inset">
      <slot name="actions" />
      <div v-if="$slots['picker']" class="opus-file-row__picker" data-opus-button-context="row-picker"><slot name="picker" /></div>
    </div>
    <slot />
  </div>
</template>

<style scoped>
.opus-file-row {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  column-gap: var(--opus-space-sm);
  min-inline-size: 0;
  block-size: var(--opus-control-size-height);
  padding: var(--opus-control-size-inset);
}

@media (hover: hover) {
  .opus-file-row:has(.opus-file-row__picker button:enabled:not([aria-disabled="true"]):hover) {
    background: var(--opus-color-surface-hover);
  }
}

.opus-file-row:has(.opus-file-row__picker button:enabled:not([aria-disabled="true"]):active) {
  background: var(--opus-color-surface-active);
}

.opus-file-row:has(.opus-file-row__picker button:focus-visible) {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}

.opus-file-row__preview {
  display: grid;
  place-items: center;
  inline-size: var(--opus-inset-size);
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--opus-inset-radius);
  color: var(--opus-color-text-muted);
}

.opus-file-row__preview img {
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}

.opus-file-row__preview :deep(svg) {
  inline-size: var(--opus-control-size-icon);
  block-size: var(--opus-control-size-icon);
}

.opus-file-row__details {
  display: flex;
  align-items: baseline;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.opus-file-row__details strong {
  min-inline-size: 0;
  font-weight: inherit;
}

.opus-file-row__details small,
.opus-file-row__details :slotted(small) {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.opus-file-row__actions {
  display: flex;
  flex-wrap: nowrap;
  justify-content: end;
  gap: var(--opus-space-xs);
}

.opus-file-row__picker :deep(button) {
  position: static;
}

.opus-file-row__picker :deep(button:focus-visible) {
  outline: none;
}

.opus-file-row__picker :deep(button)::after {
  position: absolute;
  inset: 0;
  border-radius: var(--opus-control-size-radius);
  content: "";
}

.opus-file-row[data-pickable] .opus-file-row__actions > :deep(button) {
  position: relative;
  z-index: 1;
}

</style>
