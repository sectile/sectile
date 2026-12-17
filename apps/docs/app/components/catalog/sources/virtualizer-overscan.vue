<script setup lang="ts">
import { createDenseTrackGridLayout, createUniformExtentIndex, defineComponentHandlers, trackGridLayoutStrategy } from '@sectile/opus'

const counts = defineModel<{ visible: number; mounted: number }>('counts', { default: () => ({ visible: 0, mounted: 0 }) })

const virtualizerHandlers = defineComponentHandlers('Virtualizer', {
  planChange({ placements }) {
    counts.value = { visible: placements.filter(item => item.visible).length, mounted: placements.length }
  },
})

// A hall of 120 rows with 24 seats each, labelled the way a ticket shows a seat.
const columns = 24

const rows = 120

const ids = Array.from({ length: rows * columns }, (_, index) => index)

const state = createDenseTrackGridLayout({
  rows: createUniformExtentIndex(rows, { kind: 'exact', value: 40 }),
  columns: createUniformExtentIndex(columns, { kind: 'exact', value: 112 }),
  ids,
})

const { overscan = false } = defineProps<{ overscan?: boolean }>()
</script>

<template>
  <UIVirtualizer :default-state="state" :strategy="trackGridLayoutStrategy"
    :overscan="overscan ? 160 : 0" aria-label="공연장 좌석 배치" v-bind="virtualizerHandlers" v-slot="{ placements }">
    <UIVirtualizerSurface>
      <UIVirtualizerItem v-for="item in placements" :key="item.id" :placement="item" size="both">
        {{ Math.floor(Number(item.id) / columns) + 1 }}열 {{ Number(item.id) % columns + 1 }}번
      </UIVirtualizerItem>
    </UIVirtualizerSurface>
  </UIVirtualizer>
</template>
