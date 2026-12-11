<script setup lang="ts">
import { useLayoutBasis } from '@sectile/vue/layout-basis'
import { computed, useTemplateRef, type VNodeChild } from 'vue'
import { UIToolbar } from '../collection/toolbar'
import type { CollectionActions } from '../collection/collection-actions'

defineProps<{ label: string; items: readonly string[]; actions?: CollectionActions }>()
defineSlots<{ default(): VNodeChild }>()

// The workspace container query lays the tools out in a row; the probe resizes when it does.
const rail = useTemplateRef<HTMLDivElement>('rail')
const basisProbe = useTemplateRef<HTMLSpanElement>('basis')
const basis = useLayoutBasis(() => rail.value && basisProbe.value
  ? { element: rail.value, marker: basisProbe.value, property: '--opus-workspace-tool-horizontal' }
  : undefined)
const orientation = computed(() => basis.value.projection === '1' ? 'horizontal' : 'vertical')
</script>

<template>
  <div ref="rail" class="opus-workspace-tool-rail">
    <span ref="basis" class="opus-workspace-tool-rail__basis" aria-hidden="true" />
    <UIToolbar
      class="opus-workspace-tool-rail__toolbar" :label="label" :items="items"
      v-bind="actions === undefined ? {} : { actions }" :orientation="orientation"
    >
      <slot />
    </UIToolbar>
  </div>
</template>

<style scoped>
.opus-workspace-tool-rail { min-inline-size: 0; }

/* Layout basis probe: its inline size follows the row projection, so a change is observed. */
.opus-workspace-tool-rail__basis {
  position: absolute;
  inline-size: calc(1px + var(--opus-workspace-tool-horizontal, 0) * 1px);
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  pointer-events: none;
}

.opus-workspace-tool-rail__toolbar {
  max-inline-size: 100%;
  padding: 0;
  border: 0;
  background: transparent;
}
</style>
