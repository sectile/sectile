<script lang="ts">
const extension = ".csv";

const reports = [
  { id: "orders", name: "2026년 11월 온라인 스토어 주문별 정산 내역" },
  { id: "summary", name: "11월 정산 요약" },
];

export const nodes = reports.map(({ id, name }) => ({
  id,
  parentID: null,
  label: name + extension,
  icon: FileSpreadsheet,
}));
</script>

<script setup lang="ts">
import { FileSpreadsheet } from "@lucide/vue";

const selection = defineModel<readonly string[]>("selection", { default: () => ["orders"] });
</script>

<template>
  <UITreeView
    v-model="selection"
    class="report-files__list"
    label="정산 파일"
    selection-mode="single"
    :nodes="nodes"
  >
    <template #item="{ label }">
      <UIOverflowText :text="label" preserve-extension trigger="parent" />
    </template>
  </UITreeView>
</template>

<style scoped>
.report-files__list {
  inline-size: min(100%, 14rem);
}

</style>
