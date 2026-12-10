<script setup lang="ts">
import { useTemplateRef } from "vue";

const items = Array.from({ length: 1600 }, (_, index) => index + 1);

const selected = defineModel<number>("selected", { default: 12 });

const grid = useTemplateRef("grid");
</script>

<template>
  <UIVirtualGrid
    ref="grid"
    :items="items"
    :get-i-d="id => id"
    :min-lane-size="100" :max-lanes="5" :lane-gap="8"
    :item-size="52"
    :item-attributes="id => ({ 'data-ui-virtual-current': id === selected || undefined })"
    :row-gap="8"
    aria-label="부품 상자"
  >
    <template #item="{ id }">
      <UIToggleButton size="sm" variant="ghost" :model-value="selected === id" @update:model-value="selected = Number(id)">상자 {{ id }}</UIToggleButton>
    </template>
  </UIVirtualGrid>
  <div class="selection-actions">
    <UIButton size="sm" variant="outline" @click="grid?.scrollToID(selected, 'center')">선택 위치로 이동</UIButton>
  </div>
</template>

<style scoped>
.selection-actions {
  display: flex;
  justify-content: end;
  margin-block-start: var(--ui-space-sm);
}
</style>
