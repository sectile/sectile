<script lang="ts">
export interface VisibleCells {
  readonly count: number
  /** The first visible cell, or null before the first layout. */
  readonly first: string | null
}
</script>

<script setup lang="ts">
import { createDenseTrackGridLayout, createUniformExtentIndex, trackGridLayoutStrategy, useVirtualizer } from '@sectile/opus'
import { shallowRef, watchEffect } from 'vue'

const count = 30
const ids = Array.from({ length: count * count }, (_, index) =>
  `${Math.floor(index / count) + 1}행 ${index % count + 1}열`,
)
const state = shallowRef(createDenseTrackGridLayout({
  rows: createUniformExtentIndex(count, { kind: 'exact', value: 36 }),
  columns: createUniformExtentIndex(count, { kind: 'exact', value: 96 }),
  ids,
}))
const scrollport = shallowRef<HTMLElement | null>(null)
const surface = shallowRef<HTMLElement | null>(null)
const { plan } = useVirtualizer({ state, strategy: trackGridLayoutStrategy, scrollport, surface })

// The cells the current plan shows, for the application to read.
const visible = defineModel<VisibleCells>('visible', { default: () => ({ count: 0, first: null }) })

watchEffect(() => {
  const shown = plan.value?.placements.filter(item => item.visible) ?? []
  visible.value = { count: shown.length, first: shown[0] === undefined ? null : String(shown[0].id) }
})
</script>

<template>
  <section ref="scrollport" data-opus-virtual-scrollport aria-label="렌더 범위를 관찰하는 가상 배치" tabindex="0">
    <div ref="surface" class="surface" :style="{
      width: `${plan?.contentSize.width ?? 0}px`,
      height: `${plan?.contentSize.height ?? 0}px`,
    }">
      <div v-for="{ id, rect } in plan?.placements" :key="id" class="cell" :style="{
        left: `${rect.x}px`,
        top: `${rect.y}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
      }">{{ id }}</div>
    </div>
  </section>
</template>

<style scoped>
.surface {
  position: relative;
}

.cell {
  position: absolute;
  box-sizing: border-box;
  padding: var(--opus-space-xs);
  border: 1px solid var(--opus-color-divider);
  background: var(--opus-color-surface-muted);
}
</style>
