<script setup lang="ts">
import { ref } from "vue";
import { FileText } from "@lucide/vue";
import type { CommandPaletteItem, DataSource } from "@connextable/ui";
import Example from "../sources/command-palette-retry.vue";

const summary = ref("");
type Report = CommandPaletteItem & { readonly summary: string };
const reports: readonly Report[] = [
  { id: "november", label: "11월 정산 보고서", description: "온라인 스토어, 11월 30일 작성", icon: FileText, summary: "11월 정산 대상 주문 148건, 별도 확인 2건" },
  { id: "october", label: "10월 정산 보고서", description: "온라인 스토어, 10월 31일 작성", icon: FileText, summary: "10월 정산 대상 주문 132건 지급 완료" },
  { id: "shipping-log", label: "11월 출고 기록", description: "물류팀, 11월 30일 작성", icon: FileText, summary: "11월 배송 완료 624건, 지연 6건" },
];
let failNextSettlementSearch = true;
const reportsSource: DataSource<string, readonly Report[]> = {
  async read(term, { signal }) {
    await new Promise(resolve => setTimeout(resolve, 500));
    signal.throwIfAborted();
    if (term === "정산" && failNextSettlementSearch) {
      failNextSettlementSearch = false;
      throw new Error("보고서 검색 서비스에 연결하지 못했습니다.");
    }
    return reports.filter(report => report.label.includes(term));
  },
};
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:summary="summary" :reports-source="reportsSource" />
    <template #footer><output aria-label="보고서 요약">{{ summary }}</output></template>
  </PlaygroundExample>
</template>
