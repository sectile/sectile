<script setup lang="ts">
import { OverflowText } from "@connextable/ui";
import { FileSpreadsheet } from "@lucide/vue";
import { computed, ref } from "vue";

const extension = ".csv";
const reports = [
  { id: "orders", name: "2026년 11월 온라인 스토어 주문별 정산 내역" },
  { id: "summary", name: "11월 정산 요약" },
];
const nodes = reports.map(({ id, name }) => ({
  id,
  parentID: null,
  label: name + extension,
  icon: FileSpreadsheet,
}));
const selection = ref<readonly string[]>(["orders"]);
const selectedFile = computed(() => nodes.find(node => node.id === selection.value[0])?.label);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UITreeView
      v-model="selection"
      class="report-files__list"
      label="정산 파일"
      selection-mode="single"
      :nodes="nodes"
    >
      <template #item="{ label }">
        <OverflowText :text="label" preserve-extension trigger="parent" />
      </template>
    </UITreeView>
    <template v-if="selectedFile" #footer><output>{{ selectedFile }}</output></template>
  </PlaygroundExample>
</template>

<style scoped>
.report-files__list {
  inline-size: min(100%, 14rem);
}

</style>
