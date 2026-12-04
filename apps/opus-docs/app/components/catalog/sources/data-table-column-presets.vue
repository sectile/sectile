<script setup lang="ts">
import { createTableData } from "@connextable/ui";
import { computed } from "vue";

const column = {
  order: { id: "order", label: "주문 번호" },
  location: { id: "location", label: "창고 위치" },
  units: { id: "units", label: "포장 수량", align: "end" },
  carrier: { id: "carrier", label: "택배사" },
  tracking: { id: "tracking", label: "운송장 번호" },
  destination: { id: "destination", label: "도착지" },
} as const;

const packingColumns = [column.order, column.location, column.destination, column.units];

const trackingColumns = [column.order, column.tracking, column.carrier, column.destination];

const rows = [
  { id: "O-2104", cells: { order: "O-2104", location: "A-03", units: 2, carrier: "우체국", tracking: "6890-1210-0401", destination: "서울" } },
  { id: "O-2105", cells: { order: "O-2105", location: "B-12", units: 8, carrier: "롯데택배", tracking: "2480-3700-1012", destination: "부산" } },
  { id: "O-2106", cells: { order: "O-2106", location: "A-07", units: 5, carrier: "우체국", tracking: "6890-1210-0403", destination: "제주" } },
];

const view = defineModel<string>("view", { default: "packing" });

const data = computed(() => createTableData({
  columns: view.value === "tracking" ? trackingColumns : packingColumns,
  rows,
}));
</script>

<template>
  <div class="example-surface">
    <div class="example-surface__bar"><strong>오늘 출고할 주문</strong></div>
    <div data-ui-tabular-scroll tabindex="0" role="region" aria-label="출고 목록 스크롤 영역">
      <UIDataTable :data="data" class="outbound-orders" label="출고 목록" />
    </div>
  </div>
</template>

<style scoped>
.outbound-orders {
  min-inline-size: 28rem;
}
</style>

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
