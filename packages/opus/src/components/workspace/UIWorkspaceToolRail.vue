<script setup lang="ts">
import { ref, useTemplateRef, watch, type VNodeChild } from 'vue'
import { UIToolbar } from '../collection/toolbar'
import type { CollectionActions } from '../collection/collection-actions'

defineProps<{ label: string; items: readonly string[]; actions?: CollectionActions }>()
defineSlots<{ default(): VNodeChild }>()

const rail = useTemplateRef<HTMLDivElement>('rail')
const orientation = ref<'vertical' | 'horizontal'>('vertical')

watch(rail, (element, _, onCleanup) => {
  const workspace = element?.closest('.ui-workspace')
  const view = element?.ownerDocument.defaultView
  if (!element || !workspace || !view) return

  const measure = () => {
    const value = view.getComputedStyle(element).getPropertyValue('--ui-workspace-tool-orientation').trim()
    orientation.value = value === 'horizontal' ? 'horizontal' : 'vertical'
  }

  measure()
  if (typeof view.ResizeObserver !== 'function') return
  const observer = new view.ResizeObserver(measure)
  observer.observe(workspace)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })
</script>

<template>
  <div ref="rail" class="ui-workspace-tool-rail">
    <UIToolbar
      class="ui-workspace-tool-rail__toolbar" :label="label" :items="items"
      v-bind="actions === undefined ? {} : { actions }" :orientation="orientation"
    >
      <slot />
    </UIToolbar>
  </div>
</template>

<style scoped>
.ui-workspace-tool-rail { min-inline-size: 0; }

.ui-workspace-tool-rail__toolbar {
  max-inline-size: 100%;
  padding: 0;
  border: 0;
  background: transparent;
}
</style>
