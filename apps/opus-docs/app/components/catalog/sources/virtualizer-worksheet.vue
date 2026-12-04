<script lang="ts">
export const rows = 80;

export const columns = 32;
</script>

<script setup lang="ts">
import { defineComponentHandlers, createDenseTrackGridLayout, createUniformExtentIndex, trackGridLayoutStrategy } from "@connextable/ui";
import { useTemplateRef } from "vue";

const cells = Array.from({ length: rows * columns }, (_, index) => {
  const row = 1 + Math.floor(index / columns);
  const column = 1 + index % columns;
  return `${row}행 ${column}열`;
});

const target = cells[1399]!;

const current = defineModel<string>("current", { default: "" });

const worksheet = useTemplateRef<{ scrollTo(id: string, alignment: "center"): unknown }>("worksheet");

const state = createDenseTrackGridLayout({
  rows: createUniformExtentIndex(rows, { kind: "exact", value: 47 }),
  columns: createUniformExtentIndex(columns, { kind: "exact", value: 107 }),
  ids: cells,
});

const goToTargetHandlers = defineComponentHandlers("Button", {
  click() {
    current.value = target;
    worksheet.value?.scrollTo(target, "center");
  },
});
</script>

<template>
  <div class="example-surface__bar">
    <UIButton size="sm" variant="outline" v-bind="goToTargetHandlers">
      {{ target }}로 이동
    </UIButton>
  </div>
  <UIVirtualizer ref="worksheet" :default-state="state" :strategy="trackGridLayoutStrategy"
    aria-label="정산 워크시트" v-slot="{ placements }">
    <UIVirtualizerSurface>
      <UIVirtualizerItem v-for="item in placements" :key="item.id" :placement="item" size="both"
        :data-ui-virtual-current="item.id === current || undefined">
        {{ item.id }}
      </UIVirtualizerItem>
    </UIVirtualizerSurface>
  </UIVirtualizer>
</template>

<style scoped>
.example-surface {
  --example-surface-padding: var(--ui-space-sm);
  --example-surface-radius: var(--ui-radius-lg);
  --example-inner-radius: max(0px, calc(var(--example-surface-radius) - 1px - var(--example-surface-padding)));
  --ui-tabular-radius: var(--example-inner-radius);
  --ui-virtual-radius: var(--example-inner-radius);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--ui-color-surface-readonly);
}

.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  min-block-size: var(--ui-control-height-small);
  padding-inline: var(--ui-space-xs);
  font-size: var(--ui-font-size-body-sm);
}

.example-surface__bar > output {
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>
