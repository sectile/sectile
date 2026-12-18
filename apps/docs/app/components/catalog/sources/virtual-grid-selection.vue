<script lang="ts">
const aisles = 'ABCDEFGHJKLMNPQR'

const parts = ['볼트', '너트', '와셔', '리벳', '스프링', '베어링', '패킹', '퓨즈']

// Sixteen aisles of 25 racks with four levels each; a bin code reads aisle, rack and level.
export function binOf(id: number) {
  const index = id - 1
  const rack = String(Math.floor(index / 4) % 25 + 1).padStart(2, '0')
  return {
    code: `${aisles[Math.floor(index / 100)]}${rack}-${index % 4 + 1}`,
    part: parts[(index * 5 + Math.floor(index / 4)) % parts.length]!,
  }
}
</script>

<script setup lang="ts">
import { useTemplateRef } from 'vue'

const items = Array.from({ length: 1600 }, (_, index) => index + 1)

const selected = defineModel<number>('selected', { default: 12 })

const grid = useTemplateRef('grid')
</script>

<template>
  <UIVirtualGrid
    ref="grid"
    :items="items"
    :get-i-d="id => id"
    :min-lane-size="100" :max-lanes="5" :lane-gap="8"
    :item-size="52"
    :initial-viewport="{ x: 0, y: 0, width: 708, height: 270 }"
    :item-attributes="id => ({ 'data-opus-virtual-current': id === selected || undefined })"
    :row-gap="8"
    aria-label="부품 보관함"
  >
    <template #item="{ id }">
      <UIToggleButton size="sm" variant="ghost" :model-value="selected === id" @update:model-value="selected = Number(id)">
        {{ binOf(Number(id)).code }} {{ binOf(Number(id)).part }}
      </UIToggleButton>
    </template>
  </UIVirtualGrid>
  <div class="selection-actions">
    <UIButton size="sm" variant="outline" @click="grid?.scrollToID(selected, 'center')">선택 위치로 이동</UIButton>
  </div>
</template>

<style scoped>
.selection-actions {
  display: flex;
  margin-block-start: var(--opus-space-sm);
}
</style>
