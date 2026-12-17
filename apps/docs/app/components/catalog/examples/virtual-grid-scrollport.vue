<script setup lang="ts">
import { useTemplateRef } from 'vue'

const scrollport = useTemplateRef<HTMLElement>('scrollport')

// Twenty rows of 25 seats, named the way a ticket shows them.
const rowNames = 'ABCDEFGHJKLMNPQRSTUV'
const seats = Array.from({ length: 500 }, (_, index) => ({
  id: index + 1,
  label: `${rowNames[Math.floor(index / 25)]}열 ${index % 25 + 1}번`,
}))
</script>

<template>
  <section ref="scrollport" data-opus-virtual-scrollport aria-label="공연장 좌석" tabindex="0">
    <p data-opus-virtual-scrollport-title>1층 좌석 500석</p>
    <UIVirtualGrid
      v-if="scrollport"
      :items="seats"
      :get-i-d="seat => seat.id"
      :scrollport="scrollport"
      :lanes="3" :lane-gap="8"
      :item-size="40"
      :row-gap="8"
    >
      <template #item="{ value }">{{ value.label }}</template>
    </UIVirtualGrid>
  </section>
</template>
