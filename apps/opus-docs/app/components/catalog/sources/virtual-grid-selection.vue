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
  <div class="example-actions example-actions--footer">
    <UIButton size="sm" variant="outline" @click="grid?.scrollToID(selected, 'center')">선택 위치로 이동</UIButton>
  </div>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--footer {
  min-block-size: var(--ui-control-height-small);
  padding-block-start: var(--ui-space-sm);
  border-block-start: 1px solid var(--ui-color-divider);
}

:where(table, [role="table"], [role="grid"], [role="treegrid"], [data-ui-tabular-scroll]) + .example-actions--footer {
  margin-block-start: var(--ui-space-sm);
}

.example-actions--footer > output {
  flex: 1 1 12rem;
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  font-variant-numeric: tabular-nums;
}
</style>
